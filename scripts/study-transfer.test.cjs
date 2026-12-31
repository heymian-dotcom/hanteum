'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setup,chromium,webkit}=require('./study-context.cjs');
for(const engine of [chromium,...(process.env.HANTEUM_WEBKIT?[webkit]:[])]){
  test(engine.name()+' copy a question, share a study-only file, preview, cancel, combine new and old progress',{timeout:150000},async t=>{
    const p=await setup(t,engine,engine===webkit?390:320);
    const endpoint=p.url();
    await p.tap('#btn-settings');await p.tap('#phone-first');await p.tap('#phone-helper');await p.tap('#btn-close-settings');
    await p.reload();await p.waitForSelector('.wd-actions [data-ph-prompt]');
    const term=await p.innerText('#panel-study h2[lang=ko]');
    await p.evaluate(()=>{
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>window.copied=t}});
    });
    await p.tap('.wd-actions [data-ph-prompt]');await p.tap('[data-prompt="2"]');await p.tap('[data-ph-copy]');
    const text=await p.evaluate(()=>window.copied);
    assert.ok(text.includes(term)&&text.includes('TOPIK')&&text.includes('廣東話'));
    await p.tap('.ai-dialog [data-close]');
    assert.equal(await p.innerText('#panel-study h2[lang=ko]'),term);
    await p.tap('.wd-actions [data-rate="3"]');
    const [id,other]=await p.evaluate(()=>{
      const keys=Object.keys(state.progress);
      const other=allWords().find(w=>!(w.id in state.progress)).id;

      state.settings.dailyGoal=40;state.settings.path=6;
      state.settings.privateMarker='must-be-excluded';state.unknown='must-be-excluded';
      localStorage.setItem('hanteum_cloud_cfg_v1',JSON.stringify({provider:'none',gistToken:'must-be-excluded'}));
      sessionStorage.setItem('hanteum_ai_draft_chat','must-be-excluded');
      Books.draft(Books.units.get('Y12-17'),'수업 후에 같이 산책할까요?');
      Books.follow(Books.units.get('Y62-18'),'write');
      saveState();
      Object.defineProperty(navigator,'canShare',{value:()=>true});
      Object.defineProperty(navigator,'share',{value:async({files})=>{window.sent=await files[0].text();}});
      return [keys[0],other];
    });
    await p.tap('#btn-settings');await p.tap('#phone-tools>summary');await p.tap('#move-share');
    await p.waitForFunction(()=>!!window.sent);
    const raw=await p.evaluate(()=>window.sent),file={name:'hanteum.json',mimeType:'application/json',buffer:Buffer.from(raw)};
    assert.ok(!raw.includes('must-be-excluded')&&!raw.includes('hanteum_ai')&&raw.includes('산책'));
    const st=JSON.parse(raw);
    assert.ok(id&&st.progress[id]);
    assert.equal(st.settings.dailyGoal,40);
    await p.evaluate(([id,other])=>{
      const s=defaultState();
      s.progress[other]={...UNSEEN_WORD,status:'known',reps:4,updatedAt:Date.now()+2000};
      s.settings.audioEnabled=false;state=s;savedSettings=null;saveState();
    },[id,other]);
    const before=await p.evaluate(()=>JSON.stringify(state));
    await p.tap('#phone-tools details summary');await p.fill('#move-code','HANTEUM-AI-1.fake');await p.tap('#move-read');
    assert.match(await p.innerText('#move-note'),/AI 登录码/);
    await p.fill('#move-code','{"bad":true}');await p.tap('#move-read');
    assert.equal(await p.isVisible('#move-confirm'),false);
    await p.setInputFiles('#move-file',file);await p.waitForSelector('#move-confirm');
    assert.match(await p.innerText('#move-count'),/合并后/);
    await p.tap('#move-cancel');
    assert.equal(await p.evaluate(()=>JSON.stringify(state)),before);
    await p.setInputFiles('#move-file',file);await p.tap('#move-confirm');
    await p.waitForSelector('#modal-settings',{state:'hidden'});
    const check=async()=>{
      const r=await p.evaluate(([id,other])=>[state.progress[id],state.progress[other].reps,state.settings.dailyGoal,JSON.stringify(state.bookStudy),StudyTransfer.first(),StudyTransfer.helper(),window.innerWidth===document.documentElement.scrollWidth],[id,other]);
      assert.deepEqual(r[0],st.progress[id]);assert.equal(r[1],4);assert.equal(r[2],40);assert.ok(r[3].includes('산책'));assert.deepEqual(r.slice(4),[true,true,true]);
    };
    await check();
    await p.goto(endpoint);await p.waitForFunction(()=>activeTab==='study');await check();
    await p.tap('#btn-settings');await p.tap('#phone-tools>summary');await p.tap('#phone-tools details summary');
    const code=await p.evaluate(()=>encodeSyncCode(state));await p.fill('#move-code',code);await p.tap('#move-read');await p.waitForSelector('#move-confirm');
    await p.tap('#move-cancel');await p.tap('#btn-close-settings');
    // A followed textbook can use just one meaning of a word with many senses.
    await p.selectOption('#study-deck-select','new_today');
    const meaning=await p.evaluate(()=>{
      const u=Books.units.get(Daily.today().book);
      return Books.meaning(u,studyQueue[studyIndex]);
    });
    assert.ok(meaning);
    await p.tap('.wd-actions [data-ph-prompt]');
    assert.ok((await p.inputValue('.ai-dialog textarea')).includes(meaning));
  });
}

test('the file takes drafts, papers and speaking along, keeps what the new phone has, and leaves private marks out',{timeout:60000},async t=>{
  const {device}=await require('./ai-site.cjs').site(t),{p:a}=await device(),{p:b}=await device();
  await a.evaluate(()=>{
    const at=Date.now()-60000,save=(k,v)=>localStorage.setItem('hanteum_'+k,JSON.stringify(v));
    save('writing_pbt_v1',{set:0,q:51,drafts:{0:{51:['가요','와요']}},history:[{set:0,at,answers:{53:['설명이다.']},scores:{53:[7,5,10]},paper:false,exam:false,privateNote:'private_marker'}],exam:null});
    save('pbt_v1',{practice:{1:false,2:true},history:[{kind:'listening',atTime:at,answers:{1:0},flags:{1:true},plays:{},timeout:false}],active:{kind:'reading',end:at+3600000}});
    save('speaking_v1',{index:4,attempts:{2:3,4:1}});save('papers_v1',{'96th':['1'.repeat(50),'4'.repeat(50),'56']});save('papers_v1_draft',{'102nd':['123','441','']});
  });
  await b.evaluate(()=>{localStorage.setItem('hanteum_writing_pbt_v1',JSON.stringify({set:0,q:51,drafts:{0:{54:['새 글']}},history:[],exam:null}));localStorage.setItem('hanteum_speaking_v1',JSON.stringify({index:2,attempts:{2:5}}));});
  for(const p of [a,b]){await p.reload();await p.waitForSelector('.dy-tasks');await p.click('#btn-settings');await p.click('#phone-tools>summary');}
  const [saved]=await Promise.all([a.waitForEvent('download'),a.click('#move-save')]),raw=require('node:fs').readFileSync(await saved.path(),'utf8');
  assert.ok(!raw.includes('private_marker'));
  await b.setInputFiles('#move-file',{name:'x.json',mimeType:'application/json',buffer:Buffer.from(raw)});await b.click('#move-confirm');await b.waitForSelector('#modal-settings',{state:'hidden'});
  const read=()=>b.evaluate(()=>{const x=StudyTransfer.practice();return [x.writing.drafts[0][51],x.writing.drafts[0][54],x.writing.history[0].scores[53],Exam.misses(),Exam.active(),x.exam.history[0].kind,x.speaking.attempts[2],x.speaking.attempts[4],x.papers.saved['96th'][2],x.papers.drafts['102nd'][0]];});
  const wanted=[['가요','와요'],['새 글'],[7,5,10],1,'','listening',5,1,'56','123'];
  assert.deepEqual(await read(),wanted);await b.reload();await b.waitForFunction(()=>window.StudyTransfer);assert.deepEqual(await read(),wanted);
  // A damaged part changes nothing and does not stop the rest.
  await b.click('#btn-settings');await b.click('#phone-tools>summary');await b.setInputFiles('#move-file',{name:'x.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...JSON.parse(raw),practice:{writing:5,exam:null,speaking:[1]}}))});await b.click('#move-confirm');await b.waitForSelector('#modal-settings',{state:'hidden'});assert.deepEqual(await read(),wanted);
});
