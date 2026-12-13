// node --test scripts/pronunciation.test.cjs
const {test} = require('node:test');
const assert = require('node:assert/strict');

global.window = global;
require('../pronunciation.js');
const {analyze,guide} = Pronunciation;
const text = result => result.tips.join(' ');

test('text match ignores punctuation and spacing and normalizes decomposed Hangul', () => {
  const r = analyze(' 한 국어! ', '한국어。'.normalize('NFD'),'[한구거]');
  assert.equal(r.status,'match');
  assert.deepEqual(r.pairs, Array.from('한국어',ch=>({target:ch,heard:ch,kind:'match'})));
  assert.match(text(r), /文字无法判断/);
  assert.match(text(r),/连音/);
  assert.doesNotMatch(text(r), /满分|发音准确|\d+[%分]/);
});

test('empty, unsupported and mixed scripts cannot be credited as matching', () => {
  for (const h of ['',null,undefined,'…','🇰🇷','ㅠㅠ','你好','coffee','123']) {
    const r=analyze('한글',h);
    assert.equal(r.status,'empty');
    assert.deepEqual(r.pairs,[]);
  }
  assert.equal(analyze('ABC','한글').status,'empty');
  for (const h of ['한글 2','한글 xyz','한국어 한글 ㅋㅋ']) {
    assert.equal(analyze('한글',h).status,'different');
  }
  assert.equal(analyze('TOPIK 6급','급').status,'different');
  assert.equal(guide('unknown','[가]'),'');
  assert.equal(guide('모르는표현'),'');
  assert.equal(guide('한글','<script>alert(1)</script>'),'');
  assert.equal(analyze('가'.repeat(513),'가').pairs.length,0);
});

test('alignment preserves original syllables through deletion, insertion and repeated text', () => {
  let r = analyze('안녕하세요','안녕세요');
  assert.equal(r.status,'partial');
  assert.deepEqual(r.pairs[2], {target:'하',heard:'',kind:'missing'});
  assert.match(text(r),/少了第 3 拍「하」/);
  assert.equal(r.pairs.filter(p=>p.kind==='match').length,4);
  r = analyze('사람','사아람');
  assert.deepEqual(r.pairs[1],{target:'',heard:'아',kind:'extra'});
  assert.match(text(r),/多了/);
  assert.deepEqual(analyze('고고고','고고').pairs.map(p=>p.kind),['match','match','missing']);
  r = analyze('이건 제 책이에요','이거 제이 책이에요');
  assert.equal(r.pairs.map(p=>p.target).join(''),'이건제책이에요');
  assert.equal(r.pairs.map(p=>p.heard).join(''),'이거제이책이에요');
  assert.deepEqual(r.pairs.filter(p=>p.kind!=='match').map(p=>p.kind),['replace','extra']);
});

test('unrelated ASR output prompts another recording, no invented correction', () => {
  const result = analyze('국물','사랑합니다','[궁물]');
  assert.equal(result.status,'different');
  assert.match(text(result),/重新录音/);
  assert.doesNotMatch(text(result),/元音|收音|鼻音化/);
});

test('minimal contrasts give vowel, aspiration, tension and Cantonese coda cues', () => {
  for(const [word,transcript,tip] of [
    ['어머니','오머니',/元音 ㅓ/],['으','우',/双唇平展/],['왜','외',/接近/],
    ['배','베',/首尔口语/],['불','풀',/平音/],['풀','불',/送气音/],['빵','방',/紧音/],
    ['바보','바포',/起音/],['곰','공',/粤语「心」的 -m/],['공','곤',/粤语「星」的 -ng/],
    ['밥','바',/粤语「十」的 -p/],['옷','오',/粤语「八」的 -t/],['밖','바',/粤语「百」的 -k/]
  ]){
    const r=analyze(word,transcript);
    assert.equal(r.status,'partial');
    assert.match(text(r),tip);
  }
});

test('surface spellings are not treated as evidence of incorrect articulation', () => {
  for (const [target,heard,phonetic] of [
    ['국물','궁물','[궁물]'],['옷','옻'],['같이','가치'],['한국어!','한구거'],
    ['밥을','바블'],['앉아','안자'],['감사합니다','감사함니다'],['좋다','조타'],
    ['맛있다','마딛따','[마싣따/마딛따]'],['맛있다','마싣따','[마싣따] / [마딛따]']
  ]) {
    const r=analyze(target,heard,phonetic);
    assert.equal(r.status,'partial');
    assert.match(text(r),/参考读音相符/);
    assert.equal(r.pairs.map(p=>p.target).join(''),target.replace('!',''));
    assert.equal(r.pairs.map(p=>p.heard).join(''),heard);
  }
});

test('practice cues follow target sounds across spelling boundaries', () => {
  assert.match(text(analyze('학교','학쿄','[학꾜]')), /ㄲ 是紧音/);
  assert.match(text(analyze('한국어','한구커','[한구거]')), /ㄱ 是平音/);
  assert.doesNotMatch(text(analyze('한국어','한구커','[한구거]')), /ㅇ 不发|收音 ㄱ/);
  assert.match(text(analyze('국물','군물','[궁물]')), /收音 ㅇ/);
  assert.doesNotMatch(text(analyze('국물','군물','[궁물]')), /收音 ㄱ/);
  for (const [word,pron,rule] of [
    ['먹는','[멍는]',/鼻音化/],['설날','[설랄]',/流音化/],['입학','[이팍]',/送气化/],
    ['같이','[가치]',/腭化/],['빛이','[비치]',/连音/],['학생','[학쌩]',/紧音化/],
    ['좋아요','[조아요]',/脱落/],['꽃','[꼳]',/收音/],['맛있다','[마싣따\/마딛따]',/或/]
  ]) assert.match(guide(word,pron),rule);
});

test('scene references preserve spelling and spacing across syllabic changes', () => {
  require('../speaking-data.js');
  const syllables = str => str.replace(/[^가-힣]/g,'');
  for (const {ko,pron} of speakingLessons.flatMap(group=>group.items)) {
    const reference = syllables(pron);
    const result = analyze(ko,reference,pron);
    const same = syllables(ko) === reference;
    assert.equal(result.status,same?'match':'partial',ko);
    assert.equal(result.pairs.map(p=>p.target).join(''),syllables(ko));
    assert.equal(result.pairs.map(p=>p.heard).join(''),reference);
    if (!same) assert.match(text(result),/参考读音相符/);
    assert.doesNotMatch(text(result),/undefined|null/);
  }
  assert.match(guide('밥을 더 주세요.','[바블 더 주세요]'),/밥을 더 주세요 读 \[바블 더 주세요\]/);
});
