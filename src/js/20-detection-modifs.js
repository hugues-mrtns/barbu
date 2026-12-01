/* ---------- détection des modifications ---------- */
let SNAP = null;
const pk = (o, ks) => JSON.stringify(ks.map(k => o[k] ?? null));
const UK = ['prenom', 'nom', 'surnom', 'email', 'tel', 'promo'],
  PK = ['nom', 'cat', 'prix', 'cl', 'qte', 'on', 'del'];
const admK = u => (u.adm ? u.adm.role + '|' + u.adm.mandat : '');
function snapshot() {
  SNAP = {
    tx: new Set(S.tx.map(t => t.id)),
    u: new Map(
      S.users.map(u => [
        u.id,
        {
          f: pk(u, UK),
          adm: admK(u),
          dev: u.device || '',
          role: u.role,
          inv: u.inv ? u.inv.ts + '|' + u.inv.n : ''
        }
      ])
    ),
    p: new Map(S.prods.map(p => [p.id, { f: pk(p, PK), st: p.stock ?? null }])),
    dec: S.cfg.decouvert + '|' + S.cfg.decTeam,
    iban: S.cfg.iban + '|' + S.cfg.titulaire,
    roles: [...S.cfg.roles],
    r: new Map((S.reqs || []).map(r => [r.id, { k: r.st + '|' + (r.seen ? 1 : 0), sid: r.sid, uid: r.uid }])),
    b: new Map((S.bde || []).map(b => [b.id, b.sid])),
    aff: JSON.stringify(S.aff || {})
  };
}
// Opération serveur correspondant à une ligne d'historique locale (null si le serveur la crée lui-même)
function txOp(t, off = offline()) {
  const loc = { ...t },
    o = !!t.pend || off;
  if (t.type === 'achat')
    return {
      k: 'achat',
      id: t.id,
      uid: t.uid,
      it: t.it.map(([pid, q]) => ({ id: pid, q })),
      force: !!t.force,
      off: o,
      ts: t.ts,
      loc
    };
  if (t.type === 'recharge' && !t.via)
    return { k: 'recharge', id: t.id, uid: t.uid, m: t.m, mode: t.moy || null, off: o, ts: t.ts, loc };
  if (t.type === 'ecocup') return { k: 'ecocup', id: t.id, uid: t.uid, off: o, ts: t.ts, loc };
  if (t.type === 'annul') return { k: 'annul', id: t.id, ref: t.ref, uid: t.uid, loc };
  if (t.type === 'suppr') return { k: 'suppr', uid: t.uid };
  return null;
}
// Ajoute une opération à l'historique ET l'envoie tout de suite (file d'envoi persistante)
function txAdd(t) {
  S.tx.push(t);
  if (S.live && me && SNAP) {
    SNAP.tx.add(t.id);
    const o = txOp(t);
    if (o) obPush([o]);
  }
  return t;
}
function obPush(L) {
  const q = Date.now();
  for (const o of L) {
    o.q = q;
    OB.push(o);
  }
  obSave();
  setTimeout(() => obFlush(), 0);
}
function sbDiff() {
  if (!SNAP || !S || !S.live || !me) return;
  const ops = [],
    off = offline();
  // filet de sécurité : normalement chaque opération est déjà partie via txAdd()
  for (const t of S.tx) {
    if (SNAP.tx.has(t.id)) continue;
    SNAP.tx.add(t.id);
    if (t.srv) continue;
    const o = txOp(t, off);
    if (o) ops.push(o);
  }
  if (ops.length) {
    obPush(ops);
    ops.length = 0;
  }
  try {
    const R0 = SNAP.roles,
      R1 = S.cfg.roles,
      REN = new Map();
    if (JSON.stringify(R0) !== JSON.stringify(R1)) {
      if (R0.length === R1.length) {
        R1.forEach((n, i) => {
          if (n !== R0[i]) {
            ops.push({ k: 'rren', ancien: R0[i], nouveau: n });
            REN.set(R0[i], n);
          }
        });
      } else {
        for (const n of R1) if (!R0.includes(n)) ops.push({ k: 'radd', nom: n, ordre: R1.indexOf(n) + 1 });
        for (const n of R0) if (!R1.includes(n)) ops.push({ k: 'rdel', nom: n });
      }
    }
    const newU = [];
    for (const u of S.users) {
      const s = SNAP.u.get(u.id);
      if (!s) {
        if (u.role === 'client' && !u.srv) newU.push(u);
        continue;
      }
      const a = admK(u),
        [r0, m0] = s.adm.split('|');
      const renOnly = u.adm && REN.get(r0) === u.adm.role && m0 === u.adm.mandat;
      if (a !== s.adm && !renOnly)
        ops.push(
          u.adm
            ? { k: 'role', uid: u.id, role: u.adm.role, mandat: u.adm.mandat }
            : { k: 'unrole', uid: u.id }
        );
      if (u.role === 'poste' && (u.device || '') !== s.dev)
        ops.push(u.device === DEV ? { k: 'lier', uid: u.id } : { k: 'delier', uid: u.id });
      const f = pk(u, UK);
      if (f !== s.f && u.role === 'client' && s.role === 'client')
        ops.push({ k: 'profil', uid: u.id, v: Object.fromEntries(UK.map(k => [k, u[k] || null])) });
      const iv = u.inv ? u.inv.ts + '|' + u.inv.n : '';
      if (iv !== s.inv && u.inv && s.role === 'client') ops.push({ k: 'reinvite', email: u.email });
      if (u.theme && u.id === me.id) ls.set('barbu_theme_' + u.id, u.theme);
    }
    if (newU.length) {
      const env = newU.some(u => u.inv);
      for (let i = 0; i < newU.length; i += 50)
        ops.push({
          k: 'invite',
          envoyer: env,
          comptes: newU
            .slice(i, i + 50)
            .map(u => ({
              prenom: u.prenom,
              nom: u.nom,
              email: u.email,
              promo: u.promo || null,
              tel: u.tel || null,
              solde: u.solde || 0
            }))
        });
    }
    for (const p of S.prods) {
      const s = SNAP.p.get(p.id),
        f = pk(p, PK),
        st = p.stock ?? null;
      if (!s) {
        ops.push({ k: 'prod', id: p.id, v: prodRow(p, true) });
        continue;
      }
      if (f !== s.f || p._sa !== undefined)
        ops.push({ k: 'prod', id: p.id, v: prodRow(p, p._sa !== undefined) });
      if (p._sd) {
        ops.push({ k: 'stockd', id: p.id, d: Math.round(p._sd) });
      }
      delete p._sa;
      delete p._sd;
    }
    const dec = S.cfg.decouvert + '|' + S.cfg.decTeam;
    if (dec !== SNAP.dec) ops.push({ k: 'dec', a: S.cfg.decouvert, b: S.cfg.decTeam });
    const ib = S.cfg.iban + '|' + S.cfg.titulaire;
    if (ib !== SNAP.iban) ops.push({ k: 'iban', iban: S.cfg.iban, tit: S.cfg.titulaire });
    for (const r of S.reqs || []) {
      const s0 = SNAP.r.get(r.id),
        s = s0 && s0.k,
        cur = r.st + '|' + (r.seen ? 1 : 0);
      if (!s0) {
        if (r.uid === me.id && !r.sid) ops.push({ k: 'vdecl', lid: r.id, m: r.m });
        continue;
      }
      if (s === cur) continue;
      const [st0, se0] = s.split('|');
      if (st0 === 'attente' && r.st === 'valide') ops.push({ k: 'vok', lid: r.id });
      else if (st0 === 'attente' && r.st === 'refuse') ops.push({ k: 'vko', lid: r.id });
      if (se0 === '0' && r.seen && r.uid === me.id) ops.push({ k: 'vseen', lid: r.id });
    }
    for (const [id, o] of SNAP.r)
      if (o.sid && o.uid === me.id && !(S.reqs || []).some(r => r.id === id))
        ops.push({ k: 'vcancel', sid: o.sid });
    for (const b of S.bde || [])
      if (!SNAP.b.has(b.id) && !b.sid)
        ops.push({ k: 'bdeadd', lid: b.id, m: b.m, date: isoDay(b.ts), note: b.note || null });
    for (const [id, sid] of SNAP.b)
      if (sid && !(S.bde || []).some(b => b.id === id)) ops.push({ k: 'bdedel', sid });
    const af = JSON.stringify(S.aff || {});
    if (af !== SNAP.aff) ops.push({ k: 'aff', v: S.aff });
  } catch (e) {
    console.error('sbDiff', e);
    toast('Erreur interne, une modification n’a pas été envoyée : ' + ((e && e.message) || e));
    cacheSoon();
    return;
  }
  snapshot();
  if (ops.length) obPush(ops);
  cacheSoon();
}
const prodRow = (p, withStock) => ({
  nom: p.nom,
  cat: p.cat,
  prix: p.prix,
  cl: p.cl ?? null,
  qte: p.qte ?? null,
  dispo: !!p.on,
  supprime: !!p.del,
  ...(withStock ? { stock: p.stock ?? null } : {})
});
addEventListener('pointerdown', () => document.body.classList.remove('kbd'), true);
