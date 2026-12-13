// On-device comparison for short utterances. Signal evidence only: no transcript,
// phoneme classifier, pronunciation grade, server request or stored microphone data.
window.Acoustic = (() => {
  'use strict';
  const RATE = 8000, HOP = 160, STEP = HOP / RATE, N = 256;
  const limit = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const quantile = (sorted, p) => sorted[Math.floor((sorted.length - 1) * p)];
  const median = list => quantile(list.sort((a,b) => a-b), .5);
  const sec = n => n.toFixed(2) + ' 秒';

  // Precompute the Hann window and FFT constants once. Group adjacent bins
  // into broad ranges rather than aligning individual harmonics across voices.
  const hann = new Float32Array(N), reversed = new Uint8Array(N);
  const cos = new Float32Array(N/2), sin = new Float32Array(N/2);
  for (let i = 0; i < N; i++) {
    hann[i] = .5 - .5 * Math.cos(i * 2 * Math.PI / (N-1));
    reversed[i] = (reversed[i >> 1] >> 1) | ((i & 1) << 7);
    if (i < N/2) {
      cos[i] = Math.cos(-2*Math.PI*i/N);
      sin[i] = Math.sin(-2*Math.PI*i/N);
    }
  }
  const edges = [3, 8, 13, 18, 24, 31, 39, 49, 60, 73, 88, 106, 126];
  const BANDS = edges.length - 1;
  function spectrum(signal, offset, re, im) {
    im.fill(0);
    for (let i=0; i<N; i++) re[reversed[i]] = signal[offset+i] * hann[i];
    for (let length=2; length<=N; length*=2) {
      const half = length/2;
      for (let start=0; start<N; start+=length) {
        for (let j=0; j<half; j++) {
          const a = start+j, b = a+half, w = j*(N/length);
          const x = re[b]*cos[w] - im[b]*sin[w], y = im[b]*cos[w] + re[b]*sin[w];
          re[b] = re[a]-x; im[b] = im[a]-y;
          re[a] += x; im[a] += y;
        }
      }
    }
    const bands = new Float32Array(BANDS);
    for (let b=0; b<BANDS; b++) {
      let power = 0;
      for (let j=edges[b]; j<edges[b+1]; j++) power += re[j]*re[j]+im[j]*im[j];
      bands[b] = 10*Math.log10(power/(edges[b+1]-edges[b])+1e-10);
    }
    return bands;
  }

  // Normalized autocorrelation of a low-passed 4 kHz frame, about 72–440 Hz.
  // Choose the earliest strong peak to reduce octave errors. Unvoiced frames
  // carry no pitch and never count as low notes.
  function pitch(signal, offset, low, corr) {
    for (let j=0; j<low.length; j++) {
      const i = offset + j*2;
      low[j] = (signal[i] + 2*signal[i+1] + signal[i+2])*.25;
    }
    let best = 0;
    for (let lag=8; lag<=56; lag++) {
      let ab=0, aa=0, bb=0;
      for (let i=lag; i<low.length; i++) {
        const a=low[i], b=low[i-lag];
        aa+=a*a; bb+=b*b; ab+=a*b;
      }
      corr[lag] = ab/Math.sqrt(aa*bb+1e-20);
      if (lag>8 && lag<56) best = Math.max(best,corr[lag]);
    }
    for (let i=9; i<56; i++) {
      const x=corr[i], l=corr[i-1], r=corr[i+1];
      if (x>=l && x>r && x>=Math.max(.64,best*.88)) {
        return 12*Math.log2(4000/(i + .5*(l-r)/(l+r-2*x)));
      }
    }
    return null;
  }

  function analyse(buffer) {
    const invalid = {error:'音频无法分析，请重新录一遍。'};
    if (!buffer || !Number.isFinite(buffer.sampleRate) || buffer.sampleRate<8000 ||
        typeof buffer.getChannelData !== 'function') return invalid;
    const rate = buffer.sampleRate, raw = buffer.getChannelData(0);
    if (!raw?.length) return invalid;
    const length = raw.length / rate;
    if (length>30) return {error:'录音太长。请选一句短句，分段练习。'};
    if (length<.20) return {error:'录音太短，请按下录音后读完整句再停止。'};

    // One microphone channel avoids phase cancellation on stereo inputs.
    // Average samples before decimation and suppress DC and low-frequency rumble.
    const signal = new Float32Array(Math.floor(length*RATE));
    let clipped=0, previous=0, hp=0, cursor=0;
    for (let i=0; i<signal.length; i++) {
      const stop=Math.floor((i+1)*rate/RATE), from=cursor;
      let sum=0;
      while (cursor<stop) {
        const v=raw[cursor++];
        if (!Number.isFinite(v)) return invalid;
        sum+=v;
        if (Math.abs(v)>=.995) clipped++;
      }
      const sample=sum/(cursor-from);
      hp = .95*(hp+sample-previous);
      signal[i]=hp;
      previous=sample;
    }

    const levels=[];
    for (let i=0; i+N<=signal.length; i+=HOP) {
      let power=0;
      for(let j=i; j<i+N; j++) power+=signal[j]*signal[j];
      levels.push(10*Math.log10(power/N + 1e-12));
    }
    const sorted = levels.slice().sort((a,b)=>a-b);
    // Use the loudest sustained frames even for one word in a long recording.
    const peak = Math.max(quantile(sorted,.97), sorted[sorted.length-6]), floor = quantile(sorted,.10);
    const gate = Math.max(peak-31, Math.min(peak-14, floor+9), -65);
    const present = levels.map((level,i) => level>gate &&
      (levels[i-1]>gate || levels[i+1]>gate));
    const first = present.indexOf(true), last = present.lastIndexOf(true);
    const count = present.filter(Boolean).length;
    if (clipped > count*STEP*rate*.005) {
      return {error:'音量过大，录音出现削波。请把麦克风移远一点再试。'};
    }
    if (peak < -52) return {error:'声音太小或没有录到声音。请检查麦克风，靠近一些再录。'};
    if (count<7) return {error:'有效声音太短。请等录音开始后再读完整句。'};

    const frames=[], pauses=[], mean=new Float64Array(BANDS);
    const re=new Float32Array(N), im=new Float32Array(N);
    const low=new Float32Array(127), corr=new Float32Array(57);
    let prior=first-1, voiced=0;
    for (let i=first; i<=last; i++) {
      if (!present[i]) continue;
      const t=i*STEP+N/(2*RATE);
      if ((i-prior-1)*STEP>=.28) {
        pauses.push({at:frames.length, duration:(i-prior-1)*STEP, t});
      }
      const offset=i*HOP;
      const f0=pitch(signal,offset,low,corr);
      if (f0!=null) voiced++;
      const bands=spectrum(signal,offset,re,im);
      let avg=0;
      for (const value of bands) avg+=value/BANDS;
      for(let j=0; j<BANDS; j++) {
        bands[j]-=avg;
        mean[j]+=bands[j]/count;
      }
      frames.push({t, f0, bands, level:levels[i]-peak});
      prior=i;
    }
    // Center the spectrum per utterance to reduce differing microphone and
    // vocal-tract response. A steady hum alone has very little spectral change.
    let variation=0;
    for (const frame of frames) {
      let power=0;
      for (let b=0; b<BANDS; b++) {
        frame.bands[b]-=mean[b];
        power+=frame.bands[b]**2;
      }
      variation+=Math.sqrt(power/BANDS)/count;
      const scale=1/Math.sqrt(power+4);
      for(let b=0; b<BANDS; b++) frame.bands[b]*=scale;
    }
    if (voiced<Math.max(4,count*.12) || variation<1.25 || peak-floor<4) {
      return {error:'没检测到清晰、连续的人声。请戴上耳机，避开背景噪声后重录。'};
    }
    const range=[first*STEP, last*STEP + N/RATE];
    const duration=range[1]-range[0];
    return {frames, pauses, range, duration, talking:duration-pauses.reduce((s,p)=>s+p.duration,0)};
  }

  function distance(a,b) {
    let d=0;
    for(let k=0;k<BANDS;k++) d+=a.bands[k]*b.bands[k];
    const level=Math.min(1,Math.abs(a.level-b.level)/18);
    return .78*(1-limit(d,-1,1)) + .14*level + .08*((a.f0==null)!==(b.f0==null));
  }

  // Banded dynamic time warping. Each step advances one or both recordings,
  // with a small cost for non-diagonal steps.
  // Only two cost rows and one byte of trace per cell are needed.
  function align(a,b) {
    const n=a.length,m=b.length, width=Math.max(9, Math.ceil(.22*m));
    let previous=new Float32Array(m+1).fill(Infinity), current=previous.slice();
    const trace=new Uint8Array((n+1)*(m+1));
    previous[0]=0;
    for (let i=1;i<=n;i++) {
      current.fill(Infinity);
      const center=Math.round(i*m/n);
      for(let j=Math.max(1,center-width); j<=Math.min(m,center+width); j++) {
        const diag=previous[j-1], up=previous[j]+.13, left=current[j-1]+.13;
        const best=Math.min(diag,up,left);
        trace[i*(m+1)+j] = best===diag ? 0 : best===up ? 1 : 2;
        current[j]=best+distance(a[i-1],b[j-1]);
      }
      [current,previous]=[previous,current];
    }
    const map=new Uint16Array(n), costs=new Float32Array(n);
    let i=n,j=m;
    while(i && j) {
      map[i-1]=j-1;
      costs[i-1]=distance(a[i-1],b[j-1]);
      const step=trace[i*(m+1)+j];
      if(step!==1) j--;
      if(step!==2) i--;
    }
    let strain=0;
    for(let k=0;k<n;k++) strain+=(map[k]/m-k/n)**2/n;
    return {map,costs,cost:previous[m]/Math.max(n,m),strain:Math.sqrt(strain)};
  }

  function ending(sample, scale=1) {
    const voiced=sample.frames.filter(frame=>frame.f0!=null);
    const end=voiced[voiced.length-1].t;
    const tail=voiced.filter(frame=>end-frame.t<=limit(.29*scale,.21,.40));
    if (tail.length<8 || end-tail[0].t<.15 || sample.range[1]-end>.23) return null;
    const notes=tail.map(frame=>frame.f0);
    const start=median(notes.slice(0,4)), last=median(notes.slice(-4));
    // Reject large octave-like jumps or an isolated unreliable pitch track.
    if (Math.abs(last-start)>10 || tail.some((f,i)=> i>0 &&
      (f.t-tail[i-1].t>.12 || Math.abs(f.f0-notes[i-1])>9))) return null;
    return last-start;
  }

  function cut(sample, start, end) {
    return [Math.max(start,sample.range[0]),Math.min(end,sample.range[1])];
  }

  // Match a pause to the corresponding point in the other utterance's
  // aligned speech, so slower delivery does not shift every later comparison.
  function pauseFocus(a,b,map) {
    const unused=new Set(b.pauses);
    const differences=[];
    for (const gap of a.pauses) {
      const expected=map[gap.at];
      let other;
      for(const p of unused) {
        if (Math.abs(p.at-expected)<=9 && (!other||Math.abs(p.at-expected)<Math.abs(other.at-expected))) other=p;
      }
      if(other) unused.delete(other);
      differences.push([gap,other || {t:b.frames[expected].t,duration:0}]);
    }
    for(const gap of unused) {
      const at=map.findIndex(i=>i>=gap.at);
      differences.push([{t:a.frames[at<0 ? a.frames.length-1 : at].t,duration:0},gap]);
    }
    const diff=([x,y])=>Math.abs(x.duration-y.duration);
    differences.sort((p,q)=>diff(q)-diff(p));
    if (!differences.length || diff(differences[0])<.35) return null;
    const [x,y]=differences[0];
    const segment=(sample,p)=>cut(sample,p.t-p.duration-.38,p.t+.38);
    const gapText=p=>p.duration ? '停顿约 '+sec(p.duration) : '没有明显停顿';
    const tip='这段录音'+gapText(x)+'，示范'+gapText(y)+'。'+(x.duration>y.duration
      ? '先慢读这一段，再试着缩短停顿。'
      : '听清意群的边界，再留出相似的换气时间。');
    return {user:segment(a,x),reference:segment(b,y),tip};
  }

  function localFocus(a,b,{costs,map}) {
    // Look for a sustained, unusually large local change relative to this
    // speaker's own baseline. Broad differences in timbre do not merit a loop.
    if(costs.length<24) return null;
    const baseline=median(Array.from(costs));
    let high=Math.max(.58,baseline+.47), at=-1;
    for (let i=0; i<=costs.length-8; i++) {
      let average=0;
      for(let j=i;j<i+8;j++) average+=costs[j]/8;
      if(average>high) { high=average; at=i; }
    }
    if(at<0) return null;
    const span=(sample,i,j)=>cut(sample,sample.frames[i].t-.3,sample.frames[j].t+.3);
    return {
      user:span(a,at,at+7),reference:span(b,map[at],map[at+7]),
      tip:'这小段的声音变化与示范差别较大，也可能受音色或收音影响。放慢对听，再按原速读一遍。'
    };
  }

  function compare(userBuffer,referenceBuffer=null) {
    const safe=buffer=>{
      try { return analyse(buffer); }
      catch { return {error:'无法读取音频。请检查录音权限后重试。'}; }
    };
    const a=safe(userBuffer), b=referenceBuffer && safe(referenceBuffer);
    const result={
      error:a.error || null, seconds:a.duration || 0, referenceSeconds:b?.duration || null,
      feedback:[], focus:null, userRange:a.range || [0,0], referenceRange:b?.range || null
    };
    if (a.error) return result;
    const feedback=result.feedback;
    if (!b || b.error) {
      feedback.push('检测到 ' + sec(a.duration) + ' 语音，中间有 ' + a.pauses.length +
        ' 处至少 0.28 秒的停顿。' + (b?.error ? '示范音频暂时无法分析，试试更短的一句。' : '播放示范再对照语速和停顿。'));
      return result;
    }
    const ratio=a.talking/b.talking;
    const mismatch=()=>{
      feedback.push('两段声音难以稳定对齐。请确认跟读同一句，戴耳机听完再完整录一次。');
      return result;
    };
    if (ratio<.52 || ratio>1.9) return mismatch();
    const match=align(a.frames,b.frames);
    // Similar timing across different speakers can coexist with a moderate
    // spectral distance. A strongly warped path also makes comparison risky.
    if (match.cost>.57 || (match.cost>.25 && match.strain>.085)) return mismatch();
    const delta=Math.round(Math.abs(ratio-1)*100);
    const pace=ratio>1.15 ? '用时长约 '+delta+'%。先按示范打拍子，减少逐字拖长。'
      : ratio<.87 ? '用时短约 '+delta+'%。试着放慢一点，保留每个音节。'
      : '用时接近。跟着示范再读一次，保持节奏。';
    feedback.push((a.pauses.length||b.pauses.length ? '扣除明显停顿后，' : '')+'与示范相比，'+pace);
    // Lower-confidence matches only support an overall duration comparison.
    if (match.cost>.50 || (match.cost>.40 && match.strain>.05)) {
      feedback.push('局部声音不易对齐。请先回听完整句子，再分段对照。');
      return result;
    }
    result.focus=pauseFocus(a,b,match.map);
    if (result.focus) feedback.push(result.focus.tip);
    else if (a.pauses.length || b.pauses.length) {
      feedback.push('明显停顿有 '+a.pauses.length+' 处，示范有 '+b.pauses.length+' 处。对照停顿前后的词组。');
    }
    const pitchA=ending(a,ratio), pitchB=ending(b);
    if (pitchA!=null && pitchB!=null && Math.min(a.duration,b.duration)>.7) {
      const change=n=>Math.abs(n)<2 ? '较平' : (n>0?'上升':'下降')+'约 '+Math.round(Math.abs(n))+' 个半音';
      const tip='句尾音高变化，示范'+change(pitchB)+'，录音'+change(pitchA)+'。';
      if (Math.abs(pitchA-pitchB)>=3.5) {
        const instruction=tip+'先哼出示范的起伏，再带词跟读。';
        feedback.push(instruction);
        if (!result.focus) {
          const tail=s=>cut(s,s.range[1]-.75,s.range[1]);
          result.focus={user:tail(a),reference:tail(b),tip:instruction};
        }
      } else {
        feedback.push(tip+'模仿起伏即可，无需追求相同的音高。');
      }
    }
    if (!result.focus && match.cost<.32) {
      result.focus=localFocus(a,b,match);
      if(result.focus) feedback.push(result.focus.tip);
    }
    return result;
  }

  return {compare};
})();
