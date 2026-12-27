'use strict';
// The second teacher against a stand-in for Anthropic: the form of a request, prices, faults.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),test=require('node:test');
globalThis.AnthropicSDK=(0,eval)(fs.readFileSync(path.join(__dirname,'..','vendor','anthropic.js'),'utf8')+';AnthropicSDK');
const T=require('../ai-teach.js'),{Claude,cost,plain}=require('../ai-claude.js'),{start}=require('./claude-fake.cjs');
const run=(name,script,work)=>test(name,{timeout:20000},async()=>{
  const s=await start({key:'sk-ant-test',...script}),money={total:0};
  const ai=new Claude({base:s.base,key:()=>'sk-ant-test',spend:{async open(){},async add(k,n){assert.ok(Number.isFinite(n)&&n>=0);money.total+=n;}}});
  try{await work({...s,ai,money,ask:(o={})=>ai.respond({kind:'ask',input:T.talk({kind:'ask',lang:'yue',messages:[{role:'user',text:'x'}],...o}),...o,search:o.search?T.SOURCES:undefined})});}finally{s.close();}
});
const code=async p=>{try{await p;}catch(e){return e.code;}return 'none';};

run('a question goes to Claude Opus 5.6 at full strength and streams back',{text:()=>'「-는데」係背景。'.repeat(9)},async s=>{
  let heard='';const r=await s.ask({context:'x',about:'dramas',search:true,onText:t=>{heard+=t;}}),{body,key,beta}=s.seen[0];
  assert.equal(heard,'「-는데」係背景。'.repeat(9));assert.equal(r.text,heard);assert.deepEqual(r.links,[{url:'https://www.topik.go.kr/y',title:'TOPIK'}]);
  assert.equal(key,'sk-ant-test');assert.equal(body.model,'claude-opus-5-6');assert.deepEqual(body.output_config,{effort:'max'});assert.equal(body.max_tokens,128000);assert.equal(body.stream,true);
  assert.match(body.system,/private Korean teacher/);assert.ok(body.messages.every(m=>m.role==='user'));assert.equal(body.fallbacks,'default');assert.match(beta,/server-side-fallback-2026-07-01/);
  assert.equal(body.tools[0].type,'web_search_20260318');assert.ok(body.tools[0].allowed_domains.includes('korean.go.kr'));
  for(const k of ['temperature','top_p','thinking','tool_choice'])assert.ok(!(k in body),k);
  assert.ok(Math.abs(s.money.total-(1000*4+500*20)/1e6-0.02)<1e-9,'tokens and two searches');
});
run('the optional Sonnet model uses standard messages and its own rates',{text:()=>'안녕하세요'},async s=>{
  s.ai.sonnet=true;
  const r=await s.ask({search:true}),{body,beta}=s.seen[0];
  assert.equal(body.model,'claude-sonnet-4-6');assert.equal(r.model,body.model);
  assert.equal(body.output_config.effort,'high');assert.equal(body.max_tokens,64000);
  assert.ok(!body.fallbacks&&!String(beta).includes('server-side-fallback'));
  assert.equal(body.tools[0].type,'web_search_20250305');
  assert.ok(Math.abs(s.money.total-(1000*3+500*15)/1e6-0.02)<1e-9);
});
run('forms carry no limits that Claude does not know, and are checked here all the same',{essay:()=>({criteria:[{score:99,reason:''}],task:[],good:[],fixes:[],upgrade:[],revised:'r',next:''})},async s=>{
  const r=await T.job(s.ai,{kind:'essay',lang:'yue',context:{answer:['글'],rubric:[{maximum:30}]}});assert.equal(r.criteria[0].score,30);
  const sent=JSON.stringify(s.seen[0].body.output_config.format);assert.ok(!/"(minimum|maximum|minItems|maxItems)"/.test(sent));assert.match(sent,/from 0 to 26/);assert.equal(s.seen[0].body.output_config.format.type,'json_schema');
  for(const {schema} of Object.values(T.JOBS))assert.ok(!/"(minimum|maximum|minItems|maxItems)":/.test(JSON.stringify(plain(schema))));
});
run('a picture is sent as a picture, a recording is not Claude’s work',{scan:()=>({found:true,parts:['한국어를 공부한다.'],unsure:['공부','없는 말']})},async s=>{
  const r=await T.job(s.ai,{kind:'scan',lang:'yue',images:['data:image/jpeg;base64,AAAA','data:image/png;base64,BBBB'],context:{blanks:2}});
  assert.deepEqual(r.parts,['한국어를 공부한다.','']);assert.deepEqual(r.unsure,['공부']);
  assert.deepEqual(s.seen[0].body.messages[0].content.slice(1).map(c=>[c.type,c.source.media_type,c.source.data]),[['image','image/jpeg','AAAA'],['image','image/png','BBBB']]);
  assert.equal(await code(T.job(s.ai,{kind:'speech',lang:'yue',sound:'data:audio/wav;base64,AAAA',context:{target:'x'}})),'need_openai');
});
run('every refusal gets its own word',{},async s=>{
  const cases=[[401,'authentication_error','invalid x-api-key','claude_key'],[400,'invalid_request_error','Your credit balance is too low to access the Anthropic API.','claude_quota'],[402,'billing_error','x','claude_quota'],[403,'permission_error','Not available in your region','claude_region'],[404,'not_found_error','model: claude-opus-5-6','claude_model'],[413,'request_too_large','too large','openai_too_long']];
  for(const [status,type,message,word] of cases){s.script.text=()=>({status,type,message});assert.equal(await code(s.ask()),word,word);}
  assert.equal(s.money.total,0,'a request that was turned away costs nothing');
  s.script.text=()=>({stop:'refusal'});assert.equal(await code(s.ask()),'claude_refused');s.script.text=()=>({stop:'max_tokens',text:'half'});assert.equal(await code(s.ask()),'claude_cut');
  assert.equal(await code(s.ask({resume:true})),'openai_gone','an answer cannot be picked up later');
});
run('a form that failed is asked for once more, and a broken line is told apart from a refusal',{},async s=>{
  let n=0;s.script.sentence=()=>n++?{verdict:'right',used:true,corrected:'가요.',meaning:'',fixes:[],natural:'',note:'',next:''}:{stop:'schema_enforcement_failed',text:'{"ver'};
  assert.equal((await T.job(s.ai,{kind:'sentence',lang:'yue',context:{sentence:'가요.'}})).verdict,'right');assert.equal(n,2);
  s.script.text=()=>({cut:true,stop:'x',text:'half an answer'});assert.equal(await code(s.ask()),'claude_lost');assert.ok(s.money.total>0,'what was already used is counted');
  const stop=new AbortController();s.script.text=()=>new Promise(()=>{});const p=code(s.ask({signal:stop.signal}));setTimeout(()=>stop.abort(),80);assert.equal(await p,'stopped');
});
test('a house that cannot be reached is told apart from a line that broke',{timeout:20000},async()=>{
  const s=await start();s.close();let spent=0;
  const ai=new Claude({base:s.base,key:()=>'sk-ant-test',spend:{async open(){},async add(){spent++;}}});
  assert.equal(await code(ai.respond({kind:'x',input:[{role:'user',content:'x'}]})),'claude_down');assert.equal(spent,0);
});
test('the price list',()=>{assert.equal(cost({input_tokens:1e6}),4);assert.equal(cost({output_tokens:1e6}),20);assert.equal(cost({cache_read_input_tokens:1e6}),0.2);assert.equal(cost(null),0);});
