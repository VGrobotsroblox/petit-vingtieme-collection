"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {validateListing,PHRASES,hasMarketSnapshot,hasMarketData,initMarket,routes,exportMarket,restoreMarket}=require("../lib/market");
test("prix en centimes et état entier de 1 à 10",()=>{
  assert.deepEqual(validateListing({issue_key:"1938-51",price_cents:1299,condition:10}),{issue_key:"1938-51",price_cents:1299,condition:10});
  for(const invalid of [{condition:0},{condition:11},{condition:1.5},{price_cents:-1},{price_cents:100.3},{price_cents:"200"},{issue_key:"1940-20"}]){
    assert.equal(validateListing({issue_key:"1938-51",price_cents:1299,condition:10,...invalid}),null);
  }
  assert.equal(Object.hasOwn(PHRASES,"toString"),false);
});
test("détecte les sauvegardes dépourvues des tables du marché",()=>{
  assert.equal(hasMarketSnapshot({users:[]}),false);
  assert.equal(hasMarketSnapshot({market_listings:[],market_requests:[],market_messages:[]}),true);
  assert.equal(hasMarketData({market_listings:[{}],market_requests:[],market_messages:[]}),true);
});
test("parcours vendeur / acheteur et restauration sur PostgreSQL isolé",{skip:!process.env.PV_MARKET_TEST_DATABASE_URL},async()=>{
  const {Pool}=require("pg");
  const express=require("express");
  const pool=new Pool({connectionString:process.env.PV_MARKET_TEST_DATABASE_URL});
  const base=(await pool.query("SELECT current_database() name")).rows[0].name;
  assert.equal(base,"pv_market_test");
  await pool.query("CREATE TABLE users(id BIGINT PRIMARY KEY,role TEXT DEFAULT 'user',status TEXT DEFAULT 'active')");
  await pool.query("CREATE TABLE collections(user_id BIGINT PRIMARY KEY REFERENCES users(id),owned_issues JSONB NOT NULL)");
  await pool.query("CREATE TABLE site_suggestions(message TEXT,user_id BIGINT,author_name TEXT)");
  await pool.query("INSERT INTO users(id) VALUES(1),(2),(3)");
  await pool.query("INSERT INTO collections(user_id,owned_issues) VALUES(1,'[\"1938-51\"]'),(2,'[]'),(3,'[]')");
  await initMarket(pool);
  const app=express();app.use(express.json());
  const auth=(req,res,next)=>{const id=req.headers["x-test-user"];if(!id)return res.sendStatus(401);req.user={id,role:"user",collection_frozen:id==="1"};next();};
  routes(app,pool,auth,(req,res,next)=>next());
  app.use((err,req,res,next)=>{console.error(err);res.status(500).json({error:err.message});});
  const server=app.listen(0,"127.0.0.1");
  await new Promise(resolve=>server.once("listening",resolve));
  async function req(path,user,method="GET",body){
    const res=await fetch("http://127.0.0.1:"+server.address().port+"/api/market"+path,{method,headers:{"Content-Type":"application/json",...(user?{"x-test-user":String(user)}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
    return {status:res.status,data:await res.json().catch(()=>({}))};
  }
  try{
    const good={issue_key:"1938-51",price_cents:4000,condition:8};
    assert.equal((await req("/listings",2,"POST",good)).status,409);
    assert.equal((await req("/listings",null,"POST",good)).status,401);
    const created=await req("/listings",1,"POST",good);assert.equal(created.status,200,JSON.stringify(created.data));
    const id=created.data.id;
    // La mise en vente est autorisée même lorsque la collection du vendeur est gelée.
    assert.deepEqual((await pool.query("SELECT owned_issues FROM collections WHERE user_id=1")).rows[0].owned_issues,["1938-51"]);
    assert.equal((await req("/listings",1,"POST",good)).status,409);
    const publicData=await req("/listings?year=1938&number=51");
    assert.equal(publicData.data.listings.length,1);assert.equal(publicData.data.listings[0].seller_id,undefined);
    assert.equal((await req("/listings/"+id+"/request",1,"POST",{})).status,400);
    const order=await req("/listings/"+id+"/request",2,"POST",{});assert.equal(order.status,200);
    const r=order.data.id;
    assert.equal((await req("/requests/"+r+"/messages",3)).status,404);
    assert.equal((await req("/requests/"+r+"/messages",2,"POST",{phrase:"texte libre"})).status,400);
    assert.equal((await req("/requests/"+r+"/messages",2,"POST",{phrase:"condition"})).status,200);
    assert.equal((await req("/requests/"+r+"/messages",1)).data.messages[0].mine,false);
    assert.equal((await req("/requests/"+r,2,"PATCH",{action:"accept"})).status,409);
    assert.equal((await req("/requests/"+r,1,"PATCH",{action:"accept"})).status,200);
    assert.equal((await req("/listings")).data.listings.length,0);
    const snapshot=await exportMarket(pool);assert.equal(snapshot.market_messages.length,1);
    await pool.query("TRUNCATE market_messages,market_requests,market_listings");
    await restoreMarket(pool,snapshot);
    assert.equal((await req("/requests/"+r+"/messages",2)).data.messages.length,1);
    assert.equal((await req("/requests/"+r,2,"PATCH",{action:"cancel"})).status,200);
    assert.equal((await req("/listings")).data.listings.length,1);
    assert.equal((await req("/requests/"+r+"/messages",2,"POST",{phrase:"thanks"})).status,409);
    assert.equal((await req("/listings/"+id,3,"PATCH",{action:"delete"})).status,404);
    assert.equal((await req("/mine",1)).data.listings.length,1);
    const pending=await req("/listings/"+id+"/request",3,"POST",{});
    assert.equal(pending.status,200);
    assert.equal((await req("/requests/"+pending.data.id,1,"PATCH",{action:"accept"})).status,200);
    assert.equal((await req("/listings/"+id,1,"PATCH",{action:"delete"})).status,200);
    assert.equal((await req("/listings")).data.listings.length,0);
    assert.equal((await req("/mine",1)).data.listings.length,0);
    assert.equal((await req("/requests",3)).data.requests[0].status,"cancelled");
    assert.deepEqual((await pool.query("SELECT owned_issues FROM collections WHERE user_id=1")).rows[0].owned_issues,["1938-51"]);
    const relisted=await req("/listings",1,"POST",good);assert.equal(relisted.status,200);
    const order2=await req("/listings/"+relisted.data.id+"/request",2,"POST",{});
    assert.equal((await req("/requests/"+order2.data.id,1,"PATCH",{action:"accept"})).status,200);
    assert.equal((await req("/listings/"+relisted.data.id,1,"PATCH",{action:"sold"})).status,200);
    assert.equal((await req("/listings/"+relisted.data.id,1,"PATCH",{action:"delete"})).status,200);
    assert.equal((await req("/mine",1)).data.listings.length,0);
    assert.equal((await req("/requests",2)).data.requests.find(x=>x.id===order2.data.id).status,"completed");
    // Un numéro du catalogue peut être annoncé directement, sans modifier la collection gelée.
    const direct={issue_key:"1940-01",price_cents:6500,condition:7,declares_ownership:true};
    assert.equal((await req("/listings",1,"POST",{...direct,declares_ownership:false})).status,409);
    const directListing=await req("/listings",1,"POST",direct);
    assert.equal(directListing.status,200,JSON.stringify(directListing.data));
    assert.deepEqual((await pool.query("SELECT owned_issues FROM collections WHERE user_id=1")).rows[0].owned_issues,["1938-51"]);
    assert.equal((await req("/listings?year=1940&number=1")).data.listings.length,1);
    // La déclaration est sauvegardée et restaurée, même pour les annonces indépendantes.
    const directSnapshot=await exportMarket(pool);
    assert.equal(directSnapshot.market_listings.find(x=>x.id===directListing.data.id).declared_ownership,true);
    await pool.query("TRUNCATE market_messages,market_requests,market_listings");
    await restoreMarket(pool,directSnapshot);
    const dreq=await req("/listings/"+directListing.data.id+"/request",2,"POST",{});
    assert.equal(dreq.status,200);
    assert.equal((await req("/requests/"+dreq.data.id,1,"PATCH",{action:"accept"})).status,200);
    assert.equal((await req("/mine",1)).data.listings[0].status,"reserved");
    assert.equal((await req("/listings/"+directListing.data.id,1,"PATCH",{action:"sold"})).status,200);
    assert.equal((await req("/mine",1)).data.listings[0].status,"sold");
    const again=await req("/listings",1,"POST",direct);
    assert.equal(again.status,200);
    const mine=(await req("/mine",1)).data.listings;
    assert.equal(mine.length,1);assert.equal(mine[0].id,again.data.id);assert.equal(mine[0].status,"available");
    const pendingAgain=await req("/listings/"+again.data.id+"/request",3,"POST",{});
    assert.equal(pendingAgain.status,200);
    assert.equal((await req("/listings/"+again.data.id,1,"PATCH",{action:"sold"})).status,200);
    assert.equal((await req("/requests",3)).data.requests.find(x=>x.id===pendingAgain.data.id).status,"declined");

  }finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
});
