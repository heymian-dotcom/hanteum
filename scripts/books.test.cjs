// node --test scripts/books.test.cjs. Set HANTEUM_WEBKIT=1 for both engines.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setup,chromium,webkit}=require('./study-context.cjs');
const engines=[chromium,...(process.env.HANTEUM_WEBKIT?[webkit]:[])];
const chapter=(p,id,role,part)=>p.evaluate(([id,role,part])=>switchTab('books',{id,role,part}),[id,role,part]);
const tap=(p,q)=>p.locator('#panel-books '+q).first().tap();
const nextDay=async(p,day)=>{
  await p.clock.setFixedTime(new Date(day+'T08:00:00+08:00'));
  await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
};

for(const engine of engines)test(engine.name()+' shelf, per-volume marks, SRS, speaking, written work and deep links',async t=>{
  const p=await setup(t,engine,360);
  await p.evaluate(()=>switchTab('books'));
  assert.equal(await p.locator('.bk-series').count(),5);
  assert.equal(await p.locator('.bk-choose').count(),46);
  const query=p.locator('#bk-query');
  await query.fill('9788997134298');
  await tap(p,'#bk-results [data-bk-open=K4B]');
  assert.match(p.url(),/#books\/K4B\/main$/);
  await tap(p,'[data-bk-open="shelf"]');
  await query.fill('代際比較');
  await tap(p,'#bk-results [data-bk-open="K4B-05"]');
  assert.match(await p.innerText('.bk-intro h2'),/代际比较/);
  await tap(p,'[data-bk-mark]');
  await tap(p,'.bk-role[data-bk-role=work]');
  assert.equal(await p.getAttribute('#panel-books [data-bk-mark]','aria-pressed'),'false');
  assert.equal(await p.getAttribute('.bk-part[aria-pressed=true]','data-bk-part'),'build');
  const len=await p.locator('[data-bk-add]').count();
  for(let n=0;n<len;n++)await tap(p,'[data-bk-add="'+n+'"]');
  await tap(p,'[data-bk-check]');
  assert.ok(await p.locator('#bk-practice .dy-feedback').isVisible());
  await tap(p,'[data-bk-mode]');
  await p.fill('#bk-dictate','응답자 중 청년층은 중장년층에 비해서 문자 상담을 더 선호했다');
  await tap(p,'[data-bk-check]');
  assert.match(await p.innerText('#bk-practice .dy-feedback'),/一致/);
  await tap(p,'.bk-part[data-bk-part=write]');
  const text='응답률을 비교했다. <b>답안</b>';
  await p.fill('#bk-draft',text);
  await p.reload();
  await p.waitForSelector('#bk-draft');
  assert.equal(await p.inputValue('#bk-draft'),text);
  await tap(p,'.bk-role[data-bk-role=main]');
  assert.equal(await p.getAttribute('#panel-books [data-bk-mark]','aria-pressed'),'true');
  await tap(p,'[data-bk-study]');
  const id=await p.evaluate(()=>studyQueue[0].id);
  assert.equal(id,await p.evaluate(()=>Books.deck(Books.units.get('K4B-05'))[0].id));
  await p.tap('#flashcard-stage [data-rate="3"]');
  assert.equal(await p.evaluate(id=>getProg(id).status,id),'known');
  await p.tap('#btn-undo-rating');
  assert.equal(await p.evaluate(id=>getProg(id).status,id),'new');
  await p.tap('#book-deck-back button');
  await tap(p,'.bk-word .sp-link');
  await p.tap('[data-sp=back]');
  assert.match(p.url(),/#books\/K4B-05\/main\/words$/);
  const check=await p.evaluate(()=>{
    const st={...defaultState(),...JSON.parse(Sync.text()).state};
    const merged=mergeStates(defaultState(),st);
    return [merged.bookStudy.marks['K4B-05/main']>0,merged.bookStudy.drafts['K4B-05'].text,
      document.documentElement.scrollWidth<=innerWidth];
  });
  assert.deepEqual(check,[true,text,true]);
});

for(const engine of engines)test(engine.name()+' one calendar plan, two entry points, first score and mistake retry',async t=>{
  const p=await setup(t,engine);
  await chapter(p,'K4B-09');
  await tap(p,'[data-bk-follow]');
  assert.equal(await p.evaluate(()=>Books.pace()),'full');
  await tap(p,'#bk-pace summary');
  await p.selectOption('#bk-pace-mode','quick');
  const plan=await p.evaluate(()=>{
    const d=Daily.today(), u=Books.units.get(d.book);
    return [d.grammar.map(q=>q.id),d.reading.map(q=>q.id), studyQueue.every((w,i)=>w.id===Books.deck(u)[i].id)];
  });
  assert.deepEqual(plan,[['K4B-09g0','K4B-09g1'],['K4B-09r'],true]);
  await tap(p,'.bk-part[data-bk-part=grammar]');
  await tap(p,'[data-bk-answer="K4B-09g0"][data-pick="1"]');
  await tap(p,'[data-bk-goto]');
  await tap(p,'[data-bk-answer="K4B-09g1"][data-pick="0"]');
  await p.evaluate(()=>switchTab('reading'));
  assert.ok(await p.locator('#today-reading .bk-dy').isVisible());
  const a=await p.evaluate(()=>Books.reading.get('K4B-09r').questions[0].answer);
  await p.locator('#today-reading .ex-options button').nth(a).tap();
  await p.reload();
  await p.evaluate(()=>switchTab('reading'));
  await p.waitForSelector('#today-reading [data-submit]');
  await p.tap('#today-reading [data-submit]');
  assert.equal(await p.evaluate(()=>Books.answered('K4B-09r').pick),0);
  await chapter(p,'errors');
  await tap(p,'[data-bk-miss]');
  await tap(p,'[data-bk-answer="K4B-09g0"][data-pick="0"]');
  const first=await p.evaluate(()=>{
    const d=Daily.today();
    return [Daily.progress(d),Books.wrong(),Daily.passed('grammar',d.grammar[0]),Books.answered('K4B-09g0').pick];
  });
  assert.deepEqual(first,[{study:0,grammar:2,reading:1,complete:2,active:true},[],false,0]);
  await nextDay(p,'2026-12-24');
  assert.equal(await p.evaluate(()=>Daily.today().book),'K4B-10');
  await nextDay(p,'2026-12-25');
  assert.equal(await p.evaluate(()=>Daily.today().book),'K4B-10');
  const archived=await p.evaluate(()=>{
    const d=Daily.merge(state.daily)['2026-12-21'];
    return [d.bookRole,d.grammar.map(q=>Daily.passed('grammar',q)),Daily.passed('reading',d.reading[0])];
  });
  assert.deepEqual(archived,['main',[false,true],true]);
});

test('Switching books preserves an unfinished passage and answered questions, unsetting has a tombstone',async t=>{
  const p=await setup(t);
  const data=await p.evaluate(()=>{
    state.settings.dailyGrammar=1;
    const u=Books.units.get('K2A-06'),day=Books.follow(u,'work');
    const review=day.extra.grammar.map(q=>q.id);
    Books.submit('K2A-06g0',0);
    Daily.answer('reading',day.reading[0],0,1);
    const d2=Books.follow(Books.units.get('Y21-03'),'grammar');
    const first=[d2.grammar[0].id,d2.reading[0].id,d2.reading[0].answers[0],d2.extra.reading[0].id];
    const old=structuredClone(state.bookStudy);
    Books.toggle(u,'work');Books.toggle(u,'work');
    Books.draft(u,'previous');Books.draft(u,'');
    const d3=Books.follow(null);
    const merged=Books.merge(state.bookStudy,old);
    const bad=Books.merge({last:{id:'fake',at:99},marks:{'K2A-06/fake':9},answers:{'X':{pick:0,at:3}},drafts:{'K2A-06':{at:-5,text:'oops'}}});
    return [review,first,d3.book||'',d3.reading[0].answers[0],merged.follow.id,merged.marks['K2A-06/work']<0,merged.drafts[u.id].text,bad];
  });
  assert.deepEqual(data,[['K2A-06g1'],['K2A-06g0','K2A-06r',1,'Y21-03r'],'',1,'',true,'',{marks:{},answers:{},drafts:{}}]);
});

test('all published volumes resolve to real decks, questions, activities, exam groups and valid self-checks',async t=>{
  const p=await setup(t);
  const data=await p.evaluate(()=>{
    const B=Books,tracks=[...B.tracks.values()],units=[...B.units.values()];
    const books=tracks.flatMap(t=>t.books),words=units.flatMap(B.deck),press=[...B.press.values()];
    const topics=press.flatMap(p=>p.study||[]);
    const unique=xs=>new Set(xs).size;
    function check(ok,key){if(!ok)throw Error(String(key))}
    for(const t of tracks)for(const b of t.books){
      for(const [text,id,part] of t.goals){
        const u=B.units.get(id);
        check(text&&u?.t.stage===t.stage&&(part!=='guide'||u.guides)&&(part!=='sound'||u.soundSample),id);
      }
      if(t.s==='G')for(const summer of [true,false]){
        const rows=B.weeks(t,summer);
        check(rows.flat().every((u,i)=>u.no===i+1)&&rows.flat().length===15&&rows.length===(summer?5:3),t.id);
      }
      check(/^\d{13}$/.test(b.isbn)&&[...b.isbn].reduce((v,n,i)=>v+n*(i%2?3:1),0)%10===0,b.title);
      const test=BookReview.make(t,b.role);
      check(test.items.length===10&&BookReview.validate(t.id+'/'+b.role,{...test,at:1}),b.title);
      for(const q of test.items){
        const {u,choices,text}=BookReview.question(q);
        check(text&&u.t===t&&B.included(u,b.role)&&unique(choices)===choices.length&&choices.every(Boolean),b.title+' / '+u.id);
      }
      test.items[0].order[0]=test.items[0].order[1];
      check(!BookReview.validate(t.id+'/'+b.role,{...test,at:1}),'bad order');
    }
    for(const u of units){
      check(u.task.w&&u.task.r.every(Boolean)&&B.deck(u).every(w=>w?.ko&&w.zh),u.id);
      for(const id of B.allIds(u))check(unique(B.ourQuestion(id).choices)===3,id);
      if(u.s==='K'){
        check(u.models.length===5&&u.activities.length===5&&u.pages.length===4,u.id);
        if(u.no){
          const prior=u.t.units.find(v=>v.no===u.no-1);
          const [v,g]=u.pages[1];
          check(u.no===1?v===6&&g>=20:v>prior.pages[1][0]&&g===prior.pages[1][1]+2,u.id);
        }
      }
      if(u.s==='Y')check(u.response.every(Boolean),u.id);
    }
    for(const [key,[low,high]] of Object.entries(BOOK_LENGTHS)){
      const n=[...(B.units.get(key).response[0]+BOOK_EXTENDED[key][0])].length;
      check(n>=low&&n<=high,key+' '+n);
    }
    for(const p of press){
      check(p.match.length>0!==!!p.guides,p.idx);
      for(const m of p.match){
        const [id,role]=m.split('/');
        check(B.tracks.get(id)?.books.some(b=>b.role===role),p.idx);
      }
      if(p.exam){
        const seen=p.exam.blocks.flatMap(([a,b])=>Exam.paper(p.exam.kind)
          .filter(g=>g.questions[0].num>=a&&g.questions[0].num<=b)
          .flatMap(g=>g.questions.map(q=>Number(q.num))));
        check(seen.length===50&&seen.every((n,i)=>n===i+1),p.idx);
      }
      for(const [name,id,prompt] of p.study||[])check(name&&B.units.has(id)&&prompt&&(p.part!=='sound'||B.units.get(id).soundSample),p.idx+' / '+id);
    }
    return [tracks.length,books.length,unique(books.map(x=>x.isbn)),unique(books.map(x=>x.url)),
      Object.values(B.series).map(s=>s.order.length),units.length,units.filter(u=>u.no).length,
      B.grammar.size,B.reading.size,words.length,unique(words.map(w=>w.id)),Object.values(BOOK_GOALS).flat().length,
      units.filter(u=>u.soundSample).length,units.flatMap(u=>u.guides||[]).length,
      press.length,unique(press.flatMap(p=>p.match)),topics.length,unique(topics.map(row=>row[2])),press.flatMap(p=>p.exam?.blocks||[]).length];
  });
  assert.deepEqual(data,[46,114,114,108,[95,121,61,120,120],517,514,673,517,6962,2805,108,48,60,181,82,1074,773,32]);
});

for(const engine of engines)test(engine.name()+' saved checkpoint, retry and new draw leave flashcards and daily plan untouched',async t=>{
  const p=await setup(t,engine,320);
  const before=await p.evaluate(()=>[state.progress,Daily.today()]);
  await chapter(p,'K4B','main');
  await tap(p,'.bk-goals summary');
  await tap(p,'[data-bk-goal]');
  assert.equal(await p.innerText('#bk-goal-count'),'1 / 3');
  await tap(p,'.bk-checkpoint button');
  assert.match(p.url(),/#books\/testK4B\/main/);
  for(let i=0;i<10;i++){
    await tap(p,'[data-bv=pick][data-value="'+Number(i%4===0)+'"]');
    if(i===2){
      await p.reload();
      await p.waitForSelector('[data-bv=next]');
      assert.equal(await p.locator('.bv-main progress').getAttribute('value'),'3');
    }
    await tap(p,'[data-bv=next]');
  }
  assert.match(await p.innerText('.bv-main h2'),/7 \/ 10/);
  await tap(p,'[data-bv=retry]');
  for(let i=0;i<3;i++){
    await tap(p,'[data-bv=pick][data-value="0"]');
    await tap(p,'[data-bv=next]');
  }
  const result=await p.evaluate(()=>{
    const data=mergeStates(defaultState(),{...defaultState(),...JSON.parse(Sync.text()).state}).bookStudy;
    const test=data.checks['K4B/main'];
    return [test.previous,test.index,test.items.every(x=>!x.pick),data.marks['goals/K4B/0']>0,
      Object.keys(data.answers),document.documentElement.scrollWidth<=innerWidth];
  });
  assert.deepEqual(result,[7,3,true,true,[],true]);
  assert.deepEqual(await p.evaluate(()=>[state.progress,Daily.today()]),before);
  await tap(p,'[data-bv=new]');
  assert.equal(await p.locator('.bv-main progress').getAttribute('max'),'10');
});

for(const engine of engines)test(engine.name()+' publisher ISBN and topic search, daily follow and the TOPIK links',async t=>{
  const p=await setup(t,engine,375);
  await chapter(p,'press');
  await p.fill('#bp-query','一百小時韓國語 2');
  await tap(p,'#bp-result [data-bk-open=pub1366]');
  await tap(p,'[data-bp-follow]');
  await tap(p,'#bp-topic details:has(#bp-draft) summary');
  await p.fill('#bp-draft','연습 <끝>');
  await tap(p,'[data-bp-mark]');
  await tap(p,'[data-bp-today]');
  await p.evaluate(()=>switchTab('library'));assert.match(await p.innerText('.bk-home'),/遇到困难/);
  await nextDay(p,'2026-12-24');
  const topic=await p.evaluate(()=>{
    const d=Daily.today(),b=Books.merge({...defaultState(),...JSON.parse(Sync.text()).state}.bookStudy);
    const key='pub1366/reader/0';
    return [d.book,d.bookRef,d.bookStep,b.marks[key]>0,b.drafts[key].text];
  });
  assert.deepEqual(topic,['Y21-02','pub1366',1,true,'연습 <끝>']);
  await p.evaluate(()=>switchTab('library'));await p.tap('.bk-home');
  assert.match(p.url(),/#books\/pub1366\/2/);
  await tap(p,'.bp-match .solid');
  await tap(p,'.bp-back');
  assert.match(p.url(),/#books\/pub1366\/2/);
  await chapter(p,'press');
  await p.fill('#bp-query','978-8968500318');
  await tap(p,'#bp-result [data-bk-open=pub1832]');
  await tap(p,'[data-bk-role=short3]');
  assert.match(p.url(),/#books\/G2\/short3/);
  for(const [id,tab] of [['pub1794','reading'],['pub1793','listening']]){
    await chapter(p,id,'1');
    await tap(p,'[data-bp-ex]');
    assert.equal(await p.evaluate(()=>activeTab),tab);
  }
});

for(const engine of engines)test(engine.name()+' class notes, article guides, extended essays and passage audio controls survive offline',async t=>{
  const p=await setup(t,engine,360);
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await chapter(p,'K4B-09','act');
  assert.match(p.url(),/#books\/K4B-09\/act\/class/);
  await tap(p,'.bk-answers summary');
  assert.equal(await p.locator('.bk-answers [data-speak]').count(),1);
  await p.fill('[data-bk-note="0"]','반대 의견도 들어야 한다.');
  await tap(p,'[data-bk-activity="0"]');
  assert.match(await p.innerText('#bk-activities'),/1 \/ 2/);
  await chapter(p,'R4-10','reader','guide');
  assert.equal(await p.locator('.bk-guide').count(),3);
  await p.fill('[data-bk-note="2"]','주제');
  await tap(p,'[data-bk-section="2"]');
  await chapter(p,'Y62-20','write','write');
  await tap(p,'.bk-response summary');
  assert.ok(await p.locator('.bk-response [data-speak]').isVisible());
  await p.fill('#bk-draft','한'.repeat(600));
  assert.match(await p.innerText('#bk-count'),/篇幅合适/);
  p.blockOrigin();
  if(engine===chromium)await p.context().setOffline(true);
  await p.reload();
  await p.waitForSelector('#bk-draft');
  assert.equal((await p.inputValue('#bk-draft')).length,600);
  await chapter(p,'R4-10','reader','guide');
  assert.equal(await p.inputValue('[data-bk-note="2"]'),'주제');
  assert.match(await p.innerText('#bk-sections'),/1 \/ 3/);
  await chapter(p,'K4B-09','act');
  assert.equal(await p.inputValue('[data-bk-note="0"]'),'반대 의견도 들어야 한다.');
  assert.ok(await p.isChecked('[data-bk-activity="0"]'));
});


for(const engine of engines)test(engine.name()+' default paced study completes one chapter across days without recycling yesterday’s assignments',async t=>{
  const p=await setup(t,engine,320);
  await p.evaluate(()=>state.settings.dailyGrammar=1);
  await chapter(p,'K4B-09','guide');
  assert.match(await p.innerText('.bk-intro'),/词汇 p\.14 · 语法 p\.36–37/);
  await tap(p,'[data-bk-follow]');
  await tap(p,'#bk-pace summary');
  assert.equal(await p.inputValue('#bk-pace-mode'),'full');
  await p.selectOption('#bk-pace-mode','mark');
  await p.selectOption('#bk-pace-mode','full');
  assert.match(await p.innerText('#bk-pace [role=status]'),/13 张新词、3 道/);
  await p.evaluate(()=>{
    Books.submit('K4B-09g0',0);Books.submit('K4B-09r',0);
  });
  await nextDay(p,'2026-12-22');
  const next=await p.evaluate(()=>{
    const d=Daily.today();
    return [d.book,d.grammar[0].id,d.reading[0].id!=='K4B-09r',Books.pace()];
  });
  assert.deepEqual(next,['K4B-09','K4B-09g1',true,'full']);
  await p.evaluate(()=>Books.submit('K4B-09g1',0));
  await nextDay(p,'2026-12-24');
  const later=await p.evaluate(()=>{
    const d=Daily.today(),u=Books.units.get(d.book);
    const stats=Books.remaining(u,Books.covered(null,d));
    const timer=Books.merge({...defaultState(),...JSON.parse(Sync.text()).state}.bookStudy).pace;
    for(const w of Books.deck(u))state.progress[w.id]={status:'known',nextReview:Date.now()+999999};
    saveState();
    return [d.book,stats,timer.mode,d.grammar.some(q=>Books.grammar.has(q.id))];
  });
  assert.deepEqual(later,['K4B-09',{terms:13,questions:0},'full',false]);
  await nextDay(p,'2026-12-25');
  assert.equal(await p.evaluate(()=>Daily.today().book),'K4B-10');
  await p.evaluate(()=>{Books.setPace('mark');Books.submit('K4B-10g0',0)});
  await nextDay(p,'2026-12-29');
  assert.equal(await p.evaluate(()=>Daily.today().book),'K4B-10');
  await p.evaluate(()=>Books.toggle(Books.units.get('K4B-10'),'guide'));
  await nextDay(p,'2026-12-30');
  assert.equal(await p.evaluate(()=>Daily.today().book),'K4B-11');
  await p.evaluate(()=>{const u=Books.units.get('K4B-12');Books.follow(u,'guide');Books.toggle(u,'guide')});
  await nextDay(p,'2026-12-31');
  assert.equal(await p.evaluate(()=>Daily.today().book),undefined);
  await nextDay(p,'2027-01-01');
  assert.equal(await p.evaluate(()=>Daily.today().book),undefined);
});

test('course-specific word meanings and paired examples are used for cards and checkpoint feedback',async t=>{
  const p=await setup(t);
  await chapter(p,'K3B-05','main');
  await tap(p,'[data-bk-study]');
  const quiz=await p.evaluate(()=>{
    studyIndex=studyQueue.findIndex(w=>w.ko==='상하다');
    renderFlashcard();
    const ids=[studyQueue[studyIndex].id,...studyQueue.slice(0,3).map(w=>w.id)];
    const q=BookReview.question({lesson:'K3B-05',words:ids});
    return [q.choices[0],q.why];
  });
  assert.equal(quiz[0],'变质');
  assert.match(quiz[1],/우유가 상한/);
  assert.equal(await p.locator('.bk-sense').count(),0);
  await p.tap('#btn-reveal-card');
  assert.match(await p.innerText('#flashcard-stage .bk-sense'),/本课词义\s*变质/);
  const text=await p.getAttribute('#flashcard-stage .bk-sense [data-speak]','data-speak');
  assert.ok(await p.evaluate(text=>KoreanAudio.url(text),text));
});


for(const engine of engines)test(engine.name()+' book search handles printed pages, numbered units, scripts and series names',async t=>{
  const p=await setup(t,engine,360);
  await p.evaluate(()=>switchTab('books'));
  for(const [q,id,role,count] of [
    ['K C C 四級班','K4A','main',8],['世宗 4B','K4B','main',4],
    ['KCC ４Ｂ 第九課','K4B-09','main',1],['4B 9','K4B-09','main',1],
    ['세종한국어4B 제9과','K4B-09','main',1],['9788997134298 p. 36','K4B-04','main',1],
    ['KCC 4B 第36頁','K4B-04','main',4],['世宗4B 詞彙 第36頁','K4B-09','guide',1],
    ['芫荽六級','Y61','grammar'],['新延世韓國語 6 級下冊 19課','Y62-19','grammar',1],
    ['Yonsei Korean 6-2','Y62','grammar'],['延世 6-2 寫作','Y62','write'],
    ['TOPIC 6','pub1794','',2],['3週完成第八冊','G8','short3',1]
  ]){
    await p.fill('#bk-query',q);
    const a=p.locator('#bk-results .bk-hit');
    if(count)assert.equal(await a.count(),count,q);
    assert.equal(await a.first().getAttribute('data-bk-open'),id,q);
    assert.equal(await a.first().getAttribute('data-bk-role'),role,q);
  }
  const issues=await p.evaluate(()=>{
    const bad=[];
    for(const t of Books.series.K.tracks)for(const [i,b] of t.books.entries()) {
      for(const u of Books.bookUnits(t,b.role)){
        const first=u.pages[i];
        for(const n of Array.isArray(first)?[...first,first[1]+1]:[first]){
          const r=Books.atPage(t,b,n);
          if(r?.u!==u||Array.isArray(first)&&r?.part!==(n===first[0]?'words':'grammar'))bad.push([u.id,b.role,n]);
        }
      }
      if([0,-1,1,2,500].some(page=>Books.atPage(t,b,page)))bad.push(b.title);
    }
    return bad;
  });
  assert.deepEqual(issues,[]);
  await p.fill('#bk-query','世宗4B 詞彙 第36頁');
  await tap(p,'#bk-results .bk-hit');
  assert.match(p.url(),/#books\/K4B-09\/guide\/grammar$/);
});


for(const engine of engines)test(engine.name()+' filtered clozes, exact question links and two-way grammar references',async t=>{
  const p=await setup(t,engine,320);
  await chapter(p,'forms');
  const results=p.locator('#bf-result');
  assert.match(await results.innerText(),/^673 题/);
  const links=await p.evaluate(()=>{
    const keys=Object.keys(BOOK_REFERENCES);
    const mapped=keys.map(key=>BookGrammar.handbook(key));
    return [keys.length,new Set(mapped.map(g=>g.id)).size,
      keys.every(k=>Books.grammar.has(k)),mapped.every(g=>g.pattern&&g.attach),
      mapped.every(g=>!g.grade||Daily.variants(g.id).length===2),
      Object.keys(BOOK_COMPARISONS).filter(k=>keys.includes(k)).length];
  });
  assert.deepEqual(links,[630,214,true,true,true,138]);
  await p.selectOption('#bf-series','K');
  await p.selectOption('#bf-volume','K4B');
  await p.fill('#bf-search','#186');
  assert.equal(await results.locator('.bk-hit').count(),1);
  await tap(p,'[data-bf-key="K4B-09g0"]');
  assert.match(p.url(),/#books\/K4B-09\/main\/grammar\/K4B-09g0$/);
  await tap(p,'[data-bk-answer="K4B-09g0"][data-pick="0"]');
  await tap(p,'#bk-K4B-09g0 .bf-bridge summary');
  await tap(p,'#bk-K4B-09g0 [data-cr-practice]');
  assert.match(await p.innerText('dialog.cr-quiz'),/1 \/ 2/);
  await p.tap('dialog.cr-quiz [data-stop]');
  await tap(p,'#bk-K4B-09g0 [data-cr-unit]');
  assert.equal(await p.inputValue('#grammar-search'),'#186');
  await p.tap('#panel-grammar .bf-reverse summary');
  await p.tap('#panel-grammar [data-bf-key="C52-08g1"]');
  assert.match(p.url(),/#books\/C52-08\/drill\/grammar\/C52-08g1$/);
  await p.reload();
  await p.waitForFunction(()=>window.scrollY>100);
  assert.ok(await p.evaluate(()=>{
    const r=document.querySelector('#bk-C52-08g1 .bk-prompt').getBoundingClientRect();
    return r.top>50&&r.bottom<innerHeight&&document.documentElement.scrollWidth<=innerWidth;
  }));
  await tap(p,'[data-bk-answer="C52-08g1"][data-pick="1"]');
  await tap(p,'[data-bk-open=forms]');
  await p.fill('#bf-search','延世');
  await p.selectOption('#bf-status','wrong');
  assert.match(await results.innerText(),/^1 题/);
  await tap(p,'[data-bf-reset]');
  await p.fill('#bf-search','K C C 4B 第九課');
  assert.match(await results.innerText(),/^2 题/);
  await tap(p,'[data-bf-key="K4B-09g1"]');
  assert.ok(await p.evaluate(()=>!state.grammarDone.ng186&&Books.wrong().includes('C52-08g1')));
});


test('a repeat visit to a course permits a new daily answer without revealing the old key',async t=>{
  const p=await setup(t);
  await chapter(p,'K4A-01','guide');
  await tap(p,'[data-bk-answer="K4A-01g0"][data-pick="2"]');
  await tap(p,'[data-bk-follow]');
  assert.equal(await p.locator('#bk-K4A-01g0 .dy-feedback').count(),0);
  assert.equal(await p.evaluate(()=>Books.answered('K4A-01g0').pick),2);
  await tap(p,'[data-bk-answer="K4A-01g0"][data-pick="0"]');
  assert.ok(await p.evaluate(()=>Daily.passed('grammar',Daily.today().grammar[0])&&!Books.wrong().length));
});

for(const engine of engines)test(engine.name()+' university routes, chapter-specific articulation and teacher editions',async t=>{
  const p=await setup(t,engine,329);
  await chapter(p,'Y61','grammar');
  await tap(p,'.bk-goals summary');
  await tap(p,'[data-bk-open=academic]');
  assert.match(p.url(),/#books\/academic$/);
  const courses=await p.evaluate(()=>[...document.querySelectorAll('.bk-list [data-bk-open^=pub]')].map(x=>x.dataset.bkOpen));
  assert.deepEqual(courses.sort(),await p.evaluate(()=>[...Books.press.values()].filter(x=>x.cat==='uni').map(x=>x.id).sort()));
  assert.equal(courses.length,35);
  await tap(p,'[data-bp-group="4"]');
  await tap(p,'[data-bk-open=pub1876]');
  assert.match(await p.innerText('#bp-topic'),/历史/);
  assert.equal(await p.locator('#bp-toc+.bk-list .bk-hit').count(),10);
  await chapter(p,'pub1532','3');
  assert.match(await p.innerText('#bp-topic'),/第 15 章/);
  assert.match(await p.innerText('.bp-title'),/수신/);
  await chapter(p,'pub923','25');
  assert.match(await p.innerText('.bp-title'),/同名新版/);
  await chapter(p,'pub1559','14');
  assert.equal(await p.locator('.bp-sections .bk-hit').count(),5);
  assert.equal(await p.getAttribute('#bp-topic [data-speak]','data-speak'),'빨랫감');
  assert.match(await p.innerText('.bk-sound'),/빨래깜/);
  await tap(p,'.bp-sections summary');
  await tap(p,'.bp-sections [data-bk-role="6"]');
  assert.match(p.url(),/#books\/pub1559\/6$/);
  assert.match(await p.innerText('.bp-sections summary'),/第 3 章/);
  await chapter(p,'pub1533','10');
  assert.match(await p.innerText('#bp-topic'),/第 10 章/);
  await chapter(p,'pub1855','8');
  assert.match(await p.innerText('#bp-topic'),/9788968500916/);
  await tap(p,'#bp-topic [data-bk-role=short3]');
  assert.match(p.url(),/#books\/G8\/short3$/);
  assert.equal(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
});

for(const engine of engines)test(engine.name()+' 309 Yonsei sentence drills, edition sharing, self-correction and recorded prompts',async t=>{
  const p=await setup(t,engine,320);
  await chapter(p,'patterns');
  const data=await p.evaluate(()=>{
    const items=Object.values(BOOK_PATTERNS).flat();
    const pack=new Set(AudioPacks.files('patterns'));
    const pairs=[...Books.press.values()].filter(p=>p.pattern);
    for(const p of pairs){
      const initials=[...new Set(BOOK_PATTERNS[p.pattern].map(r=>r[0]))];
      if(!initials.every((letter,i)=>p.study[i][0].startsWith(letter)))throw Error(p.title);
    }
    for(const [,form,tip,sentence,zh] of items){
      if(!form||!tip||!zh||!/^([^\[\]]*)\[[가-힣 ]+\][^\[\]]*$/.test(sentence))throw Error(sentence);
      if(!pack.has(KoreanAudio.url(sentence.replace(/[\[\]]/g,''))))throw Error(sentence);
    }
    return [Object.values(BOOK_PATTERNS).map(x=>x.length),pairs.length,items.length,pack.size];
  });
  assert.deepEqual(data,[[137,72,100],6,309,309]);
  for(const search of ['을망정','-ㄹ망정','B016','逐渐向前']){
    await p.fill('#bq-search',search);
    assert.equal(await p.locator('#bq-results .bk-hit').count(),1,search);
  }
  await p.fill('#bq-search','');
  await tap(p,'.bq-cats [data-bk-role=A]');
  await p.fill('#bq-search','091');
  await tap(p,'#bq-results .bk-hit');
  assert.match(p.url(),/#books\/patterns\/A\/91$/);
  assert.equal(await p.locator('.bq-line mark').innerText().then(v=>v.trim()),'');
  const entry=p.locator('#bq-entry');
  assert.ok((await entry.boundingBox()).height>=44);
  await tap(p,'[data-bq=check]');
  assert.match(await p.innerText('#bq-tip'),/输入韩文/);
  await entry.fill('간단할 뿐더러');
  await entry.press('Enter');
  assert.match(await p.innerText('.bq-out'),/一致/);
  assert.equal(await p.getAttribute('.bq-out [data-speak]','data-speak'),'새 절차는 간단할뿐더러 오류도 적다.');
  await tap(p,'[data-bq=retry]');
  await entry.fill('간단한데');
  await tap(p,'[data-bq=check]');
  assert.match(await p.innerText('.bq-out'),/参考写法不同/);
  const history=await p.evaluate(()=>{
    const b=Books.merge({...defaultState(),...JSON.parse(Sync.text()).state}.bookStudy,{marks:{'patterns/A/91':1,'patterns/A/101':1}});
    return [b.marks['patterns/A/91']<0,Object.keys(b.marks).length,Object.keys(b.answers).length,Books.wrong().length];
  });
  assert.deepEqual(history,[true,1,0,0]);
  await p.reload();
  await tap(p,'#bq-card [data-bk-open=patterns][data-bk-role=A][data-bk-part=""]');
  await p.selectOption('#bq-status','-1');
  assert.equal(await p.locator('#bq-results .bk-hit').count(),1);
  await tap(p,'#bq-results .bk-hit');
  await tap(p,'[data-bq=show]');
  await tap(p,'[data-bq=ok]');
  assert.ok(await p.evaluate(()=>Books.current().marks['patterns/A/91']>0));
  await chapter(p,'pub1738','4');
  await tap(p,'#bp-topic [data-bk-open=patterns]');
  assert.match(p.url(),/#books\/patterns\/A\/52$/);
  await tap(p,'.bq-refs [data-bk-open=pub1686]');
  assert.match(p.url(),/#books\/pub1686\/4$/);
  await chapter(p,'pub1691','1');
  await tap(p,'#bp-topic [data-bk-open=patterns]');
  assert.match(await p.innerText('#bq-card'),/自编 M001/);
  assert.equal(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
});

for(const engine of engines)test(engine.name()+' every course unit belongs to one of 52 cross-book topics with a skill drill and saved answer',async t=>{
  const p=await setup(t,engine,320);
  await p.evaluate(()=>switchTab('books'));
  await tap(p,'.bp-links [data-bk-open=themes]');
  const indexed=await p.evaluate(()=>{
    const B=Books,pack=new Set(AudioPacks.files('situations'));
    const units=BOOK_TOPICS.flatMap(([,ids])=>ids);
    BOOK_TOPICS.forEach(([title,ids,skill,ko,zh,task,hint],i)=>{
      const paper=Exam.paper(skill.startsWith('r')?'reading':'listening');
      if(!title||!ko||!zh||!task||!hint||!pack.has(KoreanAudio.url(ko))||!paper.some(g=>Number(g.questions[0].num)===+skill.slice(1)))throw Error(title);
      if(new Set(ids.map(k=>k[0])).size<2||ids.some(k=>!B.units.has(k)||B.topicByLesson.get(k)!==i))throw Error(title);
    });
    return [BOOK_TOPICS.length,units.length,new Set(units).size,B.topicByLesson.size,pack.size,
      parseFloat(getComputedStyle(document.querySelector('#bt-query')).paddingLeft)];
  });
  assert.deepEqual(indexed,[52,517,517,517,52,46]);
  await p.fill('#bt-query','退換貨');
  assert.match(await p.innerText('#bt-results [role=status]'),/1 个话题.*7 课/);
  await tap(p,'#bt-results .bk-hit');
  assert.match(p.url(),/#books\/themes\/22$/);
  await tap(p,'#bt-done');
  await tap(p,'#bt-task .bk-mini summary');
  await p.fill('#bt-draft','고장 난 휴대전화를 교환하려고 합니다.');
  await tap(p,'[data-bt-lessons]');
  await tap(p,'#bt-lessons [data-bk-open=K3A-05]');
  assert.match(p.url(),/#books\/K3A-05\/main/);
  await tap(p,'.bt-short');
  assert.equal(await p.inputValue('#bt-draft'),'고장 난 휴대전화를 교환하려고 합니다.');
  assert.ok(await p.isChecked('#bt-done'));
  assert.deepEqual(await p.evaluate(()=>{
    const B=Books,b=B.merge({...defaultState(),...JSON.parse(Sync.text()).state}.bookStudy);
    const key=B.sectionKey(B.themes,21);
    return [b.marks[key]>0,b.drafts[key].text===document.querySelector('#bt-draft').value,B.sectionsDone(B.themes)];
  }),[true,true,1]);
  await tap(p,'[data-bt-ex]');
  assert.ok(await p.evaluate(()=>activeTab==='reading'));
  await chapter(p,'themes','03');
  await tap(p,'[data-bt-ex]');
  assert.ok(await p.evaluate(()=>activeTab==='listening'));
  await chapter(p,'themes');
  await tap(p,'#bt-only');
  assert.equal(await p.locator('#bt-results .bk-hit').count(),0);
  await tap(p,'[data-bt-reset]');
  assert.equal(await p.locator('#bt-results .bk-hit').count(),52);
  assert.equal(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
});
