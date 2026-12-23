// Microphone and spoken practice with the AI.
//
// Whoever starts a recording or a call passes a signal. Aborting it switches the
// microphone off at any moment, also while the phone is still asking for permission.
window.AiTalk=(()=>{
  'use strict';
  const RATE=24000;
  const micFault=e=>AI.fault(e?.name==='NotAllowedError'?'mic_denied':'mic_none');
  const gone=signal=>{if(signal?.aborted)throw AI.fault('stopped');};
  async function microphone(signal){
    gone(signal);
    let mic;
    try{mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});}
    catch(e){throw micFault(e);}
    if(signal?.aborted)mic.getTracks().forEach(t=>t.stop());
    gone(signal);
    return mic;
  }

  /** Records until `stop`. Nothing is kept: the caller gets one blob. */
  async function record(signal){
    const mic=await microphone(signal),type=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>window.MediaRecorder?.isTypeSupported(t));
    const off=()=>mic.getTracks().forEach(t=>t.stop());
    if(!type){off();throw micFault();}
    const r=new MediaRecorder(mic,{mimeType:type,audioBitsPerSecond:48000}),parts=[],awake=AI.stayAwake();
    r.ondataavailable=e=>e.data.size&&parts.push(e.data);
    const done=new Promise(ok=>{r.onstop=()=>{clearTimeout(limit);off();awake();ok(new Blob(parts,{type:type.split(';')[0]}));};});
    const stop=()=>{clearTimeout(limit);if(r.state!=='inactive')r.stop();else{off();awake();}return done;};
    // Eight minutes at this quality stays well under the size limit.
    const limit=setTimeout(stop,480000);
    signal?.addEventListener('abort',stop);
    r.start(1000);
    // `done` also settles when the time is up or the phone ends the recording.
    return {stop,done};
  }

  /**
   * A spoken conversation. Returns at once with its controls.
   * `on(event)` hears: ready, voice, sound, silent, tutor, learner, quiet, cut, asleep, end, error.
   */
  function converse(start,on){
    const AC=window.AudioContext||window.webkitAudioContext,ctx=new AC(),stop=new AbortController(),awake=AI.stayAwake();
    let ws=null,mic=null,over=false,muted=false,next=0,began=0,pieces=[];
    const playing=new Set(),wake=()=>{if(!over&&ctx.state!=='running')ctx.resume().catch(()=>{});};
    // Phone calls, Siri and other apps silence a page. It has to ask for its sound again.
    const look=()=>{wake();setTimeout(()=>{if(!over&&ctx.state!=='running')on({type:'asleep'});},1200);};
    ctx.onstatechange=()=>{if(ctx.state!=='running')look();};
    const events=['visibilitychange','pointerdown'];
    events.forEach(e=>document.addEventListener(e,wake));
    const finish=code=>{
      if(over)return;
      over=true;stop.abort();
      events.forEach(e=>document.removeEventListener(e,wake));
      if(ws){ws.onclose=ws.onerror=null;try{ws.close();}catch{}}
      mic?.getTracks().forEach(t=>t.stop());awake();
      ctx.onstatechange=null;ctx.close().catch(()=>{});
      on({type:code?'error':'end',error:code});
    };
    const hush=()=>{
      // Only sound that was really played counts, not the gaps between late pieces.
      const now=ctx.currentTime,heard=pieces.reduce((n,p)=>n+Math.max(0,Math.min(p.length,now-p.at)),0),busy=playing.size;
      for(const s of playing)try{s.stop();}catch{}
      playing.clear();next=0;pieces=[];
      if(busy&&ws.readyState===1)ws.send(JSON.stringify({type:'cut',ms:Math.round(heard*1000)}));
    };
    const play=buffer=>{
      const pcm=new Int16Array(buffer),sound=ctx.createBuffer(1,pcm.length,RATE),f=sound.getChannelData(0);
      for(let i=0;i<pcm.length;i++)f[i]=pcm[i]/32768;
      const s=ctx.createBufferSource();
      s.buffer=sound;s.connect(ctx.destination);
      if(next<ctx.currentTime+0.03)next=ctx.currentTime+0.08;
      pieces.push({at:next,length:sound.duration});
      s.start(next);next+=sound.duration;
      playing.add(s);s.onended=()=>{playing.delete(s);if(!playing.size&&!over)on({type:'silent'});};
    };
    (async()=>{
      try{
        // Phones allow sound only when it starts inside the tap.
        ctx.resume().catch(()=>{});
        mic=await microphone(stop.signal);
        mic.getAudioTracks()[0].onended=()=>finish('mic_none');
        wake();
        await ctx.audioWorklet.addModule('./ai-worklet.js');gone(stop.signal);
        ws=await AI.voice(start);
        if(stop.signal.aborted){ws.close();gone(stop.signal);}
        await new Promise((ok,no)=>{
          const late=setTimeout(()=>no(AI.fault('offline')),20000);
          ws.onopen=()=>{clearTimeout(late);ok();};ws.onerror=()=>{clearTimeout(late);no(ws.fault||AI.fault('offline'));};
          stop.signal.addEventListener('abort',()=>{clearTimeout(late);no(AI.fault('stopped'));});
        });
        ws.onerror=null;ws.onclose=()=>finish('offline');
        ws.onmessage=e=>{
          if(over)return;
          if(typeof e.data!=='string'){play(e.data);on({type:'sound'});return;}
          const m=JSON.parse(e.data);
          if(m.type==='voice')pieces=[];
          else if(m.type==='quiet')hush();
          if(m.type==='end'||m.type==='error')finish(m.error);
          else on(m);
        };
        const node=new AudioWorkletNode(ctx,'to24k',{numberOfInputs:1,numberOfOutputs:0});
        node.port.onmessage=e=>{if(!over&&!muted&&ws.readyState===1)ws.send(e.data);};
        ctx.createMediaStreamSource(mic).connect(node);
      }catch(e){if(!over)finish(e?.code&&typeof e.code==='string'?e.code:'server');else mic?.getTracks().forEach(t=>t.stop());}
    })();
    return {
      end(){if(ws?.readyState===1)try{ws.send(JSON.stringify({type:'end'}));}catch{}finish();},
      mute(x){return muted=x;},get muted(){return muted;},get over(){return over;},wake,
    };
  }

  return {record,converse};
})();
