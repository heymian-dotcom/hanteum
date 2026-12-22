// Run "node scripts/study-audio.cjs" to check the authored corpus, paths and both manifests.
const {readFileSync, existsSync, statSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const local = file => path.resolve(__dirname, '..', file);
const read = file => readFileSync(local(file), 'utf8');
const scope = vm.createContext({TextEncoder});
scope.window = scope;
for (const file of ['course-lexicon.js', 'book-words.js', 'book-lessons.js', 'book-activities.js', 'book-output.js', 'book-patterns.js', 'book-topics.js', 'study-companions.js', 'course-contrasts.js', 'course-grammar.js', 'course-skills.js', 'course-culture.js', 'course-topics.js', 'course-texts.js', 'daily-material.js', 'daily-readings.js', 'voice.js', 'speaking-data.js', 'audio/index.js', 'advanced.js', 'listening-data.js', 'reading-plus.js']) {
  vm.runInContext(read(file), scope, {filename:file});
}
const html = read('index.html');
const course = html.slice(html.indexOf('const BASE ='), html.indexOf('const IRREGULAR_GUIDES ='));
const {vocab, grammars, cloze, reading} = vm.runInContext(course + `
  ({vocab: BUILTIN_VOCAB, grammars: GRAMMAR_BANK, cloze: GRAMMAR_CLOZE, reading: TOPIK_READING_BANK})
`, scope);
const writing = read('writing.js').split('  const numbers = [51,52,53,54];')[0];
const papers = vm.runInContext(writing + 'return papers;})();', scope);
const clips = [];
function add(text, voice = 'f', spoken = text) {
  assert(text.trim() && spoken.trim(), 'Empty recording');
  clips.push([voice, text, spoken]);
}
for (const group of scope.speakingLessons) for (const item of group.items) {
  add(item.ko);
  assert(item.ko.includes(item.focus) && item.pron.includes(item.sound.slice(1,-1)), item.ko);
  if (item.ko !== item.focus) add(item.focus);
}
for (const group of scope.listeningBank) {
  for (const [voice, text, spoken] of group.lines) add(text, voice, spoken);
}
for (const w of vocab) {
  add(w.ko);
  add(w.exKo);
  if (['adj','verb'].includes(w.pos)) {
    const c = scope.conjugate(w.ko, w.pos, w.rule);
    add(c.present);
    add(c.past);
  }
}
for (const row of scope.NIKL_ROWS.concat(scope.BOOK_WORDS)) {
  add(row[20]||row[2]);
  add(row[13].replaceAll(' / ',' '));
  if(row[25])add(row[25][1].replaceAll(' / ',' '));
}
for (const [,example] of Object.values(scope.BOOK_EXAMPLES)) add(example);
for (const line of Object.values(scope.STUDY_LINES)) add(line);
for (const {r,g} of Object.values(scope.BOOK_TASKS)) {
  add(r[0]);
  for (const item of g) add(item[1].replace(/[\[\]]/g,''));
}
for (const row of scope.BOOK_TOPICS) add(row[3]);
for (const rows of Object.values(scope.BOOK_PATTERNS)) {
  for (const [,,,sentence] of rows) add(sentence.replace(/[\[\]]/g,''));
}
for (const [response] of Object.values(scope.BOOK_RESPONSES)) add(response);
for (const a of Object.values(scope.BOOK_MODELS)) add(a[2*a[4]]);
for (const [sample] of Object.values(scope.BOOK_SOUNDS)) add(sample);
for (const group of Object.values(scope.BOOK_GUIDES)) {
  for (const [,question] of group) add(question);
}
for (const family of scope.COURSE_CONTRASTS) {
  for (const [, ,phrase, ,spoken] of family)add(phrase.replace(/[\[\]]/g,''),'f',spoken);
}
for (const row of scope.NIKL_GRAMMAR) {
  for (const item of row.slice(7)) add(item[0].replace(/[\[\]]/g,''));
}
for (const row of scope.COURSE_TEXTS) add(row[4]);
for (const row of scope.COURSE_CULTURE) add(row[5]);
for (const row of scope.COURSE_TOPICS) add(row[5]);
for (const row of scope.NIKL_SKILLS) add(row[2]);
for (const row of scope.NIKL_FUNCTIONS) add(row[3]);
for (const row of scope.NIKL_SOUNDS) add(row[2]);
for (const g of grammars) for (const example of g.examples) add(example.ko);
for (const q of [...cloze,...scope.DailyContent.cloze]) add(q.sentence.replace('___', q.answer));
for (const item of [...reading,...scope.DailyContent.readings]) {
  const prompt = scope.KoreanAudio.passage(item);
  add(prompt, 'f', prompt.replace(/[㉠-㉣]/g, ' '));
  if (item.passage.includes('___')) add(scope.KoreanAudio.passage(item, true));
}
for (const paper of papers) {
  for (const t of paper.tasks.slice(0, 2)) {
    add(t.body.replace('( ㉠ )', t.model[0]).replace('( ㉡ )', t.model[1])
      .split('연락처')[0].replace(/\s+/g,' ').trim());
  }
}
add('한국어를 공부해요.');

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(clips));
} else {
  const indexed = [];
  for (const [set, prefix] of [[scope.HANTEUM_AUDIO_KEYS, 'audio/'], [scope.HANTEUM_MALE_KEYS, 'audio/m/']]) {
    for (const key of set) {
      const filename = local(prefix + key.slice(0, 2) + '/' + key + '.mp3');
      assert(existsSync(filename) && statSync(filename).size > 1000, filename);
      indexed.push(filename);
    }
  }
  assert.equal(indexed.length, scope.HANTEUM_AUDIO_BYTES.length, 'stale byte index');
  indexed.forEach((file,i)=>assert.equal(statSync(file).size,scope.HANTEUM_AUDIO_BYTES[i],file));
  // Sentences corrected since the last recording session. The device voice reads them until generate-audio.py has run.
  const pending = new Set(JSON.parse(read('scripts/unrecorded.json')));
  const missing = clips.filter(([voice, text]) => !scope.KoreanAudio.has(text, voice) && !pending.has(text));
  for (const text of pending) assert(clips.some(c => c[1] === text) && !scope.KoreanAudio.has(text), 'stale entry in unrecorded.json: ' + text);
  if (missing.length) {
    console.error('Missing recordings', missing.length, missing.slice(0, 5).map(([v,t])=>[v,t.slice(0,45)]));
    process.exitCode = 1;
  } else {
    console.log('Indexed files:', indexed.length, 'spoken items:', clips.length, pending.size ? pending.size + ' still to record.' : 'all present.');
  }
}
