/* ---------- à l'affiche : bar, tiax, crocs ---------- */
const AFF = [
  ['bar', 'Bar', 'Pressions du moment'],
  ['tiax', 'Tiax', 'Pressions du moment'],
  ['crocs', 'Crocs', 'Goûts du moment']
];
let affOpen = false;
const pressProds = () => S.prods.filter(p => !p.del && p.on && p.cat === 'Pression');
const prodByName = n => S.prods.find(p => !p.del && norm(p.nom) === norm(n));
function affCards() {
  const LB = { bar: 'Au bar', tiax: 'À la Tiax', crocs: 'Crocs' };
  return `<div class="affl">${AFF.map(([k]) => {
    const A = S.aff?.[k] || { items: [] },
      L = A.items || [];
    return `<p><b>${LB[k]} :</b> ${L.length ? L.map(esc).join(' · ') : '<span class="affu">rien d’annoncé</span>'}${A.ts && L.length ? ` <span class="affu">· ${new Date(A.ts).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>` : ''}</p>`;
  }).join('')}</div>`;
}
function affModal() {
  return `<div class="modal" id="affmodal"><div class="card mbox wide" role="dialog" aria-modal="true" aria-labelledby="afft"><div class="hh" style="margin-bottom:6px"><h2 id="afft">À l’affiche</h2><button type="button" class="x" id="affclose" aria-label="Fermer">×</button></div>
 <p class="legend" style="margin:0 0 14px">Ce que les membres voient sur leur page « Mon compte ». Les changements sont enregistrés tout de suite.</p>
 <div class="affed">${AFF.map(([k, t, sub]) => {
   const L = S.aff?.[k]?.items || [],
     sug =
       k === 'crocs'
         ? (S.aff?.crocsHist || []).filter(n => !L.includes(n))
         : pressProds()
             .map(p => p.nom)
             .filter(n => !L.some(x => norm(x) === norm(n)));
   return `<div class="affe"><h3>${t}</h3>
 <div class="tags">${L.map((n, i) => `<span class="tg">${esc(n)}<button type="button" data-affdel="${k}|${i}" aria-label="Retirer ${esc(n)}">×</button></span>`).join('') || '<span class="legend">Vide</span>'}</div>
 ${k === 'crocs' ? `<form class="affadd" data-affk="${k}"><input name="n" maxlength="40" placeholder="Ex. Chèvre-miel" aria-label="Ajouter à ${t}" list="dl-${k}" autocomplete="off"><datalist id="dl-${k}">${sug.map(n => `<option value="${esc(n)}">`).join('')}</datalist><button class="btn sm acc">Ajouter</button></form>` : sug.length ? `<form class="affadd" data-affk="${k}"><select name="n" aria-label="Ajouter une pression à ${t}"><option value="">Choisir une pression…</option>${sug.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select><button class="btn sm acc">Ajouter</button></form>` : '<p class="legend" style="margin:0">Toutes les pressions sont déjà ajoutées.</p>'}
 ${
   sug.length
     ? `<div class="sugg">${sug
         .slice(0, 8)
         .map(n => `<button type="button" class="chip" data-affadd="${k}|${esc(n)}">+ ${esc(n)}</button>`)
         .join('')}</div>`
     : ''
 }
 ${L.length ? `<button type="button" class="link" data-affclr="${k}">Tout retirer</button>` : ''}</div>`;
 }).join('')}</div></div></div>`;
}
function affSet(k, fn) {
  S.aff = S.aff || {};
  const A = (S.aff[k] = S.aff[k] || { items: [] });
  fn(A.items);
  A.ts = Date.now();
  save();
  render();
}
function affAdd(k, n) {
  n = String(n || '')
    .trim()
    .slice(0, 40);
  if (!n) return;
  if (k !== 'crocs') {
    const p = pressProds().find(p => norm(p.nom) === norm(n));
    if (!p) return toast('Seules les pressions peuvent être à l’affiche');
    n = p.nom;
  }
  affSet(k, L => {
    if (!L.some(x => norm(x) === norm(n))) L.push(n);
  });
  if (k === 'crocs') {
    const H = (S.aff.crocsHist = S.aff.crocsHist || []);
    if (!H.some(x => norm(x) === norm(n))) {
      H.push(n);
      if (H.length > 20) H.shift();
      save();
    }
  }
}
function subnav() {
  return asAdmin
    ? `<nav class="subnav" aria-label="Mon espace">${[
        ['compte', 'Mon compte'],
        ['paiements', 'Mes paiements'],
        ['carte', 'Carte']
      ]
        .map(
          ([k, l]) =>
            `<a href="#${k}" class="${view === k ? 'on' : ''}">${l}${k === 'paiements' && unseenReqs().length ? ` <span class="tbadge">${unseenReqs().length}</span>` : ''}</a>`
        )
        .join('')}</nav>`
    : '';
}
function carteHTML() {
  return `${subnav()}<div class="ph"><div><h1>Carte</h1><p>Tous les prix du bar.</p></div></div>
 <div class="carte">${CATS.filter(c => c !== 'Barbu' || seesBarbu())
   .map(c => {
     const L = S.prods.filter(p => p.on && !p.del && p.cat === c);
     return L.length
       ? `<section class="card"><h2>${c}</h2><table><tbody>${L.map(p => `<tr><td>${esc(p.nom)}${fmtTxt(p) ? ` <span class="cl">${esc(fmtTxt(p))}</span>` : ''}</td><td class="n">${eur(p.prix)}</td></tr>`).join('')}</tbody></table></section>`
       : '';
   })
   .join('')}</div>`;
}
