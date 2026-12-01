/* ---------- shell ---------- */
let navOpen = false,
  navC = null;
function fitNav() {
  const t = $('.top');
  if (!t) return;
  t.classList.remove('compact');
  const c = t.scrollWidth > t.clientWidth + 1;
  t.classList.toggle('compact', c);
  if (!c && navOpen) {
    navOpen = false;
    t.classList.remove('open');
    $('#burger')?.setAttribute('aria-expanded', 'false');
  }
  if (navC !== c) {
    navC = c;
    const hd = $('.top');
    if (hd)
      document.documentElement.style.setProperty(
        '--hh',
        hd.offsetHeight +
          (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fr')) || 0) +
          'px'
      );
  }
}
{
  let rq = 0;
  addEventListener('resize', () => {
    cancelAnimationFrame(rq);
    rq = requestAnimationFrame(fitNav);
  });
  document.fonts?.ready?.then(() => fitNav());
}
function header() {
  const tabs = asAdmin
    ? [
        ['caisse', 'Caisse'],
        ['stocks', 'Stocks'],
        isTresorier() ? ['tresorerie', 'Trésorerie'] : ['comptes', 'Comptes'],
        ['historique', 'Historique'],
        ['stats', 'Stats'],
        ['parametres', 'Paramètres']
      ]
    : [
        ['compte', 'Mon compte'],
        ['paiements', 'Mes paiements'],
        ['carte', 'Carte']
      ];
  const bn = k =>
      k === 'comptes' || k === 'tresorerie'
        ? isTreso()
          ? pendingReqs().length
          : 0
        : k === 'paiements'
          ? unseenReqs().length
          : 0,
    anyB = tabs.some(([k]) => bn(k)),
    cur = tabs.find(([k]) => k === view);
  return `<header class="top ${navOpen ? 'open' : ''}"><div class="brand"><img src="${LOGO}" alt="">Bar'Bu</div><nav class="tabs" id="mainnav" aria-label="Navigation">${tabs
    .map(([k, l]) => {
      const n =
        k === 'comptes' || k === 'tresorerie'
          ? isTreso()
            ? pendingReqs().length
            : 0
          : k === 'paiements'
            ? unseenReqs().length
            : 0;
      return `<a href="#${k}" class="${view === k ? 'on' : ''}">${l}${n ? `<span class="tbadge" aria-label="${n} ${k === 'comptes' ? 'virement' + (n > 1 ? 's' : '') + ' à valider' : 'nouvelle' + (n > 1 ? 's' : '') + ' notification' + (n > 1 ? 's' : '')}">${n}</span>` : ''}</a>`;
    })
    .join(
      ''
    )}<button type="button" class="nlog ${armed === 'logout' ? 'arm' : ''}" id="logout2">${armed === 'logout' ? 'Confirmer la déconnexion ?' : 'Déconnexion'}</button></nav><div class="who"><span>${esc(me.prenom)}${asAdmin ? ` · <b>${esc(me.login || me.adm?.role || 'admin')}</b>` : ''}</span>${asAdmin && me.role === 'client' ? `<a class="btn ghost sm gear mebtn ${['compte', 'paiements', 'carte'].includes(view) ? 'on' : ''}" href="#compte" aria-label="Mon compte" title="Mon compte"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>${unseenReqs().length ? `<span class="dot" aria-hidden="true"></span>` : ''}</a>` : ''}${me.role === 'client' ? `<button class="btn ghost sm gear" id="gear" aria-label="Réglages" title="Réglages" aria-haspopup="dialog"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>` : ''}<button class="btn sm ${armed === 'logout' ? 'warn' : 'ghost'}" id="logout">${armed === 'logout' ? 'Confirmer ?' : 'Déconnexion'}</button><button type="button" class="btn ghost sm burger" id="burger" aria-controls="mainnav" aria-expanded="${navOpen}" aria-label="${navOpen ? 'Fermer le menu' : 'Menu'}"><span class="bcur">${cur ? cur[1] : ''}</span>${'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'}${anyB && !navOpen ? '<span class="dot" aria-hidden="true"></span>' : ''}</button></div></header>`;
}
const isMember = () => !!me && me.role === 'client' && !asAdmin;
let setOpen = false;
function applyTheme() {
  const t = '',
    r = document.documentElement;
  if (t) r.dataset.theme = t;
  else delete r.dataset.theme;
}
function settingsModal() {
  const u = byId(me.id),
    dark = u.theme ? u.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  return `<div class="modal" id="setmodal"><div class="card mbox" role="dialog" aria-modal="true" aria-labelledby="sett"><div class="hh" style="margin-bottom:14px"><h2 id="sett">Réglages</h2><button type="button" class="x" id="setclose" aria-label="Fermer">×</button></div>
 ${true ? '' : `<div class="setsec"><span class="setl" id="thl">Thème</span><div class="seg" role="group" aria-labelledby="thl"><button type="button" data-theme-set="light" class="${dark ? '' : 'on'}" aria-pressed="${!dark}">☀ Clair</button><button type="button" data-theme-set="dark" class="${dark ? 'on' : ''}" aria-pressed="${dark}">☾ Sombre</button></div></div>`}
 <form class="form" id="snf" style="grid-template-columns:minmax(0,1fr)"><label>Mon surnom au bar<input name="surnom" maxlength="30" value="${esc(u.surnom || '')}" placeholder="Ex. Le Duc"><small class="legend" style="margin:2px 0 0">Le staff peut te retrouver avec ce surnom à la caisse.</small></label><button class="btn acc">Enregistrer le surnom</button></form>
 <div class="setsec info"><span class="setl">Mes informations</span><dl class="infos"><dt>Nom</dt><dd>${esc(u.nom)}</dd><dt>Prénom</dt><dd>${esc(u.prenom)}</dd><dt>E-mail</dt><dd>${esc(u.email)}</dd><dt>Téléphone</dt><dd>${esc(u.tel || '—')}</dd><dt>Promo</dt><dd>${esc(u.promo || '—')}</dd></dl><small class="legend" style="margin:0">Une erreur ? Signale-la au staff du bar.</small></div>
 ${asAdmin ? '' : pwaSetting()}
 ${inApp() ? `<button type="button" class="btn ${armed === 'logout' ? 'warn' : 'ghost'}" id="logout3" style="width:100%;margin-top:6px">${armed === 'logout' ? 'Confirmer la déconnexion ?' : 'Se déconnecter'}</button>` : ''}
 <details class="setsec info pwchg"><summary class="setl">Changer mon mot de passe</summary><form class="form" id="pwcf" style="grid-template-columns:minmax(0,1fr);margin-top:10px"><label>Mot de passe actuel${pwIn('old', 'current-password')}</label><label>Nouveau mot de passe${pwIn('pwd', 'new-password', 'minlength="8"')}</label><label>Confirmer${pwIn('pwd2', 'new-password')}</label><button class="btn acc">Changer le mot de passe</button></form></details>
 </div></div>`;
}
function render() {
  const _a = document.activeElement,
    _ap = _a && _a.closest && _a.closest('#pgrid .pb') ? _a.dataset.pid : null;
  applyTheme();
  document.body.classList.toggle('inapp', inApp());
  if (AUTHT || !me) {
    document.body.classList.remove('inapp');
    app.innerHTML = authHTML();
    return;
  }
  const sy = scrollY;
  const V = {
    caisse: caisseHTML,
    stocks: stocksHTML,
    comptes: comptesHTML,
    historique: histHTML,
    stats: statsHTML,
    parametres: paramsHTML,
    compte: compteHTML,
    paiements: paiementsHTML,
    carte: carteHTML,
    tresorerie: tresoHTML
  }[view];
  if (inApp()) {
    app.innerHTML = appHTML();
    if (setOpen) app.insertAdjacentHTML('beforeend', settingsModal());
    else setOpen = false;
    if (R.open) app.insertAdjacentHTML('beforeend', rModal());
    else R.open = false;
    return;
  }
  app.innerHTML =
    header() +
    `<main>${V()}</main><footer><span>Bar’Bu · ${offline() ? 'hors ligne' : 'en ligne'}${OB.length ? ` · ${OB.length} envoi${OB.length > 1 ? 's' : ''} en attente` : ''}</span></footer>`;
  if (view === 'parametres') renderAres();
  if (view === 'stats') updH();
  if (view === 'caisse') {
    renderRes();
    const u = C.sel && byId(C.sel),
      ov = !!(u && C.cart.size && cartTotal() > u.solde + decouvert(u));
    if (C.force && (!u || C.force !== u.id + ':' + cartTotal())) C.force = false;
    if (ov && !C.over) flash('Découvert maximum dépassé', 2000);
    C.over = ov;
    if (!C.ask && !C.force && !TOUCH) {
      const f =
        (_ap && $(`#pgrid .pb[data-pid="${_ap}"]:not(:disabled)`)) ||
        (C.sel && C.hold !== C.sel ? $('#pq') : $('#cq'));
      if (f) {
        f.focus({ preventScroll: true });
        const n = (f.value || '').length;
        try {
          f.setSelectionRange(n, n);
        } catch (e) {}
      }
    }
  }
  if (affOpen && view === 'stocks' && asAdmin) app.insertAdjacentHTML('beforeend', affModal());
  else affOpen = false;
  if (setOpen && me.role === 'client') app.insertAdjacentHTML('beforeend', settingsModal());
  else setOpen = false;
  if (R.open && (view === 'compte' || view === 'paiements' || view === 'carte'))
    app.insertAdjacentHTML('beforeend', rModal());
  else R.open = false;
  fitNav();
  {
    const hd = $('.top');
    if (hd)
      document.documentElement.style.setProperty(
        '--hh',
        hd.offsetHeight +
          (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fr')) || 0) +
          'px'
      );
  }
  if (scrollY !== sy) scrollTo(0, sy);
}
const TOUCH = matchMedia('(hover:none) and (pointer:coarse)').matches;
const focusEnd = f => {
  if (!f) return;
  f.focus({ preventScroll: true });
  const n = f.value.length;
  try {
    f.setSelectionRange(n, n);
  } catch (e) {}
};
