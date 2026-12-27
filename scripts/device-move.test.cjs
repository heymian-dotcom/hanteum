'use strict';
// Two isolated browsers, synthetic credentials and local API simulators only.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {site,register,KEY,CLAUDE,PASS}=require('./ai-site.cjs');
const {setup,webkit}=require('./study-context.cjs');
const NEW='on this phone 2026',phone={isMobile:true,hasTouch:true,userAgent:'iPhone',viewport:{width:390,height:844}};
const note=(p,part)=>p.waitForFunction(x=>document.querySelector('#mv-note')?.textContent.includes(x),part);
const shot=async(p,n)=>{
  assert.ok(await p.evaluate(()=>{
    const d=document.querySelector('#mv-modal .ai-dialog-body');
    return document.documentElement.scrollWidth<=innerWidth&&(!d||d.scrollWidth<=d.clientWidth+1);
  }));
  if(process.env.HANTEUM_SCREEN_DIR)await p.screenshot({path:process.env.HANTEUM_SCREEN_DIR+'/'+n+'.png',animations:'disabled'});
};
async function open(p,role){
  await p.evaluate(()=>{
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.pasted=text;}}});
  });
  await p.click('#btn-settings');await p.click('#device-transfer');await p.click('#mv-'+role);
}
async function copy(p){
  await p.click('#mv-copy');await note(p,'已复制');
  return p.evaluate(()=>window.pasted);
}
async function start(p){
  await open(p,'new');
  const code=await copy(p);
  assert.ok(code.startsWith('HANTEUM-PAIR-1.')&&code.length<150);
  return code;
}
async function address(p,code){
  await open(p,'old');
  await p.fill('#mv-invite',code);await p.waitForSelector('.mv-mark');
  assert.ok(await p.isDisabled('#mv-authorize'));await p.check('#mv-trust');
}
async function send(p,password){
  await p.fill('#mv-password',password);await p.click('#mv-authorize');await p.waitForSelector('#mv-share');
  const code=await copy(p);
  assert.ok(code.startsWith('HANTEUM-MOVE-1.'));
  assert.ok(![KEY,CLAUDE,PASS,NEW,'수업','hanteum','private_marker'].some(x=>code.includes(x)));
  return code;
}
async function preview(p,code){
  await p.fill('#mv-reply',code);await p.click('#mv-read');
}
async function receive(p){
  await p.fill('#mv-pass',NEW);await p.fill('#mv-again',NEW);await p.click('#mv-confirm');
  await p.waitForFunction(()=>PhoneAI.active()&&AI.on()&&activeTab==='study');
  assert.ok(await p.evaluate(()=>StudyTransfer.first()));
  const stored=await p.evaluate(()=>JSON.stringify(localStorage)+JSON.stringify(sessionStorage));
  assert.ok(![KEY,CLAUDE,PASS,NEW,'HANTEUM-MOVE-1.','HANTEUM-PAIR-1.'].some(x=>stored.includes(x)));
}
test('authorised original account provisions both teachers and current progress to one iPhone without WebAuthn',{timeout:180000},async t=>{
  const {device,s,claude}=await site(t,{text:()=>'Claude 睇語境。'});
  const {p:a}=await device(),{p:b}=await device(phone);
  await a.evaluate(()=>{
    const at=Date.now();
    const save=(name,x)=>localStorage.setItem('hanteum_'+name,JSON.stringify(x));
    save('writing_pbt_v1',{set:0,q:51,drafts:{0:{51:['가요','와요'],54:['먼저']}},
      history:[{set:0,at,answers:{53:['설명이다.']},scores:{53:[7,5,10]},paper:false,exam:false,privateNote:'private_marker'}],exam:null});
    save('pbt_v1',{practice:{1:false,2:true},history:[{kind:'listening',atTime:at,answers:{1:0},flags:{1:true},plays:{},timeout:false}],active:{kind:'reading',end:at+3600000}});
    save('speaking_v1',{index:4,attempts:{2:3,4:1}});
    save('papers_v1',{'96th':['1'.repeat(50),'4'.repeat(50),'56']});
    save('papers_v1_draft',{'102nd':['123','441','']});
  });
  await a.reload();await a.waitForSelector('.dy-tasks');
  await register(a);await a.click('[data-key=claude]');await a.fill('#ai-key-claude',CLAUDE);await a.click('.ai-dialog .solid');
  await a.waitForSelector('#ai-main');
  await a.click('.ph-model summary');await a.selectOption('#ai-claude-model','sonnet');await a.selectOption('#ai-gpt-model','mini');
  const first=await a.evaluate(async()=>{
    const id=allWords()[0].id;
    state.progress[id]={...UNSEEN_WORD,status:'known',updatedAt:Date.now(),reps:6};
    state.settings.dailyGoal=40;state.stats.todayCount=24;
    Books.draft(Books.units.get('Y12-17'),'수업 후에 같이 산책할까요?');
    Books.follow(Books.units.get('Y62-18'),'write');
    await AI.records.set('profile','profile','',{text:'private_marker'});
    AI.spend.limit(3);saveState();switchTab('home');AI.lock.shut();return id;
  });
  await b.addInitScript(()=>Object.defineProperty(navigator,'credentials',{value:null}));
  const second=await b.evaluate(()=>{
    localStorage.setItem('hanteum_writing_pbt_v1',JSON.stringify({set:0,q:51,drafts:{0:{54:['새 글']}},history:[],exam:null}));
    localStorage.setItem('hanteum_speaking_v1',JSON.stringify({index:2,attempts:{2:5}}));
    const id=allWords()[1].id;state.progress[id]={...UNSEEN_WORD,reps:3,updatedAt:Date.now()};
    saveState();return id;
  });
  const code=await start(b);await shot(b,'new-phone');
  const before=[s.asked(),claude.seen.length];
  await address(a,code);assert.equal(await a.innerText('.mv-mark b'),await b.innerText('.mv-mark b'));
  await shot(a,'old-phone');
  await a.fill('#mv-password','a wrong password');await a.click('#mv-authorize');await note(a,'密码不对');
  assert.equal(await a.locator('#mv-copy').count(),0);
  const bundle=await send(a,PASS);
  await shot(a,'old-finished');
  await b.reload();assert.equal(await start(b),code);
  await preview(b,bundle.slice(0,-11));await note(b,'不完整');
  assert.deepEqual(await b.evaluate(()=>[AI.known(),state.stats.todayCount]),[false,0]);
  await preview(b,bundle);await b.waitForSelector('#mv-confirm');
  assert.match(await b.innerText('#mv-view'),/OpenAI ＋ Claude/);
  assert.equal(await a.innerText('.mv-mark b'),await b.innerText('.mv-mark b'));
  await shot(b,'combined');
  await b.fill('#mv-pass',NEW);await b.fill('#mv-again','wrong');await b.click('#mv-confirm');await note(b,'不同');
  await receive(b);
  assert.deepEqual([s.asked(),claude.seen.length],before);
  const result=await b.evaluate(async([one,two])=>[AI.pair(),AI.lock.state(),AI.spend.totals().dayLimit,state.progress[one].reps,state.progress[two].reps,
    state.stats.todayCount,state.settings.dailyGoal,Daily.today().book,JSON.stringify(state.bookStudy).includes('산책'),(await AI.records.list()).length,AI.main('read'),AI.main('word')],[first,second]);
  assert.deepEqual(result,[true,'new',3,6,3,24,40,'Y62-18',true,0,'claude','gpt']);
  const practice=await b.evaluate(()=>{
    const x=StudyTransfer.practice();
    return [x.writing.drafts[0][51],x.writing.drafts[0][54],x.writing.history[0].scores[53],Writing.summary().completed,
      Exam.misses(),Exam.active(),x.exam.history[0].kind,Speaking.summary().count,x.speaking.attempts[2],
      x.papers.saved['96th'][2],x.papers.drafts['102nd'][0],JSON.stringify(x).includes('private_marker')];
  });
  assert.deepEqual(practice,[['가요','와요'],['새 글'],[7,5,10],1,1,'','listening','2 / 42',5,'56','123',false]);
  await b.click('.wd-actions [data-ai-word]');await b.selectOption('[data-teacher]','claude');await b.click('.ai-dialog [data-hint="0"]');await b.waitForSelector('.ai-it .ai-by');
  assert.equal(await b.innerText('.ai-it .ai-by'),'Claude');assert.equal(s.asked(),before[0]);
  await b.click('[data-close]');await b.click('.wd-actions [data-ai-word]');await b.click('.ai-dialog [data-hint="4"]');await b.waitForSelector('.ai-it .ai-by');
  assert.equal(await b.innerText('.ai-it .ai-by'),'GPT');
  assert.equal(claude.seen.at(-1).body.model,'claude-sonnet-4-6');
  const lastGPT=s.seen.filter(x=>x.body).at(-1).body;
  assert.equal(lastGPT.model,'gpt-5-mini');assert.match(JSON.stringify(lastGPT.input),/Wait for their choice/);
  assert.ok(s.seen.every(x=>!x.auth||x.auth==='Bearer '+KEY)&&claude.seen.every(x=>x.key===CLAUDE));
  await b.click('[data-close]');await b.evaluate(()=>{PhoneAI.shut();AiUI.open('account');});
  await b.fill('#ph-unlock',NEW);await b.click('.ph-form .solid');await b.waitForSelector('#ai-main');
  assert.equal(await b.inputValue('#ai-about'),'');
  await open(b,'new');assert.match(await b.innerText('#mv-view'),/不会覆盖/);await b.click('#mv-close');
  await b.evaluate(()=>{AI.removePhone();switchTab('study');});
  const other=await start(b);assert.notEqual(other,code);await preview(b,bundle);await note(b,'配对不符');
  assert.ok(await a.evaluate(()=>AI.pair()&&AI.lock.state()==='open'&&state.stats.todayCount===24));
});

if(process.env.HANTEUM_WEBKIT)test('WebKit iPhones: local enrolment, add a second provider, share a file, expire, revoke and safely fail when storage is full',{timeout:180000},async t=>{
  const a=await setup(t,webkit),errors=[];
  const c=await a.context().browser().newContext({...phone,timezoneId:'Asia/Hong_Kong'});t.after(()=>c.close());
  const b=await c.newPage();b.setDefaultTimeout(16000);b.setDefaultNavigationTimeout(60000);
  b.on('pageerror',e=>errors.push(e.message));
  await b.clock.setFixedTime(new Date('2026-12-21T09:00:00+08:00'));
  await b.goto(a.url());
  await a.evaluate(()=>{
    AiOpenAI.OpenAI.prototype.list=async()=>['gpt-5-mini'];
    AiOpenAI.OpenAI.prototype.respond=AiClaude.Claude.prototype.respond=async()=>({text:'ready'});
    AiUI.open('phone');
  });
  await a.selectOption('#ph-teacher','claude');await a.selectOption('#ph-sonnet','sonnet');await a.fill('#ph-pass',PASS);await a.fill('#ph-repeat',PASS);
  await a.fill('#ph-key',CLAUDE);await a.click('#ph-enable');
  await a.waitForSelector('.wd-actions [data-ai-word]');
  assert.deepEqual(await a.evaluate(()=>[AI.has('gpt'),AI.has('claude')]),[false,true]);
  await a.evaluate(()=>AiUI.open('account'));await a.click('[data-key=gpt]');
  await a.fill('#ph-current',PASS);await a.fill('#ai-key',KEY);await a.selectOption('#ph-replace','mini');
  await a.click('.ai-dialog .solid');await a.waitForSelector('#ai-main');
  await a.selectOption('#ai-main','claude');await a.uncheck('#ai-both');await a.uncheck('#ai-substitute');
  await a.evaluate(()=>{
    Object.defineProperty(navigator,'canShare',{value:()=>true});
    Object.defineProperty(navigator,'share',{value:async({files})=>{window.shared=await files[0].text();}});
    StudyTransfer.persist(StudyTransfer.snapshot(),{speaking:{index:1,attempts:{1:2}}});
    state.stats.todayCount=14;saveState();switchTab('study');PhoneAI.shut();
  });
  const first=await start(b);
  await b.click('#mv-reset');await b.click('#mv-new');const next=await copy(b);assert.notEqual(first,next);
  await address(a,next);await send(a,PASS);await a.click('#mv-share');await a.waitForFunction(()=>!!window.shared);
  const bundle=await a.evaluate(()=>window.shared);
  await b.setInputFiles('#mv-input',{name:'move.txt',mimeType:'text/plain',buffer:Buffer.from(bundle)});
  await b.waitForSelector('#mv-confirm');await shot(b,'webkit-receive');
  await b.clock.setFixedTime(new Date('2026-12-21T09:16:00+08:00'));
  await b.waitForSelector('#mv-again.ac-btn');await b.click('#mv-again.ac-btn');await b.click('#mv-new');
  const newest=await copy(b);assert.notEqual(newest,next);
  await preview(b,bundle);await note(b,'配对不符');
  await a.clock.setFixedTime(new Date('2026-12-21T09:16:00+08:00'));
  await a.click('#mv-close');await address(a,newest);const packet=await send(a,PASS);
  await preview(b,packet);await b.waitForSelector('#mv-confirm');
  await b.evaluate(()=>{window.saveReal=persistLocalState;persistLocalState=()=>false;});
  await b.fill('#mv-pass',NEW);await b.fill('#mv-again',NEW);await b.click('#mv-confirm');await note(b,'未能保存');await b.waitForSelector('#mv-restart');await note(b,'已作废');
  assert.deepEqual(await b.evaluate(()=>[PhoneAI.exists(),state.stats.todayCount,Speaking.summary().count,localStorage.getItem('hanteum_speaking_v1')]),[false,0,'0 / 42',null]);
  await b.evaluate(()=>{persistLocalState=window.saveReal;});
  await b.click('#mv-close');await a.click('#mv-close');
  const final=await start(b);await address(a,final);await a.uncheck('#mv-practice');const last=await send(a,PASS);
  await b.setInputFiles('#mv-input',{name:'phone.txt',mimeType:'text/plain',buffer:Buffer.from(last)});
  await b.waitForSelector('#mv-confirm');await receive(b);
  assert.deepEqual(await b.evaluate(()=>[AI.pair(),AI.main(),AI.choice().both,AI.choice().substitute,AI.textModel(),AI.choice().sonnet,state.stats.todayCount]),[true,'claude',false,false,'gpt-5-mini',true,14]);
  assert.equal(await b.evaluate(()=>Speaking.summary().count),'0 / 42');
  assert.deepEqual(errors,[]);
});
