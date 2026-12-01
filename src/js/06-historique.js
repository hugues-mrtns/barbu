/* ---------- historique ---------- */
function histRange() {
  if (H.per === 'custom') {
    const a = dayTs(H.d1),
      b = dayTs(H.d2);
    return [isNaN(a) ? 0 : a, isNaN(b) ? Infinity : b + DAY];
  }
  return [H.per === 'all' ? 0 : startDay() - (+H.per - 1) * DAY, Infinity];
}
function histFiltered() {
  const [t0, t1] = histRange(),
    q = norm(H.q.trim()),
    L = [];
  for (let i = S.tx.length - 1; i >= 0; i--) {
    const t = S.tx[i];
    if (t.ts < t0) break;
    if (t.ts >= t1) continue;
    if (H.type && t.type !== H.type) continue;
    if (q && !(byId(t.uid)?._k || '').includes(q)) continue;
    L.push(t);
  }
  return L;
}
function buildCSV(src) {
  const L = (src || histFiltered()).slice().reverse(),
    num = c => (c / 100).toFixed(2).replace('.', ','),
    strip = x =>
      String(x)
        .replace(/<[^>]*>/g, '')
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
  const rows = [
    [
      'Date',
      'Heure',
      'Membre',
      'E-mail',
      'Promo',
      'Type',
      'Détail',
      'Montant (€)',
      'Encaissé par',
      'Forcé',
      'Annulée'
    ]
  ].concat(
    L.map(t => {
      const u = byId(t.uid),
        d = new Date(t.ts);
      return [
        d.toLocaleDateString('fr-FR'),
        d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        `${u?.prenom || ''} ${u?.nom || ''}`.trim(),
        u?.email || '',
        u?.promo || '',
        { achat: 'Vente', recharge: 'Recharge', ecocup: 'Retour Ecocup', annul: 'Annulation' }[t.type] ||
          t.type,
        strip(txLabel(t)),
        num(t.m),
        who(t.by),
        t.force ? 'oui' : '',
        t.x ? 'oui' : ''
      ];
    })
  );
  return {
    n: L.length,
    csv: rows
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
      .join('\r\n')
  };
}
let DL = null;
setTimeout(async () => {
  try {
    DL = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
  } catch (e) {
    DL = null;
  }
}, 0);
const X = {
  open: false,
  per: '30',
  d1: '',
  d2: '',
  types: { achat: true, recharge: true, ecocup: true, annul: true },
  q: '',
  ann: true
};
const XT = [
  ['achat', 'Ventes'],
  ['recharge', 'Recharges'],
  ['ecocup', 'Retours Ecocup'],
  ['annul', 'Annulations']
];
function xRange(x) {
  if (x.per === 'custom') {
    const a = dayTs(x.d1),
      b = dayTs(x.d2);
    return [isNaN(a) ? 0 : a, isNaN(b) ? Infinity : b + DAY];
  }
  return [x.per === 'all' ? 0 : startDay() - (+x.per - 1) * DAY, Infinity];
}
function xRows(x) {
  const [t0, t1] = xRange(x),
    q = norm(x.q.trim()),
    L = [];
  for (let i = S.tx.length - 1; i >= 0; i--) {
    const t = S.tx[i];
    if (t.ts < t0) break;
    if (t.ts >= t1) continue;
    if (!x.types[t.type]) continue;
    if (!x.ann && t.x) continue;
    if (q && !(byId(t.uid)?._k || '').includes(q)) continue;
    L.push(t);
  }
  return L;
}
function xRead(f) {
  const fd = new FormData(f);
  return {
    open: true,
    per: String(fd.get('per')),
    d1: String(fd.get('d1') || ''),
    d2: String(fd.get('d2') || ''),
    q: String(fd.get('q') || ''),
    ann: !!fd.get('ann'),
    types: Object.fromEntries(XT.map(([k]) => [k, !!fd.get('t_' + k)]))
  };
}
function xCount(f) {
  const x = xRead(f),
    n = xRows(x).length,
    el = $('#xcount');
  if (el) el.textContent = `${n.toLocaleString('fr-FR')} opération${n > 1 ? 's' : ''} à exporter`;
  const dd = $('#xdates');
  if (dd) dd.hidden = x.per !== 'custom';
}
function exportModal() {
  const x = X;
  return `<div class="modal" id="xmodal"><form class="card mbox" id="xf" role="dialog" aria-modal="true" aria-labelledby="xt" style="display:grid;gap:14px">
 <div class="hh"><h2 id="xt">Exporter l’historique en CSV</h2><button type="button" class="x" id="xclose" aria-label="Fermer">×</button></div>
 <label>Période<select name="per">${[
   ['1', "Aujourd'hui"],
   ['7', '7 derniers jours'],
   ['30', '30 derniers jours'],
   ['all', 'Tout'],
   ['custom', 'Dates précises']
 ]
   .map(([k, l]) => `<option value="${k}" ${x.per === k ? 'selected' : ''}>${l}</option>`)
   .join('')}</select></label>
 <div class="row2" id="xdates" ${x.per === 'custom' ? '' : 'hidden'}><label>Du<input type="date" name="d1" value="${esc(x.d1)}"></label><label>Au<input type="date" name="d2" value="${esc(x.d2)}"></label></div>
 <fieldset style="border:0;padding:0;margin:0"><legend style="font-size:13px;color:var(--mut);font-weight:500;margin-bottom:6px">Opérations</legend><div class="row2">${XT.map(([k, l]) => `<label class="chk"><input type="checkbox" name="t_${k}" ${x.types[k] ? 'checked' : ''}> ${l}</label>`).join('')}</div></fieldset>
 <label>Membre (facultatif)<input name="q" value="${esc(x.q)}" placeholder="Nom, surnom ou e-mail" autocomplete="off"></label>
 <label class="chk"><input type="checkbox" name="ann" ${x.ann ? 'checked' : ''}> Inclure les opérations annulées</label>
 <p class="legend" id="xcount" style="margin:0"></p>
 <div class="row2"><button type="button" class="btn ghost" id="xcancel">Annuler</button><button class="btn acc">Télécharger</button></div></form></div>`;
}
async function downloadCSV(x) {
  const L = xRows(x);
  if (!L.length) return toast('Aucune opération avec ces critères.');
  const { n, csv } = buildCSV(L);
  const [t0, t1] = xRange(x);
  const from = isoDay(t0 || L[L.length - 1].ts),
    to = isoDay(t1 === Infinity ? Date.now() : t1 - DAY),
    name = `historique-barbu_${from}_${to}.csv`,
    data = '﻿' + csv;
  if (DL) {
    try {
      await DL.save({ filename: name, data });
      return toast(`${n} lignes téléchargées`);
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
    toast(`${n} lignes téléchargées`);
  } catch (e) {
    toast('Téléchargement impossible ici');
  }
}
function histTable() {
  const L = histFiltered(),
    pg = L.slice(H.page * 50, H.page * 50 + 50);
  let v = 0,
    rc = 0;
  for (const t of L) {
    if (t.x) continue;
    if (t.type === 'achat') v -= t.m;
    if (t.type === 'recharge') rc += t.m;
  }
  return `<p class="legend">${L.length.toLocaleString('fr-FR')} opérations · ventes ${eur(v)} · recharges ${eur(rc)} (hors opérations annulées)</p>
 <table class="stack t-hist"><thead><tr><th>Date</th><th>Membre</th><th>Opération</th><th class="n">Montant</th><th>Par</th></tr></thead><tbody>
 ${
   pg
     .map(t => {
       const u = byId(t.uid);
       return `<tr class="${t.x ? 'off' : ''} ${t.pend ? 'pend' : ''}" ${t.pend ? 'title="Pas encore synchronisé"' : ''}><td>${fmt(t.ts)}</td><td>${esc(u?.prenom)} ${esc(u?.nom)}</td><td>${t.type === 'recharge' ? '<span class="tag r">recharge</span> ' : t.type === 'ecocup' ? '<span class="tag r">ecocup</span> ' : t.type === 'annul' ? '<span class="tag a">annulation</span> ' : ''}${txLabel(t)}${t.force ? ' <span class="tag a">forcé</span>' : ''}${t.x ? ' <span class="tag a">annulée</span>' : ''}</td><td class="n ${t.m > 0 ? 'pos' : ''}">${t.m > 0 ? '+' : ''}${eur(t.m)}</td><td>${esc(who(t.by))}</td></tr>`;
     })
     .join('') || '<tr><td colspan="5" class="empty">Aucune opération.</td></tr>'
 }
 </tbody></table>${pager(L.length, H.page, 'h')}`;
}
function histHTML() {
  return `<div class="ph"><div><h1>Historique</h1><p>Toutes les ventes, recharges et annulations.</p></div><div class="inl" style="gap:8px"><button class="btn ghost" id="csv">Copier</button><button class="btn acc" id="csvdl">Exporter en CSV</button></div></div>
 <div class="bar tbar"><label><span class="vh">Membre</span><input id="hq" value="${esc(H.q)}" placeholder="Nom, surnom ou e-mail" autocomplete="off"></label>
 <label><span class="vh">Type</span><select id="ht"><option value="">Tous les types</option><option value="achat" ${H.type === 'achat' ? 'selected' : ''}>Ventes</option><option value="recharge" ${H.type === 'recharge' ? 'selected' : ''}>Recharges</option><option value="ecocup" ${H.type === 'ecocup' ? 'selected' : ''}>Retours Ecocup</option><option value="annul" ${H.type === 'annul' ? 'selected' : ''}>Annulations</option></select></label>
 <label><span class="vh">Période</span><select id="hp">${[
   ['1', "Aujourd'hui"],
   ['7', '7 jours'],
   ['30', '30 jours'],
   ['all', 'Tout'],
   ['custom', 'Dates précises']
 ]
   .map(([k, l]) => `<option value="${k}" ${H.per === k ? 'selected' : ''}>${l}</option>`)
   .join(
     ''
   )}</select></label>${H.per === 'custom' ? `<label class="inl-l">Du<input type="date" id="hd1" value="${esc(H.d1)}"></label><label class="inl-l">Au<input type="date" id="hd2" value="${esc(H.d2)}"></label>` : ''}</div>
 <div class="card" id="htbl">${histTable()}</div>${X.open ? exportModal() : ''}`;
}
function pager(n, page, k) {
  const pages = Math.ceil(n / 50);
  if (pages <= 1) return '';
  return `<div class="pager"><button class="btn ghost sm" data-page="${k}:${page - 1}" ${page <= 0 ? 'disabled' : ''}>Précédent</button><span>Page ${page + 1} / ${pages}</span><button class="btn ghost sm" data-page="${k}:${page + 1}" ${page >= pages - 1 ? 'disabled' : ''}>Suivant</button></div>`;
}
