'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {site,register,KEY,PASS}=require('./ai-site.cjs');
const {setup,webkit,chromium}=require('./study-context.cjs');
const iPhone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const pw='mandarin peaches 27';
const form=async(p,key=KEY,pass=pw)=>{
  await p.fill('#ph-pass',pass);await p.fill('#ph-repeat',pass);
  if(key)await p.fill('#ph-key',key);
  await p.click('#ph-enable');
};
const card=p=>p.evaluate(()=>[studyQueue[studyIndex]?.id||studyQueue[studyIndex],studyIndex,cardRevealed,state.stats.todayCount]);
const login=async(p,password=pw)=>{
  await p.fill('#ph-unlock',password);
  await p.click('.ph-form .solid');
};
const problem=(p,s)=>p.waitForFunction(s=>document.querySelector('.ph-form [role=alert]')?.textContent.includes(s),s);

test('iPhone enrolment, a word without flipping, encrypted reload, inline unlock and immediate lock in other tabs',{timeout:150000},async t=>{
  const {s,device}=await site(t),{p,c,shot}=await device({userAgent:iPhone,isMobile:true,hasTouch:true});
  await p.click('#btn-settings');await p.click('#ai-enter');await p.click('[data-ai-go=phone]');
  await p.evaluate(()=>{Object.defineProperty(navigator,'credentials',{value:null});});
  await form(p,'HANTEUM-AI-1.example');await problem(p,'不能用登录码');
  await form(p,KEY,'short');await problem(p,'至少');
  assert.equal(s.seen.length,0);
  await form(p,'sk-'+'abc'.repeat(15));await problem(p,'不接受');
  assert.equal(await p.evaluate(()=>PhoneAI.exists()),false);
  s.script.models=['gpt-5-mini'];
  await form(p);await problem(p,'未开放');assert.equal(s.asked(),0);
  await p.selectOption('#ph-model','mini');
  await form(p);await p.waitForSelector('.wd-actions [data-ai-word]');await shot('phone-study');
  await p.waitForFunction(()=>sessionStorage.getItem('hanteum_phone_tab_v1'));
  const saved=await p.evaluate(()=>[JSON.stringify(localStorage)+JSON.stringify(sessionStorage),AI.lock.state(),AI.on(),StudyTransfer.first(),AiVoice.on()]);
  assert.ok(!saved[0].includes(KEY)&&!saved[0].includes(pw));
  assert.deepEqual(saved.slice(1),['new',true,true,false]);
  await p.reload();await p.waitForFunction(()=>AI.on()&&activeTab==='study');
  const a=await card(p);assert.equal(a[2],false);
  const word=await p.locator('.wd-actions [data-ai-word]').getAttribute('data-ai-word');
  await p.click('.wd-actions [data-ai-word]');await p.click('.ai-dialog [data-hint="0"]');
  await p.waitForSelector('.ai-dialog .ai-it');await p.click('.ai-dialog [data-close]');
  assert.deepEqual(s.seen.filter(x=>x.body).map(x=>[x.body.model,x.body.service_tier]),[['gpt-5-mini','default'],['gpt-5-mini','default']]);
  assert.deepEqual(await card(p),a);
  await p.evaluate(()=>PhoneAI.shut());await p.click('.wd-actions [data-ai-word]');
  await login(p,'that is wrong');await problem(p,'密码不对');
  await login(p);await p.waitForSelector('.ai-dialog [data-hint]');
  await p.click('.ai-dialog [data-close]');assert.deepEqual(await card(p),a);
  await p.click('.wd-actions [data-rate="3"]');
  await p.waitForFunction(w=>document.querySelector('.wd-actions [data-ai-word]')?.dataset.aiWord!==w,word);
  assert.equal((await card(p))[3],a[3]+1);
  await p.evaluate(()=>AiUI.open('account'));await p.waitForSelector('#ai-shut');
  assert.equal(await p.locator('#ai-share').count(),0);
  await p.selectOption('#ai-minutes','480');
  assert.equal(await p.evaluate(()=>PhoneAI.info().minutes),480);
  await p.click('#ai-pass-new');await form(p,null,pw+' plus');await p.waitForSelector('.ai-dialog',{state:'detached'});
  const b=await c.newPage();await b.goto(p.url(),{timeout:45000});await login(b,pw+' plus');await b.waitForSelector('#ai-shut');
  await p.bringToFront();await p.click('#ai-shut');await b.waitForSelector('#ph-unlock');
  await login(p,pw+' plus');await p.waitForSelector('#ai-shut');await p.click('#ai-shut');
  await p.reload();await p.waitForSelector('#ph-unlock');assert.equal(await p.evaluate(()=>AI.on()),false);
});

test('choosing a separate phone account leaves a locked passkey account and its own records intact',{timeout:100000},async t=>{
  const {device}=await site(t),{p}=await device();
  await register(p);
  await p.evaluate(async()=>{await AI.records.set('profile','profile','',{text:'original'});AI.lock.shut();});
  const before=await p.evaluate(()=>localStorage.getItem(AI.lock.LOCK));
  await p.click('[data-ai-go=code]');await p.click('[data-ai-go=phone]');await form(p);
  await p.waitForSelector('.wd-actions [data-ai-word]');
  assert.equal(await p.evaluate(()=>localStorage.getItem(AI.lock.LOCK)),before);
  await p.evaluate(()=>AiUI.open('account'));
  assert.equal(await p.inputValue('#ai-about'),'');
  await p.fill('#ai-about','local');await p.click('#ai-about-save');
  await p.click('[data-back-legacy]');await p.fill('#ai-pass',PASS);await p.click('.ai-login .solid');
  await p.waitForSelector('.ai-tabs');await p.evaluate(()=>AiUI.open('account'));
  assert.equal(await p.inputValue('#ai-about'),'original');
  await p.click('[data-ai-go=phone]');await p.click('#ph-switch');await login(p);
  assert.equal(await p.inputValue('#ai-about'),'local');
  await p.click('#ai-drop-account');await p.click('#ai-drop-account');
  await p.waitForSelector('#ai-pass');assert.deepEqual(await p.evaluate(()=>[PhoneAI.exists(),AI.lock.state()]),[false,'locked']);
});

for(const engine of [chromium,...(process.env.HANTEUM_WEBKIT?[webkit]:[])]){
  test(engine.name()+' phone setup with no passkey and an interrupted validation, timeout and offline cards',{timeout:150000},async t=>{
    const p=await setup(t,engine);
    await p.evaluate(()=>{
      Object.defineProperty(navigator,'userAgent',{value:'iPhone'});
      Object.defineProperty(navigator,'credentials',{value:null});
      AiOpenAI.OpenAI.prototype.list=async()=>['gpt-6.3-astra'];
      AiOpenAI.OpenAI.prototype.respond=async()=>({text:'ready'});
      AiUI.open('phone');
    });
    // A deferred fake request provides an exact checkpoint before cancelling.
    await p.evaluate(()=>{
      window.validationStarted=new Promise(ready=>{
        AiOpenAI.OpenAI.prototype.respond=()=>new Promise(resolve=>{window.finishValidation=resolve;ready();});
      });
    });
    await form(p);await p.evaluate(()=>window.validationStarted);await p.click('[data-ph-study]');
    await p.evaluate(()=>{window.finishValidation({text:'ready'});AiOpenAI.OpenAI.prototype.respond=async()=>({text:'ready'});AiUI.open('phone');});
    assert.equal(await p.evaluate(()=>PhoneAI.exists()),false);
    await form(p);await p.waitForSelector('[data-ai-word]');
    await p.waitForFunction(()=>sessionStorage.getItem('hanteum_phone_tab_v1'));
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
    p.blockOrigin();
    await p.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{value:'iPhone'}));
    await p.reload();await p.waitForFunction(()=>AI.on()&&activeTab==='study');
    await p.clock.setFixedTime(new Date('2026-12-21T11:01:00+08:00'));
    assert.equal(await p.evaluate(()=>AI.on()),false);
    await p.tap('.wd-actions [data-ai-word]');await login(p);await p.waitForSelector('.ai-dialog .ai-hints');
    await p.tap('.ai-dialog [data-close]');await p.tap('.wd-actions [data-rate="1"]');
    assert.equal((await card(p))[3],1);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
  });
}
