// Faux client Supabase pour les tests (aucun réseau)
(function(){
const ME='11111111-1111-4111-8111-111111111111';
const now=new Date().toISOString();
const P=(id,n,prenom,nom,solde,extra={})=>({id,numero:n,type:'membre',prenom,nom,surnom:null,email:prenom.toLowerCase()+'.'+nom.toLowerCase()+'@ex.fr',tel:null,promo:2027,solde,invite_le:null,invite_par:null,active_le:now,supprime_le:null,supprime_par:null,cree_le:now,...extra});
const DB={
 profiles:[P(ME,1,'Hugues','Martens',0),P('22222222-2222-4222-8222-222222222222',2,'Alice','Durand',2000),P('33333333-3333-4333-8333-333333333333',3,'Bob','Petit',500),P('44444444-4444-4444-8444-444444444444',4,'Chloe','Roux',0,{active_le:null})],
 membres_org:[{user_id:ME,role:'Président',mandat:'2026-2027',depuis:now,par:null}],
 roles:[{nom:'Président',ordre:1,bureau:true},{nom:'Vice-président',ordre:2,bureau:true},{nom:'Trésorier',ordre:3,bureau:true},{nom:'Respo Bière',ordre:4,bureau:false}],
 produits:[
  {id:5,nom:'Calibre 8',cat:'Pression',cl:50,prix:400,stock:null,dispo:true,ecocup:false,ordre:5,supprime:false,qte:null},
  {id:13,nom:'Bush',cat:'Bière',cl:33,prix:300,stock:null,dispo:true,ecocup:false,ordre:13,supprime:false,qte:null},
  {id:45,nom:'Cola',cat:'Soft',cl:33,prix:130,stock:null,dispo:true,ecocup:false,ordre:45,supprime:false,qte:null},
  {id:49,nom:'Croc',cat:'Crocs',cl:null,prix:100,stock:null,dispo:true,ecocup:false,ordre:49,supprime:false,qte:1},
  {id:51,nom:'Consigne Ecocup',cat:'Autres',cl:null,prix:100,stock:null,dispo:true,ecocup:true,ordre:51,supprime:false,qte:null}],
 reglages:[{id:1,decouvert_membre:1000,decouvert_team:5000,titulaire:'BDE',iban:null,recharge_max:50000,ecocup_heure_reset:6,affiche:{bar:[],tiax:[],crocs:[]},affiche_maj:null}],
 transactions:[],virements:[],virements_bde:[]};
window.__mock={DB,calls:[],mode:'ok',delay:200}; // mode: ok | down (réseau coupé) | hang (le serveur ne répond pas)
const M=window.__mock;
const net=()=>M.mode==='down'?Promise.reject(new TypeError('Load failed')):M.mode==='hang'?new Promise(()=>{}):new Promise(r=>setTimeout(r,M.delay));
function q(table){let rows=()=>DB[table]||[],single=false,upd=null,flt=[];const b={
 select(){return b},order(){return b},gte(){return b},range(a,z){const r=rows;rows=()=>r().slice(a,z+1);return b},in(){return b},
 eq(k,v){flt.push(x=>x[k]==v);return b},single(){single=true;return b},maybeSingle(){single=true;return b},
 update(v){upd=v;return b},insert(v){(DB[table]=DB[table]||[]).push(...[].concat(v));upd={};return b},delete(){upd={};return b},
 then(ok,ko){return net().then(()=>{M.calls.push({t:table,upd});let d=rows().filter(x=>flt.every(f=>f(x)));if(upd)d.forEach(x=>Object.assign(x,upd));return{data:single?d[0]||null:d,error:null}}).then(ok,ko)}};return b}
const solde=id=>DB.profiles.find(p=>p.id===id);
const RPC={est_team:()=>true,est_bureau:()=>true,postes_etat:()=>[],
 encaisser:a=>{const p=solde(a.p_user);const m=a.p_articles.reduce((s,x)=>s+x.q*(DB.produits.find(y=>y.id===x.id)||{prix:0}).prix,0);if(DB.transactions.some(t=>t.id===a.p_tx))return DB.transactions.find(t=>t.id===a.p_tx);p.solde-=m;const t={id:a.p_tx,ts:a.p_ts||now,user_id:a.p_user,type:'achat',montant:-m,articles:a.p_articles,solde_apres:p.solde};DB.transactions.push(t);return t},
 recharger:a=>{const p=solde(a.p_user);if(DB.transactions.some(t=>t.id===a.p_tx))return DB.transactions.find(t=>t.id===a.p_tx);p.solde+=a.p_montant;const t={id:a.p_tx,ts:now,user_id:a.p_user,type:'recharge',montant:a.p_montant,solde_apres:p.solde};DB.transactions.push(t);return t},
 retour_ecocup:a=>{const p=solde(a.p_user);p.solde+=100;const t={id:a.p_tx,ts:now,user_id:a.p_user,type:'ecocup',montant:100,solde_apres:p.solde};DB.transactions.push(t);return t},
 annuler:a=>{const o=DB.transactions.find(t=>t.id===a.p_tx);const p=solde(o.user_id);p.solde-=o.montant;o.annulee=true;const t={id:a.p_annul,ts:now,user_id:o.user_id,type:'annulation',montant:-o.montant,annule_tx:o.id,solde_apres:p.solde};DB.transactions.push(t);return t},
 supprimer_compte:a=>{solde(a.p_user).supprime_le=now;return null}};
const chan={on(){return chan},subscribe(){return chan},unsubscribe(){}};
window.supabase={createClient(){return{
 from:q,
 rpc(n,a){M.calls.push({rpc:n,a});return net().then(()=>{const f=RPC[n];return f?{data:f(a||{}),error:null}:{data:null,error:null}})},
 channel(){return chan},removeChannel(){},
 functions:{invoke(n,o){M.calls.push({fn:n,o});return net().then(()=>({data:{crees:0,ignores:[]},error:null}))}},
 auth:{getSession:async()=>({data:{session:{user:{id:ME,email:'h@ex.fr'},access_token:'x'}}}),onAuthStateChange(){return{data:{subscription:{unsubscribe(){}}}}},signOut:async()=>({}),getUser:async()=>({data:{user:{id:ME}}})}}}};
})();
