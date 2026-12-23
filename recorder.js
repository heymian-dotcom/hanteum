// Scoped to one recording. Keep PCM in memory and release tracks even if
// navigation or a permission prompt interrupts setup.
window.KoreanRecorder = (() => {
  'use strict';
  const describe = err => ({
    NotAllowedError:'麦克风权限未开启。请在浏览器的网站设置中允许使用麦克风，或选择本机录音。',
    SecurityError:'此页面没有麦克风权限，请用系统浏览器打开正式网址。',
    NotFoundError:'找不到麦克风，请连接设备后重试。',
    NotReadableError:'麦克风正被占用，请先关闭通话或其他录音软件。',
    AbortError:'麦克风连接中断，请重新录音。'
  }[err?.name] || '没能启动录音，请检查麦克风或用系统浏览器重试。');

  // Optional browser speech recognition. The provider may use a remote service.
  // Start only on explicit opt-in for this visit, never for a selected file.
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  function recognize(track) {
    let instance, parts=[], notice='', settle, resolved=false;
    const done = new Promise(resolve=>settle=resolve);
    const finish = () => {
      if(resolved)return;
      resolved=true;
      const heard=parts.join(' ').trim();
      settle({heard,notice:notice || (heard?'':'未识别到韩语，可以稍靠近麦克风再读一次。')});
    };
    try {
      instance = new Speech();
      instance.lang = 'ko-KR';
      instance.continuous = true;
      instance.interimResults = false;
      instance.maxAlternatives = 1;
      instance.onresult = event => {
        for (let i=event.resultIndex; i<event.results.length; i++) {
          if(event.results[i].isFinal!==false)parts[i]=event.results[i][0].transcript;
        }
      };
      instance.onend = finish;
      instance.onerror = e => {
        notice=({
          network:'浏览器语音识别无法连接，仍可对照本机录音。',
          'not-allowed':'浏览器未获语音识别权限，仍可使用本机对照。',
          'service-not-allowed':'设备未允许韩语识别，仍可使用本机对照。',
          'language-not-supported':'设备不支持韩语识别，请使用本机对照。',
          'no-speech':'识别器没有听清，请在安静处再读一次。'
        })[e.error] || '这次没有可靠的识别结果，请用本机对照。';
        finish();
      };
      // Browsers predating the audioTrack overload use their own live mic.
      instance.start(track);
    }catch {
      notice='浏览器未能启动韩语识别，仍可使用本机对照。';
      finish();
    }
    return {
      done,
      end(cancel) {
        if(cancel) {
          try { instance?.abort() } catch {}
          finish();
        } else {
          try { instance?.stop() } catch { finish() }
          if(!resolved)setTimeout(()=>{
            if(!resolved){try{instance?.abort()}catch{}finish()}
          },3000);
        }
      }
    };
  }

  const worklets=new WeakMap();
  function create(context, {onMeter, onLimit, onInterrupt, withSpeech=false, seconds=25}) {
    let stream, input, processor, mute, speech, limit, length=0, chunks=[], closed=false;
    function release(cancel){
      closed=true;
      clearTimeout(limit);
      speech?.end(cancel);
      if(processor?.port){
        processor.port.onmessage=null;
        processor.port.postMessage('stop');
      }
      else if(processor)processor.onaudioprocess=null;
      for (const node of [input,processor,mute])node?.disconnect();
      stream?.getTracks().forEach(track=>{track.onended=null;track.stop()});
    }
    function receive(samples) {
      if(closed)return;
      const remaining=seconds*context.sampleRate-length;
      if(remaining<=0)return;
      const chunk=samples.slice(0,remaining);
      chunks.push(chunk);length+=chunk.length;
      let sum=0;
      for(const sample of chunk)sum+=sample*sample;
      onMeter(Math.sqrt(sum/chunk.length),length/context.sampleRate);
      if(length>=seconds*context.sampleRate)onLimit();
    }
    async function start(){
      if(!navigator.mediaDevices?.getUserMedia)throw new DOMException('HTTPS','SecurityError');
      try {
        stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false});
        if(closed){release(true);return}
        const track=stream.getAudioTracks()[0];
        track.onended=()=>{if(!closed)onInterrupt()};
        if(context.state!=='running')await context.resume();
        if(closed)return;
        input=context.createMediaStreamSource(stream);
        if(context.audioWorklet && window.AudioWorkletNode){
          try {
            // The book recorder and pronunciation coach own separate contexts.
            if(!worklets.has(context))worklets.set(context,context.audioWorklet.addModule('./mic-worklet.js'));
            await worklets.get(context);
            if(closed)return;
            processor=new AudioWorkletNode(context,'hanteum-pcm',{channelCount:1,channelCountMode:'explicit'});
            processor.port.onmessage=e=>receive(e.data);
          } catch { /* Older iOS / unavailable worklet. Use PCM callback below. */ }
        }
        if(closed)return;
        if(!processor){
          processor=context.createScriptProcessor(2048,1,1);
          processor.onaudioprocess=e=>receive(e.inputBuffer.getChannelData(0));
        }
        mute=context.createGain();mute.gain.value=0;
        input.connect(processor);processor.connect(mute);mute.connect(context.destination);
        if(withSpeech && Speech)speech=recognize(track);
        limit=setTimeout(()=>{if(!closed)onLimit()},seconds*1000);
      }catch(err){release(true);throw err}
    }
    function finish(){
      release(false);
      const buffer=context.createBuffer(1,Math.max(1,length),context.sampleRate);
      const channel=buffer.getChannelData(0);
      let i=0;
      for(const chunk of chunks){channel.set(chunk,i);i+=chunk.length}
      chunks=[];
      return {buffer,recognition:speech?.done};
    }
    return {start,finish,cancel:()=>{release(true);chunks=[]}};
  }
  // Write a standard 16-bit mono PCM file without personal metadata, in
  // the same format for every supported browser.
  function wav(buffer){
    const samples=buffer.getChannelData(0), size=samples.length*2;
    const bytes=new ArrayBuffer(44+size), view=new DataView(bytes);
    function label(offset,text){
      for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i));
    }
    label(0,'RIFF');view.setUint32(4,size+36,true);
    label(8,'WAVEfmt ');view.setUint32(16,16,true);
    view.setUint16(20,1,true);view.setUint16(22,1,true);
    view.setUint32(24,buffer.sampleRate,true);view.setUint32(28,buffer.sampleRate*2,true);
    view.setUint16(32,2,true);view.setUint16(34,16,true);
    label(36,'data');view.setUint32(40,size,true);
    for(let i=0;i<samples.length;i++){
      const x=Math.min(1,Math.max(-1,samples[i]));
      view.setInt16(44+2*i,Math.round(x*(x<0?32768:32767)),true);
    }
    return bytes;
  }
  // Save only on request.
  function download(buffer,prompt){
    const bytes=wav(buffer);
    const link=document.createElement('a');
    const url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
    link.href=url;
    link.download='hanteum-'+(prompt.replace(/[^가-힣]/g,'').slice(0,18)||'practice')+'.wav';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
  return {create,describe,download,wav,canRecognize:!!Speech};
})();
