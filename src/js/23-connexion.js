/* ---------- connexion ---------- */
const AERR = m => {
  m = String(m || '');
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/Email not confirmed/i.test(m))
    return 'Confirme d’abord ton adresse : clique sur le lien reçu par mail.';
  if (/rate limit|too many/i.test(m)) return 'Trop d’essais : patiente quelques minutes.';
  if (/Password should be at least/i.test(m)) return 'Mot de passe trop court (8 caractères minimum).';
  if (/already registered|already been registered/i.test(m)) return 'Un compte existe déjà avec cet e-mail.';
  if (/fetch|network/i.test(m)) return 'Pas de connexion internet.';
  return m;
};
async function posteSession() {
  try {
    const { data, error } = await sb.functions.invoke('postes', {
      body: { action: 'session' },
      headers: { 'x-barbu-device': devTok() }
    });
    if (error || !data || !data.token_hash) return null;
    const r = await sb.auth.verifyOtp({ type: 'magiclink', token_hash: data.token_hash });
    return (r.data && r.data.session) || null;
  } catch (e) {
    return null;
  }
}
async function enter(session, opts = {}) {
  app.innerHTML = '<p class="boot">Chargement des données…</p>';
  try {
    await sbLoad();
  } catch (e) {
    if (!cacheLoad(session.user.id)) {
      LIVE_ERR = 'Impossible de charger les données. Vérifie la connexion internet puis recharge la page.';
      S = null;
      me = null;
      return render();
    }
    toast('Hors ligne : données de la dernière connexion');
  }
  const u = byId(session.user.id);
  if (!u) {
    LIVE_ERR = 'Ton profil est introuvable. Contacte le bureau du Bar’Bu.';
    me = null;
    return render();
  }
  if (u.role === 'supprime') {
    await sb.auth.signOut();
    LIVE_ERR = 'Ce compte a été supprimé.';
    me = null;
    return render();
  }
  if (u.role === 'poste') {
    ls.set(LIEK, '1');
    ss.del(NOAUTO);
  }
  me = u;
  asAdmin = u.role === 'poste' || !!u.adm;
  lastAct = Date.now();
  jInit();
  sbRealtime();
  obFlush();
  if (AUTHT) {
    authMode = AUTHT;
    return render();
  }
  const v = asAdmin ? 'caisse' : 'compte';
  if (opts.keepHash && location.hash.length > 1) route();
  else if (location.hash.slice(1) !== v) location.hash = v;
  else route();
}
function login(u, adm) {
  me = u;
  asAdmin = !!adm;
  lastAct = Date.now();
  const v = adm ? 'caisse' : 'compte';
  if (location.hash.slice(1) !== v) location.hash = v;
  else route();
}
async function logout() {
  setOpen = false;
  R.open = false;
  const wasPoste = me && me.role === 'poste';
  me = null;
  asAdmin = false;
  C.sel = null;
  C.cart.clear();
  authMode = 'login';
  AUTHT = '';
  if (wasPoste) ss.set(NOAUTO, '1');
  try {
    if (RT) sb.removeChannel(RT);
    RT = null;
  } catch (e) {}
  history.replaceState(null, '', location.pathname + location.search);
  render();
  try {
    await sb.auth.signOut({ scope: 'local' });
  } catch (e) {}
  if (!wasPoste && ls.get(LIEK) && !offline()) {
    try {
      const se = await posteSession();
      if (se) enter(se);
    } catch (e) {}
  }
}

let LIVE_MSG = '';
const emptyS = () => ({
  v: 5,
  live: 1,
  cfg: { decouvert: 1000, decTeam: 5000, roles: [], iban: '', titulaire: '' },
  users: [],
  prods: [],
  tx: [],
  moves: [],
  reqs: [],
  bde: [],
  aff: affFrom(null),
  seq: { u: 0, t: 0, m: 0, a: 1 }
});
(async () => {
  DEV = '__ici__';
  S = emptyS();
  idx();
  const h = location.hash;
  AUTHT = /type=invite/.test(h) ? 'invite' : /type=recovery/.test(h) ? 'recovery' : '';
  const er = /error_description=([^&]+)/.exec(h);
  if (er) {
    LIVE_MSG = decodeURIComponent(er[1].replace(/\+/g, ' '));
    history.replaceState(null, '', location.pathname + location.search);
  }
  if (!sbInit()) {
    LIVE_ERR = 'Connexion impossible : vérifie internet puis recharge la page.';
    return render();
  }
  sb.auth.onAuthStateChange(ev => {
    if (ev === 'PASSWORD_RECOVERY' && AUTHT !== 'invite') {
      AUTHT = 'recovery';
      authMode = 'recovery';
      if (me) render();
    }
    if (ev === 'SIGNED_OUT' && me) {
      me = null;
      asAdmin = false;
      authMode = 'login';
      render();
    }
  });
  app.innerHTML = '<p class="boot">Connexion…</p>';
  let session = null;
  try {
    session = (await sb.auth.getSession()).data.session;
  } catch (e) {}
  if (!session && ls.get(LIEK) && !ss.get(NOAUTO) && !offline()) session = await posteSession();
  if (session) await enter(session, { keepHash: !AUTHT });
  else {
    if (AUTHT) {
      AUTHT = '';
      LIVE_MSG =
        LIVE_MSG ||
        'Ce lien n’est plus valable : demande un nouveau lien ou utilise « Mot de passe oublié ».';
    }
    me = null;
    render();
  }
})();
