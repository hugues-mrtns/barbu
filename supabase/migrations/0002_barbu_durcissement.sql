-- Durcissement après l'analyse de sécurité de Supabase
alter function public.debut_soiree() set search_path = public;
alter function public.proteger_profil() set search_path = public;
-- Les fonctions de trigger ne doivent pas être appelables depuis l'API
revoke execute on function public.nouveau_compte() from authenticated;
revoke execute on function public.compte_active() from authenticated;
revoke execute on function public.proteger_profil() from authenticated;
