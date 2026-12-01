-- Fonctions utilisées par le site (branchement du prototype)

alter table public.produits add column if not exists qte int;

-- Le bureau lie un poste à l'ordi depuis lequel il fait la demande (jeton dans l'en-tête x-barbu-device)
create or replace function public.lier_poste_ici(p_poste uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare h text := device_hash();
begin
  if not est_bureau() then raise exception 'Réservé au président, au vice-président et au trésorier' using errcode = '42501'; end if;
  if coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-barbu-device', '') = '' then
    raise exception 'Jeton de l’ordi manquant';
  end if;
  update postes set device_hash = null where device_hash = h;
  update postes set device_hash = h, lie_le = now(), lie_par = auth.uid() where user_id = p_poste;
  if not found then raise exception 'Poste introuvable'; end if;
end $$;

create or replace function public.delier_poste(p_poste uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (est_bureau() or est_poste()) then raise exception 'Réservé au bureau et aux ordis du bar' using errcode = '42501'; end if;
  if p_poste = auth.uid() then raise exception 'Un ordi ne peut pas se délier lui-même'; end if;
  update postes set device_hash = null, lie_le = null, lie_par = null where user_id = p_poste;
end $$;

-- État des postes vu depuis cet ordi
create or replace function public.postes_etat()
returns table (user_id uuid, libelle text, lie boolean, ici boolean)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.libelle, p.device_hash is not null, p.device_hash is not null and p.device_hash = device_hash()
  from postes p where est_team() order by p.libelle
$$;

-- Réappro / perte : variation de stock (évite d'écraser une vente faite en même temps sur un autre ordi)
create or replace function public.ajuster_stock(p_id bigint, p_delta int) returns int
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  if not est_team() then raise exception 'Réservé à la team' using errcode = '42501'; end if;
  update produits set stock = stock + p_delta where id = p_id and stock is not null returning stock into v;
  return v;
end $$;

-- Découvert autorisé : bureau ou ordis du bar
create or replace function public.maj_decouvert(p_membre int, p_team int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (est_bureau() or est_poste()) then raise exception 'Réservé au bureau et aux ordis du bar' using errcode = '42501'; end if;
  if p_membre < 0 or p_team < 0 or p_membre > 100000 or p_team > 100000 then raise exception 'Montants invalides'; end if;
  update reglages set decouvert_membre = p_membre, decouvert_team = p_team where id = 1;
end $$;

-- Le membre annule sa déclaration de virement encore en attente
create or replace function public.annuler_virement(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from virements where id = p_id and user_id = auth.uid() and statut = 'attente';
  if not found then raise exception 'Demande introuvable ou déjà traitée'; end if;
end $$;

-- Rôles : peut_org pour créer / renommer / supprimer (renommage propagé par la clé étrangère)
-- Un rôle occupé ne peut pas être supprimé (clé étrangère).

-- Temps réel : nouveaux comptes, organigramme, réglages
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.profiles; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.membres_org; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.reglages; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.virements_bde; exception when duplicate_object then null; end;
  end if;
end $$;

revoke execute on function public.lier_poste_ici(uuid) from public, anon;
revoke execute on function public.delier_poste(uuid) from public, anon;
revoke execute on function public.postes_etat() from public, anon;
revoke execute on function public.ajuster_stock(bigint, int) from public, anon;
revoke execute on function public.maj_decouvert(int, int) from public, anon;
revoke execute on function public.annuler_virement(bigint) from public, anon;
grant execute on function public.lier_poste_ici(uuid), public.delier_poste(uuid), public.postes_etat(),
  public.ajuster_stock(bigint, int), public.maj_decouvert(int, int), public.annuler_virement(bigint) to authenticated;

update public.produits set qte = 1 where nom = 'Croc';
update public.produits set qte = 2 where nom = 'Double Croc';
