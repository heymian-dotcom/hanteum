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
