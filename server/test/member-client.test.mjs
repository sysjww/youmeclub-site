import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

function clientContext() {
 const element={addEventListener(){},setAttribute(){},pause(){},paused:true,
  classList:{toggle(){},remove(){},add(){}},querySelector(){return null}};
 const main={innerHTML:''},notice={innerHTML:''};
 const context=vm.createContext({
  document:{querySelector:selector=>selector==='#main'?main:selector==='#notice'?notice:element,querySelectorAll:()=>[],addEventListener(){},documentElement:{},body:element},
  localStorage:{getItem:()=>null},location:{hash:'#/home',protocol:'file:'},URL,URLSearchParams,
  window:{addEventListener(){}},navigator:{},console,setTimeout,clearTimeout
 });
 const original=readFileSync(new URL('../../site-base-v4.txt',import.meta.url),'utf8');
 const start=original.indexOf('<script>')+8;
 const membership=original.indexOf('// v4: relationship-led membership review.',start);
 assert.ok(start>=8&&membership>start);
 vm.runInContext(original.slice(start,membership)+'\n'+readFileSync(new URL('../../release-v6.js',import.meta.url),'utf8'),context);
 const run=source=>vm.runInContext(source,context);
 const demoBefore=run('demoPage()');
 const client=readFileSync(new URL('../../assets/member-client.js',import.meta.url),'utf8')
  .replace(' renderShell();renderPage(route(),false);\n})();','})();');
 vm.runInContext(client,context);
 return {run,demoBefore,main};
}

test('unavailable member API never presents signup or recovery password fields',()=>{
 const {run,main}=clientContext();
 for(const language of ['en','ko']){
  run(`lang='${language}';capabilities=null;apiChecked=true`);
  for(const expression of ['authPage(true)','authPage(false)','accountPage()']){
   const html=run(expression);
   assert.ok(!html.includes('type="password"'),expression);
   assert.ok(html.includes('tel:+12139060308'),expression);
  }
  run('renderPage({page:"reset",query:new URLSearchParams("token="+"a".repeat(64))},false)');
  assert.ok(!main.innerHTML.includes('type="password"'));
  assert.ok(main.innerHTML.includes('#/demo'));
 }
});

test('live signup uses the verification server contract and preserves all profile controls',()=>{
 const {run}=clientContext();
 run('capabilities={accountsEnabled:true};apiChecked=true');
 for(const language of ['en','ko']){
  run(`lang='${language}'`);
  const html=run('authPage(true,new URLSearchParams("companion=maya"))');
  for(const field of ['email','password','nickname','companion','relationship','interests','memoryConsent','adult','acceptedTerms'])
   assert.ok(html.includes(`name="${field}"`),field);
  assert.match(html,/value="maya" selected/);
  assert.ok(!html.includes('previewAcknowledged'));
  assert.match(run('termsBody()'),/2026/);
 }
});

test('adding accounts does not duplicate the existing phone demo and hides paid checkout',()=>{
 const {run,demoBefore}=clientContext();
 assert.equal(run('demoPage()'),demoBefore);
 assert.match(demoBefore,/tel:\+12139060308/);
 assert.match(demoBefore,/tel:\+12139060283/);
 const checkout=run('checkoutPage(new URLSearchParams("plan=regular&months=12"))');
 assert.match(checkout,/\$529\.20/);
 assert.ok(!/name="(?:card|cvc|pan|cvv)"/.test(checkout));
});
