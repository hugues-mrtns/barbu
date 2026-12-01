/* ---------- suppression d'un compte (avec confirmation) ---------- */
const DEL = { uid: null };
function delModal() {
  const u = byId(DEL.uid);
  if (!u) return '';
  const self = me && u.id === me.id,
    org = !!u.adm,
    sol = u.solde !== 0,
    M = lastActMap(),
    la = M.get(u.id);
  const block = self
    ? 'Tu ne peux pas supprimer ton propre compte.'
    : org
      ? `${esc(u.prenom)} est dans l’organigramme (${esc(u.adm.role)}). Retire-le d’abord de son rôle dans Paramètres › Organigramme.`
      : '';
  return `<div class="modal" id="delmodal"><div class="card mbox" role="alertdialog" aria-modal="true" aria-labelledby="delt" aria-describedby="deld"><div class="hh" style="margin-bottom:12px"><h2 id="delt">Supprimer ce compte ?</h2><button type="button" class="x" id="delclose" aria-label="Fermer">×</button></div>
 <dl class="infos" id="deld" style="margin:0 0 12px"><dt>Membre</dt><dd><b>${esc(u.prenom)} ${esc(u.nom)}</b>${u.surnom ? ` « ${esc(u.surnom)} »` : ''}</dd><dt>E-mail</dt><dd>${esc(u.email || '—')}</dd><dt>Solde</dt><dd class="${u.solde < 0 ? 'neg' : ''}"><b>${eur(u.solde)}</b></dd><dt>Dernière activité</dt><dd>${la ? fmt(la) : 'aucune'}</dd><dt>Statut</dt><dd>${u.inv || u.pend ? 'Non actif' : 'Actif'}</dd></dl>
 ${
   block
     ? `<p class="err" role="alert" style="margin:0 0 12px">${block}</p><div class="row2"><span></span><button type="button" class="btn acc" id="delclose2">Compris</button></div>`
     : `
 <p class="legend" style="margin:0 0 10px">La personne ne pourra plus se connecter ni consommer, et son compte disparaît de la liste. Ses consommations passées restent dans l’historique et les stats. <b>Action définitive.</b></p>
 ${sol ? `<label class="chk delchk"><input type="checkbox" id="delok"> <span>${u.solde > 0 ? `Le solde de <b>${eur(u.solde)}</b> lui a été remboursé ou sera perdu.` : `La dette de <b>${eur(-u.solde)}</b> a été réglée ou sera abandonnée.`}</span></label>` : ''}
 <div class="row2" style="margin-top:12px"><button type="button" class="btn ghost" id="delclose2">Annuler</button><button type="button" class="btn danger" id="delgo" ${sol ? 'disabled' : ''}>Supprimer le compte</button></div>`
 }
 </div></div>`;
}
function delDo() {
  const u = byId(DEL.uid);
  if (!isBureau() || !u || u.role !== 'client' || u.id === me.id || u.adm) return;
  if (u.solde !== 0 && !$('#delok')?.checked) return;
  txAdd({ id: nid('t'), ts: Date.now(), uid: u.id, type: 'suppr', m: 0, s0: u.solde, by: me.id });
  S.reqs = (S.reqs || []).filter(r => !(r.uid === u.id && r.st === 'attente'));
  Object.assign(u, {
    role: 'supprime',
    delAt: Date.now(),
    delBy: me.id,
    oldEmail: u.email,
    email: '',
    pwd: null,
    salt: null,
    tel: '',
    inv: null,
    pend: 0,
    login: undefined
  });
  const nm = `${u.prenom} ${u.nom}`;
  if (C.sel === u.id) C.sel = null;
  DEL.uid = null;
  idx();
  save();
  render();
  toast(`Compte de ${nm} supprimé`);
}
