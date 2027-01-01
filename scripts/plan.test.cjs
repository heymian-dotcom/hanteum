// Run with node --test scripts/plan.test.cjs and HANTEUM_WEBKIT=1 for iOS-engine coverage.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setup,chromium,webkit}=require('./study-context.cjs');
const engines=[chromium,...process.env.HANTEUM_WEBKIT?[webkit]:[]];
const tap=(p,selector)=>p.locator(selector).first().tap();
const nav=(p,tab)=>p.evaluate(n=>switchTab(n),tab);
const today=p=>p.evaluate(()=>Daily.today());
async function fit(p){
  const boxes=await p.evaluate(()=>['html','#plan-picker[open]','#pl-scroll','.pl-dialog-foot'].flatMap(s=>{
    const el=document.querySelector(s);
    return el&&el.scrollWidth>el.clientWidth+1?[[s,el.scrollWidth,el.clientWidth]]:[];
  }));
  assert.deepEqual(boxes,[]);
}
async function choose(p,q,id){
  await tap(p,'.tab-panel:not(.hidden) [data-pl-pick]');
  await p.fill('#pl-query',q);
  await tap(p,'#pl-results [data-pl-open="'+id+'"]');
  await fit(p);
}
async function day(p,date){
  await p.clock.setFixedTime(new Date(date+'T09:15:00+08:00'));
  await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
}
test('every edition, lesson and publisher topic can fill a matched day at maximum settings',async t=>{
  const p=await setup(t);
  const totals=await p.evaluate(()=>{
    const B=Books,P=StudyPlan,L=LessonPractice,D=Daily;
    let count=0,editions=0,topics=0,serial=0;
    const seen=new Set(),texts=new Set();
    const check=(ok,label)=>{if(!ok)throw Error(label)};
    Object.assign(state.settings,{dailyGoal:100,dailyNew:50,dailyGrammar:3,dailyReading:2,wordTrack:'n6'});
    const make=(u,role,fields={})=>{
      const at=Date.now()+(++serial);
      state.bookStudy={...B.empty(),follow:{id:u.id,role,at,...fields}};
      const d=D.today();
      check(d.book===u.id&&d.bookRole===role&&d.bookAt===at&&P.strict(d),u.id+' source');
      check(d.bookRef===fields.bookRef&&d.bookStep===fields.bookStep,u.id+' topic');
      const words=P.fresh(d);
      check(words.every(w=>B.meaning(u,w)&&P.source('daily_srs',w,d)===u&&P.source('new_today',w,d)===u),u.id+' meaning');
      check(words.length===Math.min(B.deck(u).length,50)&&new Set(words).size===words.length&&d.goal===words.length,u.id+' quota');
      check(P.fresh(d,1000).every((w,i)=>w===B.deck(u)[i]),u.id+' full order');
      check(d.grammar.length===3&&d.reading.length===2,u.id+' max');
      for(const s of ['grammar','reading']){
        const ids=d[s].map(q=>q.id);
        const core=B.ids(u,s),pool=[...core,...L.related(u,s)];
        check(new Set(ids).size===ids.length&&core.every((k,i)=>ids[i]===k)&&ids.every(id=>pool.includes(id)),u.id+' / '+ids.join(','));
        for(const item of d[s]){
          const q=D.questions(s,item)[0];
          check(new Set(q.options).size===q.options.length&&!!q.options[q.answer],item.id+' options');
        }
      }
      check(!!P.dayLabel(d),u.id+' label');
      return d;
    };
    for(const t of B.tracks.values())for(const b of t.books){
      const v=P.volume(t,b.role),ids=new Set(v.list.flatMap(B.deck).map(w=>w.id));
      check(v.deck.length===ids.size&&v.deck.every(w=>ids.has(w.id)),v.key);
      check(P.fromMode('volume:'+v.key)===v&&v.list.length>0,v.key+' roundtrip');
      for(const u of v.list){
        const d=make(u,b.role);
        check(P.course(d)===v&&P.position(t,b.role,d)===u.id,v.key+' position');
        seen.add(u.id);count++;
      }
      editions++;
    }
    for(const p of B.press.values())for(const [i,[,id]] of (p.study||[]).entries()){
      const u=B.units.get(id);
      const d=make(u,B.roleOf(u),{bookRef:p.id,bookStep:i});
      check(P.status(d).p===p,p.id+' resume');
      topics++;
    }
    for(const id of Object.keys(STUDY_COMPANIONS)){
      const u=B.units.get(id);
      for(const s of ['grammar','reading'])for(const k of L.ids(u,s)){
        const q=B.exercise(k);
        check(L.level(k)===s&&L.key(k)===id&&new Set(q.choices).size===3&&q.choices.every(Boolean),k+' choices');
        if(s==='reading'){
          const r=D.reading(k),a=r.questions[0];
          check(seen.has(id)&&r.passage!==u.task.r[0]&&r.zh&&KoreanAudio.url(r.passage),k+' audio');
          if(r.ref)check(u.words.some(w=>w[0]===r.ref),k+' example in lesson');
          texts.add(r.passage);
          check(a.options[a.answer]===r.choices[0]&&a.promptKo&&a.explain,k+' answer');
        }else{
          const c=D.variants(k)[0],r=D.reading(q.source);
          check(r?.book===id&&r.zh===c.zh&&c.why&&c.sentence.split('___').length===2&&
            c.sentence.replace('___',c.answer)===r.passage,k+' cloze');
        }
      }
    }
    return [editions,seen.size,topics,texts.size,L.grammar.size,L.reading.size,count];
  });
  assert.deepEqual(totals.slice(0,6),[114,517,1074,589,796,589]);
  assert.ok(totals[6]>1000);
});

for(const engine of engines){
  test(engine.name()+' one picker for daily words, grammar, reading and actual editions on a narrow phone',async t=>{
    const p=await setup(t,engine,320);
    const select='#study-deck-select';
    const source=async()=>p.innerText('#plan-source');
    await nav(p,'study');
    assert.equal(await p.locator('.deck-list').count(),0);
    assert.match(await source(),/选教材/);
    await tap(p,'#plan-source [data-pl-pick]');
    await fit(p);
    assert.equal(await p.locator('.pl-volume').count(),46);
    assert.equal(await p.locator('.pl-group').count(),5);
    await p.fill('#pl-query','no such textbook');
    assert.match(await p.innerText('#pl-results'),/未找到/);
    await tap(p,'[data-pl-clear]');
    await tap(p,'[data-pl-open="K4B"]');
    await tap(p,'[data-pl-edition=guide]');
    await tap(p,'[data-pl-lesson="K4B-09"]');
    await fit(p);
    assert.match(await p.innerText('.pl-chosen'),/第 9 课.*社会变化/);
    assert.match(await p.innerText('.pl-chosen'),/p.36/);
    assert.match(await p.innerText('#pl-dialog-title'),/词汇表达与语法/);
    await tap(p,'[data-pl-config]');
    assert.equal(await p.evaluate(()=>document.querySelector('#pl-scroll').scrollTop),0);
    await tap(p,'[data-pl-apply]');
    const d=await today(p);
    assert.deepEqual([d.book,d.bookRole,d.bookMode,d.grammar.map(t=>t.id),d.reading[0].id],
      ['K4B-09','guide','lesson',['K4B-09g0','K4B-09g1'],'K4B-09r']);
    assert.match(await source(),/世宗 4B · 第 9 课/);
    assert.match(await source(),/0 \/ 13 词/);
    const cards=await p.evaluate(()=>Books.deck(Books.units.get('K4B-09')).map(w=>w.id));
    const queue=()=>p.evaluate(()=>studyQueue.map(w=>w.id));
    assert.deepEqual(await queue(),cards.slice(0,10));
    assert.match(await p.innerText('#btn-more-new'),/加学 3 词/);
    await tap(p,'#btn-more-new');
    assert.deepEqual(await queue(),cards);
    assert.ok(await p.isHidden('#btn-more-new'));
    assert.equal((await today(p)).goal,d.goal,'optional practice keeps the daily target');
    assert.doesNotMatch(await p.innerText('.wd-front'),/減少/);
    await tap(p,'#btn-hint-1');
    assert.match(await p.innerText('#card-hint-box'),/減少/);
    await tap(p,'#flashcard-stage [data-rate="3"]');
    assert.match(await source(),/1 \/ 13 词/);
    await tap(p,'#btn-undo-rating');
    assert.deepEqual(await queue(),cards);
    await tap(p,'#pl-chapter');
    assert.equal(await p.inputValue(select),'book:K4B-09');
    assert.equal((await today(p)).book,'K4B-09');
    await tap(p,'#plan-modes [data-pl-deck="daily_srs"]');
    await fit(p);
    await nav(p,'home');
    assert.match(await p.innerText('.ac-hero'),/世宗 4B · 第 9 课/);
    await tap(p,'.dy-tasks [data-act=grammar]');
    assert.match(await p.innerText('#today-grammar .pl-subject'),/世宗 4B · 第 9 课/);
    await choose(p,'新延世 6-2 第18課 寫作','Y62-18');
    assert.match(await p.innerText('#pl-dialog-title'),/口语与写作/);
    await tap(p,'[data-pl-apply]');
    const y=await today(p);
    assert.deepEqual([y.book,y.bookRole,y.grammar[0].id,y.reading[0].id],['Y62-18','write','Y62-18g0','Y62-18r']);
    await tap(p,'#today-grammar [data-lesson="1"]');
    assert.match(await p.innerText('#today-grammar .pl-subject'),/本课加练|关联语法|对照语法/);
    await nav(p,'reading');
    assert.match(await p.innerText('#today-reading .pl-subject'),/新延世 6-2 · 第 18 课/);
    await tap(p,'#today-reading .bk-dy');
    assert.match(p.url(),/#books\/Y62-18\/write/);
    await nav(p,'study');
    await fit(p);
    assert.equal(await p.inputValue(select),'daily_srs');
    assert.match(await source(),/口语与写作/);
    assert.ok(await p.evaluate(()=>studyQueue.every(w=>!!Books.meaning(Books.units.get('Y62-18'),w))));
    await p.reload();
    await p.waitForSelector('.dy-tasks');
    assert.deepEqual(await today(p),y);
    await nav(p,'course');
    assert.match(await p.innerText('#cr-plan'),/新延世 6-2 · 第 18 课 · 口语与写作/);
    await tap(p,'#cr-plan [data-cr-route]');
    assert.equal(await p.getAttribute('[data-pl-tab=path]','aria-pressed'),'true');
    await tap(p,'[data-pl-close]');
    await tap(p,'#cr-plan [data-pl-pick]');
    assert.equal(await p.getAttribute('[data-pl-tab=library]','aria-pressed'),'true');
    await tap(p,'[data-pl-close]');
    assert.deepEqual(await today(p),y);
    await nav(p,'study');
    await tap(p,'#plan-source [data-pl-pick]');
    await tap(p,'[data-pl-open="K4B"]');
    assert.equal(await p.getAttribute('[data-pl-edition=guide]','aria-pressed'),'true');
    assert.equal(await p.getAttribute('[data-pl-lesson="K4B-09"]','aria-pressed'),'true');
    await tap(p,'[data-pl-close]');
    assert.deepEqual(await today(p),y);
  });

  test(engine.name()+' one-off practice, search, settings and stage switching never impersonate the daily course',async t=>{
    const p=await setup(t,engine,390);
    const data=await p.evaluate(()=>{
      state.settings.dailyGoal=100;
      state.settings.dailyNew=50;
      state.settings.wordTrack='n6';
      const u=Books.units.get('K4B-09');
      const w=Curriculum.decks.get('n6').find(w=>!Books.meaning(u,w));
      state.progress[w.id]={...getProg(w.id),status:'known',nextReview:Date.now()-4000};
      const d=Books.follow(u,'work');
      return [w.id,studyQueue.map(w=>w.id),Books.deck(u).map(w=>w.id),d.goal,Daily.remainingWords(d)];
    });
    const [id,q,cards,goal,pending]=data;
    assert.deepEqual(q,[id,...cards]);
    assert.equal(goal,14);
    assert.deepEqual(pending,{due:1,fresh:13});
    await nav(p,'study');
    assert.match(await p.innerText('.wd-front'),/到期复习 · 全部词库/);
    await tap(p,'#flashcard-stage [data-rate="3"]');
    assert.match(await p.innerText('.wd-front'),/世宗 4B · 第 9 课/);
    const earlier=await today(p);
    await choose(p,'新延世 6-2 第18課 寫作','Y62-18');
    await tap(p,'[data-pl-single]');
    assert.equal(await p.inputValue('#study-deck-select'),'book:Y62-18');
    assert.equal(await p.evaluate(()=>studyQueue.length),15);
    assert.match(await p.innerText('#plan-source'),/自由练习/);
    assert.deepEqual(await today(p),earlier);
    await tap(p,'#book-deck-back button');
    assert.match(p.url(),/#books\/Y62-18\/write\/words/);
    await nav(p,'study');
    await choose(p,'9788997134458','K4B');
    await tap(p,'[data-pl-volume]');
    assert.equal(await p.inputValue('#study-deck-select'),'volume:K4B/guide');
    assert.deepEqual(await p.evaluate(()=>[studyQueue.length,new Set(studyQueue.map(w=>w.id)).size]),[143,143]);
    assert.deepEqual(await today(p),earlier);
    await tap(p,'#plan-modes [data-pl-deck=daily_srs]');
    await tap(p,'#btn-settings');
    assert.equal(await p.isDisabled('#setting-track'),true);
    await tap(p,'#pl-settings [data-pl-pick]');
    await p.fill('#pl-query','KCC 4B p.36');
    await tap(p,'#pl-results [data-pl-open="K4B-09"][data-pl-role=guide]');
    await p.selectOption('#pl-mode','mix');
    await p.selectOption('#pl-pace','mark');
    await tap(p,'[data-pl-apply]');
    assert.deepEqual(await p.evaluate(()=>[studyQueue.length,Daily.today().bookMode,Books.pace(),Daily.today().bookRole]),[50,'mix','mark','guide']);
    assert.deepEqual(await p.evaluate(()=>studyQueue.slice(0,13).map(w=>w.id)),cards);
    await p.selectOption('#study-deck-select','stage6');
    assert.match(await p.innerText('#plan-source'),/自由练习/);
    assert.equal((await today(p)).bookRole,'guide');
    await tap(p,'#plan-source [data-pl-pick]');
    await tap(p,'[data-pl-tab=path]');
    assert.equal(await p.locator('[data-pl-stage]').count(),10);
    await tap(p,'[data-pl-stage="10"]');
    await tap(p,'[data-pl-use-stage]');
    const now=await today(p);
    assert.equal(now.book,undefined);
    assert.equal(now.stage,10);
    assert.equal(await p.inputValue('#study-deck-select'),'daily_srs');
    assert.doesNotMatch(await p.innerText('#plan-source'),/世宗 4B/);
    assert.equal(await p.evaluate(id=>getProg(id).status,id),'known');
    await fit(p);
  });
}


for(const engine of engines){
  test(engine.name()+' extra reading and clozes share corrections without changing the initial grade or skipping lessons',async t=>{
    const p=await setup(t,engine,375);
    await p.evaluate(()=>{
      Object.assign(state.settings,{dailyGrammar:3,dailyReading:2});
      // The handbook forms are already mastered, so reserve the remaining
      // slot for an unseen cloze from the recorded chapter model.
      for(const key of Books.ids(Books.units.get('K4B-09'),'grammar')){
        state.grammarDone[BookGrammar.handbook(key).id]=true;
      }
      Books.follow(Books.units.get('K4B-09'),'work');
    });
    const d=await today(p);
    const x=d.reading[1].id,gi=d.grammar.findIndex(t=>t.id.endsWith('c0'));
    assert.equal(x,'K4B-09x');
    assert.equal(gi,2);
    await nav(p,'reading');
    await tap(p,'#today-reading [data-lesson="1"]');
    const answer=await p.evaluate(id=>Daily.reading(id).questions[0].answer,x);
    await tap(p,'#today-reading [data-answer="'+(answer+1)%3+'"]');
    await tap(p,'#today-reading [data-submit]');
    assert.deepEqual(await p.evaluate(()=>Books.wrong()),[x]);
    await tap(p,'#today-reading [data-again]');
    await tap(p,'#today-reading [data-answer="'+answer+'"]');
    await tap(p,'#today-reading [data-submit]');
    assert.deepEqual(await p.evaluate(()=>[Books.wrong(),Daily.correct('reading',Daily.today().reading[1]),Books.covered(null,Daily.today()).size]),[[],0,0]);
    await tap(p,'#today-reading .dy-translation summary');
    await tap(p,'#today-reading [data-more=reading]');
    assert.match(p.url(),/#books\/K4B-09\/work\/reading\/K4B-09x/);
    assert.ok(await p.isVisible('.pl-companion[open]'));
    await fit(p);
    await nav(p,'grammar');
    await tap(p,'#today-grammar [data-lesson="'+gi+'"]');
    await tap(p,'#today-grammar [data-answer="'+(d.grammar[gi].position+1)%3+'"]');
    await tap(p,'#today-grammar [data-more=grammar]');
    assert.match(p.url(),/#books\/K4B-09\/work\/grammar\/K4B-09c0/);
    await tap(p,'[data-bk-retry="K4B-09c0"]');
    await tap(p,'[data-bk-answer="K4B-09c0"][data-pick="0"]');
    await p.reload();
    await p.waitForSelector('.pl-companion[open]');
    const sync=await p.evaluate(()=>{
      const c={...defaultState(),...JSON.parse(Sync.text()).state};
      const a=Books.merge(c.bookStudy),day=Daily.merge(c.daily)[todayStr()];
      return [a.answers['K4B-09c0'].pick,a.answers['K4B-09x'].pick,Daily.progress(day),Daily.correct('grammar',day.grammar[2]),Books.wrong()];
    });
    assert.deepEqual(sync,[0,0,{study:0,grammar:1,reading:1,complete:0,active:true},0,[]]);
    await day(p,'2026-12-22');
    const next=await today(p);
    assert.equal(next.book,d.book);
    assert.equal(next.reading[0].id,'K4B-09r');
    assert.deepEqual(next.grammar.slice(0,2).map(q=>q.id),['K4B-09g0','K4B-09g1']);
  });

  test(engine.name()+' publisher topics can start, resume, change or advance directly from the same picker',async t=>{
    const p=await setup(t,engine,375);
    await tap(p,'.ac-hero [data-pl-pick]');
    await tap(p,'[data-pl-tab=special]');
    assert.match(await p.innerText('#pl-results'),/找到 77 项/);
    await tap(p,'[data-pl-cat=uni]');
    assert.match(await p.innerText('#pl-results'),/找到 35 项/);
    await tap(p,'[data-pl-clear]');
    await p.fill('#pl-query','商務韓語');
    await tap(p,'[data-pl-topic="pub1900"]');
    await tap(p,'[data-pl-step="4"]');
    await p.selectOption('#pl-pace','quick');
    await tap(p,'[data-pl-apply]');
    let d=await today(p);
    assert.deepEqual([d.bookRef,d.bookStep,d.book],['pub1900',4,'G2-01']);
    assert.match(await p.innerText('.ac-hero'),/交换名片/);
    await nav(p,'study');
    await tap(p,'#plan-source .pl-to-book');
    assert.match(p.url(),/#books\/pub1900\/5/);
    await tap(p,'[data-pl-pick=pub1900]');
    await fit(p);
    assert.equal(await p.getAttribute('[data-pl-step="4"]','aria-pressed'),'true');
    await tap(p,'[data-pl-back]');
    assert.equal(await p.getAttribute('[data-pl-tab=special]','aria-pressed'),'true');
    await tap(p,'[data-pl-close]');
    await nav(p,'home');
    await choose(p,'9788968500318','G2');
    assert.equal(await p.getAttribute('[data-pl-edition=short3]','aria-pressed'),'true');
    await tap(p,'[data-pl-apply]');
    assert.equal((await today(p)).bookRole,'short3');
    await p.reload();
    await p.waitForSelector('.ac-hero');
    await tap(p,'.ac-hero [data-pl-pick]');
    await p.fill('#pl-query','商务韩语');
    await tap(p,'[data-pl-topic=pub1900]');
    assert.equal(await p.getAttribute('[data-pl-step="4"]','aria-pressed'),'true');
    await tap(p,'[data-pl-apply]');
    await p.evaluate(()=>Books.submit('G2-01g0',0));
    await day(p,'2026-12-27');
    d=await today(p);
    assert.deepEqual([d.bookRef,d.bookStep,d.book],['pub1900',5,'R5-07']);
    await day(p,'2026-12-30');
    assert.equal((await today(p)).bookStep,5);
    await fit(p);
  });
}

test('each edition remembers its own position, with shared cards and no loss of earlier lessons',async t=>{
  const p=await setup(t);
  await p.evaluate(()=>{
    const B=Books;
    B.follow(B.units.get('K4B-09'),'main');
    B.submit('K4B-09g0',0);
  });
  await day(p,'2026-12-22');
  await p.evaluate(()=>{
    const B=Books;
    B.follow(B.units.get('K4B-06'),'work');
    B.follow(B.units.get('Y62-18'),'write');
    const copy={...defaultState(),...JSON.parse(Sync.text()).state};
    const bad={places:{'K4B/work':{id:'K1A-09',at:Date.now()+99},'K4B/base':{id:'K4B-09',at:Date.now()+99},
      pub1900:{id:'K4B-06',step:4,at:Date.now()+99}}};
    state.bookStudy=B.merge(bad,copy.bookStudy);
  });
  assert.deepEqual(await p.evaluate(()=>Object.keys(Books.current().places).sort()),['K4B/main','K4B/work','Y62/write']);
  await nav(p,'study');
  await tap(p,'#plan-source [data-pl-pick]');
  await tap(p,'#pl-browse [data-pl-open=K4B]');
  assert.equal(await p.getAttribute('[data-pl-edition=work]','aria-pressed'),'true');
  assert.equal(await p.getAttribute('[data-pl-lesson=K4B-06]','aria-pressed'),'true');
  await tap(p,'[data-pl-edition=main]');
  assert.equal(await p.getAttribute('[data-pl-lesson=K4B-09]','aria-pressed'),'true');
  await tap(p,'[data-pl-apply]');
  assert.equal(await p.evaluate(()=>Books.covered(null,Daily.today()).has('K4B-09g0')),true);
  assert.equal((await today(p)).grammar[0].id,'K4B-09g1');
  await p.reload();
  await p.waitForSelector('.ac-hero');
  assert.equal((await today(p)).bookRole,'main');
});

test('merged submissions cannot hide pending core work when the learner changes books mid-day',async t=>{
  const p=await setup(t);
  const result=await p.evaluate(()=>{
    const D=Daily,B=Books;
    state.settings.dailyGrammar=1;
    const first=D.today(),old=first.grammar[0];
    D.answer('grammar',old,0,old.position);
    const d=B.follow(B.units.get('K4B-09'),'guide');
    B.submit('K4B-09g0',0);
    const copy={...defaultState(),...JSON.parse(Sync.text()).state};
    const day=D.merge(state.daily,copy.daily)[todayStr()];
    state.daily[todayStr()]=day;
    const before=day.extra.grammar.map(t=>[t.id,!!t.graded]);
    B.submit('K4B-09g1',0);
    const done=B.covered(null,D.today()).size;
    const earlier=d.at;
    B.follow(B.units.get('Y62-18'),'read');
    const later=D.today().at;
    return [old.id,day.grammar[0].id,before,done,later>earlier,D.progress(day).grammar];
  });
  assert.deepEqual(result,['g49','g49',[['K4B-09g0',true],['K4B-09g1',false]],2,true,1]);
  await nav(p,'grammar');
  assert.match(await p.innerText('#today-grammar .pl-subject'),/新延世/);
  await tap(p,'#today-grammar [data-lesson="0"]');
  assert.match(await p.innerText('#today-grammar .pl-subject'),/换课前已答/);
});


test('a first pass through every lesson can cover all new words at 10 per day without repeating the default 2 + 1 exercises',async t=>{
  const p=await setup(t);
  const summary=await p.evaluate(()=>{
    const B=Books,D=Daily,P=StudyPlan,clock=todayStr,start=todayStr();
    let lessons=0,words=0,days=0,longest=0;
    Object.assign(state.settings,{dailyNew:10,dailyGrammar:2,dailyReading:1,path:6});
    try{
      for(const u of B.units.values()){
        const role=B.roleOf(u),all=new Set(),questions=new Set();
        state.progress={};state.daily={};state.grammarDone={};state.readingDone={};
        state.bookStudy={...B.empty(),follow:{id:u.id,role,at:Date.now()}};
        const steps=Math.ceil(B.deck(u).length/10);
        longest=Math.max(longest,steps);
        for(let i=0;i<steps;i++){
          todayStr=()=>D.previous(start,-i);
          state.stats.lastDate='';
          const d=D.today();
          if(d.book!==u.id||d.grammar.length!==2||d.reading.length!==1)throw Error(u.id+' day '+i);
          const batch=P.fresh(d);
          if(batch.length!==Math.min(10,u.words.length-all.size))throw Error(u.id+' vocabulary');
          for(const w of batch){
            state.progress[w.id]={status:'known',nextReview:Date.now()+10000};
            all.add(w.id);
          }
          for(const s of ['grammar','reading'])for(const item of d[s]){
            if(questions.has(item.id))throw Error(item.id+' repeated in '+u.id+' on day '+(i+1));
            questions.add(item.id);
            item.answers=D.questions(s,item).map(q=>q.answer);
            item.graded=item.at=Date.now();
          }
          days++;
        }
        if(all.size!==u.words.length||!P.status(D.today()).ready)throw Error(u.id+' graduation');
        words+=all.size;lessons++;
      }
      return {lessons,words,days,longest};
    }finally{todayStr=clock}
  });
  assert.deepEqual(summary,{lessons:517,words:6962,days:889,longest:7});
});
