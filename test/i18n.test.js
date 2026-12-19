"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {translate}=require("../i18n");
const {PHRASES}=require("../lib/market");
const read=path=>fs.readFileSync(require.resolve("../"+path),"utf8");
const shared=new Set(["LE PETIT VINGTIÈME","PETIT VINGTIÈME","Le Petit Vingtième","Le Petit Vingtième — Collection","Administration — Petit Vingtième","Administration","Suggestions","Page 1","🇫🇷 Français","🇬🇧 English","FR","EN","English","Français"]);

test("every static public and admin interface label is available in English",()=>{
 for(const page of ["index.html","admin.html"]){
  const html=read(page).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,"");
  const values=[...html.matchAll(/>([^<>]+)</g)].map(m=>m[1].trim());
  for(const m of html.matchAll(/(?:aria-label|alt|placeholder|title)="([^"]+)"/g))values.push(m[1]);
  const missing=values.filter(x=>/\p{L}/u.test(x)&&!shared.has(x)&&translate(x,"en")===x);
  assert.deepEqual([...new Set(missing)],[],page);
 }
});

test("market status, cover, condition, messages and confirmations are translated",()=>{
 const examples={
  "Vendeur / Acheteur":"Seller / Buyer","Vendre":"Sell","En vente / réservé":"For sale / reserved",
  "Vendu":"Sold","Réservé":"Reserved","Marquer vendu":"Mark as sold",
  "Supprimer l’annonce":"Remove listing","Mettre en vente — N° 51 · 1938":"List for sale — No. 51 · 1938",
  "Couverture d’archive : N° 51 · 1938":"Archive cover: No. 51 · 1938",
  "9 étoiles sur 10":"9 out of 10 stars","9 sur 10":"9 out of 10",
  "État : 9/10 · Journal de collection":"Condition: 9/10 · Collectible newspaper",
  "État déclaré par le vendeur : 9/10.":"Condition stated by the seller: 9/10.",
  "Vente · Acceptée · 9/10":"Sale · Accepted · 9/10","Achat · Terminée · 9/10":"Purchase · Completed · 9/10",
  "Réserver ce numéro pour cette demande ? Aucun paiement ne sera effectué.":"Reserve this issue for this request? No payment will be made.",
  "1 234,50 €":"€1,234.50","Connecté : Vendeur":"Signed in: Vendeur"
 };
 for(const [fr,en] of Object.entries(examples)){
  assert.equal(translate(fr,"en"),en);
  assert.equal(translate(fr,"fr"),fr);
 }
 for(const phrase of Object.values(PHRASES))assert.notEqual(translate(phrase,"en"),phrase);
});

test("all collection and marketplace API validation errors have an English version",()=>{
 for(const path of ["lib/market.js","lib/collection.js","server.js","account-drafts.js"]){
  const source=read(path);
  const errors=[...source.matchAll(/(?:error:\s*|fail\(\d+,\s*|new Error\()"([^"]+)"/g)].map(m=>m[1]).filter(x=>!x.endsWith("("));
  for(const error of errors)assert.notEqual(translate(error,"en"),error,path+": "+error);
 }
});

test("changing language restores original text, leaves personal names untouched, translates new content and native dialogs",()=>{
 const source=read("i18n.js"),labels=[],attrs=[],buttons=[],events={},saved={},dialogs=[];
 function text(value,protectedText=false){const n={nodeValue:value,parentElement:{closest:()=>protectedText}};labels.push(n);return n;}
 function element(title){const a={title};const e={closest:()=>false,hasAttribute:k=>k in a,getAttribute:k=>a[k],setAttribute:(k,v)=>a[k]=v};attrs.push(e);return e;}
 for(const lang of ["fr","en"])buttons.push({dataset:{pvLang:lang},style:{},setAttribute(){},addEventListener:(name,fn)=>events[lang]=fn});
 const sell=text("Vendre"),username=text("Vendeur",true),cover=element("Couverture d’archive : N° 51 · 1938");
 let refresh;
 const document={readyState:"complete",documentElement:{},body:{},createTreeWalker(){let i=0;return{nextNode:()=>labels[i++]||null};},querySelectorAll:s=>s==="[data-pv-lang]"?buttons:s==="title"?[]:attrs};
 const window={document,NodeFilter:{SHOW_TEXT:4},localStorage:{getItem:k=>saved[k],setItem:(k,v)=>saved[k]=v},addEventListener(){},confirm:s=>{dialogs.push(s);return true;},alert:s=>dialogs.push(s),prompt:s=>s};
 function MutationObserver(fn){refresh=fn;this.observe=()=>{};this.disconnect=()=>{};}
 vm.runInNewContext(source,{window,MutationObserver});
 events.en();assert.equal(document.documentElement.lang,"en");
 assert.equal(sell.nodeValue,"Sell");assert.equal(username.nodeValue,"Vendeur");
 assert.equal(cover.getAttribute("title"),"Archive cover: No. 51 · 1938");
 const listing=text("Annonce publiée.");refresh();assert.equal(listing.nodeValue,"Listing published.");
 window.PVLanguage.confirm("Fermer cette demande ?");assert.equal(dialogs[0],"Close this request?");
 events.fr();assert.equal(sell.nodeValue,"Vendre");assert.equal(listing.nodeValue,"Annonce publiée.");
 assert.equal(cover.getAttribute("title"),"Couverture d’archive : N° 51 · 1938");
 assert.equal(saved["pv-interface-language"],"fr");
});
