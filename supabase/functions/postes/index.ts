// Edge Function « postes » : comptes des ordis du bar, sans mot de passe.
//
// Un ordi du bar ne se connecte pas avec un mot de passe mais avec son jeton,
// créé quand un membre du bureau clique « Lier cet ordi » (fonction SQL lier_poste).
// Le jeton reste dans le navigateur de cet ordi : sur un autre appareil, le poste
// ne peut ni se connecter ni rien faire.
//
//   POST /functions/v1/postes  { "action": "init" }
//     Crée poste1, poste2, poste3 s'ils n'existent pas (sans mot de passe).
//     Autorisé tant que les 3 postes n'existent pas, ensuite réservé au bureau.
//
//   POST /functions/v1/postes  { "action": "session" }   + en-tête x-barbu-device
//     Si le jeton correspond à un poste lié, renvoie { email, token_hash }.
//     Le site appelle alors supabase.auth.verifyOtp({ type: "magiclink", token_hash })
//     pour ouvrir la session du poste.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-barbu-device",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const POSTES = [1, 2, 3].map((n) => ({ n, email: `poste${n}@barbu.invalid`, libelle: `Ordi du bar n°${n}` }));

const reponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function sha256(texte: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reponse({ erreur: "Méthode non autorisée" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  let corps: { action?: string } = {};
  try { corps = await req.json(); } catch { /* corps vide */ }

  // ---------- Ouverture de session d'un ordi lié ----------
  if (corps.action === "session") {
    const jeton = req.headers.get("x-barbu-device") ?? "";
    if (jeton.length < 32) return reponse({ erreur: "Cet ordi n’est lié à aucun poste" }, 403);
    const { data: poste } = await admin
      .from("postes").select("user_id, libelle").eq("device_hash", await sha256(jeton)).maybeSingle();
    if (!poste) return reponse({ erreur: "Cet ordi n’est lié à aucun poste" }, 403);
    const { data: prof } = await admin.from("profiles").select("email").eq("id", poste.user_id).maybeSingle();
    const email = prof?.email as string | undefined;
    if (!email) return reponse({ erreur: "Poste introuvable" }, 500);
    const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (error) return reponse({ erreur: error.message }, 500);
    return reponse({ email, libelle: poste.libelle, token_hash: data.properties.hashed_token });
  }

  // ---------- Création des trois postes ----------
  if (corps.action === "init") {
    const { count } = await admin.from("postes").select("*", { count: "exact", head: true });
    if ((count ?? 0) >= POSTES.length) {
      // Déjà créés : seul le bureau peut relancer
      const appelant = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
      });
      const { data: bureau } = await appelant.rpc("est_bureau");
      if (!bureau) return reponse({ erreur: "Les postes existent déjà" }, 403);
    }
    const crees: string[] = [];
    for (const p of POSTES) {
      const { data: existe } = await admin.from("profiles").select("id").eq("email", p.email).maybeSingle();
      let id = existe?.id as string | undefined;
      if (!id) {
        const { data, error } = await admin.auth.admin.createUser({
          email: p.email, email_confirm: true,
          user_metadata: { prenom: p.libelle, nom: `poste${p.n}` },
        });
        if (error || !data.user) return reponse({ erreur: error?.message ?? "création impossible" }, 500);
        id = data.user.id;
        crees.push(p.email);
      }
      await admin.from("profiles").update({ type: "poste", prenom: p.libelle, nom: `poste${p.n}` }).eq("id", id);
      await admin.from("postes").upsert({ user_id: id, libelle: p.libelle }, { onConflict: "user_id", ignoreDuplicates: true });
    }
    return reponse({ ok: true, crees });
  }

  return reponse({ erreur: "Action inconnue" }, 400);
});
