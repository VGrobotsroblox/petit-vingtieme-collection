/* Brouillons locaux isolés par compte. Aucun jeton ni mot de passe n'est enregistré ici. */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 else root.PVAccountDrafts=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 function canonical(value){
  if(Array.isArray(value))return value.map(canonical);
  if(value&&typeof value==="object")return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
  return value;
 }
 function snapshot(owned,details){return JSON.parse(JSON.stringify({owned_issues:owned,issue_details:details}));}
 function signature(value){return JSON.stringify(canonical(value));}
 function valid(value){return !!value&&Array.isArray(value.owned_issues)&&!!value.issue_details&&typeof value.issue_details==="object"&&!Array.isArray(value.issue_details);}
 function accountKey(id){return "pv-account-draft:"+String(id||"unidentified");}
 function recoveryPrefix(id){return "pv-account-recovery:"+String(id||"unidentified")+":";}
 function read(storage,id){
  try{const item=JSON.parse(storage.getItem(accountKey(id))||"null");return item&&valid(item.snapshot)?item:null;}catch{return null;}
 }
 function save(storage,id,current,base){
  if(!valid(current))throw new Error("Copie locale invalide.");
  storage.setItem(accountKey(id),JSON.stringify({snapshot:current,base:base||null,created_at:new Date().toISOString()}));
 }
 function clear(storage,id){storage.removeItem(accountKey(id));}
 function archive(storage,id,item){
  if(!item||!valid(item.snapshot))return;
  const prefix=recoveryPrefix(id),json=JSON.stringify(item);
  for(let i=0;i<storage.length;i++){
   const k=storage.key(i);if(k&&k.startsWith(prefix)&&storage.getItem(k)===json)return;
  }
  let key=prefix+Date.now(),suffix=0;
  while(storage.getItem(key)!==null)key=prefix+Date.now()+"-"+(++suffix);
  storage.setItem(key,json);
 }
 function recoveries(storage,id){
  const result=[],prefix=recoveryPrefix(id);
  for(let i=0;i<storage.length;i++){
   const key=storage.key(i);if(!key||!key.startsWith(prefix))continue;
   try{const value=JSON.parse(storage.getItem(key));if(value&&valid(value.snapshot))result.push(value);}catch{}
  }
  return result.sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
 }
 function reconcile(draft,server,frozen){
  if(!draft||!valid(draft.snapshot))return "none";
  if(signature(draft.snapshot)===signature(server))return "matched";
  if(!frozen&&draft.base&&signature(draft.base)===signature(server))return "retry";
  return "archive";
 }
 return {snapshot,signature,valid,read,save,clear,archive,recoveries,reconcile};
});
