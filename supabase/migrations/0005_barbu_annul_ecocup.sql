-- Annuler un achat dont l'Ecocup a déjà été rendu ferait gagner la consigne deux fois.
create or replace function public.annuler(p_tx uuid, p_annul uuid)
 returns transactions
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare t transactions; v_tx transactions; a jsonb; v_solde int; v_eco int;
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
  if t.type = 'achat' and t.ts >= debut_soiree() then
    select coalesce(sum((a2->>'q')::int),0) into v_eco
      from jsonb_array_elements(t.articles) a2
      join produits pr on pr.id = (a2->>'id')::bigint and pr.ecocup;
    if v_eco > 0 and ecocups_a_rendre(t.user_id) - v_eco < 0 then
      raise exception 'Ecocup déjà rendu : annule d''abord le retour Ecocup';
    end if;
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
end $function$;
