/* ---------- temps réel ---------- */
let RT = null,
  rsT = null;
function renderSoon() {
  clearTimeout(rsT);
  rsT = setTimeout(() => {
    if (!me) return;
    const a = document.activeElement,
      id = a && a.id,
      v = a && a.value,
      s = a && a.selectionStart;
    if (a && a.closest && a.closest('.modal')) return;
    render();
    if (id) {
      const b = document.getElementById(id);
      if (b && b !== document.activeElement) {
        b.focus({ preventScroll: true });
        try {
          if (v != null && b.value === v && s != null) b.setSelectionRange(s, s);
        } catch (e) {}
      }
    }
  }, 250);
}
function sbRealtime() {
  if (RT) sb.removeChannel(RT);
  RT = sb
    .channel('barbu-' + uuid().slice(0, 8))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, p => rtTx(p.new))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'virements' }, p =>
      rtVir(p.eventType, p.new, p.old)
    )
    .on('postgres_changes', { event: '*', schema: 'public', table: 'produits' }, p => rtProd(p.new))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, p => rtProf(p.new))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'membres_org' }, () => reloadSoon(800))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'reglages' }, p => rtCfg(p.new))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'virements_bde' }, () => reloadSoon(800))
    .subscribe();
}
function rtTx(r) {
  if (!S || !r || !r.id) return;
  let t = S.tx.find(x => x.id === r.id);
  if (!t && r.type === 'recharge' && r.via === 'virement') {
    t =
      S.tx.find(
        x =>
          !x.srv && x.type === 'recharge' && x.via === 'virement' && x.uid === r.user_id && x.m === r.montant
      ) || null;
    if (t) t.id = r.id;
  }
  const n = mapTx(r);
  if (t) {
    const pend = t.pend;
    Object.assign(t, n);
    if (pend) {
      t.syncAt = Date.now();
      jMark(t.id);
    }
  } else {
    S.tx.push(n);
    if (J.last >= 0) J.last = S.tx.length;
  }
  SNAP && SNAP.tx.add(r.id);
  if (r.type === 'annulation' && r.annule_tx) {
    const o = S.tx.find(x => x.id === r.annule_tx);
    if (o) o.x = 1;
  }
  const u = byId(r.user_id);
  if (u && r.solde_apres != null && !OB.some(o => o.uid === r.user_id)) u.solde = r.solde_apres;
  if (SNAP) {
    const s = SNAP.u.get(r.user_id);
    if (s) s.role = s.role;
  }
  renderSoon();
}
function rtVir(ev, r, old) {
  if (!S) return;
  S.reqs = S.reqs || [];
  if (ev === 'DELETE') {
    const sid = old && old.id;
    S.reqs = S.reqs.filter(x => x.sid !== sid);
    SNAP && SNAP.r.delete('v' + sid);
    return renderSoon();
  }
  const n = mapReq(r);
  let x =
    S.reqs.find(q => q.sid === r.id) ||
    S.reqs.find(q => !q.sid && q.uid === r.user_id && q.m === r.montant && q.st === 'attente');
  if (x) {
    const lid = x.id;
    Object.assign(x, n, { id: lid });
  } else {
    S.reqs.push(n);
    x = n;
  }
  SNAP && SNAP.r.set(x.id, x.st + '|' + (x.seen ? 1 : 0));
  renderSoon();
}
function rtProd(r) {
  if (!S || !r) return;
  const n = mapProd(r);
  const p = S._p.get(n.id);
  if (p) {
    Object.assign(p, n);
  } else {
    S.prods.push(n);
    S._p.set(n.id, n);
  }
  SNAP && SNAP.p.set(n.id, { f: pk(n, PK), st: n.stock ?? null });
  renderSoon();
}
function rtProf(r) {
  if (!S || !r) return;
  let u = byId(r.id);
  const O = new Map(),
    old = u;
  if (old && old.adm)
    O.set(r.id, {
      user_id: r.id,
      role: old.adm.role,
      mandat: old.adm.mandat,
      depuis: new Date(old.adm.ts || Date.now()).toISOString(),
      par: old.adm.by
    });
  const pst =
    old && old.role === 'poste'
      ? new Map([
          [
            r.id,
            {
              lie: !!old.device,
              ici: old.device === DEV,
              lie_le: new Date(old.linkedAt || Date.now()).toISOString()
            }
          ]
        ])
      : null;
  const n = mapUser(r, O, pst);
  if (u) {
    const sol = u.solde;
    Object.assign(u, n);
    if (OB.some(o => o.uid === r.id)) u.solde = sol;
  } else {
    S.users.push(n);
    u = n;
  }
  idx();
  SNAP &&
    SNAP.u.set(u.id, {
      f: pk(u, UK),
      adm: admK(u),
      dev: u.device || '',
      role: u.role,
      inv: u.inv ? u.inv.ts + '|' + u.inv.n : ''
    });
  renderSoon();
}
function rtCfg(r) {
  if (!S || !r) return;
  S.cfg.decouvert = r.decouvert_membre;
  S.cfg.decTeam = r.decouvert_team;
  S.cfg.iban = r.iban || '';
  S.cfg.titulaire = r.titulaire || '';
  S.aff = affFrom(r.affiche);
  if (SNAP) {
    SNAP.dec = S.cfg.decouvert + '|' + S.cfg.decTeam;
    SNAP.iban = S.cfg.iban + '|' + S.cfg.titulaire;
    SNAP.aff = JSON.stringify(S.aff);
  }
  renderSoon();
}
