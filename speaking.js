// Practice can start from the scene library or directly from a learner's card.
// The persisted state contains scene indices and practice counts, never speech.
window.Speaking = (() => {
  'use strict';
  const root=document.getElementById('panel-speaking');
  const $=id=>root.querySelector('#sp-'+id);
  const scenes=window.speakingLessons;
  const all=scenes.flatMap(group=>group.items);
  const key='hanteum_speaking_v1';
  const MAX_SECONDS=25;
  const mic=Academy.icon('mic');
  let progress={index:0,attempts:{}};
  try{
    const p=JSON.parse(localStorage.getItem(key));
    if(p?.attempts && typeof p.attempts==='object' && Number.isInteger(p.index) && all[p.index])progress=p;
  }catch{}
  function save(){
    try {localStorage.setItem(key,JSON.stringify(progress))}
    catch {showTinyNotice('无法保存练习进度，本次仍可正常跟读。')}
  }
  const summary=()=>({
    label:scenes.find(group=>group.items.includes(all[progress.index])).scene+' · '+all[progress.index].ko,
    count:all.filter((_,i)=>progress.attempts[i]).length+' / '+all.length
  });
  function link(ko,zh='',pron='',gender='any',id=''){
    if(!ko)return '';
    return `<button type="button" class="sp-link" data-practice-ko="${esc(ko)}" data-zh="${esc(zh)}" data-pron="${esc(pron)}" data-gender="${esc(gender)}" data-source-id="${esc(id)}">${mic} 跟读</button>`;
  }
  let external, target, current, previous, context, recording, reference, request, playing, showSpeech=false;
  let phase='idle', revision=0, playbackId=0, beat, lastButton, part=false;
  const promptText=()=>part?target.focus:target.ko;
  const iconPlay='<svg aria-hidden="true" viewBox="0 0 24 24" class="ac-icon" fill="currentColor"><path d="M6 4.3a1 1 0 0 1 1.5-.9l13 7.7a1 1 0 0 1 0 1.8l-13 7.7a1 1 0 0 1-1.5-.9z"/></svg>';
  const button=(action,label,cls='')=>`<button type="button" class="ac-btn ${cls}" data-sp="${action}">${label}</button>`;
  function audio(){
    if(!context||context.state==='closed'){
      const C=window.AudioContext||window.webkitAudioContext;
      if(!C)throw Error('AudioContext');
      context=new C();
    }
    if(context.state!=='running')context.resume().catch(()=>{});
    return context;
  }
  function note(message,warning=false){
    const node=$('status');
    if(node){node.textContent=message;node.classList.toggle('warn',warning)}
  }
  function stopPlayback(){
    ++playbackId;
    KoreanAudio.stop();
    if(playing){
      for(const node of playing){
        node.onended=null;
        try{node.stop()}catch{}
        node.disconnect();
      }
    }
    playing=null;
    if(lastButton){
      lastButton.button.innerHTML=lastButton.html;
      lastButton=null;
    }
  }
  function clearSession(){
    ++revision;
    stopPlayback();
    request?.abort();request=null;reference=null;
    recording?.cancel();recording=null;
    clearInterval(beat);
    phase='idle';current=previous=null;
  }
  function leave(){
    clearSession();
    showSpeech=false;
    external=target=null;
    root.replaceChildren();
    if(context?.state==='running')context.suspend().catch(()=>{});
  }
  function open(from){
    external=from?.ko?from:null;
    load(progress.index);
  }
  function load(index,onlyFocus=false){
    clearSession();
    part=onlyFocus;
    if(!external){
      progress.index=(index+all.length)%all.length;
      save();
    }
    target=external||all[progress.index];
    draw();
  }
  function back(){
    if(!external)return;
    const {from,modalWord,listening,scroll,opened}=external;
    switchTab(from,external.scope||listening);
    if(opened?.length){
      const groups=document.querySelectorAll('#panel-'+from+' details');
      for(const i of opened)if(groups[i])groups[i].open=true;
    }
    if(modalWord)openWordDetail(modalWord);
    window.scrollTo(0,scroll);
  }
  function draw(){
    const {zh,tip,focus,sound}=target;
    const ko=promptText(), pron=part?sound:target.pron;
    const scene=scenes.find(s=>s.items.includes(target));
    const count=scene?.items.filter(i=>progress.attempts[all.indexOf(i)]).length;
    const label=external?({study:'单词',grammar:'语法',books:'教材',listening:'听力',exam:'模考',vocab:'词库',ai:' AI 老师'}[external.from]||'学习'):scene.scene;
    const text=focus?esc(ko).replace(esc(focus),'<mark>'+esc(focus)+'</mark>'):esc(ko);
    const size=scene?.groupSize;
    const start=size?Math.floor(scene.items.indexOf(target)/size)*size:0;
    const contrast=size?scene.items.slice(start,start+size):null;
    const guide=tip||Pronunciation.guide(ko,pron)||'先用慢速听一遍，再按原速模仿。留意词组之间的停顿和句尾的高低变化。';
    root.innerHTML=`
      <div class="ac-spread sp-top">
        <h2>发音纠正 <small lang="ko">발음 연습</small></h2>
        ${external?button('back','← 返回'+label):`<span class="ac-muted">已练 ${summary().count}</span>`}
      </div>
      <div class="sp-layout">
        <section class="sp-main">
          <div class="ac-sheet sp-card">
            <div class="ac-spread">
              ${external?`<b>${label}跟读</b><button class="ac-link" data-sp="scenes">切换到情景会话</button>`:
              `<select id="sp-scene" aria-label="选择练习场景">${scenes.map((s,i)=>`<option value="${i}" ${s===scene?'selected':''}>${esc(s.scene)}</option>`).join('')}</select>
              <span class="ac-muted">第 ${scene.items.indexOf(target)+1} / ${scene.items.length} 条</span>`}
            </div>
            <div class="sp-prompt">
              <h3 lang="ko">${text}</h3>
              ${pron?`<div class="sp-pron" lang="ko">${esc(pron)}</div>`:''}
              ${part?`<p>原句　<span lang="ko">${esc(target.ko)}</span></p>`:zh?`<p>${esc(zh)}</p>`:''}
              <div class="ac-flex">${button('demo',iconPlay+'听示范')}${button('slow',iconPlay+'慢速 0.72×')}</div>
            </div>
            <div class="sp-tip">
              <div class="ac-spread"><b>${focus?esc(focus)+'　'+esc(sound):'跟读提示'}</b>
              ${focus&&focus!==target.ko?button('part',part?'练习整句':'只练重点'):''}</div>
              <p>${esc(guide)}</p>
              ${contrast?`<div class="ac-flex sp-contrast">${contrast.map(item=>button('sound',iconPlay+esc(item.ko))).join('')}</div>`:''}
            </div>
            <div id="sp-controls"></div>
          </div>
          <div id="sp-feedback" aria-live="polite"></div>
        </section>
        <aside class="ac-sheet sp-aside">
          ${scene?`<div class="ac-spread"><h3>本组练习</h3><span class="ac-muted">已练 ${count} / ${scene.items.length}</span></div>
            <div class="sp-list">${scene.items.map((item,i)=>{
              const idx=all.indexOf(item);
              return `<button data-sp="pick" data-index="${idx}" aria-current="${item===target?'true':'false'}"><span>${progress.attempts[idx]?Academy.icon('check'):String(i+1).padStart(2,'0')}</span><span><b lang="ko">${esc(item.ko)}</b><small>${esc(item.zh)}</small></span></button>`;
            }).join('')}</div>
            <div class="ac-spread sp-nav">${button('prev','← 上一条')}${button('next',scene.items.at(-1)===target?'下一组 →':'下一条 →')}</div>`:
            '<h3>怎样跟读</h3><p>先听完整句，再按录音。结束后，对比示范和自己的声音。找出差别后再录一次，听听两次有什么变化。</p>'}
          <details><summary>纠正依据与隐私</summary>
            <p>本机比较用时、停顿和句尾音调。示范是韩语合成音，标出的差异片段只供重听，个人音色和语调也会影响结果。</p>
            <p>逐字辨识只检查听到的文字。辨识器可能猜错，读音相同的字也会被混淆。练习次数不代表准确率。</p>
            <p>默认在本机处理。只有点「请 AI 听」，才会把那一段录音送到 OpenAI。当前及上一次录音只保留在内存中，切换练习或离开页面即清除。手动保存的 WAV 文件须自行保管。本机只记录情景练习位置和次数。</p>
          </details>
        </aside>
      </div>`;
    controls();
  }
  function controls(){
    const live=phase==='live', pending=phase==='request', waiting=phase==='analysis';
    const busy=phase!=='idle';
    root.querySelectorAll('[data-sp="demo"],[data-sp="slow"],[data-sp="sound"],[data-sp="part"]').forEach(b=>b.disabled=busy);
    $('controls').innerHTML=`
      ${busy?'':`<div class="sp-choice">${KoreanRecorder.canRecognize?`<label><input id="sp-asr" type="checkbox" ${showSpeech?'checked':''}> 同时进行韩语逐字辨识</label><small>可选。开启后浏览器可能把语音发送到其识别服务。</small>`:
        '<small>当前浏览器未提供韩语辨识，可在本机对比录音与示范。</small>'}</div>`}
      ${live?'<div class="sp-live"><span id="sp-clock">0.0 / 25 秒</span><meter id="sp-meter" aria-label="麦克风音量" min="0" max="1" value="0"></meter></div>':''}
      <div class="ac-flex sp-buttons">
        ${waiting?'<b>正在比较录音…</b>':pending?'<b>等待麦克风权限…</b>':live?button('stop','■　结束并分析','sp-red'):button('record',mic+(current?'再读一次':'开始录音'),'solid')}
        ${busy?button('cancel','取消'):'<label class="sp-file ac-link">选取录音<input id="sp-file" type="file" accept="audio/*,.m4a,.wav,.mp3,.webm"></label>'}
      </div>
      <p id="sp-status" role="status" class="ac-muted">${live?'正在录音，请读出上面的韩语。':busy?'':showSpeech?'已开启浏览器辨识。选取的音频仍只在本机分析。':'仅在本机分析 · 每次最长 25 秒'}</p>
      ${external?'':`<div class="sp-mobile-nav ac-spread">${button('prev','← 上一条')}${button('next','下一条 →')}</div>`}`;
    $('feedback').hidden=busy;
  }
  function getReference(){
    if(reference)return reference;
    const ctx=audio(), controller=new AbortController();
    request=controller;
    const timeout=setTimeout(()=>controller.abort(),7000);
    reference=KoreanAudio.file(promptText(),target.gender||'any',controller.signal)
      .then(bytes=>bytes&&ctx.decodeAudioData(bytes)).then(buf=>buf&&buf.duration<=30?buf:null)
      .catch(()=>null).finally(()=>{
        clearTimeout(timeout);
        if(request===controller)request=null;
      });
    return reference;
  }
  function cancel(message='已取消，本次录音已删除。'){
    ++revision;
    clearInterval(beat);
    recording?.cancel();recording=null;
    phase='idle';controls();note(message);
  }
  async function start(){
    stopPlayback();
    const id=++revision;
    phase='request';controls();
    window.scrollTo(0,0);
    try{
      const ctx=audio();
      getReference();
      let last=0;
      recording=KoreanRecorder.create(ctx,{
        withSpeech:showSpeech,seconds:MAX_SECONDS,
        onLimit:()=>{if(id===revision)finish()},
        onInterrupt:()=>{if(id===revision)cancel('麦克风连接中断，请重新录音。')},
        onMeter(rms,time){
          if(id!==revision||phase!=='live'||time-last<.055)return;
          last=time;
          $('meter').value=Math.min(1,Math.sqrt(rms)*2.1);
        }
      });
      await recording.start();
      if(id!==revision)return;
      phase='live';controls();
      $('controls').scrollIntoView({block:'nearest'});
      const begun=performance.now();
      beat=setInterval(()=>{
        if(id===revision && phase==='live')$('clock').textContent=Math.min(MAX_SECONDS,(performance.now()-begun)/1000).toFixed(1)+' / 25 秒';
      },100);
    }catch(err){
      if(id!==revision)return;
      cancel();note(KoreanRecorder.describe(err),true);
    }
  }
  function finish(){
    if(phase!=='live')return;
    clearInterval(beat);
    const {buffer,recognition}=recording.finish();
    analyze(buffer,recognition,revision);
  }
  async function fromFile(file){
    if(!file || phase!=='idle')return;
    stopPlayback();
    const id=++revision;
    phase='analysis';controls();
    try{
      if(file.size>10*1024*1024){cancel('文件过大，请选择 10 MB 以内的录音。');return}
      const ctx=audio();
      const buffer=await ctx.decodeAudioData(await file.arrayBuffer());
      if(id!==revision)return;
      if(buffer.duration>MAX_SECONDS+.05){cancel('请选取不超过 25 秒的一句录音。');return}
      analyze(buffer,null,id);
    }catch{if(id===revision)cancel('无法读取这个音频，请使用可播放的 MP3、WAV 或 M4A 文件。')}
  }
  async function analyze(buffer,recognition,id){
    phase='analysis';controls();
    try{
      const [demo,text]=await Promise.all([getReference(),recognition]);
      if(id!==revision)return;
      const result=Acoustic.compare(buffer,demo);
      if(current&&!current.result.error)previous=current;
      current={buffer,demo,text,result};
      if(!demo)reference=null;
      if(!external&&!part&&!result.error){
        progress.attempts[progress.index]=(progress.attempts[progress.index]||0)+1;
        save();
      }
      phase='idle';draw();
      feedback();
      $('feedback').scrollIntoView({block:'nearest'});
    }catch(err){
      if(id===revision)cancel('无法完成对照。请重新录一句，或改用较短的录音。');
    }finally{if(id===revision)recording=null}
  }
  function transcript(text){
    if(!text)return '';
    if(text.notice)return `<p class="ac-muted">${esc(text.notice)}</p>`;
    const check=Pronunciation.analyze(promptText(),text.heard,part?target.sound:target.pron);
    const changed=check.status==='partial';
    const cells=check.pairs.map(({kind,target,heard})=>
      `<span class="${kind==='match'?'':'sp-diff'}"><b>${esc(target||'·')}</b><b>${esc(heard||'·')}</b></span>`).join('');
    return `<section class="sp-text"><h4>韩语逐字辨识</h4>
      ${changed?`<div class="sp-align"><span><small>原文</small><small>辨识</small></span><div lang="ko">${cells}</div></div>
        <small>橙色是文字差异，点号代表缺字。请回听确认，识别器也可能听错。</small>`:
        `<p>听到的文字　<b lang="ko">${esc(text.heard)}</b></p>`}
      ${check.tips.map(t=>`<p>${esc(t)}</p>`).join('')}</section>`;
  }
  function wave(label,action,buffer,range,focus,seconds){
    if(!buffer)return '';
    const ch=buffer.getChannelData(0);
    const left=Math.floor((range?.[0]||0)*buffer.sampleRate);
    const right=Math.min(ch.length,Math.round((range?.[1]||buffer.duration)*buffer.sampleRate));
    const n=78;
    const levels=Array.from({length:n},(_,i)=>{
      let peak=0;
      const start=left+Math.floor(i*(right-left)/n);
      const end=left+Math.floor((i+1)*(right-left)/n);
      for(let j=start;j<end;j+=3)peak=Math.max(peak,Math.abs(ch[j]));
      return peak;
    });
    const max=Math.max(.001,...levels);
    return `<button type="button" class="sp-wave" data-sp="${action}" aria-label="播放${label}">
      <b>${iconPlay} ${label}</b>
      <svg aria-hidden="true" width="100%" height="44" viewBox="0 0 ${n*4} 44" preserveAspectRatio="none">
      ${levels.map((v,i)=>{
        const time=(left+(right-left)*i/n)/buffer.sampleRate;
        const active=focus&&time>=focus[0]&&time<=focus[1];
        const h=Math.max(2,40*Math.sqrt(v/max));
        return `<rect x="${4*i}" y="${22-h/2}" width="2.5" height="${h}" rx="1" fill="${active?'var(--warning)':'currentColor'}"/>`;
      }).join('')}</svg>
      <span>${(seconds||buffer.duration).toFixed(2)} 秒</span></button>`;
  }
  function feedback(){
    const {result:r,buffer,demo,text}=current;
    const focus=r.focus;
    $('feedback').innerHTML=`<div class="ac-sheet sp-result">
      <div class="ac-spread"><h3>${r.error?'请重新录音':'本次对照'}</h3><div class="ac-flex">${r.error?'':'<button data-sp="save" class="ac-link">保存录音</button>'}<button data-sp="delete" class="ac-link">清除录音</button></div></div>
      ${r.error?`<p class="warn">${esc(r.error)}</p>`:''}
      ${!r.error?wave('示范','reference',demo,r.referenceRange,focus?.reference,r.referenceSeconds):''}
      ${wave('自己','mine',buffer,r.userRange,focus?.user,r.seconds)}
      ${previous?wave('上次','previous',previous.buffer,previous.result.userRange,null,previous.result.seconds):''}
      ${!r.error&&demo?`<div class="ac-flex">${button('both',iconPlay+'示范 → 自己')}${focus?button('focus',iconPlay+'对比橙色片段 ×2'):''}</div>`:''}
      ${!r.error?transcript(text):''}
      ${!r.error?`<section class="sp-analysis"><h4>节奏与语调</h4>
        ${!demo?'<p>没有可用的内置示范音频，仅分析你的录音。</p>':''}
        ${r.feedback.map(t=>`<p>${esc(t)}</p>`).join('')}
        <small>波形按各自的时长缩放。音色也会造成差异，提示只供跟读练习。</small>
      </section>`:''}
      ${button('record',mic+'再读一次','solid')}
      ${r.error?'':'<div id="sp-ai"></div>'}
    </div>`;
    if(!r.error)AiUI.speech($('ai'),{buffer,target:promptText(),pron:part?target.sound:target.pron,meaning:target.zh});
  }
  function playClip(el,action){
    const same=lastButton?.button===el;
    stopPlayback();
    if(same)return;
    const id=playbackId;
    lastButton={button:el,html:el.innerHTML};
    const done=()=>{if(id===playbackId)stopPlayback()};
    if(action==='slow'||action==='demo'||action==='sound'){
      const text=action==='sound'?el.textContent.trim():promptText();
      el.textContent='■ 停止';
      KoreanAudio.play([[target.gender||'any',text]],{rate:action==='slow' ? .72 : 1}).then(done,done);
      return;
    }
    try{
      const ctx=audio();
      const {demo,buffer,result:r}=current;
      const a=[demo,r.referenceRange],b=[buffer,r.userRange];
      const fragment=r.focus?[[demo,r.focus.reference],[buffer,r.focus.user]]:[];
      const list=action==='both'?[a,b]:action==='focus'?[...fragment,...fragment]:
        action==='previous'?[[previous.buffer,previous.result.userRange]]:[action==='reference'?a:b];
      if(el.classList.contains('sp-wave'))el.querySelector('b').textContent='■ 停止';
      else el.textContent='■ 停止';
      let start=ctx.currentTime+.02;
      playing=[];
      for(const [clip,range] of list){
        const src=ctx.createBufferSource();
        src.buffer=clip;
        const begin=Math.max(0,(range?.[0]||0)-.09);
        const end=Math.min(clip.duration,(range?.[1]||clip.duration)+.13);
        src.connect(ctx.destination);
        src.start(start,begin,end-begin);
        start+=end-begin+.4;
        playing.push(src);
      }
      playing[playing.length-1].onended=done;
    }catch{done();note('无法播放，请检查设备声音后重试。',true)}
  }
  root.onclick=e=>{
    const el=e.target.closest('[data-sp]');
    if(!el)return;
    const action=el.dataset.sp;
    switch(action){
      case 'record':if(phase==='idle')start();return;
      case 'stop':finish();return;
      case 'cancel':cancel();return;
      case 'save':if(phase==='idle'&&current)KoreanRecorder.download(current.buffer,promptText());return;
      case 'part':load(progress.index,!part);break;
      case 'delete':clearSession();draw();note('已清除这组录音。');return;
      case 'back':back();return;
      case 'scenes':external=null;load(progress.index);break;
      case 'pick':load(Number(el.dataset.index));break;
      case 'next':load(progress.index+1);break;
      case 'prev':load(progress.index-1);break;
      default:if(phase==='idle')playClip(el,action);return;
    }
    window.scrollTo(0,0);
  };
  root.onchange=e=>{
    const el=e.target;
    if(el.id==='sp-file')fromFile(el.files[0]);
    if(el.id==='sp-asr'){
      showSpeech=el.checked;
      note(showSpeech?'已开启浏览器辨识。选取的音频仍只在本机分析。':'仅在本机分析 · 每次最长 25 秒');
    }
    if(el.id==='sp-scene')load(all.indexOf(scenes[+el.value].items[0]));
  };
  function pause(){
    if(!target)return;
    stopPlayback();
    if(phase!=='idle')cancel('已停止录音，返回练习时请重新录制。');
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('pagehide',()=>{if(target){pause();clearSession();showSpeech=false;draw()}});
  // Move practice counts, never microphone data. Repeated moves are idempotent.
  function portable(p){
    const attempts={};
    for(let i=0;i<all.length;i++){
      const n=p?.attempts?.[i];if(Number.isSafeInteger(n)&&n>0)attempts[i]=n;
    }
    return {index:Number.isInteger(p?.index)&&all[p.index]?p.index:0,attempts};
  }
  const transfer={
    pack:()=>portable(progress),
    plan(other,stage){
      const data=portable(other);
      if(!Object.keys(data.attempts).length)return;
      if(Object.keys(progress.attempts).length)data.index=progress.index;
      for(const [i,n] of Object.entries(progress.attempts))data.attempts[i]=Math.max(n,data.attempts[i]||0);
      stage(key,data,()=>{progress=data;});
    }
  };
  return {open,leave,link,summary,transfer};
})();
