/* ---------- recharges en ligne et virements ---------- */
const R = { open: false, step: 'choix', amt: 0 };
const refOf = u => 'BARBU U' + String(u.numero || 0).padStart(5, '0');
function rModal() {
  const u = byId(me.id),
    a = R.amt;
  let body = '';
  if (R.step === 'choix')
    body = `<form id="ramtf" class="rform" novalidate><label>Montant à recharger (€)<input id="ramt2" name="m" inputmode="decimal" placeholder="Ex. 20" value="${a ? (a / 100).toFixed(2).replace('.', ',') : ''}" required aria-describedby="rerr"></label><p class="legend" style="margin:-4px 0 0">Entre 5 € et 200 €.</p><p class="err" id="rerr" role="alert"></p>
  <button class="btn acc big" name="via" value="vir">Par virement bancaire</button><button class="btn ghost" name="via" value="carte" disabled>HelloAsso · bientôt</button></form>`;
  else if (R.step === 'carte')
    body = `<div class="ha"><div class="ha-h"><b>HelloAsso</b><span>Paiement sécurisé</span></div><div class="ha-b"><span>${esc(S.cfg.titulaire)} · recharge de compte</span><b>${eur(a)}</b><small>Pour ${esc(u.prenom)} ${esc(u.nom)}</small></div></div>
  <div class="demo-code" role="note"><span>Version de test : aucun paiement réel. Le vrai site t’enverra sur la page HelloAsso pour payer.</span></div>
  <div class="row2"><button class="btn ghost" id="rback">Retour</button><button class="btn acc" id="rpay">Simuler le paiement</button></div>`;
  else if (R.step === 'vir')
    body = `<p class="legend" style="margin:0 0 12px">Fais un virement de <b>${eur(a)}</b> avec ces informations, puis confirme ici.</p>
  <dl class="infos vinfo"><dt>Bénéficiaire</dt><dd>${esc(S.cfg.titulaire)}</dd><dt>IBAN</dt><dd><code>${esc(S.cfg.iban)}</code> <button class="mini" data-copy="${esc(S.cfg.iban.replace(/\s/g, ''))}">Copier</button></dd><dt>Montant</dt><dd>${eur(a)}</dd><dt>Référence</dt><dd><code>${esc(refOf(u))}</code> <button class="mini" data-copy="${esc(refOf(u))}">Copier</button></dd></dl>
  <p class="legend" style="margin:10px 0 14px">Mets bien la référence dans le libellé du virement : c’est elle qui permet au trésorier de créditer ton compte.</p>
  <div class="row2"><button class="btn ghost" id="rback">Retour</button><button class="btn acc" id="rvir">J’ai fait le virement</button></div>`;
  else if (R.step === 'okc')
    body = `<div class="rok"><b>+${eur(a)}</b><p>Ton compte est crédité. Nouveau solde : <b>${eur(u.solde)}</b>.</p></div><button class="btn acc big" id="rclose2" style="width:100%">Fermer</button>`;
  else if (R.step === 'okv')
    body = `<div class="rok"><b>Demande envoyée</b><p>Ton compte sera crédité de ${eur(a)} dès que le trésorier verra le virement arriver. Tu seras prévenu ici, et tu peux suivre l’état dans « Mes paiements ».</p></div><button class="btn acc big" id="rclose2" style="width:100%">Fermer</button>`;
  return `<div class="modal" id="rmodal"><div class="card mbox" role="dialog" aria-modal="true" aria-labelledby="rt"><div class="hh" style="margin-bottom:14px"><h2 id="rt">${R.step === 'vir' ? 'Recharge par virement' : R.step === 'carte' ? 'Paiement HelloAsso' : 'Recharger mon compte'}</h2><button type="button" class="x" id="rclose" aria-label="Fermer">×</button></div>${body}</div></div>`;
}
function rAmt(f, via) {
  const m = parseEur(String(new FormData(f).get('m') || '')),
    e = $('#rerr');
  if (!(m >= 500 && m <= 20000)) {
    e.textContent = 'Choisis un montant entre 5 € et 200 €.';
    return;
  }
  if (via !== 'vir') {
    e.textContent = 'Le paiement HelloAsso arrive bientôt : utilise le virement, ou recharge au bar.';
    return;
  }
  R.amt = m;
  R.step = via === 'vir' ? 'vir' : 'carte';
  render();
}
function rPay() {
  return toast('Le paiement HelloAsso arrive bientôt.');
  const u = byId(me.id),
    m = R.amt;
  if (!(m > 0) || R.step !== 'carte') return;
  u.solde += m;
  txAdd({ id: nid('t'), ts: Date.now(), uid: u.id, type: 'recharge', m, via: 'helloasso', by: 'web' });
  R.step = 'okc';
  save();
  render();
}
function rVir() {
  const u = byId(me.id),
    m = R.amt;
  if (!(m > 0) || R.step !== 'vir') return;
  if (S.reqs.filter(r => r.uid === u.id && r.st === 'attente').length >= 3) {
    R.open = false;
    render();
    return toast('Tu as déjà 3 virements en attente : attends qu’ils soient validés.');
  }
  S.reqs.push({
    id: 'r' + Date.now().toString(36) + rs().slice(0, 3),
    uid: u.id,
    m,
    ts: Date.now(),
    ref: refOf(u),
    st: 'attente'
  });
  R.step = 'okv';
  save();
  render();
}
const unseenReqs = () =>
  me ? (S.reqs || []).filter(r => r.uid === me.id && r.st !== 'attente' && !r.seen) : [];
function notifs(u) {
  const L = unseenReqs();
  if (!L.length) return '';
  return `<div class="notifs" role="status">${L.map(r => `<div class="notif ${r.st === 'valide' ? 'ok' : 'ko'}"><span class="ni" aria-hidden="true">${r.st === 'valide' ? '✓' : '✕'}</span><div><b>${r.st === 'valide' ? `Virement de ${eur(r.m)} accepté` : `Virement de ${eur(r.m)} refusé`}</b><small>${r.st === 'valide' ? `Ton compte a été crédité le ${fmt(r.at)}.` : `Refusé le ${fmt(r.at)} : le virement n’a pas été trouvé. Vérifie la référence ou contacte le trésorier.`}</small></div><button class="x" data-nseen="${r.id}" aria-label="Masquer la notification">×</button></div>`).join('')}</div>`;
}
function paiementsHTML() {
  const u = byId(me.id),
    rows = [];
  for (const t of S.tx)
    if (t.uid === u.id && t.type === 'recharge' && t.via !== 'virement')
      rows.push({
        ts: t.ts,
        mode: t.via === 'helloasso' ? 'HelloAsso' : 'Au comptoir',
        m: t.m,
        st: t.x ? 'annule' : 'valide',
        det: t.via === 'helloasso' ? 'Payé via HelloAsso' : `Encaissé par ${esc(who(t.by))}`
      });
  for (const r of S.reqs || [])
    if (r.uid === u.id)
      rows.push({
        ts: r.ts,
        mode: 'Virement',
        m: r.m,
        st: r.st,
        det:
          r.st === 'attente'
            ? `Réf. ${esc(r.ref)} · en attente de validation`
            : r.st === 'valide'
              ? `Accepté le ${fmt(r.at)}`
              : `Refusé le ${fmt(r.at)}`,
        id: r.id
      });
  rows.sort((a, b) => b.ts - a.ts);
  const att = rows.filter(r => r.st === 'attente').reduce((a, r) => a + r.m, 0),
    tot = rows.filter(r => r.st === 'valide').reduce((a, r) => a + r.m, 0);
  const lab = {
    valide: ['crédité', 'r'],
    attente: ['en attente', ''],
    refuse: ['refusé', 'a'],
    annule: ['annulé', 'a']
  };
  return `${subnav()}<div class="ph"><div><h1>Mes paiements</h1><p>État de tes recharges : HelloAsso, virement et comptoir.</p></div><button class="btn acc" id="ropen">Recharger mon compte</button></div>
 ${notifs(u)}
 <div class="pstrip"><div><span>Solde actuel</span><b class="${u.solde < 0 ? 'neg' : ''}">${eur(u.solde)}</b></div><div><span>En attente</span><b>${eur(att)}</b></div><div><span>Total rechargé</span><b>${eur(tot)}</b></div></div>
 <div class="card"><table class="stack t-pay"><thead><tr><th>Date</th><th>Mode</th><th class="n">Montant</th><th>État</th><th>Détail</th><th></th></tr></thead><tbody>
 ${
   rows
     .slice(0, payAll ? rows.length : 20)
     .map(
       r =>
         `<tr class="${r.st === 'refuse' || r.st === 'annule' ? 'off' : ''}"><td>${fmt(r.ts)}</td><td><b>${r.mode}</b></td><td class="n">+${eur(r.m)}</td><td><span class="tag ${lab[r.st][1]}">${lab[r.st][0]}</span></td><td>${r.det}</td><td>${r.st === 'attente' ? `<button class="mini" data-rcancel="${r.id}">Annuler la demande</button>` : ''}</td></tr>`
     )
     .join('') || '<tr><td colspan="6" class="empty">Aucune recharge pour l’instant.</td></tr>'
 }
 </tbody></table>${rows.length > 20 ? `<button class="link" id="payall">${payAll ? 'Voir moins' : `Voir les ${rows.length} recharges`}</button>` : ''}</div>`;
}
let payAll = false;
const VROLES = ['Trésorier', 'Président', 'Vice-président'];
const isTresorier = isBureau;
const tresoriers = () => S.users.filter(u => u.role === 'client' && u.adm && VROLES.includes(u.adm.role));
const isTreso = isBureau;
const pendingReqs = () => (S.reqs || []).filter(r => r.st === 'attente').sort((a, b) => a.ts - b.ts);
function reqsAdmin() {
  const L = pendingReqs();
  if (!L.length) return '';
  return `<div class="card reqcard"><div class="hh"><h2>Virements à valider <span class="tag a">${L.length}</span></h2></div><p class="legend" style="margin:4px 0 10px">${
    isTreso()
      ? 'Valide une demande quand le virement est arrivé sur le compte de l’asso, avec la bonne référence.'
      : (() => {
          const T = tresoriers();
          return T.length
            ? `Seuls ${T.map(u => `${esc(u.prenom + ' ' + u.nom)} (${esc(u.adm.role.toLowerCase())})`).join(', ')} peuvent accepter ou refuser un virement.`
            : 'Seuls le président, le vice-président et le trésorier peuvent accepter ou refuser un virement.';
        })()
  }</p>
 <table class="stack t-req"><thead><tr><th>Membre</th><th class="n">Montant</th><th>Référence</th><th>Déclaré le</th><th></th></tr></thead><tbody>${L.map(
   r => {
     const u = byId(r.uid);
     return `<tr><td><b>${esc(u?.prenom)} ${esc(u?.nom)}</b></td><td class="n"><b>${eur(r.m)}</b></td><td><code>${esc(r.ref)}</code></td><td>${fmt(r.ts)}</td><td>${isTreso() ? `<div class="inl"><button class="btn sm ok2 ${armed === 'ra' + r.id ? 'arm' : ''}" data-rok="${r.id}">${armed === 'ra' + r.id ? `Confirmer +${eur(r.m)}` : 'Valider'}</button><button class="btn sm ${armed === 'rk' + r.id ? 'warn' : 'ghost'}" data-rko="${r.id}">${armed === 'rk' + r.id ? 'Confirmer le refus' : 'Refuser'}</button></div>` : '<span class="tag">en attente</span>'}</td></tr>`;
   }
 ).join('')}</tbody></table></div>`;
}
