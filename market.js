/* Marketplace — aucun paiement ni partage de coordonnées personnelles. */
(() => {
  const roleChoice=$("marketRoleChoice"), modal=$("marketModal"), content=$("marketModalContent");
  const viewIds=["marketSell","marketBuy","marketRequests"];
  let role="", page=1, more=false, generation=0, chatTimer=null, activeChat=null, chatBusy=false;
  const labels={available:"En vente",reserved:"Réservé",withdrawn:"Retiré",sold:"Vendu",pending:"En attente",accepted:"Acceptée",declined:"Refusée",cancelled:"Annulée",completed:"Terminée"};
  const euro=cents=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(cents/100);
  const title=key=>{const [year,num]=String(key).split("-");return "N° "+num+" · "+year;};
  const node=(name,txt,cls)=>{const e=document.createElement(name);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
  const button=(txt,fn,secondary=false)=>{const b=node("button",txt,secondary?"secondary":"");b.type="button";b.onclick=fn;return b;};
  const status=(id,msg)=>{$(id).textContent=msg||"";};
  const active=view=>!$(view).classList.contains("hidden");
  const api=(path,method="GET",body)=>accountRequest("/api/market"+path,{method,...(body===undefined?{}:{body:JSON.stringify(body)})});
  function requireAccount(){if(accountToken)return true;openAccount();return false;}
  function cover(key){const img=node("img");img.alt="Couverture d’archive : "+title(key);img.loading="lazy";if(Object.hasOwn(issueImages,key))img.src=issueImages[key];return img;}
  function stars(n){const e=node("span","★".repeat(n)+"☆".repeat(10-n),"market-stars");e.setAttribute("aria-label",n+" étoiles sur 10");return e;}
  function card(key){const el=node("article",undefined,"market-card");el.append(cover(key),node("strong",title(key)));return el;}
  function setRole(next){
    role=next;document.body.classList.toggle("market-seller-mode",next==="seller");
    document.querySelectorAll('nav button[data-view="collection"],nav button[data-view="info"],nav button[data-view="owned"]').forEach(b=>b.hidden=next==="seller");
    $("marketSellNav").hidden=next!=="seller";$("marketBuyNav").hidden=next!=="buyer";
    $("openBook").textContent=next==="seller"?"Vendre un numéro →":"Ouvrir ma collection →";
    $("openBook").onclick=()=>showView(next==="seller"?"marketSell":"collection");
  }
  function choose(next){
    setRole(next);roleChoice.hidden=true;
    $("marketRole").textContent=next==="seller"?"Espace vendeur · Changer":"Espace acheteur · Changer";
    showView(next==="seller"?"marketSell":"marketBuy");
  }
  $("marketRole").onclick=()=>{roleChoice.hidden=false;$("marketChooseSeller").focus();};
  $("marketChooseSeller").onclick=()=>choose("seller");
  $("marketChooseBuyer").onclick=()=>choose("buyer");
  $("marketChooseCollection").onclick=()=>{setRole("");$("marketRole").textContent="Vendeur / Acheteur";roleChoice.hidden=true;showView("home");};
  // Le choix apparaît après le menu téléphone/ordinateur déjà présent.
  document.querySelectorAll("[data-layout-choice]").forEach(b=>b.addEventListener("click",()=>{if(!role){roleChoice.hidden=false;$("marketChooseSeller").focus();}}));
  function closeModal(){activeChat=null;clearInterval(chatTimer);chatTimer=null;modal.hidden=true;content.replaceChildren();}
  function openModal(heading){closeModal();$("marketModalTitle").textContent=heading;modal.hidden=false;$("marketModalClose").focus();}
  $("marketModalClose").onclick=closeModal;modal.addEventListener("click",e=>{if(e.target===modal)closeModal();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!modal.hidden)closeModal();});
  function notifyError(el,e){el.textContent=e.message||"Action impossible.";}
  function sellerCatalog(year){
    return pages.filter(p=>!year||String(p.year)===year).flatMap(p=>Array.from({length:p.count},(_,i)=>p.year+"-"+String(p.year===1929?i+10:i+1).padStart(2,"0")));
  }
  async function sellView(){
    const gen=++generation,token=accountToken,grid=$("marketOwnedGrid");
    grid.replaceChildren();$("marketSellerAccount").hidden=!!token;status("marketSellStatus","");
    let listings=[];
    if(token){
      status("marketSellStatus","Chargement des annonces…");
      try{const data=await api("/mine");listings=data.listings;}
      catch(e){if(gen===generation)status("marketSellStatus",e.message);return;}
      if(gen!==generation||token!==accountToken||!active("marketSell"))return;
      status("marketSellStatus","");
    }
    const byIssue=new Map(listings.map(l=>[l.issue_key,l]));
    const fragment=document.createDocumentFragment();
    for(const key of sellerCatalog($("marketSellYear").value)){
      const c=card(key),l=byIssue.get(key);
      if(l){
        const inProgress=["available","reserved"].includes(l.status);
        c.classList.add(inProgress?"market-in-progress":"market-sold");
        c.append(node("strong",labels[l.status],"market-listing-status"),node("span",euro(l.price_cents),"market-price"),stars(l.condition),node("small","État : "+l.condition+"/10"));
        if(inProgress)c.append(button("Marquer vendu",()=>changeListing(l,"sold")));
        else c.append(button("Vendre un autre exemplaire",()=>sellDialog(key)));
        c.append(button("Supprimer l’annonce",()=>changeListing(l,"delete"),true));
      }else c.append(button("Vendre",()=>sellDialog(key)));
      fragment.append(c);
    }
    grid.append(fragment);
  }
  async function changeListing(l,action){
    if(!PVLanguage.confirm(action==="delete"?"Supprimer cette annonce ? Elle ne sera plus visible et les demandes ouvertes seront annulées. Ton numéro restera dans ta collection.":"Confirmer que la vente est déjà terminée ? Cela ne réalise aucun paiement et ne modifie pas ta collection."))return;
    try{await api("/listings/"+l.id,"PATCH",{action});await sellView();status("marketSellStatus",action==="delete"?"Annonce supprimée.":"Exemplaire marqué comme vendu.");}catch(e){status("marketSellStatus",e.message);}
  }
  function sellDialog(key){
    if(!requireAccount())return;openModal("Mettre en vente — "+title(key));
    const form=node("form",undefined,"market-form"),priceLabel=node("label","Prix demandé (€)"),price=node("input");
    price.type="number";price.min="0.01";price.max="1000000";price.step="0.01";price.required=true;price.inputMode="decimal";priceLabel.append(price);
    const legend=node("div","État de l’exemplaire (1 à 10 étoiles)"),rating=node("div",undefined,"market-rating"),ratingText=node("p","Choisis une note.");
    rating.setAttribute("role","radiogroup");rating.setAttribute("aria-label","État de l’exemplaire");
    let condition=0;
    for(let i=1;i<=10;i++){const l=node("label"),r=node("input"),star=node("span","☆");r.type="radio";r.name="condition";r.value=i;r.required=true;r.setAttribute("aria-label",i+" sur 10");r.onchange=()=>{condition=i;[...rating.querySelectorAll("span")].forEach((x,j)=>x.textContent=j<i?"★":"☆");ratingText.textContent=i+" / 10";};l.append(r,star);rating.append(l);}
    const msg=node("p","","market-status"),submit=node("button","Publier l’annonce");submit.type="submit";
    form.append(priceLabel,legend,rating,ratingText,node("p","En publiant, tu confirmes posséder cet exemplaire. La couverture affichée vient des archives. Ta collection personnelle ne sera pas modifiée.","market-note"),submit,msg);
    form.onsubmit=async e=>{e.preventDefault();if(!condition)return;const value=Math.round(Number(price.value)*100);
      submit.disabled=true;msg.textContent="Publication…";
      try{if(accountSyncPromise)await accountSyncPromise.catch(()=>{});await api("/listings","POST",{issue_key:key,price_cents:value,condition,declares_ownership:true});closeModal();await sellView();status("marketSellStatus","Annonce publiée.");}
      catch(e){notifyError(msg,e);}finally{submit.disabled=false;}};
    content.append(form);
  }
  async function buyView(){
    const gen=++generation,grid=$("marketBuyGrid");grid.replaceChildren();status("marketBuyStatus","Chargement des annonces…");
    $("marketPrev").disabled=true;$("marketNext").disabled=true;
    try{
      const params=new URLSearchParams({page:String(page),year:$("marketBuyYear").value,number:$("marketBuyNumber").value.trim()});
      const data=await api("/listings?"+params);if(gen!==generation||!active("marketBuy"))return;
      more=data.more;$("marketPrev").disabled=page===1;$("marketNext").disabled=!more;$("marketPage").textContent="Page "+page;
      if(!data.listings.length)grid.append(node("p","Aucune annonce disponible."));
      for(const l of data.listings){
        const c=card(l.issue_key);c.append(node("span",euro(l.price_cents),"market-price"),stars(l.condition),node("small","État : "+l.condition+"/10 · Journal de collection"),button("Voir l’annonce",()=>buyDialog(l)));grid.append(c);
      }
      status("marketBuyStatus","");
    }catch(e){if(gen===generation)status("marketBuyStatus",e.message);}
  }
  function buyDialog(l){
    openModal(title(l.issue_key));const cardNode=card(l.issue_key);
    cardNode.append(node("span",euro(l.price_cents),"market-price"),stars(l.condition),node("small","État déclaré par le vendeur : "+l.condition+"/10."),node("small","Catégorie : journal de collection"),node("small","Couverture d’archive, non photo de l’exemplaire."));content.append(cardNode);
    const message=node("p","Une demande sera envoyée au vendeur. Aucun paiement ne sera effectué.","market-note"),err=node("p","","market-status");
    const btn=button("Demander l’achat",async()=>{if(!accountToken){closeModal();openAccount();return;}btn.disabled=true;try{const r=await api("/listings/"+l.id+"/request","POST",{});closeModal();showView("marketRequests");openChat(r.id);}catch(e){notifyError(err,e);}finally{btn.disabled=false;}});
    content.append(message,btn,button("Fermer",closeModal,true),err);
  }
  async function requestView(){
    const gen=++generation,token=accountToken,list=$("marketRequestList");list.replaceChildren();$("marketRequestsAccount").hidden=!!token;status("marketRequestStatus","");
    if(!token)return;
    try{
      const data=await api("/requests");if(gen!==generation||token!==accountToken||!active("marketRequests"))return;
      if(!data.requests.length)list.append(node("p","Aucune demande pour le moment."));
      for(const r of data.requests){
        const row=node("div",undefined,"market-row"),desc=node("div");desc.append(node("strong",title(r.issue_key)+" · "+euro(r.price_cents)),node("span",(r.seller?"Vente":"Achat")+" · "+labels[r.status]+" · "+r.condition+"/10"));row.append(desc,button("Messages",()=>openChat(r.id)));
        if(r.status==="pending"&&r.seller)row.append(button("Accepter",()=>updateRequest(r,"accept")));
        if(["pending","accepted"].includes(r.status)){
          row.append(button(r.seller?"Refuser":"Annuler",()=>updateRequest(r,r.seller?"decline":"cancel"),true));
          row.append(button("Signaler et fermer",()=>updateRequest(r,"report"),true));
        }
        list.append(row);
      }
    }catch(e){if(gen===generation)status("marketRequestStatus",e.message);}
  }
  async function updateRequest(r,action){
    if(!PVLanguage.confirm(action==="accept"?"Réserver ce numéro pour cette demande ? Aucun paiement ne sera effectué.":action==="report"?"Signaler cette conversation à l’administration et la fermer ?":"Fermer cette demande ?"))return;
    try{await api("/requests/"+r.id,"PATCH",{action});await requestView();}catch(e){status("marketRequestStatus",e.message);}
  }
  async function openChat(id){
    if(!requireAccount())return;openModal("Messages de la demande");
    activeChat=id;
    const log=node("div",undefined,"market-chat");log.setAttribute("role","log");
    const form=node("form",undefined,"market-form"),select=node("select"),send=node("button","Envoyer"),msg=node("p","","market-status");
    select.setAttribute("aria-label","Message à envoyer");send.type="submit";form.append(select,send);
    content.append(node("p","Échange privé à propos du numéro. Les messages sont prédéfinis ; ne partage pas de coordonnées ou d’informations de paiement.","market-note"),log,form,button("Actualiser",refresh,true),msg);
    let known=null;
    async function refresh(){
      if(activeChat!==id||chatBusy)return;chatBusy=true;
      try{
        const r=await api("/requests/"+id+"/messages");if(activeChat!==id)return;
        if(!select.options.length)for(const [key,value] of Object.entries(r.phrases)){const opt=node("option",value);opt.value=key;select.append(opt);}
        const signature=JSON.stringify(r.messages);
        if(signature!==known){known=signature;log.replaceChildren();if(!r.messages.length)log.append(node("p","Aucun message."));
          for(const m of r.messages){const bubble=node("p",r.phrases[m.phrase]||"",m.mine?"mine":"");bubble.append(node("small",m.mine?"Toi":"Autre collectionneur"));log.append(bubble);}log.scrollTop=log.scrollHeight;}
        send.disabled=!r.open;select.disabled=!r.open;msg.textContent=r.open?"":"Conversation fermée.";
      }catch(e){if(activeChat===id)notifyError(msg,e);}finally{chatBusy=false;}
    }
    form.onsubmit=async e=>{e.preventDefault();send.disabled=true;try{await api("/requests/"+id+"/messages","POST",{phrase:select.value});await refresh();}catch(e){notifyError(msg,e);}finally{if(activeChat===id)await refresh();}};
    await refresh();if(activeChat===id)chatTimer=setInterval(refresh,15000);
  }
  for(const id of ["marketSellerLogin","marketRequestLogin"])$(id).onclick=openAccount;
  $("marketSellYear").onchange=sellView;
  $("marketBuyFilters").onsubmit=e=>{e.preventDefault();page=1;buyView();};
  $("marketPrev").onclick=()=>{if(page>1){page--;buyView();}};
  $("marketNext").onclick=()=>{if(more){page++;buyView();}};
  for(const select of [$("marketSellYear"),$("marketBuyYear")])for(const p of pages){const opt=node("option",String(p.year));opt.value=p.year;select.append(opt);}
  // L’affichage suit la navigation et toute connexion/déconnexion existante.
  const originalShow=showView;
  showView=function(v){if(role==="seller"&&["collection","info","owned"].includes(v))v="marketSell";closeModal();originalShow(v);if(v==="marketSell")sellView();else if(v==="marketBuy")buyView();else if(v==="marketRequests")requestView();else generation++;};
  const originalLoad=loadAccountCollection;
  loadAccountCollection=async function(...args){await originalLoad(...args);if(active("marketSell"))sellView();else if(active("marketRequests"))requestView();};
  const originalStatus=updateAccountStatus;
  updateAccountStatus=function(username){originalStatus(username);if(!username){closeModal();if(active("marketSell"))sellView();else if(active("marketRequests"))requestView();}else if(active("marketRequests"))requestView();};
  window.addEventListener("pv-account-ready",()=>{if(active("marketSell"))sellView();else if(active("marketRequests"))requestView();});
})();
