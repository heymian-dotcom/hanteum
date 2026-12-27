// Natural Korean speech for every "read aloud" button, made with the owner's own OpenAI
// account the first time a text is played and kept on this device. The built-in recordings
// stay as they are: they play for visitors, while the account is locked, without a network
// and whenever a text could not be read faithfully.
window.AiVoice=(()=>{
  'use strict';
  const STORE='hanteum_ai_voice',CACHE='hanteum-ai-voice-v1',MOST=4000;
  const WOMEN={marin:'Marin',coral:'Coral',sage:'Sage',shimmer:'Shimmer'},MEN={cedar:'Cedar',ash:'Ash',echo:'Echo',verse:'Verse'};
  // One voice for everything. Only in a dialogue the other sex needs a second one.
  let prefs={on:true,voice:'marin'};
  try{const x=JSON.parse(localStorage.getItem(STORE)||'{}');prefs={on:x.on!==false,phone:x.phone,voice:x.voice||x.f||'marin'};}catch{}
  const isMan=v=>Object.hasOwn(MEN,v);
  if(!isMan(prefs.voice)&&!Object.hasOwn(WOMEN,prefs.voice))prefs.voice='marin';
  /** 'm' and 'f' are the parts of a dialogue. Everything else is read in the voice that was chosen. */
  const voiceOf=gender=>gender==='m'?isMan(prefs.voice)?prefs.voice:'cedar':gender==='f'?isMan(prefs.voice)?'marin':prefs.voice:prefs.voice;
  const choose=v=>{if(isMan(v)||Object.hasOwn(WOMEN,v))setPref({voice:v});};
  const options=()=>[['女声',WOMEN],['男声',MEN]].map(([sex,map])=>`<optgroup label="${sex}">${Object.entries(map).map(([k,v])=>`<option value="${k}" ${k===prefs.voice?'selected':''}>${v} · ${sex}${k==='marin'||k==='cedar'?'（推荐）':''}</option>`).join('')}</optgroup>`).join('');
  const setPref=c=>{Object.assign(prefs,c);try{localStorage.setItem(STORE,JSON.stringify(prefs));}catch{}};
  const clean=text=>String(text||'').normalize('NFC').replace(/\s+/g,' ').trim();

  // ---------- What is kept ----------
  const flying=new Map(),bad=new Set(),memory=new Map();
  let rest=0,told='';
  /** The standard pronunciation, where all cards with this spelling agree on it. */
  function hint(text){
    const known=[...(Curriculum.bySpell.get(Curriculum.spelling(text))||[]).filter(w=>clean(w.ko)===text).map(w=>w.pron),...speakingLessons.flatMap(g=>g.items).filter(x=>x.ko===text).map(x=>x.pron)]
      .map(p=>String(p||'').replace(/[[\]ː:]/g,'').split('/')[0].trim()).filter(Boolean);
    return new Set(known).size===1&&known[0]!==text?known[0]:'';
  }
  async function address(text,gender){
    // The first word is the version of the way texts are read: change it to have them made again.
    const id=JSON.stringify(['1',AI.MODELS.voice,voiceOf(gender),hint(text),text]),hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id)));
    return new URL('./ai-voice/'+[...hash].slice(0,16).map(b=>b.toString(16).padStart(2,'0')).join('')+'.mp3',location.href).href;
  }
  async function find(url){
    if(memory.has(url))return memory.get(url);
    try{const r=await (await caches.open(CACHE)).match(url);return r?await r.blob():null;}catch{return null;}
  }
  async function keep(url,blob){
    memory.set(url,blob);if(memory.size>60)memory.delete(memory.keys().next().value);
    try{
      const c=await caches.open(CACHE);
      await c.put(url,new Response(blob,{headers:{'Content-Type':'audio/mpeg'}}));
      const all=await c.keys();
      // The oldest come first.
      if(all.length>MOST)await Promise.all(all.slice(0,all.length-MOST+200).map(k=>c.delete(k)));
    }catch{/* A full or private browser: it can still be heard now. */}
  }

  // ---------- For the player in voice.js ----------
  const enabled=()=>PhoneAI.active()?prefs.phone===PhoneAI.scope():prefs.on;
  const on=()=>enabled()&&AI.known();
  const can=()=>on()&&AI.has('gpt')&&navigator.onLine!==false&&Date.now()>rest;
  /** Long passages are read in parts, so that the first one can start early. */
  function parts(value){
    const text=clean(value);
    if(text.length<=150)return text?[text]:[];
    const out=[];
    for(const s of text.match(/[^.?!。？！]+[.?!。？！]*["'”’)]*\s*/g)||[text]){
      if(out.length&&(out.at(-1)+s).length<=150)out[out.length-1]+=s;else out.push(s);
    }
    return out.map(s=>s.trim()).filter(Boolean);
  }
  /** Whether these lines can be played in this voice from beginning to end. `kept`: without making anything. */
  async function ready(lines,kept){
    if(!kept&&can())return true;
    for(const [gender,text] of lines)for(const s of parts(text))if(!await find(await address(s,gender)))return false;
    return true;
  }
  /** One part as an MP3, or null when the built-in recording has to do. */
  async function clip(value,gender='any'){
    const text=clean(value);
    if(!on()||!/[가-힣]/.test(text))return null;
    const url=await address(text,gender),old=await find(url);
    if(old)return old;
    if(!can()||bad.has(url))return null;
    if(!flying.has(url))flying.set(url,AI.aloud({text,hint:hint(text),voice:voiceOf(gender)}).then(async blob=>{await keep(url,blob);return blob;},e=>{
      if(['misread','openai_refused'].includes(e.code))bad.add(url);
      // A fault that would hit the next text as well gives it a rest, and is told once.
      else{
        rest=Date.now()+(['offline','openai_down','openai_busy'].includes(e.code)?30000:600000);
        if(told!==e.code&&e.code!=='signin'){told=e.code;showTinyNotice('AI 自然语音暂时用不到，先用内置录音。'+AI.say(e));}
      }
      return null;
    }).finally(()=>flying.delete(url)));
    return flying.get(url);
  }
  const warm=(text,gender)=>{const [first]=parts(text);if(first&&can())clip(first,gender).catch(()=>{});};
  KoreanAudio.connect({on,ready,parts,clip,warm});
  // Unlocking is the moment to try again.
  AI.onChange(()=>{rest=0;told='';settings();});

  // ---------- Settings ----------
  const TRY={f:'이 운동화, 한 치수 큰 것도 있나요?',m:'같은 색은 없고 흰색만 남았는데 한번 신어 보시겠어요?'};
  async function settings(){
    const el=document.getElementById('ai-voice');
    if(!el)return;
    if(!AI.known()){el.innerHTML=AI.possible?'<b>自然韩语朗读</b><p class="ac-muted">开启「AI 老师」后可以选用 AI 韩语。现在用内置录音。</p>':'';return;}
    let count=0;
    try{count=(await (await caches.open(CACHE)).keys()).length;}catch{}
    el.innerHTML=`<div class="ai-bar"><label class="ai-field">朗读声音<select id="av-on"><option value="1" ${enabled()?'selected':''}>AI 自然韩语</option><option value="0" ${enabled()?'':'selected'}>内置录音</option></select></label>
      <label class="ai-field">用哪把声音<select id="av-voice">${options()}</select></label></div>
      <div class="ac-flex"><button type="button" class="ac-link" data-try="mine">▶ 试听</button><button type="button" class="ac-link" data-try="talk">▶ 试听男女对话</button><button type="button" class="ac-link" data-try="old">▶ 对比内置</button></div>
      <p class="ac-muted">全部朗读和 AI 会话都用这一把。听力对话有男有女时，另一个角色自动用${esc(voiceOf(isMan(prefs.voice)?'f':'m')==='marin'?'女声 Marin':'男声 Cedar')}，不用另外选。</p>
      <p class="ac-muted">第一次播放要等一会，平均每句不到 1 美分。之后存在这台设备，马上播，离线也能听。已存 ${count} 段。${AI.has('gpt')?'':AI.on()?'没有 OpenAI 密钥，没有存过的用内置录音。':'现在已上锁，没有存过的用内置录音。'}${count?' <button type="button" class="ac-link" data-clear>全部删除</button>':''}</p>`;
    const q=s=>el.querySelector(s);
    q('#av-on').onchange=e=>setPref(PhoneAI.active()?{phone:e.target.value==='1'?PhoneAI.scope():''}:{on:e.target.value==='1'});
    q('#av-voice').onchange=async e=>{choose(e.target.value);await settings();KoreanAudio.play([['any',TRY.f]]);};
    const lines={mine:[['any',TRY.f]],talk:[['f',TRY.f],['m',TRY.m]],old:[['f',TRY.f],['m',TRY.m]]};
    el.querySelectorAll('[data-try]').forEach(b=>b.onclick=()=>KoreanAudio.play(lines[b.dataset.try],{natural:b.dataset.try!=='old'}));
    const drop=q('[data-clear]');
    if(drop)drop.onclick=async()=>{if(!drop.dataset.sure){drop.dataset.sure=1;drop.textContent='确定删除';return;}memory.clear();await caches.delete(CACHE).catch(()=>{});settings();};
  }
  document.addEventListener('hanteum:settings',settings);
  return {on,can,clip,parts,settings,options,choose,voiceOf,get voice(){return prefs.voice;}};
})();
