// Chromium and optional WebKit. The server runs the real application with
// its service worker on a nested path, just as on GitHub Pages.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setup,chromium,webkit}=require('./study-context.cjs');
const touch=(p,sel)=>p.locator(sel).first().tap();
const tab=(p,id)=>touch(p,'[data-tab="'+id+'"]');
const cr=(p,sel)=>touch(p,'#panel-course '+sel);

test('graded reference totals, independent homonyms, links, coverage and audio',async t=>{
  const p=await setup(t);
  const answers=await p.evaluate(list=>{
    const pending=new Set(list);
    const C=Curriculum, n=C.decks.get('n');
    const failures=[];
    for(const [k,d] of C.decks)if(d.some(w=>!C.belongs(w,k)))failures.push(['membership',k]);
    for(const [key,words] of C.bySpell){
      if(words.length>1&&new Set(words.map(C.cue)).size!==words.length)failures.push(['hints',key]);
    }
    for(const r of NIKL_ROWS.concat(BOOK_WORDS)){
      const w=C.byCourse.get(r[0]);
      if(!w||C.byId.get(w.id)!==w||!r[7]||!r[13]||!/[가-힣]/.test(r[13])||!/[㐀-鿿]/.test(r[7]))failures.push(['required',r[0]]);
      if(!w.legacy&&['verb','adj'].includes(w.pos)&&!C.limited(w)&&(!C.canInflect(w)||!RULE_META[w.rule]))failures.push(['inflection',w.id]);
      if(!KoreanAudio.url(C.audio(w))||!(KoreanAudio.url(C.exAudio(r[13]))||pending.has(C.exAudio(r[13]))))failures.push(['audio',w.id]);
    }
    for(const [i,row] of NIKL_GRAMMAR.entries()){
      const unit=C.grammarById.get('ng'+String(i+1).padStart(3,'0'));
      if(unit?.source!==row||Daily.variants(unit.id).length!==2)failures.push(['grammar',i]);
      if(STAGE_ORDER.filter(step=>Academy.inStage(step,unit.id)).length!==1)failures.push(['stage',i]);
      for(const q of Daily.variants(unit.id)){
        const sentence=q.sentence.replace('___',q.answer);
        if(!unit.examples.some(e=>e.ko===sentence)||!KoreanAudio.url(sentence))failures.push(['sample',i]);
      }
    }
    const decks=[...C.decks].map(([k,v])=>[k,v.length]);
    const old=C.decks.get('legacy');
    return {
      fails:failures.slice(0,15),counts:[C.byCourse.size,C.byId.size,new Set(n.map(w=>w.ko)).size,new Set(BUILTIN_VOCAB.map(w=>w.ko)).size],
      decks:Object.fromEntries(decks),missing:[...C.rank.keys()].filter(k=>!C.bySpell.has(k)),
      overlap:old.filter(w=>w.entry).length,
      courses:[NIKL_RANKS.length,C.grammarById.size,GRAMMAR_BANK.length,GRAMMAR_PRACTICE.length,NIKL_FUNCTIONS.length,NIKL_SOUNDS.length,NIKL_SKILLS.length,NIKL_SKILLS.flatMap(r=>r[0]).length],
      allocation:new Set([...C.stageMap.values()].flat().concat(C.decks.get('extra')).map(w=>w.id)).size,
      loaded:!!window.NIKL_REF
    };
  },require('./unrecorded.json'));
  assert.deepEqual(answers.fails,[]);
  assert.deepEqual(answers.counts,[18072,18189,10074,17603]);
  assert.deepEqual(answers.decks,{n:10635,a:855,p:1120,i:2227,s:657,r:266,u:608,x:1120,b:584,extra:7437,legacy:1000,n1:735,n2:1100,n3:1655,n4:2200,n5:2365,n6:2580});
  assert.deepEqual(answers.missing,[]);
  assert.equal(answers.overlap,883);
  assert.deepEqual(answers.courses,[5965,336,434,871,52,41,24,120]);
  assert.equal(answers.allocation,18189);
  assert.equal(answers.loaded,false);
});

test('full study history, storage quota fallback, Gist truncation and recovery',async t=>{
  const p=await setup(t);
  const data=await p.evaluate(async()=>{
    const now=Date.now();
    for(const [i,w] of BUILTIN_VOCAB.entries()){
      state.progress[w.id]={status:'known',reps:4+i%3,interval:10,ease:2.6,nextReview:now+86400000,starred:i%11===0,updatedAt:now-i};
    }
    const first=BUILTIN_VOCAB[0].id;
    state.progress[first].legacyMarker='keep';
    state.courseChecks={l1_0:now,w6_4:-now,fn51:now,ph40:now};
    const p=JSON.stringify(state);
    const raw=JSON.stringify(restoreWordProgress(compactWordProgress(state.progress)));
    const restored=JSON.parse(raw);
    if(!restored[first].legacyMarker)throw new Error('Metadata dropped');
    const setter=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k===STORAGE_KEY&&v.length>1500000)throw new DOMException('full','QuotaExceededError');
      return setter.call(this,k,v);
    };
    saveState(true);
    const local=localStorage.getItem(STORAGE_KEY);
    Storage.prototype.setItem=setter;
    const original=window.fetch,called=[];
    try{
      window.fetch=async(url,opts)=>{
        if(url.startsWith('https://api.github.com/gists/'))return new Response(JSON.stringify({
          files:{'hanteum_sync.json':{content:p.slice(0,1400),truncated:true,raw_url:'https://gist.githubusercontent.com/test/abc123/raw/def/hanteum_sync.json'}}
        }));
        called.push([url,opts.credentials,!!opts.headers?.Authorization]);
        return new Response(p);
      };
      const rem=await pullRemoteState({provider:'gist',gistId:'abc123',gistToken:'fake-for-local-test'});
      const merged=mergeStates(state,rem);
      return [Object.keys(merged.progress).length,merged.courseChecks,now,called,JSON.parse(local).progressFormat,local.length,p.length,document.getElementById('cr-save-warning').hidden];
    }finally{window.fetch=original}
  });
  assert.equal(data[0],18189);
  assert.deepEqual(data[1],{l1_0:data[2],w6_4:-data[2],fn51:data[2],ph40:data[2]});
  assert.deepEqual(data[3],[['https://gist.githubusercontent.com/test/abc123/raw/def/hanteum_sync.json','omit',false]]);
  assert.equal(data[4],'tuples1');
  assert(data[5]<data[6]&&data[6]>1500000);
  assert(data[7]);
  await p.reload();
  await p.waitForSelector('.dy-tasks');
  const after=await p.evaluate(()=>[Object.keys(state.progress).length,state.progress[BUILTIN_VOCAB[0].id].legacyMarker,
    getProg(BUILTIN_VOCAB[11].id).starred,studyQueue.length,JSON.parse(JSON.stringify(state)).progressFormat||null]);
  assert.deepEqual(after,[18189,'keep',true,0,null]);
});


test('all study passages, word sense mappings, assignments and on-demand packs',async t=>{
  const p=await setup(t);
  const data=await p.evaluate(()=>{
    const fails=[],a=Contexts.lessons;
    const audio=new Set(AudioPacks.files('reading'));
    const all=READING_LIBRARY.flatMap(r=>r.vocab||[]);
    for(const r of READING_LIBRARY){
      const ko=KoreanAudio.passage(r,true);
      if(!ko||!audio.has(KoreanAudio.url(ko)))fails.push(['audio',r.id]);
      if(r.type){
        if(!r.kind||r.grade!==Curriculum.gradeOf(STAGE_ORDER[r.step-1]))fails.push(['topic',r.id]);
        const [q]=r.questions;
        if(!q.options[q.answer]||new Set(q.options).size!==4||!q.explain||!r.zh)fails.push(['answer',r.id]);
        if(!Academy.readingsFor(STAGE_ORDER[r.step-1]).includes(r))fails.push(['not scheduled',r.id]);
      }
      for(const v of r.vocab||[]){
        const w=Contexts.match(v);
        if(!w||Curriculum.spelling(w.ko)!==Curriculum.spelling(v.ko)||!Contexts.byWord.get(w.id)?.some(([s])=>r===s))fails.push(['link',r.id,v.ko]);
      }
    }
    const x=all.filter(v=>['동지','사내','굽다','단정하다','발효','인상','전형','사내','보도'].includes(v.ko));
    const r=Curriculum.decks.get('r');
    if(r.some(w=>!w.exZh||!Contexts.byWord.has(w.id)))fails.push(['extra']);
    const pack1=AudioPacks.files('n6',0),pack2=AudioPacks.files('n6',200),today=AudioPacks.files();
    return {errors:fails.slice(0,10),links:x.map(v=>[v.ko,Contexts.match(v).zh]),deck:[a.length,a.filter(x=>x.type==='t').length,a.filter(x=>x.type==='k').length,
      new Set(a.map(x=>x.passage)).size,new Set(READING_LIBRARY.map(x=>x.id)).size,READING_LIBRARY.flatMap(x=>x.questions).length,all.length],
      packs:[pack1.length,pack2.length,pack1[0]!==pack2[0],today.length],mins:Math.min(...STAGE_ORDER.map(n=>Academy.readingsFor(n).length))};
  });
  assert.deepEqual(data.errors,[]);
  assert.deepEqual(data.deck,[244,144,100,244,361,379,771]);
  const link=z=>data.links.find(v=>v[0]===z)[1];
  assert.equal(link('전형'),'招生选拔方式');
  assert.equal(link('동지'),'冬至');
  assert.equal(link('굽다'),'弯曲');
  assert.equal(link('보도'),'人行道');
  assert.match(link('인상'),/提高/);
  assert.equal(data.links.filter(x=>x[0]==='단정하다').length,2);
  assert.ok(data.mins>=30);
  assert.ok(data.packs[0]>300&&data.packs[1]>300&&data.packs[2]);
  assert.ok(data.packs[3]>20&&data.packs[3]<150);
});

const noOverflow=async p=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
for(const engine of [chromium,...(process.env.HANTEUM_WEBKIT?[webkit]:[])]) {
  test(engine.name()+' course goals, quick cards, assessment, reading, notes and dictionary senses offline',async t=>{
    const p=await setup(t,engine,engine===webkit?320:390);
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await tab(p,'course');
    await cr(p,'[data-cr-nav="sources"]');
    const totals=await p.locator('.cr-syllabus tbody tr').evaluateAll(rows=>rows.map(row=>
      [...row.cells].slice(-2).map(c=>Number(c.textContent.replaceAll(',','')))));
    assert.deepEqual(totals,[[735,45],[1835,90],[3490,157],[5690,224],[8055,280],[10635,336]]);
    const file=await p.locator('.cr-xlsx').evaluate(a=>a.href);
    assert.ok(file.endsWith('/hanteum/hanteum-syllabus.xlsx'));
    const workbook=await p.request.get(file);
    assert.equal(workbook.status(),200);
    assert.equal((await workbook.body()).subarray(0,4).toString('hex'),'504b0304');
    await noOverflow(p);
    await cr(p,'[data-cr-grade="6"]');
    await cr(p,'[data-cr-track="n6"]');
    await noOverflow(p);
    await cr(p,'[data-cr-skill="2"]');
    await cr(p,'[data-cr-check="r6_1"]');
    assert.ok(await p.evaluate(()=>state.courseChecks.r6_1>0));
    await cr(p,'[data-cr-quiz="n6"]');
    for(let i=0;i<12;i++){
      await touch(p,'dialog [data-opt="0"]');
      await touch(p,'dialog [data-next]');
    }
    assert.equal(await p.evaluate(()=>state.stats.todayCount),0);
    await noOverflow(p);
    await touch(p,'dialog [data-stop]');
    await cr(p,'[data-cr-study="daily_srs"]');
    assert.deepEqual(await p.evaluate(()=>[studyQueue.length,studyQueue.every(w=>w.grade===6)]),[10,true]);
    await touch(p,'.wd-front [data-rate="3"]');
    assert.equal(await p.evaluate(()=>state.stats.todayCount),1);
    await tab(p,'course');await cr(p,'[data-cr-grade="6"]');
    await cr(p,'.ctx-panel details:last-child summary');
    await cr(p,'[data-ctx-open="text_k070"]');
    assert.equal(await p.inputValue('#reading-level'),'n6');
    assert.equal(await p.evaluate(()=>activeReadingId),'text_k070');
    await touch(p,'[data-rq="0"]');
    await noOverflow(p);
    await touch(p,'#reading-active-stage [data-cr-meaning="招生选拔方式"]');
    assert.equal(await p.locator('#modal-detail').getAttribute('data-word'),'nikl_r157');
    await touch(p,'#detail-star-btn');
    assert.match(await p.innerText('#modal-detail-body'),/本文义/);
    await touch(p,'#detail-close-btn');
    await p.selectOption('#reading-band','context_k');
    assert.ok(await p.evaluate(()=>getFilteredReadingList().every(r=>r.grade===6&&r.type==='k')));
    assert.equal(await p.locator('#app-update').count(),0);
    // WebKit's offline switch can abort a navigation before service worker
    // dispatch. Simulate a failed origin on both engines and visit a fresh URL.
    p.blockOrigin();
    if(engine===chromium)await p.context().setOffline(true);
    await p.goto(p.url().split('#')[0]+'?from=home');
    await p.waitForSelector('.dy-tasks');
    const kept=await p.evaluate(()=>[state.settings.wordTrack,!!state.progress.nikl_r157?.starred,!!state.readingDone.text_k070,!!state.courseChecks.r6_1]);
    assert.deepEqual(kept,['n6',true,true,true]);
    await tab(p,'course');
    await cr(p,'[data-cr-nav="dictionary"]');
    await p.waitForFunction(()=>window.NIKL_REF?.length===56555&&window.KR_SENSES);
    await p.fill('#cr-search','圖書館');
    await p.waitForSelector('#cr-results h3:text-is("도서관")');
    await p.selectOption('#cr-band','1');
    assert.ok(await p.locator('#cr-results h3:text-is("도서관")').count());
    await p.selectOption('#cr-band','all');
    const sample=await p.evaluate(()=>{
      const record=NIKL_REF.find(r=>r[2]==='동사'&&KR_SENSES['r'+r[0]]?.length>1&&!Curriculum.byDict.has(r[0]));
      return record.slice(0,2);
    });
    const [id,word]=sample;
    await p.fill('#cr-search',word);
    const details='details[data-ref="'+id+'"]';
    await touch(p,details+' summary');
    await touch(p,details+' [data-cr-sense="1"]');
    await touch(p,details+' [data-cr-sense="0"]');
    const saved=await p.evaluate(()=>{
      const st=mergeStates(state,state);
      return st.customWords.map(w=>[w.id,w.zh]);
    });
    assert.equal(saved.length,2);
    assert.notEqual(saved[0][0],saved[1][0]);
    assert.notEqual(saved[0][1],saved[1][1]);
    await noOverflow(p);
    await p.goto(p.url().split('?')[0]+'index.html?from=icon');
    assert.equal(await p.evaluate(()=>state.customWords.filter(w=>w.ref).length),2);
  });
}

test('topic and culture scope, form analysis, original links and saved checklists',async t=>{
  const p=await setup(t);
  const data=await p.evaluate(()=>{
    const fails=[];
    for(const r of COURSE_CULTURE){
      const [key,reading,,,task,ko,zh]=r;
      if(!Daily.reading(reading)||!ko||!zh||!task||!KoreanAudio.has(ko))fails.push('culture '+key);
    }
    for(const [n,r] of COURSE_TOPICS.entries()){
      if(r[7].length!==6||r[7].some(id=>!Curriculum.byId.has(id))||!r[5]||!r[6]||!KoreanAudio.has(r[5]))fails.push('topic '+n);
    }
    for(const r of READING_LIBRARY){
      if(!PASSAGE_FORMS[r.id]?.length)fails.push(r.id);
      for(const [form,k] of PASSAGE_FORMS[r.id]||[]){
        const options=Contexts.choices(form,k);
        if(!options.some(w=>w.ko===k)||!r.passage.replace(/\[|\]/g,'').includes(form))fails.push([r.id,form,k]);
      }
    }
    return [fails.slice(0,12),COURSE_CULTURE.filter(r=>r[0]<138).length,COURSE_CULTURE.filter(r=>r[0]>=138).length,
      [1,2,3,4,5,6].map(n=>COURSE_TOPICS.filter(r=>r[0]===n).length),
      CourseUI.searchWords('미뤘어요',BUILTIN_VOCAB)[0]?.ko,Contexts.roots('들었어요').sort(),
      Object.keys(Curriculum.mergeChecks({tp70:1,tp71:2,ct103:3,ct167:4,ct215:5,ct216:6})).sort()];
  });
  assert.deepEqual(data,[[],34,77,[12,12,14,14,11,8],'미루다',['듣다','들다'],['ct103','ct215','tp70']]);
  await tab(p,'course');
  await cr(p,'[data-cr-grade="6"]');
  await cr(p,'.cr-topics>details>summary');
  await cr(p,'.cr-topic:last-child>summary');
  await cr(p,'.cr-topic:last-child .cr-response summary');
  await cr(p,'[data-cr-check="tp70"]');
  await cr(p,'.cr-topic:last-child .ctx-chip');
  await touch(p,'#detail-close-btn');
  await cr(p,'.cr-pages [data-cr-nav="culture"]');
  await cr(p,'[data-cr-group="103"]>summary');
  await cr(p,'[data-cr-check="ct103"]');
  await cr(p,'[data-cr-group="103"] [data-ctx-open]');
  assert.equal(await p.evaluate(()=>activeReadingId),'text_k001');
  await touch(p,'[data-rq="0"]');
  await touch(p,'#reading-active-stage .ctx-lookup summary');
  await touch(p,'#reading-active-stage [data-ctx-form]');
  if(await p.locator('dialog.ctx-options[open]').count())await touch(p,'dialog.ctx-options [data-cr-detail]');
  assert.ok(await p.isVisible('#detail-star-btn'));
  await touch(p,'#detail-close-btn');
  await tab(p,'course');
  await cr(p,'[data-cr-nav="dictionary"]');
  await p.waitForFunction(()=>!!(window.KR_SENSES&&window.NIKL_REF));
  const refs=await p.evaluate(()=>{
    const broken=[];
    for(const r of NIKL_REF){
      const w=Curriculum.byDict.get(r[10]||r[0]);
      // The source spells one idiom with a full stop (급물살을 타다.).
      if(w&&Curriculum.normalize(w.ko)!==Curriculum.normalize(r[1].replace(/\.$/,'')))broken.push([r[0],r[1],w.ko]);
      if(r.length<10||r.length>11||![0,1,2,3].includes(r[9]))broken.push([r[0],'length']);
    }
    return [broken.slice(0,5),NIKL_REF.length,new Set(NIKL_REF.map(r=>r[10]||r[0])).size,NIKL_REF.filter(r=>r[10]).length,Object.keys(KR_SENSES).length];
  });
  assert.deepEqual(refs,[[],56555,56555,2884,12325]);
  await p.fill('#cr-search','들었어요');
  await p.waitForSelector('#cr-results h3:text-is("듣다")');
  await p.waitForSelector('#cr-results h3:text-is("들다")');
  await p.reload();
  await p.waitForSelector('.dy-tasks');
  assert.ok(await p.evaluate(()=>state.courseChecks.ct103>0&&state.courseChecks.tp70>0));
});


test('drill filters keep TOPIK items separate and carry over source level and culture selections',async t=>{
  const p=await setup(t,chromium,320);
  await tab(p,'drill');
  assert.equal(await p.inputValue('#drill-reading-band'),'exam');
  const exams=await p.evaluate(()=>{
    const items=READING_LIBRARY.filter(r=>Contexts.isMatch(r,'exam','all'));
    return [items.length,items.some(r=>r.band==='daily'),currentQ.readingItem.band==='daily'];
  });
  assert.deepEqual(exams,[55,false,false]);
  await noOverflow(p);
  await tab(p,'course');
  await cr(p,'[data-cr-grade="6"]');
  await cr(p,'[data-ctx-list="6"]');
  await p.selectOption('#reading-band','context_k');
  await touch(p,'#reading-exam-mode');
  const heading=await p.evaluate(()=>Daily.reading(activeReadingId).title);
  assert.ok(!(await p.innerText('#reading-index-strip')).includes(heading));
  assert.ok(!(await p.innerText('#reading-active-stage')).includes(heading));
  await noOverflow(p);
  await touch(p,'#btn-reading-go-drill');
  assert.deepEqual(await p.evaluate(()=>[currentQ.readingItem.grade,currentQ.readingItem.type]),[6,'k']);
  await p.selectOption('#drill-reading-band','exam');
  assert.ok(await p.isVisible('#reset-drill-reading'));
  await touch(p,'#reset-drill-reading');
  assert.equal(await p.evaluate(()=>currentQ.type),'topik_read');
  await noOverflow(p);
});
