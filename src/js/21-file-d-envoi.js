/* ---------- file d'envoi ---------- */
let OB = (() => {
    try {
      return JSON.parse(ls.get(OBK) || '[]');
    } catch (e) {
      return [];
    }
  })(),
  obBusy = false,
  obRetry = null;
const OB_list = () => OB;
function obSave() {
  ls.set(OBK, JSON.stringify(OB));
  syncUI();
}
const MONEY = new Set(['achat', 'recharge', 'ecocup', 'annul', 'suppr']);
// Voyant permanent : tant qu'une opération d'argent n'est pas confirmée par le serveur, il reste affiché
function syncUI() {
  let el = document.getElementById('syncpill');
  const L = OB.filter(o => MONEY.has(o.k)),
    n = L.length;
  if (!n || !me) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('button');
    el.id = 'syncpill';
    el.type = 'button';
    document.body.appendChild(el);
    el.addEventListener('click', () => {
      obFlush(true);
    });
  }
  const old = Date.now() - Math.min(...L.map(o => o.q || 0)),
    off = offline(),
    bad = !off && old > 20000;
  el.className = bad ? 'bad' : off ? 'off' : '';
  el.textContent = off
    ? `Hors ligne · ${n} opération${n > 1 ? 's' : ''} en attente d’envoi`
    : bad
      ? `⚠ ${n} opération${n > 1 ? 's' : ''} non envoyée${n > 1 ? 's' : ''} · réessayer`
      : `Envoi de ${n} opération${n > 1 ? 's' : ''}…`;
  el.title = bad
    ? 'Le serveur n’a pas encore confirmé ces opérations. Elles sont gardées sur ce poste et repartiront toutes seules.'
    : '';
}
setInterval(syncUI, 5000);
const isNet = e => {
  const m = String((e && (e.message || e)) || '');
  return (
    !e ||
    e.name === 'FunctionsFetchError' ||
    e.name === 'TypeError' ||
    (/fetch|network|load failed|timeout|abort|connexion/i.test(m) && !e.code)
  );
};
const tsIso = ms => new Date(ms || Date.now()).toISOString();
const sidP = id => PID.get(id);
async function runOp(o) {
  let r;
  const reqSid = lid => (S.reqs || []).find(x => x.id === lid)?.sid;
  switch (o.k) {
    case 'achat':
      r = await sb.rpc('encaisser', {
        p_tx: o.id,
        p_user: o.uid,
        p_articles: o.it.map(a => ({ id: sidP(a.id), q: a.q })),
        p_force: o.force,
        p_hors_ligne: o.off,
        p_ts: tsIso(o.ts)
      });
      break;
    case 'recharge':
      r = await sb.rpc('recharger', {
        p_tx: o.id,
        p_user: o.uid,
        p_montant: o.m,
        p_mode: o.mode,
        p_hors_ligne: o.off,
        p_ts: tsIso(o.ts)
      });
      break;
    case 'ecocup':
      r = await sb.rpc('retour_ecocup', {
        p_tx: o.id,
        p_user: o.uid,
        p_hors_ligne: o.off,
        p_ts: tsIso(o.ts)
      });
      break;
    case 'annul':
      r = await sb.rpc('annuler', { p_tx: o.ref, p_annul: o.id });
      break;
    case 'suppr':
      r = await sb.rpc('supprimer_compte', { p_user: o.uid });
      break;
    case 'role':
      r = await sb.rpc('assigner_role', { p_user: o.uid, p_role: o.role, p_mandat: o.mandat });
      break;
    case 'unrole':
      r = await sb.rpc('retirer_role', { p_user: o.uid });
      break;
    case 'lier':
      r = await sb.rpc('lier_poste_ici', { p_poste: o.uid });
      break;
    case 'delier':
      r = await sb.rpc('delier_poste', { p_poste: o.uid });
      break;
    case 'profil': {
      const v = { ...o.v, promo: o.v.promo ? parseInt(o.v.promo, 10) : null };
      r =
        o.uid === me.id
          ? await sb.rpc('maj_mon_profil', { p_surnom: v.surnom, p_tel: v.tel })
          : await sb.from('profiles').update(v).eq('id', o.uid);
      if (o.uid === me.id && isBureau() && !r.error) r = await sb.from('profiles').update(v).eq('id', o.uid);
      break;
    }
    case 'invite':
      r = await sb.functions.invoke('inviter', {
        body: { comptes: o.comptes, envoyer: o.envoyer },
        headers: { 'x-barbu-device': devTok() }
      });
      if (!r.error && r.data && r.data.erreur) r = { error: { message: r.data.erreur, code: 'x' } };
      break;
    case 'reinvite':
      r = await sb.functions.invoke('inviter', {
        body: { action: 'renvoyer', email: o.email },
        headers: { 'x-barbu-device': devTok() }
      });
      if (!r.error && r.data && r.data.erreur) r = { error: { message: r.data.erreur, code: 'x' } };
      break;
    case 'prod': {
      const sid = sidP(o.id);
      r = sid
        ? await sb.from('produits').update(o.v).eq('id', sid).select().single()
        : await sb
            .from('produits')
            .insert({ ...o.v, ordre: 999 })
            .select()
            .single();
      break;
    }
    case 'stockd': {
      const sid = sidP(o.id);
      if (!sid) return null;
      r = await sb.rpc('ajuster_stock', { p_id: sid, p_delta: o.d });
      break;
    }
    case 'dec':
      r = await sb.rpc('maj_decouvert', { p_membre: o.a, p_team: o.b });
      break;
    case 'iban':
      r = await sb.from('reglages').update({ iban: o.iban, titulaire: o.tit }).eq('id', 1);
      break;
    case 'radd':
      r = await sb.from('roles').insert({ nom: o.nom, ordre: o.ordre });
      break;
    case 'rren':
      r = await sb.from('roles').update({ nom: o.nouveau }).eq('nom', o.ancien);
      break;
    case 'rdel':
      r = await sb.from('roles').delete().eq('nom', o.nom);
      break;
    case 'vdecl':
      r = await sb.rpc('declarer_virement', { p_montant: o.m });
      break;
    case 'vok':
      r = await sb.rpc('valider_virement', { p_id: reqSid(o.lid) });
      break;
    case 'vko':
      r = await sb.rpc('refuser_virement', { p_id: reqSid(o.lid) });
      break;
    case 'vseen':
      r = await sb.rpc('notification_vue', { p_id: reqSid(o.lid) });
      break;
    case 'vcancel':
      r = await sb.rpc('annuler_virement', { p_id: o.sid });
      break;
    case 'bdeadd':
      r = await sb
        .from('virements_bde')
        .insert({ montant: o.m, date_vir: o.date, libelle: o.note, note_par: me.id })
        .select()
        .single();
      break;
    case 'bdedel':
      r = await sb.from('virements_bde').delete().eq('id', o.sid);
      break;
    case 'aff':
      r = await sb.rpc('maj_affiche', { p_affiche: o.v });
      break;
    default:
      return null;
  }
  if (r && r.error) throw r.error;
  return r ? r.data : null;
}
function onAck(o, d) {
  if (['achat', 'recharge', 'ecocup', 'annul'].includes(o.k)) {
    const t = S.tx.find(x => x.id === o.id);
    if (t) {
      t.srv = 1;
      if (t.pend) {
        delete t.pend;
        t.syncAt = Date.now();
        jMark(t.id);
      }
    }
    if (o.k === 'annul') {
      const x = S.tx.find(y => y.id === o.ref);
      if (x) x.x = 1;
    }
    const u = byId(o.uid);
    if (u && d && d.solde_apres != null && !OB.some(p => p.uid === o.uid)) u.solde = d.solde_apres;
  } else if (o.k === 'prod' && d && d.id) {
    const p = S._p.get(o.id);
    PID.set(o.id, d.id);
    SPID.set(d.id, o.id);
    if (p) p.sid = d.id;
  } else if (o.k === 'vdecl' && d) {
    const r = (S.reqs || []).find(x => x.id === o.lid);
    if (r) {
      r.sid = d.id;
      r.ref = d.reference;
    }
  } else if (o.k === 'vok' && d && d.tx_id) {
    const t =
      S.tx.find(
        x =>
          !x.srv && x.type === 'recharge' && x.via === 'virement' && x.uid === d.user_id && x.m === d.montant
      ) || null;
    if (t && !S.tx.some(x => x.id === d.tx_id)) {
      t.id = d.tx_id;
      t.srv = 1;
      SNAP && SNAP.tx.add(d.tx_id);
    }
  } else if (o.k === 'bdeadd' && d) {
    const b = (S.bde || []).find(x => x.id === o.lid);
    if (b) b.sid = d.id;
  } else if (o.k === 'lier') {
    ls.set(LIEK, '1');
    if (me && me.role !== 'poste' && o.ici !== false) {
      toast('Ordi lié : ta session se ferme, celle du poste s’ouvre.');
      setTimeout(() => logout(), 1800);
    }
  } else if (o.k === 'invite') {
    const n = (d && d.crees) || 0,
      ig = (d && d.ignores) || [];
    if (ig.length)
      toast(
        `${n} compte${n > 1 ? 's' : ''} créé${n > 1 ? 's' : ''} · ${ig.length} ignoré${ig.length > 1 ? 's' : ''} (${ig[0].raison}${ig.length > 1 ? '…' : ''})`
      );
    reloadSoon(800);
  } else if (o.k === 'reinvite') {
    toast('Mail d’activation renvoyé');
  } else if (['role', 'unrole', 'rren', 'radd', 'rdel', 'dec', 'iban'].includes(o.k)) {
  }
}
function jMark(id) {
  try {
    const L = jLoad();
    let ch = 0;
    for (const e of L)
      if (e.id === id && !e.sync) {
        e.sync = Date.now();
        ch = 1;
      }
    if (ch) jStore(L);
  } catch (e) {}
}
async function obFlush(manual) {
  if (obBusy || !sb || !me) return;
  if (offline()) {
    if (manual) toast('Toujours hors ligne : synchronisation impossible pour l’instant.');
    return;
  }
  obBusy = true;
  let done = 0,
    fail = null;
  try {
    while (OB.length) {
      const o = OB[0];
      try {
        const d = await Promise.race([
          runOp(o),
          new Promise((_, ko) =>
            setTimeout(
              () => {
                const e = new Error('délai dépassé');
                e.name = 'TypeError';
                ko(e);
              },
              o.k === 'invite' ? 140000 : 25000
            )
          )
        ]);
        OB.shift();
        obSave();
        onAck(o, d);
        done++;
      } catch (e) {
        if (isNet(e)) {
          fail = 'net';
          break;
        }
        OB.shift();
        obSave();
        fail = e;
        onReject(o, e);
      }
    }
  } finally {
    obBusy = false;
  }
  if (fail === 'net') {
    clearTimeout(obRetry);
    obRetry = setTimeout(() => obFlush(), 8000);
  }
  if (manual && !fail)
    toast(
      done
        ? `${done} opération${done > 1 ? 's' : ''} synchronisée${done > 1 ? 's' : ''}`
        : 'Rien à synchroniser.'
    );
  renderSoon();
}
const ERRFR = m => {
  m = String(m || '');
  if (/Découvert/.test(m)) return 'Découvert dépassé';
  if (/row-level security|permission denied|42501/i.test(m)) return 'Action non autorisée pour ce compte';
  if (/duplicate key/i.test(m)) return 'Ce nom existe déjà';
  if (/foreign key/i.test(m)) return 'Élément encore utilisé (ex. rôle occupé)';
  return m;
};
function onReject(o, e) {
  const lab =
    {
      achat: 'Encaissement',
      recharge: 'Recharge',
      ecocup: 'Retour Ecocup',
      annul: 'Annulation',
      suppr: 'Suppression',
      role: 'Rôle',
      unrole: 'Rôle',
      prod: 'Produit',
      invite: 'Création de compte'
    }[o.k] || 'Modification';
  toast(`${lab} refusé${/e$/.test(lab) ? 'e' : ''} par le serveur : ${ERRFR(e.message)}`);
  if (o.loc) {
    S.tx = S.tx.filter(t => t.id !== o.id);
  }
  reloadSoon(600);
}
let rlT = null;
function reloadSoon(ms = 500) {
  clearTimeout(rlT);
  rlT = setTimeout(async () => {
    if (!me || !sb || offline()) return;
    if (OB.length || NU.open || IM.open || DEL.uid) return reloadSoon(1500);
    try {
      const sel = C.sel;
      await sbLoad();
      me = byId(me.id) || me;
      if (sel && !byId(sel)) C.sel = null;
      renderSoon();
    } catch (e) {}
  }, ms);
}
