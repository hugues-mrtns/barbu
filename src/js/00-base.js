const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const esc = v =>
  String(v ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const eur = c => (c / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const norm = s =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
const pad = (n, l) => String(n).padStart(l, '0');
const DAY = 864e5;
const startDay = (ts = Date.now()) => {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const fmt = ts =>
  new Date(ts).toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
const fmtD = ts =>
  new Date(ts).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const r1 = x => Math.round(x * 10) / 10;
const qty = (p, v) =>
  p.u === 'L' ? `${(+v).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} L` : `${v}`;
const parseEur = v => Math.round(parseFloat(String(v).replace(',', '.')) * 100);
const rs = () => Math.random().toString(36).slice(2, 10);
const KEY = 'barbu_proto_v1';
const CATS = ['Bière', 'Pression', 'Barbu', 'BDS', 'BDL', 'Cidre', 'Soft', 'Crocs', 'Autres'];
const ECO = 'eco',
  ECO_PRIX = 100;
const MENU = [
  ['BARBU Yolo', 'Barbu', 130],
  ['BARBU Konrad', 'Barbu', 160],
  ['BARBU Triple Yolo', 'Barbu', 240],
  ['BARBU Cidre', 'Barbu', 270],
  ['Calibre 8', 'Pression', 400],
  ['Cidre Appie', 'Pression', 350],
  ['Jean Claude Mandale', 'Pression', 400],
  ['Konrad', 'Pression', 300],
  ['Triple Yolo', 'Pression', 350],
  ['Yolo Bearti blonde', 'Pression', 250],
  ['3 fois plus', 'Bière', 300],
  ['Blonde de la Plaine', 'Bière', 250],
  ['Bush', 'Bière', 300],
  ['Calibre 8', 'Bière', 330],
  ['Carte Blanche', 'Bière', 260],
  ['Daurade', 'Bière', 250],
  ['Eroica', 'Bière', 300],
  ['Frambush', 'Bière', 300],
  ['Gaby', 'Bière', 260],
  ['Garde à vous', 'Bière', 300],
  ['Girelle', 'Bière', 250],
  ['Gold Coast', 'Bière', 300],
  ['Ma Gâtéeeeee', 'Bière', 300],
  ['Minotte Basilic', 'Bière', 250],
  ['Minotte Blanche', 'Bière', 250],
  ['Minotte Framboise', 'Bière', 270],
  ['Minotte Gingembre', 'Bière', 270],
  ['Minotte Navette', 'Bière', 250],
  ['Mlle jalouse', 'Bière', 250],
  ['Pan-Pan Cul-Cul', 'Bière', 250],
  ["Pech'Mel", 'Bière', 300],
  ['Pig IPA', 'Bière', 300],
  ['Popihn', 'Bière', 500],
  ['Witbier', 'Bière', 300],
  ['Galactique', 'BDL', 500],
  ['HBC', 'BDL', 500],
  ['Lapin NIH', 'BDL', 500],
  ['Love Booster', 'BDL', 500],
  ['SNU SNU', 'BDL', 500],
  ['West Coast patrol', 'BDL', 500],
  ['Whiplash', 'BDL', 500],
  ['Appie Brut', 'Cidre', 270],
  ['Brusk', 'Cidre', 270],
  ['Bissap', 'Soft', 130],
  ['Cola', 'Soft', 130],
  ['Ginger Beer', 'Soft', 130],
  ['Limonade', 'Soft', 130],
  ['Thé Glacé', 'Soft', 130],
  ['Croc', 'Crocs', 100, 1],
  ['Double Croc', 'Crocs', 150, 2]
];
const menuProd = ([nom, cat, prix, qte], id) => ({
  id,
  nom,
  cat,
  prix,
  stock: null,
  seuil: 0,
  u: 'u',
  dose: 1,
  cl: cat === 'Pression' || cat === 'Barbu' ? 50 : cat === 'Crocs' ? undefined : 33,
  qte,
  on: prix > 0 ? 1 : 0
});
const PRESS = c => c === 'Pression' || c === 'Barbu';
const seesBarbu = () => !!me && (!!me.adm || me.role === 'poste');

const unl = p => p.stock === null || p.stock === undefined;
const stockTxt = p => (unl(p) ? '∞' : qty(p, p.stock));
const isLow = p => false;

let S = null,
  me = null,
  view = '',
  authMode = 'login';
const C = { sel: null, cart: new Map(), q: '', cat: '', pq: '', ask: null, hi: 0 };
const H = { type: '', per: '30', q: '', page: 0, d1: '', d2: '' };
const isoDay = ts => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
};
const dayTs = v => {
  const [y, m, d] = String(v).split('-').map(Number);
  return y ? new Date(y, m - 1, d).getTime() : NaN;
};
const U = { q: '', f: '', page: 0 };
const SEL = new Set(),
  BD = { open: false };
const INV_MAX = 280,
  fakeMail = e => /\.invalid$|\.test$|\.example$/i.test(e || '');
let asAdmin = false;
const P = { q: '', sel: null, hi: 0, org: null, menu: false, modal: false, role: null };
const DEF_ROLES = [
  'Président',
  'Vice-président',
  'Trésorier',
  'Secrétaire',
  'Respo Crocs',
  'Membre Croc',
  'Respo 0%',
  'Respo Antenne',
  'Respo Com',
  'Respo Bière',
  'Respo Tonneau',
  'Respo Musique',
  'Respo Réserve',
  'Respo Inventaire',
  'Membre hyperactif'
];
const BUREAU = ['Président', 'Vice-président', 'Trésorier', 'Secrétaire'];
const isAdm = u => u.role === 'admin' || (u.role === 'client' && !!u.adm);
const isBureau = () =>
  !!me &&
  asAdmin &&
  me.role === 'client' &&
  ['Président', 'Vice-président', 'Trésorier'].includes(me.adm?.role);
const canOrg = () =>
  !!me &&
  (me.role === 'poste' ||
    (asAdmin && me.role === 'client' && ['Président', 'Vice-président'].includes(me.adm?.role)));
const selfOrg = id =>
  me && me.role !== 'poste' && id === me.id
    ? (toast('Pour changer ton propre rôle, passe par l’autre membre du bureau ou un ordi du bar.'), true)
    : false;
const canCfg = () => isBureau() || canOrg();
const who = id => {
  if (id === 'web') return 'HelloAsso';
  if (id === 'bde') return 'BDE';
  const u = S._u.get(id);
  return u ? (u.role === 'client' ? `${u.prenom} ${u.nom}` : u.login || u.prenom) : '—';
};
const admins = () => S.users.filter(u => u.role === 'client' && u.adm);
const yr = () => {
  const d = new Date(),
    y = d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}-${y + 1}`;
};
const DKEY = 'barbu_device';
let DEV = '';
function devToken() {
  let t = '';
  try {
    t = localStorage.getItem(DKEY) || '';
    if (!t) {
      t = rs() + rs() + rs();
      localStorage.setItem(DKEY, t);
    }
  } catch (e) {
    t = window.__dt || (window.__dt = rs() + rs() + rs());
  }
  return t;
}
const isPoste = () => me?.role === 'poste';
async function ensurePostes() {
  for (let i = 1; i <= 3; i++) {
    if (S.users.some(u => u.id === 'POSTE-' + i)) continue;
    const salt = rs();
    S.users.push({
      id: 'POSTE-' + i,
      role: 'poste',
      login: 'poste' + i,
      prenom: 'Ordi du bar n°' + i,
      nom: '',
      email: '',
      salt,
      pwd: await hash('barbu-poste' + i, salt),
      solde: 0,
      device: '',
      ts: Date.now()
    });
  }
}
const PROMOS = () => {
  const y = new Date().getFullYear(),
    L = [];
  for (let i = y; i >= y - 10; i--) L.push(String(i));
  return L;
};
const promoOpts = sel =>
  `<option value="" ${sel ? '' : 'selected'} disabled>Choisir</option>` +
  PROMOS()
    .concat(sel && !PROMOS().includes(sel) ? [sel] : [])
    .map(p => `<option ${p === sel ? 'selected' : ''}>${esc(p)}</option>`)
    .join('');
const FIELDS = {
  Bière: ['cl'],
  Pression: ['cl'],
  Barbu: ['cl'],
  BDS: ['cl'],
  BDL: ['cl'],
  Cidre: ['cl'],
  Soft: ['cl'],
  Crocs: ['qte'],
  Autres: ['cl', 'qte']
};
const hasF = (c, f) => (FIELDS[c] || ['cl', 'qte']).includes(f);
const fmtTxt = p =>
  [
    hasF(p.cat, 'cl') && p.cl ? `${String(p.cl).replace('.', ',')} cl` : '',
    hasF(p.cat, 'qte') && p.qte ? `×${p.qte}` : ''
  ]
    .filter(Boolean)
    .join(' · ');
let catPop = null,
  prodAll = false,
  memAll = false,
  prodPer = 30,
  prodDay = null,
  statSel = null,
  statHour = -1,
  SH = null,
  statDay = null,
  calOpen = false,
  calMonth = 0,
  SOIR = new Set();
let statPer = 30,
  stCat = '',
  editP = null,
  armed = null,
  armT = 0;

async function hash(p, salt) {
  const d = new TextEncoder().encode(salt + ':' + p);
  try {
    const b = await crypto.subtle.digest('SHA-256', d);
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  } catch (e) {
    let h = 5381;
    for (const x of d) h = ((h * 33) ^ x) >>> 0;
    return 'f' + h.toString(16);
  }
}
function save() {
  try {
    jCapture();
  } catch (e) {}
  try {
    sbDiff();
  } catch (e) {
    console.error(e);
    toast('Erreur de synchronisation : ' + e.message);
  }
}
function load() {
  try {
    const t = localStorage.getItem(KEY);
    if (t) return JSON.parse(t);
  } catch (e) {}
  return null;
}
function idx() {
  S._u = new Map(S.users.map(u => [u.id, u]));
  S._p = new Map(S.prods.map(p => [p.id, p]));
  for (const u of S.users) {
    u._n = ' ' + norm(`${u.prenom} ${u.nom} ${u.surnom || ''} ${u.nom} ${u.prenom}`);
    u._k = norm(`${u.prenom} ${u.nom} ${u.surnom || ''} ${u.email} ${u.login || ''}`);
  }
}
const sn = u =>
  (u.surnom ? ` <span class="sn">« ${esc(u.surnom)} »</span>` : '') +
  (u.mailOk === false && !u.inv
    ? ' <span class="tag a" title="Adresse e-mail pas encore confirmée">mail non confirmé</span>'
    : '');
const byId = id => S._u.get(id);
const nid = k => (k === 't' ? uuid() : k + ++S.seq[k]);
let tT;
function toast(m) {
  const t = $('#toast');
  t.textContent = m;
  t.classList.add('on');
  clearTimeout(tT);
  tT = setTimeout(() => t.classList.remove('on'), 2800);
}

async function seed() {
  let r = 7;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const wpick = (a, w) => {
    let s = w.reduce((x, y) => x + y),
      v = rnd() * s;
    for (let i = 0; i < a.length; i++) {
      v -= w[i];
      if (v <= 0) return a[i];
    }
    return a[0];
  };
  const P = [
    'Léa',
    'Hugo',
    'Chloé',
    'Lucas',
    'Emma',
    'Louis',
    'Manon',
    'Arthur',
    'Inès',
    'Jules',
    'Camille',
    'Gabriel',
    'Sarah',
    'Nathan',
    'Jade',
    'Paul',
    'Zoé',
    'Tom',
    'Alice',
    'Victor',
    'Clara',
    'Raphaël',
    'Lina',
    'Adam',
    'Eva',
    'Théo',
    'Mila',
    'Noé',
    'Romane',
    'Maxime',
    'Lou',
    'Antoine',
    'Juliette',
    'Mathis',
    'Margaux',
    'Ethan',
    'Anna',
    'Baptiste',
    'Elsa',
    'Quentin'
  ];
  const SN = [
    'Pépito',
    'Chacha',
    'Le Duc',
    'Bibi',
    'Titi',
    'Moustache',
    'Le Boss',
    'Coco',
    'Doudou',
    'Speedy',
    'Gigi',
    'Kiki',
    'Le Chef',
    'Zizou',
    'Babar',
    'Pitchoun',
    'Mimi',
    'Loulou',
    'Ricou',
    'Jojo'
  ];
  const N = [
    'Martin',
    'Bernard',
    'Dubois',
    'Thomas',
    'Robert',
    'Richard',
    'Petit',
    'Durand',
    'Leroy',
    'Moreau',
    'Simon',
    'Laurent',
    'Lefebvre',
    'Michel',
    'Garcia',
    'David',
    'Bertrand',
    'Roux',
    'Vincent',
    'Fournier',
    'Morel',
    'Girard',
    'André',
    'Mercier',
    'Dupont',
    'Lambert',
    'Bonnet',
    'François',
    'Martinez',
    'Legrand',
    'Garnier',
    'Faure',
    'Rousseau',
    'Blanc',
    'Guérin',
    'Muller',
    'Henry',
    'Roussel',
    'Nicolas',
    'Perrin',
    'Chevalier',
    'Gauthier',
    'Masson',
    'Marchand'
  ];
  const prods = MENU.map((m, i) => menuProd(m, 'p' + (i + 1))).concat([
    {
      id: ECO,
      nom: 'Consigne',
      cat: 'Autres',
      prix: 100,
      stock: 180,
      seuil: 50,
      u: 'u',
      dose: 1,
      qte: 1,
      on: 1
    }
  ]);
  const now = Date.now();
  S = {
    v: 5,
    cfg: { decouvert: 1000, decTeam: 5000, roles: [...DEF_ROLES] },
    users: [],
    prods,
    tx: [],
    moves: [],
    seq: { u: 0, t: 0, m: 0, a: 1 }
  };
  const sa = rs();
  S.users.push({
    id: 'ADM-0001',
    role: 'admin',
    prez: 1,
    login: 'admin',
    prenom: 'Admin',
    nom: 'Prez',
    email: '',
    salt: sa,
    pwd: await hash('barbu2026', sa),
    solde: 0,
    ts: now - 120 * DAY
  });
  const sd = rs();
  S.users.push({
    id: 'U00001',
    role: 'client',
    prenom: 'Démo',
    nom: 'Membre',
    promo: '2025',
    email: 'demo@centrale-med.fr',
    salt: sd,
    pwd: await hash('demo1234', sd),
    solde: 0,
    ts: now - 100 * DAY
  });
  for (let i = 2; i <= 3200; i++) {
    const p = pick(P),
      n = pick(N);
    S.users.push({
      id: 'U' + pad(i, 5),
      role: 'client',
      prenom: p,
      nom: n,
      email: norm(p + '.' + n).replace(/[^a-z.]/g, '') + i + '@centrale-med.fr',
      salt: '',
      pwd: '',
      solde: 0,
      surnom: rnd() < 0.3 ? pick(SN) : '',
      promo: String(wpick([2021, 2022, 2023, 2024, 2025, 2026], [1, 2, 4, 5, 5, 3])),
      adm:
        i >= 2 && i < 2 + DEF_ROLES.length
          ? { role: DEF_ROLES[i - 2], mandat: yr(), ts: now - 60 * DAY, by: 'ADM-0001' }
          : undefined,
      ts: now - (10 + rnd() * 400) * DAY
    });
  }
  S.seq.u = 3200;
  const W = [0, 40, 70, 60, 170, 25, 0],
    hrs = [18, 19, 20, 21, 22, 23, 24, 25],
    hw = [4, 8, 12, 14, 14, 10, 6, 3];
  const pw = prods.map(p =>
    !p.on
      ? 0
      : /^BARBU/.test(p.nom)
        ? 24
        : p.cat === 'Pression'
          ? 6
          : p.cat === 'Crocs'
            ? 5
            : p.cat === 'Soft'
              ? 2
              : p.cat === 'BDL'
                ? 1.5
                : 1.2
  );
  for (let dd = 540; dd >= 1; dd--) {
    const d0 = startDay(now - dd * DAY),
      dt0 = new Date(d0),
      wd = dt0.getDay(),
      mo = dt0.getMonth(),
      da = dt0.getDate();
    if (wd !== 4 || mo === 6 || mo === 7 || (mo === 11 && da > 18) || (mo === 0 && da < 3)) continue;
    const n = Math.round(190 * (0.7 + rnd() * 0.6));
    const ts = [];
    for (let k = 0; k < n; k++) ts.push(d0 + wpick(hrs, hw) * 36e5 + Math.floor(rnd() * 36e5));
    ts.sort((a, b) => a - b);
    for (const t of ts) {
      const u = S.users[1 + Math.floor(900 * rnd() ** 2)];
      const it = [];
      const lines = wpick([1, 2, 3], [6, 3, 1]);
      for (let l = 0; l < lines; l++) {
        const p = wpick(prods, pw);
        const ex = it.find(x => x[0] === p.id);
        if (ex) ex[1]++;
        else it.push([p.id, wpick([1, 2], [5, 1]), p.prix]);
      }
      const tot = it.reduce((s, [, q, pr]) => s + q * pr, 0);
      if (u.solde < tot) {
        const m = wpick([1000, 2000, 2000, 3000, 5000], [3, 4, 3, 2, 1]);
        u.solde += m;
        S.tx.push({
          id: 't' + ++S.seq.t,
          ts: t - 60000,
          uid: u.id,
          type: 'recharge',
          m,
          moy: wpick(['Espèces', 'CB', 'Lydia'], [2, 5, 3]),
          by: 'ADM-0001'
        });
      }
      if (it.some(([pid]) => PRESS(prods.find(p => p.id === pid).cat)) && rnd() < 0.35)
        it.push([ECO, 1, 100]);
      const tot2 = it.reduce((s, [, q, pr]) => s + q * pr, 0);
      if (u.solde < tot2) {
        u.solde += 2000;
        S.tx.push({
          id: 't' + ++S.seq.t,
          ts: t - 30000,
          uid: u.id,
          type: 'recharge',
          m: 2000,
          moy: 'CB',
          by: 'ADM-0001'
        });
      }
      u.solde -= tot2;
      S.tx.push({ id: 't' + ++S.seq.t, ts: t, uid: u.id, type: 'achat', m: -tot2, it, by: 'ADM-0001' });
      if (rnd() < 0.08) {
        u.solde += 100;
        S.tx.push({
          id: 't' + ++S.seq.t,
          ts: t + 40 * 60000,
          uid: u.id,
          type: 'ecocup',
          m: 100,
          by: 'ADM-0001'
        });
      }
    }
  }
  for (const [d, pid, q] of [
    [25, 'p1', 30],
    [18, 'p2', 30],
    [11, 'p1', 30],
    [10, 'p14', 48],
    [4, 'p4', 30],
    [3, 'p13', 48]
  ])
    S.moves.push({
      id: 'm' + ++S.seq.m,
      ts: startDay(now - d * DAY) + 17 * 36e5,
      pid,
      d: q,
      motif: 'Réappro',
      by: 'ADM-0001'
    });
  await ensurePostes();
  idx();
  save();
}
