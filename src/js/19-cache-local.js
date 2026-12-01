/* ---------- cache local (ouvrir le site sans réseau) ---------- */
let cT = null;
function cacheSoon() {
  clearTimeout(cT);
  cT = setTimeout(() => {
    if (!S || !S.live || !me) return;
    try {
      const lim = Date.now() - 45 * DAY;
      const c = { ...S, tx: S.tx.filter(t => t.ts >= lim) };
      ls.set(
        CACHEK,
        JSON.stringify({ me: me.id, at: Date.now(), S: c }, (k, v) => (k[0] === '_' ? undefined : v))
      );
    } catch (e) {}
  }, 2000);
}
function cacheLoad(uid) {
  try {
    const c = JSON.parse(ls.get(CACHEK) || 'null');
    if (!c || (uid && c.me !== uid)) return null;
    S = c.S;
    for (const p of S.prods) {
      if (p.sid) {
        PID.set(p.id, p.sid);
        SPID.set(p.sid, p.id);
      }
    }
    idx();
    snapshot();
    return S;
  } catch (e) {
    return null;
  }
}
