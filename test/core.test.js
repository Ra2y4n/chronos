import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp,search } from '../src/server.js';
import { all,events,civilizations,personalities,eras,quiz } from '../public/data.js';
test('catalog integrity and coverage',()=>{assert.equal(new Set(all.map(x=>x.id)).size,all.length);assert.ok(events.length>=60);assert.ok(civilizations.length>=20);assert.ok(personalities.length>=20);assert.equal(eras.length,10);assert.ok(events.every(e=>Math.abs(e.lat)<=90&&Math.abs(e.lon)<=180));assert.ok(civilizations.every(x=>x.start<x.end));});
test('search supports title, region, year and type',()=>{assert.ok(search('Ashoka').length);assert.ok(search('1947').some(x=>x.id==='indian-independence-and-partition'));assert.ok(search('India','event','South Asia').every(x=>x.region==='South Asia'&&x.type==='event'));});
test('API, authentication, bookmarks, collections, quiz and deep links',async t=>{
 const app=createApp();await new Promise((resolve,reject)=>{app.once('error',reject);app.listen(0,'127.0.0.1',resolve)});t.after(()=>new Promise(r=>app.close(r)));
 const base='http://127.0.0.1:'+app.address().port;let cookie;
 async function req(path,method='GET',body){const r=await fetch(base+path,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{})},body:body?JSON.stringify(body):undefined});const c=r.headers.get('set-cookie');if(c)cookie=c.split(';')[0];return {status:r.status,data:await r.json()}}
 assert.equal((await req('/api/health')).data.database,true);
 assert.ok((await req('/api/events?from=1900&to=2000&region=South+Asia')).data.every(x=>x.year>=1900&&x.year<=2000&&x.region==='South Asia'));
 assert.equal((await req('/api/dashboard')).status,401);
 assert.equal((await req('/api/auth/register','POST',{name:'Tester',email:'test@example.invalid',password:'test-password-123'})).status,201);
 assert.equal((await req('/api/auth/me')).data.user.name,'Tester');
 assert.equal((await req('/api/bookmarks','POST',{id:events[0].id})).data.saved,true);
 assert.deepEqual((await req('/api/dashboard')).data.bookmarks,[events[0].id]);
 let c=(await req('/api/collections','POST',{name:'World history'})).data;
 await req('/api/collections/'+c.id,'PATCH',{name:'Ancient history',entityId:events[0].id});
 assert.equal((await req('/api/dashboard')).data.collections[0].name,'Ancient history');
 assert.deepEqual((await req('/api/dashboard')).data.collections[0].items,[events[0].id]);
 assert.equal((await req('/api/quiz','POST',{answers:quiz.map(q=>q.answer)})).data.score,quiz.length);
 assert.equal((await req('/api/dashboard')).data.attempts.length,1);
 assert.equal((await req('/api/collections/'+c.id,'DELETE')).status,200);
 assert.equal((await req('/api/auth/logout','POST')).status,200);
 assert.equal((await req('/api/dashboard')).status,401);
 assert.equal((await req('/api/auth/login','POST',{email:'test@example.invalid',password:'bad-password'})).status,401);
 assert.equal((await req('/api/auth/login','POST',{email:'test@example.invalid',password:'test-password-123'})).status,200);
 assert.equal((await fetch(base+'/atlas')).status,200);
 assert.match(await (await fetch(base+'/atlas')).text(),/Chronos/);
});

test('private endpoints require a session and quiz answers are validated',async t=>{
 const app=createApp();
 await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>app.close(resolve)));
 const base='http://127.0.0.1:'+app.address().port+'/api/';
 for(const path of ['dashboard','bookmarks','collections']) {
  const response=await fetch(base+path,{method:path==='dashboard'?'GET':'POST'});
  assert.equal(response.status,401,path);
 }
 const questions=await (await fetch(base+'quiz')).json();
 assert.equal(questions.length,quiz.length);
 assert.ok(questions.every(q=>!('answer' in q)&&!('explanation' in q)));
 const response=await fetch(base+'quiz',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({answers:[]})});
 assert.equal(response.status,400);
});

test('catalog geography is valid',async()=>{
 const {regions,categories}=await import('../public/data.js');
 for(const item of [...events,...civilizations]){
  assert.ok(regions.includes(item.region),item.id);
  assert.ok(Number.isFinite(item.lat)&&Math.abs(item.lat)<=90,item.id);
  assert.ok(Number.isFinite(item.lon)&&Math.abs(item.lon)<=180,item.id);
  if(item.type==='event')assert.ok(categories.includes(item.category),item.id);
 }
});

test('quiz records have unambiguous answers',()=>{
 assert.equal(new Set(quiz.map(q=>q.id)).size,quiz.length);
 for(const q of quiz){
  assert.equal(new Set(q.options).size,4);
  assert.ok(Number.isInteger(q.answer)&&q.options[q.answer]);
  assert.ok(q.explanation.trim().length>10);
 }
});

async function endpoint(t){
 const app=createApp();
 await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>app.close(resolve)));
 return 'http://127.0.0.1:'+app.address().port;
}
test('chronological filters reject invalid years',async t=>{
 const base=await endpoint(t);
 for(const q of ['from=0','from=1939&to=1914','to=x','from=1.5'])assert.equal((await fetch(base+'/api/events?'+q)).status,400);
 const rows=await (await fetch(base+'/api/events?from=-500&to=-1')).json();
 assert.ok(rows.length&&rows.every(x=>x.year<0&&x.year>=-500));
});

test('search page boundaries',async t=>{
 const base=await endpoint(t);
 const page=await fetch(base+'/api/search?offset=2&limit=3');
 assert.equal(Number(page.headers.get('x-total-count')),all.length);
 assert.deepEqual((await page.json()).map(x=>x.id),search().slice(2,5).map(x=>x.id));
 assert.equal((await fetch(base+'/api/search?limit=-1')).status,400);
});

test('SPA routes revalidate using content hashes',async t=>{
 const base=await endpoint(t);
 const home=await fetch(base+'/timeline');
 const tag=home.headers.get('etag');
 assert.ok(tag);
 assert.equal((await fetch(base+'/atlas',{headers:{'If-None-Match':tag}})).status,304);
 assert.equal((await fetch(base+'/missing.js')).status,404);
});

test('JSON endpoints require object bodies',async t=>{
 const base=await endpoint(t);
 for(const body of ['null','[]','true','{']){
 const response=await fetch(base+'/api/quiz',{method:'POST',headers:{'Content-Type':'application/json'},body});
 assert.equal(response.status,400);
 assert.ok((await response.json()).error);
 }
});
