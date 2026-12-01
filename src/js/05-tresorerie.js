/* ---------- trésorerie ---------- */
const TP = { mode: '', per: '30', lim: 50 };
const modeOf = t => (t.via === 'helloasso' ? 'HelloAsso' : t.via === 'virement' ? 'Virement' : 'Comptoir');
function payRows() {
  const per = +TP.per,
    t0 = per ? startDay() - (per - 1) * DAY : 0;
  return S.tx
    .filter(
      t =>
        t.type === 'recharge' &&
        t.ts >= t0 &&
        (!TP.mode || (TP.mode === 'comptoir' ? !t.via : t.via === TP.mode))
    )
    .sort((a, b) => b.ts - a.ts);
}
function payTable() {
  const L = payRows(),
    ok = L.filter(t => !t.x),
    tot = ok.reduce((a, t) => a + t.m, 0),
    by = k => ok.filter(t => (k === 'comptoir' ? !t.via : t.via === k)).reduce((a, t) => a + t.m, 0);
  return `<p class="legend" style="margin:0 0 10px">${ok.length} recharge${ok.length > 1 ? 's' : ''} · <b>${eur(tot)}</b>${TP.mode ? '' : ` · HelloAsso ${eur(by('helloasso'))} · virements ${eur(by('virement'))} · comptoir ${eur(by('comptoir'))}`}</p>
 <table class="stack t-tp"><thead><tr><th>Date</th><th>Membre</th><th>Mode</th><th class="n">Montant</th><th>Par</th></tr></thead><tbody>
 ${
   L.slice(0, TP.lim)
     .map(t => {
       const u = byId(t.uid);
       return `<tr class="${t.x ? 'off' : ''} ${t.pend ? 'pend' : ''}" ${t.pend ? 'title="Pas encore synchronisé"' : ''}><td>${fmt(t.ts)}</td><td><b>${esc(u ? u.prenom + ' ' + u.nom : '—')}</b></td><td><span class="tag ${t.via === 'helloasso' ? 'ha' : t.via === 'virement' ? 'vi' : ''}">${modeOf(t)}</span>${t.x ? ' <span class="tag a">annulée</span>' : ''}</td><td class="n">+${eur(t.m)}</td><td>${esc(who(t.by))}</td></tr>`;
     })
     .join('') || '<tr><td colspan="5" class="empty">Aucune recharge sur cette période.</td></tr>'
 }
 </tbody></table>${L.length > TP.lim ? `<button class="link" id="tpmore">Afficher ${Math.min(50, L.length - TP.lim)} de plus (${L.length - TP.lim} restantes)</button>` : ''}`;
}
function haStats() {
  const H = S.tx
      .filter(t => t.type === 'recharge' && t.via === 'helloasso' && !t.x)
      .sort((a, b) => a.ts - b.ts),
    col = H.reduce((a, t) => a + t.m, 0),
    rev = (S.bde || []).reduce((a, b) => a + b.m, 0);
  let acc = 0,
    cov = 0,
    first = null;
  for (const t of H) {
    if (acc + t.m <= rev) {
      acc += t.m;
      cov = t.ts;
    } else {
      first = t;
      break;
    }
  }
  const late = first ? Math.max(0, Math.floor((startDay() - startDay(first.ts)) / DAY)) : 0;
  return { n: H.length, col, rev, due: col - rev, cov, first, late, part: first ? rev - acc : 0 };
}
function bdeHTML() {
  const st = haStats(),
    L = (S.bde || []).slice().sort((a, b) => b.ts - a.ts),
    today = isoDay(Date.now());
  return `<div class="pstrip bstrip"><div><span>Encaissé sur HelloAsso</span><b>${eur(st.col)}</b><small>${st.n} paiement${st.n > 1 ? 's' : ''}</small></div><div><span>Reversé par le BDE</span><b>${eur(st.rev)}</b><small>${L.length} virement${L.length > 1 ? 's' : ''}</small></div><div><span>${st.due >= 0 ? 'Reste dû par le BDE' : 'Trop-perçu (BDE a trop reversé)'}</span><b class="${st.due > 0 ? 'neg' : st.due < 0 ? 'pos' : ''}">${eur(Math.abs(st.due))}</b></div>
 <div><span>Reversé jusqu’au</span>${st.first ? `<b>${st.cov ? fmtD(st.cov) : '—'}</b><small class="${st.late >= 30 ? 'neg' : ''}">${st.late ? `${st.late} jour${st.late > 1 ? 's' : ''} de retard` : 'Paiements du jour'}</small>` : `<b class="pos">À jour</b><small>${st.n ? 'Tout est reversé' : 'Aucun paiement'}</small>`}</div></div>
 ${st.first ? `<p class="legend lateline">Tous les paiements HelloAsso jusqu’au <b>${st.cov ? fmtD(st.cov) : '—'}</b> ont été reversés. Premier paiement pas encore reversé : <b>${fmtD(st.first.ts)}</b>${st.part > 0 ? ` (déjà couvert à hauteur de ${eur(st.part)} sur ${eur(st.first.m)})` : ''}, soit <b>${st.late} jour${st.late > 1 ? 's' : ''}</b> de retard.</p>` : ''}
 <p class="legend" style="margin:0 0 12px">Les recharges HelloAsso arrivent sur le compte du BDE. Note ici chaque virement que le BDE fait au Bar’Bu : la différence est ce que le BDE doit encore.</p>
 <form class="form bdef" id="bdef"><label>Montant reçu (€)<input name="m" inputmode="decimal" placeholder="Ex. 250" required></label><label>Date du virement<input name="d" type="date" value="${today}" max="${today}" required></label><label>Libellé (facultatif)<input name="note" maxlength="60" placeholder="Ex. Reversement octobre"></label><button class="btn acc">Ajouter le virement du BDE</button></form>
 ${L.length ? `<table class="stack t-bde" style="margin-top:14px"><thead><tr><th>Date</th><th>Libellé</th><th class="n">Montant</th><th>Noté par</th><th></th></tr></thead><tbody>${L.map(b => `<tr><td>${fmtD(b.ts)}</td><td>${esc(b.note || 'Virement du BDE')}</td><td class="n"><b>${eur(b.m)}</b></td><td>${esc(who(b.by))}</td><td><button class="btn sm ${armed === 'bd' + b.id ? 'warn' : 'ghost'}" data-bdel="${b.id}">${armed === 'bd' + b.id ? 'Confirmer' : 'Supprimer'}</button></td></tr>`).join('')}</tbody></table>` : '<p class="empty" style="margin:12px 0 0">Aucun virement du BDE noté pour l’instant.</p>'}`;
}
function tresoHTML() {
  const cl = S.users.filter(u => u.role === 'client'),
    pos = cl.reduce((s, u) => s + (u.solde > 0 ? u.solde : 0), 0),
    neg = cl.reduce((s, u) => s + (u.solde < 0 ? u.solde : 0), 0),
    nn = cl.filter(u => u.solde < 0).length,
    st = haStats(),
    pr = payRows().filter(t => !t.x);
  const perL = { 7: '7 j', 30: '30 j', 90: '3 mois', 365: '1 an', 0: 'depuis le début' }[TP.per];
  return `<div class="ph"><div><h1>Trésorerie</h1><p>Comptes des membres, recharges et argent HelloAsso à récupérer auprès du BDE.</p></div></div>${reqsAdmin()}
 <div class="accs">
 ${accSec('tcpt', 'Comptes', `${cl.length.toLocaleString('fr-FR')} membres · ${eur(pos)} sur les comptes · ${eur(-neg)} de négatifs`, `<div class="tline"><p class="legend" style="margin:0">${nn} compte${nn > 1 ? 's' : ''} en négatif.</p><button class="btn neg-btn" id="negopen">Récupérer négatifs</button></div>${comptesBody()}`)}
 ${accSec(
   'tpay',
   'Paiements',
   `${pr.length} recharge${pr.length > 1 ? 's' : ''} sur ${perL} · ${eur(pr.reduce((a, t) => a + t.m, 0))}`,
   `<div class="bar tbar"><label><span class="vh">Mode</span><select id="tpm"><option value="">Tous les modes</option><option value="helloasso" ${TP.mode === 'helloasso' ? 'selected' : ''}>HelloAsso</option><option value="virement" ${TP.mode === 'virement' ? 'selected' : ''}>Virement</option><option value="comptoir" ${TP.mode === 'comptoir' ? 'selected' : ''}>Comptoir</option></select></label><label><span class="vh">Période</span><select id="tpp">${[
     ['7', '7 derniers jours'],
     ['30', '30 derniers jours'],
     ['90', '3 derniers mois'],
     ['365', '12 derniers mois'],
     ['0', 'Depuis le début']
   ]
     .map(([v, l]) => `<option value="${v}" ${TP.per === v ? 'selected' : ''}>${l}</option>`)
     .join('')}</select></label></div><div id="tptbl">${payTable()}</div>`
 )}
 ${accSec('tha', 'HelloAsso et BDE', st.due >= 0 ? `Reste dû par le BDE : ${eur(st.due)}${st.first ? ` · reversé jusqu’au ${st.cov ? fmtD(st.cov) : '—'} (${st.late} j de retard)` : ' · à jour'}` : `Le BDE a trop reversé ${eur(-st.due)}`, bdeHTML())}
 </div>${negOpen ? negModal() : ''}`;
}
