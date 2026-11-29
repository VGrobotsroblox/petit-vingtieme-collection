const express = require("express");
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const rateLimit = require("express-rate-limit");
const app = express();
app.set("trust proxy", 1);
app.use(express.json({limit:"100kb"}));
const dbUrl=process.env.DATABASE_URL||"";
const pool = new Pool(dbUrl ? { connectionString:dbUrl, ssl:dbUrl.includes("render.com") ? { rejectUnauthorized:false } : undefined } : {});
const allowedOrigin = process.env.FRONTEND_ORIGIN || "";
app.use((req,res,next)=>{
  const origin=req.headers.origin;
  if(origin && (origin===allowedOrigin || origin===process.env.RENDER_EXTERNAL_URL)){
    res.setHeader("Access-Control-Allow-Origin",origin);
    res.setHeader("Vary","Origin");
    res.setHeader("Access-Control-Allow-Headers","Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods","GET,POST,PUT,DELETE,OPTIONS");
  }
  if(req.method==="OPTIONS") return res.sendStatus(204);
  next();
});
const authLimit=rateLimit({windowMs:15*60*1000,max:10,standardHeaders:true,legacyHeaders:false});
async function init(){
 await pool.query(`CREATE TABLE IF NOT EXISTS users(
  id BIGSERIAL PRIMARY KEY, username VARCHAR(24) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
 )`);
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
}
function hashToken(token){return crypto.createHash("sha256").update(token).digest("hex")}
async function auth(req,res,next){
 try{
  const token=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
  if(!token) return res.status(401).json({error:"Connexion requise."});
  const result=await pool.query("SELECT u.id,u.username FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>NOW()",[hashToken(token)]);
  if(!result.rowCount) return res.status(401).json({error:"Session expirée. Reconnecte-toi."});
  req.user=result.rows[0];req.token=token;next();
 }catch(e){next(e)}
}
app.get("/api/health",async(req,res)=>{try{if(!dbUrl)return res.status(503).json({ok:false,database:false});await pool.query("SELECT 1");res.json({ok:true,database:true});}catch(e){res.status(503).json({ok:false,database:false});}});
app.post("/api/register",authLimit,async(req,res,next)=>{
 try{
  const username=String(req.body.username||"").trim().toLowerCase();
  const password=String(req.body.password||"");
  if(!/^[a-zA-Z0-9_-]{3,24}$/.test(username)) return res.status(400).json({error:"Nom d’utilisateur : 3 à 24 caractères, lettres, chiffres, _ ou -."});
  if(password.length<10 || password.length>100) return res.status(400).json({error:"Le mot de passe doit contenir entre 10 et 100 caractères."});
  const passwordHash=await bcrypt.hash(password,12);
  const created=await pool.query("INSERT INTO users(username,password_hash) VALUES($1,$2) RETURNING id,username",[username,passwordHash]);
  const token=crypto.randomBytes(32).toString("base64url");
  await pool.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '30 days')",[hashToken(token),created.rows[0].id]);
  await pool.query("INSERT INTO collections(user_id) VALUES($1)",[created.rows[0].id]);
  res.status(201).json({token,user:created.rows[0]});
 }catch(e){if(e.code==="23505")return res.status(409).json({error:"Ce nom d’utilisateur est déjà pris."});next(e)}
});
app.post("/api/login",authLimit,async(req,res,next)=>{
 try{
  const username=String(req.body.username||"").trim();
  const result=await pool.query("SELECT id,username,password_hash FROM users WHERE lower(username)=lower($1)",[username]);
  if(!result.rowCount || !(await bcrypt.compare(String(req.body.password||""),result.rows[0].password_hash))) return res.status(401).json({error:"Nom d’utilisateur ou mot de passe incorrect."});
  const token=crypto.randomBytes(32).toString("base64url");
  await pool.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '30 days')",[hashToken(token),result.rows[0].id]);
  res.json({token,user:{id:result.rows[0].id,username:result.rows[0].username}});
 }catch(e){next(e)}
});
app.get("/api/me",auth,(req,res)=>res.json({user:req.user}));
app.get("/api/collection",auth,async(req,res,next)=>{
 try{const r=await pool.query("SELECT owned_issues,issue_details FROM collections WHERE user_id=$1",[req.user.id]);res.json(r.rows[0]||{owned_issues:[],issue_details:{}})}catch(e){next(e)}
});
app.put("/api/collection",auth,async(req,res,next)=>{
 try{
  const owned=Array.isArray(req.body.owned_issues)?req.body.owned_issues:[];
  const details=req.body.issue_details && typeof req.body.issue_details==="object" && !Array.isArray(req.body.issue_details)?req.body.issue_details:{};
  if(owned.length>599 || JSON.stringify(details).length>80000) return res.status(400).json({error:"Collection trop volumineuse."});
  await pool.query("INSERT INTO collections(user_id,owned_issues,issue_details,updated_at) VALUES($1,$2::jsonb,$3::jsonb,NOW()) ON CONFLICT(user_id) DO UPDATE SET owned_issues=EXCLUDED.owned_issues,issue_details=EXCLUDED.issue_details,updated_at=NOW()",[req.user.id,JSON.stringify(owned),JSON.stringify(details)]);
  res.json({ok:true});
 }catch(e){next(e)}
});
app.post("/api/logout",auth,async(req,res,next)=>{
 try{await pool.query("DELETE FROM sessions WHERE token_hash=$1",[hashToken(req.token)]);res.json({ok:true})}catch(e){next(e)}
});
app.use((err,req,res,next)=>{console.error(err);res.status(500).json({error:"Une erreur est survenue. Réessaie plus tard."})});
const port=process.env.PORT||3000;
(dbUrl?init():Promise.resolve()).then(()=>app.listen(port,"0.0.0.0",()=>console.log("API prête sur "+port))).catch(e=>{console.error(e);process.exit(1)});
