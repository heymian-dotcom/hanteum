const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setup,chromium,webkit}=require('./study-context.cjs');

test('every repeated graded headword has one distinct prompt per row and a playable contrast',async t=>{
  const p=await setup(t);
  const result=await p.evaluate(pending=>{
    const C=Curriculum,all=C.cases.flat(),pack=new Set(AudioPacks.files('contrast')),bad=[];
    const rows=C.decks.get('n'),forms=new Map();
    for(const w of rows)forms.set(w.ko,(forms.get(w.ko)||0)+1);
    const repeated=rows.filter(w=>forms.get(w.ko)>1);
    for(const w of repeated){
      const family=C.familyById.get(w.id);
      if(!family||family.length!==forms.get(w.ko)||!family.some(r=>r.word.id===w.id))bad.push(w.ko);
    }
    for(const t of all){
      if(!t.ko||!t.zh||!t.answer||t.choices.length<2||!t.choices.some(x=>x.key===t.key)||
        t.choices.some(x=>x.word.ko!==t.word.ko||x.word.grade>t.grade)||
        new Set(t.choices.map(x=>x.answer)).size!==t.choices.length||
        !(pack.has(KoreanAudio.url(C.exAudio(t.ko)))||pending.includes(C.exAudio(t.ko)))||t.ko.includes('[')||t.ko.includes(']')||
        (t.key.startsWith('hx')&&!(t.start>=0&&t.end>t.start&&t.end<=t.ko.length)))bad.push(t.key);
    }
    const updated=C.mergeChecks(Object.fromEntries(all.map(x=>[x.key,1])),{hx26:-2,hx999999:-6});
    const value=n=>C.byCourse.get('n'+n).entry;
    return {
      bad:bad.slice(0,10),counts:[repeated.length,C.familyById.size,new Set(repeated.map(x=>x.ko)).size,
        all.length,new Set(all.map(x=>x.key)).size,new Set(all.map(x=>x.ko)).size,pack.size+all.filter(t=>pending.includes(C.exAudio(t.ko))).length,Object.keys(updated).length],
      history:[updated.hx26,!!updated.hx999999],
      numbers:all.filter(t=>t.spoken).map(t=>[t.ko,t.spoken]),
      perGrade:C.cases.slice(1).map(a=>a.length),
      contexts:[value(1659)[7],value(1659)[25][0],value(2006)[7],value(5284)[7],value(9761)[7],value(2551)[9]],
      pair:all.filter(x=>x.word.ko==='배'&&x.key.startsWith('hx')).map(t=>[t.grade,t.choices.length]),
      links:all.filter(x=>x.key.startsWith('hx')).every(x=>C.familyById.get(x.word.id).find(t=>x.key===t.key))
    };
  },require('./unrecorded.json'));
  assert.deepEqual(result.bad,[]);
  assert.deepEqual(result.counts,[1002,1002,441,1170,1170,1170,1170,1170]);
  assert.deepEqual(result.history,[-2,false]);
  assert.equal(result.numbers.length,4);
  assert.ok(result.numbers.every(([display,spoken])=>/\d/.test(display)&&!/[\d\[\]]/.test(spoken)));
  assert.deepEqual(result.perGrade,[48,74,214,223,372,239]);
  assert.equal(result.links,true);
  assert.deepEqual(result.pair,[[1,3],[1,3],[1,3],[2,4]]);
  assert.match(result.contexts[0],/蒸/);
  assert.match(result.contexts[1],/闷热/);
  assert.match(result.contexts[2],/机构/);
  assert.match(result.contexts[3],/情节/);
  assert.match(result.contexts[4],/竞选/);
  assert.equal(result.contexts[5],'事典');
});

for(const engine of [chromium,...(process.env.HANTEUM_WEBKIT?[webkit]:[])]) {
  test(engine.name()+' contrast drills allow missed-item recovery after a closed dialog and offline reload',async t=>{
    const p=await setup(t,engine,320);
    const tap=selector=>p.locator(selector).first().tap();
    const go=async()=>{
      await p.evaluate(()=>switchTab('course'));
      await tap('#panel-course [data-cr-grade="2"]');
    };
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
    const counters=()=>p.evaluate(()=>[state.stats.todayCount,Daily.progress(Daily.today()),Object.keys(state.progress).length]);
    const baseline=await counters();
    await go();
    await tap('[data-cr-cases=next]');
    const getCase=()=>p.evaluate(()=>{
      const prompt=document.querySelector('.cr-quiz h3').textContent;
      const item=Curriculum.cases[2].find(q=>q.ko===prompt);
      const labels=[...document.querySelectorAll('dialog [data-opt]')].map(b=>b.textContent);
      return {id:item.key,good:labels.indexOf(item.answer),miss:labels.findIndex(a=>a!==item.answer),zh:item.zh,
        hint:document.querySelector('.cr-quiz h3+p').textContent,answer:item.answer,prompt};
    });
    const q=await getCase();
    assert.ok(q.good>=0&&q.miss>=0);
    assert.ok(!(await p.innerText('dialog')).includes(q.zh));
    await tap('dialog [data-opt="'+q.miss+'"]');
    assert.ok((await p.innerText('.cr-answer')).includes(q.zh));
    assert.ok(await p.locator('.cr-quiz .cr-pairs[open] .cr-pair-row').count()>=1);
    assert.ok(await p.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1));
    assert.ok(await p.evaluate(id=>state.courseChecks[id]<0,q.id));
    await tap('dialog [data-stop]');
    await p.waitForSelector('dialog.cr-quiz',{state:'detached'});
    p.blockOrigin();
    if(engine===chromium)await p.context().setOffline(true);
    await p.goto(p.url().split('#')[0]+'?contrast');
    await p.waitForSelector('.dy-tasks');
    await go();
    await tap('[data-cr-cases=retry]');
    const retry=await getCase();
    assert.equal(q.id,retry.id);
    await tap('dialog [data-opt="'+retry.good+'"]');
    await tap('dialog [data-next]');
    assert.match(await p.innerText('dialog'),/答对 1\/1|答对 1 \/ 1/);
    await tap('dialog [data-stop]');
    assert.match(await p.innerText('#cr-disambiguate'),/答对 1 \/ 74/);
    assert.ok(await p.locator('[data-cr-cases=retry]').isDisabled());
    assert.deepEqual(await counters(),baseline);
    assert.ok(await p.evaluate(id=>state.courseChecks[id]>0,q.id));
    await p.evaluate(()=>openWordDetail(Curriculum.byCourse.get('n1659').id));
    const body=p.locator('#modal-detail-body');
    assert.match(await body.innerText(),/蒸/);
    await tap('#modal-detail-body .cr-pairs summary');
    assert.match(await body.innerText(),/发胖/);
    const alt=body.locator('.cr-pairs').filter({hasText:'另一种意思'});
    await alt.locator('summary').first().tap();
    assert.match(await alt.first().innerText(),/天气闷热/);
    await tap('#detail-close-btn');
  });
}
