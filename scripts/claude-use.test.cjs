// The AI teacher in real use: pages changed while Claude is writing, the same conversation in two places,
// double taps, stopped answers, words with several meanings, and lost connections.
const test=require('node:test');
const assert=require('node:assert/strict');
const {setup}=require('./study-context.cjs');
const {mock,text,failure}=require('./claude-mock.cjs');
const KEY='sk-ant-api03-'+'k'.repeat(40);
// Replies wait until the test lets them go.
function gate(){let open,wait=new Promise(r=>open=r);return {wait:()=>wait,open:()=>{open();wait=new Promise(r=>open=r)}}}
async function ready(t,reply,width){
  const p=await setup(t,undefined,width),calls=await mock(p,reply);
  p.setDefaultTimeout(8000);
  await p.evaluate(key=>Claude.configure({key}),KEY);
  return {p,calls};
}
const tab=(p,view)=>p.evaluate(v=>{switchTab('claude',v)},view);
const ask=async(p,words,where='')=>{await p.fill(where+' .ai-compose textarea',words);await p.click(where+' .ai-compose button.solid')};
const stored=(p,kind='chat')=>p.evaluate(async k=>(await Claude.library.list(k)).map(c=>c.messages?.filter(m=>m.role==='user').map((m,i)=>c.labels?.[i*2]||m.content)||c.title),kind);
const closeSheet=async p=>{await p.keyboard.press('Escape');await p.waitForSelector('#ai-sheet',{state:'hidden'})};

test('a conversation is one and the same in the tab and over a card',async t=>{
  let n=0;const {p}=await ready(t,()=>text('回答'+(++n)));
  const card=async()=>{await p.evaluate(()=>switchTab('vocab'));await p.locator('[data-open-id]').first().click();await p.click('#modal-detail .ai-chip');await p.waitForSelector('#ai-sheet .ai-reply')};
  await card();await p.waitForSelector('text=回答1');await closeSheet(p);await p.keyboard.press('Escape');
  await tab(p,'ask');await p.click('[data-ai-act=open]');await ask(p,'页面一问','#panel-claude');await p.waitForSelector('text=回答2');
  await card();assert.match(await p.textContent('#ai-sheet .ai-log'),/页面一问/);
  await ask(p,'卡片二问','#ai-sheet');await p.waitForSelector('text=回答3');await closeSheet(p);await p.keyboard.press('Escape');
  await tab(p,'ask');await ask(p,'页面三问','#panel-claude');await p.waitForSelector('text=回答4');
  assert.deepEqual(await stored(p),[['把这个词讲透','页面一问','卡片二问','页面三问']]);
});

test('deleting and clearing also stop what is still being written',async t=>{
  const g=gate();let n=0;
  const {p}=await ready(t,async body=>{if(++n>1)await g.wait();return body.output_config.format?text({reply_ko:'네.',reply_zh:'是。',fix:null,hint_ko:'네.'}):text('答'+n)});
  await tab(p,'ask');await ask(p,'第一问');await p.waitForSelector('text=答1');
  await ask(p,'第二问');await p.waitForSelector('.ai-wait');
  await p.click('[data-ai-act=delete]');await p.click('text=确定删除');
  await p.waitForFunction(()=>!document.querySelector('.ai-me'));g.open();await p.waitForTimeout(300);
  assert.deepEqual(await stored(p),[]);
  await ask(p,'第三问');await p.waitForSelector('.ai-wait');
  await tab(p,'talk');await p.click('[data-id=cafe]');await p.waitForSelector('.ai-wait');
  await tab(p,'setup');p.once('dialog',d=>d.accept());await p.click('[data-ai-act=wipe]');await p.waitForSelector('text=已清空 AI 内容');
  g.open();await p.waitForTimeout(400);
  assert.deepEqual([await stored(p),await stored(p,'talk')],[[],[]]);
  await tab(p,'ask');assert.equal(await p.locator('.ai-me').count(),0);
});

test('drafts stay, a double tap sends once, Enter does not stop an answer',async t=>{
  const g=gate();let hold=true;const {p,calls}=await ready(t,async()=>{if(hold)await g.wait();return text('完整回答')},1280);
  await p.evaluate(()=>{window.matchMedia=(m=>q=>/pointer:fine/.test(q)?{matches:true,addEventListener(){}}:m.call(window,q))(window.matchMedia)});
  await tab(p,'ask');await p.fill('.ai-compose textarea','写了一半的问题');
  await p.evaluate(()=>{switchTab('grammar');switchTab('claude')});
  assert.equal(await p.inputValue('.ai-compose textarea'),'写了一半的问题');
  await p.dblclick('.ai-compose button.solid');
  await p.fill('.ai-compose textarea','下一个问题');await p.press('.ai-compose textarea','Enter');
  assert.equal(await p.inputValue('.ai-compose textarea'),'下一个问题');
  hold=false;g.open();await p.waitForSelector('text=完整回答');
  assert.equal(calls.length,1);
  await p.press('.ai-compose textarea','Enter');await p.waitForFunction(()=>document.querySelectorAll('.ai-reply').length===2);
  await p.setInputFiles('.ai-attach input',[1,2].map(()=>require('node:path').resolve(__dirname,'../icon-180.png')));
  await p.waitForFunction(()=>document.querySelectorAll('.ai-photos img').length===2);await p.locator('.ai-photos button').first().click();
  assert.equal(await p.locator('.ai-photos img').count(),1,'a photo can be taken out again');
});

test('an answer that is stopped keeps its text, counts its cost and the conversation goes on',async t=>{
  const {p}=await ready(t,()=>text('接着说'));
  const start=`event: message_start\ndata: ${JSON.stringify({type:'message_start',message:{id:'m',type:'message',role:'assistant',model:'claude-opus-5-6',content:[],stop_reason:null,stop_sequence:null,usage:{input_tokens:100000,output_tokens:1}}})}\n\nevent: content_block_start\ndata: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}\n\nevent: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"先讲核心意思"}}\n\n`;
  await p.evaluate(start=>{
    const real=window.fetch;window.sent=[];
    window.fetch=(url,o)=>{
      if(!String(url).includes('api.anthropic.com'))return real(url,o);
      sent.push(JSON.parse(o.body));
      if(sent.length>1)return real(url,o);
      return Promise.resolve(new Response(new ReadableStream({start(c){c.enqueue(new TextEncoder().encode(start));o.signal?.addEventListener('abort',()=>c.error(new DOMException('stopped','AbortError')))}}),{headers:{'content-type':'text/event-stream'}}));
    };
  },start);
  await tab(p,'ask');await ask(p,'讲一个词');await p.waitForSelector('text=先讲核心意思');
  await p.waitForTimeout(700);await p.click('.ai-compose button.solid');
  await p.waitForFunction(()=>/先讲核心意思…/.test(document.querySelector('.ai-log').textContent));
  assert.ok(await p.evaluate(()=>Claude.spent().usd)>=.4,'the part that was written is billed');
  await ask(p,'继续');await p.waitForSelector('text=接着说');
  assert.deepEqual(await p.evaluate(()=>sent[1].messages.map(m=>[m.role,typeof m.content==='string'?m.content:m.content[0].text])),[['user','讲一个词'],['assistant','先讲核心意思…'],['user','继续']]);
});

test('words: one card per tap, the right meaning, and verbs that conjugate',async t=>{
  const {p}=await ready(t,()=>text('好'));
  await p.evaluate(async()=>{
    const box=document.createElement('div');box.id='probe';document.getElementById('panel-claude').after(box);
    const c={id:'chat:probe',kind:'chat',title:'x',quick:[],system:[],tools:[],labels:{},picks:{},messages:[{role:'user',content:'x'},{role:'assistant',content:[{type:'tool_use',id:'t',name:'offer_words',input:{words:[
      {ko:'눈에 확 띄다',pos:'other',zh:'非常显眼'},{ko:'배',pos:'noun',zh:'肚子，腹部'},{ko:'배',pos:'noun',zh:'梨'},{ko:'차다',pos:'verb',zh:'踢'},{ko:'가나하다',zh:'生造词'}]}}]}]};
    await Claude.library.put(c);
  });
  await tab(p,'ask');await p.click('[data-ai-act=open]');
  const row=n=>p.locator('.ai-words>div').nth(n);
  const starred=async n=>{await row(n).locator('[data-ai-act=star]').click();return p.evaluate(()=>{const w=allWords().find(w=>getProg(w.id).starred);toggleStar(w.id);return w.zh})};
  assert.match(await starred(1),/腹|肚/);assert.match(await starred(2),/梨/);assert.match(await starred(3),/踢/);
  await row(0).locator('[data-ai-act=save-word]').dblclick();await p.waitForSelector('text=已在词包');
  await p.waitForTimeout(200);
  await row(4).locator('[data-ai-act=save-word]').click();await p.waitForFunction(()=>state.customWords.length>1);
  assert.deepEqual(await p.evaluate(()=>state.customWords.map(w=>[w.ko,w.pos,conjugate(w.ko,w.pos,w.rule).past])),[['가나하다','verb','가나했어요'],['눈에 확 띄다','verb','눈에 확 띄었어요']]);
});

test('a role play can be left, reopened and stopped while the other side answers',async t=>{
  const g=gate();let n=0;
  const {p}=await ready(t,async body=>{if(++n>1)await g.wait();return body.output_config.format.schema.properties.reply_ko?text({reply_ko:'대답 '+n,reply_zh:'回答',fix:null,hint_ko:'네.'}):text({summary:'总评',good:[],fixes:[],expressions:[],next:'x'})});
  await tab(p,'talk');await p.click('[data-id=cafe]');await p.waitForSelector('text=대답 1');
  await p.fill('.ai-compose textarea','안녕하세요');await p.click('[data-ai-act=voice]');
  assert.equal(await p.inputValue('.ai-compose textarea'),'안녕하세요','switching the voice keeps the text');
  await p.click('.ai-compose button.solid');await p.waitForSelector('.ai-wait');
  await p.click('[data-ai-act=back]');await p.click('[data-ai-act=open]');await p.waitForSelector('.ai-wait');
  assert.match(await p.textContent('.ai-log'),/안녕하세요/);
  g.open();await p.waitForSelector('text=대답 2');
  await ask(p,'잠깐만요');await p.waitForSelector('.ai-wait');await p.click('[data-ai-act=stop]');
  await p.waitForFunction(()=>document.querySelector('.ai-compose textarea').value==='잠깐만요','a stopped line goes back into the box');
  await p.evaluate(()=>{const i=document.querySelector('.ai-compose textarea');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}))});
  await p.click('[data-ai-act=wrap]');await p.evaluate(()=>switchTab('vocab'));g.open();
  await p.waitForFunction(()=>/在「AI 老师 → 对话」里/.test(document.getElementById('floating-notice')?.textContent));
});

test('a finished set does not replace the one being worked on',async t=>{
  const g=gate();let n=0;
  const item=k=>({passage:'글 '+k,lines:[],question:'고르십시오.',options:['가','나','다','라'],answer:1,why:'因为',zh:'译',words:[]});
  const {p}=await ready(t,async body=>{
    if(!body.output_config.format.schema.properties.items)return text({results:[1,2,3,4,5,6].map(number=>({number,answer:1,problem:''}))});
    if(++n>1)await g.wait();
    if(n===3)return failure(500,'api_error','x');
    return text({items:[1,2,3,4,5,6].map(k=>item(n+'-'+k))});
  });
  const make=async()=>{await p.click('[data-ai-form=set] button')};
  await tab(p,'practice');await make();await p.waitForSelector('text=글 1-1');
  await p.click('[data-ai-act=back]');await make();await p.waitForSelector('.ai-job');
  await p.click('[data-ai-act=open]');await p.waitForSelector('text=글 1-1');g.open();
  await p.waitForFunction(()=>/好了，在/.test(document.getElementById('floating-notice')?.textContent));
  assert.match(await p.textContent('#panel-claude'),/글 1-1/);
  await p.click('[data-ai-act=back]');await p.waitForFunction(()=>document.querySelectorAll('.ai-list>div').length===2);
  await make();await p.evaluate(()=>switchTab('home'));g.open();
  await p.waitForFunction(()=>/没有成功/.test(document.getElementById('floating-notice')?.textContent),null,{timeout:8000});
});

test('settings and notices are reachable from the sheet, whatever lies under it',async t=>{
  const {p}=await ready(t,()=>failure(401,'authentication_error','x'));
  await p.evaluate(()=>switchTab('vocab'));await p.locator('[data-open-id]').first().click();await p.click('#modal-detail .ai-chip');
  await p.click('#ai-sheet [data-ai-act=setup]');await p.waitForSelector('#ai-sheet .ai-setup select[name=model]');
  await p.selectOption('#ai-sheet [name=effort]','high');
  const seen=await p.evaluate(()=>{const n=document.getElementById('floating-notice'),b=n.getBoundingClientRect();return [n.textContent,n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))]});
  assert.deepEqual(seen,['已保存',true]);
});

test('the learner profile, the key and the model follow the settings at once',async t=>{
  let missing=true;
  const {p,calls}=await ready(t,(body,i,path)=>path.includes('opus')&&missing?failure(404,'not_found_error','model'):path.startsWith('/v1/models')?{}:text('好'));
  await tab(p,'ask');await tab(p,'setup');await p.uncheck('[name=profile]');await tab(p,'ask');
  await ask(p,'问题');await p.waitForSelector('text=好');
  assert.ok(!JSON.stringify(calls.at(-1).body.system).includes('<学生资料>\\n'));
  await p.evaluate(()=>localStorage.setItem('hanteum_claude_v1',JSON.stringify({...Claude.config(),key:'sk-ant-api03-'+'n'.repeat(40)})));
  await ask(p,'再问');await p.waitForFunction(()=>document.querySelectorAll('.ai-reply').length===2);
  assert.match(calls.at(-1).headers.authorization,/n{40}$/,'a key changed in another tab is used');
  await tab(p,'setup');await p.fill('[name=key]',KEY);await p.click('[data-ai-form=key] button');
  await p.waitForFunction(()=>/已换成/.test(document.getElementById('floating-notice')?.textContent));
  assert.equal(await p.evaluate(()=>Claude.config().model),'claude-fable-5-2');
});

test('a reply finished by another model is stored so that the conversation can go on, at that model\'s price',async t=>{
  let n=0;
  const {p,calls}=await ready(t,()=>++n>1?text('继续'):{content:[{type:'thinking',signature:'a'},{type:'text',text:'前半'},{type:'tool_use',id:'x',name:'study_record',input:{topic:'scores'}},{type:'fallback',from:{model:'claude-opus-5-6'},to:{model:'claude-opus-5'}},{type:'text',text:'后半'}]});
  await tab(p,'ask');await ask(p,'问');await p.waitForSelector('text=后半');await ask(p,'再问');await p.waitForSelector('text=继续');
  assert.deepEqual(calls[1].body.messages[1].content.map(b=>b.type),['text','fallback','text']);
  assert.equal(await p.evaluate(()=>Claude.cost('claude-opus-5-6',{input_tokens:1,output_tokens:1,iterations:[{type:'message',input_tokens:1e6,output_tokens:0},{type:'fallback_message',model:'claude-opus-5',input_tokens:1e6,output_tokens:0}]})),9);
});

test('saved conversations survive a lost database connection',async t=>{
  const {p}=await ready(t,()=>text('好'));
  await p.evaluate(()=>{const real=IDBFactory.prototype.open;IDBFactory.prototype.open=function(...a){const q=real.apply(this,a);q.addEventListener('success',()=>{window.db=q.result});return q}});
  await tab(p,'ask');await ask(p,'第一问');await p.waitForSelector('text=好');
  await p.evaluate(()=>db.close());
  await ask(p,'第二问');await p.waitForFunction(()=>document.querySelectorAll('.ai-reply').length===2);
  await p.reload();await p.waitForSelector('.ai-home');
  assert.deepEqual(await stored(p),[['第一问','第二问']]);
});

test('questions are sent as the learner saw them',async t=>{
  const {p,calls}=await ready(t,()=>text('好'));
  const sent=async where=>{await p.locator(where).first().click();await p.waitForSelector('#ai-sheet .ai-reply >> text=好');await closeSheet(p);return calls.at(-1).body.messages.at(-1).content};
  await p.evaluate(()=>switchTab('books',{id:'Y21-02',role:'main',part:'grammar'}));await p.locator('[data-bk-answer]').first().click();
  const shown=await p.evaluate(()=>[...document.querySelector('.bk-quiz').querySelectorAll('[data-bk-answer] [lang=ko]')].map((b,i)=>(i+1)+'. '+b.textContent.replace(/^.　/,'')).join('\n'));
  assert.ok((await sent('.bk-quiz .ai-chip')).includes(shown),'textbook options keep their order on the screen');
  await p.evaluate(()=>{const day=READING_LIBRARY.flatMap(r=>(r.vocab||[]).map(v=>[r,v])).find(([r,v])=>v.wordId&&v.zh!==Curriculum.byId.get(v.wordId)?.zh);if(day)openWordDetail(day[1].wordId,day[1].zh);else openWordDetail(BUILTIN_VOCAB[0].id,'别的意思')});
  assert.match(await sent('#modal-detail .ai-chip'),/学生在当前课文里遇到的意思是/);
  await p.keyboard.press('Escape');
  await p.evaluate(()=>{drillMode='conj';currentQ=null;document.getElementById('drill-typing-toggle').checked=true;switchTab('drill')});
  await p.fill('#drill-type-input','틀린말');await p.press('#drill-type-input','Enter');
  const typed=await sent('#drill-feedback .ai-chip');
  assert.match(typed,/学生写的：틀린말/);assert.ok(!/\n1\. /.test(typed));assert.match(typed,/我为什么会写错/);
  await p.keyboard.press('Enter');assert.equal(await p.locator('#ai-sheet[open]').count(),0,'Enter goes on with the drill');
  await p.evaluate(()=>{switchTab('grammar');for(let i=0;i<30;i++)ClaudeUI.button('x',()=>null)});
  await p.evaluate(()=>{for(let i=0;i<900;i++)ClaudeUI.button('x',()=>null)});await p.waitForTimeout(1200);
  await p.evaluate(()=>openWordDetail(BUILTIN_VOCAB[3].id));await p.locator('#modal-detail .ai-chip').click();await p.waitForSelector('#ai-sheet[open]');
});

test('a card question that failed still carries its card, whatever is asked next',async t=>{
  let n=0;const {p,calls}=await ready(t,()=>++n===1?failure(529,'overloaded_error','x'):text('讲解'));
  await p.evaluate(()=>openWordDetail(BUILTIN_VOCAB[0].id));await p.click('#modal-detail .ai-chip');
  await p.waitForSelector('#ai-sheet [data-ai-act=retry]');await p.locator('#ai-sheet .ai-quick button').first().click();
  await p.waitForSelector('#ai-sheet .ai-reply >> text=讲解');
  assert.match(calls[1].body.messages[0].content,/<词卡>[\s\S]*和近义词有什么区别$/);
  assert.equal(await p.textContent('#ai-sheet .ai-me'),'和近义词有什么区别','the learner sees only the question');
  await ask(p,'再问一句','#ai-sheet');await p.waitForFunction(()=>document.querySelectorAll('#ai-sheet .ai-reply').length===2);
  assert.equal(calls[2].body.messages[2].content,'再问一句');
});

test('a question that was begun is found again, and the list can be used while Claude writes',async t=>{
  const g=gate();let hold=false;const {p,calls}=await ready(t,async()=>{if(hold)await g.wait();return text('答完了。'+'长'.repeat(1500))});
  await p.evaluate(async()=>{for(let i=0;i<55;i++)await Claude.library.put({id:'chat:old'+i,kind:'chat',title:'旧问题'+i,quick:[],system:[],tools:[],labels:{},picks:{},messages:[{role:'user',content:'旧'+i},{role:'assistant',content:[{type:'text',text:'旧答案'+i}]}]})});
  await tab(p,'ask');await p.waitForSelector('[data-ai-act=more-rows]');
  assert.equal(await p.locator('.ai-list>div').count(),40);await p.click('[data-ai-act=more-rows]');
  await p.waitForFunction(()=>document.querySelectorAll('.ai-list>div').length===55);
  await p.fill('.ai-compose textarea','没写完');await p.locator('[data-ai-act=open]').first().click();await p.waitForSelector('text=旧答案');
  await p.click('[data-ai-act=new-chat]');assert.equal(await p.inputValue('.ai-compose textarea'),'没写完');
  hold=true;await p.click('.ai-compose button.solid');await p.waitForSelector('.ai-wait');
  await p.evaluate(()=>window.scrollTo(0,1500));const y=await p.evaluate(()=>scrollY);assert.ok(y>1000);
  while(!calls.length)await p.waitForTimeout(50);
  g.open();await p.waitForSelector('text=答完了',{state:'attached'});await p.waitForTimeout(200);assert.ok(await p.evaluate(()=>scrollY)>=y,'reading the list is not interrupted');
  const row=p.locator('.ai-list [data-ai-act=delete]').nth(25);await row.click();const before=await p.evaluate(()=>scrollY);assert.ok(before>1000);await row.click();
  await p.waitForFunction(()=>document.querySelectorAll('.ai-list>div').length===55);
  assert.ok(Math.abs(await p.evaluate(()=>scrollY)-before)<120,'deleting keeps the place');
});

test('word buttons keep working after many other lists, also for words without Chinese characters',async t=>{
  const {p}=await ready(t,()=>({stop:'end_turn',content:[{type:'text',text:'好'}]}));
  await p.evaluate(()=>Claude.library.put({id:'chat:w',kind:'chat',title:'x',quick:[],system:[],tools:[],labels:{},picks:{},messages:[{role:'user',content:'x'},{role:'assistant',content:[{type:'tool_use',id:'t',name:'offer_words',input:{words:[{ko:'케이티엑스',pos:'noun',zh:'KTX（高铁）'}]}}]}]}));
  await p.evaluate(()=>Claude.library.put({id:'page_x',kind:'page',title:'页',summary:'',words:[{ko:'가',zh:'x'}],grammar:[],tips:[],unreadable:''}));
  await tab(p,'ask');await p.click('[data-ai-act=open]');await p.waitForSelector('[data-ai-act=save-word]');
  await tab(p,'photo');await p.click('[data-ai-act=open]');
  for(let i=0;i<8;i++)await p.evaluate(()=>{for(let i=0;i<50;i++){switchTab('claude')}});
  await p.waitForTimeout(1300);
  await tab(p,'ask');await p.click('[data-ai-act=save-word]');await p.waitForSelector('text=已在词包');
  assert.equal(await p.evaluate(()=>state.customWords.length),1);
});

test('mistakes in textbook lessons are known to the teacher',async t=>{
  const {p}=await ready(t,()=>text('好'));
  const told=await p.evaluate(()=>{
    const before=[ClaudeTasks.record('grammar_mistakes'),ClaudeTasks.record('reading_mistakes')];
    Books.submit('Y21-02g0',1);const read=[...Books.units.values()].flatMap(u=>LessonPractice.ids(u,'reading')).find(id=>Books.exercise(id)?.questions);Books.submit(read,1);
    return [...before,ClaudeTasks.record('grammar_mistakes'),ClaudeTasks.record('reading_mistakes')];
  });
  assert.match(told[0],/没有/);assert.match(told[1],/没有/);assert.match(told[2],/-아\/어 보이다/);assert.match(told[3],/教材精读：1 篇/);
});
