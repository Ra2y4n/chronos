import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { events, civilizations, personalities, eras, quiz, all, categories, regions, imageCredits } from '../public/data.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../public');
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const hash=s=>createHash('sha256').update(s).digest('hex');
export function search(q='',type='',region=''){
 const words=q.toLowerCase().trim().split(/\s+/).filter(Boolean);
 return all.filter(x=>(!type||x.type===type)&&(!region||x.region===region)&&words.every(w=>[x.name,x.summary,x.region,x.category,x.role,x.government,x.year,x.start,x.end].join(' ').toLowerCase().includes(w))).sort((a,b)=>(b.name.toLowerCase().includes(q.toLowerCase())?1:0)-(a.name.toLowerCase().includes(q.toLowerCase())?1:0));
}
export function createApp({database=':memory:'}={}){
 if(database!==':memory:') mkdirSync(dirname(resolve(database)),{recursive:true});
 const db=new DatabaseSync(database);
 db.exec('PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password TEXT NOT NULL); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER REFERENCES users(id),expires INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS bookmarks(user_id INTEGER REFERENCES users(id),entity_id TEXT NOT NULL,PRIMARY KEY(user_id,entity_id)); CREATE TABLE IF NOT EXISTS collections(id INTEGER PRIMARY KEY,user_id INTEGER REFERENCES users(id),name TEXT NOT NULL); CREATE TABLE IF NOT EXISTS collection_items(collection_id INTEGER REFERENCES collections(id) ON DELETE CASCADE,entity_id TEXT NOT NULL,PRIMARY KEY(collection_id,entity_id)); CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY,user_id INTEGER REFERENCES users(id),score INTEGER NOT NULL,total INTEGER NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);');
 db.exec([
 'CREATE INDEX IF NOT EXISTS collection_owner ON collections(user_id)',
 'CREATE INDEX IF NOT EXISTS latest_attempt ON attempts(user_id,id DESC)',
 'CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires)'
 ].join(';'));
 const limits=new Map();
 const cleanup=setInterval(()=>{
 const now=Date.now();
 db.prepare('DELETE FROM sessions WHERE expires<=?').run(now);
 for(const [key,value] of limits)if(now-value.since>60000)limits.delete(key);
 },60000);
 cleanup.unref();
 const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'); const path=url.pathname; const method=req.method;
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https://upload.wikimedia.org https://commons.wikimedia.org data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'");
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
  const fail=(status,error)=>send(status,{error});
  const cookie=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('chronos='))?.slice(8);
  const user=cookie?db.prepare('SELECT users.id,email,name FROM sessions JOIN users ON users.id=sessions.user_id WHERE token=? AND expires>?').get(hash(cookie),Date.now()):null;
  const body=async()=>{let raw='';for await(const c of req){raw+=c;if(raw.length>32000)throw Object.assign(new Error('Request too large'),{status:413});}try{
 const parsed=JSON.parse(raw||'{}');
 if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error();
 return parsed;
 }catch{throw Object.assign(new Error('Invalid JSON'),{status:400})}};
  const session=id=>{const token=randomBytes(32).toString('hex');db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token),id,Date.now()+7*86400000);res.setHeader('Set-Cookie','chronos='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800'+(process.env.NODE_ENV==='production'?'; Secure':''));};
  try{
   if(path.startsWith('/api/')){
    if(method!=='GET' && req.headers.origin && new URL(req.headers.origin).host!==req.headers.host)return fail(403,'Cross-origin request rejected');
    if(path==='/api/health')return send(200,{status:'ok',database:db.prepare('SELECT 1 AS ok').get().ok===1});
    if(path==='/api/catalog')return send(200,{events,civilizations,personalities,eras,categories,regions,imageCredits});
    if(path==='/api/search'){
 const offset=Number(url.searchParams.get('offset')??0),limit=Number(url.searchParams.get('limit')??all.length);
 if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>500)return fail(400,'Invalid search page');
 const matches=search(url.searchParams.get('q')||'',url.searchParams.get('type')||'',url.searchParams.get('region')||'');
 res.setHeader('X-Total-Count',String(matches.length));
 return send(200,matches.slice(offset,offset+limit));
 }
    if(path==='/api/events'){const from=Number(url.searchParams.get('from')||-3500),to=Number(url.searchParams.get('to')||2025);if(![from,to].every(n=>Number.isSafeInteger(n)&&n!==0)||from>to)return fail(400,'Provide an ordered range of whole years without year zero');
 return send(200,events.filter(e=>e.year>=from&&e.year<=to&&(!url.searchParams.get('category')||e.category===url.searchParams.get('category'))&&(!url.searchParams.get('region')||e.region===url.searchParams.get('region'))));}
    if(path==='/api/civilizations')return send(200,civilizations);
    if(path==='/api/personalities')return send(200,personalities);
    if(path==='/api/eras')return send(200,eras);
    if(path.startsWith('/api/entity/')){const x=all.find(x=>x.id===path.split('/').at(-1));return x?send(200,x):fail(404,'Entity not found');}
    if(path==='/api/quiz'&&method==='GET')return send(200,quiz.map(({answer,explanation,...q})=>q));
    if(path==='/api/quiz'&&method==='POST'){const b=await body();if(!Array.isArray(b.answers)||b.answers.length!==quiz.length||b.answers.some(x=>!Number.isInteger(x)||x<0||x>3))return fail(400,'Choose an option for every question');const results=quiz.map((q,i)=>({correct:b.answers[i]===q.answer,answer:q.answer,explanation:q.explanation}));const score=results.filter(x=>x.correct).length;if(user)db.prepare('INSERT INTO attempts(user_id,score,total) VALUES(?,?,?)').run(user.id,score,quiz.length);return send(200,{score,total:quiz.length,results});}
    if(path==='/api/auth/me')return send(200,{user:user||null});
    if(['/api/auth/register','/api/auth/login'].includes(path)&&method==='POST'){
     const ip=req.socket.remoteAddress,now=Date.now(),entry=limits.get(ip)||{since:now,count:0};if(now-entry.since>60000){entry.since=now;entry.count=0;}entry.count++;limits.set(ip,entry);if(entry.count>15)return fail(429,'Please try again in a minute');
     const b=await body(),email=String(b.email||'').trim().toLowerCase(),password=String(b.password||'');
     if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>150||password.length<8||password.length>128)return fail(400,'Use a valid email and password of 8–128 characters');
     if(path.endsWith('register')){const name=String(b.name||'').trim();if(!name||name.length>80)return fail(400,'Enter a display name');if(db.prepare('SELECT id FROM users WHERE email=?').get(email))return fail(409,'Account already exists');const salt=randomBytes(16).toString('hex');const id=db.prepare('INSERT INTO users(email,name,password) VALUES(?,?,?)').run(email,name,salt+':'+scryptSync(password,salt,64).toString('hex')).lastInsertRowid;session(id);return send(201,{user:{id:Number(id),email,name}});}else{const u=db.prepare('SELECT * FROM users WHERE email=?').get(email);const [salt,stored]=(u?.password||'0:'+('0'.repeat(128))).split(':');const ok=timingSafeEqual(Buffer.from(stored,'hex'),scryptSync(password,salt,64));if(!u||!ok)return fail(401,'Invalid email or password');session(u.id);return send(200,{user:{id:u.id,email:u.email,name:u.name}});}
    }
    if(path==='/api/auth/logout'&&method==='POST'){if(cookie)db.prepare('DELETE FROM sessions WHERE token=?').run(hash(cookie));res.setHeader('Set-Cookie','chronos=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');return send(200,{ok:true});}
    if(!user)return fail(401,'Sign in first');
    if(path==='/api/dashboard')return send(200,{bookmarks:db.prepare('SELECT entity_id FROM bookmarks WHERE user_id=?').all(user.id).map(r=>r.entity_id),collections:db.prepare('SELECT * FROM collections WHERE user_id=?').all(user.id).map(c=>({...c,items:db.prepare('SELECT entity_id FROM collection_items WHERE collection_id=?').all(c.id).map(x=>x.entity_id)})),attempts:db.prepare('SELECT score,total,created FROM attempts WHERE user_id=? ORDER BY id DESC').all(user.id)});
    if(path==='/api/bookmarks'&&method==='POST'){const {id}=await body();if(!all.some(x=>x.id===id))return fail(400,'Unknown entity');const existing=db.prepare('SELECT 1 FROM bookmarks WHERE user_id=? AND entity_id=?').get(user.id,id);if(existing)db.prepare('DELETE FROM bookmarks WHERE user_id=? AND entity_id=?').run(user.id,id);else db.prepare('INSERT INTO bookmarks VALUES(?,?)').run(user.id,id);return send(200,{saved:!existing});}
    if(path==='/api/collections'&&method==='POST'){const b=await body(),name=String(b.name||'').trim();if(!name||name.length>100)return fail(400,'Enter a collection name');const id=db.prepare('INSERT INTO collections(user_id,name) VALUES(?,?)').run(user.id,name).lastInsertRowid;return send(201,{id:Number(id),name});}
    const match=path.match(/^\/api\/collections\/(\d+)$/);if(match){const id=Number(match[1]);if(!db.prepare('SELECT id FROM collections WHERE id=? AND user_id=?').get(id,user.id))return fail(404,'Collection not found');if(method==='DELETE'){db.prepare('DELETE FROM collections WHERE id=?').run(id);return send(200,{ok:true});}if(method==='PATCH'){const b=await body();
 if(!('name' in b)&&!('entityId' in b))return fail(400,'Provide a name or entry');
 if('name' in b&&(typeof b.name!=='string'||!b.name.trim()||b.name.length>100))return fail(400,'Invalid collection name');
 if('entityId' in b&&!all.some(x=>x.id===b.entityId))return fail(400,'Unknown entry');
 if('remove' in b&&typeof b.remove!=='boolean')return fail(400,'Invalid removal flag');
 if(typeof b.name==='string'&&b.name.trim()&&b.name.length<=100)db.prepare('UPDATE collections SET name=? WHERE id=?').run(b.name.trim(),id);if(b.entityId&&all.some(x=>x.id===b.entityId)){if(b.remove)db.prepare('DELETE FROM collection_items WHERE collection_id=? AND entity_id=?').run(id,b.entityId);else db.prepare('INSERT OR IGNORE INTO collection_items VALUES(?,?)').run(id,b.entityId);}return send(200,{ok:true});}}
    return fail(404,'Unknown endpoint');
   }
   if(method!=='GET'&&method!=='HEAD')return fail(405,'Method not allowed');
   let file=resolve(root,'.'+decodeURIComponent(path));
   if(file!==root&&!file.startsWith(root+'\\')&&!file.startsWith(root+'/'))return fail(403,'Forbidden');
   try{if(!(await stat(file)).isFile())file=resolve(root,'index.html');}catch{if(extname(path))return fail(404,'File not found');file=resolve(root,'index.html');}
   const data=await readFile(file);
 const etag='"'+hash(data)+'"';
 res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
 res.setHeader('ETag',etag);
 if(req.headers['if-none-match']===etag){res.writeHead(304);res.end();return}
 res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(method==='HEAD'?undefined:data);
  }catch(e){console.error(e.message);fail(e.status||500,e.status?e.message:'Unexpected server error');}
 });
 server.on('close',()=>{clearInterval(cleanup);db.close()});return server;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const port=Number(process.env.PORT||3000);createApp({database:process.env.DATABASE_PATH||'data/chronos.sqlite'}).listen(port,'0.0.0.0',()=>console.log('Chronos listening on http://localhost:'+port));}
