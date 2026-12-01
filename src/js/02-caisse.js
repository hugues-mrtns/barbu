/* ---------- caisse ---------- */
const cartTotal = () => [...C.cart].reduce((s, [pid, q]) => s + S._p.get(pid).prix * q, 0);
function txLabel(t) {
  if (t.type === 'recharge')
    return t.via === 'helloasso'
      ? 'Recharge HelloAsso'
      : t.via === 'virement'
        ? 'Recharge par virement'
        : 'Recharge';
  if (t.type === 'ecocup') return 'Retour Ecocup';
  if (t.type === 'annul') return 'Annulation d’une opération';
  if (t.type === 'suppr') return 'Compte supprimé';
  return t.it.map(([pid, q]) => `${q > 1 ? q + '× ' : ''}${esc(S._p.get(pid)?.nom || pid)}`).join(', ');
}
function histList(uid, lim = 20, withAnnul = true) {
  const L = [];
  for (let i = S.tx.length - 1; i >= 0 && L.length < lim; i--) if (S.tx[i].uid === uid) L.push(S.tx[i]);
  if (!L.length) return '<p class="empty">Aucune opération.</p>';
  return `<ul class="hl">${L.map(t => `<li class="${t.pend ? 'pend' : ''}"><span class="${t.x ? 'x2' : ''}">${txLabel(t)}</span><span class="m ${t.m > 0 ? 'pos' : ''} ${t.x ? 'x2' : ''}">${t.m > 0 ? '+' : ''}${eur(t.m)}</span><span class="d">${fmt(t.ts)}${t.force ? ' · forcé' : ''}${t.x ? ' · annulée' : ''}${t.pend ? ' · non synchronisé' : ''}</span>${withAnnul && !t.x && t.type !== 'annul' && t.type !== 'suppr' ? `<button class="mini ${armed === t.id ? 'arm' : ''}" data-annul="${t.id}">${armed === t.id ? 'Confirmer l’annulation' : 'Annuler'}</button>` : '<span></span>'}</li>`).join('')}</ul>`;
}
function clientCard(u) {
  return `<div class="cc"><div class="cc-h"><div><b class="nm">${esc(u.prenom)} ${esc(u.nom)}</b>${u.adm ? ` <span class="tag team">${esc(u.adm.role)}</span>` : ''}${u.surnom ? `<small>« ${esc(u.surnom)} »</small>` : ''}</div><button class="x" id="unsel" aria-label="Changer de client">×</button></div>
 <div class="solde ${u.solde < 0 ? 'neg' : ''} ${estS(u) ? 'est' : ''}" ${estS(u) ? 'title="Solde calculé sur ce poste : d’autres opérations ont pu être faites ailleurs pendant la coupure"' : ''}>${eur(u.solde)}<small>${estS(u) ? (offline() ? 'Solde estimé · hors ligne' : 'Solde estimé · pas encore synchronisé') : 'Solde actuel'}</small></div>
 ${(() => {
   const h = ecoHeld(u.id);
   return `<button class="btn eco ${h > 0 ? '' : 'none'}" id="ecoret">Retour Ecocup (+${eur(ECO_PRIX)})<small>${h > 0 ? `${h} à rendre · facturée${h > 1 ? 's' : ''} ce soir` : 'aucune à rendre ce soir'}</small></button>`;
 })()}
 <div class="recharge"><b>Recharger le compte</b>
 <div class="rch"><input id="ramt" inputmode="decimal" placeholder="€" aria-label="Montant de la recharge en euros"><button class="btn dark" id="rgo">Recharger</button></div></div></div>`;
}
const VUEK = 'barbu_vue';
function tiles() {
  const v = localStorage.getItem(VUEK);
  return v ? v === 'tuiles' : matchMedia('(pointer:coarse)').matches;
}
function prodBtns() {
  const q0 = norm(C.pq.trim());
  return (
    S.prods
      .filter(
        p => p.on && !p.del && (!C.cat || p.cat === C.cat) && (!q0 || (' ' + norm(p.nom)).includes(' ' + q0))
      )
      .map(p => {
        const q = C.cart.get(p.id) || 0,
          low = isLow(p);
        return `<button class="pb ${low ? 'low' : ''}" data-pid="${p.id}" data-cat="${esc(p.cat)}" ${!unl(p) && p.stock < p.dose ? 'disabled' : ''}><span class="pn">${q ? `<span class="q">${q}</span>` : ''}<b>${esc(p.nom)}</b>${fmtTxt(p) ? `<span class="cl">${esc(fmtTxt(p))}</span>` : ''}<i class="pc">${esc(p.cat)}</i></span><span class="pr">${eur(p.prix)}</span><span class="st${unl(p) ? ' inf' : ''}">${stockTxt(p)}</span></button>`;
      })
      .join('') || '<p class="empty">Aucun produit.</p>'
  );
}
function ecoAsk() {
  const p = S._p.get(C.ask);
  if (!p) return '';
  return `<div class="modal" id="ecomodal"><div class="card mbox" role="dialog" aria-modal="true" aria-labelledby="ecot"><h2 id="ecot">${esc(p.nom)} : avec un Ecocup ?</h2><p class="legend">Consigne de ${eur(ECO_PRIX)}, rendue au retour du gobelet. ← → pour choisir, Entrée pour valider.</p>
 <div class="row2 ecobtns"><button class="btn ghost big" id="econo">Sans Ecocup</button><button class="btn acc big" id="ecoyes">Avec Ecocup (+${eur(ECO_PRIX)})</button></div></div></div>`;
}
const decouvert = u => (u && u.adm ? S.cfg.decTeam : S.cfg.decouvert);
function caisseHTML() {
  const u = C.sel && byId(C.sel),
    tot = cartTotal(),
    ok = u && offOk(u),
    manque = u && !ok ? tot - (u.solde + decouvert(u)) : 0;
  return `${netBanner()}<div class="caisse">
 <section class="card col-client"><h2>Client</h2><div class="search"><input id="cq" enterkeyhint="search" placeholder="Nom" value="${esc(C.q)}" autocomplete="off" aria-label="Chercher un membre"><div id="cres" class="res"></div></div>
 ${u ? clientCard(u) : '<p class="empty">Cherche un membre pour encaisser, recharger et voir son historique. Entrée sélectionne le premier résultat.</p>'}</section>
 <section class="card col-prods"><h2>Ajouter au panier</h2><input id="pq" enterkeyhint="search" placeholder="Rechercher" value="${esc(C.pq)}" autocomplete="off" aria-label="Rechercher un consommable" style="margin-bottom:10px">
 <div class="cats">${['', ...CATS.filter(c => S.prods.some(p => p.on && !p.del && p.cat === c))].map(c => `<button class="chip ${C.cat === c ? 'on' : ''}" data-cat2="${c}">${c || 'Tout'}</button>`).join('')}<span class="vtog" role="group" aria-label="Affichage des articles"><button type="button" data-vue="liste" class="${tiles() ? '' : 'on'}" aria-pressed="${!tiles()}">Liste</button><button type="button" data-vue="tuiles" class="${tiles() ? 'on' : ''}" aria-pressed="${tiles()}">Tuiles</button></span></div>${tiles() ? '' : '<div class="plh" aria-hidden="true"><span>Article</span><span>Prix</span><span>Stock</span></div>'}<div class="grid${tiles() ? ' tiles' : ''}" id="pgrid">${prodBtns()}</div></section>
 <section class="card col-ticket ${C.cart.size ? '' : 'vide'}"><h2>Ticket</h2>
 ${
   C.cart.size
     ? `<ul class="ticket">${[...C.cart]
         .map(([pid, q]) => {
           const p = S._p.get(pid);
           return `<li><span>${esc(p.nom)}${fmtTxt(p) ? ` <span class="cl">${esc(fmtTxt(p))}</span>` : ''}</span><span class="qty"><button data-dec="${pid}" aria-label="Retirer un">−</button><b>${q}</b><button data-inc="${pid}" aria-label="Ajouter un">+</button></span><span class="n">${eur(p.prix * q)}</span></li>`;
         })
         .join('')}</ul>`
     : '<p class="empty">Touche un produit pour l’ajouter.</p>'
 }
 <div class="tot"><span>Total</span><b>${eur(tot)}</b></div>
 ${u ? `<div class="after ${manque > 0 ? 'neg' : ''} ${estS(u) ? 'est' : ''}">${manque > 0 ? `Découvert maximum (${eur(-decouvert(u))}) dépassé : il manque ${eur(manque)}` : `Solde ${estS(u) ? 'estimé ' : ''}après : ${eur(u.solde - tot)}${ok && u.solde - tot < -decouvert(u) ? ' · hors ligne : autorisé, solde OK avant la coupure' : u.solde - tot < 0 ? ` · découvert autorisé jusqu’à ${eur(-decouvert(u))}` : ''}`}</div>` : '<div class="after">Aucun client sélectionné</div>'}
 <div class="row2"><button class="btn ghost" id="clear" ${C.cart.size ? '' : 'disabled'}>Vider</button>${u && tot && manque > 0 ? (C.force === u.id + ':' + tot ? '<button class="btn big force on" id="payforce">Confirmer ?</button>' : '<button class="btn big force" id="payforce">Forcer enc.</button>') : `<button class="btn acc big" id="pay" ${!u || !tot ? 'disabled' : ''}>Encaisser</button>`}</div></section>
 <section class="card col-hist"><h2>Historique${u ? ' de ' + esc(u.prenom) : ''}</h2>${u ? histList(u.id) + `<button class="link" data-hfor="${u.id}">Tout l’historique</button>` : '<p class="empty">Sélectionne un membre.</p>'}</section></div>${C.ask ? ecoAsk() : ''}`;
}
function flash(m, ms = 1000, sub, warn) {
  const f = $('#flash');
  f.classList.toggle('warn', !!warn);
  f.textContent = m;
  if (sub) {
    const s2 = document.createElement('small');
    s2.textContent = sub;
    f.appendChild(s2);
  }
  f.classList.remove('on');
  void f.offsetWidth;
  f.classList.add('on');
  clearTimeout(f._t);
  f._t = setTimeout(() => f.classList.remove('on'), ms);
}
function searchUsers(q, lim = 8, role = 'client') {
  q = norm(q.trim());
  if (!q) return [];
  const R = [];
  for (const u of S.users) {
    if (u.role === role && u._n.includes(' ' + q)) {
      R.push(u);
      if (R.length >= lim) break;
    }
  }
  return R;
}
function renderRes() {
  const el = $('#cres');
  if (!el) return;
  const R = searchUsers(C.q);
  el.innerHTML =
    C.q.trim() && !R.length
      ? '<button disabled>Aucun membre trouvé</button>'
      : R.map(
          (u, i) =>
            `<button data-pick="${u.id}" class="${i === C.hi ? 'hi' : ''}" aria-selected="${i === C.hi}"><span>${esc(u.prenom)} ${esc(u.nom)}${u.adm ? ` <span class="tag team">${esc(u.adm.role)}</span>` : ''}${u.surnom ? `<small>« ${esc(u.surnom)} »</small>` : ''}</span><b class="${u.solde < 0 ? 'neg' : ''}">${eur(u.solde)}</b></button>`
        ).join('');
}
function canAdd(p, q) {
  return unl(p) || q * p.dose <= p.stock + 1e-9;
}
function addCart(pid, d = 1, rerender = true) {
  const p = S._p.get(pid),
    q = (C.cart.get(pid) || 0) + d;
  if (q <= 0) C.cart.delete(pid);
  else {
    if (!canAdd(p, q)) {
      toast(`Stock insuffisant : ${p.nom}`);
      return false;
    }
    C.cart.set(pid, q);
  }
  if (rerender) render();
  return true;
}
function pickProd(pid) {
  C.hold = null;
  const p = S._p.get(pid);
  if (PRESS(p.cat) && S._p.get(ECO)?.on) {
    if (!canAdd(p, (C.cart.get(pid) || 0) + 1)) return toast(`Stock insuffisant : ${p.nom}`);
    C.ask = pid;
    render();
    $('#ecoyes')?.focus();
    return;
  }
  addCart(pid);
}
function answerEco(yes) {
  const pid = C.ask;
  C.ask = null;
  if (!pid) return render();
  if (addCart(pid, 1, false) && yes) addCart(ECO, 1, false);
  render();
}
function moveStock(p, d) {
  if (!unl(p)) p.stock = r1(p.stock + d);
}
function pay(force) {
  const u = byId(C.sel),
    tot = cartTotal();
  if (!u || !tot) return;
  const wasOff = offline();
  if (!force && !offOk(u) && u.solde - tot < -decouvert(u))
    return toast(`Découvert maximum (${eur(-decouvert(u))}) dépassé, recharge d’abord.`);
  const it = [...C.cart].map(([pid, q]) => {
    const p = S._p.get(pid);
    moveStock(p, -q * p.dose);
    return [pid, q, p.prix];
  });
  u.solde -= tot;
  txAdd({
    id: nid('t'),
    ts: Date.now(),
    uid: u.id,
    type: 'achat',
    m: -tot,
    it,
    by: me.id,
    ...(force ? { force: 1 } : {})
  });
  C.cart.clear();
  C.force = false;
  C.over = false;
  C.hold = u.id;
  C.q = '';
  C.hi = 0;
  C.pq = '';
  C.cat = '';
  save();
  render();
  clearTimeout(C.holdT);
  C.holdT = setTimeout(() => {
    if (C.hold !== u.id) return;
    C.hold = null;
    if (C.sel === u.id && !C.cart.size) {
      C.sel = null;
      render();
    }
  }, 2000);
  toast(
    `${u.prenom} ${u.nom} : ${eur(tot)} encaissés${wasOff ? ' hors ligne · à synchroniser' : ''} · solde${wasOff ? ' estimé' : ''} ${eur(u.solde)}`
  );
  if (wasOff && u.solde >= 0)
    flash('Encaissé hors ligne', 1400, 'Sera synchronisé au retour du réseau', true);
  if (u.solde < 0) {
    const dep = u.solde < -decouvert(u);
    flash(dep ? 'Découvert dépassé' : 'Découvert', 2000, `${u.prenom} ${u.nom} · ${eur(u.solde)}`, !dep);
  }
}
function recharge() {
  const u = byId(C.sel),
    m = parseEur($('#ramt').value),
    btn = $('#rgo');
  if (!u) return;
  if (!(m > 0) || m > 50000) return toast('Montant invalide (entre 0,01 € et 500 €).');
  if (m >= 5000 && !(C.rarm && C.rarm.m === m && C.rarm.uid === u.id && Date.now() < C.rarm.t)) {
    C.rarm = { m, uid: u.id, t: Date.now() + 5000 };
    if (btn) {
      btn.textContent = `Confirmer +${eur(m)}`;
      btn.classList.add('warn');
      setTimeout(() => {
        if (btn.isConnected) {
          btn.textContent = 'Recharger';
          btn.classList.remove('warn');
        }
      }, 5000);
    }
    return;
  }
  C.rarm = null;
  u.solde += m;
  txAdd({ id: nid('t'), ts: Date.now(), uid: u.id, type: 'recharge', m, by: me.id });
  save();
  render();
  toast(`+${eur(m)} crédités à ${u.prenom}`);
}
const ECO_RESET_H = 6;
const soireeStart = () => {
  const d = new Date();
  if (d.getHours() < ECO_RESET_H) d.setDate(d.getDate() - 1);
  d.setHours(ECO_RESET_H, 0, 0, 0);
  return d.getTime();
};
function ecoHeld(uid) {
  let n = 0;
  const lim = soireeStart();
  for (let i = S.tx.length - 1; i >= 0; i--) {
    const t = S.tx[i];
    if (t.ts < lim) break;
    if (t.uid !== uid || t.x) continue;
    if (t.type === 'achat') {
      for (const [pid, q] of t.it) if (pid === ECO) n += q;
    } else if (t.type === 'ecocup') n--;
  }
  return n;
}
function ecoReturn() {
  const u = byId(C.sel);
  if (!u) return;
  if (ecoHeld(u.id) <= 0)
    return flash('Rien à rendre', 2200, 'Plus aucune Ecocup facturée ce soir à rendre pour ce client');
  const e = S._p.get(ECO);
  if (e) moveStock(e, 1);
  u.solde += ECO_PRIX;
  txAdd({ id: nid('t'), ts: Date.now(), uid: u.id, type: 'ecocup', m: ECO_PRIX, by: me.id });
  save();
  render();
  toast(`Ecocup rendu : +${eur(ECO_PRIX)} · solde ${eur(u.solde)}`);
}
function annul(tid) {
  const t = S.tx.find(x => x.id === tid);
  if (!t || t.x || t.type === 'suppr') return;
  if (t.type === 'recharge' && t.via && !isTreso()) {
    armed = null;
    render();
    return toast(
      'Une recharge HelloAsso ou virement ne peut être annulée que par le président, le vice-président ou le trésorier.'
    );
  }
  if (t.type === 'achat' && t.it && t.ts >= soireeStart()) {
    const q = t.it.reduce((a, [pid, n]) => a + (pid === ECO ? n : 0), 0);
    if (q > 0 && ecoHeld(t.uid) - q < 0) {
      armed = null;
      render();
      return toast('Ecocup déjà rendu : annule d’abord le retour Ecocup.');
    }
  }
  const u = byId(t.uid);
  u.solde -= t.m;
  if (t.it)
    for (const [pid, q] of t.it) {
      const p = S._p.get(pid);
      if (p) moveStock(p, q * p.dose);
    }
  if (t.type === 'ecocup') {
    const e = S._p.get(ECO);
    if (e) moveStock(e, -1);
  }
  t.x = 1;
  txAdd({ id: nid('t'), ts: Date.now(), uid: u.id, type: 'annul', m: -t.m, ref: t.id, by: me.id });
  armed = null;
  save();
  render();
  toast(`Opération annulée · solde ${eur(u.solde)}`);
}
