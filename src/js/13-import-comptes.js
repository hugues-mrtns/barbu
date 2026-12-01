/* ---------- import d'une table de comptes (CSV / Excel) ---------- */
const IM = { open: false, name: '', rows: null, err: '', inv: true, genMail: true, res: null, busy: false };
const IMF = {
  prenom: ['prenom', 'first name', 'firstname', 'first'],
  nom: ['nom', 'nom de famille', 'last name', 'lastname', 'last', 'surname'],
  email: ['email', 'e-mail', 'mail', 'adresse mail', 'adresse e-mail', 'courriel', 'e mail'],
  solde: ['solde', 'solde actuel', 'balance', 'montant', 'argent'],
  promo: ['promo', 'promotion', 'annee', 'annee d arrivee', 'annee arrivee'],
  tel: ['tel', 'telephone', 'portable', 'numero', 'numero de telephone', 'phone', 'mobile']
};
const hnorm = h =>
  norm(String(h || ''))
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
function csvParse(t) {
  t = t.replace(/^﻿/, '');
  const first = t.split(/\r?\n/)[0] || '',
    cnt = c => first.split(c).length - 1,
    sep = [';', ',', '\t'].sort((a, b) => cnt(b) - cnt(a))[0];
  const R = [];
  let row = [],
    f = '',
    q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          f += '"';
          i++;
        } else q = false;
      } else f += c;
    } else if (c === '"') q = true;
    else if (c === sep) {
      row.push(f);
      f = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(f);
      R.push(row);
      row = [];
      f = '';
    } else f += c;
  }
  if (f !== '' || row.length) {
    row.push(f);
    R.push(row);
  }
  return R.filter(r => r.some(c => String(c).trim() !== ''));
}
const slugMail = v =>
  String(v)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/['’\s]+/g, '-')
    .replace(/[^a-z0-9.-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
function imAnalyse(R) {
  if (!R || R.length < 2) return { err: 'Le fichier est vide ou n’a pas de ligne d’en-tête.' };
  const H = R[0].map(hnorm),
    col = {};
  for (const [k, al] of Object.entries(IMF)) {
    const i = H.findIndex(h => al.includes(h));
    if (i >= 0) col[k] = i;
  }
  if (col.prenom == null || col.nom == null)
    return {
      err: 'Colonnes « Prénom » et « Nom » introuvables. La première ligne doit contenir les titres : Prénom, Nom, E-mail, Solde (et éventuellement Promo, Téléphone).'
    };
  const seen = new Set(S.users.map(u => u.email)),
    inFile = new Set(),
    ok = [],
    dup = [],
    bad = [];
  R.slice(1).forEach((r, j) => {
    const g = k => (col[k] == null ? '' : String(r[col[k]] ?? '').trim()),
      ln = j + 2,
      p = g('prenom'),
      n = g('nom');
    let em = g('email').toLowerCase();
    if (!p || !n) return bad.push([ln, 'prénom ou nom manquant']);
    if (!em && IM.genMail && slugMail(p) && slugMail(n)) em = `${slugMail(p)}.${slugMail(n)}@centrale-med.fr`;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em))
      return bad.push([ln, em ? `e-mail invalide (${em})` : 'e-mail manquant']);
    const sr = g('solde').replace(/\s|€/g, ''),
      so = sr ? parseEur(sr) : 0;
    if (sr && !(Math.abs(so) <= 100000)) return bad.push([ln, `solde illisible (${g('solde')})`]);
    const pr = (g('promo').match(/\d{4}/) || [''])[0],
      tel = g('tel') ? normTel(g('tel')) || '' : '';
    if (seen.has(em) || inFile.has(em)) return dup.push([ln, `${p} ${n}`, em]);
    inFile.add(em);
    ok.push({ prenom: p, nom: n, email: em, solde: so || 0, promo: pr, tel });
  });
  return { ok, dup, bad, col, tot: ok.reduce((a, x) => a + x.solde, 0) };
}
async function imRead(file) {
  IM.name = file.name;
  IM.rows = null;
  IM.err = '';
  IM.res = null;
  IM.busy = true;
  render();
  try {
    let R;
    if (/\.(xlsx|xls|ods)$/i.test(file.name)) {
      if (!window.XLSX)
        await new Promise((ok, ko) => {
          const sc = document.createElement('script');
          sc.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
          sc.onload = ok;
          sc.onerror = () => ko(new Error('xlsx'));
          document.head.appendChild(sc);
        });
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      R = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
    } else {
      const buf = await file.arrayBuffer();
      let t = new TextDecoder('utf-8').decode(buf);
      if (t.includes('\ufffd')) t = new TextDecoder('windows-1252').decode(buf);
      R = csvParse(t);
    }
    IM.raw = R;
    const A = imAnalyse(R);
    if (A.err) IM.err = A.err;
    else IM.rows = A;
  } catch (e) {
    IM.err = /xlsx/.test(String(e && e.message))
      ? 'Impossible de lire ce fichier Excel ici (pas de connexion ?). Enregistre-le en « CSV UTF-8 » depuis Excel et réessaie.'
      : 'Fichier illisible. Utilise un CSV (séparateur ; ou ,) ou un fichier Excel.';
  }
  IM.busy = false;
  render();
  $('#imgo,#impick')?.focus();
}
function imDo() {
  if (!isBureau() || !IM.rows) return;
  const L = IM.rows.ok;
  let n = 0;
  for (const x of L) {
    if (S.users.some(u => u.email === x.email)) continue;
    const u = {
      id: 'U' + pad(++S.seq.u, 5),
      role: 'client',
      prenom: x.prenom,
      nom: x.nom,
      surnom: '',
      promo: x.promo,
      email: x.email,
      tel: x.tel,
      salt: null,
      pwd: null,
      solde: x.solde,
      ts: Date.now(),
      mailOk: false,
      by: me.id,
      imp: 1
    };
    S.users.push(u);
    if (x.solde)
      txAdd({
        id: nid('t'),
        ts: Date.now(),
        uid: u.id,
        type: 'recharge',
        m: x.solde,
        via: 'reprise',
        by: me.id
      });
    if (IM.inv)
      u.inv = { t: newTok(), ts: Date.now(), exp: Date.now() + INV_DAYS * 86400000, n: 1, by: me.id };
    else u.pend = 1;
    n++;
  }
  idx();
  save();
  IM.res = { n, inv: IM.inv, tot: L.reduce((a, x) => a + x.solde, 0) };
  IM.rows = null;
  render();
  $('#imclose2')?.focus();
}
function imModal() {
  const A = IM.rows;
  let body;
  if (IM.res)
    body = `<div class="rok" style="text-align:left"><b style="font-size:18px">${IM.res.n.toLocaleString('fr-FR')} compte${IM.res.n > 1 ? 's' : ''} créé${IM.res.n > 1 ? 's' : ''}</b><p style="margin:6px 0 0">Soldes repris : <b>${eur(IM.res.tot)}</b>. ${IM.res.inv ? `Chaque personne reçoit un mail pour activer son compte (lien valable 24 h). Envoi limité à 300 mails par jour.` : `Aucun mail envoyé pour l’instant : les comptes sont « Non actifs · pas encore invités ». Tu pourras envoyer les invitations depuis la liste.`}</p></div>
  <div class="row2"><button type="button" class="btn ghost" id="imagain">Importer un autre fichier</button><button type="button" class="btn acc" id="imclose2">Terminé</button></div>`;
  else
    body = `<p class="legend" style="margin:0 0 10px">Fichier <b>Excel</b> ou <b>CSV</b>, avec une ligne de titres : <b>Prénom</b>, <b>Nom</b>, <b>E-mail</b>, <b>Solde</b> (et si tu les as : Promo, Téléphone). <button type="button" class="link" id="immodel">Télécharger un modèle</button></p>
  <label class="imdrop"><input type="file" id="imfile" accept=".csv,.txt,.xlsx,.xls,.ods,text/csv"><span>${IM.busy ? 'Lecture du fichier…' : IM.name ? `<b>${esc(IM.name)}</b> · changer de fichier` : 'Choisir un fichier'}</span></label>
  <label class="chk" style="margin-top:10px"><input type="checkbox" id="imgen" ${IM.genMail ? 'checked' : ''}> E-mail manquant : utiliser prenom.nom@centrale-med.fr</label>
  ${IM.err ? `<p class="err" role="alert" style="margin-top:10px">${esc(IM.err)}</p>` : ''}
  ${
    A
      ? `<div class="imsum"><div><b>${A.ok.length.toLocaleString('fr-FR')}</b><span>comptes à créer</span></div><div><b>${eur(A.tot)}</b><span>de soldes repris</span></div><div class="${A.dup.length ? 'w' : ''}"><b>${A.dup.length}</b><span>déjà existants (ignorés)</span></div><div class="${A.bad.length ? 'a' : ''}"><b>${A.bad.length}</b><span>ligne${A.bad.length > 1 ? 's' : ''} en erreur</span></div></div>
  ${
    A.ok.length
      ? `<div class="imprev"><table><thead><tr><th>Prénom</th><th>Nom</th><th>E-mail</th><th class="n">Solde</th></tr></thead><tbody>${A.ok
          .slice(0, 6)
          .map(
            x =>
              `<tr><td>${esc(x.prenom)}</td><td>${esc(x.nom)}</td><td>${esc(x.email)}</td><td class="n">${eur(x.solde)}</td></tr>`
          )
          .join(
            ''
          )}</tbody></table>${A.ok.length > 6 ? `<small>… et ${(A.ok.length - 6).toLocaleString('fr-FR')} autres</small>` : ''}</div>`
      : ''
  }
  ${
    A.bad.length || A.dup.length
      ? `<details class="imerr"><summary>Voir les lignes ignorées</summary><ul>${A.bad
          .slice(0, 30)
          .map(([l, m]) => `<li>Ligne ${l} : ${esc(m)}</li>`)
          .join('')}${A.dup
          .slice(0, 30)
          .map(([l, nm, em]) => `<li>Ligne ${l} : ${esc(nm)} existe déjà (${esc(em)})</li>`)
          .join('')}</ul></details>`
      : ''
  }
  <label class="chk"><input type="checkbox" id="iminv" ${IM.inv ? 'checked' : ''}> Envoyer tout de suite le mail d’activation à chaque personne</label>
  <button type="button" class="btn acc big" id="imgo" ${A.ok.length ? '' : 'disabled'} style="width:100%;margin-top:6px">Importer ${A.ok.length.toLocaleString('fr-FR')} compte${A.ok.length > 1 ? 's' : ''}</button>`
      : ''
  }`;
  return `<div class="modal" id="immodal"><div class="card mbox" role="dialog" aria-modal="true" aria-labelledby="imt" style="max-width:600px"><div class="hh" style="margin-bottom:12px"><h2 id="imt">Importer des comptes</h2><button type="button" class="x" id="imclose" aria-label="Fermer">×</button></div>${body}</div></div>`;
}
