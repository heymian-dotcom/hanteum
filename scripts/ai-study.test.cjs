'use strict';
// The AI teacher beside the study pages: mistakes, words, writing and pronunciation.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{test}=require('node:test');
const {base,shots,PASS,KEY,answers,words,site,press,login,register}=require('./ai-site.cjs');

test('help stands beside a mistake, a word, an essay and a recording',{timeout:90000},async t=>{
  const {s,device}=await site(t),{p,shot}=await device();
  await register(p);
  // Beside a wrong answer: a window that a redraw of the page does not close.
  await p.evaluate(()=>switchTab('grammar'));
  const wrong=await p.evaluate(()=>(Daily.questions('grammar',Daily.today().grammar[0])[0].answer+1)%4);
  await p.click(`#today-grammar [data-answer="${wrong}"]`);await shot('grammar-feedback');await p.click('.ai-ask');await p.waitForSelector('.ai-dialog .ai-it strong');
  const said=await p.locator('.ai-dialog .ai-it').first().innerHTML();assert.ok(!said.includes('<img')&&said.includes('&lt;img'),'model text cannot add markup');
  await p.evaluate(()=>updateHeaderStats());assert.equal(await p.locator('.ai-dialog .ai-it').count(),1);
  if(shots)await p.screenshot({path:path.join(shots,'why.png')});
  await p.keyboard.press('Escape');await p.waitForSelector('.ai-dialog',{state:'detached'});

  // Marking on the writing page, kept with the attempt.
  await p.evaluate(()=>switchTab('writing'));await p.fill('[data-wr-answer="0"]','못 갑니다');await p.fill('[data-wr-answer="1"]','바꿀 수 있을까요');await p.locator('[data-wr=submit]').click();
  await p.locator('#wr-ai .solid').click();await p.waitForSelector('#wr-ai .ai-score');await shot('essay');assert.match(await p.innerText('#wr-ai .ai-score'),/8 \/ 10/);
  await p.click('[data-use]');assert.deepEqual(await p.locator('[data-wr-score]').evaluateAll(l=>l.map(x=>x.value)),['4','4']);await p.waitForSelector('#wr-ai .ai-score');

  // A recording on the pronunciation page.
  await p.evaluate(()=>switchTab('speaking'));await p.setInputFiles('#sp-file',{name:'a.mp3',mimeType:'audio/mpeg',buffer:fs.readFileSync(path.join(base,(await p.evaluate(()=>KoreanAudio.url('이름이 뭐예요?'))).slice(2)))});
  await p.locator('#sp-ai .ac-btn').click();await p.waitForSelector('#sp-ai .ai-verdict');await shot('speech');
  const sound=s.seen.filter(x=>x.body).at(-1).body.input[1].content[1];assert.match(sound.audio_url,/^data:audio\/wav;base64,UklGR/);
  await p.evaluate(()=>{const id=allWords()[0].id;openWordDetail(id);});await p.click('#modal-detail .ai-ask');await p.waitForSelector('.ai-dialog .ai-hints');await p.keyboard.press('Escape');assert.equal(await p.locator('#modal-detail').isVisible(),true,'only the upper window closes');await p.keyboard.press('Escape');

  await p.click('[data-tab=home]');await shot('home');await p.click('#tab-ai');await p.waitForSelector('[data-send]');
});

test('long work survives a reload and is paid for once',{timeout:60000},async t=>{
  const {s,device}=await site(t),{p}=await device({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 27_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1'});
  await register(p);
  let open;const gate=new Promise(r=>{open=r;});s.script.text=async()=>{await gate;return '答案喺度。';};
  await press(p,'提问');await p.fill('.ai-form textarea','問題');await p.click('[data-send]');await p.waitForFunction(()=>JSON.parse(sessionStorage.hanteum_ai_draft_ask||'""')===''&&sessionStorage['hanteum_ai_draft_ask-run']).catch(()=>{});
  await p.waitForTimeout(500);const calls=s.asked();
  await p.reload();await p.waitForSelector('.ai-me');open();await p.waitForSelector('text=答案喺度');
  assert.equal(s.asked(),calls,'the question is not asked again');assert.ok(!s.seen.some(x=>/cancel/.test(x.url||'')));
  // Marking goes on while another page is open.
  let done;const later=new Promise(r=>{done=r;});s.script.essay=async b=>{await later;return answers.essay(b);};
  await p.evaluate(()=>switchTab('writing'));await p.fill('[data-wr-answer="0"]','못 갑니다');await p.fill('[data-wr-answer="1"]','바꿀 수 있을까요');await p.locator('[data-wr=submit]').click();
  await p.locator('#wr-ai .solid').click();await p.waitForSelector('text=正在逐句批改');await p.click('[data-tab=home]');done();await p.waitForTimeout(400);
  await p.evaluate(()=>switchTab('writing'));await p.waitForSelector('#wr-ai .ai-score');
});
