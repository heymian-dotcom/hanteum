// Open-ended responses have no predetermined wording. Keep two takes only
// while this task is on screen. Never start speech recognition or sync audio.
window.BookRecord=(()=>{
  'use strict';
  let token=0,ctx,owner='',mic,player,playing,phase='idle',message='',takes=[];
  const root=()=>document.getElementById('bk-record');
  const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  const button=(k,title,css='ac-link')=>`<button type="button" class="${css}" data-bkv="${k}">${title}</button>`;
  const block=id=>`<section class="bkv" id="bk-record" data-voice-key="${id}" aria-label="口头回答"></section>`;
  const active=()=>phase!=='idle';
  function draw(){
    const el=root();
    if(!el||!owner||el.dataset.voiceKey!==owner)return;
    const live=phase==='live',busy=active();
    const primary=live?button('finish','结束录音','ac-btn solid'):busy?'正在请求麦克风…':button('start',takes.length?'再录一次':'录下回答','ac-btn');
    const rows=takes.map((take,i)=>{
      const notice=take.peak<.012?'音量很低，请靠近麦克风再试。':'';
      const name=i?'上次':'本次';
      return `<div class="ac-spread bkv-row">
        <span>${name} · ${take.buffer.duration.toFixed(1)} 秒</span>
        <div class="ac-flex">${button('play'+i,playing===i?'停止':'回听'+name)}${button('save'+i,'存为 WAV')}</div>
      </div>${notice?`<small>${notice}</small>`:''}`;
    }).join('');
    el.innerHTML=`<div class="ac-spread"><b>口头回答</b><div class="ac-flex">${primary}${busy?button('cancel','取消'):''}</div></div>
      ${live?'<div class="ac-spread"><meter id="bkv-meter" min="0" max="1" value="0" aria-label="麦克风音量"></meter><span id="bkv-time">0:00 / 3:00</span></div>':''}
      <div role="status" class="bkv-note">${esc(message)}</div>
      ${!busy?rows+(takes.length?button('clear','删除录音'):''):''}
      <small>${takes.length?'只保留最近两次。离开当前练习会清除录音，如需留存请先下载。':'最多 3 分钟。可录两遍对照回听，录音只在本机临时保留。自由回答由自己核对。'}</small>`;
  }
  function stop(){
    if(player){
      player.onended=null;
      try{player.stop()}catch{}
      player.disconnect();
      player=null;playing=undefined;
    }
  }
  function cancel(note='已取消录音。'){
    token++;
    stop();
    mic?.cancel();mic=null;
    phase='idle';message=note;draw();
  }
  function leave(){
    if(!owner)return;
    owner='';cancel('');takes=[];
    if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{});
    ctx=null;
    root()?.replaceChildren();
  }
  function sync(){
    const key=root()?.dataset.voiceKey||'';
    if(owner!==key)leave();
    owner=key;
    draw();
  }
  function finish(){
    if(phase!=='live'||!mic)return;
    token++;
    const {buffer}=mic.finish();mic=null;
    phase='idle';
    if(buffer.duration<.35)message='录音太短，请讲完一句再按结束。';
    else{
      let peak=0;
      const data=buffer.getChannelData(0);
      for(let n=0;n<data.length;n++)peak=Math.max(peak,Math.abs(data[n]));
      takes=[{buffer,peak},...takes.slice(0,1)];
      message=takes.length===1?'回听时检查有没有漏掉任务里的条件。':'比较两次的停顿和表达次序，选一处继续练。';
    }
    draw();
  }
  async function start(){
    if(active())return;
    const seq=++token;
    KoreanAudio.stop();stop();
    message='';phase='request';draw();
    try{
      const C=window.AudioContext||window.webkitAudioContext;
      if(!ctx||ctx.state==='closed')ctx=new C();
      if(ctx.state!=='running')ctx.resume().catch(()=>{});
      let last=0;
      mic=KoreanRecorder.create(ctx,{
        seconds:180,withSpeech:false,
        onMeter(rms,seconds){
          if(seq!==token||phase!=='live'||seconds-last<.08)return;
          last=seconds;
          const meter=document.getElementById('bkv-meter'),label=document.getElementById('bkv-time');
          if(meter)meter.value=Math.min(1,Math.sqrt(rms)*2.1);
          if(label)label.textContent=stamp(seconds)+' / 3:00';
        },
        onLimit(){if(seq===token)finish()},
        onInterrupt(){if(seq===token)cancel('麦克风连接中断，请再录一次。')}
      });
      await mic.start();
      if(seq!==token)return;
      phase='live';draw();
    }catch(err){
      if(seq===token)cancel(KoreanRecorder.describe(err).replace('，或选择本机录音',''));
    }
  }
  async function play(i){
    const was=playing===i;
    stop();KoreanAudio.stop();
    const seq=++token;
    if(!was&&takes[i]){
      try{
        if(ctx.state!=='running')await ctx.resume();
        if(seq!==token)return;
        playing=i;
        player=ctx.createBufferSource();player.buffer=takes[i].buffer;
        player.connect(ctx.destination);
        player.onended=()=>{if(seq===token){stop();draw()}};
        player.start();
      }catch{if(seq===token){stop();message='暂时无法播放，请下载回听。'}}
    }
    draw();
  }
  document.addEventListener('click',event=>{
    if(!owner)return;
    const b=event.target.closest('button');
    if(!b)return;
    const k=b.dataset.bkv;
    if(k){
      if(k==='start')start();
      if(k==='cancel')cancel();
      if(k==='finish')finish();
      if(k==='clear'){token++;stop();takes=[];message='本次练习的录音已清除。';draw()}
      if(k.startsWith('play'))play(+k.at(-1));
      if(k.startsWith('save'))KoreanRecorder.download(takes[+k.at(-1)].buffer,k==='save0'?'이번답변':'이전답변');
    }else if(b.matches('[data-speak],[data-practice-ko]')){
      if(active()){
        event.stopImmediatePropagation();event.preventDefault();
        message='请先结束录音，再听示范。';draw();
      }else if(player){stop();draw()}
    }
  },true);
  function hidden(){
    if(!owner)return;
    if(active())cancel('页面已切到后台，录音已停止。');
    else if(player){stop();draw()}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hidden()});
  window.addEventListener('pagehide',leave);
  window.addEventListener('pageshow',()=>{if(typeof activeTab!=='undefined'&&activeTab==='books'&&root()&&!owner)sync()});
  return {active,block,sync,leave};
})();
