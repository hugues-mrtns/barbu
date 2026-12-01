/* ---------- paramètres ---------- */
const ACC = new Set();
const CHEV =
  '<svg class="chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const accSec = (id, t, m, body) =>
  `<details class="acc" data-acc="${id}" ${ACC.has(id) ? 'open' : ''}><summary><svg class="dchev" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg><span class="acc-t">${t}</span></summary><div class="acc-b">${body}</div></details>`;
let pSub = '';
const PIC = {
  jr: ['#ff9500', '<path d="M8 4h11v16H8z"/><path d="M5 7v13h11"/><path d="M11 9h5M11 12h5M11 15h3"/>'],
  dec: ['#ff3b30', '<path d="M17 7.5A6 6 0 1 0 17 16.5"/><path d="M4 10.5h9M4 13.5h9"/>'],
  iban: ['#007aff', '<path d="M3 10h18L12 4z"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>'],
  pwd: ['#8e8e93', '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>'],
  org: [
    '#34c759',
    '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M12 7.5V12M5 15.5V12h14v3.5"/>'
  ],
  adm: ['#af52de', '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>'],
  roles: ['#5ac8fa', '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>'],
  pc: ['#636366', '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>']
};
const picon = k =>
  `<span class="pico" style="background:${PIC[k][0]}"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIC[k][1]}</svg></span>`;
function pSections() {
  const bz = isBureau(),
    cc = canCfg(),
    po = canOrg(),
    cl = S.users.filter(u => u.role === 'client'),
    grp = t => {
      const L = cl.filter(u => !!u.adm === t),
        n = L.filter(u => u.solde < 0);
      return { n: L.length, neg: n.length, tot: n.reduce((s, u) => s + u.solde, 0) };
    },
    m = grp(false),
    t = grp(true),
    v = c => (c / 100).toFixed(2).replace('.', ',');
  return [
    [
      cc && {
        k: 'dec',
        t: 'Découvert autorisé',
        b: () => `<form class="pform" id="cfgf">
 <label>Solde minimum membre (€)<input name="dec" inputmode="decimal" value="${v(S.cfg.decouvert)}" required></label>
 <label>Solde minimum team (€)<input name="decTeam" inputmode="decimal" value="${v(S.cfg.decTeam)}" required></label>
 <button class="btn sm acc parrow" aria-label="Enregistrer" title="Enregistrer">→</button>
 <p class="legend">0 = pas de découvert. Membres : jusqu’à <b>${eur(-S.cfg.decouvert)}</b>, ${m.neg} à découvert (${eur(m.tot)}). Team (${t.n} personnes) : jusqu’à <b>${eur(-S.cfg.decTeam)}</b>, ${t.neg} à découvert (${eur(t.tot)}). La team, ce sont les membres de l’organigramme.</p></form>`
      },
      bz && {
        k: 'iban',
        t: 'Coordonnées bancaires',
        b: () =>
          `<form class="pform" id="ibanf"><label class="w">Bénéficiaire<input name="tit" value="${esc(S.cfg.titulaire)}" required></label><label class="w">IBAN<input name="iban" value="${esc(S.cfg.iban)}" required></label><button class="btn sm acc parrow" aria-label="Enregistrer" title="Enregistrer">→</button><p class="legend">Affichés aux membres qui choisissent « Par virement ».</p></form>`
      }
    ],
    [
      {
        k: 'org',
        t: 'Organigramme',
        b: () =>
          orgHTML() +
          (po
            ? ''
            : '<p class="legend" style="margin:12px 0 0">Seuls le président, le vice-président et les ordis du bar peuvent assimiler un membre et modifier les rôles.</p>')
      }
    ],
    [cc && { k: 'pc', t: 'PC du bar', b: postesHTML }, { k: 'jr', t: 'Journal de ce poste', b: journalHTML }]
  ]
    .map(g => g.filter(Boolean))
    .filter(g => g.length);
}
function paramsHTML() {
  const G = pSections(),
    all = G.flat(),
    cur = pSub && all.find(x => x.k === pSub);
  if (cur)
    return `<div class="psub"><a class="pback" href="#parametres" aria-label="Retour aux paramètres"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>Paramètres</a>
 <div class="phead">${picon(cur.k)}<h1>${cur.t}</h1></div><div class="card pbody">${cur.b()}</div></div>${canOrg() && P.modal ? assimModal() : ''}`;
  return `<div class="ph"><div><h1>Paramètres</h1></div></div>
 <div class="plist">${G.map(g => `<div class="pgroup">${g.map(x => `<a class="prow" href="#parametres/${x.k}">${picon(x.k)}<span>${x.t}</span><svg class="pchev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></a>`).join('')}</div>`).join('')}</div>`;
}
const mandatOpts = sel => {
  const y0 = +yr().slice(0, 4),
    L = [];
  for (let y = y0 - 2; y <= y0 + 2; y++) L.push(`${y}-${y + 1}`);
  if (sel && !L.includes(sel)) L.unshift(sel);
  return L.map(m => `<option ${m === sel ? 'selected' : ''}>${esc(m)}</option>`).join('');
};
const roleOpts = sel =>
  S.cfg.roles.map(r => `<option ${r === sel ? 'selected' : ''}>${esc(r)}</option>`).join('');
function orgHTML() {
  const A = admins(),
    R = S.cfg.roles,
    po = canOrg(),
    GR = ['Président', 'Vice-président', 'Trésorier'];
  const order = [...GR.filter(r => R.includes(r)), ...R.filter(r => !GR.includes(r))];
  const rows = [];
  for (const r of order) {
    const L = A.filter(u => u.adm.role === r);
    if (L.length) L.forEach((u, k) => rows.push({ r, u, first: k === 0 }));
    else rows.push({ r, u: null, first: true });
  }
  const menu = (x, key) => {
    const ri = R.indexOf(x.r),
      n = A.filter(u => u.adm.role === x.r).length;
    return `<div class="omenu" role="menu">
  ${x.u ? `<button type="button" role="menuitem" data-orepl="${x.u.id}">Remplacer par une autre personne…</button><button type="button" role="menuitem" data-aedit="${x.u.id}">Modifier le mandat…</button><button type="button" role="menuitem" class="${armed === 'un' + x.u.id ? 'dang' : ''}" data-unadm="${x.u.id}">${armed === 'un' + x.u.id ? 'Confirmer le retrait' : `Retirer ${esc(x.u.prenom)} du rôle`}</button><hr>` : ''}
  <button type="button" role="menuitem" data-oassim="${esc(x.r)}">${x.u ? 'Assimiler une autre personne…' : 'Assimiler…'}</button><hr>
  <button type="button" role="menuitem" data-rren="${ri}">Renommer le rôle…</button>
  <button type="button" role="menuitem" class="${armed === 'rd' + ri ? 'dang' : ''}" data-rdel="${ri}" ${n ? 'disabled title="Retire d’abord les titulaires"' : ''}>${armed === 'rd' + ri ? 'Confirmer la suppression' : 'Supprimer le rôle'}</button></div>`;
  };
  return `<div class="olist" role="table" aria-label="Organigramme"><div class="orow ohead" role="row"><span role="columnheader">Rôle</span><span role="columnheader">Nom</span><span role="columnheader">Mandat</span><span></span></div>
 ${rows
   .map(x => {
     const key = x.r + '|' + (x.u ? x.u.id : ''),
       open = po && P.rowMenu === key;
     return `<div class="orow ${GR.includes(x.r) ? 'gr' : ''} ${x.u ? '' : 'vac'}" role="row"><span class="orole" role="cell">${x.first ? esc(x.r) : ''}</span><span role="cell">${x.u ? `${esc(x.u.prenom)} ${esc(x.u.nom)}${x.u.surnom ? ` <i>« ${esc(x.u.surnom)} »</i>` : ''}` : '<i class="legend">À pourvoir</i>'}</span><span role="cell" class="omand">${x.u ? esc(x.u.adm.mandat) : ''}</span><span role="cell" class="omore">${po ? `<button type="button" class="dots" data-rowm="${esc(key)}" aria-label="Actions pour ${esc(x.r)}" aria-haspopup="menu" aria-expanded="${open}">⋯</button>${open ? menu(x, key) : ''}` : ''}</span></div>`;
   })
   .join('')}
 </div>${po ? `<form class="rl onew" id="rnew"><input name="r" placeholder="Nouveau rôle" required aria-label="Nouveau rôle"><button class="btn acc sm">Ajouter le rôle</button></form>` : ''}
 ${P.rn != null && po ? `<div class="modal" id="rnmodal"><form class="card mbox" id="rnf" role="dialog" aria-modal="true" aria-labelledby="rnt" style="max-width:380px;display:grid;gap:12px"><h2 id="rnt" style="margin:0">Renommer le rôle</h2><label>Nouveau nom<input name="r" value="${esc(R[P.rn] || '')}" required maxlength="40"></label><p class="legend" style="margin:0">Les titulaires suivent le nouveau nom.</p><div class="row2"><button type="button" class="btn ghost" id="rncancel">Annuler</button><button class="btn acc">Renommer</button></div></form></div>` : ''}`;
}
function assimModal() {
  const u = P.sel && byId(P.sel),
    ttl =
      u && u.adm && !P.role
        ? 'Modifier le mandat'
        : P.replace
          ? `Remplacer ${esc((byId(P.replace) || {}).prenom || '')} · ${esc(P.role)}`
          : `Assimiler${P.role ? ' · ' + esc(P.role) : ' un membre'}`;
  return `<div class="modal" id="asmodal"><div class="card mbox" role="dialog" aria-modal="true" aria-labelledby="ast" id="assim"><div class="hh" style="margin-bottom:12px"><h2 id="ast">${ttl}</h2><button type="button" class="x" id="asclose" aria-label="Fermer">×</button></div>
 <div class="search"><input id="aq" placeholder="Nom du membre" value="${esc(P.q)}" autocomplete="off" aria-label="Chercher un membre à assimiler"><div id="ares" class="res"></div></div>
 ${
   u
     ? `<form class="form" id="asf" style="margin:14px 0 0"><div style="grid-column:1/-1"><b class="nm">${esc(u.prenom)} ${esc(u.nom)}</b>${u.surnom ? ` <span class="sn">« ${esc(u.surnom)} »</span>` : ''}<small class="legend" style="display:block">${esc(u.email)}${u.pwd ? '' : ' · pas encore de mot de passe : il devra créer son compte pour se connecter'}</small></div>
 <label>Rôle<select name="role">${roleOpts(P.role || u.adm?.role)}</select></label><label>Mandat<select name="mandat">${mandatOpts(u.adm?.mandat || yr())}</select></label>
 <div class="row2" style="grid-column:1/-1"><button type="button" class="btn ghost" id="ascancel">Annuler</button><button class="btn acc">${u.adm ? 'Mettre à jour' : 'Passer admin'}</button></div></form>`
     : `<p class="legend" style="margin:10px 0 0">Cherche le membre à qui donner ${P.role ? `le rôle <b>${esc(P.role)}</b>` : 'un rôle'}. Ses identifiants habituels lui ouvriront alors l\u2019espace admin.</p>`
 }</div></div>`;
}
function renderAres() {
  const el = $('#ares');
  if (!el) return;
  const R = searchUsers(P.q);
  el.innerHTML =
    P.q.trim() && !R.length
      ? '<button disabled>Aucun membre trouvé</button>'
      : R.map(
          (u, i) =>
            `<button data-apick="${u.id}" class="${i === P.hi ? 'hi' : ''}"><span>${esc(u.prenom)} ${esc(u.nom)}${u.adm ? ` <span class="tag team">${esc(u.adm.role)}</span>` : ''}${u.surnom ? `<small>« ${esc(u.surnom)} »</small>` : ''}</span></button>`
        ).join('');
}
function admTable() {
  const A = admins();
  return `<div>${A.length ? `<table class="stack t-adm"><thead><tr><th>Membre</th><th>Rôle</th><th>Mandat</th><th>Depuis</th><th></th></tr></thead><tbody>${A.map(u => `<tr><td><b>${esc(u.prenom)} ${esc(u.nom)}</b></td><td>${esc(u.adm.role)}</td><td>${esc(u.adm.mandat)}</td><td>${fmtD(u.adm.ts)}</td><td><div class="inl"><button class="btn sm" data-aedit="${u.id}">Modifier</button><button class="btn sm ${armed === 'un' + u.id ? 'warn' : 'ghost'}" data-unadm="${u.id}">${armed === 'un' + u.id ? 'Confirmer' : 'Retirer admin'}</button></div></td></tr>`).join('')}</tbody></table>` : '<p class="empty">Aucun membre assimilé pour l’instant.</p>'}</div>`;
}
function rolesHTML() {
  const A = admins();
  return `<div><p class="legend" style="margin:0 0 12px">Renommer un rôle met à jour ses titulaires. Un rôle occupé ne peut pas être supprimé.</p>
 <div class="roles">${S.cfg.roles
   .map((r, i) => {
     const n = A.filter(u => u.adm.role === r).length;
     return `<div class="rl"><input data-rname="${i}" value="${esc(r)}" aria-label="Nom du rôle"><span class="legend" title="Titulaires">${n}</span><button class="btn sm ${armed === 'rd' + i ? 'warn' : 'ghost'}" data-rdel="${i}" ${n ? 'disabled' : ''}>${armed === 'rd' + i ? 'Confirmer' : 'Suppr.'}</button></div>`;
   })
   .join('')}</div>
 <form class="rl" id="rnew" style="margin-top:12px;max-width:420px"><input name="r" placeholder="Nouveau rôle" required aria-label="Nouveau rôle"><button class="btn acc sm">Ajouter</button></form></div>`;
}
function postesHTML() {
  const L = S.users.filter(u => u.role === 'poste');
  return `<div id="postes"><p class="legend" style="margin:0 0 12px">Chaque compte ne fonctionne que sur l’ordi auquel il est lié. Pour lier un ordi : connecte-toi avec ton compte (président, VP ou trésorier) <b>sur cet ordi du bar</b>, puis clique « Lier cet ordi ». Ensuite, déconnecte-toi : l’ordi s’ouvre tout seul sur son poste, sans mot de passe. Un ordi ne peut être lié qu’à un seul poste.</p>
 <table class="stack t-postes"><thead><tr><th>Poste</th><th>Compte</th><th>Ordi lié</th><th></th></tr></thead><tbody>${L.map(
   u => `<tr><td><b>${esc(u.prenom)}</b>${u.device && u.device === DEV ? ' <span class="tag r">cet ordi</span>' : ''}</td><td>${esc(u.login)}</td><td>${u.device ? (u.device === DEV ? 'Cet ordi' : 'Un autre ordi') : '<span class="tag a">non lié</span>'}</td>
 <td><div class="inl">${u.device === DEV || !isBureau() ? '' : `<button class="btn sm" data-plink="${u.id}">Lier cet ordi</button>`}${u.device && u.id !== me.id ? `<button class="btn sm ${armed === 'ul' + u.id ? 'warn' : 'ghost'}" data-punlink="${u.id}">${armed === 'ul' + u.id ? 'Confirmer' : 'Délier'}</button>` : ''}</div></td></tr>`
 ).join('')}</tbody></table>
 ${P.pwdFor ? `<form class="rl" id="ppf" style="margin-top:12px;max-width:520px"><input name="p" type="password" minlength="8" placeholder="Nouveau mot de passe de ${esc(byId(P.pwdFor).login)} (8 car. min.)" autocomplete="new-password" required aria-label="Nouveau mot de passe"><button class="btn sm acc parrow" aria-label="Enregistrer" title="Enregistrer">→</button><button type="button" class="btn ghost sm" id="ppcancel">Annuler</button></form>` : ''}</div>`;
}
function saveAssim(f) {
  if (!canOrg()) return toast('Réservé au président, au vice-président et aux ordis du bar.');
  if (selfOrg(P.sel) || selfOrg(P.replace)) return;
  const u = byId(P.sel),
    fd = new FormData(f),
    role = String(fd.get('role') || ''),
    mandat = String(fd.get('mandat') || '').trim();
  if (!u || !role || !mandat) return toast('Rôle et mandat obligatoires.');
  const was = !!u.adm;
  u.adm = { role, mandat, ts: u.adm?.ts || Date.now(), by: me.id };
  let rp = '';
  if (P.replace && P.replace !== u.id) {
    const o = byId(P.replace);
    if (o && o.adm && o.adm.role === role) {
      delete o.adm;
      rp = ` (remplace ${o.prenom} ${o.nom})`;
    }
  }
  P.replace = null;
  P.sel = null;
  P.q = '';
  P.modal = false;
  P.org = null;
  P.role = null;
  save();
  render();
  toast(`${u.prenom} ${u.nom} ${was ? 'mis à jour' : 'est admin'} : ${role} (${mandat})${rp}`);
}
function renameRole(i, v) {
  if (!canOrg()) return;
  v = v.trim();
  const old = S.cfg.roles[i];
  if (!v || v === old) return render();
  if (S.cfg.roles.includes(v)) {
    toast('Ce rôle existe déjà.');
    return render();
  }
  S.cfg.roles[i] = v;
  for (const u of admins()) if (u.adm.role === old) u.adm.role = v;
  save();
  render();
  toast(`Rôle renommé : ${v}`);
}
function saveCfg(f) {
  if (!canCfg()) return;
  const g = k => parseEur(String(new FormData(f).get(k) || '').replace('-', '')),
    a = g('dec'),
    b = g('decTeam');
  if (!(a >= 0) || !(b >= 0) || a > 100000 || b > 100000)
    return toast('Montants invalides (entre 0 et 1 000 €).');
  S.cfg.decouvert = a;
  S.cfg.decTeam = b;
  save();
  render();
  toast(`Découvert : membres ${eur(-a)} · team ${eur(-b)}`);
}
