/* ---------- stocks ---------- */
function soldMap(days) {
  const t0 = startDay() - (days - 1) * DAY,
    M = new Map();
  for (const t of S.tx)
    if (t.type === 'achat' && !t.x && t.ts >= t0)
      for (const [pid, q, pr] of t.it) {
        const o = M.get(pid) || { q: 0, ca: 0 };
        o.q += q;
        o.ca += q * pr;
        M.set(pid, o);
      }
  return M;
}
function prodForm() {
  const p =
    editP === 'new'
      ? { nom: '', cat: stCat || 'Bière', prix: '', stock: 0, seuil: 10, u: 'u', dose: 1, on: 1 }
      : S._p.get(editP);
  return `<form class="card form" id="pf"><h2 style="grid-column:1/-1">${editP === 'new' ? 'Nouveau produit' : 'Modifier ' + esc(p.nom)}</h2>
 <label>Nom<input name="nom" value="${esc(p.nom)}" required></label>
 <label>Catégorie<select name="cat">${CATS.map(c => `<option ${p.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
 <label>Prix (€)<input name="prix" inputmode="decimal" value="${p.prix === '' ? '' : (p.prix / 100).toFixed(2).replace('.', ',')}" required></label>
 ${(() => {
   const inf = editP === 'new' || unl(p);
   return `<label data-stk ${inf ? 'hidden' : ''}>${editP === 'new' ? 'Stock initial' : 'Stock actuel'} (unités)<input name="stock" inputmode="numeric" value="${editP === 'new' || unl(p) ? '' : p.stock}" placeholder="ex. 24"></label>`;
 })()}
 <label data-f="cl" ${hasF(p.cat, 'cl') ? '' : 'hidden'}>Format en cl<input name="cl" inputmode="decimal" value="${p.cl ?? ''}" placeholder="ex. 33"></label>
 <label data-f="qte" ${hasF(p.cat, 'qte') ? '' : 'hidden'}>Quantité<input name="qte" inputmode="numeric" value="${p.qte ?? ''}" placeholder="ex. 2 pour un double croc"></label>
 <div class="pf-foot"><label class="chk"><input type="checkbox" name="unl" ${editP === 'new' || unl(p) ? 'checked' : ''}> Stock illimité (∞)</label><label class="chk"><input type="checkbox" name="on" ${p.on ? 'checked' : ''}> En vente</label>
 <span class="pf-btns"><button type="button" class="btn sm ghost" id="pcancel">Annuler</button><button class="btn sm acc parrow" aria-label="Enregistrer" title="Enregistrer">→</button></span></div></form>`;
}
function saveProd(f) {
  const g = k => String(new FormData(f).get(k) ?? '').trim(),
    num = k => parseFloat(g(k).replace(',', '.'));
  const prix = parseEur(g('prix'));
  if (!g('nom') || !(prix > 0)) return toast('Nom et prix obligatoires.');
  const cat = g('cat');
  if (hasF(cat, 'cl') && !(num('cl') > 0))
    return toast('Le format (en cl) est obligatoire pour cette catégorie.');
  if (hasF(cat, 'qte') && !(num('qte') >= 1))
    return toast('La quantité est obligatoire pour cette catégorie.');
  const o = {
    nom: g('nom'),
    cat,
    prix,
    cl: hasF(cat, 'cl') && num('cl') > 0 ? num('cl') : undefined,
    qte: hasF(cat, 'qte') && num('qte') > 0 ? Math.round(num('qte')) : undefined,
    u: 'u',
    dose: 1,
    seuil: 0,
    on: new FormData(f).get('on') ? 1 : 0
  };
  const ul = !!new FormData(f).get('unl'),
    sq = num('stock');
  if (!ul && !(Number.isInteger(sq) && sq >= 0))
    return toast('Indique la quantité en stock (nombre entier, 0 ou plus).');
  if (editP === 'new') {
    const id = 'pn' + uuid().slice(0, 8);
    S.prods.push({ id, ...o, stock: ul ? null : sq });
  } else {
    const p = S._p.get(editP),
      old = p.stock;
    Object.assign(p, o);
    p.stock = ul ? null : sq;
    if (p.stock !== old) p._sa = 1;
    if (!ul && old != null && sq !== old)
      S.moves.push({
        id: nid('m'),
        ts: Date.now(),
        pid: p.id,
        d: r1(sq - old),
        motif: sq > old ? 'Réappro' : 'Correction',
        by: me.id
      });
  }
  editP = null;
  idx();
  save();
  render();
  toast('Produit enregistré');
}
let stFOpen = false,
  smOpen = null;
function stocksHTML() {
  const sold = soldMap(30),
    low = S.prods.filter(p => p.on && isLow(p));
  return `<div class="ph"><div><h1>Stocks</h1></div><div class="inl" style="gap:8px"><span class="fwrap"><button class="btn ghost fbtn ${stCat ? 'on' : ''}" id="stfilt" aria-haspopup="menu" aria-expanded="${stFOpen}"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg>${stCat ? esc(stCat) : 'Filtre'}<span class="car" aria-hidden="true">▾</span></button>${
    stFOpen
      ? `<div class="fmenu" role="menu">${['', ...CATS]
          .map(c => {
            const n = S.prods.filter(p => !p.del && (!c || p.cat === c)).length;
            return `<button type="button" role="menuitemradio" aria-checked="${stCat === c}" class="${stCat === c ? 'on' : ''}" data-scat="${c}"><span>${c || 'Tout'}</span><small>${n}</small></button>`;
          })
          .join('')}</div>`
      : ''
  }</span><button class="btn ghost" id="affopen">À l’affiche</button><button class="btn acc" id="newp">Nouveau produit</button></div></div>
 ${low.length ? `<div class="alert">${low.length} produit${low.length > 1 ? 's' : ''} sous le seuil d’alerte : ${low.map(p => esc(p.nom)).join(', ')}</div>` : ''}
 ${editP !== null ? prodForm() : ''}
 <div class="card"><table class="stack t-stock"><thead><tr><th>Produit</th><th>Catégorie</th><th class="n">Prix</th><th class="n">Vendus 30 j</th><th class="c">Dispo</th><th></th><th></th><th class="smore"></th></tr></thead><tbody>
 ${S.prods
   .filter(p => !p.del && (!stCat || p.cat === stCat))
   .map(
     p =>
       `<tr class="${p.on ? '' : 'off'}"><td><b>${esc(p.nom)}</b>${fmtTxt(p) ? ` <span class="cl">${esc(fmtTxt(p))}</span>` : ''}${p.on ? '' : ' <span class="tag">retiré</span>'}</td><td>${esc(p.cat)}</td><td class="n">${eur(p.prix)}</td><td class="n">${sold.get(p.id)?.q || 0}</td><td class="c"><input type="checkbox" class="dispo" data-on="${p.id}" ${p.on ? 'checked' : ''} aria-label="${esc(p.nom)} disponible" title="Disponible à la vente"></td><td class="act"><button class="btn sm plain pedit" data-editp="${p.id}" aria-label="Modifier ${esc(p.nom)}" title="Modifier">Edit</button></td><td class="act">${p.id === ECO ? '' : `<button class="btn sm ${armed === 'pd' + p.id ? 'warn' : 'plain pdx'}" data-pdel="${p.id}" aria-label="Supprimer ${esc(p.nom)}" title="Supprimer">${armed === 'pd' + p.id ? 'Confirmer' : '✕'}</button>`}</td><td class="smore"><span class="fwrap"><button type="button" class="btn sm plain smbtn" data-smore="${p.id}" aria-haspopup="menu" aria-expanded="${smOpen === p.id}" aria-label="Actions pour ${esc(p.nom)}">▾</button>${smOpen === p.id ? `<div class="fmenu smenu" role="menu"><button type="button" role="menuitemcheckbox" aria-checked="${!!p.on}" class="${p.on ? 'on' : ''}" data-ton="${p.id}"><span>Disponible</span></button><button type="button" role="menuitem" data-editp="${p.id}"><span>Modifier</span></button>${p.id === ECO ? '' : `<button type="button" role="menuitem" class="bad" data-pdel="${p.id}"><span>${armed === 'pd' + p.id ? 'Confirmer la suppression' : 'Supprimer'}</span></button>`}</div>` : ''}</span></td></tr>`
   )
   .join('')}
 </tbody></table></div>
`;
}
function restock(pid) {
  const inp = document.querySelector(`[data-rq="${pid}"]`),
    d = parseFloat(String(inp.value).replace(',', '.'));
  if (!d) return toast('Indique une quantité (négative pour une perte).');
  const p = S._p.get(pid);
  if (unl(p)) return;
  p.stock = r1(p.stock + d);
  p._sd = (p._sd || 0) + d;
  S.moves.push({
    id: nid('m'),
    ts: Date.now(),
    pid,
    d,
    motif: d > 0 ? 'Réappro' : 'Perte / casse',
    by: me.id
  });
  save();
  render();
  toast(`${p.nom} : stock ${qty(p, p.stock)}`);
}
