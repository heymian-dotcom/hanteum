'use strict';
// The account of the AI teacher: who gets in, what is stored, and what the page may do.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{test}=require('node:test'),{execFileSync}=require('node:child_process');
const {base,PASS,KEY,CLAUDE,site,press,login,signIn,register}=require('./ai-site.cjs');

test('the content security policy belongs to this page',()=>{execFileSync(process.execPath,[path.join(__dirname,'release.cjs'),'--check']);});

test('no key stands in the repository',()=>{
  const files=execFileSync('git',['ls-files','-co','--exclude-standard'],{cwd:base,encoding:'utf8',maxBuffer:1e8}).split('\n').filter(f=>/\.(js|cjs|html|css|py|md|json|webmanifest)$/.test(f)&&fs.existsSync(path.join(base,f)));
  for(const f of files)assert.ok(!/sk-(?:proj|svcacct|admin|ant)-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}/.test(fs.readFileSync(path.join(base,f),'utf8')),f);
});

// A Firebase web key names the project and is meant to be read, so it is not looked for above.

const trouble=(p,re)=>p.waitForFunction(x=>new RegExp(x).test([...document.querySelectorAll('#panel-ai [role=alert],.ai-dialog [role=alert]')].map(e=>e.textContent).join()),re);
/** Everything this browser has stored for the page. */
const stored=p=>p.evaluate(async()=>{const out=[JSON.stringify(localStorage),JSON.stringify(sessionStorage)];
  for(const {name} of await indexedDB.databases()){const d=await new Promise(r=>{const q=indexedDB.open(name);q.onsuccess=()=>r(q.result);});for(const n of d.objectStoreNames)out.push(JSON.stringify(await new Promise(r=>{const q=d.transaction(n).objectStore(n).getAll();q.onsuccess=()=>r(q.result);})));d.close();}return out.join();});

test('this app keeps to its own records',()=>{
  // Other study apps of the owner stand under the same address, with accounts of their own.
  for(const f of ['ai-account.js','ai-old.js','ai.js','ai-openai.js','ai-claude.js','ai-ui.js','ai-teach.js','ai-talk.js','ai-context.js','ai-voice.js']){
    const text=fs.readFileSync(path.join(base,f),'utf8');assert.ok(!/(cisa|cia|kokugo)[_-]|n1-after/i.test(text),f);
    for(const [,name] of text.matchAll(/(?:indexedDB\.open|deleteDatabase|BroadcastChannel|caches\.open)\('([^']+)'/g))assert.match(name,/^hanteum/,f);
  }
});

test('a visitor sees no AI, and nothing is asked of OpenAI or Google',async t=>{
  const {s,g,device}=await site(t),{p}=await device();
  assert.equal(await p.locator('#tab-ai').isVisible(),false);assert.equal(await p.locator('[data-act=ai]').count(),0);
  await p.click('.dy-tasks [data-act=grammar]');await p.click('#today-grammar [data-answer="1"]');await p.waitForSelector('.dy-feedback');
  assert.equal(await p.locator('.ai-ask').count(),0);assert.equal(g.loads,0,'Google is not loaded for a visitor');
  await p.click('#btn-settings');await p.click('#ai-enter');await p.waitForSelector('text=私人功能');
  assert.equal(await p.evaluate(()=>location.hash),'#ai/ask');assert.equal(s.seen.length,0);assert.equal(g.docs.size,0);
  // The addresses of the old ways in lead here as well.
  for(const page of ['code','new','phone']){await p.evaluate(x=>AiUI.open(x),page);await p.waitForSelector('.ai-google:enabled');}
});

test('one Google login brings the keys to every device, and to nobody else',{timeout:90000},async t=>{
  const {s,g,device}=await site(t),{p,shot}=await device();
  await p.click('#btn-settings');await shot('settings');await p.click('#ai-enter');await p.waitForSelector('.ai-google:enabled');await shot('welcome');
  // What can go wrong in Google's window.
  for(const [error,re] of [['auth/popup-blocked','拦住'],['auth/unauthorized-domain','Authorized domains.*localhost'],['auth/operation-not-allowed','Sign-in method']]){g.next={error};await p.click('.ai-google');await trouble(p,re);}
  g.next={error:'auth/popup-closed-by-user'};await p.click('.ai-google');await p.waitForFunction(()=>!document.querySelector('#panel-ai [role=alert]').textContent);assert.equal(await p.evaluate(()=>AI.known()),false);
  g.next={uid:'owner-uid',email:'owner@example.com'};await p.click('.ai-google');await p.waitForSelector('#ai-key');assert.match(await p.innerText('.ai-lead'),/owner@example\.com/);await shot('key');
  // Only a key that has worked is kept.
  await p.fill('#ai-key','hello');await login(p);await trouble(p,'不像');
  await p.fill('#ai-key','sk-proj-'+'zzzz'.repeat(12));await login(p);await trouble(p,'不接受');assert.equal(await p.evaluate(()=>AI.on()),false);assert.equal(g.docs.size,0);
  await p.fill('#ai-key',' '+KEY+'\n');await login(p);await p.waitForSelector('#ai-about');await shot('account');assert.equal(await p.locator('#tab-ai').isVisible(),true);
  assert.ok(!(await stored(p)).includes('sk-proj'),'no key is stored on the device');assert.ok(!JSON.stringify([...g.docs]).includes('sk-'),'nor readable in the account');
  await p.click('#ai-check');await p.waitForSelector('#ai-checked .ai-points');assert.deepEqual([await p.locator('#ai-checked li').count(),await p.locator('#ai-checked .ai-bad').count()],[6,0]);
  await p.selectOption('#ai-limit','100');assert.equal(await p.evaluate(()=>AI.spend.totals().dayLimit),100);
  await p.reload();await p.waitForFunction(()=>AI.on());assert.equal(await p.locator('.ai-google').count(),0,'a reload asks for nothing');

  // A new device: the login and nothing else.
  const b=await device({viewport:{width:1280,height:900}});await signIn(b.p);await b.p.waitForSelector('[data-send]');assert.equal(await b.p.evaluate(()=>AiAccount.keys().openai.key),KEY);
  assert.ok(await b.p.evaluate(()=>{const n=document.querySelector('header nav');return n.scrollWidth<=n.clientWidth;}),'all tabs fit a PC window');await b.p.evaluate(()=>AiUI.open('account'));await b.p.waitForSelector('#ai-who');await b.shot('desktop-account');
  // A key changed there is noticed here, in every tab.
  const NEXT='sk-proj-'+'e5F6'.repeat(12);s.script.key=NEXT;await b.p.click('[data-key=gpt]');await b.p.fill('.ai-dialog #ai-key',NEXT);await b.p.locator('.ai-dialog .solid').click();await b.p.waitForSelector('.ai-dialog',{state:'detached'});
  const tab=await b.c.newPage();await tab.goto(b.p.url());await tab.waitForFunction(k=>AiAccount.keys().openai?.key===k,NEXT);
  await p.evaluate(()=>AiAccount.retry());assert.equal(await p.evaluate(()=>AiAccount.keys().openai.key),NEXT);

  // Somebody else with a Google account of their own finds an empty one.
  g.next={uid:'stranger',email:'stranger@example.com'};const c=await device();await signIn(c.p);await c.p.waitForSelector('#ai-key');
  assert.deepEqual(await c.p.evaluate(()=>[AI.on(),AiAccount.keys()]),[false,{}]);assert.equal(await c.p.evaluate(()=>AI.job('talk',{kind:'ask'}).then(()=>'ok',e=>e.code)),'signin');

  // Signing out leaves nothing here and touches no other device. Deleting reaches all of them.
  await tab.evaluate(()=>AiUI.open('account'));await tab.click('#ai-out');await tab.waitForSelector('.ai-google');assert.deepEqual(await tab.evaluate(()=>[AI.known(),AI.on(),AiAccount.id()]),[false,false,'']);
  await b.p.waitForFunction(()=>!AI.known());assert.equal(g.docs.size,1);assert.equal(await p.evaluate(()=>AI.on()),true);
  await p.evaluate(()=>AiUI.open('account'));await p.click('#ai-wipe');await p.click('#ai-wipe');await p.waitForSelector('#ai-key');assert.equal(g.docs.size,0);
});

test('a database that is not ready and a bad line are named, and it goes on by itself',{timeout:60000},async t=>{
  const {g,device}=await site(t),{p,c}=await device();
  g.refuse='permission-denied';await signIn(p);await trouble(p,'google-login\\.md');assert.equal(await p.evaluate(()=>AiAccount.state()),'locked');
  g.refuse='';await p.click('.ai-google');await p.waitForSelector('#ai-key');await p.fill('#ai-key',KEY);await login(p);await p.waitForSelector('#ai-about');
  // Not reachable at the start: the word cards stay usable, and the network brings the keys back.
  g.refuse='unavailable';await p.reload();await p.waitForFunction(()=>AiAccount.failure()==='offline');assert.deepEqual(await p.evaluate(()=>[AI.known(),AI.on()]),[true,false]);
  await p.click('[data-tab=study]');await p.click('.wd-actions [data-ai-word]');await trouble(p,'网络断了');await p.click('[data-ph-offline]');await p.waitForSelector('[data-ph-copy]');await p.click('.ai-dialog [data-close]');
  g.refuse='';await p.evaluate(()=>dispatchEvent(new Event('online')));await p.waitForFunction(()=>AI.on());
  // A document that cannot be read can be cleared, and another account chosen.
  const good=g.docs.get('owner-uid');g.docs.set('owner-uid',{...good,ct:'QUJDREVGR0hJSktMTU5PUFFSU1RVVg=='});await p.reload();await p.evaluate(()=>AiUI.open('ask'));await trouble(p,'读不出来');
  await p.click('[data-out]');await p.waitForSelector('.ai-google:enabled');assert.equal(await p.evaluate(()=>AI.known()),false);await p.click('.ai-google');await p.waitForSelector('[data-wipe]');
  await p.click('[data-wipe]');await p.click('[data-wipe]');await p.waitForSelector('#ai-key');assert.equal(g.docs.size,0);g.docs.set('owner-uid',good);await p.evaluate(()=>AiAccount.retry());await p.waitForFunction(()=>AI.on());
  // A failed save changes nothing.
  g.refuse='unavailable';assert.equal(await p.evaluate(()=>AI.forget('gpt').then(()=>'ok',e=>e.code)),'offline');assert.equal(await p.evaluate(()=>AI.on()),true);g.refuse='';
});

test('the settings of the cloud sync go along only when the owner says so',{timeout:60000},async t=>{
  const {g,device}=await site(t),{p}=await device();await register(p);assert.equal(await p.locator('#ai-sync').count(),0);
  await p.evaluate(()=>{saveCloudCfg({...defaultCloudCfg(),provider:'gist',gistToken:'token-for-test',gistId:'abc123',autoSync:false});AiUI.open('account');});
  await p.waitForSelector('#ai-sync');assert.equal(await p.isChecked('#ai-sync'),false);assert.equal(await p.evaluate(()=>AiAccount.keys().sync),undefined);
  await p.check('#ai-sync');await p.waitForFunction(()=>AI.sharesSync());assert.ok(!JSON.stringify([...g.docs]).includes('token-for-test'));
  const b=await device();await b.p.route('https://api.github.com/**',r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({files:{'hanteum_sync.json':{content:'{}'}}})}));
  await signIn(b.p);await b.p.waitForFunction(()=>loadCloudCfg().gistId==='abc123');
});

/** Makes the two accounts of v25 in the page, the way ai-lock.js and ai-phone.js stored them. */
const v25=async([pass,openai,claude])=>{
  const enc=new TextEncoder(),rnd=n=>crypto.getRandomValues(new Uint8Array(n)),b64=x=>btoa(String.fromCharCode(...new Uint8Array(x))),S=crypto.subtle;
  const seal=async(key,data,label)=>{const iv=rnd(12);return {iv:b64(iv),ct:b64(await S.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(label)},key,data))};};
  const base=use=>S.importKey('raw',enc.encode(pass),'PBKDF2',false,[use]),json=x=>enc.encode(JSON.stringify(x));
  // One password.
  const salt=rnd(16),id='abcdefghijklmnopqrstuvwx',key=await S.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},await base('deriveKey'),{name:'AES-GCM',length:256},false,['encrypt']);
  localStorage.setItem('hanteum_phone_ai_v1',JSON.stringify({v:1,id,rev:id,salt:b64(salt),minutes:120,...await seal(key,json({claude:{key:claude,at:7},mini:false}),'hanteum-phone-ai:v1:'+id)}));
  await new Promise(ok=>{const q=indexedDB.open('hanteum-ai-phone-'+id,1);q.onupgradeneeded=()=>{for(const n of ['vault','slots'])q.result.createObjectStore(n);};q.onsuccess=()=>{const tx=q.result.transaction('vault','readwrite');tx.objectStore('vault').put({type:'chat',title:'舊對話',at:5,data:{messages:[]}},'old1');tx.oncomplete=()=>{q.result.close();ok();};};});
  // A password and a passkey.
  const user=rnd(16),made=await navigator.credentials.create({publicKey:{challenge:rnd(32),rp:{name:'x'},user:{id:user,name:'x',displayName:'x'},pubKeyCredParams:[{type:'public-key',alg:-7}],authenticatorSelection:{residentKey:'required',userVerification:'required'},extensions:{prf:{}}}});
  const first=rnd(32),used=await navigator.credentials.get({publicKey:{challenge:rnd(32),userVerification:'required',allowCredentials:[{type:'public-key',id:made.rawId}],extensions:{prf:{eval:{first}}}}});
  const prf=new Uint8Array(used.getClientExtensionResults().prf.results.first),s2=rnd(16),tag=b64(rnd(12)),slow=new Uint8Array(await S.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:s2,iterations:600000},await base('deriveBits'),256));
  const both=new Uint8Array(64);both.set(slow);both.set(prf,32);
  const outer=await S.deriveKey({name:'HKDF',hash:'SHA-256',salt:s2,info:enc.encode('hanteum-ai-lock v1 both')},await S.importKey('raw',both,'HKDF',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt']),dek=rnd(32);
  localStorage.setItem('hanteum_ai_lock_v1',JSON.stringify({v:1,tag,mode:'both',moves:true,salt:b64(s2),rounds:600000,minutes:120,id:b64(made.rawId),transports:['internal'],prf:b64(first),
    wrap:await seal(outer,dek,'hanteum-ai-lock v1 wrap '+tag),box:await seal(await S.importKey('raw',dek,'AES-GCM',false,['encrypt']),json({openai:{key:openai,at:3}}),'hanteum-ai-lock v1 box '+tag)}));
};
test('the keys of the accounts before are brought along once, then nothing is left of them',{timeout:90000},async t=>{
  const {s,g,device}=await site(t),{p,shot}=await device();await p.evaluate(v25,[PASS,KEY,CLAUDE]);await p.reload();await p.waitForSelector('.dy-tasks');
  assert.equal(await p.evaluate(()=>AI.known()),false,'an old account opens nothing by itself');await signIn(p);await p.waitForSelector('.ai-old');await shot('old-accounts');assert.equal(await p.locator('.ai-old').count(),2);
  await p.fill('#old-passkey','not the password');await p.click('[data-kind=passkey] .solid');await trouble(p,'旧密码不对');assert.equal(g.docs.size,0);
  await p.fill('#old-passkey',PASS);await p.click('[data-kind=passkey] .solid');await p.waitForSelector('#ai-about');assert.equal(await p.evaluate(()=>AiAccount.keys().openai.key),KEY);assert.equal(await p.evaluate(()=>localStorage.getItem('hanteum_ai_lock_v1')),null);
  // The second one waits on the account page.
  await p.fill('#old-phone','not the password');await p.click('[data-kind=phone] .solid');await trouble(p,'旧密码不对');await p.fill('#old-phone',PASS);await p.click('[data-kind=phone] .solid');await p.waitForSelector('#ai-main');
  assert.deepEqual(await p.evaluate(()=>[AI.pair(),AiAccount.keys().openai.key,AI.old.kinds()]),[true,KEY,[]]);assert.equal(await p.locator('.ai-old').count(),0);
  assert.deepEqual(await p.evaluate(async()=>(await AI.records.list()).map(x=>x.title)),['舊對話'],'what was asked on the phone account is kept');assert.ok(!(await p.evaluate(async()=>(await indexedDB.databases()).map(d=>d.name).join())).includes('phone'));
  assert.equal(s.asked(),0,'the keys are moved without a paid request');

  // Not wanted: cleared, without a password. The records stay.
  const b=await device();await b.p.evaluate(v25,[PASS,KEY,CLAUDE]);g.docs.clear();await signIn(b.p);await b.p.waitForSelector('.ai-old');
  for(const k of ['passkey','phone']){await b.p.click(`[data-kind=${k}] .ai-danger`);await b.p.click(`[data-kind=${k}] .ai-danger`);await b.p.waitForSelector(`[data-kind=${k}]`,{state:'detached'});}
  assert.deepEqual(await b.p.evaluate(async()=>[AI.old.kinds(),Object.keys(AiAccount.keys()),(await AI.records.list()).length,Object.keys(localStorage).filter(k=>/lock|phone_ai/.test(k))]),[[],[],1,[]]);
});
