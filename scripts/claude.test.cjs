// The AI teacher against a stand-in for the Claude API: requests, failures, checks on replies, and what stays private.
const test=require('node:test');
const assert=require('node:assert/strict');
const {setup}=require('./study-context.cjs');
const {mock,text,failure}=require('./claude-mock.cjs');
const KEY='sk-ant-api03-'+'k'.repeat(40);
const LATER={timeout:20000};
async function ready(t,reply,width){
  const p=await setup(t,undefined,width),calls=await mock(p,reply);
  await p.evaluate(key=>Claude.configure({key}),KEY);
  return {p,calls};
}
const ask=async(p,words)=>{await p.fill('.ai-compose textarea',words);await p.click('.ai-compose button.solid')};
const item=(n,over={})=>({passage:'도서관은 다음 달부터 두 시간 늦게 문을 닫는다. '+n,lines:[],question:'이 글의 내용과 같은 것을 고르십시오.',options:['늦게 닫는다.','일찍 닫는다.','문을 안 연다.','이사를 간다.'],answer:1,why:'原文「늦게 닫는다」。',zh:'图书馆下个月起晚两小时关门。',words:[{ko:'늦다',zh:'晚'}],...over});

test('the key is checked, stays in its own place and never enters a backup or a sync',async t=>{
  const p=await setup(t);
  let wrong=true;
  const calls=await mock(p,()=>wrong?failure(401,'authentication_error','invalid x-api-key'):{});
  const record=await p.evaluate(()=>localStorage.hanteum_kcc_yonsei_v2);
  await p.click('.nav-tab[data-tab=claude]');
  const enter=async key=>{await p.fill('[name=key]',key);await p.click('[data-ai-form=key] button')};
  for(const [key,says] of [['hello','sk-ant-'],['sk-ant-admin01-'+'x'.repeat(40),'Admin'],['sk-ant-oat01-'+'x'.repeat(40),'Claude Code']]){
    await enter(key);assert.match(await p.textContent('.ai-status'),new RegExp(says));
  }
  assert.equal(calls.length,0,'a wrong kind of key is not sent anywhere');
  await enter(KEY);await p.waitForFunction(()=>/无效/.test(document.querySelector('.ai-status').textContent),null,LATER);
  assert.equal(await p.evaluate(()=>Claude.ready()),false);
  wrong=false;
  await enter(KEY.slice(0,20)+'\n  '+KEY.slice(20));await p.waitForSelector('.ai-compose');
  assert.equal(calls.at(-1).path,'/v1/models/claude-opus-5-6');
  const found=await p.evaluate(key=>{
    saveState();
    return [Object.keys(localStorage).filter(k=>localStorage[k].includes(key)),JSON.stringify(state).includes(key),JSON.stringify(state).includes('claude')];
  },KEY);
  assert.deepEqual(found,[['hanteum_claude_v1'],false,false]);
  assert.equal(await p.evaluate(()=>JSON.stringify(state.progress)),JSON.stringify(JSON.parse(record).progress));
  await p.reload();await p.waitForSelector('.ai-home');
  assert.match(await p.textContent('.ai-home'),/提问/,'the key survives a reload');
});

test('a conversation only ever grows, runs its tools and keeps nothing of a failed turn',async t=>{
  let step=0;
  const {p,calls}=await ready(t,()=>[
    {stop:'tool_use',content:[{type:'thinking',signature:'first'},{type:'tool_use',id:'a',name:'study_record',input:{topic:'weak_words'}},{type:'tool_use',id:'b',name:'lookup_words',input:{words:['가다']}},
      {type:'tool_use',id:'c',name:'quiz',input:{title:'小测',questions:[{prompt:'비가 (    ) 우산이 없다.',options:['오는데','온데','올데','오데'],answer:1,why:'动词接 -는데。'}]}}]},
    text('先做题。<img src=x onerror="window.hacked=1">\n▶ 비가 와요. | 下雨了。'),
    failure(529,'overloaded_error','busy'),
    text('好。'),
    failure(400,'invalid_request_error','thinking blocks cannot be modified'),
    text('还是记得前面的内容。')
  ][step++]);
  await p.click('.nav-tab[data-tab=claude]');
  await ask(p,'考考我');await p.waitForSelector('.ai-example');
  assert.equal(await p.evaluate(()=>window.hacked),undefined);
  assert.match(await p.textContent('.ai-log'),/<img src=x/,'markup from a reply is shown as text');
  const [first,second]=calls.map(c=>c.body);
  assert.equal(first.model,'claude-opus-5-6');assert.equal(first.fallbacks,'default');assert.ok(!('temperature' in first)&&!('thinking' in first));
  assert.deepEqual(second.messages.slice(0,1),first.messages);
  assert.equal(second.messages[1].content[0].signature,'first','reasoning goes back unchanged');
  const results=second.messages[2].content;
  assert.deepEqual(results.map(r=>r.tool_use_id),['a','b','c']);
  assert.match(results[1].content,/가다：.*去/);
  await p.click('.ai-quiz [data-n="2"]');
  assert.match(await p.textContent('.ai-quiz .ex-notes'),/正解 ①/);
  await ask(p,'再来');await p.waitForSelector('.ai-error');
  assert.match(await p.textContent('.ai-error'),/很忙/);
  assert.equal(await p.inputValue('.ai-compose textarea'),'再来','the question is kept for another try');
  await p.click('.ai-compose button.solid');await p.waitForSelector('text=好。');
  await ask(p,'继续');await p.waitForSelector('text=还是记得前面的内容');
  const sent=calls.map(c=>c.body);
  assert.deepEqual(sent[3].messages.slice(0,3),second.messages,'the failed turn left no trace');
  assert.deepEqual(new Set(sent.map(b=>JSON.stringify([b.system,b.tools]))).size,1,'instructions and tools never change in a conversation');
  assert.ok(!JSON.stringify(sent[5].messages).includes('"signature"'),'a rejected history is sent again without old reasoning');
  await p.reload();await p.waitForSelector('.ai-home');
  await p.click('.nav-tab[data-tab=claude]');await p.click('[data-ai-act=open]');await p.waitForSelector('.ai-reply');
  assert.match(await p.textContent('.ai-log'),/考考我[\s\S]*再来[\s\S]*还是记得/);
});

test('every kind of failure is explained and the monthly limit stops requests',async t=>{
  let next;
  const {p,calls}=await ready(t,()=>next);
  const run=()=>p.evaluate(()=>Claude.run({system:'s',messages:[{role:'user',content:'q'}],schema:{type:'object',properties:{},required:[],additionalProperties:false}}).then(()=>'ok',e=>e.kind+'|'+e.message));
  const tries=[
    [failure(401,'authentication_error','x'),/^key/],[failure(402,'billing_error','x'),/^billing.*额度/],[failure(403,'permission_error','x'),/^permission/],[failure(404,'not_found_error','x'),/^model/],
    [failure(429,'rate_limit_error','x'),/^limit/],[failure(500,'api_error','x'),/^busy/],[failure(400,'invalid_request_error','x'),/^request/],
    [{...text('{}'),stop:'refusal'},/^refusal/],[{...text('{"a":'),stop:'max_tokens'},/^length/],[{...text('{}'),stop:'schema_enforcement_failed'},/^format/],[text('{"a":'),/^format/],[text('{}'),/^ok$/]
  ];
  for(const [reply,expected] of tries){next=reply;assert.match(await run(),expected)}
  const n=calls.length;
  await p.evaluate(()=>Claude.configure({limit:.01}));
  assert.match(await run(),/^cap/);assert.equal(calls.length,n,'nothing is sent over the limit');
  assert.equal(await p.evaluate(()=>Claude.cost('claude-opus-5-6',{input_tokens:1e6,output_tokens:1e6,cache_creation_input_tokens:1e6,cache_read_input_tokens:1e6}).toFixed(2)),'29.20');
});

test('a question set keeps only answers that a second solution confirms',async t=>{
  const {p,calls}=await ready(t,body=>body.output_config.format.schema.properties.items?
    text({items:[item(1),item(2),item(3,{options:['a','a','b','c']}),item(4),item(5),item(6)]}):text({results:[1,2,3,4,5].map(number=>({number,answer:number===2?0:1,problem:number===2?'两个都对':''}))}));
  await p.click('.nav-tab[data-tab=claude]');await p.click('[data-view=practice]');
  await p.selectOption('[name=kind]','q32_34');await p.click('[data-ai-form=set] button');
  await p.waitForSelector('.ai-question',LATER);
  assert.equal(await p.locator('.ai-question').count(),4,'one had two equal options, one was disputed');
  assert.ok(!JSON.stringify(calls[1].body.messages).includes('原文「늦게'),'the checker never sees the answer');
  assert.ok(await p.evaluate(async()=>(await Claude.library.list('set'))[0].items.every(q=>q.options[q.answer-1]==='늦게 닫는다.')),'answers follow the mixed options');
  await p.locator('.ai-question').first().locator('button',{hasText:'일찍 닫는다.'}).click();
  assert.match(await p.locator('.ai-question').first().textContent(),/正解/);
  // Fixed positions in the text are not mixed.
  assert.deepEqual(await p.evaluate(()=>ClaudeTasks.settleSet([{options:['㉠','㉡','㉢','㉣'],answer:3}],[{number:1,answer:3}])[0]),{options:['㉠','㉡','㉢','㉣'],answer:3});
});

test('essay marks stay inside the rubric and corrections point at real words',async t=>{
  const score=(...n)=>['内容与任务','篇章结构','语言运用'].map((name,i)=>({name,points:n[i],reason:'因为'}));
  const essay='이용률이 많이 증가했습니다. 그 이유는 교육이다.';
  const {p,calls}=await ready(t,body=>body.output_config.format.schema.properties.note?text({scores:score(4,5,10),note:'语体'}):
    text({transcript:'',scores:score(5,-3,99),overall:'总评',strengths:[],fixes:[{original:'증가했습니다',corrected:'증가했다',type:'语体',why:'书面语'},{original:'없는 말',corrected:'있는 말',type:'用词',why:'x'}],upgrades:[],priorities:[],rewrite:'이용률이 크게 증가했다.'}));
  await p.evaluate(()=>switchTab('writing',53));
  await p.fill('[data-wr-answer]',essay);await p.click('[data-wr=submit]');
  await p.click('[data-ai-act=grade]');await p.waitForSelector('.ai-score',LATER);
  assert.equal(calls.length,2);
  const prompt=calls[0].body.messages[0].content;
  assert.match(prompt,/字数="27"/);assert.match(prompt,/2023년: 36만 건/);assert.ok(prompt.includes(essay));
  assert.equal(calls[0].body.output_config.effort,'high');
  assert.equal(await p.textContent('.ai-score strong'),'21','average of 5, 0, 16 and 4, 5, 10, item by item');
  assert.equal(await p.locator('.ai-essay .ai-change').count(),1);
  assert.equal(await p.textContent('.ai-marked mark'),'증가했습니다1');
  await p.click('[data-ai-act=adopt]');await p.waitForSelector('text=已填入自评分');
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.hanteum_writing_pbt_v1).history[0].scores),{53:[5,3,13]});
  await p.waitForSelector('.ai-score');
  await p.reload();await p.evaluate(()=>switchTab('writing'));
  await p.click('[data-wr=history]');await p.click('[data-wr=review]');await p.waitForSelector('.ai-score');
  assert.equal(calls.length,2,'a saved marking is shown again without a new request');
});

test('a role play corrects the learner and ends with a review, a photo becomes word cards',async t=>{
  const {p,calls}=await ready(t,body=>{
    const props=body.output_config.format.schema.properties;
    if(props.reply_ko)return text({reply_ko:'어서 오세요.',reply_zh:'欢迎光临。',fix:body.messages.length>1?{corrected:'커피 한 잔 주세요.',why:'量词用 잔。'}:null,hint_ko:'커피 주세요.'});
    if(props.expressions)return text({summary:'不错',good:[],fixes:[],expressions:[],next:'再练'});
    return text({title:'第 1 课',summary:'x',words:[{ko:'가나다라하다',pos:'noun',zh:'测试动词',example_ko:'가나다라해요.',example_zh:'测试。'},{ko:'학교',pos:'noun',zh:'学校',example_ko:'학교에 가요.',example_zh:'去学校。'}],grammar:[],tips:[],unreadable:''});
  });
  await p.click('.nav-tab[data-tab=claude]');await p.click('[data-view=talk]');await p.click('[data-id=cafe]');
  await p.waitForSelector('text=어서 오세요.');await ask(p,'커피 하나');await p.waitForSelector('.ai-fix');
  await p.click('[data-ai-act=wrap]');await p.waitForSelector('.ai-wrap');
  assert.equal(calls.at(-1).body.messages.length,5);
  await p.click('[data-view=photo]');
  await p.setInputFiles('[data-ai-file=page]',require('node:path').resolve(__dirname,'../icon-512.png'));
  await p.waitForSelector('text=第 1 课',LATER);
  assert.equal(calls.at(-1).body.messages[0].content[0].source.media_type,'image/jpeg');
  const before=await p.evaluate(()=>[Object.keys(state.progress).length,(state.customWords||[]).length]);
  await p.click('[data-ai-act=save-word]');await p.waitForSelector('text=已在词包');
  assert.deepEqual(await p.evaluate(()=>[Object.keys(state.progress).length,state.customWords.length,state.customWords[0].ko,JSON.parse(localStorage.hanteum_kcc_yonsei_v2).customWords.length]),[before[0],before[1]+1,'가나다라하다',before[1]+1]);
  assert.equal(await p.locator('[data-ai-act=star]').count(),1,'a word with a card is offered as a favourite, not added twice');
});

test('cards, answers and drafts carry a question button, and its window leaves the page as it was',async t=>{
  const {p,calls}=await ready(t,()=>text('讲解'));
  const open=async(where,expected)=>{
    await p.locator(where).first().click();await p.waitForSelector('#ai-sheet[open]');
    await p.waitForSelector('#ai-sheet .ai-reply >> text=讲解');
    assert.match(calls.at(-1).body.messages.at(-1).content,expected);
    await p.keyboard.press('Escape');await p.waitForSelector('#ai-sheet',{state:'hidden'});
  };
  await p.evaluate(()=>switchTab('vocab'));await p.locator('[data-open-id]').first().click();
  await open('#modal-detail .ai-chip',/<词卡>/);
  assert.equal(await p.evaluate(()=>document.getElementById('modal-detail').classList.contains('hidden')),false,'Escape closes only the top window');
  const n=calls.length;
  await p.locator('#modal-detail .ai-chip').click();await p.waitForSelector('#ai-sheet .ai-reply');
  assert.equal(calls.length,n,'an answer already given is shown again');
  await p.keyboard.press('Escape');await p.keyboard.press('Escape');
  await p.click('.nav-tab[data-tab=study]');await p.click('#btn-reveal-card');
  const card=await p.evaluate(()=>[studyIndex,JSON.stringify(state.progress)]);
  await p.locator('#panel-study .ai-chip').first().click();await p.waitForSelector('#ai-sheet .ai-reply >> text=讲解');
  await p.click('#ai-sheet textarea');await p.keyboard.type('1 2 3');await p.keyboard.press('Escape');
  assert.deepEqual(await p.evaluate(()=>[studyIndex,JSON.stringify(state.progress)]),card,'typing a question does not rate the card');
  await p.evaluate(()=>switchTab('drill'));await p.locator('.drill-opt-btn').first().click();
  await open('#drill-feedback .ai-chip',/正解：[\s\S]*学生选了：/);
  await p.evaluate(()=>switchTab('grammar'));await p.locator('#daily-grammar [data-answer], #panel-grammar [data-answer]').first().click();
  await open('#panel-grammar .dy-feedback .ai-chip',/___[\s\S]*正解：/);
});
