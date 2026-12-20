// Convert source rows once. Source grades and Hanteum's ten lesson stages
// are independent dimensions. Linked cards always retain their old SRS ID.
window.Curriculum=(()=>{
  'use strict';
  const stages=[[],[6],[7,8],[1,2,3],[4,5],[9],[10]];
  const gradeOf=stage=>stages.findIndex(xs=>xs.includes(stage));
  const banks={n:'分级词汇',a:'常用补充',p:'固定词组',i:'惯用语',s:'谚语',r:'精读词句',u:'课文补充',x:'例句拓展',b:'跟书学词句'};
  const groups={구:'词组',관용구:'惯用语',속담:'谚语','문법‧표현':'语法表达',명사:'名词',동사:'动词',형용사:'形容词',부사:'副词',
    관형사:'冠形词',수사:'数词',의존명사:'依存名词',접사:'词缀',대명사:'代词',감탄사:'叹词',줄어든말:'缩略语',
    고유명사:'专有名词',품사없음:'表达',보조동사:'辅助动词',보조형용사:'辅助形容词',조사:'助词',어미:'词尾',
    표현:'表达',선어말어미:'先语末词尾',전성어미:'转成词尾',연결어미:'连接词尾',종결어미:'终结词尾'};
  const topics={'개념':'概念与关系','인간':'人和身心','사회 생활':'社会生活','삶':'生活与经历','경제 생활':'经济生活',
    '정치와 행정':'政治与行政','식생활':'饮食','교육':'教育','주생활':'居住','문화':'文化','자연':'自然','의생활':'衣着',
    '동식물':'动植物','종교':'宗教','과학':'科学','스포츠':'体育'};
  const labels={n:'全部分级词',a:'常用补充',p:'固定词组',i:'惯用语',s:'谚语',r:'精读词句',u:'课文补充',x:'例句拓展',b:'跟书学词句',extra:'全部拓展',legacy:'原版四语卡'};
  for(let n=1;n<=6;n++)labels['n'+n]=n+' 级词汇';
  const posZH=s=>String(s||'').replace(/\s/g,'').split(/[/∙‧·.・]/).map(t=>groups[t]||t).join(' / ');
  const posId=s=>({동사:'verb',형용사:'adj',명사:'noun',부사:'adv',관용구:'idiom',속담:'proverb',구:'phrase',접사:'affix'}[s]||'other');
  const posLabel=w=>w.entry&&!w.legacy?posZH(w.entry[4]):({noun:'名词',adj:'形容词',verb:'动词',adv:'副词'}[w.pos]||w.pos);
  const audio=w=>w.entry?.[20]||w.ko;
  const exAudio=s=>(s||'').replaceAll(' / ',' ');
  const canInflect=w=>(w.pos==='verb'||w.pos==='adj')&&(!w.entry||w.legacy);
  const label=w=>w.isCustom?'自建词包':w.grade?w.grade+' 级词汇':banks[w.group]||'教材补充';
  const keyOf=w=>w.grade?'n'+w.grade:w.group||(w.legacy?'legacy':'custom');
  const rowName=r=>r[3]||r[2];
  const normalize=s=>s.toLowerCase().normalize('NFC').replace(/\s+/g,'');
  const spelling=s=>normalize(s).replace(/\d/g,'');
  const bySpell=new Map(),byId=new Map(),byDict=new Map(),byCourse=new Map(),byGrade=new Map(),grammarById=new Map();
  const gradeGrammar=Array.from({length:7},()=>[]);
  const stageMap=new Map(stages.flat().map(n=>[n,[]]));
  const decks=new Map(Object.keys(labels).map(x=>[x,[]]));
  const gradePriority=['n1','n2','n3','n4','n5','n6'];
  const rank=new Map();
  for(const row of NIKL_RANKS){
    const raw=spelling(row[1]),k=({그제서야:'그제야',잊혀지다:'잊히다','도쿄(동경)':'도쿄','베이징(북경)':'베이징'}[raw]||raw);
    const r=rank.get(k);
    if(!r||row[4]<r[4]||(r[4]===row[4]&&row[0]&&(row[0]<r[0]||!r[0])))rank.set(k,row);
  }
  const order=w=>w.priority||199999;
  const compare=(a,b)=>order(a)-order(b);
  const isFresh=w=>!state.progress[w.id]||state.progress[w.id].status==='new';
  const isSolid=p=>p?.status==='known'&&p.reps>=3;
  const stats=list=>{
    let seen=0,known=0,solid=0,starred=0,review=0;
    const now=Date.now();
    for(const w of list){
      const p=state.progress[w.id];
      if(!p)continue;
      if(p.status!=='new')seen++;
      if(p.status==='known')known++;
      if(isSolid(p))solid++;
      if(p.starred)starred++;
      if(isWordDue(p,now))review++;
    }
    return {total:list.length,known,seen,solid,starred,review,left:list.length-seen};
  };
  // Match frequency by written form only. A high frequency label must
  // never be presented as proof of a particular sense's exam frequency.
  function priority(r){
    const rec=rank.get(spelling(r[2]))||(r[3]&&rank.get(spelling(r[3])));
    return rec?(rec[4]==='A'?0:rec[4]==='B'?30000:60000)+(rec[0]||29999):0;
  }
  function identify(w){
    const k=spelling(w.ko);
    if(!bySpell.has(k))bySpell.set(k,[]);
    bySpell.get(k).push(w);
    byId.set(w.id,w);
    // Idioms and proverbs in the Korean Basic Dictionary can be nested
    // under a headword with its same external ID. Keep local lookup distinct.
    if(w.entry?.[6]){
      const variant={i:1000000,s:2000000}[w.group];
      const key=variant?variant+Number(w.entry[0].slice(1)):w.entry[6];
      if(!byDict.has(key))byDict.set(key,w);
    }
    if(w.entry){
      byCourse.set(w.entry[0],w);
      decks.get(w.group).push(w);
      decks.get(w.grade?'n'+w.grade:'extra').push(w);
    }
    if(w.legacy)decks.get('legacy').push(w);
    if(w.stage)stageMap.get(w.stage).push(w);
  }
  // Sort high-frequency spellings first. Spread long stretches of the
  // Korean alphabet across the course instead of drilling only one initial.
  function mixedRows(arr,seed){
    return arr.map((w,i)=>[w,(Math.imul(i+1+seed,2654435761)>>>0)])
      .sort((a,b)=>compare(a[0],b[0])||a[1]-b[1]).map(t=>t[0]);
  }
  function zip(a,b,n=2){
    const merged=[];
    for(let i=0;i<Math.max(a.length,b.length);i+=n){
      merged.push(...a.slice(i,i+n),...b.slice(i,i+n));
    }
    return merged;
  }
  function addWords(vocab){
    const legacy=new Map(vocab.map(w=>[w.id,w]));
    for(const w of vocab)w.legacy=true;
    const rows=Array.from({length:7},()=>[]);
    for(const r of NIKL_ROWS.concat(window.BOOK_WORDS||[])){
      const [key,grade,ko,,part,,,,pron,root]=r;
      const prev=legacy.get(r[21]);
      const origin=/^[\u3400-\u9fff]+$/.test(root)?'hanja':/[a-zA-Z]/.test(root)?'loan':root?'mixed':r[6]&&['n','a'].includes(key[0])?'native':'other';
      const w=prev||{
        id:'nikl_'+key, ko, pos:posId(part), pron:pron?'['+pron+']':'',
        origin,hanja:origin==='hanja'?root:'',stage:0,rule:'verified',trapRegular:false,
        zh:r[7],ja:r[11],en:r[12],bridge:'',exKo:r[13],exZh:r[24]||'',exJa:'',exHighlight:ko,collocations:r[16]||[]
      };
      Object.assign(w,{entry:r,grade,group:key[0],priority:priority(r)});
      if(!prev)rows[grade].push(w);
    }
    for(const w of vocab)identify(w);
    for(const key of gradePriority){
      const grade=+key[1],span=stages[grade];
      // Original vocabulary stays with its textbook, including any
      // overlaps whose source grade differs from its original stage.
      const list=mixedRows(rows[grade],grade);
      for(const [i,w] of list.entries()){
        w.stage=span[Math.floor(i*span.length/list.length)];
        vocab.push(w);identify(w);
      }
    }
    for(const w of mixedRows(rows[0],17)){vocab.push(w);identify(w)}
    for(const [n,arr] of stageMap){
      stageMap.set(n,zip(arr.filter(w=>w.legacy),arr.filter(w=>!w.legacy)));
    }
    for(const key of gradePriority){
      const list=decks.get(key);
      byGrade.set(+key[1],list);
      list.sort(compare);
    }
    for(const key of ['a','r','extra','n'])decks.get(key).sort((a,b)=>a.grade-b.grade||compare(a,b));
    for(const list of bySpell.values()){
      if(list.length<2)continue;
      for(const w of list)w.homonym=true;
    }
  }
  function strip(s){
    return s.replace(/[0-9]+(?:\([0-9]\))?/g,'').replace(/-$/,'').trim();
  }
  function addGrammar(bank,questions){
    const sizes=Array(7).fill(0);
    for(const [grade] of NIKL_GRAMMAR)sizes[grade]++;
    for(const [i,row] of NIKL_GRAMMAR.entries()){
      const [grade,type,raw,alt,role,zh,attach,...examples]=row;
      const id='ng'+String(i+1).padStart(3,'0');
      const span=stages[grade],within=gradeGrammar[grade].length;
      const stage=span[Math.floor(within*span.length/sizes[grade])];
      let pattern=strip(raw)+(role?' · '+role:'');
      if(i===179)pattern='-으려야 / -려야';
      if(i===312)pattern='-는구먼 / -구먼 · 写法辨析';
      const variants=strip(alt).replace(/, +/g,' · ');
      const unit={id,pattern,cat:'nikl'+grade,level:grade+' 级 · '+posZH(type),grade,stage,
        no:i+1,zh,ja:'',en:'',attach,source:row,compare:variants?'相关形式　'+variants:'',examples:[]};
      for(const [text,trans,...distractors] of examples){
        const [,answer]=text.match(/\[(.+?)\]/);
        const sentence=text.replace('['+answer+']','___'),ko=sentence.replace('___',answer);
        const start=sentence.indexOf('___');
        const left=ko.slice(0,start).split(/\s/).pop(),right=ko.slice(start+answer.length).split(/[\s,.?!]/)[0];
        const form=left+answer+right;
        unit.examples.push({ko,hi:form,zh:trans,ja:''});
        questions.push({gid:id,sentence,answer,distractors,zh:trans,ja:'',cueMeaning:trans,cueVerb:'按中文语境填空',
          why:form+'　'+attach});
      }
      bank.push(unit);gradeGrammar[grade].push(unit);grammarById.set(id,unit);
    }
  }
  // Standalone contrast drills use their own history. The first two source
  // rows become a choice at the same level, then later meanings join in.
  const cases=Array.from({length:7},()=>[]),familyById=new Map();
  function addCases(){
    function register(items){
      for(const item of items){
        const grade=Math.max(item.word.grade,items[1].word.grade);
        const choices=items.filter(q=>q.word.grade<=grade);
        cases[grade].push({...item,grade,choices});
        applied.add(item.key);
      }
    }
    for(const group of window.COURSE_CONTRASTS||[]){
      const items=group.map(([id,answer,phrase,zh,spoken])=>{
        const word=byCourse.get('n'+id),start=phrase.indexOf('['),end=phrase.indexOf(']');
        const ko=phrase.replace('[','').replace(']','');
        return {key:'hx'+id,word,answer,ko,zh,spoken,start,end:end-1};
      });
      for(const item of items)familyById.set(item.word.id,items);
      register(items);
    }
    for(const w of decks.get('n')){
      const r=w.entry,second=r[25];
      if(!second?.[0])continue;
      const key='cx'+r[0].slice(1);
      register([{key:key+'a',word:w,answer:r[7],ko:r[13],zh:r[24]},
        {key:key+'b',word:w,answer:second[0],ko:second[1],zh:second[2]}]);
    }
  }
  function mount(vocab,bank,questions){addWords(vocab);addGrammar(bank,questions);addCases()}
  function belongs(w,key){
    if(key==='extra')return w.entry&&!w.grade&&!w.isCustom;
    if(key==='legacy')return w.legacy;
    if(key==='n')return !!w.grade;
    return w.group===key||keyOf(w)===key;
  }
  // The user's explicit daily word preference is independent of the
  // course stage for grammar and reading. Overdue reviews have no filter.
  function newWords(stage,limit,custom=[],priority=[]){
    const fresh=[],seen=new Set();
    function take(words){
      if(fresh.length>=limit)return;
      for(const w of words){
        if(!seen.has(w.id)&&isFresh(w)){
          seen.add(w.id);fresh.push(w);
          if(fresh.length>=limit)break;
        }
      }
    }
    take(priority);
    const focus=decks.get(state.settings.wordTrack);
    if(focus)take(focus);
    take(stageMap.get(stage)||[]);
    take(custom);
    for(const n of stages.flat())take(stageMap.get(n));
    take(decks.get('extra'));
    return fresh;
  }
  function cue(w){
    if(!w.entry)return '';
    if(w.pos==='affix'||audio(w)!==w.ko)return audio(w);
    if(!w.homonym&&(!w.entry[25]?.[0]||w.legacy))return '';
    const r=w.entry;
    return r[5]||r[16]?.[0]||r[9]||r[13];
  }
  function dictionary(w){
    const no=w.entry?.[6];
    return Number.isSafeInteger(no)&&no>0?'https://krdict.korean.go.kr/chn/dicSearch/SearchView?ParaWordNo='+no:KoreanAudio.dictionaryUrl(w.ko);
  }
  const applied=new Set([
    ...(window.COURSE_CULTURE||[]).map(r=>'ct'+r[0]),
    ...(window.COURSE_TOPICS||[]).map((_,i)=>'tp'+i)
  ]);
  function mergeChecks(...objects){
    const value={};
    for(const obj of objects)for(const [id,t] of Object.entries(obj||{})){
      if(!applied.has(id)&&!/^(?:[lsrw][1-6]_[0-4]|fn(?:[0-9]|[1-4][0-9]|5[01])|ph(?:[0-9]|[1-3][0-9]|40))$/.test(id))continue;
      if(Number.isSafeInteger(t)&&Math.abs(t)>Math.abs(value[id]||0))value[id]=t;
    }
    return value;
  }
  return {mount,cases,familyById,stages,gradeOf,posId,banks,labels,topics,posLabel,posZH,stageMap,decks,byGrade,bySpell,byId,byDict,byCourse,
    grammarById,gradeGrammar,rank,spelling,normalize,stats,isFresh,isSolid,newWords,belongs,keyOf,label,rowName,
    canInflect,audio,exAudio,cue,dictionary,mergeChecks};
})();
