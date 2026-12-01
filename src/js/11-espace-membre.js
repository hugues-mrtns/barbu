/* ---------- espace membre ---------- */
function compteHTML() {
  const u = byId(me.id);
  return `${subnav()}${pwaBanner()}<div class="big-solde"><div><span>Bonjour ${esc(u.prenom)}, ton solde</span><div class="solde ${u.solde < 0 ? 'neg' : ''}">${eur(u.solde)}</div><p>Recharge avec HelloAsso, par virement ou au comptoir.</p></div><button class="btn acc big rgo-btn" id="ropen">Recharger mon compte</button></div>
 ${u.solde < 0 ? `<div class="notif ko" style="margin-bottom:16px"><span class="ni" aria-hidden="true">!</span><div><b>Ton compte est à découvert (${eur(u.solde)})</b><small>Découvert autorisé jusqu’à ${eur(-decouvert(u))}. Recharge-le avant ta prochaine conso.</small></div><span></span></div>` : ''}${notifs(u)}${(() => {
   const P = (S.reqs || []).filter(r => r.uid === u.id && r.st === 'attente');
   return P.length
     ? `<p class="pendline">${P.length} virement${P.length > 1 ? 's' : ''} en attente de validation (${eur(P.reduce((a, r) => a + r.m, 0))}) · <a href="#paiements">Voir mes paiements</a></p>`
     : '';
 })()}
 ${affCards()}
 <div class="card"><h2>Mon historique</h2>${histList(u.id, memAll ? 400 : 12, false)}${S.tx.filter(t => t.uid === u.id).length > 12 ? `<button class="link" id="memall">${memAll ? 'Voir moins' : 'Voir tout l\u2019historique'}</button>` : ''}</div>`;
}
