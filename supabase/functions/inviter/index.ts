// Edge Function « inviter » : crée des comptes et envoie le mail d'activation.
//
// Appelée par le site (bouton « + Nouveau compte » et « Importer ») :
//   POST /functions/v1/inviter
//   Authorization: Bearer <jeton de la personne connectée>
//   x-barbu-device: <jeton de l'ordi>        (seulement pour les postes)
//   { "comptes": [ { "prenom": "Léa", "nom": "Chevalier", "email": "lea.chevalier@centrale-med.fr",
//                    "promo": 2024, "tel": "06…", "solde": 1250 } ],
//     "envoyer": true }
//
// Règles (les mêmes que dans le prototype) :
//   * un compte à la fois, sans solde : team ou poste ;
//   * import (plusieurs comptes) ou reprise de solde : bureau uniquement ;
//   * e-mail manquant : prenom.nom@centrale-med.fr ;
//   * e-mail déjà utilisé : ignoré.
//
// Déploiement : supabase functions deploy inviter
// Secrets : SUPABASE_URL, SUPABASE_ANON_KEY et SUPABASE_SERVICE_ROLE_KEY sont fournis
// automatiquement. SITE_URL (adresse du site) est facultatif : sans lui, le lien
// d'activation renvoie vers la « Site URL » réglée dans Authentication › URL Configuration.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-barbu-device",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Compte = { prenom?: string; nom?: string; email?: string; promo?: number | string; tel?: string; solde?: number };

const sansAccents = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const mailEcole = (p: string, n: string) => `${sansAccents(p)}.${sansAccents(n)}@centrale-med.fr`;
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function reponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reponse({ erreur: "Méthode non autorisée" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const site = Deno.env.get("SITE_URL") ?? "";

  // Client « au nom de la personne connectée » : sert à vérifier ses droits
  const appelant = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: {
      headers: {
        Authorization: req.headers.get("Authorization") ?? "",
        "x-barbu-device": req.headers.get("x-barbu-device") ?? "",
      },
    },
  });
  const { data: user } = await appelant.auth.getUser();
  if (!user?.user) return reponse({ erreur: "Non connecté" }, 401);

  const [{ data: team }, { data: bureau }] = await Promise.all([
    appelant.rpc("est_team"),
    appelant.rpc("est_bureau"),
  ]);

  let corps: { comptes?: Compte[]; envoyer?: boolean; action?: string; email?: string };
  try { corps = await req.json(); } catch { return reponse({ erreur: "JSON invalide" }, 400); }

  // Renvoyer le mail d'activation à un compte qui ne s'est pas encore connecté
  if (corps.action === "renvoyer") {
    if (!team) return reponse({ erreur: "Réservé à la team" }, 403);
    const email = String(corps.email ?? "").trim().toLowerCase();
    const admin0 = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data: p } = await admin0.from("profiles").select("id, active_le").eq("email", email).maybeSingle();
    if (!p) return reponse({ erreur: "Compte introuvable" }, 404);
    if (p.active_le) return reponse({ erreur: "Ce compte est déjà activé" }, 400);
    const opts = site ? { redirectTo: `${site}` } : undefined;
    let { error } = await admin0.auth.admin.inviteUserByEmail(email, opts);
    if (error) ({ error } = await admin0.auth.resetPasswordForEmail(email, opts));
    if (error) return reponse({ erreur: error.message }, 500);
    await admin0.from("profiles").update({ invite_le: new Date().toISOString(), invite_par: user.user.id }).eq("id", p.id);
    return reponse({ ok: true });
  }
  const comptes = Array.isArray(corps.comptes) ? corps.comptes : [];
  if (!comptes.length) return reponse({ erreur: "Aucun compte" }, 400);
  if (comptes.length > 5000) return reponse({ erreur: "5 000 comptes maximum par import" }, 400);

  const import_ = comptes.length > 1 || comptes.some((c) => Number(c.solde || 0) !== 0);
  if (import_ ? !bureau : !team) {
    return reponse({ erreur: import_ ? "Import réservé au bureau" : "Réservé à la team" }, 403);
  }

  // Client administrateur (clé service) : création des comptes
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const resultat = { crees: 0, soldes_repris: 0, ignores: [] as { ligne: number; raison: string }[] };

  // Traitement en parallèle (8 à la fois) pour tenir dans le temps limite de la fonction
  const traiter = async (i: number) => {
    const c = comptes[i];
    const prenom = String(c.prenom ?? "").trim();
    const nom = String(c.nom ?? "").trim();
    if (!prenom || !nom) { resultat.ignores.push({ ligne: i + 1, raison: "prénom ou nom manquant" }); return; }
    const email = (String(c.email ?? "").trim() || mailEcole(prenom, nom)).toLowerCase();
    if (!MAIL.test(email)) { resultat.ignores.push({ ligne: i + 1, raison: `e-mail invalide : ${email}` }); return; }

    const { data: existe } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
    if (existe) { resultat.ignores.push({ ligne: i + 1, raison: `déjà existant : ${email}` }); return; }

    const meta = {
      prenom, nom,
      promo: c.promo ? String(c.promo) : "",
      tel: c.tel ? String(c.tel) : "",
      invite_par: user.user.id,
    };

    const { data: cree, error } = corps.envoyer === false
      ? await admin.auth.admin.createUser({ email, email_confirm: false, user_metadata: meta })
      : await admin.auth.admin.inviteUserByEmail(email, site ? { data: meta, redirectTo: `${site}` } : { data: meta });
    if (error || !cree?.user) {
      resultat.ignores.push({ ligne: i + 1, raison: error?.message ?? "erreur inconnue" });
      return;
    }
    resultat.crees++;
    await admin.from("profiles").update(
      corps.envoyer === false ? { invite_par: user.user.id } : { invite_le: new Date().toISOString(), invite_par: user.user.id },
    ).eq("id", cree.user.id);

    const solde = Math.round(Number(c.solde || 0));
    if (solde) {
      const { error: e2 } = await admin.rpc("reprendre_solde", { p_user: cree.user.id, p_montant: solde, p_par: user.user.id });
      if (e2) resultat.ignores.push({ ligne: i + 1, raison: `compte créé mais solde non repris : ${e2.message}` });
      else resultat.soldes_repris += solde;
    }
  };
  let suivant = 0;
  const ouvrier = async () => {
    while (suivant < comptes.length) {
      const i = suivant++;
      try { await traiter(i); } catch (e) { resultat.ignores.push({ ligne: i + 1, raison: String((e as Error)?.message ?? e) }); }
    }
  };
  await Promise.all(Array.from({ length: Math.min(8, comptes.length) }, ouvrier));
  resultat.ignores.sort((x, y) => x.ligne - y.ligne);

  return reponse(resultat);
});
