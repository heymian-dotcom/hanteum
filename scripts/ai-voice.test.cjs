'use strict';
// Natural speech in the browser: made once, kept, and never in the way of the built-in recordings.
const assert=require('node:assert/strict'),path=require('node:path'),{test}=require('node:test');
const {site,register,shots}=require('./ai-site.cjs');

test('texts are read once in the natural voice and then kept, with the built-in recordings behind',{timeout:90000},async t=>{
  const {s,g,device}=await site(t),{p,shot}=await device();
  // Notes which file plays: own speech is an MP3 blob, the silence that unlocks the player is a WAV.
  await p.addInitScript(()=>{
    window.heard=[];const kinds=new Map(),make=URL.createObjectURL,play=HTMLMediaElement.prototype.play;
    URL.createObjectURL=b=>{const u=make.call(URL,b);kinds.set(u,b.type);return u;};
    HTMLMediaElement.prototype.play=function(){const k=kinds.get(this.src);if(k!=='audio/wav')heard.push(k==='audio/mpeg'?'own':this.src.replace(/.*\/audio\//,''));return play.call(this);};
  });
  await p.reload();await p.waitForSelector('.dy-tasks');
  const made=()=>s.seen.filter(x=>x.event?.type==='response.create').map(x=>JSON.parse(x.event.response.input[0].content[0].text)),voices=()=>s.seen.filter(x=>x.event?.type==='session.update').map(x=>x.event.session.audio.output.voice);
  const say=(lines,o)=>p.evaluate(async([lines,o])=>{heard.length=0;const ok=await KoreanAudio.play(lines,o);return [ok,...heard];},[lines,o]);
  const A='이 운동화, 한 치수 큰 것도 있나요?',B='같은 색은 없고 흰색만 남았는데 한번 신어 보시겠어요?',OWN='이 문장은 내장 녹음에 없어요.';

  // A visitor hears the built-in recording, and nothing is asked of OpenAI.
  assert.match((await say([['f',A]],{rate:1.5}))[1],/\.mp3$/);assert.equal(s.seen.length,0);
  await register(p);
  assert.deepEqual(await say([['f',A],['m',B]],{rate:1.5}),[true,'own','own']);assert.deepEqual(made().map(x=>x.text),[A,B]);assert.deepEqual(voices(),['marin','cedar']);
  assert.deepEqual(await say([['f',A],['m',B]],{rate:1.5}),[true,'own','own']);assert.equal(made().length,2,'the second time costs nothing');
  // A text without a recording had only the voice of the device before. A card brings its pronunciation.
  assert.deepEqual(await say([['f',OWN]],{rate:1.5}),[true,'own']);
  const card=await p.evaluate(()=>allWords().find(w=>w.pron&&!w.homonym&&w.pron.replace(/[[\]ː]/g,'')!==w.ko&&!/[/\d]/.test(w.pron)&&KoreanAudio.has(w.ko)&&w.ko.length<6).ko);
  await say([['f',card]]);assert.equal(made().at(-1).text,card);assert.ok(made().at(-1).pronunciation);
  // A long passage starts with its first sentences.
  const long=Array.from({length:9},(_,i)=>`${['첫','둘','셋','넷','다섯','여섯','일곱','여덟','아홉'][i]} 번째 문장을 천천히 읽어 봅시다.`).join(' ');
  const before=made().length;assert.equal((await say([['f',long]],{rate:1.5}))[0],true);const parts=made().slice(before).map(x=>x.text);assert.ok(parts.length>1&&parts.every(x=>x.length<=150));assert.equal(parts.join(' '),long);

  // A voice that answers instead of reading is not heard. The built-in recording plays.
  s.script.voice=()=>'네, 있습니다.';const line='밥을 더 주세요.';assert.match((await say([['f',line]],{rate:1.5}))[1],/\.mp3$/);const n=made().length;await say([['f',line]],{rate:1.5});assert.equal(made().length,n,'and it is not paid for again');s.script.voice=null;
  // In a timed paper nothing may have to be made first.
  const w='왼쪽으로 가세요.';assert.match((await say([['f',w]],{natural:'kept',rate:1.5}))[1],/\.mp3$/);assert.equal(made().length,n);assert.deepEqual(await say([['f',A]],{natural:'kept',rate:1.5}),[true,'own']);
  // stop() ends a wait at once.
  let open;s.script.voice=()=>'x';s.script.event=e=>e.type==='response.create'&&!open?(open=true):false;
  assert.equal(await p.evaluate(async()=>{const t=performance.now(),r=KoreanAudio.play([['f','시청에 가나요?']]);setTimeout(()=>KoreanAudio.stop(),300);await r;return performance.now()-t<2000;}),true);s.script.event=null;s.script.voice=null;

  // Settings: another voice, the comparison, and the switch.
  await p.click('#btn-settings');await p.waitForSelector('#av-on');await p.locator('#ai-voice').scrollIntoViewIfNeeded();await p.waitForTimeout(200);
  if(shots)await p.screenshot({path:path.join(shots,'voice-settings.png')});
  await p.evaluate(()=>{heard.length=0;});await p.selectOption('#av-voice','ash');await p.waitForFunction(()=>heard.at(-1)==='own');assert.equal(voices().at(-1),'ash');
  // One choice for everything. In a dialogue the other part keeps a voice of the other sex.
  assert.deepEqual(await p.evaluate(()=>['any','m','f'].map(AiVoice.voiceOf)),['ash','ash','marin']);await p.waitForFunction(()=>/女声 Marin/.test(document.querySelector('#ai-voice').innerText));
  await p.evaluate(()=>AiVoice.choose('marin'));assert.deepEqual(await p.evaluate(()=>['any','m','f'].map(AiVoice.voiceOf)),['marin','cedar','marin']);
  await p.click('[data-try=old]');await p.waitForFunction(()=>/mp3$/.test(heard.at(-1)));await p.selectOption('#av-on','0');await p.click('#btn-close-settings');
  assert.match((await say([['f',A]],{rate:1.5}))[1],/\.mp3$/);await p.evaluate(()=>{const s=document.querySelector('#av-on');s.value='1';s.onchange({target:s});});

  // Logged in, but the keys cannot be fetched: what is kept still plays, the rest is built in, and nothing is asked.
  g.refuse='unavailable';await p.reload();await p.waitForFunction(()=>AiAccount.failure());const count=s.seen.length;
  assert.deepEqual(await say([['m',B]],{rate:1.5}),[true,'own']);assert.match((await say([['f',w]],{rate:1.5}))[1],/\.mp3$/);assert.equal(s.seen.length,count);
});

test('the pronunciation page compares with the voice that is heard',{timeout:45000},async t=>{
  const {s,device}=await site(t),{p}=await device();
  await register(p);await p.evaluate(()=>switchTab('speaking'));
  const url=await p.evaluate(()=>KoreanAudio.url('이름이 뭐예요?'));
  await p.setInputFiles('#sp-file',{name:'a.mp3',mimeType:'audio/mpeg',buffer:require('node:fs').readFileSync(path.join(__dirname,'..',url))});
  await p.waitForSelector('.sp-result');
  const asked=s.seen.filter(x=>x.event?.type==='response.create').map(x=>JSON.parse(x.event.response.input[0].content[0].text));
  assert.equal(asked[0].text,'이름이 뭐예요?');assert.equal(asked[0].pronunciation,'이르미 뭐예요');
  // An answer that never comes leaves the built-in demonstration.
  s.script.event=e=>e.type==='response.create';await p.click('[data-sp=next]');await p.setInputFiles('#sp-file',{name:'a.mp3',mimeType:'audio/mpeg',buffer:require('node:fs').readFileSync(path.join(__dirname,'..',url))});
  await p.waitForSelector('.sp-result [data-sp=reference]');
});
