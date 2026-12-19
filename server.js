const express = require("express");
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const rateLimit = require("express-rate-limit");
const { validateCollectionPayload } = require("./lib/collection");
const market = require("./lib/market");
const app = express();
app.set("trust proxy", 1);
app.use(express.json({limit:"100kb"}));
const dbUrl=process.env.DATABASE_URL||"";
const pool = new Pool(dbUrl ? { connectionString:dbUrl, ssl:dbUrl.includes("render.com") ? { rejectUnauthorized:false } : undefined } : {});
const allowedOrigins = new Set([
  process.env.FRONTEND_ORIGIN,
  process.env.RENDER_EXTERNAL_URL,
  "https://ptxx.fr",
  "https://www.ptxx.fr",
  "https://petit-vingtieme-collection.onrender.com"
].filter(Boolean));
app.use((req,res,next)=>{
  const origin=req.headers.origin;
  if(origin && allowedOrigins.has(origin)){
    res.setHeader("Access-Control-Allow-Origin",origin);
    res.setHeader("Vary","Origin");
    res.setHeader("Access-Control-Allow-Headers","Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods","GET,POST,PUT,PATCH,DELETE,OPTIONS");
  }
  if(req.method==="OPTIONS") return res.sendStatus(204);
  next();
});
const authLimit=rateLimit({windowMs:15*60*1000,max:10,standardHeaders:true,legacyHeaders:false});
let adminCodeHash=null;
async function init(){
 await pool.query(`CREATE TABLE IF NOT EXISTS users(
  id BIGSERIAL PRIMARY KEY, username VARCHAR(24) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
 )`);
 await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(16) NOT NULL DEFAULT 'user'");
 await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'active'");
 await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS collection_frozen BOOLEAN NOT NULL DEFAULT FALSE");
 await pool.query(`CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
 )`);
 await pool.query(`CREATE TABLE IF NOT EXISTS collections(
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  owned_issues JSONB NOT NULL DEFAULT '[]'::jsonb,
  issue_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
 )`);
 await pool.query(`CREATE TABLE IF NOT EXISTS site_suggestions(
  id BIGSERIAL PRIMARY KEY,
  message TEXT NOT NULL,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  author_name VARCHAR(80),
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  admin_comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
 )`);
 await pool.query(`CREATE TABLE IF NOT EXISTS admin_code_attempts(
  ip_hash TEXT PRIMARY KEY, failed_attempts INTEGER NOT NULL DEFAULT 0,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), blocked_until TIMESTAMPTZ
 )`);
 await market.initMarket(pool);
 // Le code est fourni uniquement par une variable privée Render, jamais par le site public.
 const configuredCode=String(process.env.ADMIN_CODE||"");
 if(/^\d{6}$/.test(configuredCode)){
  adminCodeHash=await bcrypt.hash(configuredCode,12);
  let admin=await pool.query("SELECT id FROM users WHERE role='admin' ORDER BY id LIMIT 1");
  let adminId;
  if(admin.rowCount){
   adminId=admin.rows[0].id;
   await pool.query("UPDATE users SET status='active' WHERE id=$1",[adminId]);
  }else{
   const internalUsername="pv-admin-"+crypto.randomBytes(5).toString("hex");
   const internalPasswordHash=await bcrypt.hash(crypto.randomBytes(48).toString("hex"),12);
   const created=await pool.query("INSERT INTO users(username,password_hash,role) VALUES($1,$2,'admin') RETURNING id",[internalUsername,internalPasswordHash]);
   adminId=created.rows[0].id;
  }
  await pool.query("INSERT INTO collections(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING",[adminId]);
 }else{
  console.warn("Code administrateur non configuré : définir ADMIN_CODE (6 chiffres) dans les variables privées Render.");
 }
}

async function restoreSuggestions(client,tables){
 if(!Array.isArray(tables.site_suggestions))return;
 for(const x of tables.site_suggestions)await client.query("INSERT INTO site_suggestions(id,message,user_id,author_name,status,admin_comment,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",[x.id,x.message,x.user_id,x.author_name,x.status,x.admin_comment,x.created_at,x.updated_at]);
 await client.query("SELECT setval(pg_get_serial_sequence('site_suggestions','id'),GREATEST(COALESCE((SELECT MAX(id) FROM site_suggestions),1),1),true)");
}

// Accès Dropbox réservé aux routes administrateur. Les identifiants restent dans les variables privées Render.
let dropboxTokenCache=null;
async function getDropboxAccessToken(){
 const appKey=process.env.DROPBOX_APP_KEY||"",refreshToken=process.env.DROPBOX_REFRESH_TOKEN||"";
 if(!appKey||!refreshToken) throw new Error("Dropbox n'est pas encore configuré sur l'API Render.");
 if(dropboxTokenCache && dropboxTokenCache.expiresAt>Date.now()+60000) return dropboxTokenCache.token;
 const body=new URLSearchParams({grant_type:"refresh_token",refresh_token:refreshToken,client_id:appKey});
 const response=await fetch("https://api.dropbox.com/oauth2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body});
 const data=await response.json();
 if(!response.ok) throw new Error("Dropbox n'a pas accepté la connexion sécurisée.");
 dropboxTokenCache={token:data.access_token,expiresAt:Date.now()+Number(data.expires_in||14400)*1000};
 return data.access_token;
}
async function dropboxApi(endpoint,payload){
 const token=await getDropboxAccessToken();
 const response=await fetch("https://api.dropboxapi.com/2/"+endpoint,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(payload)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok) throw new Error("Opération Dropbox impossible ("+response.status+").");
 return data;
}

function hashToken(token){return crypto.createHash("sha256").update(token).digest("hex")}
async function auth(req,res,next){
 try{
  const token=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
  if(!token) return res.status(401).json({error:"Connexion requise."});
  const result=await pool.query("SELECT u.id,u.username,u.role,u.status,u.collection_frozen FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>NOW()",[hashToken(token)]);
  if(!result.rowCount) return res.status(401).json({error:"Session expirée. Reconnecte-toi."});
  if(result.rows[0].status!=="active") return res.status(403).json({error:"Ce compte est suspendu."});
  req.user=result.rows[0];req.token=token;next();
 }catch(e){next(e)}
}
function adminOnly(req,res,next){
 if(req.user?.role!=="admin") return res.status(403).json({error:"Accès administrateur réservé."});
 next();
}
market.routes(app,pool,auth,rateLimit({windowMs:60*1000,max:30,standardHeaders:true,legacyHeaders:false}));
app.get("/api/health",async(req,res)=>{try{if(!dbUrl)return res.status(503).json({ok:false,database:false});await pool.query("SELECT 1");res.json({ok:true,database:true});}catch(e){res.status(503).json({ok:false,database:false});}});
app.post("/api/register",authLimit,async(req,res,next)=>{
 try{
  const username=String(req.body.username||"").trim().toLowerCase();
  const password=String(req.body.password||"");
  if(!/^[a-zA-Z0-9_-]{3,24}$/.test(username)) return res.status(400).json({error:"Nom d’utilisateur : 3 à 24 caractères, lettres, chiffres, _ ou -."});
  if(password.length<10 || password.length>100) return res.status(400).json({error:"Le mot de passe doit contenir entre 10 et 100 caractères."});
  const passwordHash=await bcrypt.hash(password,12);
  const token=crypto.randomBytes(32).toString("base64url");
  const client=await pool.connect();
  let created;
  try{
   await client.query("BEGIN");
   created=await client.query("INSERT INTO users(username,password_hash) VALUES($1,$2) RETURNING id,username,role",[username,passwordHash]);
   await client.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '30 days')",[hashToken(token),created.rows[0].id]);
   await client.query("INSERT INTO collections(user_id) VALUES($1)",[created.rows[0].id]);
   await client.query("COMMIT");
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
  res.status(201).json({token,user:created.rows[0]});
 }catch(e){if(e.code==="23505")return res.status(409).json({error:"Ce nom d’utilisateur est déjà pris."});next(e)}
});
app.post("/api/admin/login",authLimit,async(req,res,next)=>{
 try{
  if(!adminCodeHash)return res.status(503).json({error:"Connexion administrateur non configurée."});
  const ipHash=crypto.createHash("sha256").update(String(req.ip||"unknown")).digest("hex");
  const state=await pool.query(`INSERT INTO admin_code_attempts(ip_hash,failed_attempts,window_started_at,blocked_until)
   VALUES($1,0,NOW(),NULL)
   ON CONFLICT(ip_hash) DO UPDATE SET
    failed_attempts=CASE WHEN admin_code_attempts.window_started_at<NOW()-INTERVAL '15 minutes' THEN 0 ELSE admin_code_attempts.failed_attempts END,
    window_started_at=CASE WHEN admin_code_attempts.window_started_at<NOW()-INTERVAL '15 minutes' THEN NOW() ELSE admin_code_attempts.window_started_at END,
    blocked_until=CASE WHEN admin_code_attempts.blocked_until<=NOW() THEN NULL ELSE admin_code_attempts.blocked_until END
   RETURNING failed_attempts,blocked_until`,[ipHash]);
  if(state.rows[0].blocked_until && new Date(state.rows[0].blocked_until)>new Date())
   return res.status(429).json({error:"Trop d’essais. Réessaie dans 15 minutes."});
  const code=String(req.body.code||"");
  const valid=/^\d{6}$/.test(code) && await bcrypt.compare(code,adminCodeHash);
  if(!valid){
   const failed=await pool.query(`UPDATE admin_code_attempts SET failed_attempts=failed_attempts+1,
    blocked_until=CASE WHEN failed_attempts+1>=5 THEN NOW()+INTERVAL '15 minutes' ELSE blocked_until END
    WHERE ip_hash=$1 RETURNING failed_attempts`,[ipHash]);
   return res.status(failed.rows[0].failed_attempts>=5?429:401).json({error:failed.rows[0].failed_attempts>=5?"Trop d’essais. Réessaie dans 15 minutes.":"Code incorrect."});
  }
  await pool.query("DELETE FROM admin_code_attempts WHERE ip_hash=$1",[ipHash]);
  const admin=await pool.query("SELECT id FROM users WHERE role='admin' AND status='active' ORDER BY id LIMIT 1");
  if(!admin.rowCount)return res.status(503).json({error:"Compte administrateur indisponible."});
  const token=crypto.randomBytes(32).toString("base64url");
  await pool.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '30 days')",[hashToken(token),admin.rows[0].id]);
  res.json({token,user:{id:admin.rows[0].id,role:"admin"}});
 }catch(e){next(e)}
});
app.post("/api/login",authLimit,async(req,res,next)=>{
 try{
  const username=String(req.body.username||"").trim();
  const result=await pool.query("SELECT id,username,password_hash,role,status FROM users WHERE lower(username)=lower($1)",[username]);
  if(!result.rowCount || !(await bcrypt.compare(String(req.body.password||""),result.rows[0].password_hash))) return res.status(401).json({error:"Nom d’utilisateur ou mot de passe incorrect."});
  if(result.rows[0].status!=="active") return res.status(403).json({error:"Ce compte est suspendu."});
  const token=crypto.randomBytes(32).toString("base64url");
  await pool.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '30 days')",[hashToken(token),result.rows[0].id]);
  res.json({token,user:{id:result.rows[0].id,username:result.rows[0].username,role:result.rows[0].role}});
 }catch(e){next(e)}
});
app.get("/api/me",auth,(req,res)=>res.json({user:req.user}));
app.get("/api/collection",auth,async(req,res,next)=>{
 try{const r=await pool.query("SELECT owned_issues,issue_details FROM collections WHERE user_id=$1",[req.user.id]);res.json({...r.rows[0]||{owned_issues:[],issue_details:{}},collection_frozen:Boolean(req.user.collection_frozen)})}catch(e){next(e)}
});
app.put("/api/collection",auth,async(req,res,next)=>{
 try{
  if(req.user.collection_frozen) return res.status(403).json({error:"Les modifications de cette collection sont temporairement bloquées."});
  const validation=validateCollectionPayload(req.body);
  if(!validation.ok) return res.status(400).json({error:validation.error});
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   await client.query("INSERT INTO collections(user_id,owned_issues,issue_details,updated_at) VALUES($1,$2::jsonb,$3::jsonb,NOW()) ON CONFLICT(user_id) DO UPDATE SET owned_issues=EXCLUDED.owned_issues,issue_details=EXCLUDED.issue_details,updated_at=NOW()",[req.user.id,JSON.stringify(validation.owned),JSON.stringify(validation.details)]);
   await client.query("WITH withdrawn AS (UPDATE market_listings SET status='withdrawn' WHERE seller_id=$1 AND status IN ('available','reserved') AND NOT declared_ownership AND NOT ($2::jsonb ? issue_key) RETURNING id) UPDATE market_requests SET status='cancelled' WHERE listing_id IN (SELECT id FROM withdrawn) AND status IN ('pending','accepted')",[req.user.id,JSON.stringify(validation.owned)]);
   await client.query("COMMIT");
  }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
  res.json({ok:true});
 }catch(e){next(e)}
});
app.post("/api/logout",auth,async(req,res,next)=>{
 try{await pool.query("DELETE FROM sessions WHERE token_hash=$1",[hashToken(req.token)]);res.json({ok:true})}catch(e){next(e)}
});

// Suggestions publiques du site : envoi libre, consultation et modération réservées à l'administration.
const suggestionLimit=rateLimit({windowMs:60*60*1000,max:5,standardHeaders:true,legacyHeaders:false});
app.post("/api/suggestions",suggestionLimit,async(req,res,next)=>{
 try{
  const message=String(req.body.message||"").trim();
  if(message.length<5||message.length>1500)return res.status(400).json({error:"L’idée doit contenir entre 5 et 1 500 caractères."});
  let userId=null,authorName=String(req.body.name||"").trim().slice(0,80)||null;
  const bearer=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
  if(bearer){
   const user=await pool.query("SELECT u.id,u.username FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>NOW() AND u.status='active'",[hashToken(bearer)]);
   if(user.rowCount){userId=user.rows[0].id;authorName=user.rows[0].username;}
  }
  const created=await pool.query("INSERT INTO site_suggestions(message,user_id,author_name) VALUES($1,$2,$3) RETURNING id,created_at",[message,userId,authorName]);
  res.status(201).json({ok:true,id:created.rows[0].id,created_at:created.rows[0].created_at});
 }catch(e){next(e)}
});
app.get("/api/admin/suggestions",auth,adminOnly,async(req,res,next)=>{
 try{
  const result=await pool.query(`SELECT s.id,s.message,s.author_name,s.status,s.admin_comment,s.created_at,s.updated_at,u.username
   FROM site_suggestions s LEFT JOIN users u ON u.id=s.user_id ORDER BY
   CASE s.status WHEN 'pending' THEN 0 ELSE 1 END,s.created_at DESC`);
  res.setHeader("Cache-Control","no-store");res.json({suggestions:result.rows});
 }catch(e){next(e)}
});
app.patch("/api/admin/suggestions/:id",auth,adminOnly,async(req,res,next)=>{
 try{
  const status=req.body.status;
  const comment=String(req.body.admin_comment??"").trim();
  if(!["pending","accepted","rejected","in_progress","done"].includes(status))return res.status(400).json({error:"Statut invalide."});
  if(comment.length>1500)return res.status(400).json({error:"Le commentaire est trop long."});
  const result=await pool.query("UPDATE site_suggestions SET status=$1,admin_comment=$2,updated_at=NOW() WHERE id=$3 RETURNING id,status,admin_comment,updated_at",[status,comment,req.params.id]);
  if(!result.rowCount)return res.status(404).json({error:"Suggestion introuvable."});
  res.json({suggestion:result.rows[0]});
 }catch(e){next(e)}
});

// API privée de gestion des comptes.
app.get("/api/admin/users",auth,adminOnly,async(req,res,next)=>{
 try{
  const result=await pool.query(`SELECT u.id,u.username,u.created_at,u.status,u.collection_frozen,
    COALESCE(jsonb_array_length(c.owned_issues),0)::int AS owned_count,
    COALESCE((SELECT SUM(CASE WHEN jsonb_typeof(value)='object' THEN 1 ELSE 0 END) FROM jsonb_each(c.issue_details)),0)::int AS detail_count
    FROM users u LEFT JOIN collections c ON c.user_id=u.id
    WHERE u.role='user' ORDER BY u.created_at DESC`);
  res.setHeader("Cache-Control","no-store");
  res.json({users:result.rows});
 }catch(e){next(e)}
});
app.get("/api/admin/users/:id",auth,adminOnly,async(req,res,next)=>{
 try{
  const result=await pool.query(`SELECT u.id,u.username,u.created_at,u.status,u.collection_frozen,
    COALESCE(c.owned_issues,'[]'::jsonb) AS owned_issues,
    COALESCE(c.issue_details,'{}'::jsonb) AS issue_details,
    c.updated_at AS collection_updated_at
    FROM users u LEFT JOIN collections c ON c.user_id=u.id
    WHERE u.id=$1 AND u.role='user'`,[req.params.id]);
  if(!result.rowCount)return res.status(404).json({error:"Compte introuvable."});
  res.setHeader("Cache-Control","no-store");
  res.json({user:result.rows[0]});
 }catch(e){next(e)}
});
app.patch("/api/admin/users/:id",auth,adminOnly,async(req,res,next)=>{
 try{
  const updates=[],values=[];
  if(req.body.status!==undefined){
   if(!["active","suspended"].includes(req.body.status))return res.status(400).json({error:"Statut invalide."});
   values.push(req.body.status);updates.push("status=$"+values.length);
  }
  if(req.body.collection_frozen!==undefined){
   if(typeof req.body.collection_frozen!=="boolean")return res.status(400).json({error:"Valeur de gel invalide."});
   values.push(req.body.collection_frozen);updates.push("collection_frozen=$"+values.length);
  }
  if(!updates.length)return res.status(400).json({error:"Aucune modification demandée."});
  values.push(req.params.id);
  const changed=await pool.query("UPDATE users SET "+updates.join(",")+" WHERE id=$"+values.length+" AND role='user' RETURNING id,username,status,collection_frozen",values);
  if(!changed.rowCount)return res.status(404).json({error:"Compte introuvable."});
  if(req.body.status==="suspended")await pool.query("DELETE FROM sessions WHERE user_id=$1",[req.params.id]);
  res.json({user:changed.rows[0]});
 }catch(e){next(e)}
});
app.delete("/api/admin/users/:id",auth,adminOnly,async(req,res,next)=>{
 try{
  const client=await pool.connect();
  let removed;
  try{
   await client.query("BEGIN");
   await client.query("UPDATE market_listings SET status='available' WHERE status='reserved' AND id IN (SELECT listing_id FROM market_requests WHERE buyer_id=$1 AND status='accepted')",[req.params.id]);
   removed=await client.query("DELETE FROM users WHERE id=$1 AND role='user' RETURNING id",[req.params.id]);
   await client.query("COMMIT");
  }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
  if(!removed.rowCount)return res.status(404).json({error:"Compte introuvable."});
  res.json({ok:true});
 }catch(e){next(e)}
});


// Gestion des sauvegardes Dropbox : accès limité au dossier de sauvegardes de l'application.
app.get("/api/admin/backups",auth,adminOnly,async(req,res,next)=>{
 try{
  const result=await dropboxApi("files/list_folder",{path:"/PetitVingtiemeBackups",recursive:true,include_deleted:false,include_non_downloadable_files:false});
  const entries=[...(result.entries||[])].filter(x=>x[".tag"]==="file"||x.size!==undefined).map(x=>({
   id:x.id||null,name:x.name,path:x.path_display||x.path_lower,type:/^(?:database-|pre-restore-)/i.test(x.name)?"Base de données":/^site-/i.test(x.name)?"Site":"Autre",
   size:Number(x.size||0),modified:x.server_modified||x.client_modified||null
  }));
  res.setHeader("Cache-Control","no-store");res.json({backups:entries,restoreAvailable:Boolean(process.env.PV_RESTORE_DATABASE_URL),productionRestoreAvailable:Boolean(dbUrl&&process.env.DROPBOX_APP_KEY&&process.env.DROPBOX_REFRESH_TOKEN)});
 }catch(e){next(e)}
});

app.post("/api/admin/backups/restore",auth,adminOnly,async(req,res,next)=>{
 let restorePool;
 try{
  const path=String(req.body.path||"");
  if(!/^\/PetitVingtiemeBackups\/database\/(?:database-|pre-restore-)[A-Za-z0-9_-]+\.json$/i.test(path))return res.status(400).json({error:"Seules les sauvegardes de base de données peuvent être restaurées."});
  const restoreUrl=process.env.PV_RESTORE_DATABASE_URL||"";
  if(!restoreUrl)return res.status(503).json({error:"La base de test n'est pas encore reliée au système de restauration."});
  restorePool=new Pool({connectionString:restoreUrl,ssl:restoreUrl.includes("render.com")?{rejectUnauthorized:false}:undefined});
  const check=await restorePool.query("SELECT current_database() AS name");
  if(check.rows[0].name!=="petit_vingtieme_restauration_test")return res.status(403).json({error:"Sécurité : la restauration est autorisée uniquement dans la base de test dédiée."});
  const token=await getDropboxAccessToken();
  const download=await fetch("https://content.dropboxapi.com/2/files/download",{method:"POST",headers:{Authorization:"Bearer "+token,"Dropbox-API-Arg":JSON.stringify({path}),"Content-Type":"application/octet-stream"}});
  if(!download.ok)throw new Error("Impossible de télécharger cette sauvegarde Dropbox.");
  const backup=JSON.parse(await download.text());
  if(backup.format!=="petit-vingtieme-postgres-json-v1"||!backup.tables||!Array.isArray(backup.tables.users)||!Array.isArray(backup.tables.sessions)||!Array.isArray(backup.tables.collections))return res.status(400).json({error:"Format de sauvegarde non reconnu."});
  const client=await restorePool.connect();
  try{
   await client.query("BEGIN");
   await client.query(`CREATE TABLE IF NOT EXISTS users(id BIGSERIAL PRIMARY KEY,username VARCHAR(24) UNIQUE NOT NULL,password_hash TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
   await client.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(16) NOT NULL DEFAULT 'user'");
   await client.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'active'");
   await client.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS collection_frozen BOOLEAN NOT NULL DEFAULT FALSE");
   await client.query(`CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires_at TIMESTAMPTZ NOT NULL)`);
   await client.query(`CREATE TABLE IF NOT EXISTS collections(user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,owned_issues JSONB NOT NULL DEFAULT '[]'::jsonb,issue_details JSONB NOT NULL DEFAULT '{}'::jsonb,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
   await market.initMarket(client);
   await client.query(`CREATE TABLE IF NOT EXISTS site_suggestions(id BIGSERIAL PRIMARY KEY,message TEXT NOT NULL,user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,author_name VARCHAR(80),status VARCHAR(16) NOT NULL DEFAULT 'pending',admin_comment TEXT NOT NULL DEFAULT '',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
   const counts=await client.query("SELECT (SELECT COUNT(*) FROM users)::int AS users,(SELECT COUNT(*) FROM sessions)::int AS sessions,(SELECT COUNT(*) FROM collections)::int AS collections,(SELECT COUNT(*) FROM site_suggestions)::int AS suggestions");
   if(counts.rows[0].users||counts.rows[0].sessions||counts.rows[0].collections||counts.rows[0].suggestions)throw new Error("La base de test n'est pas vide. Aucune donnée n'a été remplacée.");
   for(const u of backup.tables.users)await client.query("INSERT INTO users(id,username,password_hash,role,status,collection_frozen,created_at) VALUES($1,$2,$3,$4,$5,$6,$7)",[u.id,u.username,u.password_hash,u.role||"user",u.status||"active",Boolean(u.collection_frozen),u.created_at]);
   for(const c of backup.tables.collections)await client.query("INSERT INTO collections(user_id,owned_issues,issue_details,updated_at) VALUES($1,$2::jsonb,$3::jsonb,$4)",[c.user_id,JSON.stringify(c.owned_issues||[]),JSON.stringify(c.issue_details||{}),c.updated_at]);
   for(const x of backup.tables.sessions)await client.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,$3)",[x.token_hash,x.user_id,x.expires_at]);
   await market.restoreMarket(client,backup.tables);
   await restoreSuggestions(client,backup.tables);
   await client.query("SELECT setval(pg_get_serial_sequence('users','id'),GREATEST(COALESCE((SELECT MAX(id) FROM users),1),1),true)");
   await client.query("COMMIT");
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
  res.json({ok:true,users:backup.tables.users.length,collections:backup.tables.collections.length,backup:backup.created_at});
 }catch(e){next(e)}finally{if(restorePool)await restorePool.end().catch(()=>{});}
});


app.post("/api/admin/backups/restore-production",auth,adminOnly,async(req,res,next)=>{
 const client=await pool.connect();
 try{
  const path=String(req.body.path||"");
  if(!/^\/PetitVingtiemeBackups\/database\/(?:database-|pre-restore-)[A-Za-z0-9_-]+\.json$/i.test(path))return res.status(400).json({error:"Seules les sauvegardes de base de données peuvent être restaurées."});
  if(req.body.confirmation!=="RESTAURER LE SITE")return res.status(400).json({error:"Confirmation de restauration manquante."});
  if(!dbUrl||!process.env.DROPBOX_APP_KEY||!process.env.DROPBOX_REFRESH_TOKEN)return res.status(503).json({error:"La base de production ou Dropbox n'est pas configuré sur l'API Render."});

  // Copie de sécurité de l'état actuel avant toute modification.
  await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const currentUsers=await client.query("SELECT id,username,password_hash,role,status,collection_frozen,created_at FROM users ORDER BY id");
  const currentSessions=await client.query("SELECT token_hash,user_id,expires_at FROM sessions ORDER BY user_id");
  const currentCollections=await client.query("SELECT user_id,owned_issues,issue_details,updated_at FROM collections ORDER BY user_id");
  const safetySnapshot={format:"petit-vingtieme-postgres-json-v1",created_at:new Date().toISOString(),source:"petit-vingtieme-pre-restore-production",tables:{users:currentUsers.rows,sessions:currentSessions.rows,collections:currentCollections.rows,...await market.exportMarket(client),site_suggestions:(await client.query("SELECT * FROM site_suggestions ORDER BY id")).rows}};
  await client.query("COMMIT");
  const stamp=new Date().toISOString().replace(/[:.]/g,"-");
  const safetyPath="/PetitVingtiemeBackups/database/pre-restore-"+stamp+".json";
  const token=await getDropboxAccessToken();
  const upload=await fetch("https://content.dropboxapi.com/2/files/upload",{method:"POST",headers:{Authorization:"Bearer "+token,"Dropbox-API-Arg":JSON.stringify({path:safetyPath,mode:"add",autorename:false,mute:true}),"Content-Type":"application/octet-stream"},body:JSON.stringify(safetySnapshot)});
  if(!upload.ok)throw new Error("La copie de sécurité automatique n'a pas pu être créée. La restauration est annulée.");
  const download=await fetch("https://content.dropboxapi.com/2/files/download",{method:"POST",headers:{Authorization:"Bearer "+token,"Dropbox-API-Arg":JSON.stringify({path}),"Content-Type":"application/octet-stream"}});
  if(!download.ok)throw new Error("Impossible de télécharger cette sauvegarde. La base du site n'a pas été modifiée.");
  const backup=JSON.parse(await download.text()),tables=backup&&backup.tables;
  if(backup.format!=="petit-vingtieme-postgres-json-v1"||!tables||!Array.isArray(tables.users)||!Array.isArray(tables.sessions)||!Array.isArray(tables.collections))return res.status(400).json({error:"Format de sauvegarde non reconnu. La base du site n'a pas été modifiée."});
  if((!market.hasMarketSnapshot(tables)&&market.hasMarketData(safetySnapshot.tables))||(!Array.isArray(tables.site_suggestions)&&safetySnapshot.tables.site_suggestions.length))return res.status(409).json({error:"Cette ancienne sauvegarde ne contient pas les annonces, échanges ou suggestions. Restauration annulée pour éviter leur perte."});
  if(tables.users.length>10000||tables.sessions.length>100000||tables.collections.length>10000)return res.status(400).json({error:"Cette sauvegarde dépasse les limites de sécurité."});
  const adminRows=currentUsers.rows.filter(u=>u.role==="admin");
  if(!adminRows.length)return res.status(409).json({error:"Compte administrateur actuel introuvable. Restauration annulée."});
  const primaryAdmin=adminRows[0],adminCollection=currentCollections.rows.find(c=>String(c.user_id)===String(primaryAdmin.id));
  const backupUsers=tables.users.filter(u=>u.role!=="admin"),backupIds=new Set(backupUsers.map(u=>String(u.id))),usernames=new Set();
  if(backupIds.has(String(primaryAdmin.id)))return res.status(409).json({error:"Conflit d'identifiants avec le compte administrateur. Restauration annulée."});
  for(const u of backupUsers){if(!u||!Number.isInteger(Number(u.id))||!u.username||!u.password_hash||usernames.has(String(u.username).toLowerCase()))return res.status(400).json({error:"Les comptes de cette sauvegarde ne sont pas valides."});usernames.add(String(u.username).toLowerCase());}
  await client.query("BEGIN");
  try{
   await client.query("TRUNCATE TABLE sessions,collections,users RESTART IDENTITY CASCADE");
   for(const u of backupUsers)await client.query("INSERT INTO users(id,username,password_hash,role,status,collection_frozen,created_at) VALUES($1,$2,$3,'user',$4,$5,$6)",[u.id,u.username,u.password_hash,u.status||"active",Boolean(u.collection_frozen),u.created_at]);
   for(const c of tables.collections){if(backupIds.has(String(c.user_id)))await client.query("INSERT INTO collections(user_id,owned_issues,issue_details,updated_at) VALUES($1,$2::jsonb,$3::jsonb,$4)",[c.user_id,JSON.stringify(c.owned_issues||[]),JSON.stringify(c.issue_details||{}),c.updated_at]);}
   await client.query("INSERT INTO users(id,username,password_hash,role,status,collection_frozen,created_at) VALUES($1,$2,$3,'admin',$4,$5,$6)",[primaryAdmin.id,primaryAdmin.username,primaryAdmin.password_hash,primaryAdmin.status||"active",Boolean(primaryAdmin.collection_frozen),primaryAdmin.created_at]);
   if(adminCollection)await client.query("INSERT INTO collections(user_id,owned_issues,issue_details,updated_at) VALUES($1,$2::jsonb,$3::jsonb,$4)",[adminCollection.user_id,JSON.stringify(adminCollection.owned_issues||[]),JSON.stringify(adminCollection.issue_details||{}),adminCollection.updated_at]);
   await market.restoreMarket(client,tables);
   await restoreSuggestions(client,tables);
   await client.query("SELECT setval(pg_get_serial_sequence('users','id'),GREATEST(COALESCE((SELECT MAX(id) FROM users),1),1),true)");
   // Les anciennes sessions ne sont pas réactivées : tous les utilisateurs devront se reconnecter.
   await client.query("COMMIT");
  }catch(error){await client.query("ROLLBACK");throw error;}
  res.json({ok:true,users:backupUsers.length,collections:tables.collections.filter(c=>backupIds.has(String(c.user_id))).length,safetyBackup:safetyPath,backup:backup.created_at,sessionsRestored:false});
 }catch(e){next(e)}finally{client.release();}
});

app.delete("/api/admin/backups",auth,adminOnly,async(req,res,next)=>{
 try{
  const path=String(req.body.path||"");
  if(!/^\/PetitVingtiemeBackups\/(database|site)\/[A-Za-z0-9._-]+\.(?:json|tar\.gz)$/i.test(path))return res.status(400).json({error:"Chemin de sauvegarde refusé."});
  if(/^\/PetitVingtiemeBackups\/database\//i.test(path)){
   const listing=await dropboxApi("files/list_folder",{path:"/PetitVingtiemeBackups/database",recursive:false,include_deleted:false});
   const databaseFiles=(listing.entries||[]).filter(x=>x[".tag"]==="file"&&/^(?:database-|pre-restore-)[A-Za-z0-9_-]+\.json$/i.test(x.name));
   if(databaseFiles.length<=1)return res.status(409).json({error:"Impossible de supprimer la dernière sauvegarde de la base de données."});
  }
  await dropboxApi("files/delete_v2",{path});
  res.json({ok:true});
 }catch(e){next(e)}
});

// Endpoint de sauvegarde : réservé au workflow GitHub Actions via OIDC, sans ouverture PostgreSQL externe.
let githubJwks;
app.get("/internal/backup", async (req,res,next) => {
 try {
  const bearer=(req.headers.authorization||"").match(/^Bearer\s+(.+)$/i);
  if(!bearer) return res.sendStatus(401);
  const {createRemoteJWKSet,jwtVerify}=await import("jose");
  githubJwks ||= createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks"));
  const {payload}=await jwtVerify(bearer[1],githubJwks,{issuer:"https://token.actions.githubusercontent.com",audience:"petit-vingtieme-backup"});
  const expectedWorkflow="VGrobotsroblox/petit-vingtieme-collection/.github/workflows/dropbox-backup.yml@refs/heads/main";
  if(payload.repository!=="VGrobotsroblox/petit-vingtieme-collection" || payload.ref!=="refs/heads/main" || payload.workflow_ref!==expectedWorkflow) return res.sendStatus(403);
  const client=await pool.connect();
  let snapshot;
  try {
   await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
   const users=await client.query("SELECT id,username,password_hash,role,status,collection_frozen,created_at FROM users ORDER BY id");
   const sessions=await client.query("SELECT token_hash,user_id,expires_at FROM sessions ORDER BY user_id");
   const collections=await client.query("SELECT user_id,owned_issues,issue_details,updated_at FROM collections ORDER BY user_id");
   snapshot={format:"petit-vingtieme-postgres-json-v1",created_at:new Date().toISOString(),source:"petit-vingtieme-comptes",tables:{users:users.rows,sessions:sessions.rows,collections:collections.rows,...await market.exportMarket(client),site_suggestions:(await client.query("SELECT * FROM site_suggestions ORDER BY id")).rows}};
   await client.query("COMMIT");
  } catch(error) {await client.query("ROLLBACK");throw error;} finally {client.release();}
  res.setHeader("Cache-Control","no-store, private");
  res.setHeader("Content-Disposition",'attachment; filename="petit-vingtieme-database-backup.json"');
  res.json(snapshot);
 } catch(error) { next(error); }
});
app.use((err,req,res,next)=>{console.error(err);res.status(500).json({error:"Une erreur est survenue. Réessaie plus tard."})});
const port=process.env.PORT||3000;
(dbUrl?init():Promise.resolve()).then(()=>app.listen(port,"0.0.0.0",()=>console.log("API prête sur "+port+" | DATABASE_URL configurée: "+Boolean(dbUrl)))).catch(e=>{console.error(e);process.exit(1)});
