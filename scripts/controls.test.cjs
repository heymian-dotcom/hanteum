// Windows, input methods, double taps and answers outside the daily plan.
const test=require('node:test');
const assert=require('node:assert/strict');
const {setup}=require('./study-context.cjs');

test('windows take the keyboard, close with Escape and leave the page where it was',async t=>{
  const p=await setup(t,undefined,1280);
  const look=()=>p.evaluate(()=>[WINDOWS.filter(id=>!document.getElementById(id).classList.contains('hidden')).join(),document.activeElement.id,document.querySelector('main').inert]);
  assert.ok(await p.evaluate(()=>{const n=document.querySelector('header nav');return n.scrollWidth<=n.clientWidth}),'all tabs fit a PC window');
  await p.click('#btn-settings');
  assert.deepEqual(await look(),['modal-settings','btn-close-settings',true]);
  await p.selectOption('#setting-daily-new','20');
  await p.keyboard.press('Escape');
  assert.deepEqual(await look(),['','btn-settings',false]);
  await p.evaluate(()=>switchTab('vocab'));
  await p.click('#btn-open-batch');await p.keyboard.press('Escape');
  assert.equal((await look())[0],'','Escape works from the text box');
  await p.click('#btn-open-add-word');
  const box=await p.locator('#form-add-word [name=ko]').boundingBox();
  await p.mouse.move(box.x+30,box.y+9);await p.mouse.down();await p.mouse.move(4,box.y+9);await p.mouse.up();
  assert.equal((await look())[0],'modal-add','dragging a selection outside keeps the window');
  await p.mouse.click(4,300);assert.equal((await look())[0],'');
  await p.locator('[data-open-id]').first().click();
  await p.evaluate(()=>{document.getElementById('modal-detail').firstElementChild.scrollTop=9999});
  await p.click('#detail-star-btn');
  assert.equal((await look())[1],'detail-star-btn');
  await p.keyboard.press('Escape');
  await p.locator('[data-open-id]').nth(1).click();
  assert.equal(await p.evaluate(()=>document.getElementById('modal-detail').firstElementChild.scrollTop),0,'the next word opens at its headword');
});

test('dictionary search follows an input method and puts exact meanings first',async t=>{
  const p=await setup(t,undefined,1024);
  await p.evaluate(()=>{switchTab('course');CourseUI.open('dictionary')});
  await p.waitForFunction(()=>/找到 56,555 项/.test(document.getElementById('cr-found')?.textContent),null,{timeout:30000});
  const cdp=await p.context().newCDPSession(p);
  await p.focus('#cr-search');
  await cdp.send('Input.imeSetComposition',{text:'학굔',selectionStart:2,selectionEnd:2});
  await cdp.send('Input.insertText',{text:'학교'});
  await p.waitForFunction(()=>document.querySelector('#cr-results h3')?.textContent==='학교');
  await p.fill('#cr-search','水');
  await p.waitForFunction(()=>document.querySelector('#cr-results h3')?.textContent==='물');
});

test('own words take their part of speech from the library and the dictionary',async t=>{
  const p=await setup(t);
  await p.evaluate(()=>switchTab('conjugator'));
  const forms=async ko=>{await p.fill('#conj-input',ko);return (await p.innerText('#conj-output')).replace(/\s+/g,' ')};
  await p.selectOption('#conj-pos','verb');assert.match(await forms('바쁘다'),/바쁜데/);
  await p.selectOption('#conj-pos','adj');assert.match(await forms('먹다'),/먹는데/);
  await p.evaluate(()=>switchTab('vocab'));
  await p.tap('#btn-open-batch');
  await p.fill('#batch-textarea','비릿하다 | 腥的\n르완다 | 卢旺达\n비릿하다 | 腥的\n꾸덕꾸덕하다 | 黏稠 | - | - | - | 形\n가래침 | 痰\n가래침 | 唾沫');
  await p.tap('#btn-submit-batch');
  await p.waitForFunction(()=>state.customWords.length>0,null,{timeout:30000});
  assert.deepEqual(await p.evaluate(()=>state.customWords.map(w=>[w.ko,w.pos,'guessed' in w])),
    [['비릿하다','adj',false],['르완다','noun',false],['꾸덕꾸덕하다','adj',false],['가래침','noun',false],['가래침','noun',false]]);
});

test('a double tap on 下一题 does not answer, and a passage needs every question right',async t=>{
  const p=await setup(t);
  await p.evaluate(()=>switchTab('drill'));
  for(let i=0;i<4;i++){
    await p.locator('.drill-opt-btn').nth(1).tap();
    await p.locator('#btn-drill-next').evaluate(b=>b.scrollIntoView({block:'center'}));
    const b=await p.locator('#btn-drill-next').boundingBox(),total=await p.evaluate(()=>drillTotal);
    await p.touchscreen.tap(b.x+20,b.y+10);await p.touchscreen.tap(b.x+22,b.y+11);
    assert.equal(await p.evaluate(()=>drillTotal),total);
  }
  assert.deepEqual(await p.evaluate(()=>{
    const item=READING_LIBRARY.find(r=>r.questions.length===3);
    return item.questions.map(sq=>{
      currentQ={type:'topik_read',readingItem:item,subQ:sq,answer:sq.options[sq.answer],answerIdx:sq.answer,options:sq.options,explanation:'',fullSentence:''};
      drillAnswered=false;checkDrillAnswer(currentQ.answer);return !!state.readingDone[item.id]?.correct;
    });
  }),[false,false,true]);
  await p.evaluate(()=>{drillMode='cloze';nextDrillQuestion()});
  await p.locator('#drill-typing-toggle').check({force:true});
  const before=await p.evaluate(()=>drillTotal);
  await p.locator('#drill-type-form button').tap();
  assert.equal(await p.evaluate(()=>drillTotal),before,'an empty answer is not graded');
});

test('a deck keeps its order, place and undo after a visit to another tab',async t=>{
  const p=await setup(t);
  const r=await p.evaluate(()=>{
    BUILTIN_VOCAB.slice(0,12).forEach(w=>toggleStar(w.id));
    switchTab('study');document.getElementById('study-deck-select').value='starred';buildStudyQueue(true);
    for(let i=0;i<4;i++)rateCurrentCard(3);
    const look=()=>[studyQueue.map(w=>w.id).join(),studyIndex,!!document.getElementById('btn-undo-rating')],before=look();
    switchTab('vocab');toggleStar(BUILTIN_VOCAB[20].id);switchTab('study');const after=look();
    return {same:after[0]===before[0]+','+BUILTIN_VOCAB[20].id,place:[before[1],after[1]],undo:after[2]};
  });
  assert.deepEqual(r,{same:true,place:[4,4],undo:true});
});

test('an answered passage stays open under 未完成, and a half-filled answer sheet is kept',async t=>{
  const p=await setup(t);
  await p.evaluate(()=>{switchTab('reading');document.querySelector('#panel-reading [data-scope=library]').click();const s=document.getElementById('reading-status');s.value='todo';s.dispatchEvent(new Event('change'))});
  const id=await p.evaluate(()=>{const r=READING_LIBRARY.find(r=>r.questions.length===1);jumpToReading(r.id);document.getElementById('reading-status').value='todo';renderReadingTab();document.querySelector(`[data-rq="0"][data-ropt="${r.questions[0].answer}"]`).click();return r.id});
  assert.deepEqual(await p.evaluate(id=>[activeReadingId===id,state.readingDone[id].correct,document.getElementById('reading-active-stage').innerText.includes('中文精译')],id),[true,true,true]);
  assert.ok(await p.evaluate(id=>{document.getElementById('btn-read-retry').click();return activeReadingId===id&&!document.querySelector('[data-rq][disabled]')},id),'answering again keeps the passage');
  await p.evaluate(()=>switchTab('exam'));
  await p.locator('#past-score [name=sheet0]').fill('12345 '.repeat(4));
  await p.evaluate(()=>{switchTab('home');switchTab('exam')});
  assert.equal(await p.locator('#past-score [name=sheet0]').inputValue(),'12345 '.repeat(4));
});
