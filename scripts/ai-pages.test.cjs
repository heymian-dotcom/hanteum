'use strict';
// Every page of the AI teacher in the browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{test}=require('node:test');
const {base,shots,PASS,KEY,answers,words,site,press,login,register}=require('./ai-site.cjs');

test('questions, sentences, close reading, fresh questions, talk and diagnosis',{timeout:90000},async t=>{
  const {s,device}=await site(t),{p,shot}=await device();
  await register(p);await p.fill('#ai-about','会日语');await p.click('#ai-about-save');
  await p.evaluate(()=>markGrammarMistake(Daily.today().grammar[0].id));
  // A question. The Korean in an answer can be heard, links are kept, markup is not.
  await press(p,'提问');await shot('ask-empty');await p.fill('.ai-form textarea','은/는 同 이/가 點分？');await p.click('[data-send]');await p.waitForSelector('.ai-it a');
  assert.equal(await p.getAttribute('.ai-it a','href'),'https://www.topik.go.kr/x');assert.deepEqual(await p.locator('.ai-it .ai-ko').allInnerTexts(),['은/는','이/가']);
  const asked=s.seen.filter(x=>x.body).at(-1).body;assert.match(words(asked),/会日语/);assert.match(words(asked),/now_studying/);assert.equal(asked.reasoning.effort,'max');
  await shot('ask');

  // A sentence, first typed and then spoken.
  await p.click('#tab-ai');await press(p,'造句');await shot('sentence-empty');await p.fill('.ai-form textarea','비가 와서 우산을 가져가세요.');await press(p,'请 AI 改');await p.waitForSelector('.ai-verdict');
  assert.equal(await p.locator('.ai-points del').count(),1,'a quotation the learner never wrote is dropped');await shot('sentence');
  await press(p,'写这一句');assert.match(await p.innerText('.ai-task'),/好凍/);
  await p.click('[data-mic]');await p.waitForSelector('[data-mic][aria-pressed=true]');await p.waitForTimeout(1200);await p.click('[data-mic]');await p.waitForFunction(()=>document.querySelector('.ai-form textarea').value.includes('우산이'));

  // A text of one's own. Words go into the library, once.
  await press(p,'精读');await p.fill('.ai-form textarea','도서관은 월요일에 쉽니다. 감사합니다.');await press(p,'开始精读');await p.waitForSelector('.ai-words');
  assert.equal(await p.locator('.ai-lines').first().locator('li').count(),1);await shot('text');
  const cards=await p.evaluate(()=>state.customWords.length);await p.locator('[data-save]').nth(0).click();await p.locator('[data-save]').nth(1).click();
  assert.deepEqual(await p.evaluate(n=>[state.customWords.length-n,state.customWords[0].ko,getProg(state.customWords[0].id).starred,getProg(AiContext.card({base:'도서관',pos:'noun'}).id).starred],cards),[1,'꽉쉬다다',true,true]);

  // Reading a corrected sentence aloud, and back to the same result.
  await press(p,'记录');await p.locator('.ai-list li',{hasText:'造句'}).first().locator('button').click();await p.locator('#ai-one [data-practice-ko]').first().click();await p.waitForSelector('#sp-controls');
  await p.locator('[data-sp=back]').click();await p.waitForSelector('#ai-one .ai-verdict');

  // Fresh questions.
  await press(p,'新题');await shot('quiz-pick');await p.selectOption('#ai-count','3');await p.click('#ai-write');await p.waitForSelector('[data-pick]');
  for(let i=0;i<3;i++){const n=await p.evaluate(()=>[...document.querySelectorAll('[data-pick] span')].findIndex(x=>x.innerText==='니까'));await p.click(`[data-pick="${i?n:(n+1)%4}"]`);if(!i)await shot('quiz');await p.waitForTimeout(400);await p.click('[data-on]');}
  assert.match(await p.innerText('.ai-body h3'),/2 \/ 3/);await shot('quiz-end');

  // A role play, saved and marked.
  await press(p,'会话');await shot('voice');await p.click('#ai-call');await p.waitForSelector('#ai-lines .ai-me p');await p.waitForSelector('text=결제',{timeout:1}).catch(()=>{});await p.click('#ai-call');await p.waitForSelector('#ai-feedback .ai-result');
  const call=s.seen.find(x=>x.event?.type==='session.update'&&x.event.session.audio)?.event.session;assert.match(call.instructions,/standard Seoul Korean/);assert.deepEqual(call.audio.input.transcription.languages,['yue','ko']);
  await shot('voice-end');

  // The diagnosis links only to what exists.
  await press(p,'诊断');await p.click('#ai-diagnose');await p.waitForSelector('.ai-week');assert.equal(await p.locator('.ai-points .ac-link').count(),1);await shot('coach');
  await p.locator('.ai-week [data-ai-go^="sentence|"]').click();await p.waitForSelector('#ai-target');assert.match(await p.innerText('#ai-rule'),/\S/);
  await press(p,'记录');await p.waitForSelector('.ai-list');assert.equal(await p.locator('.ai-list li').count(),6);await shot('history');
  for(const kind of ['造句','精读','新题','会话','诊断']){await press(p,'记录');await p.locator('.ai-list li',{hasText:kind}).first().locator('button').click();await p.waitForSelector('#ai-one >*');}

});
