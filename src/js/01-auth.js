/* ---------- auth ---------- */
const LOGO = 'img/logo.webp'; // logo Bar'Bu (fichier séparé, mis en cache pour le hors ligne)
const VF = { uid: null, edit: false };
function verifyHTML() {
  const u = byId(VF.uid);
  if (!u) {
    authMode = 'login';
    return authHTML();
  }
  const mv = u.mv || {};
  return `<div class="auth"><div class="auth-art"><img class="glass" src="${LOGO}" alt="Logo Bar'Bu"><h1>Bar'Bu</h1><p>Le bar de l'école. Ton compte, ton solde, ton historique.</p></div>
 <div class="card authf vfy">
 <div><h2 style="margin:0 0 6px">Confirme ton adresse e-mail</h2><p class="legend" style="margin:0">On t’a envoyé un code à 6 chiffres à <b>${esc(u.email)}</b>. Il est valable 15 minutes.</p></div>
 <div class="demo-code" role="note"><span>Version de test : aucun mail n’est vraiment envoyé.</span><b>Ton code : ${esc(mv.c || '')}</b></div>
 ${
   VF.edit
     ? `<form class="vef" id="vef" novalidate><label>Nouvelle adresse e-mail<input name="email" type="email" required autocomplete="email" value="${esc(u.email)}"></label><div class="row2"><button type="button" class="btn ghost" id="vedit">Annuler</button><button class="btn acc">Envoyer le code</button></div></form>`
     : `<form id="vf" novalidate style="display:grid;gap:12px"><label>Code reçu par mail<input id="vcode" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="••••••" required aria-describedby="aerr"></label>
 <p class="err" id="aerr" role="alert"></p>
 <button class="btn acc big">Confirmer mon adresse</button></form>
 <div class="vlinks"><button type="button" class="link" id="vresend">Renvoyer le code</button><button type="button" class="link" id="vedit">Modifier l’adresse</button><button type="button" class="link" id="vback">Retour à la connexion</button></div>`
 }
 </div></div>`;
}
function sendCode(u, force) {
  const now = Date.now();
  if (!force && u.mv && u.mv.exp > now && u.mv.n < 5) {
    VF.uid = u.id;
    authMode = 'verify';
    return;
  }
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  u.mv = { c: String(a[0] % 1000000).padStart(6, '0'), exp: now + 15 * 60000, n: 0, sent: now };
  save();
  VF.uid = u.id;
  VF.edit = false;
  authMode = 'verify';
}
function onVerify() {
  const u = byId(VF.uid),
    inp = $('#vcode'),
    err = $('#aerr');
  if (!u || !inp) return;
  const v = inp.value.replace(/\D/g, '');
  err.textContent = '';
  if (v.length !== 6) return (err.textContent = 'Le code fait 6 chiffres.');
  const mv = u.mv;
  if (!mv || mv.exp < Date.now()) return (err.textContent = 'Code expiré : clique sur « Renvoyer le code ».');
  if (mv.n >= 5) return (err.textContent = 'Trop d’essais : clique sur « Renvoyer le code ».');
  if (v !== mv.c) {
    mv.n++;
    save();
    inp.select();
    return (err.textContent =
      mv.n >= 5
        ? 'Code incorrect. Trop d’essais : renvoie un nouveau code.'
        : `Code incorrect, encore ${5 - mv.n} essai${5 - mv.n > 1 ? 's' : ''}.`);
  }
  u.mailOk = true;
  delete u.mv;
  save();
  VF.uid = null;
  authMode = 'login';
  toast('Adresse e-mail confirmée, bienvenue !');
  login(u);
}
const FP = { uid: null, email: '', step: 'mail' };
function forgotHTML() {
  const u = FP.uid && byId(FP.uid);
  return `<div class="auth"><div class="auth-art"><img class="glass" src="${LOGO}" alt="Logo Bar'Bu"><h1>Bar'Bu</h1><p>Le bar de l'école. Ton compte, ton solde, ton historique.</p></div>
 <div class="card authf vfy"><div><h2 style="margin:0 0 6px">Mot de passe oublié</h2>
 ${
   FP.step === 'mail'
     ? `<p class="legend" style="margin:0">Indique l’adresse e-mail de ton compte : on t’envoie un code pour choisir un nouveau mot de passe.</p></div>
 <form id="fpm" novalidate style="display:grid;gap:12px"><label>E-mail<input name="email" type="email" required autocomplete="email" value="${esc(FP.email)}"></label><p class="err" id="aerr" role="alert"></p><button class="btn acc big">Envoyer le code</button></form>`
     : `<p class="legend" style="margin:0">Si un compte existe pour <b>${esc(FP.email)}</b>, un code à 6 chiffres vient d’y être envoyé. Il est valable 15 minutes.</p></div>
 ${u && u.rc ? `<div class="demo-code" role="note"><span>Version de test : aucun mail n’est vraiment envoyé.</span><b>Ton code : ${esc(u.rc.c)}</b></div>` : ''}
 <form id="fpc" novalidate style="display:grid;gap:12px"><label>Code reçu par mail<input id="fpcode" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" required></label>
 <label>Nouveau mot de passe${pwIn('pwd', 'new-password', 'minlength="8"')}</label><label>Confirmer le mot de passe${pwIn('pwd2', 'new-password')}</label>
 <p class="err" id="aerr" role="alert"></p><button class="btn acc big">Changer mon mot de passe</button></form>
 <div class="vlinks"><button type="button" class="link" id="fpresend">Renvoyer le code</button><button type="button" class="link" id="fpother">Autre adresse</button></div>`
 }
 <div class="vlinks"><button type="button" class="link" id="fpback">Retour à la connexion</button></div>
 <p class="legend" style="margin:0;text-align:center">Ordis du bar : le président, le VP ou le trésorier change leur mot de passe dans Paramètres › PC du bar.</p></div></div>`;
}

function fpSend(em) {
  const u = S.users.find(x => x.role === 'client' && !x.off && x.email === em);
  FP.email = em;
  FP.step = 'code';
  FP.uid = u ? u.id : null;
  if (u) {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    u.rc = {
      c: String(a[0] % 1000000).padStart(6, '0'),
      exp: Date.now() + 15 * 60000,
      n: 0,
      sent: Date.now()
    };
    save();
  }
}
async function fpReset(f) {
  const g = k => String(new FormData(f).get(k) || '').trim(),
    err = $('#aerr'),
    u = FP.uid && byId(FP.uid),
    c = g('code').replace(/\D/g, '');
  err.textContent = '';
  if (c.length !== 6) return (err.textContent = 'Le code fait 6 chiffres.');
  if (g('pwd').length < 8) return (err.textContent = 'Mot de passe : 8 caractères minimum.');
  if (g('pwd') !== g('pwd2')) return (err.textContent = 'Les mots de passe ne correspondent pas.');
  if (!u || !u.rc) return (err.textContent = 'Code incorrect.');
  if (u.rc.exp < Date.now()) return (err.textContent = 'Code expiré : clique sur « Renvoyer le code ».');
  if (u.rc.n >= 5) return (err.textContent = 'Trop d’essais : clique sur « Renvoyer le code ».');
  if (c !== u.rc.c) {
    u.rc.n++;
    save();
    return (err.textContent =
      u.rc.n >= 5
        ? 'Code incorrect. Trop d’essais : renvoie un nouveau code.'
        : `Code incorrect, encore ${5 - u.rc.n} essai${5 - u.rc.n > 1 ? 's' : ''}.`);
  }
  u.salt = rs();
  u.pwd = await hash(g('pwd'), u.salt);
  u.mailOk = true;
  lockSet(norm(u.email).replace(/\s+/g, ' '), null);
  delete u.rc;
  delete u.mv;
  save();
  FP.uid = null;
  FP.step = 'mail';
  authMode = 'login';
  toast('Mot de passe changé, tu es connecté');
  login(u, !!u.adm);
}
const pwIn = (name, ac, extra = '') =>
  `<span class="pw"><input name="${name}" type="password" required autocomplete="${ac}" ${extra}><button type="button" class="eye" data-eye aria-label="Afficher le mot de passe" aria-pressed="false"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></span>`;
const LKK = 'barbu_lock';
function lockGet(id) {
  try {
    return JSON.parse(localStorage.getItem(LKK) || '{}')[id] || { n: 0, until: 0 };
  } catch (e) {
    return { n: 0, until: 0 };
  }
}
function lockSet(id, v) {
  try {
    const o = JSON.parse(localStorage.getItem(LKK) || '{}');
    if (v) o[id] = v;
    else delete o[id];
    localStorage.setItem(LKK, JSON.stringify(o));
  } catch (e) {}
}
const AUTHWRAP = inner =>
  `<div class="auth"><div class="auth-art"><img class="glass" src="${LOGO}" alt="Logo Bar'Bu"><h1>Bar'Bu</h1><p>Le bar de l'école. Ton compte, ton solde, ton historique.</p></div><div class="card authf vfy">${inner}</div></div>`;
function authHTML() {
  const m = authMode;
  if (LIVE_ERR)
    return AUTHWRAP(
      `<div><h2 style="margin:0 0 6px">Oups</h2><p class="legend" style="margin:0">${esc(LIVE_ERR)}</p></div><button type="button" class="btn acc big" id="reloadp">Réessayer</button>`
    );
  if (AUTHT === 'invite' && me)
    return AUTHWRAP(`<div><h2 style="margin:0 0 6px">Active ton compte</h2><p class="legend" style="margin:0">Salut <b>${esc(me.prenom)}</b> ! Choisis ton mot de passe pour finir l’activation de ton compte Bar’Bu (<b>${esc(me.email)}</b>).</p></div>
 <form id="actf" novalidate style="display:grid;gap:12px"><label>Mot de passe${pwIn('pwd', 'new-password', 'minlength="8" aria-describedby="acth"')}</label><small class="legend" id="acth" style="margin:-8px 0 0">8 caractères minimum.</small>
 <label>Confirmer le mot de passe${pwIn('pwd2', 'new-password')}</label>
 <label>Numéro de téléphone<input name="tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="06 12 34 56 78" value="${esc(me.tel || '')}" required></label>
 <label>Surnom (optionnel)<input name="surnom" maxlength="30" value="${esc(me.surnom || '')}"></label>
 <p class="err" id="aerr" role="alert"></p><button class="btn acc big">Activer mon compte</button></form>`);
  if (AUTHT === 'recovery' && me)
    return AUTHWRAP(`<div><h2 style="margin:0 0 6px">Nouveau mot de passe</h2><p class="legend" style="margin:0">Choisis un nouveau mot de passe pour <b>${esc(me.email)}</b>.</p></div>
 <form id="npf" novalidate style="display:grid;gap:12px"><label>Nouveau mot de passe${pwIn('pwd', 'new-password', 'minlength="8"')}</label><label>Confirmer${pwIn('pwd2', 'new-password')}</label><p class="err" id="aerr" role="alert"></p><button class="btn acc big">Enregistrer</button></form>`);
  if (m === 'checkmail')
    return AUTHWRAP(`<div><h2 style="margin:0 0 6px">Vérifie ta boîte mail</h2><p class="legend" style="margin:0">On t’a envoyé un lien à <b>${esc(FP.email)}</b>. Clique dessus pour confirmer ton adresse : ton compte sera alors actif. Pense à regarder dans les spams.</p></div>
 <div class="vlinks"><button type="button" class="link" id="vresend">Renvoyer le mail</button><button type="button" class="link" id="vback">Retour à la connexion</button></div>`);
  if (m === 'forgot')
    return AUTHWRAP(
      FP.step === 'sent'
        ? `<div><h2 style="margin:0 0 6px">Mail envoyé</h2><p class="legend" style="margin:0">Si un compte existe pour <b>${esc(FP.email)}</b>, un lien pour choisir un nouveau mot de passe vient d’y être envoyé. Il est valable 24 h.</p></div><div class="vlinks"><button type="button" class="link" id="fpother">Autre adresse</button><button type="button" class="link" id="fpback">Retour à la connexion</button></div>`
        : `<div><h2 style="margin:0 0 6px">Mot de passe oublié</h2><p class="legend" style="margin:0">Indique l’adresse e-mail de ton compte : on t’envoie un lien pour choisir un nouveau mot de passe.</p></div>
 <form id="fpm" novalidate style="display:grid;gap:12px"><label>E-mail<input name="email" type="email" required autocomplete="email" value="${esc(FP.email)}"></label><p class="err" id="aerr" role="alert"></p><button class="btn acc big">Envoyer le lien</button></form>
 <div class="vlinks"><button type="button" class="link" id="fpback">Retour à la connexion</button></div>`
    );
  return `<div class="auth"><div class="auth-art"><img class="glass" src="${LOGO}" alt="Logo Bar'Bu"><h1>Bar'Bu</h1><p>Le bar de l'école. Ton compte, ton solde, ton historique.</p></div>
 <form class="card authf" id="af" novalidate>
 <div class="seg">${[
   ['login', 'Connexion'],
   ['signup', 'Créer un compte']
 ]
   .map(([k, l]) => `<button type="button" data-mode="${k}" class="${m === k ? 'on' : ''}">${l}</button>`)
   .join('')}</div>
 ${LIVE_MSG ? `<p class="err" role="alert" style="margin:0">${esc(LIVE_MSG)}</p>` : ''}
 ${m === 'login' ? `<label>E-mail<input name="login" type="email" autocomplete="username" required></label>` : ''}
 ${m === 'signup' ? `<div class="row2"><label>Prénom<input name="prenom" required autocomplete="given-name"></label><label>Nom<input name="nom" required autocomplete="family-name"></label></div><div class="row2"><label>Promo (année d’arrivée)<select name="promo" required>${promoOpts('')}</select></label><label>Surnom (optionnel)<input name="surnom" maxlength="30" autocomplete="nickname"></label></div>` : ''}
 ${m === 'signup' ? `<div class="row2 r2m"><label>E-mail<input name="email" type="email" required autocomplete="email"></label><label>Téléphone<input name="tel" type="tel" required autocomplete="tel" placeholder="06 12 34 56 78"></label></div>` : ''}
 <label>Mot de passe${pwIn('pwd', m === 'signup' ? 'new-password' : 'current-password', m === 'signup' ? 'minlength="8" aria-describedby="pwh"' : '')}</label>${m === 'signup' ? '<small class="legend" id="pwh" style="margin:-8px 0 0">8 caractères minimum.</small>' : ''}${m === 'login' ? '<div class="lrow"><label class="chk"><input type="checkbox" name="keep" checked> Rester connecté</label><button type="button" class="link fplink" id="fpopen">Mot de passe oublié ?</button></div>' : ''}
 ${m === 'signup' ? `<label>Confirmer le mot de passe${pwIn('pwd2', 'new-password')}</label>` : ''}
 <p class="err" id="aerr"></p>
 <button class="btn acc big">${m === 'signup' ? 'Créer mon compte' : 'Se connecter'}</button>
 ${m === 'login' && ls.get(LIEK) ? `<button type="button" class="btn ghost" id="posterel">Ouvrir la session de l’ordi du bar</button>` : ''}
 </form></div>`;
}
async function onAuth(f) {
  const g = k => String(new FormData(f).get(k) || '').trim();
  const err = $('#aerr');
  err.textContent = '';
  LIVE_MSG = '';
  const btn = f.querySelector('button.big');
  if (offline()) return (err.textContent = 'Pas de connexion internet.');
  if (authMode === 'signup') {
    const em = g('email').toLowerCase();
    if (!g('prenom') || !g('nom')) return (err.textContent = 'Prénom et nom obligatoires.');
    if (!g('promo')) return (err.textContent = 'Indique ta promo (année d’arrivée).');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return (err.textContent = 'E-mail invalide.');
    const tel = normTel(g('tel'));
    if (!tel) return (err.textContent = 'Numéro de téléphone invalide.');
    if (g('pwd').length < 8) return (err.textContent = 'Mot de passe : 8 caractères minimum.');
    if (g('pwd') !== g('pwd2')) return (err.textContent = 'Les mots de passe ne correspondent pas.');
    btn.disabled = true;
    const { error } = await sb.auth.signUp({
      email: em,
      password: g('pwd'),
      options: {
        emailRedirectTo: siteUrl(),
        data: { prenom: g('prenom'), nom: g('nom'), promo: g('promo'), tel, surnom: g('surnom').slice(0, 30) }
      }
    });
    btn.disabled = false;
    if (error) return (err.textContent = AERR(error.message));
    FP.email = em;
    authMode = 'checkmail';
    return render();
  }
  const em = g('login').toLowerCase(),
    pw = g('pwd');
  if (!em || !pw) return (err.textContent = 'Indique ton e-mail et ton mot de passe.');
  if (!em.includes('@')) return (err.textContent = 'Connecte-toi avec ton adresse e-mail.');
  ls.set(KEEPK, new FormData(f).get('keep') ? '1' : '0');
  btn.disabled = true;
  btn.textContent = 'Connexion…';
  const { data, error } = await sb.auth.signInWithPassword({ email: em, password: pw });
  if (error) {
    btn.disabled = false;
    btn.textContent = 'Se connecter';
    return (err.textContent = AERR(error.message));
  }
  ss.del(NOAUTO);
  await enter(data.session);
}
async function onActivate(f) {
  const g = k => String(new FormData(f).get(k) || '').trim(),
    err = $('#aerr');
  err.textContent = '';
  if (g('pwd').length < 8) return (err.textContent = 'Mot de passe : 8 caractères minimum.');
  if (g('pwd') !== g('pwd2')) return (err.textContent = 'Les mots de passe ne correspondent pas.');
  const tel = normTel(g('tel'));
  if (!tel) return (err.textContent = 'Numéro de téléphone invalide.');
  const { error } = await sb.auth.updateUser({ password: g('pwd') });
  if (error) return (err.textContent = AERR(error.message));
  await sb.rpc('maj_mon_profil', { p_surnom: g('surnom'), p_tel: tel });
  me.tel = tel;
  me.surnom = g('surnom');
  me.mailOk = true;
  delete me.inv;
  delete me.pend;
  AUTHT = '';
  authMode = 'login';
  history.replaceState(null, '', location.pathname + location.search);
  snapshot();
  toast('Compte activé, bienvenue !');
  login(me, asAdmin);
}
async function onNewPwd(f) {
  const g = k => String(new FormData(f).get(k) || ''),
    err = $('#aerr');
  err.textContent = '';
  if (g('pwd').length < 8) return (err.textContent = 'Mot de passe : 8 caractères minimum.');
  if (g('pwd') !== g('pwd2')) return (err.textContent = 'Les mots de passe ne correspondent pas.');
  const { error } = await sb.auth.updateUser({ password: g('pwd') });
  if (error) return (err.textContent = AERR(error.message));
  AUTHT = '';
  authMode = 'login';
  history.replaceState(null, '', location.pathname + location.search);
  toast('Mot de passe changé');
  login(me, asAdmin);
}
async function changePwd(f) {
  const g = k => String(new FormData(f).get(k) || ''),
    u = byId(me.id);
  if (!u) return;
  if (g('pwd').length < 8) return toast('Nouveau mot de passe : 8 caractères minimum.');
  if (g('pwd') !== g('pwd2')) return toast('Les mots de passe ne correspondent pas.');
  const c = await sb.auth.signInWithPassword({ email: u.email, password: g('old') });
  if (c.error) return toast('Mot de passe actuel incorrect.');
  const { error } = await sb.auth.updateUser({ password: g('pwd') });
  if (error) return toast(AERR(error.message));
  f.reset();
  toast('Mot de passe changé');
}
