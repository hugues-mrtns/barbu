-- =====================================================================
--  Bar'Bu : base de données Supabase (migration initiale)
--  À exécuter une fois dans Supabase › SQL Editor (ou `supabase db push`).
--
--  Principes
--  * Montants en centimes (integer) : 250 = 2,50 €.
--  * Le solde ne se modifie JAMAIS directement : uniquement via les
--    fonctions encaisser / recharger / retour_ecocup / annuler /
--    valider_virement (security definer), qui écrivent aussi la
--    transaction. Le solde et l'historique restent donc toujours cohérents.
--  * Chaque transaction a un id fourni par le poste (uuid) : si le même
--    encaissement est renvoyé deux fois (synchronisation après coupure),
--    il n'est compté qu'une fois.
--  * Les droits viennent de l'organigramme (table membres_org) et des
--    comptes postes liés à un ordi (en-tête x-barbu-device).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

-- Profils (1 par compte Supabase Auth)
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  numero        bigint generated always as identity unique,   -- sert à la référence de virement BARBU U00042
  type          text not null default 'membre' check (type in ('membre','poste')),
  prenom        text not null,
  nom           text not null,
  surnom        text,
  email         text,
  tel           text,
  promo         int,
  solde         int  not null default 0,                     -- centimes
  invite_le     timestamptz,
  invite_par    uuid references public.profiles(id),
  active_le     timestamptz,                                  -- 1re connexion / mot de passe choisi
  supprime_le   timestamptz,
  supprime_par  uuid references public.profiles(id),
  cree_le       timestamptz not null default now()
);
create index profiles_recherche on public.profiles using gin (
  to_tsvector('simple', coalesce(prenom,'')||' '||coalesce(nom,'')||' '||coalesce(surnom,'')||' '||coalesce(email,''))
);
create index profiles_nom on public.profiles (lower(nom), lower(prenom));

-- Rôles de l'organigramme
create table public.roles (
  nom     text primary key,
  ordre   int  not null default 100,
  bureau  boolean not null default false    -- Président, Vice-président, Trésorier
);

-- Qui occupe quel rôle
create table public.membres_org (
  user_id   uuid primary key references public.profiles(id) on delete cascade,
  role      text not null references public.roles(nom) on update cascade,
  mandat    text not null,
  depuis    timestamptz not null default now(),
  par       uuid references public.profiles(id)
);

-- Ordis du bar : chaque compte poste est lié à un seul ordi
create table public.postes (
  user_id          uuid primary key references public.profiles(id) on delete cascade,
  libelle          text not null,              -- « Ordi du bar n°1 »
  device_hash      text unique,                -- sha256 du jeton stocké sur l'ordi
  lie_le           timestamptz,
  lie_par          uuid references public.profiles(id)
);

-- Produits
create table public.produits (
  id        bigint generated always as identity primary key,
  nom       text not null,
  cat       text not null check (cat in ('Bière','Pression','Barbu','BDS','BDL','Cidre','Soft','Crocs','Autres')),
  cl        int,
  prix      int  not null check (prix >= 0),
  stock     int,                               -- null = illimité
  dispo     boolean not null default true,
  ecocup    boolean not null default false,    -- la consigne Ecocup
  ordre     int not null default 100,
  supprime  boolean not null default false
);

-- Transactions : achats, recharges, retours Ecocup, annulations, suppressions
create table public.transactions (
  id          uuid primary key,                -- fourni par le poste (idempotence)
  ts          timestamptz not null default now(),   -- heure réelle (heure de la vente si hors ligne)
  recu_le     timestamptz not null default now(),   -- heure d'arrivée sur le serveur
  user_id     uuid not null references public.profiles(id),
  type        text not null check (type in ('achat','recharge','ecocup','annulation','suppression','reprise')),
  montant     int  not null,                   -- signé : -250 pour un achat, +1000 pour une recharge
  articles    jsonb,                           -- [{"id":12,"nom":"Konrad","q":2,"prix":300}]
  via         text check (via in ('comptoir','helloasso','virement')),
  mode        text,                            -- espèces, CB… pour le comptoir
  par         uuid references public.profiles(id),   -- vendeur ou poste
  force       boolean not null default false,
  hors_ligne  boolean not null default false,
  annulee     boolean not null default false,
  annule_tx   uuid references public.transactions(id),
  solde_apres int
);
create index tx_user_ts on public.transactions (user_id, ts desc);
create index tx_ts on public.transactions (ts desc);

-- Demandes de recharge par virement
create table public.virements (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles(id),
  montant    int  not null check (montant between 100 and 50000),
  reference  text not null,
  statut     text not null default 'attente' check (statut in ('attente','valide','refuse')),
  declare_le timestamptz not null default now(),
  traite_par uuid references public.profiles(id),
  traite_le  timestamptz,
  vu         boolean not null default true,    -- false = notification à afficher au membre
  tx_id      uuid references public.transactions(id)
);
create index virements_attente on public.virements (statut, declare_le);

-- Virements reçus du BDE (argent HelloAsso reversé)
create table public.virements_bde (
  id          bigint generated always as identity primary key,
  montant     int  not null check (montant > 0),
  date_vir    date not null,
  libelle     text,
  note_par    uuid references public.profiles(id),
  note_le     timestamptz not null default now()
);

-- Réglages (une seule ligne)
create table public.reglages (
  id                 int primary key default 1 check (id = 1),
  decouvert_membre   int not null default 1000,   -- 10 €
  decouvert_team     int not null default 5000,   -- 50 €
  titulaire          text default 'BDE Centrale Méditerranée',
  iban               text,
  recharge_max       int not null default 50000,  -- 500 € au comptoir
  ecocup_heure_reset int not null default 6,      -- la soirée change à 6 h
  affiche            jsonb not null default '{"bar":[],"tiax":[],"crocs":[]}',
  affiche_maj        timestamptz
);
insert into public.reglages default values;

-- ---------------------------------------------------------------------
-- Fonctions de droits
-- ---------------------------------------------------------------------

-- Jeton de l'ordi envoyé par le site dans l'en-tête x-barbu-device
create or replace function public.device_hash() returns text
language sql stable set search_path = public, extensions as $$
  select encode(digest(coalesce(
    nullif(current_setting('request.headers', true), '')::json ->> 'x-barbu-device', ''), 'sha256'), 'hex')
$$;

create or replace function public.est_poste() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from postes p
    where p.user_id = auth.uid() and p.device_hash is not null and p.device_hash = device_hash()
  )
$$;

create or replace function public.mon_role() returns text
language sql stable security definer set search_path = public as $$
  select m.role from membres_org m join profiles p on p.id = m.user_id
  where m.user_id = auth.uid() and p.supprime_le is null
$$;

-- Team = organigramme ou ordi du bar : accès à la caisse
create or replace function public.est_team() returns boolean
language sql stable security definer set search_path = public as $$
  select mon_role() is not null or est_poste()
$$;

-- Bureau = Président, Vice-président, Trésorier
create or replace function public.est_bureau() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select r.bureau from roles r where r.nom = mon_role()), false)
$$;

-- Peut modifier l'organigramme : Président, Vice-président, postes
create or replace function public.peut_org() returns boolean
language sql stable security definer set search_path = public as $$
  select mon_role() in ('Président','Vice-président') or est_poste()
$$;

-- Début de la soirée en cours (Ecocup) : aujourd'hui 6 h, ou hier 6 h avant 6 h
create or replace function public.debut_soiree() returns timestamptz
language sql stable as $$
  select (date_trunc('day', (now() at time zone 'Europe/Paris') - make_interval(hours => r.ecocup_heure_reset))
          + make_interval(hours => r.ecocup_heure_reset)) at time zone 'Europe/Paris'
  from public.reglages r where r.id = 1
$$;

create or replace function public.decouvert_de(p_user uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from membres_org where user_id = p_user)
              then r.decouvert_team else r.decouvert_membre end
  from reglages r where r.id = 1
$$;

create or replace function public.ecocups_a_rendre(p_user uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(case
           when t.type = 'achat' then (select coalesce(sum((a->>'q')::int),0)
                                       from jsonb_array_elements(t.articles) a
                                       join produits pr on pr.id = (a->>'id')::bigint and pr.ecocup)
           when t.type = 'ecocup' then -1 else 0 end), 0)::int
  from transactions t
  where t.user_id = p_user and not t.annulee and t.ts >= debut_soiree()
    and t.type in ('achat','ecocup')
$$;

-- ---------------------------------------------------------------------
-- Opérations de caisse (seule façon de modifier un solde)
-- ---------------------------------------------------------------------

-- Encaisser un panier. p_articles = [{"id":12,"q":2}, ...]
-- p_hors_ligne : vente faite pendant une coupure, renvoyée à la synchro
--   (le poste a déjà appliqué la règle : solde OK avant la coupure).
create or replace function public.encaisser(
  p_tx uuid, p_user uuid, p_articles jsonb,
  p_force boolean default false, p_hors_ligne boolean default false, p_ts timestamptz default null)
returns public.transactions
language plpgsql security definer set search_path = public as $$
declare
  v_tx transactions; v_total int := 0; v_lignes jsonb := '[]'; a jsonb; pr produits; v_q int; v_solde int;
begin
  if not est_team() then raise exception 'Réservé à la team et aux ordis du bar' using errcode = '42501'; end if;
  select * into v_tx from transactions where id = p_tx;
  if found then return v_tx; end if;                        -- déjà reçu : on ne compte pas deux fois

  select solde into v_solde from profiles where id = p_user and supprime_le is null for update;
  if not found then raise exception 'Compte introuvable'; end if;

  for a in select * from jsonb_array_elements(p_articles) loop
    v_q := (a->>'q')::int;
    if v_q is null or v_q <= 0 then raise exception 'Quantité invalide'; end if;
    select * into pr from produits where id = (a->>'id')::bigint and not supprime for update;
    if not found then raise exception 'Produit inconnu : %', a->>'id'; end if;
    v_total := v_total + pr.prix * v_q;
    v_lignes := v_lignes || jsonb_build_object('id', pr.id, 'nom', pr.nom, 'q', v_q, 'prix', pr.prix);
    if pr.stock is not null then update produits set stock = stock - v_q where id = pr.id; end if;
  end loop;
  if v_total <= 0 then raise exception 'Panier vide'; end if;

  if not p_force and not p_hors_ligne and v_solde - v_total < -decouvert_de(p_user) then
    raise exception 'Découvert dépassé' using errcode = 'P0001', hint = 'forcer';
  end if;

  update profiles set solde = solde - v_total where id = p_user returning solde into v_solde;
  insert into transactions (id, ts, user_id, type, montant, articles, par, force, hors_ligne, solde_apres)
  values (p_tx, coalesce(p_ts, now()), p_user, 'achat', -v_total, v_lignes, auth.uid(),
          p_force, p_hors_ligne, v_solde)
  returning * into v_tx;
  return v_tx;
end $$;

-- Recharge au comptoir (espèces, CB…)
create or replace function public.recharger(
  p_tx uuid, p_user uuid, p_montant int, p_mode text default null,
  p_hors_ligne boolean default false, p_ts timestamptz default null)
returns public.transactions
language plpgsql security definer set search_path = public as $$
declare v_tx transactions; v_solde int; v_max int;
begin
  if not est_team() then raise exception 'Réservé à la team et aux ordis du bar' using errcode = '42501'; end if;
  select * into v_tx from transactions where id = p_tx;
  if found then return v_tx; end if;
  select recharge_max into v_max from reglages where id = 1;
  if p_montant is null or p_montant <= 0 or p_montant > v_max then raise exception 'Montant invalide'; end if;
  update profiles set solde = solde + p_montant where id = p_user and supprime_le is null returning solde into v_solde;
  if not found then raise exception 'Compte introuvable'; end if;
  insert into transactions (id, ts, user_id, type, montant, via, mode, par, hors_ligne, solde_apres)
  values (p_tx, coalesce(p_ts, now()), p_user, 'recharge', p_montant, 'comptoir', p_mode, auth.uid(), p_hors_ligne, v_solde)
  returning * into v_tx;
  return v_tx;
end $$;

-- Retour d'une Ecocup : seulement si elle a été facturée pendant la soirée
create or replace function public.retour_ecocup(
  p_tx uuid, p_user uuid, p_hors_ligne boolean default false, p_ts timestamptz default null)
returns public.transactions
language plpgsql security definer set search_path = public as $$
declare v_tx transactions; v_prix int; v_solde int; v_eco bigint;
begin
  if not est_team() then raise exception 'Réservé à la team et aux ordis du bar' using errcode = '42501'; end if;
  select * into v_tx from transactions where id = p_tx;
  if found then return v_tx; end if;
  perform 1 from profiles where id = p_user for update;
  if ecocups_a_rendre(p_user) <= 0 then
    raise exception 'Aucune Ecocup facturée ce soir à rendre pour ce client';
  end if;
  select id, prix into v_eco, v_prix from produits where ecocup and not supprime order by id limit 1;
  update profiles set solde = solde + v_prix where id = p_user returning solde into v_solde;
  update produits set stock = stock + 1 where id = v_eco and stock is not null;
  insert into transactions (id, ts, user_id, type, montant, par, hors_ligne, solde_apres)
  values (p_tx, coalesce(p_ts, now()), p_user, 'ecocup', v_prix, auth.uid(), p_hors_ligne, v_solde)
  returning * into v_tx;
  return v_tx;
end $$;

-- Annuler une opération (remet le solde et le stock)
create or replace function public.annuler(p_tx uuid, p_annul uuid)
returns public.transactions
language plpgsql security definer set search_path = public as $$
declare t transactions; v_tx transactions; a jsonb; v_solde int;
begin
  if not est_team() then raise exception 'Réservé à la team et aux ordis du bar' using errcode = '42501'; end if;
  select * into v_tx from transactions where id = p_annul;
  if found then return v_tx; end if;
  select * into t from transactions where id = p_tx for update;
  if not found or t.annulee or t.type not in ('achat','recharge','ecocup') then
    raise exception 'Opération introuvable ou déjà annulée';
  end if;
  if t.type = 'recharge' and t.via in ('helloasso','virement') and not est_bureau() then
    raise exception 'Une recharge HelloAsso ou virement ne peut être annulée que par le bureau' using errcode = '42501';
  end if;
  update profiles set solde = solde - t.montant where id = t.user_id returning solde into v_solde;
  if t.type = 'achat' then
    for a in select * from jsonb_array_elements(t.articles) loop
      update produits set stock = stock + (a->>'q')::int where id = (a->>'id')::bigint and stock is not null;
    end loop;
  elsif t.type = 'ecocup' then
    update produits set stock = stock - 1 where ecocup and stock is not null;
  end if;
  update transactions set annulee = true where id = t.id;
  insert into transactions (id, user_id, type, montant, par, annule_tx, solde_apres)
  values (p_annul, t.user_id, 'annulation', -t.montant, auth.uid(), t.id, v_solde)
  returning * into v_tx;
  return v_tx;
end $$;

-- ---------------------------------------------------------------------
-- Recharge par virement
-- ---------------------------------------------------------------------

-- 1. Le membre déclare son virement (depuis l'appli)
create or replace function public.declarer_virement(p_montant int)
returns public.virements
language plpgsql security definer set search_path = public as $$
declare v virements; n bigint;
begin
  select numero into n from profiles where id = auth.uid() and supprime_le is null and type = 'membre';
  if not found then raise exception 'Compte introuvable'; end if;
  if (select count(*) from virements where user_id = auth.uid() and statut = 'attente') >= 3 then
    raise exception 'Déjà 3 virements en attente : attends qu’ils soient validés';
  end if;
  insert into virements (user_id, montant, reference)
  values (auth.uid(), p_montant, 'BARBU U' || lpad(n::text, 5, '0'))
  returning * into v;
  return v;
end $$;

-- 2. Le bureau valide quand l'argent est arrivé : le compte est crédité
create or replace function public.valider_virement(p_id bigint)
returns public.virements
language plpgsql security definer set search_path = public as $$
declare v virements; v_solde int; v_tx uuid := gen_random_uuid();
begin
  if not est_bureau() then raise exception 'Réservé au président, au vice-président et au trésorier' using errcode = '42501'; end if;
  select * into v from virements where id = p_id for update;
  if not found or v.statut <> 'attente' then raise exception 'Demande déjà traitée'; end if;
  update profiles set solde = solde + v.montant where id = v.user_id returning solde into v_solde;
  insert into transactions (id, user_id, type, montant, via, par, solde_apres)
  values (v_tx, v.user_id, 'recharge', v.montant, 'virement', auth.uid(), v_solde);
  update virements set statut = 'valide', traite_par = auth.uid(), traite_le = now(), vu = false, tx_id = v_tx
  where id = p_id returning * into v;
  return v;
end $$;

create or replace function public.refuser_virement(p_id bigint)
returns public.virements
language plpgsql security definer set search_path = public as $$
declare v virements;
begin
  if not est_bureau() then raise exception 'Réservé au président, au vice-président et au trésorier' using errcode = '42501'; end if;
  update virements set statut = 'refuse', traite_par = auth.uid(), traite_le = now(), vu = false
  where id = p_id and statut = 'attente' returning * into v;
  if not found then raise exception 'Demande déjà traitée'; end if;
  return v;
end $$;

-- 3. Le membre a vu la notification
create or replace function public.notification_vue(p_id bigint) returns void
language sql security definer set search_path = public as $$
  update virements set vu = true where id = p_id and user_id = auth.uid()
$$;

-- Recharge HelloAsso : appelée par la fonction webhook (clé service), jamais par le site
create or replace function public.crediter_helloasso(p_tx uuid, p_user uuid, p_montant int, p_ts timestamptz)
returns public.transactions
language plpgsql security definer set search_path = public as $$
declare v_tx transactions; v_solde int;
begin
  select * into v_tx from transactions where id = p_tx;
  if found then return v_tx; end if;
  update profiles set solde = solde + p_montant where id = p_user returning solde into v_solde;
  insert into transactions (id, ts, user_id, type, montant, via, solde_apres)
  values (p_tx, coalesce(p_ts, now()), p_user, 'recharge', p_montant, 'helloasso', v_solde)
  returning * into v_tx;
  return v_tx;
end $$;

-- Reprise du solde de l'ancien site (import) : appelée par la fonction « inviter » (clé service)
create or replace function public.reprendre_solde(p_user uuid, p_montant int, p_par uuid)
returns public.transactions
language plpgsql security definer set search_path = public as $$
declare v_tx transactions; v_solde int;
begin
  if p_montant = 0 then return null; end if;
  if exists (select 1 from transactions where user_id = p_user and type = 'reprise') then
    raise exception 'Solde déjà repris pour ce compte';
  end if;
  update profiles set solde = solde + p_montant where id = p_user returning solde into v_solde;
  insert into transactions (id, user_id, type, montant, par, solde_apres)
  values (gen_random_uuid(), p_user, 'reprise', p_montant, p_par, v_solde)
  returning * into v_tx;
  return v_tx;
end $$;

-- ---------------------------------------------------------------------
-- Organigramme, comptes, postes
-- ---------------------------------------------------------------------

create or replace function public.assigner_role(p_user uuid, p_role text, p_mandat text)
returns public.membres_org
language plpgsql security definer set search_path = public as $$
declare m membres_org;
begin
  if not peut_org() then raise exception 'Réservé au président, au vice-président et aux ordis du bar' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'Tu ne peux pas modifier ton propre rôle'; end if;
  if coalesce(trim(p_mandat), '') = '' then raise exception 'Mandat obligatoire'; end if;
  if not exists (select 1 from profiles where id = p_user and type = 'membre' and supprime_le is null) then
    raise exception 'Membre introuvable';
  end if;
  insert into membres_org (user_id, role, mandat, par) values (p_user, p_role, trim(p_mandat), auth.uid())
  on conflict (user_id) do update set role = excluded.role, mandat = excluded.mandat, depuis = now(), par = excluded.par
  returning * into m;
  return m;
end $$;

create or replace function public.retirer_role(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not peut_org() then raise exception 'Réservé au président, au vice-président et aux ordis du bar' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'Tu ne peux pas modifier ton propre rôle'; end if;
  delete from membres_org where user_id = p_user;
end $$;

-- Le bureau lie un poste à l'ordi sur lequel il est connecté.
-- Le site génère un jeton aléatoire, le garde sur l'ordi et envoie son sha256 ici.
create or replace function public.lier_poste(p_poste uuid, p_hash text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not est_bureau() then raise exception 'Réservé au bureau' using errcode = '42501'; end if;
  update postes set device_hash = null where device_hash = p_hash;   -- un ordi = un seul poste
  update postes set device_hash = p_hash, lie_le = now(), lie_par = auth.uid() where user_id = p_poste;
  if not found then raise exception 'Poste introuvable'; end if;
end $$;

-- Suppression d'un compte (garde l'historique)
create or replace function public.supprimer_compte(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p profiles;
begin
  if not est_bureau() then raise exception 'Réservé au bureau' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'Tu ne peux pas supprimer ton propre compte'; end if;
  if exists (select 1 from membres_org where user_id = p_user) then
    raise exception 'Retire d’abord ce membre de l’organigramme';
  end if;
  select * into p from profiles where id = p_user and supprime_le is null for update;
  if not found then raise exception 'Compte introuvable'; end if;
  update profiles set supprime_le = now(), supprime_par = auth.uid() where id = p_user;
  insert into transactions (id, user_id, type, montant, par, solde_apres)
  values (gen_random_uuid(), p_user, 'suppression', 0, auth.uid(), p.solde);
end $$;

-- Le membre modifie son surnom / téléphone
create or replace function public.maj_mon_profil(p_surnom text, p_tel text) returns void
language sql security definer set search_path = public as $$
  update profiles set surnom = nullif(trim(p_surnom), ''), tel = nullif(trim(p_tel), '') where id = auth.uid()
$$;

-- Création automatique du profil à l'inscription / l'invitation
create or replace function public.nouveau_compte() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, prenom, nom, email, tel, promo, surnom, invite_le, invite_par)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'prenom', ''),
          coalesce(new.raw_user_meta_data->>'nom', ''),
          new.email,
          new.raw_user_meta_data->>'tel',
          nullif(new.raw_user_meta_data->>'promo', '')::int,
          nullif(new.raw_user_meta_data->>'surnom', ''),
          case when new.invited_at is not null then new.invited_at end,
          nullif(new.raw_user_meta_data->>'invite_par', '')::uuid)
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.nouveau_compte();

-- Compte activé = e-mail confirmé (invitation acceptée ou inscription confirmée)
create or replace function public.compte_active() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null and old.email_confirmed_at is null then
    update profiles set active_le = now() where id = new.id and active_le is null;
  end if;
  return new;
end $$;
create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users
  for each row execute function public.compte_active();

-- ---------------------------------------------------------------------
-- Vues pratiques
-- ---------------------------------------------------------------------

-- Argent HelloAsso encaissé / reversé par le BDE / reste dû
create or replace view public.suivi_bde with (security_invoker = on) as
select
  (select coalesce(sum(montant),0) from transactions where via = 'helloasso' and not annulee)::int as encaisse_helloasso,
  (select coalesce(sum(montant),0) from virements_bde)::int as reverse_bde,
  ((select coalesce(sum(montant),0) from transactions where via = 'helloasso' and not annulee)
   - (select coalesce(sum(montant),0) from virements_bde))::int as reste_du;

-- ---------------------------------------------------------------------
-- Sécurité : Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles      enable row level security;
alter table public.roles         enable row level security;
alter table public.membres_org   enable row level security;
alter table public.postes        enable row level security;
alter table public.produits      enable row level security;
alter table public.transactions  enable row level security;
alter table public.virements     enable row level security;
alter table public.virements_bde enable row level security;
alter table public.reglages      enable row level security;

-- Profils : chacun voit le sien, la team voit tout (recherche en caisse)
create policy profils_lecture on public.profiles for select to authenticated
  using (id = auth.uid() or est_team());
-- Le bureau corrige nom / e-mail… (le solde ne bouge que via les fonctions, voir le trigger plus bas)
create policy profils_modif_bureau on public.profiles for update to authenticated
  using (est_bureau()) with check (est_bureau());

-- Organigramme et rôles : lisibles par tous les connectés, modifiés via fonctions
create policy roles_lecture on public.roles for select to authenticated using (true);
create policy roles_ecriture on public.roles for all to authenticated using (peut_org()) with check (peut_org());
create policy org_lecture on public.membres_org for select to authenticated using (true);

-- Postes : visibles par la team
create policy postes_lecture on public.postes for select to authenticated using (est_team() or user_id = auth.uid());

-- Produits : carte lisible par tous les connectés, gérée par la team
create policy produits_lecture on public.produits for select to authenticated using (true);
create policy produits_ecriture on public.produits for all to authenticated using (est_team()) with check (est_team());

-- Transactions : les siennes, ou toutes pour la team. Écriture uniquement via fonctions.
create policy tx_lecture on public.transactions for select to authenticated
  using (user_id = auth.uid() or est_team());

-- Virements : les siens, ou tous pour le bureau
create policy vir_lecture on public.virements for select to authenticated
  using (user_id = auth.uid() or est_bureau());

-- Virements du BDE : bureau
create policy bde_lecture on public.virements_bde for select to authenticated using (est_bureau());
create policy bde_ajout on public.virements_bde for insert to authenticated with check (est_bureau());
create policy bde_suppr on public.virements_bde for delete to authenticated using (est_bureau());

-- Réglages : lisibles par tous (IBAN, découvert affichés dans l'appli), modifiés par le bureau
create policy reglages_lecture on public.reglages for select to authenticated using (true);
create policy reglages_modif on public.reglages for update to authenticated using (est_bureau()) with check (est_bureau());

-- La team met à jour « Ce soir au bar » sans toucher au reste des réglages
create or replace function public.maj_affiche(p_affiche jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not est_team() then raise exception 'Réservé à la team' using errcode = '42501'; end if;
  update reglages set affiche = p_affiche, affiche_maj = now() where id = 1;
end $$;

-- Garde-fou : personne ne modifie un solde ou un numéro directement (même le bureau)
create or replace function public.proteger_profil() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated','anon') then
    if new.solde is distinct from old.solde or new.numero is distinct from old.numero
       or new.type is distinct from old.type or new.supprime_le is distinct from old.supprime_le then
      raise exception 'Le solde ne se modifie que par une opération de caisse';
    end if;
  end if;
  return new;
end $$;
create trigger proteger_profil before update on public.profiles
  for each row execute function public.proteger_profil();

-- Les fonctions ne sont appelables que par un utilisateur connecté
revoke execute on all functions in schema public from public, anon;
grant  execute on all functions in schema public to authenticated, service_role;
-- … sauf le crédit HelloAsso, réservé à la fonction webhook (clé service)
revoke execute on function public.crediter_helloasso(uuid, uuid, int, timestamptz) from authenticated;
revoke execute on function public.reprendre_solde(uuid, int, uuid) from authenticated;

-- ---------------------------------------------------------------------
-- Temps réel : historique en direct sur les caisses
-- ---------------------------------------------------------------------
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.transactions, public.virements, public.produits;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Données de départ
-- ---------------------------------------------------------------------
insert into public.roles (nom, ordre, bureau) values
  ('Président',1,true),('Vice-président',2,true),('Trésorier',3,true),('Secrétaire',4,false),
  ('Respo Crocs',5,false),('Membre Croc',6,false),('Respo 0%',7,false),('Respo Antenne',8,false),
  ('Respo Com',9,false),('Respo Bière',10,false),('Respo Tonneau',11,false),('Respo Musique',12,false),
  ('Respo Réserve',13,false),('Respo Inventaire',14,false),('Membre hyperactif',15,false);

insert into public.produits (nom, cat, cl, prix, ordre) values
  ('BARBU Yolo','Barbu',50,130,1),
  ('BARBU Konrad','Barbu',50,160,2),
  ('BARBU Triple Yolo','Barbu',50,240,3),
  ('BARBU Cidre','Barbu',50,270,4),
  ('Calibre 8','Pression',50,400,5),
  ('Cidre Appie','Pression',50,350,6),
  ('Jean Claude Mandale','Pression',50,400,7),
  ('Konrad','Pression',50,300,8),
  ('Triple Yolo','Pression',50,350,9),
  ('Yolo Bearti blonde','Pression',50,250,10),
  ('3 fois plus','Bière',33,300,11),
  ('Blonde de la Plaine','Bière',33,250,12),
  ('Bush','Bière',33,300,13),
  ('Calibre 8','Bière',33,330,14),
  ('Carte Blanche','Bière',33,260,15),
  ('Daurade','Bière',33,250,16),
  ('Eroica','Bière',33,300,17),
  ('Frambush','Bière',33,300,18),
  ('Gaby','Bière',33,260,19),
  ('Garde à vous','Bière',33,300,20),
  ('Girelle','Bière',33,250,21),
  ('Gold Coast','Bière',33,300,22),
  ('Ma Gâtéeeeee','Bière',33,300,23),
  ('Minotte Basilic','Bière',33,250,24),
  ('Minotte Blanche','Bière',33,250,25),
  ('Minotte Framboise','Bière',33,270,26),
  ('Minotte Gingembre','Bière',33,270,27),
  ('Minotte Navette','Bière',33,250,28),
  ('Mlle jalouse','Bière',33,250,29),
  ('Pan-Pan Cul-Cul','Bière',33,250,30),
  ('Pech''Mel','Bière',33,300,31),
  ('Pig IPA','Bière',33,300,32),
  ('Popihn','Bière',33,500,33),
  ('Witbier','Bière',33,300,34),
  ('Galactique','BDL',33,500,35),
  ('HBC','BDL',33,500,36),
  ('Lapin NIH','BDL',33,500,37),
  ('Love Booster','BDL',33,500,38),
  ('SNU SNU','BDL',33,500,39),
  ('West Coast patrol','BDL',33,500,40),
  ('Whiplash','BDL',33,500,41),
  ('Appie Brut','Cidre',33,270,42),
  ('Brusk','Cidre',33,270,43),
  ('Bissap','Soft',33,130,44),
  ('Cola','Soft',33,130,45),
  ('Ginger Beer','Soft',33,130,46),
  ('Limonade','Soft',33,130,47),
  ('Thé Glacé','Soft',33,130,48),
  ('Croc','Crocs',null,100,49),
  ('Double Croc','Crocs',null,150,50),
  ('Consigne Ecocup','Autres',null,100,51);
update public.produits set ecocup = true where nom = 'Consigne Ecocup';
