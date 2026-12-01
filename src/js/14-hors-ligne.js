/* ---------- hors ligne : chaque poste encaisse, garde son journal local et synchronise au retour du réseau ---------- */
const SIMK = 'barbu_simoff';
const NET = {
  sim: (() => {
    try {
      return localStorage.getItem(SIMK) === '1';
    } catch (e) {
      return false;
    }
  })()
};
const offline = () => !navigator.onLine || NET.sim;
const J = { last: -1 };
const JKEY = () => KEY + '_journal_' + (DEV || 'nav');
const jLoad = () => {
  try {
    return JSON.parse(localStorage.getItem(JKEY()) || '[]');
  } catch (e) {
    return [];
  }
};
const jStore = L => {
  try {
    localStorage.setItem(JKEY(), JSON.stringify(L.slice(-50000)));
  } catch (e) {
    toast('Journal local plein : exporte-le puis vide-le.');
  }
};
const plain = h => {
  const d = document.createElement('div');
  d.innerHTML = String(h);
  return d.textContent;
};
const posteName = () =>
  me
    ? me.role === 'poste'
      ? me.prenom
      : me.role === 'client'
        ? `${me.prenom} ${me.nom}`
        : me.login || me.prenom
    : '—';
function jInit() {
  J.last = S ? S.tx.length : 0;
}
function jCapture() {
  if (J.last < 0) return;
  if (!S || J.last > S.tx.length) J.last = S ? S.tx.length : 0;
  if (!S || J.last === S.tx.length) return;
  const L = jLoad(),
    off = offline();
  for (let i = J.last; i < S.tx.length; i++) {
    const t = S.tx[i];
    if (t.dev) continue;
    t.dev = DEV || 'nav';
    if (off) t.pend = 1;
    const u = S._u.get(t.uid);
    L.push({
      id: t.id,
      ts: t.ts,
      poste: posteName(),
      vendeur: who(t.by),
      client: u ? `${u.prenom} ${u.nom}` : '—',
      uid: t.uid,
      type: t.type,
      detail: plain(txLabel(t)),
      m: t.m,
      solde: u ? u.solde : null,
      off: off ? 1 : 0,
      sync: off ? null : Date.now()
    });
  }
  J.last = S.tx.length;
  jStore(L);
}
const pendingTx = () => (S ? S.tx.filter(t => t.pend && t.dev === (DEV || 'nav')) : []);
function jSync(manual) {
  return obFlush(manual);
}
const preSolde = u =>
  u.solde - S.tx.reduce((a, t) => a + (t.pend && t.uid === u.id && t.dev === (DEV || 'nav') ? t.m : 0), 0);
const estS = u => !!u && (offline() || S.tx.some(t => t.pend && t.uid === u.id));
const offOk = u => offline() && preSolde(u) >= -decouvert(u);
const NOOFF = 'Indisponible hors ligne : attends le retour du réseau.';
function netBanner() {
  const n = pendingTx().length;
  if (offline())
    return `<div class="netb off" role="status"><span class="nd"></span><div><b>Hors ligne</b><span>Les encaissements sont enregistrés sur ce poste et seront synchronisés au retour du réseau${n ? ` · <b>${n}</b> en attente` : ''}.</span></div><a class="btn sm ghost" href="#parametres/jr">Journal du poste</a></div>`;
  if (n)
    return `<div class="netb wait" role="status"><span class="nd"></span><div><b>${n} opération${n > 1 ? 's' : ''} à synchroniser</b><span>Enregistrées pendant la coupure sur ce poste.</span></div><button type="button" class="btn sm acc" id="jsync">Synchroniser</button></div>`;
  return '';
}
function journalHTML() {
  const L = jLoad(),
    d0 = new Date();
  d0.setHours(0, 0, 0, 0);
  const today = L.filter(e => e.ts >= d0.getTime()),
    pend = L.filter(e => !e.sync),
    R = L.slice(-15).reverse();
  return `<div class="jhead"><div><span>Poste</span><b>${esc(posteName())}</b></div><div><span>Aujourd’hui</span><b>${today.length}</b></div><div><span>Total enregistré</span><b>${L.length.toLocaleString('fr-FR')}</b></div><div class="${pend.length ? 'w' : ''}"><span>À synchroniser</span><b>${pend.length}</b></div><div class="${offline() ? 'a' : ''}"><span>Réseau</span><b>${offline() ? 'Hors ligne' : 'En ligne'}</b></div></div>
 <p class="legend" style="margin:12px 0">Chaque opération faite sur ce poste (encaissement, recharge, Ecocup, annulation) est aussi copiée ici, dans la mémoire de cet ordi, qu’il y ait du réseau ou non. En cas de coupure, la vente est acceptée et marquée <b>en attente</b>, puis synchronisée dès que le réseau revient. Hors ligne, un client peut commander s’il n’était pas au-delà de son découvert avant la coupure ; sinon la vente reste possible avec « Forcer enc. ».</p>
 <div class="inl" style="flex-wrap:wrap;gap:8px"><button type="button" class="btn sm acc" id="jexp">Exporter le journal</button><button type="button" class="btn sm ghost" id="jsync" ${pend.length && !offline() ? '' : 'disabled'}>Synchroniser maintenant</button>
 <label class="chk" style="margin-left:auto"><input type="checkbox" id="jsim" ${NET.sim ? 'checked' : ''}> Simuler une coupure réseau (test)</label></div>
 <div class="jtbl"><table class="t-jr"><thead><tr><th>Heure</th><th>Client</th><th>Opération</th><th class="n">Montant</th><th class="n">Solde</th><th></th></tr></thead><tbody>
 ${R.map(e => `<tr class="${e.sync ? '' : 'pend'}"><td>${new Date(e.ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</td><td>${esc(e.client)}</td><td>${esc(e.detail)}</td><td class="n ${e.m > 0 ? 'pos' : ''}">${e.m > 0 ? '+' : ''}${eur(e.m)}</td><td class="n ${e.off ? 'est' : ''}" ${e.off ? 'title="Solde estimé (calculé hors ligne)"' : ''}>${e.solde == null ? '—' : eur(e.solde)}${e.off ? '*' : ''}</td><td>${e.sync ? '<span class="jd ok" title="Synchronisé">✓</span>' : '<span class="jd" title="En attente">en attente</span>'}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">Aucune opération sur ce poste pour l’instant.</td></tr>'}
 </tbody></table>${L.length > 15 ? `<p class="legend" style="margin:6px 0 0">15 dernières affichées · l’export contient tout.</p>` : ''}${L.some(e => e.off) ? '<p class="legend" style="margin:6px 0 0"><span class="est">Solde*</span> : estimé, calculé hors ligne sur ce poste.</p>' : ''}</div>${JX.open ? jxModal(L) : ''}`;
}
const JX = { open: false, from: '' };
const jxCount = (L, from) => {
  const t0 = from ? new Date(from + 'T00:00').getTime() : 0;
  return L.filter(e => e.ts >= t0).length;
};
function jxModal(L) {
  const first = L.length ? isoDay(L[0].ts) : isoDay(Date.now()),
    today = isoDay(Date.now()),
    n = jxCount(L, JX.from),
    q = (lab, v) =>
      `<button type="button" class="lk ${JX.from === v ? 'on' : ''}" data-jxq="${v}">${lab}</button>`,
    d7 = isoDay(Date.now() - 6 * 864e5);
  return `<div class="modal" id="jxmodal"><div class="card mbox" role="dialog" aria-modal="true" aria-labelledby="jxt" style="max-width:380px"><div class="hh" style="margin-bottom:12px"><h2 id="jxt">Exporter le journal</h2><button type="button" class="x" id="jxclose" aria-label="Fermer">×</button></div>
 <label class="jxl">Depuis le<input type="date" id="jxfrom" value="${JX.from}" min="${first}" max="${today}"></label>
 <div class="jxq">${q('Aujourd’hui', today)}${q('7 jours', d7)}${q('Tout', first)}</div>
 <p class="legend" id="jxn" style="margin:10px 0 14px">${n} opération${n > 1 ? 's' : ''} · fichier CSV (Excel)</p>
 <div class="row2"><button type="button" class="btn ghost" id="jxclose2">Annuler</button><button type="button" class="btn acc" id="jxgo" ${n ? '' : 'disabled'}>Exporter</button></div></div></div>`;
}
function jExport() {
  const L = jLoad(),
    t0 = JX.from ? new Date(JX.from + 'T00:00').getTime() : 0,
    R = L.filter(e => e.ts >= t0);
  if (!R.length) return toast('Aucune opération depuis cette date.');
  const lab = {
      achat: 'Encaissement',
      recharge: 'Recharge',
      ecocup: 'Retour Ecocup',
      annul: 'Annulation',
      suppr: 'Suppression de compte'
    },
    v = c => (c == null ? '' : (c / 100).toFixed(2).replace('.', ','));
  saveCSV(
    `journal-${slugMail(posteName()) || 'poste'}_${JX.from || 'debut'}_${isoDay(Date.now())}.csv`,
    [
      [
        'Date',
        'Heure',
        'Poste',
        'Vendeur',
        'Client',
        'ID client',
        'Opération',
        'Détail',
        'Montant (€)',
        'Solde après (€)',
        'Solde estimé (hors ligne)',
        'Synchronisé le'
      ]
    ].concat(
      R.map(e => {
        const d = new Date(e.ts);
        return [
          d.toLocaleDateString('fr-FR'),
          d.toLocaleTimeString('fr-FR'),
          e.poste,
          e.vendeur,
          e.client,
          e.uid,
          lab[e.type] || e.type,
          e.detail,
          v(e.m),
          v(e.solde),
          e.off ? 'oui' : 'non',
          e.sync ? fmt(e.sync) : 'en attente'
        ];
      })
    ),
    R.length,
    `Journal exporté (${R.length} ligne${R.length > 1 ? 's' : ''})`
  );
  JX.open = false;
  render();
}
addEventListener('online', () => {
  if (!me) return;
  render();
  setTimeout(() => {
    jSync();
    reloadSoon(4000);
  }, 800);
});
addEventListener('offline', () => {
  if (S && me) render();
});
