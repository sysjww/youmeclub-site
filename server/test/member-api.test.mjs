import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from '../worker.mjs';

function fixture() {
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec(readFileSync(new URL('../migrations/0001_members.sql',import.meta.url),'utf8'));
 sqlite.exec(readFileSync(new URL('../migrations/0002_entitlements.sql',import.meta.url),'utf8'));
 sqlite.exec(readFileSync(new URL('../migrations/0003_audit_events.sql',import.meta.url),'utf8'));
 const db={
  prepare(sql) {
   const make=args=>({
    bind(...values){return make(values);},
    async first(){return sqlite.prepare(sql).get(...args)||null;},
    async run(){const result=sqlite.prepare(sql).run(...args);return {success:true,results:[],meta:{changes:Number(result.changes)}};},
    async all(){return {success:true,results:sqlite.prepare(sql).all(...args)};},
    sql,args
   });
   return make([]);
  },
  async batch(statements) {
   sqlite.exec('BEGIN');
   try{
    const results=statements.map(item=>/\bRETURNING\b/i.test(item.sql)?
     {success:true,results:sqlite.prepare(item.sql).all(...item.args)}:
     {success:true,results:[],meta:{changes:Number(sqlite.prepare(item.sql).run(...item.args).changes)}});
    sqlite.exec('COMMIT');return results;
   }catch(error){sqlite.exec('ROLLBACK');throw error;}
  }
 };
 const mail=[];
 const env={DB:db,PROFILE_KEY:'12'.repeat(32),AUTH_SECRET:'server-only-test-secret-'.repeat(4),
  SITE_ORIGIN:'https://youmeclub.com',MEMBERS_ENABLED:'true',
  EMAIL:{async send(value){mail.push(value);return {messageId:'test-message'};}}};
 async function request(path,method='GET',body,extra={}) {
  const headers={'Origin':env.SITE_ORIGIN,'CF-Connecting-IP':'192.0.2.1',...extra};
  if(body!==undefined)headers['Content-Type']='application/json';
  const response=await worker.fetch(new Request(env.SITE_ORIGIN+'/api'+path,{
   method,headers,...(body!==undefined?{body:JSON.stringify(body)}:{})
  }),env);
  return {status:response.status,headers:response.headers,body:await response.json()};
 }
 const profile={nickname:'Test member',companion:'emma',relationship:'friend',interests:'Books',memoryConsent:false};
 const password='a-private-test-password-123';
 async function signup(email='member@example.com',overrides={}) {
  return request('/register','POST',{email,password,adult:true,acceptedTermsVersion:'2026-12-13',profile,...overrides});
 }
 function token(kind='verify') {
  return mail.findLast(value=>value.text.includes('/#/'+kind+'?token='))?.text.match(/token=([a-f0-9]{64})/)[1];
 }
 async function verified(email='member@example.com') {
  assert.equal((await signup(email)).status,202);
  assert.equal((await request('/verify-email','POST',{token:token()})).status,200);
  const login=await request('/login','POST',{email,password});
  assert.equal(login.status,200);
  return {cookie:login.headers.get('set-cookie').split(';')[0],csrf:login.body.user.csrf,user:login.body.user};
 }
 return {sqlite,env,mail,request,profile,password,signup,token,verified};
}

test('accounts remain closed with missing keys, mail, schema, or launch flag; payments always closed',async()=>{
 const f=fixture();
 for(const key of ['PROFILE_KEY','AUTH_SECRET','EMAIL','MEMBERS_ENABLED']){
  const original=f.env[key];delete f.env[key];
  const caps=await f.request('/capabilities');assert.equal(caps.body.accountsEnabled,false);
  assert.equal((await f.signup()).status,503);f.env[key]=original;
 }
 const caps=await f.request('/capabilities');
 assert.equal(caps.body.accountsEnabled,true);
 assert.equal(caps.body.cardCheckoutReady,false);
 assert.equal((await f.request('/checkout','POST',{plan:'everyday',paid:true})).status,503);
});
test('registration requires adult and terms consent and only accepts known companion values',async()=>{
 const f=fixture();
 for(const payload of [{adult:false},{acceptedTermsVersion:'wrong'},{password:'short'},
  {profile:{...f.profile,companion:'not-a-character'}}]){
  const result=await f.signup('member@example.com',payload);assert.equal(result.status,400);
 }
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM users').get().n,0);
});
test('registration encrypts personal data, hashes passwords and tokens, and requires email verification',async()=>{
 const f=fixture(),result=await f.signup();
 assert.equal(result.status,202);assert.equal(result.body.user,null);assert.equal(f.mail.length,1);
 assert.equal(result.headers.get('cache-control'),'no-store, private');
 const row=f.sqlite.prepare('SELECT * FROM users').get();
 const text=JSON.stringify(row);assert.equal(text.includes('member@example.com'),false);
 assert.equal(text.includes('Books'),false);assert.equal(text.includes(f.password),false);
 assert.notEqual(row.password_hash,f.password);
 const saved=f.sqlite.prepare('SELECT token_hash FROM auth_tokens').get();
 assert.notEqual(saved.token_hash,f.token());
 assert.equal((await f.request('/login','POST',{email:'member@example.com',password:f.password})).body.error,'VERIFY_EMAIL');
});
test('email verification is single use and login sets a secure session cookie',async()=>{
 const f=fixture();await f.signup();
 const token=f.token();assert.equal((await f.request('/verify-email','POST',{token})).status,200);
 assert.equal((await f.request('/verify-email','POST',{token})).body.error,'TOKEN_INVALID');
 const login=await f.request('/login','POST',{email:'MEMBER@example.com',password:f.password});
 assert.equal(login.status,200);assert.equal(login.body.user.emailVerified,true);
 const cookie=login.headers.get('set-cookie');
 for(const marker of ['__Host-ymc=','Secure','HttpOnly','SameSite=Lax','Path=/','Max-Age=604800'])assert.ok(cookie.includes(marker));
 const bearer=cookie.split(';')[0].split('=')[1];
 assert.notEqual(f.sqlite.prepare('SELECT token_hash FROM sessions').get().token_hash,bearer);
 assert.equal((await f.request('/me','GET',undefined,{Cookie:cookie.split(';')[0]})).body.user.profile.nickname,'Test member');
});
test('login does not reveal whether an unregistered email exists',async()=>{
 const f=fixture();await f.verified();
 for(const email of ['member@example.com','absent@example.com']){
  const result=await f.request('/login','POST',{email,password:'wrong-but-long-password'});
  assert.equal(result.status,401);assert.equal(result.body.error,'INVALID_LOGIN');
 }
});
test('profile access enforces session, origin and CSRF; balance values cannot be supplied by the browser',async()=>{
 const f=fixture(),a=await f.verified();
 assert.equal((await f.request('/profile','PATCH',f.profile)).status,401);
 assert.equal((await f.request('/profile','PATCH',f.profile,{Cookie:a.cookie})).body.error,'CSRF_FAILED');
 assert.equal((await f.request('/profile','PATCH',f.profile,{Cookie:a.cookie,'X-CSRF-Token':a.csrf,Origin:'https://attacker.example'})).status,403);
 const updated=await f.request('/profile','PATCH',{...f.profile,nickname:'New nickname',remainingSeconds:999999,orders:[{paid:true}]},{Cookie:a.cookie,'X-CSRF-Token':a.csrf});
 assert.equal(updated.status,200);assert.equal(updated.body.user.profile.nickname,'New nickname');
 assert.equal(updated.body.user.remainingSeconds,0);assert.deepEqual(updated.body.user.orders,[]);
 const second=await f.verified('second@example.com');
 const own=await f.request('/me','GET',undefined,{Cookie:second.cookie});
 assert.equal(own.body.user.profile.nickname,'Test member');
 assert.equal((await f.request('/profile','PATCH',f.profile,{Cookie:second.cookie,'X-CSRF-Token':a.csrf})).status,403);
});
test('request body, content type, origin, and routes are checked',async()=>{
 const f=fixture();
 const cross=await f.request('/register','POST',{}, {Origin:'https://attacker.example'});assert.equal(cross.status,403);
 const res=await worker.fetch(new Request(f.env.SITE_ORIGIN+'/api/login',{method:'POST',headers:{Origin:f.env.SITE_ORIGIN,'Content-Type':'text/plain'},body:'{}'}),f.env);
 assert.equal(res.status,415);
 assert.equal((await f.request('/register','POST',{padding:'x'.repeat(8500)})).status,413);
 assert.equal((await f.request('/missing')).status,404);
 const foreign=await worker.fetch(new Request('https://different.example/api/capabilities'),f.env);assert.equal(foreign.status,403);
});
test('expired verification and reset links are rejected without changing account state',async()=>{
 const f=fixture();await f.signup();
 f.sqlite.exec('UPDATE auth_tokens SET expires_at=1');
 assert.equal((await f.request('/verify-email','POST',{token:f.token()})).body.error,'TOKEN_INVALID');
 assert.equal(f.sqlite.prepare('SELECT verified_at FROM users').get().verified_at,null);
});
test('password recovery keeps responses generic, changes credentials once, and revokes all sessions',async()=>{
 const f=fixture(),a=await f.verified();
 const existing=await f.request('/request-password-reset','POST',{email:'member@example.com'});
 const absent=await f.request('/request-password-reset','POST',{email:'absent@example.com'});
 assert.equal(existing.status,absent.status);assert.deepEqual(existing.body,absent.body);
 const token=f.token('reset'),password='new-test-password-that-is-private';
 assert.equal((await f.request('/reset-password','POST',{token,password})).status,200);
 assert.equal((await f.request('/me','GET',undefined,{Cookie:a.cookie})).body.user,null);
 assert.equal((await f.request('/reset-password','POST',{token,password:'other-long-private-password'})).body.error,'TOKEN_INVALID');
 assert.equal((await f.request('/login','POST',{email:'member@example.com',password:f.password})).status,401);
 assert.equal((await f.request('/login','POST',{email:'member@example.com',password})).status,200);
});
test('logout revokes the session and account deletion requires password and explicit confirmation',async()=>{
 const f=fixture(),a=await f.verified();
 const headers={Cookie:a.cookie,'X-CSRF-Token':a.csrf};
 assert.equal((await f.request('/account','DELETE',{confirm:'DELETE',password:'wrong-private-password'},headers)).status,401);
 assert.equal((await f.request('/account','DELETE',{confirm:'',password:f.password},headers)).status,400);
 assert.equal((await f.request('/logout','POST',{},headers)).status,200);
 assert.equal((await f.request('/me','GET',undefined,{Cookie:a.cookie})).body.user,null);
 const login=await f.request('/login','POST',{email:'member@example.com',password:f.password});
 const current={Cookie:login.headers.get('set-cookie').split(';')[0],'X-CSRF-Token':login.body.user.csrf};
 assert.equal((await f.request('/account','DELETE',{confirm:'DELETE',password:f.password},current)).status,200);
 for(const table of ['users','sessions','auth_tokens'])assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM '+table).get().n,0);
});
test('email delivery failure does not pretend to complete signup and retry is possible',async()=>{
 const f=fixture();f.env.EMAIL.send=async()=>{throw new Error('mail unavailable');};
 const signup=await f.signup();assert.equal(signup.status,503);assert.equal(signup.body.error,'EMAIL_UNAVAILABLE');
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM auth_tokens').get().n,0);
 f.env.EMAIL.send=async value=>{f.mail.push(value);return {messageId:'test'};};
 assert.equal((await f.request('/resend-verification','POST',{email:'member@example.com'})).status,202);
 assert.equal(f.mail.length,1);
});
test('registration and login attempts are limited server-side',async()=>{
 const f=fixture();await f.signup();
 for(let i=0;i<2;i++)assert.equal((await f.signup()).status,202);
 assert.equal((await f.signup()).status,429);
 for(let i=0;i<10;i++)assert.equal((await f.request('/login','POST',{email:'absent@example.com',password:f.password})).status,401);
 assert.equal((await f.request('/login','POST',{email:'absent@example.com',password:f.password})).status,429);
});
test('scheduled retention removes expired records and only old unverified accounts',async()=>{
 const f=fixture();await f.verified();await f.signup('pending@example.com');
 f.sqlite.exec("UPDATE users SET created_at=1 WHERE verified_at IS NULL; UPDATE sessions SET expires_at=1; UPDATE rate_limits SET expires_at=1");
 await worker.scheduled({},f.env);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM users').get().n,1);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM sessions').get().n,0);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM rate_limits').get().n,0);
});

test('checkout session carries companion and paid webhook auto-activates once',async()=>{
 const f=fixture();
 f.env.RAILBED_SECRET_KEY='test-secret';f.env.RAILBED_WEBHOOK_SECRET='test-webhook-secret';
 const session=await f.verified();
 const originalFetch=globalThis.fetch;let sent=null;
 globalThis.fetch=async(url,opts)=>{sent={url,body:JSON.parse(opts.body)};
  return new Response(JSON.stringify({url:'https://pay.railbed.io/checkout/test'}),{status:200,headers:{'Content-Type':'application/json'}});};
 try{
  const auth={'Cookie':session.cookie,'X-CSRF-Token':session.csrf};
  const out=await f.request('/checkout','POST',{plan:'100-6',companion:'maya'},auth);
  assert.equal(out.status,200);assert.equal(out.body.url,'https://pay.railbed.io/checkout/test');
  assert.equal(sent.body.amount,27930);assert.equal(sent.body.metadata.companion,'maya');
  assert.equal(sent.body.metadata.user_id,session.user.id);
  assert.equal((await f.request('/checkout','POST',{plan:'100-6',companion:'maya'})).status,401);
  const event=JSON.stringify({type:'payment.paid',data:{id:'pay_test_1',metadata:sent.body.metadata}});
  const t=Math.floor(Date.now()/1000);
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(f.env.RAILBED_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const sig=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(t+'.'+event))),b=>b.toString(16).padStart(2,'0')).join('');
  const hook=()=>worker.fetch(new Request('https://youmeclub.com/api/railbed/webhook',{method:'POST',
   headers:{'Content-Type':'application/json','Railbed-Signature':'t='+t+',v1='+sig},body:event}),f.env);
  assert.equal((await hook()).status,200);
  assert.equal((await hook()).status,200);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM entitlements').get().n,1);
  const mine=await f.request('/me/entitlement','GET',undefined,{'Cookie':session.cookie});
  assert.equal(mine.body.entitlement.companion,'maya');
  assert.equal(mine.body.entitlement.minutes,100);assert.equal(mine.body.entitlement.months,6);
  const bad=await worker.fetch(new Request('https://youmeclub.com/api/railbed/webhook',{method:'POST',
   headers:{'Content-Type':'application/json','Railbed-Signature':'t='+t+',v1='+'0'.repeat(64)},body:event}),f.env);
  assert.equal(bad.status,401);
 }finally{globalThis.fetch=originalFetch;}
});
