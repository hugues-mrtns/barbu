-- Scénarios de test (Postgres local + stub_supabase.sql + migration)
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- Outils de test
create or replace function pg_temp.agir(p_user uuid, p_device text default null) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text,''), false);
  perform set_config('request.headers', case when p_device is null then '{}' else json_build_object('x-barbu-device', p_device)::text end, false);
end $$;
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(c,false) then raise exception 'ÉCHEC : %', msg; end if; raise notice 'ok  %', msg; end $$;
create or replace function pg_temp.refuse(q text, motif text, msg text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm ilike '%'||motif||'%' then raise notice 'ok  % (refusé : %)', msg, sqlerrm; return; end if;
    raise exception 'ÉCHEC : % : mauvaise erreur « % »', msg, sqlerrm;
  end;
  raise exception 'ÉCHEC : % : aurait dû être refusé', msg;
end $$;
set client_min_messages = notice;

-- Comptes : Léa présidente, Théo trésorier, Mathis respo, Jules membre, poste1
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values
 ('00000000-0000-0000-0000-00000000000a','lea@x.fr','{"prenom":"Léa","nom":"Chevalier","promo":"2024"}',now()),
 ('00000000-0000-0000-0000-00000000000b','theo@x.fr','{"prenom":"Théo","nom":"Muller"}',now()),
 ('00000000-0000-0000-0000-00000000000c','mathis@x.fr','{"prenom":"Mathis","nom":"Garcia","surnom":"Moustache"}',now()),
 ('00000000-0000-0000-0000-00000000000d','jules@x.fr','{"prenom":"Jules","nom":"Martin"}',null),
 ('00000000-0000-0000-0000-0000000000f1','poste1@barbu.invalid','{"prenom":"Ordi du bar n°1","nom":"poste1"}',now());
update profiles set type='poste' where email='poste1@barbu.invalid';
insert into postes (user_id, libelle) values ('00000000-0000-0000-0000-0000000000f1','Ordi du bar n°1');
insert into membres_org (user_id, role, mandat) values
 ('00000000-0000-0000-0000-00000000000a','Président','2026-2027'),
 ('00000000-0000-0000-0000-00000000000b','Trésorier','2026-2027'),
 ('00000000-0000-0000-0000-00000000000c','Respo 0%','2026-2027');

select pg_temp.ok((select count(*)=5 from profiles), 'profils créés par le trigger');
select pg_temp.ok((select active_le is null from profiles where email='jules@x.fr'), 'Jules pas encore actif');
update auth.users set email_confirmed_at = now() where email='jules@x.fr';
select pg_temp.ok((select active_le is not null from profiles where email='jules@x.fr'), 'Jules actif après confirmation');

grant select, insert, update, delete on all tables in schema public to authenticated;
set role authenticated;

-- ---------- Droits ----------
select pg_temp.agir('00000000-0000-0000-0000-00000000000d');
select pg_temp.ok(not est_team(), 'Jules n’est pas team');
select pg_temp.ok((select count(*)=1 from profiles), 'Jules ne voit que son profil');
select pg_temp.refuse($$select encaisser(gen_random_uuid(),'00000000-0000-0000-0000-00000000000d','[{"id":10,"q":1}]')$$,'Réservé','Jules ne peut pas encaisser');
update profiles set solde = 99999 where id = auth.uid();
select pg_temp.ok((select solde=0 from profiles where id = auth.uid()), 'Jules ne peut pas changer son solde (aucune ligne modifiée)');

select pg_temp.agir('00000000-0000-0000-0000-0000000000f1');
select pg_temp.ok(not est_team(), 'poste1 sans ordi lié : pas d’accès');

select pg_temp.agir('00000000-0000-0000-0000-00000000000a');
select pg_temp.ok(est_team() and est_bureau() and peut_org(), 'Léa : team, bureau, organigramme');
select lier_poste('00000000-0000-0000-0000-0000000000f1', encode(digest('jeton-ordi-1','sha256'),'hex'));
select pg_temp.ok((select count(*)=5 from profiles), 'Léa voit tous les profils');
select pg_temp.refuse($$update profiles set solde = 500 where nom='Martin'$$,'solde','même le bureau ne change pas un solde à la main');

select pg_temp.agir('00000000-0000-0000-0000-0000000000f1','mauvais-jeton');
select pg_temp.ok(not est_team(), 'poste1 sur un autre ordi : refusé');
select pg_temp.agir('00000000-0000-0000-0000-0000000000f1','jeton-ordi-1');
select pg_temp.ok(est_team() and peut_org() and not est_bureau(), 'poste1 sur son ordi : caisse + organigramme, pas bureau');

-- ---------- Recharge et encaissement ----------
select recharger('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000d',1000,'espèces');
select pg_temp.ok((select solde=1000 from profiles where nom='Martin'), 'recharge 10 €');
-- Jules : 2 Konrad (3 €) + 1 consigne
select encaisser('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000d',
  (select jsonb_build_array(jsonb_build_object('id',(select id from produits where nom='Konrad'),'q',2),
                            jsonb_build_object('id',(select id from produits where ecocup),'q',1))));
select pg_temp.ok((select solde=300 from profiles where nom='Martin'), 'achat 7 € : solde 3 €');
select pg_temp.ok((select montant=-700 and solde_apres=300 and par='00000000-0000-0000-0000-0000000000f1' from transactions where id='10000000-0000-0000-0000-000000000002'), 'transaction enregistrée au nom du poste');
-- même id renvoyé (synchro) : compté une seule fois
select encaisser('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000d','[{"id":1,"q":50}]');
select pg_temp.ok((select solde=300 from profiles where nom='Martin'), 'renvoi du même encaissement ignoré');

-- Découvert membre 10 € : 3 € - 15 € = -12 € > refusé, puis forcé
select pg_temp.refuse($$select encaisser('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-00000000000d','[{"id":9,"q":5}]')$$,'Découvert','découvert dépassé');
select encaisser('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-00000000000d','[{"id":9,"q":5}]', true);
select pg_temp.ok((select solde=-1450 from profiles where nom='Martin'), 'vente forcée : -14,50 €');
select pg_temp.ok((select force from transactions where id='10000000-0000-0000-0000-000000000003'), 'marquée forcée');

-- Hors ligne : vente acceptée même au-delà du découvert, avec l'heure d'origine
select encaisser('10000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-00000000000d','[{"id":9,"q":1}]', false, true, now() - interval '20 minutes');
select pg_temp.ok((select hors_ligne and ts < recu_le from transactions where id='10000000-0000-0000-0000-000000000004'), 'vente hors ligne synchronisée avec son heure');

-- ---------- Ecocup ----------
select pg_temp.ok(ecocups_a_rendre('00000000-0000-0000-0000-00000000000d') = 1, '1 Ecocup facturée ce soir');
select retour_ecocup('10000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-00000000000d');
select pg_temp.ok(ecocups_a_rendre('00000000-0000-0000-0000-00000000000d') = 0, 'Ecocup rendue');
select pg_temp.refuse($$select retour_ecocup('10000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-00000000000d')$$,'Aucune Ecocup','pas plus que facturé');
-- une consigne d'un Barbu précédent ne compte pas
reset role;
update transactions set ts = debut_soiree() - interval '1 hour' where id = '10000000-0000-0000-0000-000000000002';
set role authenticated;
select pg_temp.agir('00000000-0000-0000-0000-0000000000f1','jeton-ordi-1');
select pg_temp.ok(ecocups_a_rendre('00000000-0000-0000-0000-00000000000d') = -1 or ecocups_a_rendre('00000000-0000-0000-0000-00000000000d') <= 0, 'consigne de la veille ignorée');

-- ---------- Annulation ----------
select annuler('10000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000007');
select pg_temp.ok((select solde=-1450+1500 from profiles where nom='Martin'), 'annulation : solde remis');
select pg_temp.refuse($$select annuler('10000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000008')$$,'déjà annulée','double annulation refusée');

-- ---------- Virement ----------
select pg_temp.agir('00000000-0000-0000-0000-00000000000d');
select pg_temp.ok((select reference like 'BARBU U0000%' and statut='attente' from declarer_virement(2000)), 'Jules déclare un virement de 20 €');
select pg_temp.refuse($$select valider_virement((select max(id) from virements))$$,'Réservé','Jules ne peut pas valider');
select pg_temp.agir('00000000-0000-0000-0000-00000000000c');
select pg_temp.refuse($$select valider_virement((select max(id) from virements))$$,'Réservé','un respo (non bureau) ne peut pas valider');
select pg_temp.ok((select count(*)=0 from virements), 'un respo ne voit pas les virements');
select pg_temp.agir('00000000-0000-0000-0000-00000000000b');
select pg_temp.ok((select count(*)=1 from virements where statut='attente'), 'le trésorier voit la demande');
select valider_virement((select max(id) from virements));
select pg_temp.ok((select solde=50+2000 from profiles where nom='Martin'), 'compte crédité de 20 €');
select pg_temp.refuse($$select valider_virement((select max(id) from virements))$$,'déjà traitée','pas de double validation');
select pg_temp.agir('00000000-0000-0000-0000-00000000000d');
select pg_temp.ok((select not vu and statut='valide' from virements), 'Jules a une notification');
select notification_vue((select max(id) from virements));
select pg_temp.ok((select vu from virements), 'notification vue');
select pg_temp.ok((select count(*) from transactions)=(select count(*) from transactions where user_id=auth.uid()), 'Jules ne voit que ses transactions');
select pg_temp.agir('00000000-0000-0000-0000-00000000000c');
select pg_temp.refuse($$select annuler((select id from transactions where via='virement' limit 1), gen_random_uuid())$$,'bureau','un respo ne peut pas annuler une recharge virement');

-- ---------- Organigramme ----------
select pg_temp.refuse($$select assigner_role('00000000-0000-0000-0000-00000000000d','Respo Bière','2026-2027')$$,'Réservé','un respo ne peut pas assigner');
select pg_temp.agir('00000000-0000-0000-0000-00000000000a');
select assigner_role('00000000-0000-0000-0000-00000000000d','Respo Bière','2026-2027');
select pg_temp.agir('00000000-0000-0000-0000-00000000000d');
select pg_temp.ok(est_team() and not est_bureau(), 'Jules assigné : accès caisse');
select pg_temp.agir('00000000-0000-0000-0000-00000000000a');
select pg_temp.refuse($$select retirer_role('00000000-0000-0000-0000-00000000000a')$$,'propre rôle','Léa ne change pas son propre rôle');
select retirer_role('00000000-0000-0000-0000-00000000000d');
select pg_temp.agir('00000000-0000-0000-0000-00000000000d');
select pg_temp.ok(not est_team(), 'rôle retiré : plus d’accès');

-- ---------- Suppression, BDE ----------
select pg_temp.agir('00000000-0000-0000-0000-00000000000b');
select pg_temp.refuse($$select supprimer_compte('00000000-0000-0000-0000-00000000000c')$$,'organigramme','pas de suppression d’un membre de l’organigramme');
select supprimer_compte('00000000-0000-0000-0000-00000000000d');
select pg_temp.ok((select supprime_le is not null from profiles where nom='Martin'), 'compte supprimé (historique gardé)');
reset role;
select crediter_helloasso(gen_random_uuid(),'00000000-0000-0000-0000-00000000000c',3000,now());
set role authenticated;
select pg_temp.agir('00000000-0000-0000-0000-00000000000b');
insert into virements_bde (montant, date_vir, note_par) values (1000, current_date, auth.uid());
select pg_temp.ok((select encaisse_helloasso=3000 and reverse_bde=1000 and reste_du=2000 from suivi_bde), 'suivi BDE : reste dû 20 €');
select pg_temp.refuse($$select crediter_helloasso(gen_random_uuid(),'00000000-0000-0000-0000-00000000000c',3000,now())$$,'permission','crédit HelloAsso interdit depuis le site');

select 'TOUS LES TESTS PASSENT' as resultat;
