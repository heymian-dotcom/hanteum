// node --test scripts/acoustic.test.cjs
// ffmpeg is used only by these tests to decode the same shipped MP3s as the web app.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync,spawnSync} = require('node:child_process');
const path = require('node:path');
global.window=global;
require('../acoustic.js');
const {compare}=Acoustic;
const rate=16000;
const buffer=(samples,sampleRate=rate)=>({
  sampleRate, duration:samples.length/sampleRate,
  getChannelData(channel) { assert.equal(channel,0); return samples; }
});
function noise(samples,amount) {
  let seed=7919;
  return samples.map(v=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return v+amount*(seed/4294967296-.5);
  });
}

test('rejects short, invalid, quiet, clipped, noisy and non-speech signals',()=>{
  const blank=new Float32Array(rate);
  assert.match(compare(null).error,/无法/);
  assert.match(compare(buffer(blank.slice(0,1000))).error,/太短/);
  assert.match(compare(buffer(new Float32Array(rate*31))).error,/太长/);
  assert.match(compare(buffer(blank)).error,/声音太小/);
  assert.match(compare(buffer(noise(blank,.3))).error,/人声/);
  assert.match(compare(buffer(blank.map((_,i)=>.4*Math.sin(i*.15)))).error,/人声/);
  assert.match(compare(buffer(blank.map((_,i)=>i%2?-1:1))).error,/削波/);
});

const audioTest=spawnSync('ffmpeg',['-version']).status===0 ? test : test.skip;
const question='4c/4c116edf2f85.mp3';
const demo=(file=question,sampleRate=rate,...args)=>{
  const output=execFileSync('ffmpeg',['-v','error','-i',path.resolve(__dirname,'../audio',file),
    ...args,'-ar',String(sampleRate),'-f','f32le','-'],{maxBuffer:6000000});
  return new Float32Array(output.buffer,output.byteOffset,output.length/4);
};
const modifyPitch=(samples,factor)=>Float32Array.from({length:samples.length/factor},(_,i)=>{
  const x=i*factor,j=Math.floor(x);
  return samples[j]*(1-(x-j))+(samples[j+1]||0)*(x-j);
});
function assertFocus(result,tip) {
  assert.equal(result.error,null);
  assert(result.focus);
  assert.match(result.focus.tip,tip);
  for(const key of ['user','reference']) {
    const [a,b]=result.focus[key], [lo,hi]=result[key+'Range'];
    assert(a>=lo && b<=hi && b-a>.2);
  }
}

audioTest('same original speech, gain, delay, ambient noise and different sample rates',()=>{
  const raw=demo(), reference=buffer(raw);
  const added=new Float32Array(raw.length+2*rate);
  added.set(raw.map(x=>x*.45),rate);
  const result=compare(buffer(noise(added,.003)),reference);
  assert.equal(result.error,null);
  assert.equal(result.focus,null);
  assert(Math.abs(result.seconds-result.referenceSeconds)<.1);
  assert(Math.abs(result.userRange[0]-result.referenceRange[0]-1)<.08);
  const resampled=compare(buffer(demo(question,44100),44100),reference);
  assert.equal(resampled.error,null);
  assert.equal(resampled.focus,null);
  assert.match(resampled.feedback.join(''),/用时接近/);
  assert.match(compare(buffer(raw.map(v=>v/200)),reference).error,/声音太小/);
  assert.match(compare(buffer(raw.map(v=>Math.min(1,Math.max(-1,6*v)))),reference).error,/削波/);
});

audioTest('a real pause is localized in both directions and excluded from pace',()=>{
  const raw=demo(), middle=raw.length/2;
  const delayed=new Float32Array(raw.length+rate);
  delayed.set(raw.slice(0,middle));
  delayed.set(raw.slice(middle),middle+rate);
  const result=compare(buffer(delayed),buffer(raw));
  assertFocus(result,/缩短停顿/);
  assert.match(result.feedback.join(''),/用时接近/);
  assert(result.focus.user[0]<middle/rate && result.focus.user[1]>middle/rate+1);
  assert(result.focus.reference[0]<middle/rate && result.focus.reference[1]>middle/rate);
  assertFocus(compare(buffer(raw),buffer(delayed)),/换气时间/);
});

audioTest('rate, pitch contour and a localized spectral change have distinct evidence',()=>{
  const raw=demo(), reference=buffer(raw);
  for(const [tempo,expect] of [[.80,/用时长/],[1.22,/用时短/]]){
    const result=compare(buffer(demo(question,rate,'-af','atempo='+tempo)),reference);
    assert.match(result.feedback.join(''),expect);
    assert.equal(result.focus,null);
  }
  const original=compare(reference,reference);
  assert.match(original.feedback.join(''),/句尾音高/);
  assert.equal(original.focus,null);
  // Lower just the final rising syllable.
  const start=2.2*rate;
  const lowered=Float32Array.from([...raw.slice(0,start),...modifyPitch(raw.slice(start),.7)]);
  const result=compare(buffer(lowered),reference);
  assertFocus(result,/句尾音高/);
  assert(result.focus.user[1]>start/rate);
  const local=raw.slice();
  local.set(modifyPitch(raw.slice(1.1*rate,1.44*rate),.65).slice(0,.34*rate),1.1*rate);
  const segment=compare(buffer(local),reference);
  assertFocus(segment,/声音变化/);
  assert(segment.focus.user[0]<1.3 && segment.focus.user[1]>1.3);
});

audioTest('a missing reference or a different line never prompts a phoneme correction',()=>{
  const raw=buffer(demo());
  const alone=compare(raw,null);
  assert.equal(alone.error,null);
  assert.equal(alone.referenceRange,null);
  assert.equal(alone.referenceSeconds,null);
  assert.equal(alone.focus,null);
  assert(alone.seconds>1);
  for(const file of ['m/a8/a876a948d77c.mp3','e0/e0c65aeb55aa.mp3']){
    const result=compare(buffer(demo(file)),raw);
    assert.equal(result.focus,null);
    assert.match(result.feedback.join(''),/同一句/);
  }
});

audioTest('long listening passage at mobile sample rate and 25 s padded recording',()=>{
  const raw=demo('a2/a2db06146906.mp3',48000);
  const padded=new Float32Array(48000*25);
  padded.set(raw,48000*2);
  const result=compare(buffer(padded,48000),buffer(raw,48000));
  assert.equal(result.error,null);
  assert(result.seconds>14 && result.seconds<19);
  assert(Math.abs(result.referenceSeconds-result.seconds)<.1);
  assert.equal(result.focus,null);
});
