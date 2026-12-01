/* ---------- PWA : installation sur l'écran d'accueil ---------- */
let DPI = null,
  pwaHelp = false;
const STANDALONE = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const IOS =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  DPI = e;
  if (me && !asAdmin) render();
});
addEventListener('appinstalled', () => {
  DPI = null;
  try {
    localStorage.setItem('barbu_pwa_x', '1');
  } catch (e) {}
  if (me) render();
  toast('Bar\u2019Bu est installée sur ton écran d\u2019accueil');
});
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol))
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
const pwaSteps = () =>
  IOS
    ? 'Dans Safari, touche <b>Partager</b> <span class="pwaico" aria-hidden="true">⎙</span> puis <b>« Sur l\u2019écran d\u2019accueil »</b>.'
    : 'Ouvre le menu <b>⋮</b> du navigateur puis <b>« Installer l\u2019application »</b> ou <b>« Ajouter à l\u2019écran d\u2019accueil »</b>.';
function pwaBanner() {
  if (STANDALONE() || !TOUCH) return '';
  try {
    if (localStorage.getItem('barbu_pwa_x')) return '';
  } catch (e) {}
  return `<div class="pwab" role="region" aria-label="Installer l\u2019application"><img src="icons/icon-192.png" alt="" width="36" height="36"><div><b>Installe Bar\u2019Bu sur ton téléphone</b>${pwaHelp && !DPI ? `<small>${pwaSteps()}</small>` : '<small>Ton solde en un geste, comme une vraie app.</small>'}</div>${DPI ? '<button type="button" class="btn sm acc" id="pwainst">Installer</button>' : pwaHelp ? '' : '<button type="button" class="btn sm acc" id="pwahelp">Comment ?</button>'}<button type="button" class="x" id="pwax" aria-label="Ne plus afficher">×</button></div>`;
}
function pwaSetting() {
  if (STANDALONE())
    return `<div class="setsec info"><span class="setl">Application</span><small class="legend" style="margin:0">Bar\u2019Bu est installée sur cet appareil ✓</small></div>`;
  return `<div class="setsec info"><span class="setl">Application</span>${DPI ? '<button type="button" class="btn sm acc" id="pwainst" style="justify-self:start">Installer Bar\u2019Bu sur cet appareil</button>' : `<small class="legend" style="margin:0">Ajoute Bar\u2019Bu à ton écran d\u2019accueil pour l\u2019ouvrir comme une app. ${pwaSteps()}</small>`}</div>`;
}
async function pwaInstall() {
  if (!DPI) return;
  const e = DPI;
  DPI = null;
  try {
    e.prompt();
    const r = await e.userChoice;
    if (r && r.outcome === 'accepted') {
      try {
        localStorage.setItem('barbu_pwa_x', '1');
      } catch (x) {}
    }
  } catch (x) {}
  render();
}
const cqFree = () =>
  me &&
  view === 'caisse' &&
  !C.sel &&
  !C.ask &&
  !document.querySelector('.modal') &&
  !document.activeElement?.closest('input,textarea,select,[contenteditable]');
addEventListener(
  'keydown',
  e => {
    if (e.key.length !== 1 || e.key === ' ' || e.ctrlKey || e.metaKey || e.altKey || !cqFree()) return;
    const q = $('#cq');
    if (q) {
      q.focus({ preventScroll: true });
    }
  },
  true
);
addEventListener('focus', () => {
  if (!TOUCH && cqFree()) $('#cq')?.focus({ preventScroll: true });
});
function selectClient(id) {
  C.hold = null;
  C.sel = id;
  C.q = '';
  C.hi = 0;
  C.cat = '';
  C.pq = '';
  C.over = false;
  render();
}
function route() {
  if (!me || AUTHT) return render();
  const ok = asAdmin
    ? [
        'caisse',
        'stocks',
        isTresorier() ? 'tresorerie' : 'comptes',
        'historique',
        'stats',
        'parametres',
        ...(me.role === 'client' ? ['compte', 'paiements', 'carte', 'recharger'] : [])
      ]
    : ['compte', 'carte', 'recharger', 'paiements'];
  let h = location.hash.slice(1);
  pSub = '';
  if (h.startsWith('parametres/')) {
    pSub = h.slice(11);
    h = 'parametres';
  }
  if (h === 'comptes' && isTresorier()) h = 'tresorerie';
  view = ok.includes(h) ? h : ok[0];
  armed = null;
  catPop = null;
  X.open = false;
  negOpen = false;
  affOpen = false;
  stFOpen = false;
  smOpen = null;
  U.fo = false;
  UX.open = false;
  navOpen = false;
  P.modal = false;
  P.org = null;
  P.menu = false;
  P.rowMenu = null;
  P.rn = null;
  render();
  scrollTo(0, 0);
}
function arm(k) {
  if (armed === k) return true;
  armed = k;
  clearTimeout(armT);
  armT = setTimeout(() => {
    if (armed === k) {
      armed = null;
      render();
    }
  }, 4000);
  render();
  return false;
}

app.addEventListener('click', e => {
  if (calOpen && !e.target.closest('.calwrap')) {
    calOpen = false;
    render();
  }
  const cdp = e.target.closest('[data-catd]');
  if (cdp) {
    catPop = cdp.dataset.catd;
    render();
    $('#catclose')?.focus();
    return;
  }
  if (catPop && (e.target.id === 'catmodal' || e.target.closest('#catclose'))) {
    catPop = null;
    render();
    return;
  }
  if (
    P.rowMenu &&
    !e.target.closest('.omore') &&
    !e.target.closest('#asmodal') &&
    !e.target.closest('#rnmodal')
  ) {
    P.rowMenu = null;
    render();
  }
  if (stFOpen && !e.target.closest('.fwrap')) {
    stFOpen = false;
    render();
  }
  if (navOpen && !e.target.closest('.top')) {
    navOpen = false;
    render();
  }
  if (smOpen && !e.target.closest('.fwrap')) {
    smOpen = null;
    if (String(armed).startsWith('pd')) armed = null;
    render();
  }
  if (U.fo && !e.target.closest('.fwrap')) {
    U.fo = false;
    render();
  }
  if (UX.open && !e.target.closest('.uxwrap')) {
    UX.open = false;
    render();
  }
  if (e.target.id === 'setmodal') {
    setOpen = false;
    render();
    return;
  }
  if (e.target.id === 'delmodal') {
    DEL.uid = null;
    render();
    return;
  }
  if (e.target.id === 'bdmodal') {
    BD.open = false;
    render();
    return;
  }
  if (e.target.id === 'jxmodal') {
    JX.open = false;
    render();
    return;
  }
  if (e.target.id === 'immodal') {
    IM.open = false;
    IM.rows = null;
    IM.res = null;
    render();
    return;
  }
  if (e.target.id === 'numodal') {
    NU.open = false;
    NU.sent = null;
    render();
    return;
  }
  if (e.target.id === 'affmodal') {
    affOpen = false;
    render();
    return;
  }
  if (e.target.id === 'rmodal') {
    R.open = false;
    render();
    return;
  }
  if (e.target.id === 'rnmodal') {
    P.rn = null;
    render();
    return;
  }
  if (e.target.id === 'asmodal') {
    P.modal = false;
    P.sel = null;
    P.role = null;
    render();
    return;
  }
  const b = e.target.closest('button,a[data-h]');
  if (!b) return;
  const d = b.dataset;
  if (d.jxq) {
    JX.from = d.jxq;
    render();
    return;
  }
  if (d.themeSet) {
    const u = byId(me.id);
    u.theme = d.themeSet;
    save();
    render();
    $(`[data-theme-set="${d.themeSet}"]`)?.focus();
    return;
  }
  if (d.udel && offline()) return toast(NOOFF);
  if (d.udel) {
    if (!isBureau()) return toast('Réservé au président, au vice-président et au trésorier.');
    DEL.uid = d.udel;
    render();
    return $('#delok') || $('#delclose2')?.focus();
  }
  if (d.reinv) {
    if (!asAdmin) return;
    const u = byId(d.reinv);
    if (!u || !(u.inv || u.pend)) return;
    const first = !u.inv;
    delete u.pend;
    sendInvite(u);
    render();
    return toast(`Invitation ${first ? 'envoyée' : 'renvoyée'} à ${u.email}`);
  }
  if (d.mcat) {
    MA.cat = d.mcat;
    render();
    $(`[data-mcat="${d.mcat}"]`)?.focus();
    return;
  }
  if (d.mamt) {
    MA.amt = +d.mamt;
    render();
    $(`[data-mamt="${d.mamt}"]`)?.focus();
    return;
  }
  if (d.mway) {
    MA.way = d.mway;
    render();
    $(`[data-mway="${d.mway}"]`)?.focus();
    return;
  }
  if (d.nseen) {
    const r = S.reqs.find(x => x.id === d.nseen);
    if (r && r.uid === me.id) {
      r.seen = true;
      save();
      render();
    }
    return;
  }
  if (d.eye !== undefined) {
    const i = b.previousElementSibling,
      on = i.type === 'password';
    i.type = on ? 'text' : 'password';
    b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', on ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
    b.classList.toggle('on', on);
    return;
  }
  if (b.id === 'fpclaim') {
    FP.email = b.dataset.em || '';
    FP.step = 'mail';
    authMode = 'forgot';
    render();
    return $('#fpm input')?.focus();
  }
  if (d.affdel) {
    const [k, i] = d.affdel.split('|');
    affSet(k, L => L.splice(+i, 1));
    return;
  }
  if (d.affadd) {
    const i = d.affadd.indexOf('|');
    affAdd(d.affadd.slice(0, i), d.affadd.slice(i + 1));
    return;
  }
  if (d.affclr) {
    affSet(d.affclr, L => L.splice(0));
    return;
  }
  if (d.bdel) {
    if (!isTreso()) return;
    if (arm('bd' + d.bdel)) {
      S.bde = (S.bde || []).filter(x => x.id !== d.bdel);
      armed = null;
      save();
      render();
      toast('Virement du BDE supprimé');
    }
    return;
  }
  if (d.copy) {
    copyTxt(d.copy, 'Copié');
    return;
  }
  if (d.rcancel) {
    const r = S.reqs.find(x => x.id === d.rcancel);
    if (r && r.st === 'attente' && r.uid === me.id) {
      S.reqs.splice(S.reqs.indexOf(r), 1);
      save();
      render();
      toast('Demande annulée');
    }
    return;
  }
  if ((d.rok || d.rko) && offline()) return toast(NOOFF);
  if (d.rok) {
    if (!isTreso()) return toast('Réservé au président, au vice-président et au trésorier.');
    const r = S.reqs.find(x => x.id === d.rok),
      u = r && byId(r.uid);
    if (!r || !u || r.st !== 'attente') return;
    if (!arm('ra' + r.id)) return;
    armed = null;
    r.st = 'valide';
    r.seen = false;
    r.by = me.id;
    r.at = Date.now();
    u.solde += r.m;
    txAdd({ id: nid('t'), ts: Date.now(), uid: u.id, type: 'recharge', m: r.m, via: 'virement', by: me.id });
    save();
    render();
    toast(`+${eur(r.m)} crédités à ${u.prenom} ${u.nom}`);
    return;
  }
  if (d.rko) {
    if (!isTreso()) return toast('Réservé au président, au vice-président et au trésorier.');
    if (arm('rk' + d.rko)) {
      const r = S.reqs.find(x => x.id === d.rko);
      if (r) {
        r.st = 'refuse';
        r.seen = false;
        r.by = me.id;
        r.at = Date.now();
      }
      armed = null;
      save();
      render();
      toast('Demande refusée');
    }
    return;
  }
  if (d.mode) {
    authMode = d.mode;
    LIVE_MSG = '';
    render();
    return;
  }
  if (d.usort) {
    const k = d.usort;
    if (US.k === k) US.d = -US.d;
    else {
      US.k = k;
      US.d = k === 'ts' ? -1 : 1;
    }
    U.page = 0;
    $('#utbl').innerHTML = usersTable();
    $(`[data-usort="${k}"]`)?.focus();
    return;
  }
  if (d.nsort) {
    const k = d.nsort;
    if (NS.k === k) NS.d = -NS.d;
    else {
      NS.k = k;
      NS.d = k === 'last' ? -1 : 1;
    }
    const sc = $('.negscroll')?.scrollTop || 0;
    $('#neginner').innerHTML = negInner();
    const n = $('.negscroll');
    if (n) n.scrollTop = sc;
    $(`[data-nsort="${k}"]`)?.focus();
    return;
  }
  if (d.pid) {
    if (e.detail === 0) C.pq = '';
    return pickProd(d.pid);
  }
  if (d.inc) return addCart(d.inc);
  if (d.dec) return addCart(d.dec, -1);
  if (d.uf !== undefined) {
    U.f = d.uf;
    U.fo = false;
    U.page = 0;
    render();
    return $('#ufilt')?.focus();
  }
  if (d.scat !== undefined) {
    stCat = d.scat;
    stFOpen = false;
    render();
    return $('#stfilt')?.focus();
  }
  if (d.cat2 !== undefined) {
    C.cat = d.cat2;
    C.pq = '';
    return render();
  }
  if (d.pick) return selectClient(d.pick);
  if (d.annul) {
    if (arm(d.annul)) annul(d.annul);
    return;
  }
  if (d.restock) return restock(d.restock);
  if (d.pdel) {
    if (arm('pd' + d.pdel)) {
      const p = S._p.get(d.pdel);
      p.del = 1;
      p.on = 0;
      armed = null;
      smOpen = null;
      if (editP === p.id) editP = null;
      C.cart.delete(p.id);
      save();
      render();
      toast(`${p.nom} supprimé (son historique de ventes est conservé)`);
    }
    return;
  }
  if (d.smore) {
    smOpen = smOpen === d.smore ? null : d.smore;
    if (!smOpen && armed?.startsWith?.('pd')) armed = null;
    render();
    return $(smOpen ? '.smenu button' : `[data-smore="${d.smore}"]`)?.focus();
  }
  if (d.ton) {
    const p = S._p.get(d.ton);
    if (!p) return;
    p.on = p.on ? 0 : 1;
    save();
    render();
    $('.smenu button')?.focus();
    return toast(`${p.nom} : ${p.on ? 'disponible' : 'retiré de la vente'}`);
  }
  if (d.editp) {
    smOpen = null;
    editP = d.editp;
    render();
    $('#pf')?.scrollIntoView({ block: 'start' });
    return;
  }
  if (d.plink) {
    if (!isBureau()) return;
    const u = byId(d.plink);
    for (const x of S.users) if (x.role === 'poste' && x.device === DEV) x.device = '';
    u.device = DEV;
    u.linkedAt = Date.now();
    save();
    render();
    return toast(`Cet ordi est maintenant l’${u.prenom}`);
  }
  if (d.punlink) {
    if (!canCfg() || d.punlink === me.id) return;
    if (arm('ul' + d.punlink)) {
      const u = byId(d.punlink);
      u.device = '';
      armed = null;
      save();
      render();
      toast(`${u.prenom} délié`);
    }
    return;
  }
  if (d.ppwd) {
    if (!canCfg()) return;
    P.pwdFor = d.ppwd;
    render();
    $('#ppf input')?.focus();
    return;
  }
  if (d.apick) {
    P.sel = d.apick;
    P.q = '';
    P.hi = 0;
    render();
    $('#asf [name=role]')?.focus();
    return;
  }
  if (d.aedit) {
    if (!canOrg() || selfOrg(d.aedit)) return;
    P.rowMenu = null;
    const u = byId(d.aedit);
    P.sel = d.aedit;
    P.q = '';
    P.role = null;
    P.modal = true;
    render();
    $('#asf [name=role]')?.focus();
    return;
  }
  if (d.rowm) {
    if (!canOrg()) return;
    P.rowMenu = P.rowMenu === d.rowm ? null : d.rowm;
    armed = null;
    render();
    if (P.rowMenu) $('.omenu button')?.focus();
    return;
  }
  if (d.orepl) {
    if (!canOrg() || selfOrg(d.orepl)) return;
    const o = byId(d.orepl);
    P.role = o.adm.role;
    P.replace = o.id;
    P.sel = null;
    P.q = '';
    P.hi = 0;
    P.rowMenu = null;
    P.modal = true;
    render();
    $('#aq')?.focus();
    return;
  }
  if (d.rren !== undefined) {
    if (!canOrg()) return;
    P.rn = +d.rren;
    P.rowMenu = null;
    render();
    const i = $('#rnf input');
    i?.focus();
    i?.select();
    return;
  }
  if (d.oassim !== undefined) {
    if (!canOrg()) return;
    P.role = d.oassim;
    P.replace = null;
    P.sel = null;
    P.q = '';
    P.hi = 0;
    P.menu = false;
    P.rowMenu = null;
    P.modal = true;
    render();
    $('#aq')?.focus();
    return;
  }
  if (d.unadm) {
    if (!canOrg() || selfOrg(d.unadm)) return;
    if (arm('un' + d.unadm)) {
      const u = byId(d.unadm);
      delete u.adm;
      armed = null;
      P.rowMenu = null;
      save();
      render();
      toast(`${u.prenom} ${u.nom} n’est plus admin`);
    }
    return;
  }
  if (d.rdel !== undefined) {
    if (!canOrg()) return;
    if (arm('rd' + d.rdel)) {
      const r = S.cfg.roles.splice(+d.rdel, 1)[0];
      armed = null;
      P.rowMenu = null;
      save();
      render();
      toast(`Rôle supprimé : ${r}`);
    }
    return;
  }
  if (d.open) {
    C.sel = d.open;
    C.cat = '';
    C.pq = '';
    location.hash = 'caisse';
    return;
  }
  if (d.hfor) {
    const u = byId(d.hfor);
    H.q = u.email;
    H.type = '';
    H.per = 'all';
    H.page = 0;
    location.hash = 'historique';
    return;
  }
  if (d.page) {
    const [k, p] = d.page.split(':');
    if (k === 'u') {
      U.page = +p;
      $('#utbl').innerHTML = usersTable();
    } else {
      H.page = +p;
      $('#htbl').innerHTML = histTable();
    }
    return;
  }
  if (d.per !== undefined) {
    statPer = +d.per;
    statSel = null;
    statDay = null;
    statHour = -1;
    return render();
  }
  if (d.bk !== undefined) {
    statSel = statSel === +d.bk ? null : +d.bk;
    statDay = null;
    statHour = -1;
    return render();
  }
  if (d.day) {
    if (calOpen === 'p') {
      prodDay = +d.day;
    } else {
      statDay = +d.day;
      statSel = null;
      statHour = -1;
    }
    calOpen = false;
    return render();
  }
  if (d.goto) {
    location.hash = d.goto;
    return;
  }
  if (d.pper !== undefined) {
    prodPer = +d.pper;
    prodDay = null;
    return render();
  }
  if (d.cm) {
    const m = new Date(calMonth);
    calMonth = new Date(m.getFullYear(), m.getMonth() + +d.cm, 1).getTime();
    render();
    $(`[data-cm="${d.cm}"]`)?.focus();
    return;
  }
  if (d.offadm) {
    const a = byId(d.offadm);
    if (!a.off && S.users.filter(u => u.role === 'admin' && !u.off).length < 2)
      return toast('Il faut au moins un admin actif.');
    a.off = a.off ? 0 : 1;
    save();
    render();
    return toast(a.off ? `${a.login} désactivé` : `${a.login} réactivé`);
  }
  if (d.vue) {
    try {
      localStorage.setItem(VUEK, d.vue);
    } catch (e) {}
    render();
    return;
  }
  switch (b.id) {
    case 'logout':
    case 'logout2':
    case 'logout3':
      if (!arm('logout')) return $('#' + b.id)?.focus();
      navOpen = false;
      armed = null;
      return logout();
    case 'burger':
      navOpen = !navOpen;
      render();
      return navOpen ? $('#mainnav a.on, #mainnav a')?.focus() : $('#burger')?.focus();
    case 'unsel':
      C.sel = null;
      C.q = '';
      render();
      return TOUCH || $('#cq')?.focus();
    case 'clear':
      C.cart.clear();
      return render();
    case 'pay':
      return pay();
    case 'payforce': {
      const u = byId(C.sel),
        k = u && u.id + ':' + cartTotal();
      if (C.force && C.force === k) {
        C.force = false;
        return pay(true);
      }
      C.force = k;
      render();
      return $('#payforce')?.focus({ preventScroll: true });
    }
    case 'rgo':
      return recharge();
    case 'ecoret':
      return ecoReturn();
    case 'ecoyes':
      return answerEco(true);
    case 'econo':
      return answerEco(false);
    case 'newp':
      editP = 'new';
      return render();
    case 'pcancel':
      editP = null;
      return render();
    case 'ascancel':
    case 'asclose':
      P.sel = null;
      P.modal = false;
      P.role = null;
      return render();
    case 'ppcancel':
      P.pwdFor = null;
      return render();
    case 'memall':
      memAll = !memAll;
      return render();
    case 'hall':
      statSel = null;
      statDay = null;
      statHour = -1;
      return render();
    case 'hcal':
    case 'pcal': {
      const tg = b.id === 'pcal' ? 'p' : 'h',
        was = calOpen === tg,
        cur = tg === 'p' ? prodDay : statDay;
      calOpen = was ? false : tg;
      if (calOpen && cur) {
        const dm = new Date(cur);
        calMonth = new Date(dm.getFullYear(), dm.getMonth(), 1).getTime();
      }
      render();
      $(calOpen ? '.cal .cd.on,.cal button.cd' : '#' + b.id)?.focus();
      return;
    }
    case 'pall':
      prodDay = null;
      return render();
    case 'prodall':
      prodAll = !prodAll;
      return render();
    case 'reset':
      if (arm('reset')) {
        try {
          localStorage.removeItem(KEY);
        } catch (e) {}
        seed().then(() => {
          me = byId('ADM-0001');
          asAdmin = true;
          try {
            sessionStorage.setItem(KEY + 's', 'ADM-0001|1');
          } catch (e) {}
          C.sel = null;
          C.cart.clear();
          armed = null;
          location.hash = 'caisse';
          route();
          toast('Données de démo réinitialisées');
        });
      }
      return;
    case 'csv': {
      const { n, csv } = buildCSV();
      navigator.clipboard?.writeText(csv).then(
        () => toast(`${n} lignes copiées`),
        () => toast('Copie refusée par le navigateur')
      );
      return;
    }
    case 'csvdl':
      Object.assign(X, {
        open: true,
        per: H.per,
        d1: H.d1 || isoDay(Date.now() - 29 * DAY),
        d2: H.d2 || isoDay(Date.now()),
        q: H.q,
        types: Object.fromEntries(XT.map(([k]) => [k, !H.type || H.type === k]))
      });
      render();
      {
        const f = $('#xf');
        if (f) {
          xCount(f);
          f.querySelector('select').focus();
        }
      }
      return;
    case 'xclose':
    case 'xcancel':
      X.open = false;
      return render();
    case 'vresend':
      sb.auth
        .resend({ type: 'signup', email: FP.email, options: { emailRedirectTo: siteUrl() } })
        .then(r => toast(r.error ? AERR(r.error.message) : 'Mail renvoyé'));
      return;
    case 'reloadp':
      return location.reload();
    case 'posterel':
      ss.del(NOAUTO);
      b.disabled = true;
      posteSession().then(se => {
        if (se) enter(se);
        else {
          b.disabled = false;
          toast('Cet ordi n’est lié à aucun poste (ou pas de réseau).');
        }
      });
      return;
    case 'vedit':
      VF.edit = !VF.edit;
      render();
      return $(VF.edit ? '#vef input' : '#vcode')?.focus();
    case 'vback':
      authMode = 'login';
      return render();
    case 'mpay':
      if (!(MA.amt >= 500 && MA.amt <= 20000)) return;
      R.amt = MA.amt;
      R.step = MA.way === 'vir' ? 'vir' : 'carte';
      R.open = true;
      render();
      return $('#rclose')?.focus();
    case 'mops':
      MA.opsAll = !MA.opsAll;
      return render();
    case 'delgo':
      return delDo();
    case 'selnone':
      SEL.clear();
      $('#utbl').innerHTML = usersTable();
      return;
    case 'selinv':
      if (offline()) return toast(NOOFF);
      if (!asAdmin) return;
      return selInv();
    case 'seldel':
      if (offline()) return toast(NOOFF);
      if (!isBureau()) return toast('Réservé au président, au vice-président et au trésorier.');
      BD.open = true;
      render();
      return $('#bdok') || $('#bdclose2')?.focus();
    case 'bdgo':
      return bdDo();
    case 'bdclose':
    case 'bdclose2':
      BD.open = false;
      render();
      return;
    case 'delclose':
    case 'delclose2': {
      const id = DEL.uid;
      DEL.uid = null;
      render();
      return $(`[data-udel="${id}"]`)?.focus();
    }
    case 'jsync':
      return jSync(true);
    case 'jexp':
      JX.open = true;
      JX.from = isoDay(Date.now());
      render();
      return $('#jxfrom')?.focus();
    case 'jxgo':
      return jExport();
    case 'jxclose':
    case 'jxclose2':
      JX.open = false;
      render();
      return $('#jexp')?.focus();
    case 'imopen':
      if (offline()) return toast(NOOFF);
      if (!isBureau()) return toast('Réservé au président, au vice-président et au trésorier.');
      Object.assign(IM, { open: true, name: '', rows: null, err: '', res: null, busy: false });
      render();
      return $('#imfile')?.focus();
    case 'imclose':
    case 'imclose2':
      IM.open = false;
      IM.rows = null;
      IM.res = null;
      render();
      return $('#imopen')?.focus();
    case 'imagain':
      Object.assign(IM, { name: '', rows: null, err: '', res: null });
      render();
      return $('#imfile')?.focus();
    case 'imgo':
      return imDo();
    case 'immodel':
      return saveCSV(
        'modele-import-comptes-barbu.csv',
        [
          ['Prénom', 'Nom', 'E-mail', 'Solde', 'Promo', 'Téléphone'],
          ['Léa', 'Martin', 'lea.martin@centrale-med.fr', '12,50', '2026', '06 12 34 56 78'],
          ['Hugo', 'Roux', '', '0', '2025', '']
        ],
        2
      );
    case 'nuopen':
      if (offline()) return toast(NOOFF);
      NU.open = true;
      NU.sent = null;
      render();
      return $('#nuf input')?.focus();
    case 'nuclose':
    case 'nuclose2':
      NU.open = false;
      NU.sent = null;
      render();
      return $('#nuopen')?.focus();
    case 'nuagain':
      NU.sent = null;
      render();
      return $('#nuf input')?.focus();
    case 'gear':
      setOpen = true;
      render();
      return $('#setclose')?.focus();
    case 'pwainst':
      return pwaInstall();
    case 'pwahelp':
      pwaHelp = true;
      return render();
    case 'pwax':
      try {
        localStorage.setItem('barbu_pwa_x', '1');
      } catch (x) {}
      return render();
    case 'setclose':
      setOpen = false;
      render();
      return $('#gear')?.focus();
    case 'payall':
      payAll = !payAll;
      return render();
    case 'ropen':
      R.open = true;
      R.step = 'choix';
      R.amt = 0;
      render();
      return $('#ramt2')?.focus();
    case 'rclose':
    case 'rclose2':
      R.open = false;
      render();
      return $('#ropen')?.focus();
    case 'rback':
      R.step = 'choix';
      render();
      return $('#ramt2')?.focus();
    case 'rpay':
      return rPay();
    case 'rvir':
      return rVir();
    case 'fpopen': {
      const v = $('#af [name=login]')?.value.trim().toLowerCase() || '';
      FP.email = v.includes('@') ? v : '';
      FP.step = 'mail';
      FP.uid = null;
      authMode = 'forgot';
      render();
      return $('#fpm input')?.focus();
    }
    case 'actback':
      AC.tok = null;
      authMode = 'login';
      history.replaceState(null, '', location.pathname + location.search);
      if (me) return route();
      return render();
    case 'fpback':
      FP.step = 'mail';
      FP.uid = null;
      authMode = 'login';
      return render();
    case 'fpother':
      FP.step = 'mail';
      FP.uid = null;
      render();
      return $('#fpm input')?.focus();

    case 'affopen':
      affOpen = true;
      render();
      return $('#affmodal .affadd input')?.focus();
    case 'affclose':
      affOpen = false;
      render();
      return $('#affopen')?.focus();
    case 'tpmore':
      TP.lim += 50;
      $('#tptbl').innerHTML = payTable();
      return;
    case 'uxopen':
      UX.open = !UX.open;
      if (UX.open) UX.f = null;
      render();
      if (UX.open) {
        uxCount();
        $('#uxf input:checked')?.focus();
      } else $('#uxopen')?.focus();
      return;
    case 'ufilt':
      U.fo = !U.fo;
      render();
      return $(U.fo ? '.fmenu button.on' : '#ufilt')?.focus();
    case 'stfilt':
      stFOpen = !stFOpen;
      render();
      return $(stFOpen ? '.fmenu button.on' : '#stfilt')?.focus();
    case 'rncancel':
      P.rn = null;
      return render();
    case 'negopen':
      negOpen = true;
      render();
      return $('#negclose')?.focus();
    case 'negclose':
      negOpen = false;
      return render();
    case 'negmails':
      return copyTxt(
        negList()
          .map(r => r.u.email)
          .join('; '),
        'E-mails copiés (à coller en Cci)'
      );
    case 'negtels': {
      const T = negList()
        .map(r => r.u.tel)
        .filter(Boolean);
      return copyTxt(T.join('\n'), `${T.length} numéros copiés`);
    }
    case 'negcopy':
      return copyTxt(negCSV().replace(/"/g, '').replace(/;/g, '\t'), 'Tableau copié');
    case 'negcsv':
      return negDownload();
  }
});
app.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'af') onAuth(f);
  else if (f.id === 'actf') onActivate(f);
  else if (f.id === 'npf') onNewPwd(f);
  else if (f.id === 'nuf') createInvite(f);
  else if (f.id === 'vf') onVerify();
  else if (f.id === 'bdef') {
    if (!isTreso()) return;
    const fd = new FormData(f),
      m = parseEur(String(fd.get('m') || '')),
      dd = String(fd.get('d') || '');
    if (!(m > 0) || m > 10000000) return toast('Montant invalide.');
    const ts = dd ? new Date(dd + 'T12:00:00').getTime() : Date.now();
    if (!(ts > 0) || ts > Date.now() + DAY) return toast('Date invalide.');
    S.bde = S.bde || [];
    S.bde.push({
      id: 'b' + Date.now().toString(36),
      ts,
      m,
      note: String(fd.get('note') || '')
        .trim()
        .slice(0, 60),
      by: me.id,
      at: Date.now()
    });
    save();
    render();
    toast(`Virement du BDE de ${eur(m)} noté`);
  } else if (f.dataset.affk) {
    const k = f.dataset.affk;
    affAdd(k, new FormData(f).get('n'));
    $(`[data-affk="${k}"] input`)?.focus();
  } else if (f.id === 'pwcf') changePwd(f);
  else if (f.id === 'fpm') {
    const em = String(new FormData(f).get('email') || '')
      .trim()
      .toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) {
      $('#aerr').textContent = 'E-mail invalide.';
      return;
    }
    FP.email = em;
    if (offline()) {
      $('#aerr').textContent = 'Pas de connexion internet.';
      return;
    }
    sb.auth.resetPasswordForEmail(em, { redirectTo: siteUrl() }).then(r => {
      if (r.error && !/rate/i.test(r.error.message)) {
        $('#aerr') && ($('#aerr').textContent = AERR(r.error.message));
        return;
      }
      FP.step = 'sent';
      render();
    });
  } else if (f.id === 'fpc') fpReset(f);
  else if (f.id === 'ibanf') {
    if (!isBureau()) return;
    const fd = new FormData(f),
      ib = String(fd.get('iban') || '')
        .toUpperCase()
        .replace(/\s+/g, ''),
      t = String(fd.get('tit') || '').trim();
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(ib)) return toast('IBAN invalide.');
    if (!t) return toast('Indique le bénéficiaire.');
    S.cfg.iban = ib.replace(/(.{4})(?=.)/g, '$1 ');
    S.cfg.titulaire = t;
    save();
    render();
    toast('Coordonnées de virement enregistrées');
  } else if (f.id === 'ramtf') rAmt(f, e.submitter?.value);
  else if (f.id === 'vef') {
    const u = byId(VF.uid),
      em = String(new FormData(f).get('email') || '')
        .trim()
        .toLowerCase();
    if (!u) return;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return toast('E-mail invalide.');
    if (S.users.some(x => x !== u && x.email === em)) return toast('Un compte existe déjà avec cet e-mail.');
    u.email = em;
    idx();
    sendCode(u, true);
    render();
    toast(`Nouveau code envoyé à ${em}`);
    $('#vcode')?.focus();
  } else if (f.id === 'pf') saveProd(f);
  else if (f.id === 'admf') createAdmin(f);
  else if (f.id === 'cfgf') saveCfg(f);
  else if (f.id === 'xf') {
    const x = xRead(f);
    if (!XT.some(([k]) => x.types[k])) return toast('Coche au moins un type d\u2019opération.');
    Object.assign(X, x);
    downloadCSV(X).then(() => {
      X.open = false;
      render();
    });
  } else if (f.id === 'uxf') uxExport();
  else if (f.id === 'asf') saveAssim(f);
  else if (f.id === 'ppf') {
    if (!canCfg()) return;
    const p = String(new FormData(f).get('p') || '');
    if (p.length < 8) return toast('8 caractères minimum.');
    const u = byId(P.pwdFor);
    u.salt = rs();
    hash(p, u.salt).then(h => {
      u.pwd = h;
      P.pwdFor = null;
      save();
      render();
      toast(`Mot de passe de ${u.login} changé`);
    });
  } else if (f.id === 'rnf') {
    if (!canOrg()) return;
    const v = String(new FormData(f).get('r') || '');
    renameRole(P.rn, v);
    P.rn = null;
    render();
  } else if (f.id === 'rnew') {
    if (!canOrg()) return;
    const v = String(new FormData(f).get('r') || '').trim();
    if (!v) return;
    if (S.cfg.roles.includes(v)) return toast('Ce rôle existe déjà.');
    S.cfg.roles.push(v);
    save();
    render();
    toast(`Rôle ajouté : ${v}`);
  } else if (f.id === 'snf') {
    const u = byId(me.id),
      fd = new FormData(f);
    u.surnom = String(fd.get('surnom') || '')
      .trim()
      .slice(0, 30);
    idx();
    save();
    setOpen = false;
    render();
    toast('Surnom enregistré');
  }
});
app.addEventListener('input', e => {
  const t = e.target;
  if (t.form && t.form.id === 'nuf') {
    const f = t.form,
      em = f.elements.email;
    if (t === em) {
      em.dataset.touched = em.value.trim() ? '1' : '';
      return;
    }
    if ((t.name === 'prenom' || t.name === 'nom') && !em.dataset.touched) {
      const sl = v =>
        v
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .trim()
          .replace(/['’\s]+/g, '-')
          .replace(/[^a-z0-9.-]/g, '')
          .replace(/-+/g, '-')
          .replace(/^-|-$/g, '');
      const a = sl(f.elements.prenom.value),
        b = sl(f.elements.nom.value);
      em.value = a && b ? `${a}.${b}@centrale-med.fr` : '';
    }
    return;
  }
  if (t.id === 'mother') {
    const m = parseEur(t.value || '');
    MA.amt = m > 0 ? m : 0;
    const ok = MA.amt >= 500 && MA.amt <= 20000,
      u = byId(me.id);
    const big = $('.ma-amt .ma-big');
    if (big)
      big.innerHTML = `<span>${Math.floor(MA.amt / 100)}</span><small>,${String(MA.amt % 100).padStart(2, '0')} €</small>`;
    const gd = $('.ma-amt .gold');
    if (gd) gd.textContent = ok ? `Nouveau solde : ${eurN(u.solde + MA.amt)}` : 'Entre 5 € et 200 €';
    document.querySelectorAll('[data-mamt]').forEach(b => {
      const on = +b.dataset.mamt === MA.amt;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
    const p = $('#mpay');
    if (p) {
      p.disabled = !ok;
      p.firstChild.textContent =
        MA.way === 'vir' ? `Virer ${eurN(MA.amt)} : voir les infos` : `Payer ${eurN(MA.amt)} avec HelloAsso`;
    }
    return;
  }
  if (t.closest && t.closest('#xf')) return xCount(t.closest('#xf'));
  if (t.id === 'vcode') {
    const v = t.value.replace(/\D/g, '').slice(0, 6);
    if (v !== t.value) t.value = v;
    if (v.length === 6) onVerify();
  } else if (t.id === 'cq') {
    C.q = t.value;
    C.hi = 0;
    renderRes();
  } else if (t.id === 'aq') {
    P.q = t.value;
    P.hi = 0;
    renderAres();
  } else if (t.id === 'hslider') {
    statHour = +t.value;
    updH();
  } else if (t.id === 'pq') {
    C.pq = t.value;
    $('#pgrid').innerHTML = prodBtns();
  } else if (t.id === 'negact') {
    NS.act = +t.value;
    const l = actLbl(NS.act);
    t.setAttribute('aria-valuetext', l);
    t.style.setProperty('--p', NS.act / 10 + '%');
    $('#negactl').textContent = l;
    const k = actDays(NS.act);
    if (k !== NS._k) {
      NS._k = k;
      cancelAnimationFrame(NS._r);
      NS._r = requestAnimationFrame(() => {
        const n = $('#neginner');
        if (n) n.innerHTML = negInner();
      });
    }
  } else if (t.id === 'uq') {
    U.q = t.value;
    U.page = 0;
    $('#utbl').innerHTML = usersTable();
  } else if (t.id === 'hq') {
    H.q = t.value;
    H.page = 0;
    $('#htbl').innerHTML = histTable();
  }
});
app.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset && t.dataset.sel) {
    t.checked ? SEL.add(t.dataset.sel) : SEL.delete(t.dataset.sel);
    const w = $('#utbl');
    if (w) {
      const y = scrollY;
      w.innerHTML = usersTable();
      scrollTo(0, y);
      $(`[data-sel="${t.dataset.sel}"]`)?.focus();
    }
    return;
  }
  if (t.id === 'selall') {
    for (const u of usersFiltered()) t.checked ? SEL.add(u.id) : SEL.delete(u.id);
    const w = $('#utbl');
    if (w) {
      w.innerHTML = usersTable();
      $('#selall')?.focus();
    }
    return;
  }
  if (t.id === 'bdok') {
    const g = $('#bdgo');
    if (g) g.disabled = !t.checked;
    return;
  }
  if (t.id === 'jxfrom') {
    JX.from = t.value;
    render();
    $('#jxfrom')?.focus();
    return;
  }
  if (t.id === 'jsim') {
    NET.sim = t.checked;
    try {
      t.checked ? localStorage.setItem(SIMK, '1') : localStorage.removeItem(SIMK);
    } catch (x) {}
    render();
    if (!NET.sim) setTimeout(() => jSync(), 600);
    toast(NET.sim ? 'Coupure réseau simulée sur ce poste' : 'Réseau rétabli');
    return;
  }
  if (t.id === 'delok') {
    const g = $('#delgo');
    if (g) g.disabled = !t.checked;
    return;
  }
  if (t.id === 'imfile') {
    const f = t.files && t.files[0];
    if (f) imRead(f);
    return;
  }
  if (t.id === 'iminv') {
    IM.inv = t.checked;
    return;
  }
  if (t.id === 'imgen') {
    IM.genMail = t.checked;
    if (IM.raw) {
      const A = imAnalyse(IM.raw);
      if (A.err) {
        IM.err = A.err;
        IM.rows = null;
      } else {
        IM.err = '';
        IM.rows = A;
      }
      render();
      $('#imgen')?.focus();
    }
    return;
  }
  if (t.closest && t.closest('#xf')) return xCount(t.closest('#xf'));
  if (t.closest && t.closest('#uxf')) {
    if (t.name === 'uxf') UX.f = t.value;
    else if (t.name === 'uxq') UX.q = t.checked;
    else if (t.name === 'uxc') t.checked ? UX.cols.add(t.value) : UX.cols.delete(t.value);
    return uxCount();
  }
  if (t.dataset && t.dataset.rname !== undefined) return renameRole(+t.dataset.rname, t.value);
  if (t.dataset && t.dataset.on) {
    const p = S._p.get(t.dataset.on);
    if (!p) return;
    p.on = t.checked ? 1 : 0;
    save();
    render();
    toast(`${p.nom} : ${p.on ? 'disponible' : 'retiré de la vente'}`);
    return;
  }
  if (t.name === 'unl' && t.closest('#pf')) {
    const l = t.closest('#pf').querySelector('[data-stk]');
    l.hidden = t.checked;
    if (!t.checked) l.querySelector('input').focus();
    return;
  }
  if (t.name === 'cat' && t.closest('#pf')) {
    for (const l of t.closest('#pf').querySelectorAll('[data-f]')) l.hidden = !hasF(t.value, l.dataset.f);
    return;
  } else if (t.id === 'tpm' || t.id === 'tpp') {
    TP[t.id === 'tpm' ? 'mode' : 'per'] = t.value;
    TP.lim = 50;
    render();
  } else if (t.id === 'hp') {
    H.per = t.value;
    H.page = 0;
    if (H.per === 'custom' && !H.d1) {
      H.d1 = isoDay(Date.now() - 29 * DAY);
      H.d2 = isoDay(Date.now());
    }
    render();
  } else if (t.id === 'ht' || t.id === 'hd1' || t.id === 'hd2') {
    H[{ ht: 'type', hd1: 'd1', hd2: 'd2' }[t.id]] = t.value;
    H.page = 0;
    $('#htbl').innerHTML = histTable();
  }
});
app.addEventListener('keydown', e => {
  const t = e.target;
  if (/^Arrow|^Tab$/.test(e.key)) document.body.classList.add('kbd');
  if (t.id === 'cq') {
    const R = searchUsers(C.q);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (R.length) {
        C.hi = (C.hi + (e.key === 'ArrowDown' ? 1 : -1) + R.length) % R.length;
        renderRes();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const u = R[C.hi] || R[0];
      if (u) selectClient(u.id);
    } else if (e.key === 'Escape') {
      C.q = '';
      C.hi = 0;
      t.value = '';
      renderRes();
    }
  } else if (t.id === 'pq' && e.key === 'Enter') {
    e.preventDefault();
    const b = $('#pgrid .pb:not(:disabled)');
    if (b) {
      C.pq = '';
      pickProd(b.dataset.pid);
    }
  } else if (t.id === 'pq' && ((e.key === 'Tab' && !e.shiftKey) || e.key === 'ArrowDown')) {
    const b = $('#pgrid .pb:not(:disabled)');
    if (b) {
      e.preventDefault();
      b.focus();
    }
  } else if (t.classList && t.classList.contains('pb')) {
    const B = [...document.querySelectorAll('#pgrid .pb:not(:disabled)')],
      i = B.indexOf(t);
    const cols = getComputedStyle($('#pgrid')).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
    const m = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (m !== undefined) {
      e.preventDefault();
      const j = i + m;
      if (j < 0) focusEnd($('#pq'));
      else B[Math.min(j, B.length - 1)].focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      focusEnd($('#pq'));
    }
  } else if (t.id === 'aq') {
    const R = searchUsers(P.q);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (R.length) {
        P.hi = (P.hi + (e.key === 'ArrowDown' ? 1 : -1) + R.length) % R.length;
        renderAres();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const u = R[P.hi] || R[0];
      if (u) {
        P.sel = u.id;
        P.q = '';
        P.hi = 0;
        render();
        $('#asf [name=role]')?.focus();
      }
    }
  } else if (t.dataset && t.dataset.rname !== undefined && e.key === 'Enter') {
    e.preventDefault();
    t.blur();
  } else if (t.id === 'ramt' && e.key === 'Enter') recharge();
  else if (t.dataset.rq && e.key === 'Enter') restock(t.dataset.rq);
});
addEventListener('hashchange', route);
app.addEventListener(
  'toggle',
  e => {
    const d = e.target;
    if (d && d.dataset && d.dataset.acc) {
      if (d.open) ACC.add(d.dataset.acc);
      else ACC.delete(d.dataset.acc);
    }
  },
  true
);
let lastAct = Date.now();
const IDLE = 30 * 60000;
['pointerdown', 'keydown'].forEach(ev =>
  addEventListener(
    ev,
    () => {
      if (me && asAdmin && !isPoste() && Date.now() - lastAct > IDLE) {
        logout();
        toast('Déconnecté après 30 min d’inactivité');
        return;
      }
      lastAct = Date.now();
    },
    true
  )
);
setInterval(() => {
  if (me && asAdmin && !isPoste() && Date.now() - lastAct > IDLE) {
    logout();
    toast('Déconnecté après 30 min d’inactivité');
  }
}, 60000);
app.addEventListener('mouseover', e => {
  const dl = e.target.closest?.('[data-dl]');
  if (dl) {
    const c = dl.closest('.donut').querySelector('.dc');
    c.innerHTML = `<b>${dl.dataset.dv}</b><small>${dl.dataset.dl}</small>`;
  }
  const hk = e.target.closest('[data-hk]');
  if (hk) {
    statHour = +hk.dataset.hk;
    return updH();
  }
  const bk = e.target.closest('[data-bk]');
  if (bk) {
    const r = $('#caread');
    if (r) r.textContent = bk.dataset.l;
  }
});
app.addEventListener('mouseout', e => {
  const dl = e.target.closest?.('[data-dl]');
  if (dl) {
    const c = dl.closest('.donut').querySelector('.dc');
    c.innerHTML = `<b>${esc(c.dataset.t)}</b><small>${esc(c.dataset.s)}</small>`;
  }
  if (e.target.closest('#cacols') && !e.relatedTarget?.closest?.('#cacols')) {
    const r = $('#caread');
    if (r) r.textContent = r.dataset.def;
  }
});
app.addEventListener('focusin', e => {
  const bk = e.target.closest?.('[data-bk]');
  if (bk) {
    const r = $('#caread');
    if (r) r.textContent = bk.dataset.l;
  }
});
document.addEventListener('keydown', e => {
  if (JX.open && e.key === 'Escape') {
    JX.open = false;
    render();
    $('#jexp')?.focus();
    return;
  }
  if (DEL.uid && e.key === 'Escape') {
    const id = DEL.uid;
    DEL.uid = null;
    render();
    $(`[data-udel="${id}"]`)?.focus();
    return;
  }
  if (IM.open && e.key === 'Escape') {
    IM.open = false;
    IM.rows = null;
    IM.res = null;
    render();
    $('#imopen')?.focus();
    return;
  }
  if (NU.open && e.key === 'Escape') {
    NU.open = false;
    NU.sent = null;
    render();
    $('#nuopen')?.focus();
    return;
  }
  if (X.open && e.key === 'Escape') {
    X.open = false;
    render();
    return;
  }
  if (negOpen && e.key === 'Escape') {
    negOpen = false;
    render();
    return;
  }
  if (UX.open && e.key === 'Escape') {
    UX.open = false;
    render();
    $('#uxopen')?.focus();
    return;
  }
  if (U.fo && e.key === 'Escape') {
    U.fo = false;
    render();
    $('#ufilt')?.focus();
    return;
  }
  if (navOpen && e.key === 'Escape') {
    navOpen = false;
    render();
    $('#burger')?.focus();
    return;
  }
  if (smOpen && e.key === 'Escape') {
    const k = smOpen;
    smOpen = null;
    render();
    $(`[data-smore="${k}"]`)?.focus();
    return;
  }
  if (stFOpen && e.key === 'Escape') {
    stFOpen = false;
    render();
    $('#stfilt')?.focus();
    return;
  }
  if (affOpen && e.key === 'Escape') {
    affOpen = false;
    render();
    $('#affopen')?.focus();
    return;
  }
  if (R.open && e.key === 'Escape') {
    R.open = false;
    render();
    $('#ropen')?.focus();
    return;
  }
  if (setOpen && e.key === 'Escape') {
    setOpen = false;
    render();
    $('#gear')?.focus();
    return;
  }
  if (P.modal && e.key === 'Escape') {
    P.modal = false;
    P.sel = null;
    P.role = null;
    render();
    return;
  }
  if (P.rn != null && e.key === 'Escape') {
    P.rn = null;
    render();
    return;
  }
  if (P.rowMenu && e.key === 'Escape') {
    const k = P.rowMenu;
    P.rowMenu = null;
    render();
    $(`[data-rowm="${CSS.escape(k)}"]`)?.focus();
    return;
  }
  if (C.force && e.key === 'Escape') {
    C.force = false;
    render();
    return;
  }
  if (catPop && e.key === 'Escape') {
    catPop = null;
    render();
    return;
  }
  if (calOpen && e.key === 'Escape') {
    const id = calOpen === 'p' ? '#pcal' : '#hcal';
    calOpen = false;
    render();
    $(id)?.focus();
    return;
  }
  if (!C.ask) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    return answerEco(false);
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.key)) {
    e.preventDefault();
    $(document.activeElement?.id === 'econo' ? '#ecoyes' : '#econo')?.focus();
  }
});
app.addEventListener('click', e => {
  if (e.target.id === 'ecomodal') answerEco(false);
  if (e.target.id === 'xmodal') {
    X.open = false;
    render();
  }
  if (e.target.id === 'negmodal') {
    negOpen = false;
    render();
  }
});

/* =====================================================================
   Bar'Bu en ligne : branchement sur Supabase
   - Les données viennent de la base (profils, produits, opérations…).
   - Chaque modification faite dans l'interface est détectée (comparaison
     avec la dernière version connue du serveur) et envoyée au serveur par
     une file d'attente. Hors ligne, la file attend le retour du réseau :
     c'est le même mécanisme qui assure la synchronisation des postes.
   - Le temps réel met à jour les autres écrans (autres postes, appli).
   ===================================================================== */
const SB_URL = 'https://mbotzdbjnzdjxysfqajl.supabase.co',
  SB_KEY = 'sb_publishable_cGnz5mT5Yna9FPKo_h1Q8Q_7AhTODDZ';
const uuid = () => {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
const DK2 = 'barbu_device_v2',
  KEEPK = 'barbu_keep',
  LIEK = 'barbu_poste_lie',
  NOAUTO = 'barbu_noauto',
  OBK = 'barbu_outbox',
  CACHEK = 'barbu_cache_v1';
function devTok() {
  let t = '';
  try {
    t = localStorage.getItem(DK2) || '';
    if (t.length < 40) {
      t = (uuid() + uuid()).replace(/-/g, '');
      localStorage.setItem(DK2, t);
    }
  } catch (e) {
    t = window.__dt2 || (window.__dt2 = (uuid() + uuid()).replace(/-/g, ''));
  }
  return t;
}
const ls = {
  get: k => {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch (e) {}
  },
  del: k => {
    try {
      localStorage.removeItem(k);
    } catch (e) {}
  }
};
const ss = {
  get: k => {
    try {
      return sessionStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  set: (k, v) => {
    try {
      sessionStorage.setItem(k, v);
    } catch (e) {}
  },
  del: k => {
    try {
      sessionStorage.removeItem(k);
    } catch (e) {}
  }
};
const AUTH_STORE = {
  getItem: k => ss.get(k) ?? ls.get(k),
  setItem: (k, v) => {
    if (ls.get(KEEPK) === '0') {
      ss.set(k, v);
      ls.del(k);
    } else {
      ls.set(k, v);
      ss.del(k);
    }
  },
  removeItem: k => {
    ss.del(k);
    ls.del(k);
  }
};
let sb = null,
  AUTHT = '',
  LIVE_ERR = '';
const siteUrl = () => location.origin + location.pathname;
function sbInit() {
  if (sb || !window.supabase) return !!sb;
  sb = window.supabase.createClient(SB_URL, SB_KEY, {
    global: { headers: { 'x-barbu-device': devTok() } },
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'implicit',
      storage: AUTH_STORE,
      storageKey: 'barbu_auth'
    }
  });
  return true;
}
const PID = new Map(),
  SPID = new Map();
const lpid = s => SPID.get(s) || 'p' + s;
const TYPE = { annulation: 'annul', suppression: 'suppr', reprise: 'recharge' };
const msOf = d => (d ? Date.parse(d) : undefined);
function mapProd(r) {
  const id = r.ecocup ? ECO : 'p' + r.id;
  PID.set(id, r.id);
  SPID.set(r.id, id);
  return {
    id,
    sid: r.id,
    nom: r.nom,
    cat: r.cat,
    prix: r.prix,
    stock: r.stock,
    cl: r.cl ?? undefined,
    qte: r.qte ?? undefined,
    on: r.dispo ? 1 : 0,
    del: r.supprime ? 1 : 0,
    u: 'u',
    dose: 1,
    seuil: 0
  };
}
function mapTx(r) {
  const t = {
    id: r.id,
    ts: msOf(r.ts),
    uid: r.user_id,
    type: TYPE[r.type] || r.type,
    m: r.montant,
    by: r.par || (r.via === 'helloasso' ? 'web' : ''),
    srv: 1,
    dev: 'srv'
  };
  if (r.articles) t.it = r.articles.map(a => [lpid(a.id), a.q, a.prix]);
  if (r.force) t.force = 1;
  if (r.annulee) t.x = 1;
  if (r.via && r.via !== 'comptoir') t.via = r.via;
  if (r.type === 'reprise') t.via = 'reprise';
  if (r.mode) t.moy = r.mode;
  if (r.annule_tx) t.ref = r.annule_tx;
  if (r.hors_ligne) t.hl = 1;
  if (r.type === 'suppression') t.s0 = r.solde_apres;
  return t;
}
function mapUser(p, org, pst) {
  const u = {
    id: p.id,
    role: p.type === 'poste' ? 'poste' : p.supprime_le ? 'supprime' : 'client',
    prenom: p.prenom,
    nom: p.nom,
    surnom: p.surnom || '',
    email: p.email || '',
    tel: p.tel || '',
    promo: p.promo ? String(p.promo) : '',
    solde: p.solde,
    ts: msOf(p.cree_le),
    numero: p.numero,
    srv: 1
  };
  if (p.type === 'poste') {
    u.login = p.nom;
    const e = pst && pst.get(p.id);
    u.device = e && e.lie ? (e.ici ? DEV : 'autre') : '';
    u.linkedAt = e && e.lie_le ? msOf(e.lie_le) : Date.now();
  }
  const o = org && org.get(p.id);
  if (o) u.adm = { role: o.role, mandat: o.mandat, ts: msOf(o.depuis), by: o.par };
  if (!p.active_le && p.type !== 'poste') {
    u.mailOk = false;
    if (p.invite_le)
      u.inv = { t: '', ts: msOf(p.invite_le), exp: msOf(p.invite_le) + DAY, n: 1, by: p.invite_par };
    else u.pend = 1;
  }
  if (p.supprime_le) {
    u.delAt = msOf(p.supprime_le);
    u.delBy = p.supprime_par;
  }
  const th = ls.get('barbu_theme_' + p.id);
  if (th) u.theme = th;
  return u;
}
function mapReq(v) {
  return {
    id: 'v' + v.id,
    sid: v.id,
    uid: v.user_id,
    m: v.montant,
    ts: msOf(v.declare_le),
    ref: v.reference,
    st: v.statut,
    at: msOf(v.traite_le),
    by: v.traite_par,
    seen: v.vu
  };
}
function mapBde(b) {
  return {
    id: 'b' + b.id,
    sid: b.id,
    ts: Date.parse(b.date_vir + 'T12:00:00'),
    m: b.montant,
    note: b.libelle || '',
    by: b.note_par,
    at: msOf(b.note_le)
  };
}
function affFrom(a) {
  if (a && a.bar && !Array.isArray(a.bar)) return a;
  const t = Date.now();
  return {
    bar: { items: (a && a.bar) || [], ts: t },
    tiax: { items: (a && a.tiax) || [], ts: t },
    crocs: { items: (a && a.crocs) || [], ts: t },
    crocsHist: []
  };
}
async function sbAll(build) {
  let out = [],
    from = 0;
  for (;;) {
    const { data, error } = await build().range(from, from + 999);
    if (error) throw error;
    out = out.concat(data || []);
    if (!data || data.length < 1000) break;
    from += 1000;
  }
  return out;
}
async function sbLoad() {
  const since = new Date(Date.now() - 400 * DAY).toISOString();
  const team = (await sb.rpc('est_team')).data === true;
  const [profs, org, roles, prods, regl, tx, vir, bde, pst] = await Promise.all([
    sbAll(() => sb.from('profiles').select('*').order('numero')),
    sb
      .from('membres_org')
      .select('*')
      .then(r => {
        if (r.error) throw r.error;
        return r.data;
      }),
    sb
      .from('roles')
      .select('*')
      .order('ordre')
      .then(r => {
        if (r.error) throw r.error;
        return r.data;
      }),
    sb
      .from('produits')
      .select('*')
      .order('ordre')
      .then(r => {
        if (r.error) throw r.error;
        return r.data;
      }),
    sb
      .from('reglages')
      .select('*')
      .eq('id', 1)
      .single()
      .then(r => {
        if (r.error) throw r.error;
        return r.data;
      }),
    sbAll(() => sb.from('transactions').select('*').gte('ts', since).order('ts')),
    sbAll(() => sb.from('virements').select('*').order('declare_le')),
    sb
      .from('virements_bde')
      .select('*')
      .order('date_vir')
      .then(r => r.data || []),
    team ? sb.rpc('postes_etat').then(r => r.data || []) : Promise.resolve([])
  ]);
  PID.clear();
  SPID.clear();
  const O = new Map(org.map(o => [o.user_id, o])),
    PS = new Map(pst.map(p => [p.user_id, p]));
  const prodsL = prods.map(mapProd);
  S = {
    v: 5,
    live: 1,
    cfg: {
      decouvert: regl.decouvert_membre,
      decTeam: regl.decouvert_team,
      roles: roles.map(r => r.nom),
      iban: regl.iban || '',
      titulaire: regl.titulaire || ''
    },
    users: profs.map(p => mapUser(p, O, PS)),
    prods: prodsL,
    tx: tx.map(mapTx),
    moves: [],
    reqs: vir.map(mapReq),
    bde: bde.map(mapBde),
    aff: affFrom(regl.affiche),
    seq: { u: 0, t: 0, m: 0, a: 1 },
    menuV1: 1,
    yoloPx: 1,
    posteDemo: 1,
    haDemo: 1,
    tresoDemo: 1,
    reqDemo: 1,
    negDemo: 1,
    barbuCat: 1
  };
  const ub = new Map(S.users.map(u => [u.id, u]));
  for (const o of OB_list())
    if (['achat', 'recharge', 'ecocup', 'annul'].includes(o.k) && o.loc && !S.tx.some(x => x.id === o.id)) {
      S.tx.push({ ...o.loc });
      const u = ub.get(o.uid);
      if (u) u.solde += o.loc.m;
      if (o.k === 'annul') {
        const x = S.tx.find(y => y.id === o.ref);
        if (x) x.x = 1;
      }
    }
  S.tx.sort((a, b) => a.ts - b.ts);
  idx();
  snapshot();
  cacheSoon();
  return S;
}
