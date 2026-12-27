'use strict';
// The account of the AI teacher: who gets in, what is stored, and what the page may do.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{test}=require('node:test'),{execFileSync}=require('node:child_process');
const {base,shots,PASS,KEY,answers,words,site,press,login,register}=require('./ai-site.cjs');

test('the content security policy belongs to this page',()=>{execFileSync(process.execPath,[path.join(__dirname,'release.cjs'),'--check']);});

test('no key stands in the repository',()=>{
  const files=execFileSync('git',['ls-files','-co','--exclude-standard'],{cwd:base,encoding:'utf8',maxBuffer:1e8}).split('\n').filter(f=>/\.(js|cjs|html|css|py|md|json|webmanifest)$/.test(f)&&fs.existsSync(path.join(base,f)));
  for(const f of files)assert.ok(!/sk-(?:proj|svcacct|admin|ant)-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}/.test(fs.readFileSync(path.join(base,f),'utf8')),f);
});

test('a visitor sees no AI, and nothing is asked of OpenAI',async t=>{
  const {s,device}=await site(t),{p}=await device();
  assert.equal(await p.locator('#tab-ai').isVisible(),false);assert.equal(await p.locator('[data-act=ai]').count(),0);
  await p.click('.dy-tasks [data-act=grammar]');await p.click('#today-grammar [data-answer="1"]');await p.waitForSelector('.dy-feedback');
  assert.equal(await p.locator('.ai-ask').count(),0);
  await p.click('#btn-settings');await p.click('#ai-enter');await p.waitForSelector('text=私人功能');
  assert.equal(await p.evaluate(()=>location.hash),'#ai/ask');assert.equal(s.seen.length,0);
});

test('a password and a passkey open one account, here and with a code elsewhere',{timeout:90000},async t=>{
  const {device}=await site(t),{p,shot}=await device();
  const trouble=re=>p.waitForFunction(x=>new RegExp(x).test(document.querySelector('.ai-login [role=alert]')?.textContent),re);
  // Registration. Only what has worked once is kept.
  await p.click('#btn-settings');await shot('settings');await p.click('#ai-enter');await shot('welcome');await press(p,'注册');
  await p.fill('#ai-pass',PASS);await p.fill('#ai-again','something else 1');await login(p);await trouble('不同');
  await p.fill('#ai-again',PASS);await login(p);await p.waitForSelector('text=再确认一次');
  assert.equal(await p.evaluate(()=>AI.lock.state()),'new','nothing is stored before the passkey has worked');
  await login(p);await p.waitForSelector('#ai-key');await shot('key');
  await p.fill('#ai-key','hello');await login(p);await trouble('不像');
  await p.fill('#ai-key','sk-proj-'+'zzzz'.repeat(12));await login(p);await trouble('不接受');assert.equal(await p.evaluate(()=>AI.on()),false);
  await p.fill('#ai-key',' '+KEY+'\n');await login(p);await p.waitForSelector('#ai-about');await shot('account');
  assert.equal(await p.locator('#tab-ai').isVisible(),true);
  const stored=await p.evaluate(async()=>{const out=[JSON.stringify(localStorage),JSON.stringify(sessionStorage)],d=await new Promise(r=>{const q=indexedDB.open('hanteum-ai');q.onsuccess=()=>r(q.result);});for(const n of d.objectStoreNames)out.push(JSON.stringify(await new Promise(r=>{const q=d.transaction(n).objectStore(n).getAll();q.onsuccess=()=>r(q.result);})));d.close();return out.join();});
  assert.ok(!stored.includes('sk-proj')&&!stored.includes(PASS),'nothing readable is stored');
  await p.fill('#ai-about','会日语');await p.click('#ai-about-save');
  await p.click('#ai-check');await p.waitForSelector('#ai-checked .ai-points');assert.deepEqual([await p.locator('#ai-checked li').count(),await p.locator('#ai-checked .ai-bad').count()],[6,0]);

  // Locked: the buttons go, the way back is the password and the passkey.
  await p.evaluate(()=>AiUI.open('account'));await p.selectOption('#ai-limit','100');assert.equal(await p.evaluate(()=>AI.spend.totals().dayLimit),100);
  await p.waitForFunction(()=>document.querySelector('#ai-shut'));await p.click('#ai-shut');await p.waitForSelector('text=已上锁');await shot('locked');
  await p.fill('#ai-pass','not the password');await login(p);await trouble('密码不对');await p.fill('#ai-pass',PASS);await login(p);await p.waitForSelector('#ai-share');

  // Another device: the passkey follows the owner, as a keychain does, and the storage is empty.
  await p.evaluate(()=>saveCloudCfg({...defaultCloudCfg(),provider:'gist',gistToken:'token-for-test',gistId:'abc123',autoSync:false}));
  await press(p,'提问');await press(p,'账户与用量');await p.waitForSelector('#ai-share');await p.waitForTimeout(300);await p.click('#ai-share');await p.waitForSelector('#ai-shared textarea');
  const code=await p.inputValue('#ai-shared textarea');assert.match(code,/^HANTEUM-AI-1\./);assert.ok(!Buffer.from(code.split('.')[1],'base64url').toString().includes('token-for-test'),'the sync token travels encrypted');
  await p.evaluate(async()=>{localStorage.clear();sessionStorage.clear();await new Promise(r=>{const q=indexedDB.deleteDatabase('hanteum-ai');q.onsuccess=q.onerror=q.onblocked=()=>r();});});
  await p.reload();await p.waitForSelector('.dy-tasks,.ai-page');assert.equal(await p.evaluate(()=>AI.known()),false);
  await p.route('https://api.github.com/**',r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({files:{'hanteum_sync.json':{content:'{}'}}})}));
  await p.evaluate(()=>AiUI.open('code'));await p.fill('#ai-code',code.slice(0,-30));await p.fill('#ai-pass',PASS);await login(p);await trouble('不完整');
  await p.fill('#ai-code',code);await login(p);await p.waitForSelector('[data-send]');
  await p.waitForFunction(()=>loadCloudCfg().gistId==='abc123');
  // Without the passkey the code and the password are worth nothing.
  const b=await device({viewport:{width:1280,height:900}});await b.p.evaluate(()=>AiUI.open('code'));await b.p.fill('#ai-code',code);await b.p.fill('#ai-pass',PASS);await login(b.p);
  await b.p.waitForFunction(()=>document.querySelector('.ai-login [role=alert]').textContent);assert.equal(await b.p.evaluate(()=>AI.known()),false);
  // On a computer a reload ends the login, and every tab has its place.
  await register(b.p);await b.shot('desktop-account');assert.ok(await b.p.evaluate(()=>{const n=document.querySelector('header nav');return n.scrollWidth<=n.clientWidth;}),'all tabs fit a PC window');
  await b.p.reload();await b.p.waitForSelector('text=已上锁');
});
