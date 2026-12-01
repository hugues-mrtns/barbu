/* ---------- comptes ---------- */
function normTel(t) {
  const d = String(t || '').replace(/[^\d+]/g, '');
  if (/^\+33\d{9}$/.test(d))
    return (
      '0' +
      d
        .slice(3)
        .replace(/(\d)(?=(\d{2})+$)/g, '$1 ')
        .replace(/^(\d)\s?/, '$1 ')
        .trim()
    );
  if (/^0\d{9}$/.test(d)) return d.replace(/(\d{2})(?=\d)/g, '$1 ');
  return d.length >= 6 ? d : '';
}
function lastActMap() {
  const M = new Map();
  for (let i = S.tx.length - 1; i >= 0; i--) {
    const t = S.tx[i];
    if (!M.has(t.uid)) M.set(t.uid, t.ts);
  }
  return M;
}
const actDays = v => (v >= 1000 ? 0 : Math.max(1, Math.round(Math.exp((Math.log(730) * v) / 970))));
const actLbl = v => {
  const d = actDays(v);
  if (!d) return 'Tout';
  if (d < 21) return d + (d > 1 ? ' jours' : ' jour');
  if (d < 60) return Math.round(d / 7) + ' semaines';
  if (d < 365) {
    const m = Math.round(d / 30.44);
    return m + ' mois';
  }
  const a = Math.round((d / 365) * 2) / 2;
  return String(a).replace('.', ',') + (a >= 2 ? ' ans' : ' an');
};
const NS = { k: 'solde', d: 1, act: 1000 },
  US = { k: '', d: 1 };
function sortHead(cols, st, attr) {
  return cols
    .map(([k, l, cls]) => {
      if (!k) return `<th></th>`;
      const on = st.k === k;
      return `<th class="${cls || ''}" aria-sort="${on ? (st.d > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="sortb${on ? ' on' : ''}" data-${attr}="${k}">${l}<span class="arr"><i class="${on && st.d > 0 ? 'a' : ''}">▲</i><i class="${on && st.d < 0 ? 'a' : ''}">▼</i></span></button></th>`;
    })
    .join('');
}
function cmpBy(get, d) {
  return (a, b) => {
    const x = get(a),
      y = get(b);
    if (typeof x === 'number') return (x - y) * d;
    if (x === '' && y !== '') return 1;
    if (y === '' && x !== '') return -1;
    return x.localeCompare(y, 'fr', { sensitivity: 'base' }) * d;
  };
}
const NCOLS = [
  ['nom', 'Nom'],
  ['prenom', 'Prénom'],
  ['promo', 'Promo'],
  ['email', 'E-mail'],
  ['tel', 'Téléphone'],
  ['solde', 'Solde'],
  ['last', 'Dernière activité']
];
function negAll() {
  const M = lastActMap();
  return S.users.filter(u => u.role === 'client' && u.solde < 0).map(u => ({ u, last: M.get(u.id) || 0 }));
}
function negList() {
  const days = actDays(NS.act),
    lim = days ? startDay() - (days - 1) * DAY : 0,
    L = negAll().filter(r => !days || r.last >= lim),
    k = NS.k,
    d = NS.d;
  const v = r => (k === 'last' ? r.last : k === 'solde' ? r.u.solde : String(r.u[k] || ''));
  return L.sort((a, b) => {
    const x = v(a),
      y = v(b);
    let c =
      typeof x === 'number'
        ? x - y
        : x === ''
          ? 1
          : y === ''
            ? -1
            : x.localeCompare(y, 'fr', { sensitivity: 'base' });
    if (typeof x !== 'number' && (x === '' || y === '')) return c;
    return c * d || a.u.nom.localeCompare(b.u.nom, 'fr');
  });
}
let negOpen = false;
function negModal() {
  return `<div class="modal" id="negmodal"><div class="card mbox wide" role="dialog" aria-modal="true" aria-labelledby="ngt">
 <div class="hh"><h2 id="ngt">Comptes en négatif</h2><button type="button" class="x" id="negclose" aria-label="Fermer">×</button></div>
 <div class="negact"><label for="negact">Actifs depuis moins de</label><input type="range" id="negact" min="0" max="1000" step="1" value="${NS.act}" style="--p:${NS.act / 10}%" aria-valuetext="${actLbl(NS.act)}"><b id="negactl">${actLbl(NS.act)}</b></div>
 <div id="neginner">${negInner()}</div></div></div>`;
}
function negInner() {
  const L = negList(),
    tot = L.reduce((s, r) => s + r.u.solde, 0),
    all = negAll(),
    hid = all.length - L.length;
  return `<p class="legend" style="margin:0 0 10px">${L.length} membre${L.length > 1 ? 's' : ''} · ${eur(tot)} au total${hid ? ` · ${hid} compte${hid > 1 ? 's' : ''} inactif${hid > 1 ? 's' : ''} masqué${hid > 1 ? 's' : ''} (${eur(all.reduce((s, r) => s + r.u.solde, 0) - tot)})` : ''}</p>
 <div class="negscroll"><table class="stack t-neg sortable"><thead><tr>${sortHead(
   NCOLS.map(([k, l]) => [k, l, k === 'solde' ? 'n' : '']),
   NS,
   'nsort'
 )}</tr></thead><tbody>
 ${L.map(({ u, last }) => `<tr><td><b>${esc(u.nom)}</b></td><td>${esc(u.prenom)}</td><td>${esc(u.promo || '—')}</td><td><a href="mailto:${esc(u.email)}">${esc(u.email)}</a></td><td>${u.tel ? `<a href="tel:${esc(u.tel.replace(/\s/g, ''))}">${esc(u.tel)}</a>` : '—'}</td><td class="n neg">${eur(u.solde)}</td><td>${last ? fmt(last) : '—'}</td></tr>`).join('') || `<tr><td colspan="7" class="empty">${all.length ? 'Aucun compte en négatif actif sur cette période.' : 'Aucun compte en négatif.'}</td></tr>`}
 </tbody></table></div>
 ${L.length ? `<div class="row4"><button type="button" class="btn ghost" id="negmails">Copier les e-mails</button><button type="button" class="btn ghost" id="negtels">Copier les numéros</button><button type="button" class="btn ghost" id="negcopy">Copier le tableau</button><button type="button" class="btn acc" id="negcsv">Exporter en CSV</button></div>` : ''}`;
}
function negCSV() {
  const num = c => (c / 100).toFixed(2).replace('.', ','),
    q = v => {
      v = String(v ?? '');
      return /^[=+\-@]/.test(v) && !/^-?\d/.test(v)
        ? `"'${v.replace(/"/g, '""')}"`
        : `"${v.replace(/"/g, '""')}"`;
    };
  const rows = [['Nom', 'Prénom', 'Promo', 'E-mail', 'Téléphone', 'Solde (€)', 'Dernière activité']].concat(
    negList().map(({ u, last }) => [
      u.nom,
      u.prenom,
      u.promo || '',
      u.email,
      u.tel || '',
      num(u.solde),
      last ? fmt(last) : ''
    ])
  );
  return rows.map(r => r.map(q).join(';')).join('\r\n');
}
async function negDownload() {
  const name = `negatifs-barbu_${isoDay(Date.now())}.csv`,
    data = '\ufeff' + negCSV(),
    n = negList().length;
  if (DL) {
    try {
      await DL.save({ filename: name, data });
      return toast(`${n} comptes exportés`);
    } catch (e) {
      if (e && e.code === 'declined') return toast('Téléchargement annulé');
      if (e && e.code === 'rate_limited') return toast('Patiente un instant puis réessaie');
    }
  }
  try {
    const b = new Blob([data], { type: 'text/csv;charset=utf-8' }),
      a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
    toast(`${n} comptes exportés`);
  } catch (e) {
    toast('Téléchargement impossible ici');
  }
}
function copyTxt(t, ok) {
  navigator.clipboard?.writeText(t).then(
    () => toast(ok),
    () => toast('Copie refusée par le navigateur')
  );
}
function usersFiltered() {
  const q = norm(U.q.trim()),
    o = UFO.find(x => x[0] === U.f) || UFO[0];
  return S.users.filter(u => u.role === 'client' && (!q || (u._k || '').includes(q)) && o[2](u));
}
const UCOLS = [
  ['nom', 'Membre'],
  ['promo', 'Promo'],
  ['email', 'E-mail'],
  ['solde', 'Solde', 'n'],
  ['ts', 'Inscrit le'],
  ['st', 'Statut'],
  ['']
];
function usersTable() {
  const L = usersFiltered();
  if (US.k) {
    const k = US.k,
      g =
        k === 'st'
          ? u => (u.inv ? (u.inv.exp < Date.now() ? 2 : 1) : u.pend ? 3 : 0)
          : k === 'solde' || k === 'ts'
            ? u => u[k]
            : k === 'nom'
              ? u => norm(u.nom + ' ' + u.prenom)
              : u => String(u[k] || '');
    const c = cmpBy(g, US.d),
      cn = cmpBy(u => norm(u.nom + ' ' + u.prenom), 1);
    L.sort((a, b) => c(a, b) || cn(a, b));
  }
  const pg = L.slice(U.page * 50, U.page * 50 + 50);
  for (const id of SEL) {
    const u = byId(id);
    if (!u || u.role !== 'client') SEL.delete(id);
  }
  const all = L.length && L.every(u => SEL.has(u.id));
  return `${selBar()}<p class="legend">${L.length.toLocaleString('fr-FR')} membre${L.length > 1 ? 's' : ''}</p><table class="stack t-users sortable"><thead><tr>${sortHead(UCOLS, US, 'usort').replace('<button type="button" class="sortb', `<input type="checkbox" class="selbox" id="selall" ${all ? 'checked' : ''} aria-label="Tout sélectionner (${L.length} membres affichés par le filtre)" title="Tout sélectionner (${L.length})"><button type="button" class="sortb`)}</tr></thead><tbody>
 ${pg.map(u => `<tr><td><input type="checkbox" class="selbox" data-sel="${u.id}" ${SEL.has(u.id) ? 'checked' : ''} aria-label="Sélectionner ${esc(u.prenom)} ${esc(u.nom)}"><b>${esc(u.prenom)} ${esc(u.nom)}</b>${sn(u)}</td><td>${esc(u.promo || '—')}</td><td>${esc(u.email)}</td><td class="n ${u.solde < 0 ? 'neg' : ''}">${eur(u.solde)}</td><td>${fmtD(u.ts)}</td><td class="ust">${u.pend && !u.inv ? '<span class="tag w">Non actif</span><small>Pas encore invité</small>' : u.inv ? `<span class="tag ${u.inv.exp < Date.now() ? 'a' : 'w'}">Non actif</span><small>${u.inv.exp < Date.now() ? 'Invitation expirée' : `Invité le ${fmtD(u.inv.ts)}`}</small>` : '<span class="tag r">Actif</span>'}</td><td>${invState(u) || u.pend ? `<button class="btn sm ghost" data-reinv="${u.id}">${u.pend && !u.inv ? 'Envoyer l’invitation' : 'Renvoyer l’invitation'}</button> ` : ''}${isBureau() ? ` <button class="btn sm plain pdx" data-udel="${u.id}" aria-label="Supprimer le compte de ${esc(u.prenom)} ${esc(u.nom)}" title="Supprimer le compte">✕</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">Aucun membre.</td></tr>'}
 </tbody></table>${pager(L.length, U.page, 'u')}`;
}
function selInfo() {
  const L = [...SEL].map(byId).filter(u => u && u.role === 'client');
  return {
    L,
    inv: L.filter(u => (u.pend || u.inv) && !fakeMail(u.email)),
    del: L.filter(u => u.id !== me.id && !u.adm)
  };
}
function selBar() {
  if (!SEL.size) return '';
  const I = selInfo();
  return `<div class="selbar"><b>${I.L.length} sélectionné${I.L.length > 1 ? 's' : ''}</b>${asAdmin ? `<button type="button" class="btn sm acc" id="selinv" ${I.inv.length ? '' : 'disabled'}>Envoyer l’invitation (${Math.min(I.inv.length, INV_MAX)})</button>` : ''}${isBureau() ? `<button type="button" class="btn sm danger" id="seldel" ${I.del.length ? '' : 'disabled'}>Supprimer (${I.del.length})</button>` : ''}<button type="button" class="btn sm ghost" id="selnone">Désélectionner</button></div>`;
}
function selInv() {
  const I = selInfo(),
    L = I.inv.slice(0, INV_MAX),
    now = Date.now();
  for (const u of L) {
    delete u.pend;
    u.inv = { t: newTok(), ts: now, exp: now + DAY, n: (u.inv?.n || 0) + 1, by: me.id };
  }
  const actifs = I.L.filter(u => !u.pend && !u.inv).length - L.length,
    fk = I.L.filter(u => (u.pend || u.inv) && fakeMail(u.email)).length;
  SEL.clear();
  save();
  render();
  toast(
    `${L.length} invitation${L.length > 1 ? 's' : ''} en cours d’envoi${I.inv.length > INV_MAX ? ` · ${I.inv.length - INV_MAX} restante${I.inv.length - INV_MAX > 1 ? 's' : ''} (limite ${INV_MAX} par envoi, 300 mails par jour)` : ''}${fk ? ` · ${fk} adresse${fk > 1 ? 's' : ''} de test ignorée${fk > 1 ? 's' : ''}` : ''}`
  );
}
function bdModal() {
  const I = selInfo(),
    D = I.del,
    pos = D.reduce((a, u) => a + (u.solde > 0 ? u.solde : 0), 0),
    neg = D.reduce((a, u) => a + (u.solde < 0 ? u.solde : 0), 0),
    nz = D.filter(u => u.solde !== 0).length,
    skip = I.L.length - D.length;
  return `<div class="modal" id="bdmodal"><div class="card mbox" role="alertdialog" aria-modal="true" aria-labelledby="bdt"><div class="hh" style="margin-bottom:12px"><h2 id="bdt">Supprimer ${D.length} compte${D.length > 1 ? 's' : ''} ?</h2><button type="button" class="x" id="bdclose" aria-label="Fermer">×</button></div>
 <dl class="infos" style="margin:0 0 12px"><dt>Comptes</dt><dd><b>${D.length}</b>${skip ? ` · ${skip} ignoré${skip > 1 ? 's' : ''} (toi ou organigramme)` : ''}</dd><dt>Soldes positifs</dt><dd><b>${eur(pos)}</b></dd><dt>Soldes négatifs</dt><dd class="${neg ? 'neg' : ''}"><b>${eur(neg)}</b></dd></dl>
 <p class="legend" style="margin:0 0 10px">Ces personnes ne pourront plus se connecter ni consommer. Leurs consommations passées restent dans l’historique et les stats. <b>Action définitive.</b></p>
 ${nz ? `<label class="chk delchk"><input type="checkbox" id="bdok"> <span>${nz} compte${nz > 1 ? 's ont' : ' a'} un solde non nul : il a été remboursé, réglé, ou sera perdu.</span></label>` : ''}
 <div class="row2" style="margin-top:12px"><button type="button" class="btn ghost" id="bdclose2">Annuler</button><button type="button" class="btn danger" id="bdgo" ${nz || !D.length ? 'disabled' : ''}>Supprimer ${D.length} compte${D.length > 1 ? 's' : ''}</button></div></div></div>`;
}
function bdDo() {
  if (!isBureau()) return;
  const D = selInfo().del;
  if (!D.length) return;
  if (D.some(u => u.solde !== 0) && !$('#bdok')?.checked) return;
  const ids = new Set(D.map(u => u.id));
  for (const u of D) {
    txAdd({ id: nid('t'), ts: Date.now(), uid: u.id, type: 'suppr', m: 0, s0: u.solde, by: me.id });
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
  }
  S.reqs = (S.reqs || []).filter(r => !(ids.has(r.uid) && r.st === 'attente'));
  if (ids.has(C.sel)) C.sel = null;
  BD.open = false;
  SEL.clear();
  idx();
  save();
  render();
  toast(`${D.length} compte${D.length > 1 ? 's' : ''} supprimé${D.length > 1 ? 's' : ''}`);
}
function comptesHTML() {
  const cl = S.users.filter(u => u.role === 'client'),
    pos = cl.reduce((s, u) => s + (u.solde > 0 ? u.solde : 0), 0),
    neg = cl.reduce((s, u) => s + (u.solde < 0 ? u.solde : 0), 0),
    nn = cl.filter(u => u.solde < 0).length,
    ad = S.users.filter(u => u.role === 'admin');
  return `<div class="ph"><div><h1>Comptes</h1><p>${cl.length.toLocaleString('fr-FR')} membres · <b>${eur(pos)}</b> sur les comptes · <b class="neg">${eur(-neg)}</b> de négatifs à récupérer${nn ? ` (${nn} compte${nn > 1 ? 's' : ''})` : ''}</p></div><button class="btn neg-btn" id="negopen">Récupérer négatifs</button></div>${reqsAdmin()}
 ${comptesBody()}${negOpen ? negModal() : ''}
`;
}
const UFO = [
  ['', 'Tous', u => true],
  ['pos', 'Solde positif', u => u.solde > 0],
  ['zero', 'Solde nul', u => u.solde === 0],
  ['neg', 'Solde négatif', u => u.solde < 0],
  ['team', 'Team (organigramme)', u => !!u.adm],
  ['act', 'Actifs', u => !u.inv && !u.pend],
  ['inv', 'Non actifs', u => !!(u.inv || u.pend)]
];
const FIC =
  '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg>';
function ufBtn() {
  const cur = UFO.find(o => o[0] === U.f) || UFO[0],
    cl = U.fo ? S.users.filter(u => u.role === 'client') : [];
  return `<span class="fwrap"><button type="button" class="btn ghost fbtn ${U.f ? 'on' : ''}" id="ufilt" aria-haspopup="menu" aria-expanded="${!!U.fo}">${FIC}${U.f ? cur[1] : 'Filtre'}<span class="car" aria-hidden="true">▾</span></button>${U.fo ? `<div class="fmenu" role="menu">${UFO.map(([k, l, f]) => `<button type="button" role="menuitemradio" aria-checked="${U.f === k}" class="${U.f === k ? 'on' : ''}" data-uf="${k}"><span>${l}</span><small>${cl.filter(f).length.toLocaleString('fr-FR')}</small></button>`).join('')}</div>` : ''}</span>`;
}
const UXC = [
  ['nom', 'Nom', u => u.nom],
  ['prenom', 'Prénom', u => u.prenom],
  ['surnom', 'Surnom', u => u.surnom || ''],
  ['promo', 'Promo', u => u.promo || ''],
  ['email', 'E-mail', u => u.email || ''],
  ['tel', 'Téléphone', u => u.tel || ''],
  ['solde', 'Solde (€)', u => (u.solde / 100).toFixed(2).replace('.', ',')],
  ['role', 'Rôle (team)', u => u.adm?.role || ''],
  ['ts', 'Inscrit le', u => (u.ts ? new Date(u.ts).toLocaleDateString('fr-FR') : '')],
  ['st', 'Statut', u => (u.inv || u.pend ? 'Non actif' : 'Actif')],
  [
    'last',
    'Dernière activité',
    (u, M) => (M.get(u.id) ? new Date(M.get(u.id)).toLocaleDateString('fr-FR') : '')
  ]
];
const UX = {
  open: false,
  f: null,
  q: true,
  cols: new Set(['nom', 'prenom', 'promo', 'email', 'tel', 'solde'])
};
function uxRows() {
  const f = UX.f ?? U.f,
    o = UFO.find(x => x[0] === f) || UFO[0],
    q = UX.q ? norm(U.q.trim()) : '';
  return S.users
    .filter(u => u.role === 'client' && o[2](u) && (!q || u._k.includes(q)))
    .sort((a, b) => norm(a.nom + ' ' + a.prenom).localeCompare(norm(b.nom + ' ' + b.prenom)));
}
function uxCount() {
  const n = uxRows().length,
    el = $('#uxn');
  if (el)
    el.textContent = `${n.toLocaleString('fr-FR')} compte${n > 1 ? 's' : ''} · ${UX.cols.size} colonne${UX.cols.size > 1 ? 's' : ''}`;
  const b = $('#uxgo');
  if (b) b.disabled = !n || !UX.cols.size;
}
function uxBtn() {
  const f = UX.f ?? U.f;
  return `<span class="fwrap uxwrap"><button type="button" class="linkbtn" id="uxopen" aria-haspopup="dialog" aria-expanded="${UX.open}"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>Exporter</button>${
    UX.open
      ? `<form class="fmenu uxpop" id="uxf" role="dialog" aria-label="Exporter la liste des comptes">
 <div class="uxh">Comptes</div>${UFO.map(([k, l]) => `<label class="uxr"><input type="radio" name="uxf" value="${k}" ${f === k ? 'checked' : ''}> ${l}</label>`).join('')}
 ${U.q.trim() ? `<label class="uxr"><input type="checkbox" name="uxq" ${UX.q ? 'checked' : ''}> Seulement « ${esc(U.q.trim())} »</label>` : ''}
 <div class="uxh">Colonnes</div><div class="uxcols">${UXC.map(([k, l]) => `<label class="uxr"><input type="checkbox" name="uxc" value="${k}" ${UX.cols.has(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div>
 <div class="uxfoot"><span id="uxn" class="legend"></span><button class="btn sm acc" id="uxgo">Télécharger CSV</button></div></form>`
      : ''
  }</span>`;
}
async function saveCSV(name, rows, n, label) {
  const csv = rows
      .map(r =>
        r
          .map(c => {
            const v = String(c ?? '');
            return /^[=+\-@]/.test(v) && !/^-?\d/.test(v)
              ? `"'${v.replace(/"/g, '""')}"`
              : `"${v.replace(/"/g, '""')}"`;
          })
          .join(';')
      )
      .join('\r\n'),
    data = '﻿' + csv,
    msg = label || `${n.toLocaleString('fr-FR')} compte${n > 1 ? 's' : ''} exporté${n > 1 ? 's' : ''}`;
  if (DL) {
    try {
      await DL.save({ filename: name, data });
      return toast(msg);
    } catch (e) {
      if (e && e.code === 'declined') return toast('Téléchargement annulé');
      if (e && e.code === 'rate_limited') return toast('Patiente un instant puis réessaie');
    }
  }
  try {
    const b = new Blob([data], { type: 'text/csv;charset=utf-8' }),
      a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
    toast(msg);
  } catch (e) {
    toast('Téléchargement impossible ici');
  }
}
function uxExport() {
  const L = uxRows(),
    C = UXC.filter(c => UX.cols.has(c[0]));
  if (!L.length || !C.length) return;
  const M = UX.cols.has('last') ? lastActMap() : null,
    f = UX.f ?? U.f;
  saveCSV(
    `comptes-barbu_${f || 'tous'}_${isoDay(Date.now())}.csv`,
    [C.map(c => c[1])].concat(L.map(u => C.map(c => c[2](u, M)))),
    L.length
  );
  UX.open = false;
  render();
}
function comptesBody() {
  return `<div class="bar tbar"><label><span class="vh">Rechercher</span><input id="uq" value="${esc(U.q)}" placeholder="Nom, surnom ou e-mail" autocomplete="off"></label>${ufBtn()}${uxBtn()}${isBureau() ? '<button type="button" class="btn sm ghost nubtn" id="imopen">Importer</button><button type="button" class="btn sm acc" id="nuopen">+ Nouveau compte</button>' : '<button type="button" class="btn sm acc nubtn" id="nuopen">+ Nouveau compte</button>'}</div>
 <div class="card" id="utbl">${usersTable()}</div>${NU.open ? nuModal() : ''}${IM.open ? imModal() : ''}${BD.open ? bdModal() : ''}${DEL.uid ? delModal() : ''}`;
}
async function createAdmin(f) {
  const g = k => String(new FormData(f).get(k) || '').trim(),
    lg = g('login').toLowerCase();
  if (!/^[a-z0-9._-]{3,24}$/.test(lg))
    return toast('Identifiant : 3 à 24 caractères, lettres, chiffres, . _ -');
  if (S.users.some(u => u.login === lg)) return toast('Cet identifiant existe déjà.');
  if (g('pwd').length < 10) return toast('Mot de passe admin : 10 caractères minimum.');
  if (!g('prenom') || !g('nom')) return toast('Prénom et nom obligatoires.');
  const salt = rs();
  S.users.push({
    id: 'ADM-' + pad(++S.seq.a, 4),
    role: 'admin',
    login: lg,
    prenom: g('prenom'),
    nom: g('nom'),
    email: '',
    salt,
    pwd: await hash(g('pwd'), salt),
    solde: 0,
    ts: Date.now(),
    by: me.id
  });
  idx();
  save();
  render();
  toast(`Identifiant ${lg} créé`);
}
