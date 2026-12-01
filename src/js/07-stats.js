/* ---------- stats ---------- */
const PERS = [
  [7, '7 jours'],
  [30, '1 mois'],
  [90, '3 mois'],
  [365, '1 an'],
  [1825, '5 ans'],
  [0, 'Tout']
];
function buckets(d0) {
  const mode = statPer && statPer <= 7 ? 'jour' : statPer && statPer <= 365 ? 'semaine' : 'mois',
    now = Date.now(),
    B = [];
  if (mode === 'jour') {
    for (let t = d0; t <= now; t += DAY) B.push({ t, v: 0 });
    return { mode, B, ix: ts => Math.floor((ts - d0) / DAY) };
  }
  if (mode === 'semaine') {
    const w = new Date(d0);
    w.setDate(w.getDate() - ((w.getDay() + 6) % 7));
    const w0 = w.getTime();
    for (let t = w0; t <= now; t += 7 * DAY) B.push({ t, v: 0 });
    return { mode, B, ix: ts => Math.floor((ts - w0 + 3600e3) / (7 * DAY)) };
  }
  const m = new Date(d0),
    y0 = m.getFullYear(),
    m0 = m.getMonth(),
    e = new Date(now),
    n = (e.getFullYear() - y0) * 12 + e.getMonth() - m0;
  for (let i = 0; i <= n; i++) B.push({ t: new Date(y0, m0 + i, 1).getTime(), v: 0 });
  return {
    mode,
    B,
    ix: ts => {
      const d = new Date(ts);
      return (d.getFullYear() - y0) * 12 + d.getMonth() - m0;
    }
  };
}
function statsHTML() {
  const first = S.tx.length ? startDay(S.tx[0].ts) : startDay(),
    d0 = statPer ? Math.max(0, startDay() - statPer * DAY) : first,
    { mode, B: days, ix } = buckets(Math.max(d0, first)),
    n = days.length,
    soir = new Set();
  const hours = [17, 18, 19, 20, 21, 22, 23, 0, 1, 2],
    hv = new Map(hours.map(h => [h, 0])),
    pm = new Map(),
    cm = new Map(),
    staff = new Map();
  let ca = 0,
    rc = 0,
    nb = 0,
    beers = 0,
    cnt = 0,
    eo = 0,
    ei = 0,
    crS = 0,
    crD = 0,
    crN = 0;
  const HA = hours.map(() => ({ v: 0, n: 0, b: 0 }));
  const BEER = ['Bière', 'Pression', 'Barbu', 'BDS', 'BDL'];
  for (let i = S.tx.length - 1; i >= 0; i--) {
    const t = S.tx[i];
    if (t.ts < d0) break;
    if (t.x) continue;
    if (t.type === 'recharge') {
      rc += t.m;
      continue;
    }
    if (t.type === 'ecocup') {
      ei++;
      continue;
    }
    if (t.type !== 'achat') continue;
    let v = -t.m;
    for (const [pid, q, pr] of t.it)
      if (pid === ECO) {
        v -= q * pr;
        eo += q;
      }
    ca += v;
    cnt++;
    const di = ix(t.ts);
    if (days[di]) days[di].v += v;
    soir.add(startDay(t.ts - 6 * 36e5));
    const hh = hours.indexOf(new Date(t.ts).getHours());
    if (hh >= 0) {
      let bq = 0;
      for (const [pid, q] of t.it) {
        const p = S._p.get(pid);
        if (p && BEER.includes(p.cat) && !/sans alcool/i.test(p.nom)) bq += q;
      }
      const add = a => {
        a[hh].v += v;
        a[hh].n++;
        a[hh].b += bq;
      };
      add(HA);
      if (days[di]) add(days[di].h || (days[di].h = hours.map(() => ({ v: 0, n: 0, b: 0 }))));
    }
    const h = new Date(t.ts).getHours();
    if (hv.has(h)) hv.set(h, hv.get(h) + v);
    cm.set(t.uid, (cm.get(t.uid) || 0) + v);
    staff.set(t.by, (staff.get(t.by) || 0) + v);
    for (const [pid, q, pr] of t.it) {
      if (pid === ECO) continue;
      const o = pm.get(pid) || { q: 0, ca: 0 };
      o.q += q;
      o.ca += q * pr;
      pm.set(pid, o);
      nb += q;
      const p = S._p.get(pid);
      if (p && BEER.includes(p.cat) && !/sans alcool/i.test(p.nom)) beers += q;
      if (p && p.cat === 'Crocs') {
        const k = p.qte || (/double/i.test(p.nom) ? 2 : 1);
        if (k >= 2) crD += q;
        else crS += q;
        crN += q * k;
      }
    }
  }
  if (statSel != null && !days[statSel]) statSel = null;
  const sel = statSel != null ? days[statSel] : null;
  SOIR = new Set();
  for (const t of S.tx) if (t.type === 'achat' && !t.x) SOIR.add(startDay(t.ts - 6 * 36e5));
  let SD = null;
  if (statDay) {
    SD = hours.map(() => ({ v: 0, n: 0, b: 0 }));
    const lo = statDay + 6 * 36e5,
      hi = statDay + 30 * 36e5;
    for (const t of S.tx) {
      if (t.ts < lo || t.ts >= hi || t.type !== 'achat' || t.x) continue;
      const hh = hours.indexOf(new Date(t.ts).getHours());
      if (hh < 0) continue;
      let v = -t.m,
        bq = 0;
      for (const [pid, q, pr] of t.it) {
        if (pid === ECO) {
          v -= q * pr;
          continue;
        }
        const p = S._p.get(pid);
        if (p && BEER.includes(p.cat) && !/sans alcool/i.test(p.nom)) bq += q;
      }
      SD[hh].v += v;
      SD[hh].n++;
      SD[hh].b += bq;
    }
  }
  if (!calMonth) {
    const last = statDay || Math.max(0, ...SOIR) || Date.now(),
      dm = new Date(last);
    calMonth = new Date(dm.getFullYear(), dm.getMonth(), 1).getTime();
  }
  SH = SD || (sel ? sel.h || hours.map(() => ({ v: 0, n: 0, b: 0 })) : HA);
  SH.hours = hours;
  const mx = Math.max(1, ...days.map(d => d.v)),
    hmx = Math.max(1, ...SH.map(x => x.v));
  if (statHour < 0 || statHour >= hours.length) {
    let bi = 0;
    SH.forEach((x, k) => {
      if (x.v > SH[bi].v) bi = k;
    });
    statHour = bi;
  }
  const PM = new Map(),
    catM = new Map();
  {
    const lo = prodDay ? prodDay + 6 * 36e5 : prodPer ? startDay() - prodPer * DAY : 0,
      hi = prodDay ? prodDay + 30 * 36e5 : Infinity;
    for (let i = S.tx.length - 1; i >= 0; i--) {
      const t = S.tx[i];
      if (t.ts < lo) break;
      if (t.ts >= hi || t.type !== 'achat' || t.x) continue;
      for (const [pid, q, pr] of t.it) {
        if (pid === ECO) continue;
        const o = PM.get(pid) || { q: 0, ca: 0 };
        o.q += q;
        o.ca += q * pr;
        PM.set(pid, o);
        const c = S._p.get(pid)?.cat || 'Autres';
        catM.set(c, (catM.get(c) || 0) + q * pr);
      }
    }
  }
  const prods = [...PM]
      .map(([id, o]) => ({ p: S._p.get(id), ...o }))
      .filter(x => x.p)
      .sort((a, b) => b.q - a.q),
    pmx = Math.max(1, ...prods.map(x => x.q)),
    ptot = prods.reduce((a, x) => a + x.ca, 0);
  const PRM = new Map();
  for (const [uid, v] of cm) {
    const p = byId(uid)?.promo || 'Non renseignée',
      o = PRM.get(p) || { v: 0, n: 0 };
    o.v += v;
    o.n++;
    PRM.set(p, o);
  }
  const promoRows = [...PRM].sort((a, b) => String(b[0]).localeCompare(String(a[0])));
  const top = [...cm].sort((a, b) => b[1] - a[1]).slice(0, 10),
    circ = S.users.reduce((s, u) => s + (u.role === 'client' ? u.solde : 0), 0);
  const every = Math.max(1, Math.ceil(n / 12)),
    caDef = `Total : ${eur(ca)} · survole une barre`,
    lab = t => {
      const d = new Date(t);
      return mode === 'mois'
        ? d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' })
        : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
    };
  return `<div class="ph"><div><h1>Statistiques</h1></div><div class="chips">${PERS.map(([k, l]) => `<button class="chip ${statPer === k ? 'on' : ''}" data-per="${k}">${l}</button>`).join('')}</div></div>
 <div class="kstrip"><div class="kh"><span>Chiffre d’affaires</span><b>${eur(ca)}</b><small>${(() => {
   const l = (PERS.find(([k]) => k === statPer) || [])[1] || '';
   return l === 'Tout' ? 'Depuis le début' : 'Sur ' + l;
 })()}</small></div>
 <div class="kg"><div><span>CA moyen par soirée</span><b>${eur(soir.size ? Math.round(ca / soir.size) : 0)}</b></div><div><span>Panier moyen</span><b>${eur(cnt ? Math.round(ca / cnt) : 0)}</b></div><div><span>Bières servies</span><b>${beers.toLocaleString('fr-FR')}</b></div><div><span>Crocs vendus</span><b>${crN.toLocaleString('fr-FR')}</b><small>${crS} simples · ${crD} doubles</small></div>
 <div><span>Membres actifs</span><b>${cm.size.toLocaleString('fr-FR')}</b></div><div><span>Recharges encaissées</span><b>${eur(rc)}</b></div><div><span>Soldes en circulation</span><b>${eur(circ)}</b></div><div><span>Ecocups sortis / rendus</span><b>${eo} <i>/</i> ${ei}</b></div></div></div>
 <div class="dash">
 <div class="card span2"><div class="hh"><h2>Chiffre d’affaires par ${mode}</h2><p class="read" id="caread" data-def="${esc(caDef)}">${esc(caDef)}</p></div>
 <div class="cols ia" id="cacols">${days.map((d, i) => `<button class="c ${statSel === i ? 'sel' : ''}" data-bk="${i}" data-l="${esc((mode === 'semaine' ? 'Semaine du ' : '') + lab(d.t) + ' : ' + eur(d.v))}" aria-label="${esc(lab(d.t) + ' ' + eur(d.v))}" aria-pressed="${statSel === i}"><i style="height:${(d.v / mx) * 100}%"></i><span>${(n - 1 - i) % every === 0 ? lab(d.t) : ''}</span></button>`).join('')}</div>
 <p class="legend">Meilleur${mode === 'semaine' ? 'e' : ''} ${mode} : ${eur(mx === 1 ? 0 : mx)} · clique une barre pour la voir heure par heure</p></div>
 <div class="card"><div class="hh"><h2>Heure par heure</h2><div class="calwrap"><button class="calbtn" id="hcal" aria-expanded="${calOpen === 'h'}" aria-label="Choisir un jour" title="Choisir un jour">${CALI}</button>${calOpen === 'h' ? calHTML('h') : ''}</div></div><p class="legend" style="margin-top:-8px">${statDay ? `Soirée du ${esc(new Date(statDay).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))} · <button class="mini" id="hall">toute la période</button>` : sel ? `${esc((mode === 'semaine' ? 'Semaine du ' : '') + lab(sel.t))} · <button class="mini" id="hall">toute la période</button>` : 'Toute la période'}</p>
 <p class="read big" id="hread"></p>
 <div class="cols" id="hcols">${hours.map((h, k) => `<div class="c" data-hk="${k}"><i style="height:${(SH[k].v / hmx) * 100}%"></i><span>${h}h</span></div>`).join('')}</div>
 <input type="range" id="hslider" min="0" max="${hours.length - 1}" step="1" value="${statHour}" aria-label="Choisir l’heure"></div>
 <div class="card span2"><div class="hh"><div><h2>Produits</h2><p class="legend" style="margin-top:-8px">${prodDay ? `Soirée du ${esc(new Date(prodDay).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))} · <button class="mini" id="pall">revenir à la période</button>` : `${esc(PERS.find(x => x[0] === prodPer)?.[1] || '')}`} · ${eur(ptot)}</p></div><div class="pctl"><div class="chips sm">${PERS.map(([k, l]) => `<button class="chip ${!prodDay && prodPer === k ? 'on' : ''}" data-pper="${k}">${l}</button>`).join('')}</div><div class="calwrap"><button class="calbtn" id="pcal" aria-expanded="${calOpen === 'p'}" aria-label="Choisir un jour précis" title="Choisir un jour précis">${CALI}</button>${calOpen === 'p' ? calHTML('p') : ''}</div></div></div>
 <div class="pgrid"><div><h3 class="sub">Top produits</h3>${
   prods
     .slice(0, prodAll ? 99 : 8)
     .map(
       x =>
         `<div class="hrow sm"><span title="${esc(x.p.nom)}">${esc(x.p.nom)}</span><span class="t"><i style="width:${(x.q / pmx) * 100}%;background:${catCol(x.p.cat)}"></i></span><span class="n"><b>${x.q}</b> · ${eur(x.ca)}</span></div>`
     )
     .join('') || '<p class="empty">Aucune vente.</p>'
 }${prods.length > 8 ? `<button class="mini" id="prodall" style="margin-top:6px">${prodAll ? 'Top 8 seulement' : `Voir les ${prods.length} produits`}</button>` : ''}</div>
 <div><h3 class="sub">Répartition par catégorie · clique pour le détail</h3>${donut(
   CATS.map(c => ({ l: c, v: catM.get(c) || 0, c: catCol(c) })).filter(x => x.v > 0),
   eur(ptot),
   'du CA',
   'catd'
 )}</div></div></div>
 <div class="card"><h2>Consommation par promo</h2>${donut(
   promoRows.map(([p, o], i) => ({
     l: /^\d{4}$/.test(p) ? 'Promo ' + p : p,
     v: o.v,
     c: PAL[i % PAL.length],
     x: `${o.n} actifs`
   })),
   eur(ca),
   'par promo'
 )}</div>
 <div class="card span2"><h2>Meilleurs clients</h2>${vbars(
   top.slice(0, 10).map(([uid, v]) => {
     const u = byId(uid);
     return { l: u ? `${u.prenom} ${u.nom[0] || ''}.` : '—', t: u ? `${u.prenom} ${u.nom}` : '', v };
   }),
   'var(--acc)'
 )}</div>
 <div class="card"><h2>Top staff bar</h2><p class="legend" style="margin-top:-8px">CA encaissé par compte</p>${vbars(
   [...staff]
     .sort((a, b) => b[1] - a[1])
     .slice(0, 6)
     .map(([id, v]) => ({ l: who(id), t: who(id), v })),
   'var(--red)'
 )}</div>
 </div>${catPop ? catModal(catPop) : ''}`;
}
const PAL = ['#1f7a3a', '#a51d24', '#7fb53a', '#2f6db5', '#e07a7a', '#0f3d22', '#8a948e', '#7b4fa0'];
const CATCOL = {
  Bière: '#1f7a3a',
  Pression: '#a51d24',
  Barbu: '#104614',
  BDS: '#2f6db5',
  BDL: '#7b4fa0',
  Cidre: '#7fb53a',
  Soft: '#8a948e',
  Crocs: '#8c5a2b',
  Autres: '#c4c9c5'
};
const catCol = c => CATCOL[c] || '#94a3b8';
const CALI =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
function catModal(cat) {
  const lo = prodDay ? prodDay + 6 * 36e5 : prodPer ? startDay() - prodPer * DAY : 0,
    hi = prodDay ? prodDay + 30 * 36e5 : Infinity;
  const PP = new Map(),
    mem = new Set(),
    nights = new Map();
  let q = 0,
    ca = 0,
    tot = 0,
    tx = 0,
    crN = 0;
  for (let i = S.tx.length - 1; i >= 0; i--) {
    const t = S.tx[i];
    if (t.ts < lo) break;
    if (t.ts >= hi || t.type !== 'achat' || t.x) continue;
    let hit = false;
    for (const [pid, n, pr] of t.it) {
      if (pid === ECO) continue;
      tot += n * pr;
      const p = S._p.get(pid);
      if (!p || p.cat !== cat) continue;
      hit = true;
      q += n;
      ca += n * pr;
      crN += n * (p.qte || 1);
      const o = PP.get(pid) || { q: 0, ca: 0 };
      o.q += n;
      o.ca += n * pr;
      PP.set(pid, o);
    }
    if (hit) {
      tx++;
      mem.add(t.uid);
      const d = startDay(t.ts - 6 * 36e5);
      nights.set(d, (nights.get(d) || 0) + 1);
    }
  }
  const rows = [...PP].map(([id, o]) => ({ p: S._p.get(id), ...o })).sort((a, b) => b.q - a.q),
    best = [...nights].sort((a, b) => b[1] - a[1])[0];
  const per = prodDay
    ? `Soirée du ${new Date(prodDay).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}`
    : PERS.find(x => x[0] === prodPer)?.[1] || '';
  const k = (l, v) => `<div class="kpi"><span>${l}</span><b>${v}</b></div>`;
  return `<div class="modal" id="catmodal"><div class="card mbox wide" role="dialog" aria-modal="true" aria-labelledby="cmt">
 <div class="hh"><h2 id="cmt"><i class="sw" style="background:${catCol(cat)}"></i>${esc(cat)}</h2><button class="x" id="catclose" aria-label="Fermer">×</button></div>
 <p class="legend" style="margin:0 0 14px">${esc(per)} · ventes encaissées, hors annulations</p>
 <div class="kpis mk">${k(cat === 'Crocs' ? 'Articles vendus' : 'Quantité vendue', q.toLocaleString('fr-FR'))}${cat === 'Crocs' ? k('Crocs (×quantité)', crN.toLocaleString('fr-FR')) : ''}${k('Chiffre d’affaires', eur(ca))}${k('Part du CA', (tot ? Math.round((ca / tot) * 100) : 0) + ' %')}${k('Prix moyen', eur(q ? Math.round(ca / q) : 0))}${k('Passages', tx.toLocaleString('fr-FR'))}${k('Membres', mem.size.toLocaleString('fr-FR'))}${k('Meilleure soirée', best ? `${new Date(best[0]).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} · ${best[1]}` : '—')}</div>
 ${rows.length ? `<table><thead><tr><th>Produit</th><th class="n">Vendus</th><th class="n">CA</th><th class="n">Part</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.p.nom)}${fmtTxt(r.p) ? ` <span class="cl">${esc(fmtTxt(r.p))}</span>` : ''}</td><td class="n">${r.q}</td><td class="n">${eur(r.ca)}</td><td class="n">${ca ? Math.round((r.ca / ca) * 100) : 0} %</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Aucune vente sur cette période.</p>'}</div></div>`;
}
function donut(items, top, sub, key) {
  const dk = x => (key ? ` data-${key}="${esc(x.l)}"` : '');
  const tot = items.reduce((a, x) => a + x.v, 0);
  if (!tot) return '<p class="empty">Aucune vente.</p>';
  const R = 46,
    CC = 2 * Math.PI * R;
  let acc = 0;
  const segs = items
    .map(x => {
      const len = (x.v / tot) * CC,
        s = `<circle r="${R}" cx="60" cy="60" fill="none" stroke="${x.c}" stroke-width="14" stroke-dasharray="${len} ${CC - len}" stroke-dashoffset="${-acc}" data-dl="${esc(x.l)}" data-dv="${esc(Math.round((x.v / tot) * 100) + ' %')}"${dk(x)}>${key ? `<title>${esc(x.l)} : cliquer pour le détail</title>` : ''}</circle>`;
      acc += len;
      return s;
    })
    .join('');
  return `<div class="donut"><div class="dwrap"><svg viewBox="0 0 120 120" role="img" aria-label="${esc(items.map(x => x.l + ' ' + Math.round((x.v / tot) * 100) + ' %').join(', '))}"><g transform="rotate(-90 60 60)">${segs}</g></svg><div class="dc" data-t="${esc(top)}" data-s="${esc(sub)}"><b>${esc(top)}</b><small>${esc(sub)}</small></div></div>
 <ul class="lg">${items
   .map(x => {
     const inner = `<i style="background:${x.c}"></i><span>${esc(x.l)}${x.x ? ` <small>${esc(x.x)}</small>` : ''}</span><b>${Math.round((x.v / tot) * 100)} %</b>`;
     return key
       ? `<li class="lb"><button class="lgb"${dk(x)} aria-label="Détail ${esc(x.l)}">${inner}</button></li>`
       : `<li>${inner}</li>`;
   })
   .join('')}</ul></div>`;
}
function vbars(items, col) {
  if (!items.length) return '<p class="empty">Aucune donnée.</p>';
  const mx = Math.max(1, ...items.map(x => x.v));
  return `<div class="vb">${items.map(x => `<div class="vbc" title="${esc(x.t + ' : ' + eur(x.v))}"><b>${eur(x.v).replace(/,\d\d\s/, ' ')}</b><i style="--h:${Math.max(2, (x.v / mx) * 100)}%;background:${col}"></i><span>${esc(x.l)}</span></div>`).join('')}</div>`;
}

function calHTML(tg) {
  const cur = tg === 'p' ? prodDay : statDay;
  const m = new Date(calMonth),
    y = m.getFullYear(),
    mo = m.getMonth(),
    off = (new Date(y, mo, 1).getDay() + 6) % 7,
    nd = new Date(y, mo + 1, 0).getDate();
  let cells = '';
  for (let i = 0; i < off; i++) cells += '<span></span>';
  for (let d = 1; d <= nd; d++) {
    const t = new Date(y, mo, d).getTime();
    cells += SOIR.has(t)
      ? `<button class="cd ${t === cur ? 'on' : ''}" data-day="${t}" aria-label="${d}">${d}</button>`
      : `<span class="cd off">${d}</span>`;
  }
  return `<div class="cal" role="dialog" aria-label="Choisir une soirée"><div class="calh"><button class="calnav" data-cm="-1" aria-label="Mois précédent">‹</button><b>${esc(m.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))}</b><button class="calnav" data-cm="1" aria-label="Mois suivant">›</button></div>
 <div class="calg">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<i>${x}</i>`).join('')}${cells}</div><p class="legend">Jours en couleur : soirées avec des ventes</p></div>`;
}
function updH() {
  if (!SH) return;
  const k = statHour,
    h = SH.hours[k],
    x = SH[k],
    tot = SH.reduce((a, y) => a + y.v, 0),
    el = $('#hread');
  if (!el) return;
  el.innerHTML = `<b>${h}h – ${(h + 1) % 24}h</b> <span>${eur(x.v)}</span> <small>${tot ? Math.round((x.v / tot) * 100) : 0} % du total · ${x.n} passage${x.n > 1 ? 's' : ''} · ${x.b} bière${x.b > 1 ? 's' : ''}</small>`;
  document.querySelectorAll('#hcols .c').forEach((c, i) => c.classList.toggle('on', i === k));
  const sl = $('#hslider');
  if (sl && +sl.value !== k) sl.value = k;
}
