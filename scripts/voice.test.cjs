// Run with node --test scripts/voice.test.cjs
const {test} = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
global.state = {settings:{ttsRate:1}};
global.showTinyNotice = () => {};
require('../audio/index.js');
require('../voice.js');
require('../listening-data.js');
require('../reading-plus.js');

test('lookup handles whitespace and both Korean speakers', () => {
  const lines = listeningBank.flatMap(g => g.lines);
  for (const [speaker,text] of lines) {
    const url = KoreanAudio.url(' ' + text + '\n', speaker);
    assert.ok(url && url.endsWith('.mp3'));
    assert.equal(url.includes('/m/'), speaker === 'm');
  }
});

test('word corrections and dictionary links', () => {
  const word = KoreanAudio.correct({ko:'일하다',pron:'[이라다]',bridge:'[이라다]'});
  assert.equal(word.pron,'[일하다]');
  assert(!word.bridge.includes('[이라다]'));
  assert.match(KoreanAudio.dictionaryUrl('일하다'), /ParaWordNo=57309$/);
  assert(!KoreanAudio.dictionaryUrl('사용자 & 입력').includes('& 입력'));
});

test('review fills question 49 without speaking the answer to question 48', () => {
  const group = readingPlus.items.find(g => g.id === 'rp48');
  const blank = group.questions[1];
  const answer = blank.options[blank.answer];
  assert(!KoreanAudio.passage(group).includes(answer));
  assert(KoreanAudio.passage(group,true).includes(answer));
});

test('unavailable recording never falls through to a default or remote system voice', async () => {
  const spoken = [];
  const voices = [
    {name:'English',lang:'en-US',localService:true},
    {name:'Remote',lang:'ko-KR',localService:false}
  ];
  global.SpeechSynthesisUtterance = class {constructor(text){this.text=text}};
  global.speechSynthesis = {
    getVoices:() => voices,
    speak(u) { spoken.push(u); queueMicrotask(() => u.onend?.()); },
    cancel() {}
  };
  const fallback = [['f','한국어를 배워요. 같이 연습해요.']];
  assert.equal(await KoreanAudio.play(fallback),false);
  assert.equal(spoken.length,0);
  voices.push({name:'Yuna',lang:'ko-KR',localService:true});
  assert(await KoreanAudio.play(fallback));
  assert.equal(spoken.length,2);
  assert(spoken.every(u => u.voice.name === 'Yuna' && u.lang === 'ko-KR'));
});

test('cancelling a recording releases its pending promise and stops the queue', async () => {
  global.Audio = class {
    getAttribute() {return null;}
    play() {return Promise.resolve();}
    pause() {}
  };
  const played = [];
  const playback = KoreanAudio.play(listeningBank[0].lines, {onLine: i => played.push(i)});
  KoreanAudio.stop();
  assert.equal(await playback,false);
  assert.deepEqual(played,[0]);
});
