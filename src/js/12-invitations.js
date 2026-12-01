/* ---------- invitations : un admin crée le compte, la personne l'active par mail ---------- */
const NU = { open: false, sent: null };
const INV_DAYS = 7;
const newTok = () => {
  const a = new Uint8Array(18);
  crypto.getRandomValues(a);
  return [...a]
    .map(x => x.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, 24);
};
const invLink = t => location.href.split('#')[0] + '#activer/' + t;
const invState = u => (!u.inv ? null : u.inv.exp < Date.now() ? 'expirée' : 'envoyée');
function sendInvite(u) {
  u.inv = {
    t: newTok(),
    ts: Date.now(),
    exp: Date.now() + INV_DAYS * 86400000,
    n: (u.inv?.n || 0) + 1,
    by: me.id
  };
  save();
  return u.inv.t;
}
function nuModal() {
  const s = NU.sent && (byId(NU.sent) || NU.snap);
  const body = s
    ? `<div class="rok" style="text-align:left"><b style="font-size:18px">Invitation envoyée</b><p style="margin:6px 0 0">Un mail d’activation est parti à <b>${esc(s.email)}</b>. ${esc(s.prenom)} choisira son mot de passe et renseignera son numéro. Le lien est valable 24 h.</p></div>
<div hidden><small></small><p><b>Objet :</b> Active ton compte Bar’Bu</p><p>Salut ${esc(s.prenom)},<br>un compte Bar’Bu vient d’être créé pour toi${s.solde ? ` avec un solde de ${eur(s.solde)}` : ''}. Clique sur le lien pour choisir ton mot de passe :</p><a class="btn acc" href="${esc(invLink(s.inv.t))}" target="_blank" rel="noopener">Activer mon compte</a></div>
 <div class="row2"><button type="button" class="btn ghost" id="nuagain">Créer un autre compte</button><button type="button" class="btn acc" id="nuclose2">Terminé</button></div>`
    : `<form id="nuf" class="rform" novalidate><div class="row2"><label>Prénom<input name="prenom" required autocomplete="off"></label><label>Nom<input name="nom" required autocomplete="off"></label></div>
 <label>E-mail<input name="email" type="email" required autocomplete="off" placeholder="prenom.nom@centrale-med.fr" aria-describedby="nuemh"></label><small class="legend" id="nuemh" style="margin:-6px 0 0">Proposé à partir du prénom et du nom : tu peux le modifier.</small>
 <div class="row2"><label>Promo <small class="legend">(facultatif)</small><input name="promo" inputmode="numeric" maxlength="4" placeholder="2026"></label><label>Solde de départ <small class="legend">(facultatif)</small><input name="solde" inputmode="decimal" placeholder="0,00"></label></div>
 <p class="legend" style="margin:0">La personne reçoit un mail pour activer son compte : elle choisit son mot de passe et renseigne son numéro.</p><p class="err" id="nuerr" role="alert"></p>
 <button class="btn acc big">Créer et envoyer l’invitation</button></form>`;
  return `<div class="modal" id="numodal"><div class="card mbox" role="dialog" aria-modal="true" aria-labelledby="nut"><div class="hh" style="margin-bottom:14px"><h2 id="nut">${s ? 'Compte créé' : 'Nouveau compte'}</h2><button type="button" class="x" id="nuclose" aria-label="Fermer">×</button></div>${body}</div></div>`;
}
function createInvite(f) {
  const g = k => String(new FormData(f).get(k) || '').trim(),
    err = $('#nuerr'),
    em = g('email').toLowerCase();
  err.textContent = '';
  if (!asAdmin) return;
  if (!g('prenom') || !g('nom')) return (err.textContent = 'Prénom et nom obligatoires.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return (err.textContent = 'E-mail invalide.');
  if (S.users.some(u => u.email === em)) return (err.textContent = 'Un compte existe déjà avec cet e-mail.');
  const sr = g('solde'),
    so = sr ? parseEur(sr.replace(/\s|€/g, '')) : 0;
  if (sr && !(Math.abs(so) <= 100000)) return (err.textContent = 'Solde de départ invalide.');
  const pr = g('promo');
  if (pr && !/^\d{4}$/.test(pr)) return (err.textContent = 'Promo : une année sur 4 chiffres.');
  const u = {
    id: 'U' + pad(++S.seq.u, 5),
    role: 'client',
    prenom: g('prenom'),
    nom: g('nom'),
    surnom: '',
    promo: pr,
    email: em,
    tel: '',
    salt: null,
    pwd: null,
    solde: so || 0,
    ts: Date.now(),
    mailOk: false,
    by: me.id
  };
  S.users.push(u);
  if (so)
    txAdd({ id: nid('t'), ts: Date.now(), uid: u.id, type: 'recharge', m: so, via: 'reprise', by: me.id });
  sendInvite(u);
  idx();
  NU.sent = u.id;
  NU.snap = { ...u };
  save();
  render();
  $('#nuclose2')?.focus();
}
const AC = { tok: null };
function actUser() {
  return AC.tok ? S.users.find(u => u.inv && u.inv.t === AC.tok) : null;
}
function activateHTML() {
  const u = actUser(),
    ok = u && u.inv.exp > Date.now();
  return `<div class="auth"><div class="auth-art"><img class="glass" src="${LOGO}" alt="Logo Bar'Bu"><h1>Bar'Bu</h1><p>Le bar de l'école. Ton compte, ton solde, ton historique.</p></div>
 <div class="card authf vfy">${
   ok
     ? `<div><h2 style="margin:0 0 6px">Active ton compte</h2><p class="legend" style="margin:0">Salut <b>${esc(u.prenom)}</b> ! Ton compte Bar’Bu est prêt pour <b>${esc(u.email)}</b>${u.solde ? `, avec un solde de <b>${eur(u.solde)}</b>` : ''}. Choisis ton mot de passe pour te connecter.</p></div>
 <form id="actf" novalidate style="display:grid;gap:12px"><label>Mot de passe${pwIn('pwd', 'new-password', 'minlength="8" aria-describedby="acth"')}</label><small class="legend" id="acth" style="margin:-8px 0 0">8 caractères minimum.</small>
 <label>Confirmer le mot de passe${pwIn('pwd2', 'new-password')}</label>
 <label>Numéro de téléphone<input name="tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="06 12 34 56 78" required></label>
 ${u.promo ? '' : '<label>Promo (année d’arrivée)<input name="promo" inputmode="numeric" maxlength="4" placeholder="2026" required></label>'}
 <p class="err" id="aerr" role="alert"></p><button class="btn acc big">Activer mon compte</button></form>`
     : `<div><h2 style="margin:0 0 6px">${u ? 'Lien expiré' : 'Lien invalide'}</h2><p class="legend" style="margin:0">${u ? `Ce lien d’activation a expiré. Demande à un membre du Bar’Bu de te renvoyer l’invitation.` : `Ce lien n’est pas (ou plus) valable : le compte est peut-être déjà activé. Essaie de te connecter, ou utilise « Mot de passe oublié ».`}</p></div>`
 }
 <div class="vlinks"><button type="button" class="link" id="actback">Aller à la connexion</button></div></div></div>`;
}
