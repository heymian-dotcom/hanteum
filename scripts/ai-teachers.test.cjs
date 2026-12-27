'use strict';
// Two teachers in the browser: GPT and Claude mark, check and step in for each other.
const assert=require('node:assert/strict'),path=require('node:path'),{test}=require('node:test');
const {site,register,press,login,shots,answers,PASS,KEY,CLAUDE}=require('./ai-site.cjs');
const shown=b=>JSON.parse(b.messages.flatMap(m=>typeof m.content==='string'?m.content:m.content.map(c=>c.text||'')).join('\n').match(/<material>\n([\s\S]*?)\n<\/material>/)[1]);
const claudes={
  text:()=>'Claude 認為：睇語境。',
  essay:b=>({criteria:shown(b).rubric.map(r=>({score:Math.max(0,r.maximum-3),reason:'Claude 嘅理由'})),task:[],good:[],fixes:[{said:'못 갑니다',better:'참석할 수 없습니다',kind:'register',why:'要用正式講法'}],upgrade:[],revised:'㉠ 참석할 수 없습니다\n㉡ 변경해 주실 수 있을까요',next:'練敬語'}),
  sentence:()=>({verdict:'small',used:true,corrected:'비가 오니까 우산을 가져가세요.',meaning:'m',fixes:[],natural:'',note:'Claude 嘅提示',next:'n'}),
  scan:b=>({found:true,parts:shown(b).blanks>1?['못 갑니다','바꿀 수 있을까요']:['글을 쓴다.'],unsure:['바꿀']}),
  quiz_check:b=>({answers:shown(b).map(q=>({n:q.n,choice:q.options.indexOf('니까'),rival:-1,faulty:false}))}),
  quiz_why:b=>({checks:shown(b).map(q=>({n:q.n,wrong:[],meaning:true}))}),
};
const addClaude=async p=>{await p.evaluate(()=>AiUI.open('account'));await p.click('[data-key=claude]');await p.fill('.ai-dialog #ai-key-claude',CLAUDE);await p.locator('.ai-dialog .solid').click();await p.waitForSelector('#ai-main');};
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');

test('both mark an essay on their own, and the page shows where they agree',{timeout:90000},async t=>{
  const {s,claude,device}=await site(t,claudes),{p,shot}=await device();
  await register(p);await p.evaluate(()=>AiUI.open('account'));await p.click('[data-key=claude]');
  // Each key has its own box, and only one that has worked is kept.
  await p.fill('.ai-dialog #ai-key-claude',KEY);await p.locator('.ai-dialog .solid').click();await p.waitForFunction(()=>/另一家/.test(document.querySelector('.ai-dialog [role=alert]').textContent));
  await p.fill('.ai-dialog #ai-key-claude','sk-ant-'+'zzzz'.repeat(12));await p.locator('.ai-dialog .solid').click();await p.waitForFunction(()=>/不接受/.test(document.querySelector('.ai-dialog [role=alert]').textContent));
  await p.fill('.ai-dialog #ai-key-claude',CLAUDE);await p.locator('.ai-dialog .solid').click();await p.waitForSelector('#ai-main');await shot('teachers');
  assert.ok(!(await p.evaluate(()=>JSON.stringify(localStorage)+JSON.stringify(sessionStorage))).includes('sk-ant'),'nothing readable is stored');
  await p.click('#ai-check');await p.waitForSelector('#ai-checked .ai-points');assert.deepEqual([await p.locator('#ai-checked li').count(),await p.locator('#ai-checked .ai-bad').count()],[7,0]);

  // From paper: a photo, the learner's check, then the marking.
  await p.click('[data-tab=writing]');await p.setInputFiles('#wr-scan input',[{name:'1.png',mimeType:'image/png',buffer:png},{name:'2.png',mimeType:'image/png',buffer:png}]);
  await p.waitForSelector('.ai-shots [data-drop="1"]');await p.click('[data-drop="1"]');s.script.scan=()=>claudes.scan({messages:[{content:'<material>\n{"blanks":2}\n</material>'}]});
  await p.click('.ai-shots [data-go]');await p.waitForSelector('[data-check] textarea');await shot('scan');assert.equal(s.seen.filter(x=>x.body).at(-1).body.input[1].content.filter(c=>c.type==='input_image').length,1);
  await p.locator('[data-check] .solid').click();assert.deepEqual(await p.locator('[data-wr-answer]').evaluateAll(l=>l.map(x=>x.value)),['못 갑니다','바꿀 수 있을까요']);
  await p.locator('[data-wr=submit]').click();await p.locator('#wr-ai .solid').click();await p.waitForSelector('#wr-ai .ai-table');await shot('two-marks');
  assert.match(await p.innerText('#wr-ai .ai-score'),/6 \/ 10/);assert.match(await p.innerText('#wr-ai .ai-verdict'),/相差 4 分/);assert.equal(await p.locator('#wr-ai .ai-result>.ai-points li').count(),1,'one mistake was seen by both');assert.equal(await p.locator('.ai-mark').count(),2);
  const theirs=claude.seen.find(x=>x.form==='essay');assert.equal(theirs.body.output_config.effort,'max');assert.ok(!JSON.stringify(theirs.body).includes('參加')&&!/"score"/.test(theirs.body.messages[0].content[0].text),'it does not see the other marking');
  await p.click('[data-use]');assert.deepEqual(await p.locator('[data-wr-score]').evaluateAll(l=>l.map(x=>x.value)),['3','3']);

  // One of them fails: the other marking stands, and the missing one can be added later.
  claude.script.essay=()=>({status:400,type:'invalid_request_error',message:'Your credit balance is too low'});
  await p.click('#wr-ai [data-again]');await p.waitForSelector('#wr-ai [data-add]');assert.match(await p.innerText('#wr-ai'),/Claude 这次没有批改。Claude 账户没有余额/);
  claude.script.essay=claudes.essay;await p.click('#wr-ai [data-add]');await p.waitForSelector('#wr-ai .ai-table');

  // A whole paper by hand.
  await p.click('[data-wr=practice]');p.removeAllListeners('dialog');p.on('dialog',d=>d.accept());await p.click('[data-wr=paper]');await p.setInputFiles('#wr-ai input',{name:'1.png',mimeType:'image/png',buffer:png});await p.click('.ai-shots [data-go]');await p.locator('[data-check] .solid').click();
  await p.waitForSelector('#wr-ai .ai-offer .solid');assert.match(await p.innerText('.wr-answer'),/못 갑니다/);await p.click('[data-wr=rescan]');await p.waitForSelector('#wr-ai input[type=file]',{state:'attached'});
});

test('the other teacher can be asked, checks fresh questions and steps in',{timeout:90000},async t=>{
  const {s,claude,device}=await site(t,claudes),{p,shot}=await device();
  await register(p);await addClaude(p);
  // Quick answers are for GPT alone. Claude keeps thinking at full strength.
  await press(p,'提问');await p.check('[data-pref=quick]');await p.fill('.ai-form textarea','은/는？');await p.click('[data-send]');await p.waitForSelector('.ai-it a');assert.equal(await p.innerText('.ai-it .ai-by'),'GPT');
  await p.locator('.ai-it button',{hasText:'问 Claude'}).click();await p.waitForSelector('.ai-second .ai-by');assert.match(await p.innerText('.ai-second'),/睇語境/);await shot('second');
  const asked=claude.seen.findLast(x=>x.form==='text').body;assert.match(JSON.stringify(asked.messages),/은\/는？/);assert.ok(!JSON.stringify(asked.messages).includes('主題'),'it answers the question, not the answer');assert.match(asked.system,/Cantonese/);assert.equal(asked.output_config.effort,'max');assert.equal(s.seen.filter(x=>x.body).at(-1).body.reasoning.effort,'low');
  await press(p,'造句');await p.fill('.ai-form textarea','비가 와서 우산을 가져가세요.');await press(p,'请 AI 改');await p.waitForSelector('.ai-more button');await p.click('.ai-more button');await p.waitForSelector('.ai-second .ai-verdict');assert.match(await p.innerText('.ai-second'),/Claude 嘅提示/);
  // GPT writes, both solve without the key, Claude checks the reasons.
  await press(p,'新题');await p.selectOption('#ai-count','3');await p.click('#ai-write');await p.waitForSelector('[data-pick]');
  const names=s.seen.filter(x=>x.body).map(x=>x.body.text?.format?.name);const rounds=names.filter(x=>x==='quiz').length;
  assert.ok(rounds>0);assert.equal(names.filter(x=>x==='quiz_check').length,rounds);assert.ok(!names.includes('quiz_why'));assert.deepEqual(claude.seen.map(x=>x.form).filter(f=>/quiz/.test(f)),Array(rounds).fill(['quiz_check','quiz_why']).flat());
  // Records keep both opinions.
  await press(p,'记录');await p.locator('.ai-list li',{hasText:'对话'}).first().locator('button').click();await p.waitForSelector('#ai-one .ai-second .ai-by');

  // GPT has run out: Claude answers, and says so.
  s.script.text=()=>({status:429,readable:true,error:{code:'credit_balance_exhausted'}});await press(p,'提问');await p.fill('.ai-form textarea','再問');await p.click('[data-send]');await p.waitForFunction(()=>[...document.querySelectorAll('.ai-it>.ai-by')].at(-1)?.textContent==='Claude');
  assert.match(await p.innerText('#floating-notice'),/改由 Claude 回答/);
  // The owner decides who answers first, and how much each has cost.
  await p.evaluate(()=>AiUI.open('account'));await p.selectOption('#ai-main','claude');assert.match(await p.innerText('.ai-body'),/其中 Claude 本月 US\$\d/);const n=s.asked();
  await press(p,'提问');await p.fill('.ai-form textarea','三');await p.click('[data-send]');await p.waitForSelector('.ai-it .ai-by');assert.equal(s.asked(),n,'GPT is not asked');
});

test('a Claude key alone opens the written part, sound asks for OpenAI',{timeout:60000},async t=>{
  const {s,claude,device}=await site(t,claudes),{p}=await device();
  await p.evaluate(()=>AiUI.open('new'));await p.fill('#ai-pass',PASS);await p.fill('#ai-again',PASS);await login(p);await p.waitForSelector('text=再确认一次');await login(p);
  await p.waitForSelector('#ai-key');await p.locator('summary',{hasText:'只有 Claude 密钥'}).click();await p.fill('#ai-key-claude',CLAUDE);await p.locator('#ai-keybox-claude .solid').click();await p.waitForSelector('#ai-about');
  await press(p,'提问');await p.fill('.ai-form textarea','x');await p.click('[data-send]');await p.waitForSelector('.ai-it .ai-by');assert.equal(await p.innerText('.ai-it .ai-by'),'Claude');assert.equal(await p.locator('.ai-it button',{hasText:'怎么看'}).count(),0);
  await press(p,'会话');await p.waitForSelector('text=只有 OpenAI 做得到');assert.equal(await p.evaluate(async()=>KoreanAudio.play([['f','물 좀 주세요.']],{rate:1.5})),true,'the built-in recording plays');
  assert.equal(s.seen.length,0,'nothing goes to OpenAI');assert.ok(claude.seen.every(x=>x.key===CLAUDE));
});

test('smart routing respects a single-teacher choice, the backup switch and service restrictions',{timeout:90000},async t=>{
  const {s,claude,device}=await site(t,claudes),{p}=await device();
  await register(p);await addClaude(p);
  const ask=(kind,only=false)=>p.evaluate(async([kind,only])=>{
    try{return (await AI.job('talk',{kind,lang:'yue',context:{ko:'바다'},messages:[{role:'user',text:'點解？'}],...(only&&{teacher:'gpt',only:true})})).teacher;}
    catch(e){return e.code;}
  },[kind,only]);
  const g=s.asked();
  assert.equal(await ask('why'),'claude');assert.equal(s.asked(),g);
  const c=claude.seen.length;
  s.script.text=()=>({status:429,readable:true,error:{code:'credit_balance_exhausted'}});
  assert.equal(await ask('word',true),'openai_quota');
  await p.uncheck('#ai-substitute');
  assert.equal(await ask('word'),'openai_quota');
  await p.check('#ai-substitute');
  for(const [error,expected] of [['unsupported_country_region_territory','openai_region'],['project_spend_limit_exceeded','openai_cap'],['invalid_prompt','openai_refused']]){
    s.script.text=()=>({status:403,readable:true,error:{code:error}});
    assert.equal(await ask('word'),expected);
  }
  assert.equal(claude.seen.length,c,'no substituted answers');
});
