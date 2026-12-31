'use strict';
// The page for the browser tests of the AI teacher: a fake microphone, a stand-in Google
// login, and a stand-in OpenAI, which the browser takes for api.openai.com.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{start}=require('./ai-fake.cjs'),claudeFake=require('./claude-fake.cjs'),{google,serve}=require('./google-fake.cjs');
const base=path.resolve(__dirname,'..'),shots=process.env.HANTEUM_SCREEN_DIR,PASS='correct horse battery 9',KEY='sk-proj-'+'a1B2'.repeat(12);
const words=b=>b.input.flatMap(x=>typeof x.content==='string'?x.content:x.content.map(c=>c.text||'')).join('\n'),inside=b=>JSON.parse(words(b).match(/<material>\n([\s\S]*?)\n<\/material>/)[1]);
const fresh=(n,target)=>({target,kind:'blank',passage:'',stem:`내일은 바쁘(    ) 모레 만나요 ${n}.`,mark:'',options:['니까','거나','지만','려고'],key:0,meaning:'聽日忙，不如後日見。',why:['講理由，後面係提議。','唔係二選一。','冇轉折。','唔係打算。']});
const answers={
  key:KEY,check:()=>({word:'ready'}),heard:'비가 오는데 우산이 없어요.',
  text:b=>words(b).includes('which they can already read')?'你以為 **아서** 就得。\n\n- 睇「-(으)니까」\n- 비가 오니까 우산을 가져가세요.\n\n<img src=x onerror=alert(1)>':'「은/는」係主題，「이/가」係主語。見 [TOPIK](https://www.topik.go.kr/x?utm_source=openai)。',
  sentence:b=>({verdict:'wrong',used:true,corrected:'비가 오니까 우산을 가져가세요.',meaning:'落雨，帶遮啦。',fixes:[{said:'와서',better:'오니까',kind:'ending',why:'後面係請求，要用 -(으)니까。'},{said:'冇講過',better:'x',kind:'word',why:'x'}],natural:'비 오니까 우산 챙겨 가세요.',note:'-아/어서 後面唔接命令。',next:'同事想出去食飯，但外面好凍。'}),
  read:()=>({found:true,gist:'一則通知。',level:3,sentences:[{ko:'도서관은 월요일에 쉽니다.',meaning:'圖書館星期一休息。',note:''},{ko:'헛소문입니다.',meaning:'x',note:''}],words:[{form:'도서관은',base:'도서관',pos:'noun',zh:'图书馆',hanja:'圖書館',note:''},{form:'쉽니다',base:'꽉쉬다다',pos:'verb',zh:'测试词',hanja:'',note:''}],grammar:[{form:'-에',text:'월요일에',meaning:'時間'}],questions:[{ask:'언제 쉽니까?',answer:'월요일'}]}),
  quiz:b=>({questions:inside(b).targets.slice(0,3).map((t,i)=>fresh(i+1,t.id))}),
  quiz_check:b=>({answers:inside(b).map(q=>({n:q.n,choice:q.options.indexOf('니까'),rival:-1,faulty:false}))}),
  quiz_why:b=>({checks:inside(b).map(q=>({n:q.n,wrong:[],meaning:true}))}),
  story:b=>{const w=inside(b).words;return {title:'우산 이야기',lines:[{who:'f',ko:'지금 밖에 비가 와요?',meaning:'出面落緊雨？'},{who:'m',ko:'네, 많이 와요. 우산 있어요?',meaning:'係，好大雨。有冇遮？'},{who:'f',ko:'없어요. 같이 '+w[0].word.slice(0,-1)+'요.',meaning:'冇，一齊啦。'},{who:'m',ko:'좋아요. 역까지 같이 가요.',meaning:'好，一齊行去車站。'}],
    words:w.slice(0,2).map((x,i)=>({id:x.id,form:i?'冇呢個':w[0].word.slice(0,-1)})),questions:[{stem:'여자는 무엇이 없습니까?',meaning:'女人冇咩？',options:['우산','가방','시계','모자'],key:0,why:['佢話冇遮。','冇提。','冇提。','冇提。']},{stem:'두 사람은 어디로 갑니까?',meaning:'去邊？',options:['역','집','학교','회사'],key:0,why:['去車站。','冇提。','冇提。','冇提。']}]};},
  story_check:b=>({answers:inside(b).questions.map(q=>({n:q.n,choice:Math.max(q.options.indexOf('우산'),q.options.indexOf('역')),rival:-1,faulty:false})),repairs:[]}),
  oral:()=>({good:['講得清楚'],fixes:[{said:'우산이 없어요',better:'우산을 안 가져왔어요',why:'更自然'}],level:'用 -요 啱。',phrases:[{ko:'포장해 주세요.',meaning:'外賣唔該。'}],next:'練理由。'}),
  coach:b=>({verdict:'助詞穩，連接詞尾常錯。',causes:[{title:'理由嘅詞尾',evidence:'錯 1 次',fix:'每日造一句',ids:[inside(b).grammar_wrong[0].id,'zz9']}],week:[{day:1,tasks:[{type:'words',id:'',why:'到期'},{type:'sentence',id:inside(b).grammar_wrong[0].id,why:'鞏固'},{type:'rest',id:'',why:''}]}],caution:'題數少。'}),
  essay:b=>({criteria:inside(b).rubric.map(r=>({score:r.maximum-1,reason:'理由'})),task:[{point:'㉠',done:true,note:'有'}],good:['好'],fixes:[{said:'못 갑니다',better:'참석하기 어렵습니다',kind:'word',why:'較正式'}],upgrade:[],revised:'㉠ 참석하기 어렵습니다\n㉡ 변경해 주실 수 있을까요',next:'練請求句'}),
  speech:()=>({usable:true,heard:'이르미 뭐예요',clarity:'clear',good:'連音啱。',points:[],rhythm:'句尾上揚。',drill:'이름이 뭐예요?'}),
  // The learner says one sentence as soon as the microphone is heard.
  event:(e,ws)=>{
    if(e.type!=='input_audio_buffer.append'||ws.heard)return false;
    ws.heard=true;ws.send({type:'input_audio_buffer.committed',item_id:'u1'});ws.send({type:'conversation.item.input_audio_transcription.completed',item_id:'u1',transcript:'우산이 없어요.',usage:{seconds:1}});return true;
  },
};
// Claude gets its own answers, so that a test can tell the two teachers apart.
const CLAUDE='sk-ant-api03-'+'c3D4'.repeat(12);
async function site(t,claude=null){
  const types={html:'text/html',js:'text/javascript',css:'text/css',mp3:'audio/mpeg',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'};
  const g=google(),server=http.createServer(async(req,res)=>{
    if(await serve(g,req,res))return;
    const file=new URL(req.url,'http://x').pathname.replace(/^\/hanteum\//,'')||'index.html',type=types[file.split('.').pop()];
    if(!type||file.includes('..')||!fs.existsSync(path.join(base,file)))return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':type});res.end(fs.readFileSync(path.join(base,file)));
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
  const origin='http://localhost:'+server.address().port,s=await start({...answers},{tls:true,origin});t.after(()=>s.close());
  const c2=claude&&await claudeFake.start({key:CLAUDE,...claude},{tls:true});if(c2)t.after(()=>c2.close());
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--proxy-server=direct://','--host-resolver-rules=MAP api.openai.com:443 127.0.0.1:'+s.port+(c2?', MAP api.anthropic.com:443 127.0.0.1:'+c2.port:''),'--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
  t.after(()=>browser.close());
  async function device(more={}){
    const c=await browser.newContext({ignoreHTTPSErrors:true,serviceWorkers:'block',viewport:{width:390,height:844},permissions:['microphone'],reducedMotion:'reduce',deviceScaleFactor:shots?2:1,...more}),p=await c.newPage(),errors=[];
    p.setDefaultTimeout(12000);p.setDefaultNavigationTimeout(45000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>{errors.push('dialog '+d.message());d.dismiss();});
    p.on('console',m=>{if(/Content Security/.test(m.text()))errors.push(m.text().slice(0,200));});
    const cdp=await c.newCDPSession(p);await cdp.send('WebAuthn.enable');
    const {authenticatorId}=await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',ctap2Version:'ctap2_1',hasPrf:true,defaultBackupEligibility:true,transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
    await p.goto(origin+'/hanteum/');await p.waitForSelector('.dy-tasks');
    t.after(()=>assert.deepEqual(errors,[]));
    return {c,p,cdp,authenticatorId,errors,shot:async n=>{if(shots)await p.screenshot({path:path.join(shots,n+'.png'),fullPage:!p.isDialog});}};
  }
  return {s,g,claude:c2,device,origin};
}
/** Presses a button of the AI teacher. Its tools stand on the front page, one step back. */
async function press(p,text){
  const on=()=>p.locator('#panel-ai button:visible',{hasText:text}).first();
  if(text==='提问')return p.evaluate(()=>AiUI.open('ask'));
  if(!await on().count())await p.evaluate(()=>AiUI.open('ask'));
  await on().click();
}
const login=p=>p.locator('.ai-login .solid').first().click();
/** An answer written for a request to OpenAI, given to one for Claude. */
const asClaude=f=>b=>f({input:b.messages});
/** Logs in with Google and, the first time, gives the account its OpenAI key. */
async function signIn(p){await p.evaluate(()=>AiUI.open('ask'));await p.locator('.ai-google:enabled').click();}
async function register(p){
  await signIn(p);
  await p.waitForSelector('#ai-key');await p.fill('#ai-key',KEY);await login(p);await p.waitForSelector('#ai-about');
}

module.exports={asClaude,base,shots,PASS,KEY,CLAUDE,answers,words,inside,site,press,login,signIn,register};
