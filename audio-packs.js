// Download explicit, bounded packs. App startup never prefetches MP3 media.
// The file names and byte counts are derived from the same generated index.
window.AudioPacks=(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const packs={today:'今天的学习内容',n1:'1 级词汇',n2:'2 级词汇',n3:'3 级词汇',n4:'4 级词汇',n5:'5 级词汇',n6:'6 级词汇',
    a:'常用补充',p:'固定词组',i:'惯用语',s:'谚语',r:'精读词句',u:'课文补充',x:'例句拓展',b:'跟书学词句',legacy:'原版四语卡',grammar:'语法与填空',patterns:'延世句型默写',situations:'跨书话题',reading:'阅读短文',
    contrast:'看语境辨词义',practice:'能力任务、交际与发音',topics:'主题与文化表达',speaking:'跟读场景',listening:'听力材料',all:'全部内置语音'};
  let lengths;
  const live=new WeakMap(),size=200;
  function index(){
    if(lengths)return lengths;
    lengths=new Map();
    let i=0;
    for(const [keys,dir] of [[HANTEUM_AUDIO_KEYS,''],[HANTEUM_MALE_KEYS,'m/']]){
      for(const key of keys)lengths.set('./audio/'+dir+key.slice(0,2)+'/'+key+'.mp3',HANTEUM_AUDIO_BYTES[i++]);
    }
    return lengths;
  }
  function files(pack='today',part='all'){
    if(pack==='all')return [...index().keys()];
    const urls=new Set();
    const add=(text,sex='f')=>{
      const url=text&&KoreanAudio.url(text,sex);
      if(url)urls.add(url);
    };
    function word(w){
      add(Curriculum.audio(w));add(Curriculum.exAudio(w.exKo));
      if(w.entry?.[25])add(Curriculum.exAudio(w.entry[25][1]));
      for(const t of Curriculum.familyById.get(w.id)||[])add(t.ko);
      if(w.entry) add(window.BOOK_EXAMPLES?.[w.entry[0]]?.[1]);
      if(w.legacy){
        add(w.ko);add(Curriculum.exAudio(w.entry?.[13]));
        if(Curriculum.canInflect(w)){
          const c=conjugate(w.ko,w.pos,w.rule);
          add(c?.present);add(c?.past);
        }
      }
    }
    function grammar(g){
      for(const x of g.examples)add(x.ko);
      for(const q of Daily.variants(g.id))add(q.sentence.replace('___',q.answer));
    }
    function reading(r){
      add(KoreanAudio.passage(r));add(KoreanAudio.passage(r,true));
      for(const v of r.vocab||[]){
        const card=Contexts.match(v);
        if(card)word(card);
      }
    }
    function lesson(u){
      if(!u?.task)return;
      for(const w of Books.deck(u))word(w);
      for(const id of Books.ids(u,'grammar'))grammar(Books.grammar.get(id));
      reading(Books.reading.get(u.id+'r'));
      add(BOOK_TOPICS[Books.topicByLesson.get(u.id)][3]);
      if(u.soundSample)add(u.soundSample[0]);
      if(u.models)add(u.models[2*u.models[4]]);
      if(u.response)add(u.response[0]);
      for(const [,q] of u.guides||[])add(q);
    }
    if(pack.startsWith('book:')){
      const id=pack.slice(5);
      const t=Books.tracks.get(id);
      if(t)t.units.forEach(lesson);
      else lesson(Books.units.get(id));
    }else if(Curriculum.decks.has(pack)){
      const list=Curriculum.decks.get(pack);
      for(const w of part==='all'?list:list.slice(+part,+part+size))word(w);
    }else if(pack==='today'){
      const plan=Daily.today(),limit=Daily.remainingWords().fresh;
      // Keep review downloads small even after a long absence.
      const due=allWords().filter(w=>isWordDue(getProg(w.id))).sort((a,b)=>getProg(a.id).nextReview-getProg(b.id).nextReview);
      const todo=Curriculum.newWords(Academy.stage(),limit,state.customWords,Books.wordPriority(plan,limit));
      lesson(Books.units.get(plan.book));
      for(const w of [...due.slice(0,100),...todo])word(w);
      for(const t of Daily.lessons(plan,'grammar'))grammar(Daily.grammar(t.id));
      for(const t of Daily.lessons(plan,'reading'))reading(Daily.reading(t.id));
    }else if(pack==='contrast'){
      for(const items of Curriculum.cases)for(const t of items)add(Curriculum.exAudio(t.ko));
    }else if(pack==='topics'){
      for(const t of COURSE_TOPICS)add(t[5]);
      for(const t of COURSE_CULTURE)add(t[5]);
    }else if(pack==='situations'){
      for(const row of BOOK_TOPICS)add(row[3]);
    }else if(pack==='patterns'){
      for(const items of Object.values(BOOK_PATTERNS))for(const row of items)add(row[3].replace(/[\[\]]/g,''));
    }else if(pack==='grammar')GRAMMAR_BANK.forEach(grammar);
    else if(pack==='reading')READING_LIBRARY.forEach(reading);
    else if(pack==='speaking')for(const group of speakingLessons)for(const item of group.items){add(item.ko);add(item.focus)}
    else if(pack==='listening')for(const g of listeningBank)for(const [voice,ko] of g.lines)add(ko,voice);
    else if(pack==='practice'){
      for(const t of NIKL_SKILLS)add(t[2]);
      for(const t of NIKL_FUNCTIONS)add(t[3]);
      for(const t of NIKL_SOUNDS)add(t[2]);
    }
    return [...urls];
  }
  function summary(){
    const pack=$('cr-pack').value, list=files(pack,$('cr-part').value);
    const sizes=index(), bytes=list.reduce((n,key)=>n+(sizes.get(key)||0),0);
    $('course-status').textContent=list.length+' 段 · '+(bytes/1e6).toFixed(1)+' MB'+(pack==='today'?' · 含前 100 个到期词':'');
  }
  function refresh(){
    if(live.has($('cache-course')))return;
    const part=$('cr-part'), pack=$('cr-pack').value, length=Curriculum.decks.get(pack)?.length||0;
    if(part.dataset.pack!==pack){
      part.dataset.pack=pack;
      part.replaceChildren();
      part.hidden=length<=size;
      if(length>size)for(let i=0;i<length;i+=size)part.add(new Option('第 '+(i+1)+'–'+Math.min(i+size,length)+' 项',String(i)));
      part.add(new Option('整包','all'));
    }
    summary();
  }
  async function download(button,status,urls){
    if(live.has(button)){live.get(button).stop=true;button.textContent='正在暂停…';return}
    if(!window.caches||location.protocol==='file:'){status.textContent='需要在 HTTPS 网站或主屏幕版使用。';return}
    const job={stop:false},label=button.textContent, settings=button.id==='cache-course';
    if(!urls.length){status.textContent='本组暂无内置音频';return}
    if(settings&&$('cr-pack').value==='all'&&!confirm('整套语音有 '+urls.length+' 段。请确认空间充足且已连接 Wi-Fi，或分级下载。要继续吗？'))return;
    live.set(button,job);button.textContent='暂停下载';
    if(settings)$('cr-pack').disabled=$('cr-part').disabled=true;
    let pos=0,saved=0,failed=0,quota=false;
    try{
      const cache=await caches.open('hanteum-audio-v1');
      const update=()=>status.textContent='已保存 '+saved+' / '+urls.length;
      update();
      async function worker(){
        while(!job.stop&&pos<urls.length){
          const url=urls[pos++];
          try{
            if(!await cache.match(url)){
              const response=await fetch(url);
              if(response.status!==200||!response.headers.get('content-type')?.startsWith('audio/'))throw new Error('Invalid audio');
              // When a service worker already cached the full response,
              // do not store the same media a second time.
              if(!await cache.match(url))await cache.put(url,response);
            }
            saved++;
            if(saved<15||saved%10===0)update();
          }catch(e){
            failed++;
            if(e.name==='QuotaExceededError'){job.stop=true;quota=true}
            if(!navigator.onLine||failed>=12)job.stop=true;
          }
        }
      }
      await Promise.all(Array.from({length:4},worker));
      update();
      status.textContent+=saved===urls.length?' · 可离线播放':quota?' · 存储空间不足':failed?' · 部分未下载，请联网重试':' · 已暂停，可继续下载';
    }catch{status.textContent='无法访问离线存储，请检查浏览器权限。'}
    finally{
      live.delete(button);button.textContent=label;
      if(settings)$('cr-pack').disabled=$('cr-part').disabled=false;
    }
  }
  function init(){
    const select=$('cr-pack'),part=$('cr-part');
    for(const [k,v] of Object.entries(packs))select.add(new Option(v,k));
    const group=document.createElement('optgroup');
    group.label='按教材分册 · 含配套练习';
    for(const t of Books.tracks.values())group.append(new Option(Books.series[t.s].short+' '+t.v,'book:'+t.id));
    select.append(group);
    select.onchange=refresh;part.onchange=summary;
    $('cache-course').onclick=e=>download(e.currentTarget,$('course-status'),live.has(e.currentTarget)?[]:files(select.value,part.value));
  }
  return {init,refresh,download,files};
})();
