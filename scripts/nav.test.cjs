'use strict';
// Getting around on an iPhone 14: five places, a way back from everything else, and a page
// that always fits the screen.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{test}=require('node:test'),{devices}=require('playwright');
const {site,register,signIn,shots}=require('./ai-site.cjs'),phone={...devices['iPhone 14'],...(shots?{}:{deviceScaleFactor:1})};
const bar=p=>p.evaluate(()=>[document.querySelector('.nav-tab[aria-current=page] span').textContent,document.querySelector('#nav-back').hidden?'':document.querySelector('#nav-back span').textContent,document.querySelector('#app-title').textContent]);

test('every page is two taps away and leads back to where one came from',{timeout:60000},async t=>{
  const {device}=await site(t),{p}=await device(phone);
  assert.deepEqual(await bar(p),['今日','','한틈']);assert.deepEqual(await p.locator('.nav-tab:visible').allInnerTexts().then(l=>l.map(x=>x.trim().split('\n')[0])),['今日','单词','练习','资料']);
  const {ROOTS,PAGES}=await p.evaluate(()=>({ROOTS:Nav.ROOTS,PAGES:Nav.PAGES}));
  // No page got lost when the row of fourteen went.
  const panels=await p.evaluate(()=>[...document.querySelectorAll('.tab-panel')].map(x=>x.id.slice(6)));assert.deepEqual(panels.sort(),[...Object.keys(ROOTS),...Object.keys(PAGES)].sort());
  for(const [page,[title,group]] of Object.entries(PAGES)){
    await p.tap(`.nav-tab[data-tab=${group}]`);
    if(page==='books')await p.tap('.bk-home');else if(page==='course')await p.tap('#panel-library [data-cr-nav]');else await p.tap(`#panel-${group} [data-tab=${page}]`);
    await p.waitForSelector(`#panel-${page}:not(.hidden)`);assert.deepEqual(await bar(p),[ROOTS[group],ROOTS[group],title]);
    await p.tap('#nav-back');await p.waitForSelector(`#panel-${group}:not(.hidden)`);assert.equal((await bar(p))[1],'');
  }
  // From today's plan the way back is today's plan, and a page behind a page leads back step by step.
  await p.tap('.nav-tab[data-tab=home]');await p.tap('.dy-tasks [data-act=grammar]');assert.deepEqual(await bar(p),['今日','今日','语法']);
  await p.evaluate(()=>{switchTab('listening');switchTab('exam');});assert.deepEqual((await bar(p)).slice(0,2),['今日','听力']);
  await p.tap('#nav-back');assert.deepEqual((await bar(p)).slice(1),['语法','听力']);await p.tap('#nav-back');await p.tap('#nav-back');assert.equal(await p.isVisible('#panel-home'),true);
  // A link from outside opens inside its group.
  await p.goto(p.url().replace(/#.*/,'')+'?x#course');await p.waitForSelector('#panel-course:not(.hidden)');assert.deepEqual((await bar(p)).slice(0,2),['资料','资料']);
  // The search looks through the library.
  await p.tap('.nav-tab[data-tab=library]');await p.fill('#nv-find','학교');await p.keyboard.press('Enter');await p.waitForSelector('#panel-vocab:not(.hidden)');assert.equal(await p.inputValue('#vocab-search'),'학교');await p.waitForFunction(()=>/학교/.test(document.querySelector('#panel-vocab [data-open-id]')?.innerText));
});

test('the page fits the screen and cannot be enlarged',{timeout:60000},async t=>{
  const {device}=await site(t),{p,cdp}=await device(phone);await register(p);
  const view=await p.getAttribute('meta[name=viewport]','content');for(const part of ['width=device-width','initial-scale=1','maximum-scale=1','user-scalable=no'])assert.ok(view.split(/,\s*/).includes(part),part);
  assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).touchAction),'pan-x pan-y');
  // Safari asks before it enlarges for two fingers. The answer is no.
  assert.equal(await p.evaluate(()=>{const e=new Event('gesturestart',{bubbles:true,cancelable:true});document.body.dispatchEvent(e);return e.defaultPrevented;}),true);
  const small=()=>p.evaluate(()=>[...document.querySelectorAll('input,select,textarea')].filter(e=>e.offsetParent&&!['checkbox','radio','file','range'].includes(e.type)&&parseFloat(getComputedStyle(e).fontSize)<16).map(e=>e.id||e.outerHTML.slice(0,60)));
  const look=async name=>{assert.deepEqual(await small(),[],name+': a field under 16px makes the iPhone enlarge the page');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' is wider than the screen');};
  for(const width of [390,320]){
    await p.setViewportSize({width,height:664});
    for(const page of await p.evaluate(()=>[...Object.keys(Nav.ROOTS),...Object.keys(Nav.PAGES)])){await p.evaluate(x=>switchTab(x),page);await look(page+' '+width);}
    for(const page of ['story','sentence','text','quiz','voice','coach','account','history']){await p.evaluate(x=>AiUI.open(x),page);await p.waitForTimeout(60);await look('ai '+page+' '+width);}
    await p.tap('#btn-settings');await p.evaluate(()=>document.querySelectorAll('#modal-settings details').forEach(d=>{d.open=true;}));await p.selectOption('#cloud-provider','gist');await look('settings '+width);await p.tap('#btn-close-settings');
  }
  // Two quick taps in the real browser leave the size as it is.
  await p.evaluate(()=>switchTab('study'));for(let i=0;i<2;i++)await cdp.send('Input.synthesizeTapGesture',{x:180,y:300,tapCount:2,gestureSourceType:'touch'});assert.equal(await p.evaluate(()=>visualViewport.scale),1);
  // One slim bar at the top, the five places within reach of the thumb.
  const box=await p.evaluate(()=>[document.querySelector('header').offsetHeight,innerHeight-document.querySelector('#tabs').getBoundingClientRect().bottom,document.querySelector('#tabs').offsetHeight,[...document.querySelectorAll('.nav-tab')].map(b=>b.offsetWidth)]);
  assert.ok(box[0]<=50&&box[1]===0&&box[2]<=62&&box[3].every(w=>w>=60),JSON.stringify(box));
});

test('what nobody used is gone, and nothing asks for it',()=>{
  const base=path.join(__dirname,'..'),all=['index.html',...fs.readdirSync(base).filter(f=>/\.(js|css)$/.test(f))].map(f=>[f,fs.readFileSync(path.join(base,f),'utf8')]);
  for(const [f,text] of all)assert.ok(!/desk-mode|applyDeskMode|btn-desk-toggle|btn-goal-chip|btn-audio-toggle|btn-quick-sync|phone-helper|data-ph-prompt|极简/.test(text),f);
});

test('home names what the AI can do today, from the record of the day',{timeout:60000},async t=>{
  const {device}=await site(t),{p,shot}=await device(phone);assert.equal(await p.locator('#ai-today *').count(),0,'a visitor sees none of it');
  await register(p);await p.evaluate(()=>{const w=allWords().filter(x=>x.pos==='verb').slice(0,9);w.forEach((x,i)=>recordRating(x.id,i<4?1:3));markGrammarMistake(Daily.today().grammar[0].id);switchTab('home');});
  const rows=p.locator('#ai-today [data-ai-go]');assert.equal(await rows.count(),3);assert.match(await rows.nth(0).innerText(),/忘掉的 4 个词/);assert.match(await rows.nth(1).innerText(),/3 题/);assert.match(await rows.nth(2).innerText(),/开口说/);if(shots)await shot('home-ai');
  // Each opens ready for exactly that.
  await rows.nth(1).tap();await p.waitForSelector('#ai-write');assert.equal(await p.locator('.ai-pick input:checked').count(),1);assert.equal(await p.inputValue('#ai-count'),'3');
  await p.tap('.nav-tab[data-tab=home]');await rows.nth(2).tap();const id=await p.inputValue('#ai-scene');assert.ok(await p.evaluate(id=>AiContext.SCENES.some(s=>s.id===id),id));
  // The same place once more leads to its front page.
  assert.equal((await bar(p))[1],'AI 老师');await p.tap('#tab-ai');await p.waitForSelector('.ai-tools-grid');assert.deepEqual(await bar(p),['AI 老师','','AI 老师']);
  // Sound settings and the switch for reading aloud moved into the settings.
  await p.tap('#btn-settings');await p.locator('#setting-audio').tap();assert.equal(await p.evaluate(()=>state.settings.audioEnabled),true);await p.tap('#btn-close-settings');
});
