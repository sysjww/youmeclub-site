const ORIGIN = 'https://youmeclub.com';
const POLICY = '2026-12-13';
const COOKIE = '__Host-ymc';
const SESSION_SECONDS = 7 * 86400;
const encoder = new TextEncoder();
const companions = new Set(['emma','sofia','maya','elena','rose','liam','marcus','diego','robert','james']);
const now = () => Math.floor(Date.now()/1000);
const failure = (code,status=400) => { const error=new Error(code); error.status=status; throw error; };
const hex = bytes => Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const random = size => hex(crypto.getRandomValues(new Uint8Array(size)));
const unhex = text => Uint8Array.from(text.match(/../g)||[],b=>parseInt(b,16));
async function digest(text) { return hex(await crypto.subtle.digest('SHA-256',encoder.encode(text))); }
async function hmac(secret,text) {
 const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return hex(await crypto.subtle.sign('HMAC',key,encoder.encode(text)));
}
function constantEqual(left,right) {
 if(typeof left!=='string'||typeof right!=='string'||left.length!==right.length) return false;
 let difference=0; for(let i=0;i<left.length;i++) difference|=left.charCodeAt(i)^right.charCodeAt(i);
 return difference===0;
}
function configured(env) {
 return env.SITE_ORIGIN===ORIGIN && !!env.DB && typeof env.EMAIL?.send==='function'
  && /^[0-9a-f]{64}$/i.test(env.PROFILE_KEY||'') && (env.AUTH_SECRET||'').length>=64;
}
async function seal(env,value,userId,field) {
 const key=await crypto.subtle.importKey('raw',unhex(env.PROFILE_KEY),'AES-GCM',false,['encrypt']);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(userId+':'+field)},key,encoder.encode(JSON.stringify(value)));
 return hex(iv)+'.'+hex(body);
}
async function unseal(env,value,userId,field) {
 const [iv,body]=value.split('.');
 const key=await crypto.subtle.importKey('raw',unhex(env.PROFILE_KEY),'AES-GCM',false,['decrypt']);
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unhex(iv),additionalData:encoder.encode(userId+':'+field)},key,unhex(body));
 return JSON.parse(new TextDecoder().decode(plain));
}
async function passwordHash(env,password,salt) {
 // Workers Web Crypto caps PBKDF2 at 100,000 iterations. A separate server-only pepper
 // prevents offline guessing from a database-only disclosure.
 const peppered=await hmac(env.AUTH_SECRET,'password:'+password);
 const key=await crypto.subtle.importKey('raw',encoder.encode(peppered),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:unhex(salt),iterations:100000},key,256));
}
function normalizeEmail(value) {
 const email=typeof value==='string'?value.trim().toLowerCase():'';
 if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) failure('INVALID_EMAIL');
 return email;
}
function validPassword(value) { return typeof value==='string' && value.length>=12 && value.length<=128; }
function cleanProfile(value) {
 if(!value||typeof value!=='object'||Array.isArray(value)) failure('INVALID_PROFILE');
 const nickname=typeof value.nickname==='string'?value.nickname.trim():'';
 const interests=typeof value.interests==='string'?value.interests.trim():'';
 if(!nickname||nickname.length>60||interests.length>1000||!companions.has(value.companion)||
 !['friend','romantic'].includes(value.relationship)||typeof value.memoryConsent!=='boolean') failure('INVALID_PROFILE');
 return {nickname,companion:value.companion,relationship:value.relationship,interests,memoryConsent:value.memoryConsent};
}
async function jsonBody(request) {
 if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||'')) failure('JSON_REQUIRED',415);
 if(Number(request.headers.get('content-length')||0)>8192) failure('BODY_TOO_LARGE',413);
 if(!request.body) failure('INVALID_JSON');
 const reader=request.body.getReader(); let size=0; const chunks=[];
 for(;;) {
  const {done,value}=await reader.read(); if(done) break;
  size+=value.byteLength; if(size>8192) { await reader.cancel(); failure('BODY_TOO_LARGE',413); } chunks.push(value);
 }
 const bytes=new Uint8Array(size); let offset=0; for(const part of chunks) { bytes.set(part,offset); offset+=part.byteLength; }
 let value; try { value=JSON.parse(new TextDecoder().decode(bytes)); } catch { failure('INVALID_JSON'); }
 if(!value||typeof value!=='object'||Array.isArray(value)) failure('INVALID_JSON');
 return value;
}
function json(value,status=200,cookie) {
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private',
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Cookie, Origin'};
 if(cookie) headers['Set-Cookie']=cookie;
 return new Response(JSON.stringify(value),{status,headers});
}
const sessionCookie=token=>COOKIE+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+SESSION_SECONDS;
const clearCookie=()=>COOKIE+'=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0';
const stmt=(env,sql,...args)=>env.DB.prepare(sql).bind(...args);
async function limit(env,bucket,max=10) {
 const period=Math.floor(now()/900);
 const key=await hmac(env.AUTH_SECRET,'rate:'+period+':'+bucket);
 const row=await stmt(env,'INSERT INTO rate_limits (key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count',key,(period+1)*900).first();
 if(row.count>max) failure('TRY_LATER',429);
}
async function findUser(env,email) {
 return stmt(env,'SELECT * FROM users WHERE email_hash=?',await hmac(env.AUTH_SECRET,'email:'+email)).first();
}
async function session(request,env,required=false) {
 const token=(request.headers.get('cookie')||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
 if(!/^[0-9a-f]{64}$/.test(token||'')) { if(required) failure('LOGIN_REQUIRED',401); return null; }
 const row=await stmt(env,'SELECT s.token_hash, s.user_id, u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?',await digest(token),now()).first();
 if(!row) { if(required) failure('LOGIN_REQUIRED',401); return null; }
 return {row,csrf:await hmac(env.AUTH_SECRET,'csrf:'+token)};
}
function requireCsrf(request,current) {
 if(!constantEqual(request.headers.get('X-CSRF-Token'),current.csrf)) failure('CSRF_FAILED',403);
}
async function publicUser(env,current) {
 return {id:current.row.id,email:await unseal(env,current.row.email_cipher,current.row.id,'email'),
  profile:await unseal(env,current.row.profile_cipher,current.row.id,'profile'),
  emailVerified:!!current.row.verified_at,csrf:current.csrf,remainingSeconds:0,orders:[]};
}
async function issueEmail(env,row,kind) {
 const token=random(32),time=now(),expiry=time+(kind==='verify'?86400:1800);
 await stmt(env,'INSERT INTO auth_tokens (token_hash,user_id,kind,expires_at,created_at) VALUES (?,?,?,?,?)',
  await digest(token),row.id,kind,expiry,time).run();
 const email=await unseal(env,row.email_cipher,row.id,'email');
 const route=kind==='verify'?'verify':'reset';
 const link=ORIGIN+'/#/'+route+'?token='+token;
 try {
  await env.EMAIL.send({from:'hello@youmeclub.com',to:email,
   subject:kind==='verify'?'Confirm your YouMeClub email':'Reset your YouMeClub password',
   text:(kind==='verify'?'Confirm your email to finish creating your YouMeClub profile.':'Use this link to choose a new YouMeClub password.')+
    '\n\n'+link+'\n\nThis link expires in '+(kind==='verify'?'24 hours':'30 minutes')+
    '. If you did not request this, ignore this email.\n\nYouMeClub · AI partners and friends · Adults 18+'});
 } catch (error) {
  console.error('EMAIL_SEND_FAILED', String(error?.message||error).replace(/https?:\/\/\S+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+|[a-f0-9]{64}/gi,'[redacted]').slice(0,500));
  await stmt(env,'DELETE FROM auth_tokens WHERE token_hash=?',await digest(token)).run();
  failure('EMAIL_UNAVAILABLE',503);
 }
}
async function register(request,env,data) {
 const email=normalizeEmail(data.email);
 if(!validPassword(data.password)||data.adult!==true||data.acceptedTermsVersion!==POLICY) failure('REGISTRATION_FIELDS_REQUIRED');
 const profile=cleanProfile(data.profile);
 await limit(env,'register-email:'+email,3);
 let row=await findUser(env,email);
 if(row) return json({checkEmail:true,user:null},202);
 const id=crypto.randomUUID(),salt=random(16),time=now();
 const emailCipher=await seal(env,email,id,'email'),profileCipher=await seal(env,profile,id,'profile');
 const hashed=await passwordHash(env,data.password,salt);
 try {
  await stmt(env,'INSERT INTO users (id,email_hash,email_cipher,profile_cipher,password_hash,password_salt,policy_version,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
   id,await hmac(env.AUTH_SECRET,'email:'+email),emailCipher,profileCipher,hashed,salt,POLICY,time,time).run();
 } catch(error) {
  if(await findUser(env,email)) return json({checkEmail:true,user:null},202);
  throw error;
 }
 row=await findUser(env,email);
 await issueEmail(env,row,'verify');
 return json({checkEmail:true,user:null},202);
}
async function login(request,env,data) {
 const email=normalizeEmail(data.email);
 if(typeof data.password!=='string'||data.password.length>128) failure('INVALID_LOGIN',401);
 await limit(env,'login-email:'+email,10);
 const row=await findUser(env,email);
 const candidate=await passwordHash(env,data.password,row?.password_salt||'0'.repeat(32));
 if(!row||!constantEqual(candidate,row.password_hash)) failure('INVALID_LOGIN',401);
 if(!row.verified_at) failure('VERIFY_EMAIL',403);
 const token=random(32),tokenHash=await digest(token),time=now();
 await stmt(env,'INSERT INTO sessions (token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)',tokenHash,row.id,time+SESSION_SECONDS,time).run();
 return json({user:await publicUser(env,{row,csrf:await hmac(env.AUTH_SECRET,'csrf:'+token)})},200,sessionCookie(token));
}
async function verify(env,data) {
 if(!/^[0-9a-f]{64}$/.test(data.token||'')) failure('TOKEN_INVALID');
 const hashed=await digest(data.token),time=now();
 const result=await env.DB.batch([
  stmt(env,"UPDATE users SET verified_at=COALESCE(verified_at,?),updated_at=? WHERE id=(SELECT user_id FROM auth_tokens WHERE token_hash=? AND kind='verify' AND used_at IS NULL AND expires_at>?) RETURNING id",time,time,hashed,time),
  stmt(env,"UPDATE auth_tokens SET used_at=? WHERE token_hash=? AND kind='verify' AND used_at IS NULL AND expires_at>?",time,hashed,time)
 ]);
 if(!result[0].results?.length) failure('TOKEN_INVALID');
 return json({verified:true});
}
async function recover(env,data,kind) {
 const email=normalizeEmail(data.email);
 await limit(env,kind+'-email:'+email,3);
 const row=await findUser(env,email);
 if(row&&(kind==='reset'?!!row.verified_at:!row.verified_at)) await issueEmail(env,row,kind);
 return json({checkEmail:true},202);
}
async function resetPassword(env,data) {
 if(!/^[0-9a-f]{64}$/.test(data.token||'')) failure('TOKEN_INVALID');
 if(!validPassword(data.password)) failure('PASSWORD_REQUIRED');
 const hashed=await digest(data.token),time=now(),salt=random(16);
 const password=await passwordHash(env,data.password,salt);
 const result=await env.DB.batch([
  stmt(env,"UPDATE users SET password_hash=?,password_salt=?,updated_at=? WHERE id=(SELECT user_id FROM auth_tokens WHERE token_hash=? AND kind='reset' AND used_at IS NULL AND expires_at>?) RETURNING id",password,salt,time,hashed,time),
  stmt(env,"DELETE FROM sessions WHERE user_id=(SELECT user_id FROM auth_tokens WHERE token_hash=? AND kind='reset' AND used_at IS NULL AND expires_at>?)",hashed,time),
  stmt(env,"UPDATE auth_tokens SET used_at=? WHERE user_id=(SELECT user_id FROM auth_tokens WHERE token_hash=? AND kind='reset' AND used_at IS NULL AND expires_at>?) AND kind='reset' AND used_at IS NULL",time,hashed,time)
 ]);
 if(!result[0].results?.length) failure('TOKEN_INVALID');
 return json({reset:true},200,clearCookie());
}
async function handle(request,env) {
 const url=new URL(request.url),method=request.method,path=url.pathname;
 if(url.origin!==ORIGIN||url.username||url.password) failure('WRONG_ORIGIN',403);
 if(!path.startsWith('/api/')) failure('NOT_FOUND',404);
 const writes=!['GET','HEAD','OPTIONS'].includes(method);
 if(writes&&(request.headers.get('Origin')!==ORIGIN||request.headers.get('Sec-Fetch-Site')==='cross-site')) failure('WRONG_ORIGIN',403);
 if(method==='OPTIONS') failure('NOT_ALLOWED',405);
 if(method==='GET'&&path==='/api/capabilities') {
  let ready=false;
  if(configured(env)&&env.MEMBERS_ENABLED==='true') {
   const schema=await env.DB.prepare('SELECT version FROM schema_version WHERE version=1').first();
   ready=!!schema;
  }
  return json({api:'youmeclub-v5',accountsEnabled:ready,emailVerificationEnabled:ready,passwordRecoveryEnabled:ready,
   cardCheckoutReady:false,paymentMode:'disabled',policyVersion:POLICY});
 }
 if(path==='/api/checkout') failure('CARD_PROCESSING_NOT_CONFIGURED',503);
 if(!configured(env)||env.MEMBERS_ENABLED!=='true') failure('ACCOUNTS_NOT_OPEN',503);
 if(method==='GET'&&path==='/api/me') {
  const current=await session(request,env); return json({user:current?await publicUser(env,current):null});
 }
 const data=writes?await jsonBody(request):{};
 if(writes) await limit(env,'ip:'+path+':'+(request.headers.get('CF-Connecting-IP')||'unknown'),path==='/api/login'?30:15);
 if(method==='POST'&&path==='/api/register') return register(request,env,data);
 if(method==='POST'&&path==='/api/login') return login(request,env,data);
 if(method==='POST'&&path==='/api/verify-email') return verify(env,data);
 if(method==='POST'&&path==='/api/resend-verification') return recover(env,data,'verify');
 if(method==='POST'&&path==='/api/request-password-reset') return recover(env,data,'reset');
 if(method==='POST'&&path==='/api/reset-password') return resetPassword(env,data);
 if((method==='PATCH'&&path==='/api/profile')||(method==='POST'&&path==='/api/logout')||(method==='DELETE'&&path==='/api/account')) {
  const current=await session(request,env,true); requireCsrf(request,current);
  if(path==='/api/logout') {
   await stmt(env,'DELETE FROM sessions WHERE token_hash=?',current.row.token_hash).run();
   return json({signedOut:true},200,clearCookie());
  }
  if(path==='/api/account') {
   if(data.confirm!=='DELETE'||!validPassword(data.password)) failure('DELETE_CONFIRMATION_REQUIRED');
   if(!constantEqual(await passwordHash(env,data.password,current.row.password_salt),current.row.password_hash)) failure('INVALID_LOGIN',401);
   await stmt(env,'DELETE FROM users WHERE id=?',current.row.id).run();
   return json({deleted:true},200,clearCookie());
  }
  const profile=cleanProfile(data);
  const encrypted=await seal(env,profile,current.row.id,'profile');
  await stmt(env,'UPDATE users SET profile_cipher=?,updated_at=? WHERE id=?',encrypted,now(),current.row.id).run();
  current.row.profile_cipher=encrypted;
  return json({user:await publicUser(env,current)});
 }
 failure('NOT_FOUND',404);
}
export default {
 async fetch(request,env) {
  try { return await handle(request,env); }
  catch(error) { return json({error:error.status?error.message:'SERVICE_UNAVAILABLE'},error.status||503); }
 },
 async scheduled(event,env) {
  if(!env.DB) return;
  const time=now();
  await env.DB.batch([
   stmt(env,'DELETE FROM sessions WHERE expires_at<=?',time),
   stmt(env,'DELETE FROM auth_tokens WHERE expires_at<=? OR used_at IS NOT NULL',time),
   stmt(env,'DELETE FROM rate_limits WHERE expires_at<=?',time),
   stmt(env,'DELETE FROM users WHERE verified_at IS NULL AND created_at<?',time-7*86400)
  ]);
 }
};
export { cleanProfile, normalizeEmail, constantEqual, configured, passwordHash };
