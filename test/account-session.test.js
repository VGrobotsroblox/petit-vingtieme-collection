"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const drafts=require("../account-drafts");
function storage(){
 const m=new Map();
 return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size;}};
}
test("les brouillons sont séparés par compte et les conflits préservent les deux versions",()=>{
 const st=storage(),base=drafts.snapshot(["1938-51"],{}),local=drafts.snapshot(["1938-51","1939-01"],{});
 drafts.save(st,"12",local,base);
 assert.equal(drafts.read(st,"13"),null);
 assert.equal(drafts.reconcile(drafts.read(st,"12"),base,false),"retry");
 assert.equal(drafts.reconcile(drafts.read(st,"12"),base,true),"archive");
 assert.equal(drafts.reconcile(drafts.read(st,"12"),local,false),"matched");
 const remote=drafts.snapshot(["1940-01"],{});
 assert.equal(drafts.reconcile(drafts.read(st,"12"),remote,false),"archive");
 drafts.archive(st,"12",drafts.read(st,"12"));drafts.clear(st,"12");
 assert.deepEqual(drafts.recoveries(st,"12")[0].snapshot,local);
 assert.equal(drafts.recoveries(st,"13").length,0);
});
function fixture({frozen=false,failSave=false,failLogout=false}={}){
 const html=fs.readFileSync(require.resolve("../index.html"),"utf8");
 const code=html.slice(html.indexOf("/* Comptes utilisateurs — API distante */"),html.indexOf("/* Préférence d'affichage clair/sombre */"));
 const localStorage=storage(),nodes=new Map(),calls=[];
 localStorage.setItem("pv-account-token","test-token");localStorage.setItem("pv-account-user-id","7");
 const $=id=>{if(!nodes.has(id))nodes.set(id,{textContent:"",value:"",hidden:false,disabled:false,firstChild:{textContent:""},events:{},addEventListener(name,fn){this.events[name]=fn;}});return nodes.get(id);};
 const result=(data,status=200)=>({ok:status<400,status,json:async()=>data});
 const server={owned_issues:["1938-51"],issue_details:{},collection_frozen:frozen};
 const context=vm.createContext({PVAccountDrafts:drafts,localStorage,$,ownedIssues:["1938-51"],issueDetails:{},
  renderOwned(){},renderPage(){},renderInfo(){},updateOwnedCount(){},console:{warn(){}},AbortSignal,setTimeout,
  window:{dispatchEvent(){}},Event,alert(){},confirm(){return true;},fetch:async(url,options)=>{
   const path=url.split(".com")[1];calls.push([path,options.method||"GET"]);
   if(path==="/api/me")return result({user:{id:"7",username:"test",collection_frozen:frozen}});
   if(path==="/api/collection"&&options.method==="PUT")return failSave||frozen?result({error:"Les modifications de cette collection sont temporairement bloquées."},403):result({ok:true});
   if(path==="/api/collection")return result(server);
   if(path==="/api/logout"){if(failLogout)throw Error("offline");return result({ok:true});}
   throw Error(path);
  }});
 vm.runInContext(code,context);
 return {context,localStorage,calls,$,ready:async()=>{for(let i=0;i<20;i++){if(vm.runInContext("accountReady",context))return;await new Promise(r=>setImmediate(r));}throw Error("Chargement incomplet");}};
}
test("une collection verrouillée se déconnecte sans tenter de réécrire ses données",async()=>{
 const x=fixture({frozen:true});await x.ready();
 await x.$("accountLogout").events.click();
 assert.equal(x.localStorage.getItem("pv-account-token"),null);
 assert.equal(x.calls.filter(([p,m])=>p==="/api/collection"&&m==="PUT").length,0);
 assert.equal(x.calls.filter(([p])=>p==="/api/logout").length,1);
 assert.equal(x.localStorage.getItem("pv-owned-issues"),"[]");
});
test("si la sauvegarde et le serveur de déconnexion sont indisponibles, la copie reste isolée et la session locale est fermée",async()=>{
 const x=fixture({failSave:true,failLogout:true});await x.ready();
 vm.runInContext('ownedIssues.push("1939-01")',x.context);
 await vm.runInContext("scheduleAccountSync().catch(()=>{})",x.context);
 await x.$("accountLogout").events.click();
 assert.equal(x.localStorage.getItem("pv-account-token"),null);
 assert.equal(x.localStorage.getItem("pv-owned-issues"),"[]");
 assert.deepEqual(drafts.read(x.localStorage,"7").snapshot.owned_issues,["1938-51","1939-01"]);
 assert.equal(drafts.read(x.localStorage,"8"),null);
});
