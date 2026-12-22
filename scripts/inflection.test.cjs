// Compare every generated form with the dictionary's own 活用 column, and check that each card
// has a Chinese translation and a Korean definition. Needs Node only.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const c=vm.createContext({TextEncoder});c.window=c;
for(const name of ['voice','advanced','reading-plus','course-lexicon','course-examples','course-inflect','course-contrasts','course-grammar',
  'course-topics','course-culture','book-words','curriculum'])vm.runInContext(read(name+'.js'),c,{filename:name+'.js'});
const s=read('index.html');
const vocab=vm.runInContext(s.slice(s.indexOf('const BASE ='),s.indexOf('const IRREGULAR_GUIDES ='))+';BUILTIN_VOCAB',c);
vm.runInContext('Curriculum',c).mount(vocab,[],[]);
const {C,conjugate,detectRule,RULE_META}=vm.runInContext('({C:Curriculum,conjugate,detectRule,RULE_META})',c);
const fresh=vocab.filter(w=>w.entry&&!w.legacy);
const forms=(ko,pos='verb',rule='auto')=>{const x=conjugate(ko,pos,rule);return [x.present,x.past,x.modPresent,x.myeon,x.formal]};

// 활용 entries are uncontracted (가르치어). Contract them the way the cards print them.
const JUNG=[...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const join={'ㅏ아':'ㅏ','ㅓ어':'ㅓ','ㅕ어':'ㅕ','ㅐ어':'ㅐ','ㅔ어':'ㅔ','ㅗ아':'ㅘ','ㅜ어':'ㅝ','ㅣ어':'ㅕ','ㅚ어':'ㅙ'};
function contract(form){
  const last=form.at(-1),prev=form.at(-2);
  if(form.endsWith('하여'))return form.slice(0,-2)+'해';
  if(!prev||!'아어'.includes(last))return form;
  const code=prev.charCodeAt(0)-0xAC00;
  if(code<0||code%28)return form;
  const vowel=join[JUNG[Math.floor(code/28)%21]+last];
  return vowel?form.slice(0,-2)+String.fromCharCode(0xAC00+(Math.floor(code/588)*21+JUNG.indexOf(vowel))*28):form;
}

test('every card with dictionary forms agrees with the generated ones',()=>{
  const wrong=[];let compared=0;
  for(const w of fresh){
    if(!C.canInflect(w)||!w.entry[17]?.length)continue;
    const x=conjugate(w.ko,w.pos,w.rule),stem=x.stem;
    const known=new Set([x.modPresent,x.modPast,x.aeoStem,x.nikka.slice(0,-1),x.formal,x.past.replace(/어요$/,'습니다'),
      ...['고','지','기','거라','너라'].map(e=>stem+e)]);
    for(const form of w.entry[17]){
      compared++;
      if(!known.has(form)&&!known.has(contract(form)))wrong.push([w.entry[0],w.ko,form,x.rule].join(' '));
    }
  }
  // These describe a present state with the past form (낡았습니다), so the plain formal form is not shown.
  const plain=['n1442 오래되다 오래됩니다','n2060 낡다 낡습니다','n4222 못되다 못됩니다','n4786 안되다 안됩니다'];
  // 늦다 is taught as 晚 (늦은). 늦는 belongs to its use as a verb.
  // The dictionary row lists 서툴어, the standard form is 서툴러 (표준어 규정 제16항).
  assert.deepEqual(wrong.sort(),[...plain.map(x=>x+' regular'),'n4566 서툴다 서툴어 twin','n146 늦다 늦는 regular'].sort());
  assert.ok(compared>6000,String(compared));
});

test('irregular classes, compounds and homographs',()=>{
  for(const [ko,pos,...expected] of [
    ['드러눕다','verb','드러누워요','드러누웠어요','드러눕는','드러누우면','드러눕습니다'],
    ['누렇다','adj','누레요','누렜어요','누런','누러면','누렇습니다'],
    ['그렇다','adj','그래요','그랬어요','그런','그러면','그렇습니다'],
    ['받아쓰다','verb','받아써요','받아썼어요','받아쓰는','받아쓰면','받아씁니다'],
    ['푸르다','adj','푸르러요','푸르렀어요','푸른','푸르면','푸릅니다'],
    ['뵙다','verb','봬요','뵀어요','뵙는','뵈면','뵙습니다'],
    ['갖다','verb','가져요','가졌어요','갖는','가지면','갖습니다'],
    ['머물다','verb','머물러요','머물렀어요','머무는','머물면','머뭅니다'],
    ['그러다','verb','그래요','그랬어요','그러는','그러면','그럽니다'],
    ['아니다','adj','아니에요','아니었어요','아닌','아니면','아닙니다'],
    ['감동적이다','adj','감동적이에요','감동적이었어요','감동적인','감동적이면','감동적입니다'],
    ['줄짓다','verb','줄지어요','줄지었어요','줄짓는','줄지으면','줄짓습니다'],
    ['따르다','verb','따라요','따랐어요','따르는','따르면','따릅니다'],
    ['뒤적이다','verb','뒤적여요','뒤적였어요','뒤적이는','뒤적이면','뒤적입니다'],
    ['편집적이다','adj','편집적이에요','편집적이었어요','편집적인','편집적이면','편집적입니다'],
    ['재밌다','adj','재밌어요','재밌었어요','재밌는','재밌으면','재밌습니다'],
    ['헐겁다','adj','헐거워요','헐거웠어요','헐거운','헐거우면','헐겁습니다'],
    ['비좁다','adj','비좁아요','비좁았어요','비좁은','비좁으면','비좁습니다'],
    ['비다','verb','비어요','비었어요','비는','비면','빕니다'],
    ['지다','verb','져요','졌어요','지는','지면','집니다'],
    ['낡다','adj','낡았어요','낡았었어요','낡은','낡으면','낡았습니다'],
    ['돌아가시다','verb','돌아가세요','돌아가셨어요','돌아가시는','돌아가시면','돌아가십니다']
  ])assert.deepEqual([...forms(ko,pos)],expected,ko);
  const present=key=>{const w=C.byCourse.get(key);return conjugate(w.ko,w.pos,w.rule).present};
  assert.equal(present('n4247'),'묻어요');   // bury
  assert.equal(present('n5030'),'이르러요'); // arrive
  assert.equal(present('n3583'),'걷어요');   // gather in
  for(const w of vocab)if(C.canInflect(w))assert.ok(RULE_META[w.rule]&&conjugate(w.ko,w.pos,w.rule)?.present,w.id);
  for(const w of fresh){const f=C.inflection(w);if(f&&!f.noun)assert.ok(conjugate(f.ko,f.pos,f.rule)?.present,w.id)}
});

test('phrases inflect on their last word, fixed utterances do not',()=>{
  const f=key=>C.inflection(C.byCourse.get(key));
  assert.deepEqual([f('i2').ko,f('i2').pos],['보다','verb']);
  assert.deepEqual([f('i4').ko,f('i4').pos],['멀다','adj']);
  assert.equal(f('i17').rule,'regular');
  assert.equal(f('i289'),null);
  assert.equal(f('i454'),null); // 너는 너고 나는 나다: the pronoun 나, not the verb 나다
  assert.equal(f('n1769').pos,'adj');
  // Another sense of 눈(이) 높다 saved from the dictionary, and an idiom that has no card.
  const saved=ko=>C.inflection({ko,pos:'phrase',entry:['ref1_1',0,ko,'','관용구']});
  assert.equal(saved(C.byCourse.get('i4').ko).pos,'adj');
  assert.deepEqual([saved('없는 말이 많다').pos,saved('없는 손을 잡다').pos],['adj','verb']);
  assert.equal(f('n1865').noun,'감동적');
  assert.ok(C.limited(vocab.find(w=>w.entry?.[6]===61342)));
  for(const key of [...c.INFLECT.fixed,...c.INFLECT.copula,...c.INFLECT.regular,...c.INFLECT.verbs])assert.ok(C.byCourse.has(key),key);
  for(const [group,list] of Object.entries(c.INFLECT.adjectives))for(const n of list.split(' '))assert.ok(C.byCourse.get(group+n).ko.endsWith('다'),group+n);
});

test('every card has a Chinese translation and a Korean definition',()=>{
  const failures=[];
  for(const r of c.NIKL_ROWS.concat(c.BOOK_WORDS)){
    const w=C.byCourse.get(r[0]),zh=r[24]||'';
    if(!/[㐀-鿿]/.test(zh))failures.push([r[0],'translation']);
    if(r[13].split(' / ').length!==zh.split(' / ').length)failures.push([r[0],'turns']);
    if(!/[가-힣]/.test(w.koDef))failures.push([r[0],'definition']);
  }
  assert.deepEqual(failures.slice(0,20),[]);
  const ids=new Set(c.NIKL_ROWS.concat(c.BOOK_WORDS).map(r=>r[0]));
  assert.deepEqual(Object.keys(c.COURSE_EXAMPLES).filter(id=>!ids.has(id)),[]);
});

test('words already saved by the learner are kept whatever they contain',()=>{
  const r=c.NIKL_ROWS.find(r=>r[0]==='n5030');
  const saved=[
    {id:'dict_1_0',ko:'이르다',pos:'other',rule:'verified',zh:'到',note:'mine',entry:[...r]},
    {id:'custom_1',ko:'누르다',pos:'verb',rule:'reu_irreg',zh:'按'},
    {id:'dict_2_0',ko:'그런데',pos:'other',rule:'verified',zh:'可是',entry:['ref2',0,'그런데','','부사']},
    null,{ko:'이상한 자료',rule:'verified',entry:{}},{rule:'verified',entry:[]},'text'
  ];
  const before=JSON.parse(JSON.stringify(saved)),after=C.settleSaved(saved);
  assert.equal(after.length,before.length);
  assert.deepEqual([after[0].pos,after[0].rule],['verb','reo_irreg']);
  // Only the computed fields may change.
  const rest=w=>w&&typeof w==='object'?{...w,pos:0,rule:0,trapRegular:0}:w;
  assert.deepEqual(JSON.parse(JSON.stringify(after.map(rest))),before.map(rest));
  assert.deepEqual(JSON.parse(JSON.stringify([after[1],after[3],after[6]])),[before[1],before[3],before[6]]);
});
