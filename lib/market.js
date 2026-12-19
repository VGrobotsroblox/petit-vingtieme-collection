"use strict";
const crypto = require("node:crypto");
const { isIssueKey } = require("./collection");
const TABLES = ["market_listings", "market_requests", "market_messages"];
const PHRASES = Object.freeze({
  available: "Ce numéro est-il toujours disponible ?",
  condition: "Peux-tu confirmer l’état de ce numéro ?",
  original: "Est-ce un exemplaire original ?",
  complete: "Le numéro est-il complet ?",
  yes: "Oui.",
  no: "Non.",
  good: "L’état indiqué est correct.",
  checking: "Je vais vérifier.",
  thanks: "Merci pour ta réponse.",
  interested: "Je suis toujours intéressé.",
  not_interested: "Je ne suis plus intéressé."
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function validateListing(body) {
  if (!body || !isIssueKey(body.issue_key) || !Number.isInteger(body.price_cents) ||
      body.price_cents < 1 || body.price_cents > 100000000 ||
      !Number.isInteger(body.condition) || body.condition < 1 || body.condition > 10) return null;
  return { issue_key: body.issue_key, price_cents: body.price_cents, condition: body.condition };
}
async function initMarket(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS market_listings (
    id UUID PRIMARY KEY, seller_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    issue_key VARCHAR(7) NOT NULL, price_cents INTEGER NOT NULL CHECK(price_cents BETWEEN 1 AND 100000000),
    condition INTEGER NOT NULL CHECK(condition BETWEEN 1 AND 10),
    status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','reserved','withdrawn','sold')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await db.query("ALTER TABLE market_listings ADD COLUMN IF NOT EXISTS declared_ownership BOOLEAN NOT NULL DEFAULT FALSE");
  await db.query("CREATE UNIQUE INDEX IF NOT EXISTS market_active_issue ON market_listings(seller_id,issue_key) WHERE status IN ('available','reserved')");
  await db.query(`CREATE TABLE IF NOT EXISTS market_requests (
    id UUID PRIMARY KEY, listing_id UUID NOT NULL REFERENCES market_listings(id) ON DELETE CASCADE,
    buyer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','declined','cancelled','completed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await db.query("CREATE UNIQUE INDEX IF NOT EXISTS market_active_request ON market_requests(listing_id,buyer_id) WHERE status IN ('pending','accepted')");
  await db.query("CREATE UNIQUE INDEX IF NOT EXISTS market_accepted_request ON market_requests(listing_id) WHERE status='accepted'");
  await db.query(`CREATE TABLE IF NOT EXISTS market_messages (
    id UUID PRIMARY KEY, request_id UUID NOT NULL REFERENCES market_requests(id) ON DELETE CASCADE,
    sender_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    phrase TEXT NOT NULL CHECK(phrase IN ('available','condition','original','complete','yes','no','good','checking','thanks','interested','not_interested')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await db.query("CREATE INDEX IF NOT EXISTS market_messages_request ON market_messages(request_id,created_at)");
  await db.query("CREATE INDEX IF NOT EXISTS market_requests_buyer ON market_requests(buyer_id,created_at)");
}
async function exportMarket(db) {
  const snapshot = {};
  for (const table of TABLES) snapshot[table] = (await db.query("SELECT * FROM "+table+" ORDER BY id")).rows;
  return snapshot;
}
function hasMarketSnapshot(tables) { return TABLES.every(t => Array.isArray(tables[t])); }
function hasMarketData(tables) { return TABLES.some(t => Array.isArray(tables[t]) && tables[t].length); }
async function restoreMarket(db, tables) {
  if (!hasMarketSnapshot(tables)) return;
  for (const l of tables.market_listings) {
    if (!validateListing(l)) throw new Error("Annonce sauvegardée invalide.");
    await db.query("INSERT INTO market_listings(id,seller_id,issue_key,price_cents,condition,status,created_at,declared_ownership) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
      [l.id,l.seller_id,l.issue_key,l.price_cents,l.condition,l.status,l.created_at,l.declared_ownership===true]);
  }
  for (const r of tables.market_requests) await db.query("INSERT INTO market_requests(id,listing_id,buyer_id,status,created_at) VALUES($1,$2,$3,$4,$5)",
    [r.id,r.listing_id,r.buyer_id,r.status,r.created_at]);
  for (const m of tables.market_messages) await db.query("INSERT INTO market_messages(id,request_id,sender_id,phrase,created_at) VALUES($1,$2,$3,$4,$5)",
    [m.id,m.request_id,m.sender_id,m.phrase,m.created_at]);
}
const same = (a,b) => String(a) === String(b);
function fail(status, message) { const e = new Error(message); e.marketStatus=status; throw e; }
function validId(id) { if (!UUID.test(id)) fail(400,"Identifiant invalide."); }
async function transaction(pool, fn) {
  const c=await pool.connect();
  try { await c.query("BEGIN"); const r=await fn(c); await c.query("COMMIT"); return r; }
  catch(e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
function routes(app,pool,auth,limit) {
  const action = fn => async(req,res,next) => {
    res.setHeader("Cache-Control","no-store");
    try { res.json(await fn(req)); }
    catch(e) {
      if(e.marketStatus) return res.status(e.marketStatus).json({error:e.message});
      if(e.code==="23505") return res.status(409).json({error:"Cette annonce ou demande existe déjà."});
      next(e);
    }
  };
  const signedIn = (req,res,next) => req.user.role === "user" ? next() : res.status(403).json({error:"Un compte collectionneur est requis."});
  const secured = [auth,signedIn];
  const write = [auth,signedIn,limit];
  app.get("/api/market/listings",action(async req=>{
    const year=String(req.query.year||"");
    const number=String(req.query.number||"");
    if(year&&!/^19(?:2[89]|3[0-9]|40)$/.test(year)) fail(400,"Année invalide.");
    if(number&&!/^\d{1,2}$/.test(number)) fail(400,"Numéro invalide.");
    const page=Number(req.query.page||1);
    if(!Number.isInteger(page)||page<1||page>10000)fail(400,"Page invalide.");
    const r=await pool.query(`SELECT l.id,l.issue_key,l.price_cents,l.condition,l.created_at
      FROM market_listings l JOIN users u ON u.id=l.seller_id
      LEFT JOIN collections c ON c.user_id=l.seller_id
      WHERE l.status='available' AND u.status='active' AND (l.declared_ownership OR c.owned_issues ? l.issue_key)
      AND ($1='' OR left(l.issue_key,4)=$1) AND ($2='' OR right(l.issue_key,2)=$2)
      ORDER BY l.created_at DESC,l.id LIMIT 61 OFFSET $3`,[year,number?number.padStart(2,"0"):"",(page-1)*60]);
    return {listings:r.rows.slice(0,60),more:r.rows.length>60};
  }));
  app.get("/api/market/mine",...secured,action(async req=>{
    const r=await pool.query("SELECT DISTINCT ON(issue_key) id,issue_key,price_cents,condition,status,created_at FROM market_listings WHERE seller_id=$1 AND status<>'withdrawn' ORDER BY issue_key,CASE WHEN status IN ('available','reserved') THEN 0 ELSE 1 END,created_at DESC,id DESC",[req.user.id]);
    return {listings:r.rows};
  }));
  app.post("/api/market/listings",...write,action(async req=>{
    const listing=validateListing(req.body);
    if(!listing)fail(400,"Choisis un numéro, un prix valide et un état de 1 à 10.");
    // Les annonces directes reposent sur la déclaration explicite du vendeur.
    // Les anciennes annonces restent liées à la collection, qui n'est jamais modifiée ici.
    const declared=req.body?.declares_ownership===true;
    return transaction(pool,async c=>{
      if(!declared){
        const owned=await c.query("SELECT owned_issues FROM collections WHERE user_id=$1 FOR UPDATE",[req.user.id]);
        if(!owned.rows[0]?.owned_issues.includes(listing.issue_key))fail(409,"Confirme que tu possèdes cet exemplaire.");
      }
      const r=await c.query("INSERT INTO market_listings(id,seller_id,issue_key,price_cents,condition,declared_ownership) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
        [crypto.randomUUID(),req.user.id,listing.issue_key,listing.price_cents,listing.condition,declared]);
      return {id:r.rows[0].id};
    });
  }));
  app.patch("/api/market/listings/:id",...write,action(async req=>{
    validId(req.params.id);
    return transaction(pool,async c=>{
      const l=(await c.query("SELECT * FROM market_listings WHERE id=$1 FOR UPDATE",[req.params.id])).rows[0];
      if(!l||!same(l.seller_id,req.user.id))fail(404,"Annonce introuvable.");
      const op=req.body?.action;
      if((op==="delete"||op==="withdraw")&&["available","reserved","sold"].includes(l.status)){
        await c.query("UPDATE market_listings SET status='withdrawn' WHERE id=$1",[l.id]);
        await c.query("UPDATE market_requests SET status='cancelled' WHERE listing_id=$1 AND status IN ('pending','accepted')",[l.id]);
      }else if(op==="sold"&&["available","reserved"].includes(l.status)){
        await c.query("UPDATE market_listings SET status='sold' WHERE id=$1",[l.id]);
        await c.query("UPDATE market_requests SET status='completed' WHERE listing_id=$1 AND status='accepted'",[l.id]);
        await c.query("UPDATE market_requests SET status='declined' WHERE listing_id=$1 AND status='pending'",[l.id]);
      }else fail(409,"Cette action n'est plus disponible.");
      return {ok:true};
    });
  }));
  app.post("/api/market/listings/:id/request",...write,action(async req=>{
    validId(req.params.id);
    return transaction(pool,async c=>{
      const l=(await c.query("SELECT * FROM market_listings WHERE id=$1 FOR UPDATE",[req.params.id])).rows[0];
      if(!l||l.status!=="available")fail(409,"Cette annonce n'est plus disponible.");
      if(same(l.seller_id,req.user.id))fail(400,"Tu ne peux pas acheter ta propre annonce.");
      const has=await c.query("SELECT 1 FROM users u LEFT JOIN collections c ON c.user_id=u.id WHERE u.id=$1 AND u.status='active' AND ($3::boolean OR c.owned_issues ? $2)",[l.seller_id,l.issue_key,l.declared_ownership]);
      if(!has.rowCount)fail(409,"Cette annonce n'est plus disponible.");
      const existing=await c.query("SELECT id FROM market_requests WHERE listing_id=$1 AND buyer_id=$2 AND status IN ('pending','accepted')",[l.id,req.user.id]);
      if(existing.rowCount)return {id:existing.rows[0].id};
      const count=await c.query("SELECT count(*)::int AS n FROM market_requests WHERE buyer_id=$1 AND status IN ('pending','accepted')",[req.user.id]);
      if(count.rows[0].n>=30)fail(429,"Tu as trop de demandes ouvertes.");
      const id=crypto.randomUUID();
      await c.query("INSERT INTO market_requests(id,listing_id,buyer_id) VALUES($1,$2,$3)",[id,l.id,req.user.id]);
      return {id};
    });
  }));
  app.get("/api/market/requests",...secured,action(async req=>{
    const r=await pool.query(`SELECT r.id,r.status,r.created_at,l.id AS listing_id,l.issue_key,l.price_cents,l.condition,
      (l.seller_id=$1) AS seller,l.status AS listing_status
      FROM market_requests r JOIN market_listings l ON l.id=r.listing_id
      WHERE r.buyer_id=$1 OR l.seller_id=$1 ORDER BY r.created_at DESC LIMIT 500`,[req.user.id]);
    return {requests:r.rows};
  }));
  async function getRequest(c,id,uid,lock=false){
    validId(id);
    const r=(await c.query(`SELECT r.*,l.seller_id,l.status AS listing_status,l.issue_key,l.declared_ownership
      FROM market_requests r JOIN market_listings l ON l.id=r.listing_id WHERE r.id=$1`,[id])).rows[0];
    if(!r||(!same(r.buyer_id,uid)&&!same(r.seller_id,uid)))fail(404,"Demande introuvable.");
    if(lock){
      await c.query("SELECT id FROM market_listings WHERE id=$1 FOR UPDATE",[r.listing_id]);
      return getRequest(c,id,uid);
    }
    return r;
  }
  app.patch("/api/market/requests/:id",...write,action(async req=>transaction(pool,async c=>{
    const r=await getRequest(c,req.params.id,req.user.id,true);
    const seller=same(r.seller_id,req.user.id),op=req.body?.action;
    if(op==="accept"&&seller&&r.status==="pending"&&r.listing_status==="available"){
      const valid=await c.query("SELECT 1 FROM users u LEFT JOIN collections c ON u.id=c.user_id WHERE u.id=$1 AND ($4::boolean OR c.owned_issues ? $2) AND u.status='active' AND EXISTS(SELECT 1 FROM users WHERE id=$3 AND status='active')",[r.seller_id,r.issue_key,r.buyer_id,r.declared_ownership]);
      if(!valid.rowCount)fail(409,"Cette demande n'est plus disponible.");
      await c.query("UPDATE market_listings SET status='reserved' WHERE id=$1",[r.listing_id]);
      await c.query("UPDATE market_requests SET status='accepted' WHERE id=$1",[r.id]);
      await c.query("UPDATE market_requests SET status='declined' WHERE listing_id=$1 AND id<>$2 AND status='pending'",[r.listing_id,r.id]);
    }else if((op==="decline"&&seller||op==="cancel"&&!seller)&&["pending","accepted"].includes(r.status)){
      await c.query("UPDATE market_requests SET status=$2 WHERE id=$1",[r.id,seller?"declined":"cancelled"]);
      if(r.status==="accepted")await c.query("UPDATE market_listings SET status='available' WHERE id=$1 AND status='reserved'",[r.listing_id]);
    }else if(op==="report"&&["pending","accepted"].includes(r.status)){
      await c.query("INSERT INTO site_suggestions(message,user_id,author_name) VALUES($1,$2,'Signalement marché')",["Signalement de la demande "+r.id+" (annonce "+r.listing_id+").",req.user.id]);
      await c.query("UPDATE market_requests SET status='cancelled' WHERE id=$1",[r.id]);
      if(r.status==="accepted")await c.query("UPDATE market_listings SET status='available' WHERE id=$1 AND status='reserved'",[r.listing_id]);
    }else fail(409,"Cette action n'est plus disponible.");
    return {ok:true};
  })));
  app.get("/api/market/requests/:id/messages",...secured,action(async req=>{
    const r=await getRequest(pool,req.params.id,req.user.id);
    const m=await pool.query("SELECT phrase,created_at,(sender_id=$2) AS mine FROM market_messages WHERE request_id=$1 ORDER BY created_at,id LIMIT 200",[r.id,req.user.id]);
    return {messages:m.rows,open:["pending","accepted"].includes(r.status),phrases:PHRASES};
  }));
  app.post("/api/market/requests/:id/messages",...write,action(async req=>transaction(pool,async c=>{
    const r=await getRequest(c,req.params.id,req.user.id,true);
    const phrase=req.body?.phrase;
    if(typeof phrase!=="string"||!Object.hasOwn(PHRASES,phrase))fail(400,"Choisis un message proposé.");
    if(!["pending","accepted"].includes(r.status))fail(409,"Cette conversation est fermée.");
    const active=await c.query("SELECT count(*)::int AS n FROM users WHERE id IN ($1,$2) AND status='active'",[r.seller_id,r.buyer_id]);
    if(active.rows[0].n!==2)fail(409,"Cette conversation est indisponible.");
    const count=await c.query("SELECT count(*)::int AS n FROM market_messages WHERE request_id=$1",[r.id]);
    if(count.rows[0].n>=200)fail(429,"Cette conversation a atteint sa limite.");
    await c.query("INSERT INTO market_messages(id,request_id,sender_id,phrase) VALUES($1,$2,$3,$4)",[crypto.randomUUID(),r.id,req.user.id,phrase]);
    return {ok:true};
  })));
}
module.exports={initMarket,exportMarket,restoreMarket,hasMarketSnapshot,hasMarketData,validateListing,PHRASES,routes};
