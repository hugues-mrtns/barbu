/* ---------- app membres (mobile, DA Bar'Bu) ---------- */
const APPV = ['compte', 'carte', 'recharger', 'paiements'];
const inApp = () => !!me && me.role === 'client' && APPV.includes(view);
const MA = { cat: null, amt: 2000, way: 'vir', opsAll: false };
const MCOL = {
  Pression: ['#104614', '#fff'],
  Barbu: ['#7A0F14', '#fff'],
  Bière: ['#F4C64E', '#14201A'],
  BDS: ['#2f6db5', '#fff'],
  BDL: ['#6B4A8C', '#fff'],
  Cidre: ['#7FA84A', '#fff'],
  Soft: ['#E8DFC6', '#14201A'],
  Crocs: ['#B00606', '#fff'],
  Autres: ['#D9D2C0', '#14201A']
};
const MCATL = {
  Pression: 'Pressions',
  Barbu: 'Barbu · team',
  Bière: 'Bières',
  BDS: 'BDS',
  BDL: 'BDL',
  Cidre: 'Cidres',
  Soft: 'Softs',
  Crocs: 'Crocs',
  Autres: 'Autres'
};
const IC = {
  home: '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z"/>',
  carte: '<path d="M7 3h10l-1 7a4 4 0 0 1-8 0z"/><path d="M12 14v6M8 21h8"/>',
  rech: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 15h2"/>',
  hist: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0"/>',
  arrow: '<path d="M7 17 17 7M8 7h9v9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  cup: '<path d="M5 4h14l-1.5 15a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2z"/><path d="M8 9h8"/>'
};
const ic = (k, s = 21, w = 2) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
const eurN = c =>
  (c / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const dShort = ts => {
  const s = new Date(ts).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    s.charAt(0).toUpperCase() +
    s.slice(1) +
    ' · ' +
    new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  );
};
const initials = u => ((u.prenom || '?')[0] + (u.nom || '')[0] || '').toUpperCase();
const listFr = L => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1]);
function monthData(uid) {
  const now = new Date(),
    y = now.getFullYear(),
    m = now.getMonth(),
    t0 = new Date(y, m, 1).getTime(),
    p0 = new Date(y, m - 1, 1).getTime(),
    days = new Date(y, m + 1, 0).getDate(),
    td = now.getDate(),
    D = Array(days).fill(0),
    cats = new Map();
  let sp = 0,
    rc = 0,
    nrc = 0,
    psp = 0;
  for (const t of S.tx) {
    if (t.uid !== uid || t.x) continue;
    if (t.ts >= t0) {
      if (t.type === 'achat') {
        const v = -t.m;
        sp += v;
        D[new Date(t.ts).getDate() - 1] += v;
        for (const [pid, q, pr] of t.it) {
          if (pid === ECO) continue;
          const c = S._p.get(pid)?.cat || 'Autres',
            o = cats.get(c) || { v: 0, n: 0 };
          o.v += q * pr;
          o.n += q;
          cats.set(c, o);
        }
      } else if (t.type === 'recharge') {
        rc += t.m;
        nrc++;
      }
    } else if (t.ts >= p0 && t.type === 'achat') psp += -t.m;
  }
  return {
    sp,
    rc,
    nrc,
    psp,
    D,
    days,
    td,
    cats,
    mname: now.toLocaleDateString('fr-FR', { month: 'long' }),
    pname: new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long' })
  };
}
function affText() {
  const A = S.aff || {},
    P = [];
  const b = A.bar?.items || [],
    t = A.tiax?.items || [],
    c = A.crocs?.items || [];
  if (b.length) P.push(`Au bar : ${esc(listFr(b))}.`);
  if (t.length) P.push(`À la Tiax : ${esc(listFr(t))}.`);
  if (c.length) P.push(`Crocs : ${esc(listFr(c.map(x => x.toLowerCase())))}.`);
  const ts = Math.max(0, ...['bar', 'tiax', 'crocs'].map(k => A[k]?.ts || 0));
  return { txt: P.join(' ') || 'Rien d’annoncé pour l’instant.', ts };
}
function mHead(title) {
  const u = byId(me.id),
    n = unseenReqs().length;
  return `<header class="ma-h ${title ? '' : 'hero-h'}">${title ? `<h1 class="ma-ttl">${title}</h1>` : '<span class="ma-brand">BAR’BU</span>'}
 ${asAdmin ? `<a class="ma-ib ma-back" href="#caisse" aria-label="Retour à la caisse">${ic('back', 18, 2.4)}<span>Caisse</span></a>` : ''}
 <a class="ma-ib" href="#paiements" aria-label="Notifications${n ? ` : ${n} nouvelle${n > 1 ? 's' : ''}` : ''}">${ic('bell', 20, 1.9)}${n ? '<span class="ma-dot"></span>' : ''}</a>
 <button type="button" class="ma-ib ma-av" id="gear" aria-label="Mon profil et réglages">${esc(initials(u))}</button></header>`;
}
function mNav() {
  const L = [
    ['compte', 'home', 'Accueil'],
    ['carte', 'carte', 'Carte'],
    ['recharger', 'rech', 'Recharger'],
    ['paiements', 'hist', 'Historique']
  ];
  return `<nav class="ma-nav" aria-label="Navigation">${L.map(([k, i, l]) => `<a href="#${k}" class="${view === k ? 'on' : ''}" ${view === k ? 'aria-current="page"' : `aria-label="${l}"`}>${ic(i)}<span>${l}</span>${k === 'paiements' && unseenReqs().length && view !== k ? '<i class="ma-dot"></i>' : ''}</a>`).join('')}</nav>`;
}
function mNotifs(u) {
  const out = [];
  if (u.solde < 0)
    out.push(
      `<div class="ma-note tbad"><b>Ton compte est à découvert</b><span>Découvert autorisé jusqu’à ${eurN(-decouvert(u))}. Recharge-le avant ta prochaine conso.</span><a class="ma-mini" href="#recharger">Recharger</a></div>`
    );
  for (const r of unseenReqs())
    out.push(
      `<div class="ma-note ${r.st === 'valide' ? 'tok' : 'tbad'}"><b>${r.st === 'valide' ? `Virement de ${eurN(r.m)} accepté` : `Virement de ${eurN(r.m)} refusé`}</b><span>${r.st === 'valide' ? `Ton compte a été crédité le ${fmt(r.at)}.` : `Le virement n’a pas été trouvé. Vérifie la référence ou contacte le trésorier.`}</span><button type="button" class="ma-x" data-nseen="${r.id}" aria-label="Masquer">×</button></div>`
    );
  const P = (S.reqs || []).filter(r => r.uid === u.id && r.st === 'attente');
  if (P.length)
    out.push(
      `<div class="ma-note"><b>${P.length} virement${P.length > 1 ? 's' : ''} en attente · ${eurN(P.reduce((a, r) => a + r.m, 0))}</b><span>Ton compte sera crédité dès que le trésorier l’aura validé.</span></div>`
    );
  const e = ecoHeld(u.id);
  if (e > 0)
    out.push(
      `<div class="ma-note"><b>${e} Ecocup à rendre</b><span>Rapporte ${e > 1 ? 'les' : 'le'} au bar : +${eurN(ECO_PRIX)} par gobelet.</span></div>`
    );
  return out.length ? `<div class="ma-notes">${out.join('')}</div>` : '';
}
function mHome() {
  const dm = d =>
      new Date(new Date().getFullYear(), new Date().getMonth(), d).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short'
      }),
    u = byId(me.id),
    M = monthData(u.id),
    neg = u.solde < 0,
    a = Math.abs(u.solde),
    int = Math.floor(a / 100),
    dec = String(a % 100).padStart(2, '0'),
    mx = Math.max(1, ...M.D),
    x = M.days > 1 ? ((M.td - 1) / (M.days - 1)) * 100 : 100,
    A = affText();
  const bars = M.D.map(
    (v, i) =>
      `<span style="height:${i < M.td ? (v > 0 ? Math.round(8 + (34 * v) / mx) : 4) : 4}px;background:${i < M.td ? (v > 0 ? '#104614' : '#C9D3C4') : '#E0D9C6'}"></span>`
  ).join('');
  return `<section class="ma-scr ma-home"><div class="ma-hero"></div><div class="ma-in">${mHead('')}
 <span class="ma-hl">Salut ${esc(u.surnom || u.prenom)}, ton solde</span>
 <div class="ma-big ${neg ? 'mneg' : ''}"><span>${neg ? '−' : ''}${int}</span><small>,${dec} €</small></div>
 <div class="ma-pills"><span class="ma-pill ghost2">Découvert autorisé −${eurN(decouvert(u)).replace(',00', '')}</span><a class="ma-pill red" href="#recharger">${ic('plus', 14, 2.6)}Recharger</a></div>
 ${mNotifs(u)}
 <div class="ma-card ma-month"><div class="ma-2"><div><span class="mut">Dépensé en ${M.mname}</span><b class="g">${eurN(M.sp)}</b></div><div class="r"><span class="mut">Rechargé</span><b>${eurN(M.rc)}</b></div></div>
 <div class="ma-wave" aria-hidden="true">${bars}<i class="mk" style="left:${x}%"></i><em style="${x > 78 ? 'right:0' : `left:${x}%;transform:translateX(-50%)`}">Aujourd’hui</em></div>
 <div class="ma-prog"><span style="width:${x}%"></span><i></i></div><div class="ma-3 mut"><span>${dm(1)}</span><span>${dm(M.td)}</span><span>${dm(M.days)}</span></div></div>
 <div class="ma-dark ma-brief"><div class="ma-bt"><span class="ma-bi">${ic('carte', 16, 2.2)}</span><b>Ce soir au bar</b>${A.ts ? `<small>Màj ${new Date(A.ts).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} ${new Date(A.ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</small>` : ''}</div><p>${A.txt}</p>
 <a class="ma-cta" href="#carte">Voir la carte<i>${ic('arrow', 16, 2.4)}</i></a></div>
 ${pwaBanner()}</div></section>`;
}
function mCarte() {
  const cats = ['Pression', ...CATS.filter(c => c !== 'Pression')].filter(
    c => (c !== 'Barbu' || seesBarbu()) && S.prods.some(p => p.on && !p.del && p.id !== ECO && p.cat === c)
  );
  if (!cats.includes(MA.cat)) MA.cat = cats[0] || null;
  const A = S.aff || {};
  const col = (k, t) => {
    const L = A[k]?.items || [];
    return `<div><b>${t}</b>${L.length ? L.map(esc).join('<br>') : '<span class="mut2">—</span>'}</div>`;
  };
  const L = S.prods.filter(p => p.on && !p.del && p.id !== ECO && p.cat === MA.cat);
  return `<section class="ma-scr"><div class="ma-in">${mHead('La carte')}
 <div class="ma-dark ma-tonight"><b class="ma-st">Ce soir</b><div class="ma-cols">${col('bar', 'Au bar')}${col('tiax', 'À la Tiax')}${col('crocs', 'Crocs')}</div></div>
 <div class="ma-chips" role="group" aria-label="Catégories">${cats.map(c => `<button type="button" class="${c === MA.cat ? 'on' : ''}" data-mcat="${esc(c)}" aria-pressed="${c === MA.cat}">${MCATL[c] || esc(c)}</button>`).join('')}</div>
 <div class="ma-list">${L.map(p => `<div class="ma-row"><span><b>${esc(p.nom)}</b>${fmtTxt(p) ? `<small>${esc(fmtTxt(p))}</small>` : ''}</span><em>${eurN(p.prix)}</em></div>`).join('') || '<p class="mut">Rien à la carte pour l’instant.</p>'}</div>
 </div></section>`;
}
function mRech() {
  const u = byId(me.id),
    a = MA.amt,
    ok = a >= 500 && a <= 20000;
  const W = [
    ['ha', 'HA', 'HelloAsso', 'Bientôt disponible', '#FBE3DF', '#B00606', 1],
    ['vir', 'VI', 'Virement', 'Validé par le trésorier sous 1 à 2 jours', '#E2EEDF', '#104614', 0],
    ['wero', 'W', 'Wero', 'Bientôt disponible', '#EFEADB', '#5E6A5F', 1]
  ];
  return `<section class="ma-scr"><div class="ma-in">${mHead('Recharger')}
 <div class="ma-dark ma-amt"><span class="lbl">Montant à ajouter</span><div class="ma-big sm"><span>${Math.floor(a / 100)}</span><small>,${String(a % 100).padStart(2, '0')} €</small></div><span class="gold">${ok ? `Nouveau solde : ${eurN(u.solde + a)}` : 'Entre 5 € et 200 €'}</span>
 <div class="ma-amts">${[1000, 2000, 3000, 5000].map(v => `<button type="button" class="${v === a ? 'on' : ''}" data-mamt="${v}" aria-pressed="${v === a}">${v / 100} €</button>`).join('')}</div>
 <label class="ma-other">Autre montant<input id="mother" inputmode="decimal" placeholder="Ex. 15" value="${[1000, 2000, 3000, 5000].includes(a) ? '' : (a / 100).toString().replace('.', ',')}" autocomplete="off"></label></div>
 <h2 class="ma-h2">Moyen de paiement</h2>
 <div class="ma-ways">${W.map(([k, i, t, s, ib, icc, off]) => `<button type="button" class="ma-way ${k === MA.way ? 'on' : ''}" data-mway="${k}" ${off ? 'disabled' : ''} aria-pressed="${k === MA.way}"><span class="ic" style="background:${ib};color:${icc}">${i}</span><span class="tx"><b>${t}</b><small>${s}</small></span><span class="rd"></span></button>`).join('')}</div>
 <button type="button" class="ma-cta" id="mpay" ${ok ? '' : 'disabled'}>${MA.way === 'vir' ? `Virer ${eurN(a)} : voir les infos` : `Payer ${eurN(a)} avec HelloAsso`}<i>${ic('arrow', 16, 2.4)}</i></button>
 <p class="ma-fine">Tu peux aussi recharger en espèces ou par carte au comptoir du bar.</p>
 </div></section>`;
}
function mHist() {
  const u = byId(me.id),
    M = monthData(u.id),
    dv = M.psp ? Math.round(((M.sp - M.psp) / M.psp) * 100) : null;
  const C = [...M.cats].sort((a, b) => b[1].v - a[1].v).slice(0, 5),
    mx = C.length ? C[0][1].v : 1;
  const tx = [];
  for (let i = S.tx.length - 1; i >= 0 && tx.length < (MA.opsAll ? 60 : 8); i--)
    if (S.tx[i].uid === u.id) tx.push(S.tx[i]);
  const R2 = [];
  for (const t of S.tx)
    if (t.uid === u.id && t.type === 'recharge' && t.via !== 'virement')
      R2.push({
        ts: t.ts,
        mode: t.via === 'helloasso' ? 'HelloAsso' : 'Au comptoir',
        m: t.m,
        st: t.x ? 'annule' : 'valide'
      });
  for (const r of S.reqs || [])
    if (r.uid === u.id) R2.push({ ts: r.ts, mode: 'Virement', m: r.m, st: r.st, id: r.id });
  R2.sort((a, b) => b.ts - a.ts);
  const stl = {
    valide: ['crédité', 'tok'],
    attente: ['en attente', 'twait'],
    refuse: ['refusé', 'tbad'],
    annule: ['annulé', 'tbad']
  };
  return `<section class="ma-scr"><div class="ma-in">${mHead('Historique')}
 ${mNotifs(u)}
 <div class="ma-g2"><div class="ma-card"><span class="mut">Dépensé en ${M.mname}</span><b class="num g">${eurN(M.sp)}</b><small class="${dv !== null && dv <= 0 ? 'g' : 'r'}">${dv === null ? 'Premier mois' : `${dv > 0 ? '+' : '−'}${Math.abs(dv)} % vs ${M.pname}`}</small></div>
 <div class="ma-dark ma-card2"><span>Rechargé</span><b class="num">${eurN(M.rc)}</b><small>${M.nrc} recharge${M.nrc > 1 ? 's' : ''}</small></div></div>
 <div class="ma-sh"><h2 class="ma-h2">Mes consos</h2><span class="mut">${M.mname.charAt(0).toUpperCase() + M.mname.slice(1)}</span></div>
 <div class="ma-bars">${
   C.map(([c, o]) => {
     const [bg, fg] = MCOL[c] || MCOL.Autres;
     return `<div><span style="width:${(38 + (30 * o.v) / mx).toFixed(1)}%;background:${bg};color:${fg}">${MCATL[c] || esc(c)}</span><p><b class="num">${eurN(o.v)}</b><small>${o.n} conso${o.n > 1 ? 's' : ''}</small></p></div>`;
   }).join('') || '<p class="mut">Aucune conso ce mois-ci.</p>'
 }</div>
 <div class="ma-dark ma-ops"><div class="ma-sh"><h2>Dernières opérations</h2>${S.tx.filter(t => t.uid === u.id).length > 8 ? `<button type="button" class="ma-lnk" id="mops">${MA.opsAll ? 'Voir moins' : 'Tout voir'}</button>` : ''}</div>
 ${
   tx
     .map(t => {
       const pos = t.m > 0;
       return `<div class="ma-op ${t.x ? 'ann' : ''} ${t.pend ? 'mpend' : ''}"><span><b>${t.type === 'achat' ? txLabel(t) : esc(txLabel(t))}</b><small>${dShort(t.ts)}${t.x ? ' · annulé' : ''}${t.pend ? ' · non synchronisé' : ''}</small></span><em class="${pos ? 'pz' : ''}">${pos ? '+' : '−'}${eurN(Math.abs(t.m))}</em></div>`;
     })
     .join('') || '<p class="mut2">Aucune opération pour l’instant.</p>'
 }</div>
 <div class="ma-sh"><h2 class="ma-h2">Mes recharges</h2><a class="ma-lnk g" href="#recharger">Recharger</a></div>
 <div class="ma-list">${
   R2.slice(0, 8)
     .map(
       r =>
         `<div class="ma-row"><span><b>${r.mode} · ${eurN(r.m)}</b><small>${dShort(r.ts)}</small></span><span class="ma-tag ${stl[r.st][1]}">${stl[r.st][0]}</span>${r.st === 'attente' ? `<button type="button" class="ma-x" data-rcancel="${r.id}" aria-label="Annuler la demande de virement">×</button>` : ''}</div>`
     )
     .join('') || '<p class="mut">Aucune recharge pour l’instant.</p>'
 }</div>
 </div></section>`;
}
function appHTML() {
  return `<div class="ma">${{ compte: mHome, carte: mCarte, recharger: mRech, paiements: mHist }[view]()}${mNav()}</div>`;
}
