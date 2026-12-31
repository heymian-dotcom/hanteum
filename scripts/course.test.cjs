// No user account, cloud credentials or installed voice required.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const http = require('node:http');

test('ten paths, placement, grammar, timed exams, saved work and past paper keys', async t=>{
  const browser = await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH || (fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  });
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];
  page.setDefaultTimeout(4000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',dialog=>dialog.accept());
  const server=http.createServer((req,res)=>{
    const file=req.url==='/'?'index.html':req.url.slice(1);
    const mime={html:'text/html',js:'application/javascript',css:'text/css',svg:'image/svg+xml',webmanifest:'application/manifest+json',png:'image/png'};
    const type=mime[file.split('.').pop()];
    if(!/^(audio\/)?[a-z0-9.-]+$/.test(file)||!type)return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':type+';charset=utf-8'});
    res.end(fs.readFileSync(path.resolve(__dirname,'..',file)));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  const act=a=>page.locator('[data-ex="'+a+'"]').first().click();
  const tab=a=>page.evaluate(a=>switchTab(a),a);
  const sizes=await page.evaluate(()=>[BUILTIN_VOCAB.length,GRAMMAR_BANK.length,GRAMMAR_CLOZE.length,TOPIK_READING_BANK.length]);
  assert.deepEqual(sizes,[18189,434,752,55]);
  for(const kind of ['reading','listening']){
    const ids=await page.evaluate(k=>Exam.paper(k).flatMap(g=>g.questions.map(q=>Number(q.num))),kind);
    assert.deepEqual(ids,Array.from({length:50},(_,i)=>i+1));
  }
  await page.click('#hm-stages>summary');await page.click('[data-act=diagnose]');
  for(const index of [1,3,0,2,1,3,2,0,1,3]) await page.click('[data-choice="'+index+'"]');
  await page.click('[data-apply="9"]');
  await page.click('.ac-hero .solid');
  assert.equal(await page.evaluate(()=>studyQueue[0].id),'t6_001');
  await page.click('#btn-reveal-card');
  await page.click('[data-rate="3"]');
  await page.reload();
  assert.ok(await page.evaluate(()=>state.progress.t6_001.status==='known'&&Academy.stage()===10));
  await page.click('[data-act=read]');
  assert.equal(await page.evaluate(()=>activeReadingId),'rp42');
  await tab('drill');
  await page.click('[data-drill-mode=cloze]');
  for(let s=1;s<=10;s++){
    await page.selectOption('#drill-stage-filter',String(s));
    assert.ok(await page.evaluate(n=>Academy.inStage(n,currentQ.grammar.id),s));
  }
  const forms=await page.evaluate(()=>[
    conjugate('드시다').seyo,conjugate('마시다').seyo,conjugate('수줍다','adj').modPresent,conjugate('인상적이다','adj').past
  ]);
  assert.deepEqual(forms,['드세요','마시세요','수줍은','인상적이었어요']);
  await tab('listening');
  await act('choose:1:0'); await act('grade');
  assert.equal(await page.evaluate(()=>Exam.misses()),1);
  await act('retry');await act('choose:1:2');await act('grade');
  assert.equal(await page.evaluate(()=>Exam.misses()),0);
  await tab('writing');
  const field=page.locator('#panel-writing textarea, #panel-writing input[type=text]').first();
  await field.fill('일정이 바뀌었습니다');
  await page.reload();await tab('writing');
  assert.equal(await field.inputValue(),'일정이 바뀌었습니다');
  await tab('exam');
  await act('start:reading');await act('flag:1');await act('choose:1:0');
  const readRun=()=>page.evaluate(()=>JSON.parse(localStorage.hanteum_pbt_v1).active);
  const run=await readRun();
  await page.reload();await tab('exam');await act('resume');
  assert.deepEqual(await readRun(),run);
  for(const kind of ['reading','listening']){
    if(kind==='listening'){await act('lobby');await act('start:listening')}
    await page.evaluate(k=>{
      const paper=Exam.paper(k);
      for(const [idx,g] of paper.entries()){
        for(const q of g.questions){
          document.querySelector('[data-ex="choose:'+q.num+':'+q.answer+'"]').click();
        }
        if(idx+1<paper.length)document.querySelector('#panel-exam>.ac-spread:last-child button:last-child').click();
      }
    },kind);
    await act('submit');
    assert.equal(await page.evaluate(k=>Exam.summary()[k],kind),100);
  }
  await act('lobby');
  await page.fill('[name=sheet0]','21324 31142 41413 24414 31232 23423 34112 31442 23123 32144');
  await page.fill('[name=sheet1]','11441 32124 21121 23114 33142 23432 41343 34432 42321 32443');
  await page.fill('[name=writing]','40');
  await page.click('#past-score button');
  assert.match(await page.innerText('#past-out'),/240/);
  await act('start:reading');
  await page.evaluate(()=>{
    const db=JSON.parse(localStorage.hanteum_pbt_v1);
    db.active.end=Date.now()-1;
    localStorage.hanteum_pbt_v1=JSON.stringify(db);
  });
  await page.reload();await tab('exam');
  assert.equal(await page.evaluate(()=>Exam.summary().reading),0);
  for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:840});
    const overflow=await page.evaluate(()=>{
      const tabs=[...Object.keys(Nav.ROOTS),...Object.keys(Nav.PAGES)];
      return tabs.filter(tab=>{switchTab(tab);return document.documentElement.scrollWidth>innerWidth});
    });
    assert.deepEqual(overflow,[],String(width));
  }
  assert.deepEqual(errors,[]);
});
