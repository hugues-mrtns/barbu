-- Performances : les fonctions de droits ne sont évaluées qu'une fois par requête
-- (et non une fois par ligne), important avec plus de 3 000 comptes.
drop policy profils_lecture on public.profiles;
create policy profils_lecture on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select est_team()));
drop policy profils_modif_bureau on public.profiles;
create policy profils_modif_bureau on public.profiles for update to authenticated
  using ((select est_bureau())) with check ((select est_bureau()));

drop policy postes_lecture on public.postes;
create policy postes_lecture on public.postes for select to authenticated
  using ((select est_team()) or user_id = (select auth.uid()));

drop policy tx_lecture on public.transactions;
create policy tx_lecture on public.transactions for select to authenticated
  using (user_id = (select auth.uid()) or (select est_team()));

drop policy vir_lecture on public.virements;
create policy vir_lecture on public.virements for select to authenticated
  using (user_id = (select auth.uid()) or (select est_bureau()));

drop policy bde_lecture on public.virements_bde;
drop policy bde_ajout on public.virements_bde;
drop policy bde_suppr on public.virements_bde;
create policy bde_lecture on public.virements_bde for select to authenticated using ((select est_bureau()));
create policy bde_ajout on public.virements_bde for insert to authenticated with check ((select est_bureau()));
create policy bde_suppr on public.virements_bde for delete to authenticated using ((select est_bureau()));

drop policy reglages_modif on public.reglages;
create policy reglages_modif on public.reglages for update to authenticated
  using ((select est_bureau())) with check ((select est_bureau()));

-- Une politique par action (évite deux politiques SELECT sur la même table)
drop policy produits_ecriture on public.produits;
create policy produits_ajout on public.produits for insert to authenticated with check ((select est_team()));
create policy produits_modif on public.produits for update to authenticated using ((select est_team())) with check ((select est_team()));
create policy produits_suppr on public.produits for delete to authenticated using ((select est_team()));

drop policy roles_ecriture on public.roles;
create policy roles_ajout on public.roles for insert to authenticated with check ((select peut_org()));
create policy roles_modif on public.roles for update to authenticated using ((select peut_org())) with check ((select peut_org()));
create policy roles_suppr on public.roles for delete to authenticated using ((select peut_org()));

-- Index utiles
create index if not exists virements_user on public.virements (user_id);
create index if not exists tx_par on public.transactions (par);
create index if not exists membres_org_role on public.membres_org (role);
