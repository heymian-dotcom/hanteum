'use strict';
// The AI teacher beside papers, listening, drills and the reading library.
const assert=require('node:assert/strict'),{test}=require('node:test');
const {inside,site,register,shots}=require('./ai-site.cjs');

test('a paper, a listening item, a drill and a passage each bring their own material',{timeout:60000},async t=>{
  const {s,device}=await site(t),{p,shot}=await device();
  await p.evaluate(()=>localStorage.setItem('hanteum_pbt_v1',JSON.stringify({practice:{4:false,5:true},active:null,history:[{kind:'reading',at:0,answers:{1:0,2:1},flags:{},plays:{},end:Date.now(),atTime:Date.now(),timeout:true}]})));
  await p.reload();await p.waitForSelector('.dy-tasks');await register(p);
  const last=()=>inside(s.seen.filter(x=>x.body).at(-1).body),shut=async()=>{await p.waitForSelector('.ai-dialog .ai-it p:not(.ai-wait)');await p.keyboard.press('Escape');};

  await p.evaluate(()=>switchTab('exam'));await p.click('[data-ex="review:0"]');await p.click('[data-ai-debrief]');await shut();
  let m=last();assert.equal(m.time_ran_out,true);assert.equal(m.unanswered,48);assert.ok(m.missed.length>=48&&m.missed.every(q=>q.asked&&q.key));
  await p.locator('[data-ex^="goto:"]').first().click();await p.locator('.ai-ask').first().click();
  // A right answer opens with suggestions, a wrong one with the explanation.
  if(await p.locator('.ai-dialog .ai-hints button').count())await p.locator('.ai-dialog .ai-hints button').first().click();
  await shut();m=last();assert.equal(m.options.length,4);assert.ok(m.passage&&m.key&&m.translation);

  await p.evaluate(()=>switchTab('listening'));for(const n of await p.locator('.ex-question').all())await n.locator('[data-ex^="choose:"]').nth(0).click();
  await p.click('[data-ex=grade]');await p.locator('.ai-ask').first().click();if(await p.locator('.ai-dialog .ai-hints button').count())await p.locator('.ai-dialog .ai-hints button').first().click();
  await shut();m=last();assert.match(m.passage,/^(남|여): /);assert.match(m.type,/listening/);

  await p.evaluate(()=>switchTab('drill'));await p.click('[data-drill-mode=cloze]');
  await p.evaluate(()=>{const b=[...document.querySelectorAll('.drill-opt-btn')].find(x=>x.dataset.opt!==currentQ.answer);b.click();});
  await p.click('#drill-feedback .ai-ask');await shut();m=last();assert.match(m.question,/___/);assert.ok(m.marks&&m.point.pattern&&m.learner_chose!=='nothing');

  await p.evaluate(()=>jumpToReading('r28'));await p.waitForSelector('#reading-active-stage [data-rq]');
  await p.locator('[data-rq="0"][data-ropt="0"]').click();await p.locator('#reading-active-stage .ai-ask').click();await shut();m=last();assert.match(m.passage,/전세/);assert.match(m.learner_chose,/^1\. /);
  await p.locator('[data-rq="1"][data-ropt="0"]').click();assert.equal(await p.locator('#reading-active-stage .ai-ask').count(),2);
  // The whole record goes to the diagnosis in one piece.
  const r=await p.evaluate(()=>AiContext.record(30,0));assert.ok(r.listening_by_type.some(x=>x.wrong));assert.equal(r.papers.length,1);assert.ok(r.grammar_wrong.length&&r.reading_by_type.length);
  if(shots){await p.emulateMedia({colorScheme:'dark'});await p.evaluate(()=>AiUI.open('sentence'));await shot('dark');}
});
