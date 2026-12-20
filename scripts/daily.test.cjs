// Run with node --test scripts/daily.test.cjs. Set HANTEUM_WEBKIT=1
// to also check touch input and local date changes with Playwright WebKit.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const path=require('node:path');
const fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const base=path.resolve(__dirname,'..');
async function setup(t,engine=chromium,width=390) {
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');
    const file=url.pathname.slice(9)||'index.html';
    const type={html:'text/html',js:'application/javascript',css:'text/css',webmanifest:'application/manifest+json',
      mp3:'audio/mpeg',svg:'image/svg+xml',png:'image/png'}[file.split('.').pop()];
    if(!url.pathname.startsWith('/hanteum/')||!type||!/^(audio\/(m\/)?([0-9a-f]{2}\/)?)?[a-z0-9.-]+$/.test(file)
      ||!fs.existsSync(path.join(base,file)))return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':type});
    res.end(fs.readFileSync(path.join(base,file)));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const browser=await engine.launch(engine===webkit?{}:{
    executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  });
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,timezoneId:'Asia/Hong_Kong'});
  p.setDefaultTimeout(6000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await p.clock.setFixedTime(new Date('2026-12-21T09:00:00+08:00'));
  await p.goto('http://127.0.0.1:'+server.address().port+'/hanteum/');
  await p.waitForSelector('.dy-tasks');
  return p;
}
const stateOf=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('hanteum_kcc_yonsei_v2')));
const planOf=p=>p.evaluate(()=>Daily.today());
const tab=(p,name)=>p.locator('[data-tab="'+name+'"]').tap();
const rating=n=>'#flashcard-stage [data-rate="'+n+'"]';
const at=async(p,date)=>{
  await p.clock.setFixedTime(new Date(date+'+08:00'));
  await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
};
const all=[chromium,...(process.env.HANTEUM_WEBKIT?[webkit]:[])];

for(const engine of all){
  test(engine.name()+' quick ratings work on the front, undo restores SRS, hard cards wait five minutes',async t=>{
    const p=await setup(t,engine);
    const ids=await p.evaluate(()=>studyQueue.map(w=>w.id));
    assert.equal(ids.length,10);
    await tab(p,'study');
    assert.equal(await p.locator('[data-rate]').count(),2);
    assert.equal(await p.locator('[data-rate="2"]').count(),0);
    const box=await p.locator(rating(3)).boundingBox();
    for(let i=0;i<3;i++)await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
    let st=await stateOf(p);
    assert.equal(st.stats.todayCount,3);
    assert.deepEqual(ids.slice(0,3).map(k=>st.progress[k].status),['known','known','known']);
    assert.equal(await p.evaluate(()=>studyQueue[studyIndex].id),ids[3]);
    assert.match(await p.innerText('.wd-front'),/余 7 张/);
    await p.tap('#btn-undo-rating');
    st=await stateOf(p);
    assert.equal(st.stats.todayNewCount,2);
    assert.equal(st.progress[ids[2]].status,'new');
    await p.tap(rating(1));
    st=await stateOf(p);
    const forgot=st.progress[ids[2]];
    assert.equal(forgot.status,'learning');
    assert.equal(forgot.nextReview-forgot.updatedAt,300000);
    assert.ok(!await p.evaluate(id=>studyQueue.some(w=>w.id===id),ids[2]));
    await p.tap('#btn-reveal-card');
    await p.tap(rating(2));
    await p.keyboard.press('3');
    assert.equal((await stateOf(p)).stats.todayCount,5);
    for(let n=0;n<4;n++)await p.tap(rating(3));
    await p.tap(rating(1));
    await p.waitForSelector('.wd-finish');
    assert.match(await p.textContent('.wd-finish'),/待重温 2/);
    assert.equal((await planOf(p)).words,10);
    await p.tap('#btn-undo-rating');
    assert.equal(await p.evaluate(()=>studyQueue[0].id),ids[9]);
    await p.tap(rating(3));
    await p.tap('.wd-finish [data-dy-go="grammar"]');
    assert.ok(await p.isVisible('#today-grammar'));
    await at(p,'2026-12-21T09:05:01');
    await tab(p,'study');
    assert.deepEqual(await p.evaluate(()=>studyQueue.map(w=>w.id)),[ids[2]]);
    await p.tap(rating(3));
    assert.equal((await stateOf(p)).stats.todayNewCount,10);
    await p.selectOption('#study-deck-select','stage6');
    await p.tap(rating(1));
    assert.equal(await p.evaluate(()=>studyIndex),1);
  });

  test(engine.name()+' daily study has three subjects, grades once, saves drafts, resets at local midnight',async t=>{
    const p=await setup(t,engine);
    assert.deepEqual(await p.locator('.dy-tasks .ac-task').evaluateAll(els=>els.map(x=>x.dataset.act)),['daily','grammar','read']);
    assert.ok(await p.isVisible('.ac-free [data-act="listen"]'));
    await p.tap('[data-step="9"]');
    await p.tap('[data-act="grammar"]');
    assert.equal(await p.locator('#today-grammar .dy-question').count(),1);
    assert.ok(!await p.isVisible('#grammar-list-container'));
    const day=await planOf(p);
    assert.deepEqual(day.grammar.map(g=>g.id),['g89','g90']);
    assert.equal(day.reading[0].id,'rp42');
    await p.tap('#today-grammar [data-answer="'+((day.grammar[0].position+1)%4)+'"]');
    assert.equal((await stateOf(p)).grammarMistakes.g89.count,1);
    await p.tap('[data-again]');
    await p.tap('#today-grammar [data-answer="'+day.grammar[0].position+'"]');
    assert.equal(await p.evaluate(()=>Daily.correct('grammar',Daily.today().grammar[0])),0);
    await p.reload();
    await tab(p,'grammar');
    assert.ok(await p.isVisible('#today-grammar [data-lesson="1"][aria-pressed="true"]'));
    await p.tap('#today-grammar [data-answer="'+day.grammar[1].position+'"]');
    assert.ok((await stateOf(p)).grammarDone.g90);
    await p.tap('#today-grammar [data-dy-go="study"]');
    await tab(p,'reading');
    assert.equal(await p.locator('#today-reading .dy-question').count(),2);
    assert.ok(await p.isDisabled('#today-reading [data-submit]'));
    await p.tap('#today-reading [data-question="0"][data-answer="1"]');
    await p.reload();
    await tab(p,'reading');
    assert.ok(await p.isVisible('#today-reading [data-question="0"][data-answer="1"].chosen'));
    await p.tap('#today-reading [data-question="1"][data-answer="1"]');
    await p.tap('#today-reading [data-submit]');
    const st=await stateOf(p);
    assert.equal(st.readingDone.rp42.attempts,1);
    assert.equal(st.readingMistakes.rp42.count,1);
    await tab(p,'home');
    assert.equal(await p.textContent('#header-today-count'),'2/3');
    await p.tap('[data-act="daily"]');
    for(let i=0;i<10;i++)await p.tap(rating(3));
    await p.tap('.wd-finish [data-dy-go="home"]');
    assert.equal(await p.textContent('#header-today-count'),'3/3');
    assert.equal(await p.locator('.dy-tasks [data-complete="true"]').count(),3);
    assert.match(await p.textContent('.ac-hero .solid'),/记录/);
    await p.tap('.dy-week [aria-current="date"]');
    assert.match(await p.innerText('dialog'),/答对 1\/2/);
    await p.tap('dialog [data-close]');
    await at(p,'2026-12-21T23:59:59');
    assert.equal((await planOf(p)).reading[0].id,'rp42');
    await at(p,'2026-12-22T00:00:01');
    assert.equal(await p.textContent('#header-today-count'),'0/3');
    const tomorrow=await planOf(p);
    assert.notEqual(tomorrow.reading[0].id,'rp42');
    assert.equal(tomorrow.grammar[0].id,'g89');
    assert.equal(tomorrow.grammar[0].reason,'mistake');
    assert.notEqual(tomorrow.grammar[0].v,day.grammar[0].v);
    assert.equal(tomorrow.grammar[1].id,'g91');
    await p.tap('[data-date="2026-12-21"]');
    await p.tap('dialog [data-log=reading]');
    assert.ok(await p.isVisible('[data-today]'));
    assert.equal(await p.locator('#today-reading [data-submit]').count(),0);
    await p.tap('[data-today]');
    assert.equal(await p.evaluate(()=>Daily.progress(Daily.today()).complete),0);
    await p.tap('#panel-reading [data-scope=library]');
    assert.ok(await p.isVisible('#reading-search'));
    await tab(p,'grammar');
    await p.tap('#panel-grammar [data-scope=library]');
    assert.ok(await p.isVisible('#grammar-search'));
  });
}

test('daily quotas retain work, follow stage changes, preserve partial reading and merge device answers',async t=>{
  const p=await setup(t);
  await p.tap('[data-act=settings]');
  await p.selectOption('#setting-daily-grammar','3');
  await p.selectOption('#setting-daily-reading','2');
  await p.tap('#btn-close-settings');
  await p.tap('[data-step="9"]');
  const first=await planOf(p);
  assert.equal(first.grammar.length,3);
  assert.equal(first.reading.length,2);
  await tab(p,'reading');
  await p.tap('[data-lesson="1"]:visible');
  await p.tap('[data-question="0"][data-answer="0"]:visible');
  await at(p,'2026-12-22T02:01:00');
  const today=await planOf(p);
  assert.equal(today.reading[0].reason,'resume');
  assert.equal(today.reading[0].id,first.reading[1].id);
  assert.deepEqual(today.reading[0].answers,[0,null]);
  const merged=await p.evaluate(()=>{
    const remote=decodeSyncCode(encodeSyncCode(state));
    const data=remote.daily[todayStr()];
    data.reading[0].answers=[null,3];
    data.reading[0].at=Date.now()+10;
    return mergeStates(state,remote).daily[todayStr()];
  });
  assert.deepEqual(merged.reading[0].answers,[0,3]);
  await p.tap('#btn-settings');
  await p.selectOption('#setting-daily-reading','1');
  await p.selectOption('#setting-daily-grammar','1');
  await p.tap('#btn-close-settings');
  await tab(p,'home');
  await p.tap('[data-step="0"]');
  const replanned=await planOf(p);
  assert.equal(replanned.reading.length,1);
  assert.equal(replanned.grammar.length,1);
  assert.equal(replanned.grammar[0].id,'g49');
  assert.equal(replanned.reading[0].id,today.reading[0].id);
  assert.deepEqual(replanned.reading[0].answers,[0,null]);
  await p.reload();
  assert.deepEqual(await planOf(p),replanned);
});

test('a day off preserves both reading drafts inside the quota without adding a backlog',async t=>{
  const p=await setup(t);
  await p.tap('[data-act=settings]');
  await p.selectOption('#setting-daily-reading','2');
  await p.tap('#btn-close-settings');
  await p.tap('[data-step="9"]');
  await tab(p,'reading');
  await p.tap('#today-reading [data-question="0"][data-answer="0"]');
  await p.tap('#today-reading [data-lesson="1"]');
  await p.tap('#today-reading [data-question="1"][data-answer="2"]');
  const first=await planOf(p);
  await at(p,'2026-12-24T09:00:00');
  const next=await planOf(p);
  assert.deepEqual(next.reading.map(t=>t.id),first.reading.map(t=>t.id));
  assert.deepEqual(next.reading.map(t=>t.reason),['resume','resume']);
  assert.deepEqual(next.reading.map(t=>t.answers),[[0,null],[null,2]]);
  assert.equal(await p.evaluate(()=>Daily.progress(Daily.today()).reading),0);
  await p.tap('#today-reading [data-question="1"][data-answer="1"]');
  await p.tap('#today-reading [data-submit]');
  const st=await stateOf(p);
  assert.deepEqual(st.daily['2026-12-21'].reading,first.reading);
  assert.equal(Object.keys(st.daily).length,2);
});

test('all stages have daily material, rotation, consistent keys and no duplicate assignments',async t=>{
  const p=await setup(t);
  const audit=await p.evaluate(()=>{
    const errors=[];
    if(READING_LIBRARY.length!==new Set(READING_LIBRARY.map(r=>r.id)).size)errors.push('duplicate reading');
    for(const g of GRAMMAR_BANK){
      const all=GRAMMAR_PRACTICE.filter(q=>q.gid===g.id);
      if(all.length<2||!g.examples.length)errors.push(g.id);
      for(const q of all){
        if(q.sentence.split('___').length!==2||new Set([q.answer,...q.distractors]).size!==4||!q.zh)errors.push('gap '+g.id);
      }
    }
    for(const r of READING_LIBRARY)for(const q of r.questions){
      if(!q.options[q.answer]||new Set(q.options).size!==4||!q.explain||!q.promptKo)errors.push('answer '+r.id);
    }
    const realToday=todayStr;
    for(const step of STAGE_ORDER){
      state=defaultState();
      state.settings.path=step;
      const gr=new Set(),rd=new Set();
      const n=Academy.readingsFor(step).length;
      if(n<6)errors.push('too few texts '+step);
      for(let k=0;k<24;k++){
        todayStr=()=>Daily.previous('2026-01-01',-k);
        const plan=Daily.today();
        if(plan.grammar.length!==2||plan.reading.length!==1)errors.push('size '+step);
        if(k<n&&rd.has(plan.reading[0].id))errors.push('early repeat '+step);
        for(const s of ['grammar','reading']){
          if(new Set(plan[s].map(t=>t.id)).size!==plan[s].length)errors.push('duplicate '+step);
          for(const item of plan[s]){
            if(s==='grammar'&&!Academy.inStage(step,item.id))errors.push('mismatch '+step);
            (s==='grammar'?gr:rd).add(item.id);
            item.answers=Daily.questions(s,item).map(q=>q.answer);
            item.graded=Date.now();
          }
        }
      }
      if(gr.size!==GRAMMAR_BANK.filter(g=>Academy.inStage(step,g.id)).length||rd.size!==n)errors.push('coverage '+step);
    }
    todayStr=realToday;
    return errors;
  });
  assert.deepEqual(audit,[]);
});

test('upgrade keeps prior counters without inventing lessons, and undo survives a merge',async t=>{
  const p=await setup(t);
  const id=await p.evaluate(()=>{
    const old=defaultState(),id=studyQueue[0].id;
    delete old.daily;delete old.settings.dailyGrammar;delete old.settings.dailyReading;
    old.stats.lastDate='2026-12-20';
    old.stats.todayCount=8;old.stats.todayNewCount=6;
    old.progress[id]={status:'known',interval:5,nextReview:Date.now()+86400000,starred:true,reps:3};
    old.grammarDone.g49=true;
    old.readingMistakes.r05={count:2,lastWrong:Date.now()-1000};
    localStorage.setItem(STORAGE_KEY,JSON.stringify(old));
    return id;
  });
  await p.reload();
  const st=await stateOf(p);
  assert.equal(st.stats.todayCount,0);
  assert.equal(st.progress[id].starred,true);
  assert.equal(st.readingMistakes.r05.count,2);
  assert.equal(st.daily['2026-12-20'].words,8);
  assert.equal(st.daily['2026-12-20'].legacy,true);
  assert.equal((await planOf(p)).grammar[0].id,'g50');
  await p.tap('[data-date="2026-12-20"]');
  assert.match(await p.innerText('dialog'),/8 次/);
  assert.equal(await p.locator('dialog [data-log]').count(),0);
  await p.tap('dialog [data-close]');
  await tab(p,'study');
  await p.tap(rating(3));
  const beforeUndo=await stateOf(p);
  await p.tap('#btn-undo-rating');
  const synced=await p.evaluate(old=>mergeStates(state,old),beforeUndo);
  assert.equal(synced.stats.todayCount,0);
  assert.equal(synced.stats.todayNewCount,0);
  assert.equal(synced.progress[id].starred,true);
});

test('new content remains available through the library, mistake review, audio and speaking',async t=>{
  const p=await setup(t);
  await p.tap('[data-act=read]');
  await p.tap('#today-reading [data-answer="0"]');
  await p.tap('[data-submit]');
  assert.equal((await stateOf(p)).readingMistakes.day0101.count,1);
  await tab(p,'home');
  await p.tap('[data-act=mistakes]');
  await p.tap('#ac-review [data-act=r]');
  assert.ok(await p.isVisible('#reading-active-stage'));
  assert.equal(await p.locator('#reading-status').inputValue(),'mistakes');
  assert.match(await p.innerText('#reading-index-strip'),/放学后的约定/);
  await p.tap('#btn-read-toggle-study');
  assert.match(await p.innerText('#reading-active-stage'),/四点在图书馆/);
  await tab(p,'grammar');
  await p.tap('#today-grammar [data-lesson="1"]');
  await p.tap('#today-grammar .sp-link');
  await p.tap('[data-sp=back]');
  assert.ok(await p.isVisible('#today-grammar [data-lesson="1"][aria-pressed="true"]'));
  const missing=await p.evaluate(()=>[...DailyContent.cloze.map(t=>t.sentence.replace('___',t.answer)),
    ...DailyContent.readings.map(r=>KoreanAudio.passage(r))].filter(text=>!KoreanAudio.url(text)));
  assert.deepEqual(missing,[]);
});

test('a busy word queue still offers the remaining daily lessons at the target',async t=>{
  const p=await setup(t);
  await p.evaluate(()=>{
    state.settings.dailyGoal=10;
    for(const w of BUILTIN_VOCAB.slice(0,12))state.progress[w.id]={status:'learning',interval:1,nextReview:1};
    Daily.noteWords(true);saveState();switchTab('study');buildStudyQueue();
    for(let i=0;i<10;i++)rateCurrentCard(3);
  });
  assert.ok(await p.isVisible('.wd-quota [data-dy-go=grammar]'));
  assert.ok(await p.isVisible(rating(3)));
  await p.tap('.wd-quota [data-dy-go=grammar]');
  assert.ok(await p.isVisible('#today-grammar'));
  await p.tap('#today-grammar [data-answer="1"]');
  await p.tap('#today-grammar [data-lesson="1"]:visible >> nth=-1');
  await p.tap('#today-grammar [data-answer="1"]');
  assert.ok(await p.isVisible('#today-grammar [data-dy-go=reading]'));
});
