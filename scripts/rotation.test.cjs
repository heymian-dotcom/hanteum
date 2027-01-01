// Regression tests for the one-slot schedule, optional mistakes and drafts.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setup,chromium,webkit}=require('./study-context.cjs');
const engines=[chromium,...(process.env.HANTEUM_WEBKIT?[webkit]:[])];

test('misses never lock a learner into two lessons at any stage',async t=>{
  const p=await setup(t);
  const errors=await p.evaluate(()=>{
    const failures=[];
    const realToday=todayStr;
    try {
      for(const step of STAGE_ORDER){
        state=defaultState();
        Object.assign(state.settings,{path:step,dailyReading:1,dailyGrammar:1});
        const count={grammar:GRAMMAR_BANK.filter(g=>Academy.inStage(step,g.id)).length,
          reading:Academy.readingsFor(step).length};
        const seen={grammar:new Set(),reading:new Set()},last={},offers={};
        for(let i=0;i<Math.max(count.grammar,count.reading)+4;i++){
          todayStr=()=>Daily.previous('2026-01-01',-i);
          const day=Daily.today();
          for(const s of ['reading','grammar']){
            const label=step+'-'+s+'-'+i;
            const main=day[s][0],opt=day.extra?.[s]?.[0];
            if(day[s].length!==1||!main)failures.push('quota '+label);
            if(i<count[s]){
              if(main.reason!=='new'||seen[s].has(main.id))failures.push('early repeat '+label);
              if(i>=2&&(!opt||opt.reason!=='mistake'||!seen[s].has(opt.id)))failures.push('missing review '+label);
              if(i>=3&&opt?.id===offers[s])failures.push('same offer '+label);
            }
            if(opt){
              if(opt.id===main.id||day.extra[s].length!==1)failures.push('duplicate '+label);
              if(s==='grammar'&&opt.v===0)failures.push('same grammar variant '+label);
              offers[s]=opt.id;
            }
            if(last[s]===main.id)failures.push('consecutive '+label);
            seen[s].add(main.id);
            last[s]=main.id;
            main.answers=Daily.questions(s,main).map(q=>(q.answer+1)%4);
            main.graded=1+i;
          }
        }
        for(const s of ['grammar','reading'])if(seen[s].size!==count[s])failures.push('missing '+step+'-'+s);
      }
    }finally{todayStr=realToday}
    return failures.slice(0,20);
  });
  assert.deepEqual(errors,[]);
});

async function seed(p,quota=1){
  return p.evaluate(n=>{
    const realToday=todayStr;
    state=defaultState();
    Object.assign(state.settings,{path:10,dailyReading:n,dailyGrammar:n});
    for(let age=2;age>=1;age--){
      todayStr=()=>Daily.previous(realToday(),age);
      const day=Daily.today();
      for(const s of ['grammar','reading'])for(const t of day[s]){
        t.answers=Daily.questions(s,t).map(q=>(q.answer+1)%4);
        t.graded=t.at=Date.now()-86400000*age;
      }
    }
    todayStr=realToday;
    const day=Daily.today();
    saveState();
    return day;
  },quota);
}

test('resizing a plan moves an unstarted review, leaves other subjects alone and respects attempts',async t=>{
  const p=await setup(t);
  const initial=await seed(p,2);
  for(const s of ['grammar','reading'])assert.deepEqual(initial[s].map(a=>a.reason),['mistake','new']);
  const fewer=await p.evaluate(()=>{
    state.settings.dailyGrammar=1;
    return Daily.today();
  });
  assert.deepEqual(fewer.grammar,[initial.grammar[1]]);
  assert.deepEqual(fewer.extra.grammar,[initial.grammar[0]]);
  assert.deepEqual(fewer.reading,initial.reading);
  const both=await p.evaluate(()=>{
    state.settings.dailyReading=1;
    return Daily.today();
  });
  assert.deepEqual(both.extra.grammar,fewer.extra.grammar);
  assert.deepEqual(both.extra.reading,[initial.reading[0]]);
  assert.deepEqual(both.reading,[initial.reading[1]]);
  const more=await p.evaluate(()=>{
    state.settings.dailyGrammar=2;
    return Daily.today();
  });
  assert.deepEqual(more.grammar.map(t=>t.reason),['new','mistake']);
  assert.deepEqual(more.extra.reading,both.extra.reading);
  assert.equal(more.extra.grammar,undefined);
  const attempted=await p.evaluate(()=>{
    const d=Daily.today();
    Daily.answer('grammar',d.grammar[1],0,1);
    state.settings.dailyGrammar=1;
    return Daily.today();
  });
  assert.equal(attempted.grammar[0].id,more.grammar[1].id);
  assert.deepEqual(attempted.grammar[0].answers,[1]);
});

for(const engine of engines)test(engine.name()+' optional review saves, syncs and resumes without using a daily slot',async t=>{
  const p=await setup(t,engine,engine===webkit?320:390);
  const day=await seed(p);
  assert.equal(day.extra.reading[0].id,'rp42');
  assert.equal(day.extra.grammar[0].id,'g89');
  const go=s=>p.evaluate(n=>switchTab(n),s);
  const current=()=>p.evaluate(()=>Daily.today());
  const progress=()=>p.evaluate(()=>Daily.progress(Daily.today()));
  const shot=async label=>{
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.HANTEUM_SCREEN_DIR)await p.screenshot({path:process.env.HANTEUM_SCREEN_DIR+'/review-'+engine.name()+'-'+label+'.png'});
  };
  await p.reload();
  await go('grammar');
  assert.equal(await p.locator('#today-grammar .dy-pager button').count(),1);
  await p.tap('#today-grammar [data-answer="0"]');
  await p.locator('#today-grammar .dy-review').scrollIntoViewIfNeeded();
  await shot('offered');
  const before=await progress();
  await p.tap('#today-grammar .dy-review button');
  assert.match(await p.innerText('#today-grammar .dy-label'),/选做/);
  await p.tap('#today-grammar [data-answer="'+day.extra.grammar[0].position+'"]');
  assert.deepEqual(await progress(),before);
  const updated=await current();
  assert.ok(updated.extra.grammar[0].graded);
  assert.deepEqual(updated.grammar[0].answers,[0]);
  await go('reading');
  const answers=await p.evaluate(()=>Daily.questions('reading',Daily.today().reading[0]).map(q=>q.answer));
  for(let i=0;i<answers.length;i++)await p.tap('#today-reading [data-question="'+i+'"][data-answer="'+answers[i]+'"]');
  await p.tap('#today-reading [data-submit]');
  const afterReading=await progress();
  assert.equal(afterReading.reading,1);
  await p.tap('#today-reading .dy-review button');
  await p.tap('#today-reading [data-question="0"][data-answer="1"]');
  await p.reload();
  await go('reading');
  assert.match(await p.innerText('#today-reading .dy-title'),/1 \/ 1/);
  assert.match(await p.innerText('#today-reading .dy-label'),/选做/);
  assert.equal(await p.locator('#today-reading .chosen').count(),1);
  await shot('draft');
  assert.deepEqual(await progress(),afterReading);
  const sync=await p.evaluate(()=>{
    const remote={...defaultState(),...JSON.parse(Sync.text()).state};
    const other=remote.daily[todayStr()].extra.reading[0];
    other.answers=[null,2];other.at=Date.now()+12;
    const day=mergeStates(state,remote).daily[todayStr()];
    const pack=new Set(AudioPacks.files('today'));
    return [day.extra.reading[0].answers,day.reading.length,day.extra.grammar[0].graded,
      pack.has(KoreanAudio.url(KoreanAudio.passage(Daily.reading(other.id))))];
  });
  assert.deepEqual(sync,[[1,2],1,updated.extra.grammar[0].graded,true]);
  await p.clock.setFixedTime(new Date('2026-12-23T08:40:00+08:00'));
  await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  const next=await current();
  assert.equal(next.reading.length,1);
  assert.equal(next.reading[0].reason,'new');
  assert.equal(next.extra.reading[0].reason,'resume');
  assert.deepEqual(next.extra.reading[0].answers,[1,null]);
  assert.notEqual(next.reading[0].id,next.extra.reading[0].id);
  const untouched=await progress();
  await p.tap('#today-reading .dy-pager [data-lesson="1"]');
  await p.tap('#today-reading [data-question="1"][data-answer="1"]');
  await p.tap('#today-reading [data-submit]');
  assert.deepEqual(await progress(),{...untouched,active:true});
  assert.ok((await current()).extra.reading[0].graded);
  await go('home');
  assert.equal(await p.textContent('#header-today-count'),'0/3');
  await p.tap('.dy-week [aria-current=date]');
  assert.match(await p.innerText('dialog'),/选做/);
  await p.tap('dialog [data-log=reading][data-index="1"]');
  assert.match(await p.innerText('#today-reading .dy-label'),/选做/);
});

test('returning to a local date restores word counts, remaining new words and the original daily answers',async t=>{
  const p=await setup(t);
  const move=async stamp=>{
    await p.clock.setFixedTime(new Date(stamp+'+08:00'));
    await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  };
  const summary=()=>p.evaluate(()=>{
    const d=Daily.today();
    return [d.words,state.stats.todayNewCount,Daily.remainingWords().fresh,d.grammar[0].answers[0],Daily.progress(d).grammar];
  });
  await p.tap('.dy-tasks [data-act=daily]');
  for(let i=0;i<4;i++)await p.tap('#flashcard-stage [data-rate="3"]');
  await p.tap('#btn-undo-rating');
  await p.evaluate(()=>switchTab('grammar'));
  await p.tap('#today-grammar [data-answer="1"]');
  assert.deepEqual(await summary(),[3,3,7,1,1]);
  await move('2026-12-22T00:10:00');
  assert.deepEqual(await summary(),[0,0,10,null,0]);
  await p.tap('[data-tab=study]');
  await p.tap('#flashcard-stage [data-rate="3"]');
  const next=await summary();
  assert.equal(next[0],1);
  await move('2026-12-21T23:10:01');
  await p.reload();
  assert.deepEqual(await summary(),[3,3,7,1,1]);
  await move('2026-12-22T00:00:01');
  await p.reload();
  assert.deepEqual(await summary(),next);
});
