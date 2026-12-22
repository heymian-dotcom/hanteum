// Grade map and dictionary. Backing lists stay immutable. Word and lesson
// progress uses the same IDs as study, daily work, export and cloud sync.
window.CourseUI=(()=>{
  'use strict';
  const C=Curriculum,$=id=>document.getElementById(id);
  const stages=['','日常生活','生活与社交','校园与职场','公共议题','专业沟通','学术论证'];
  const grades=[1,2,3,4,5,6], extra=['a','p','i','s','r','u','x','b'];
  const gradeKeys=grades.map(n=>'n'+n);
  const skills=['听力','口语','阅读','写作'],skillIds=['l','s','r','w'];
  const pages={grades:'分级',extra:'拓展',use:'表达',culture:'文化',sounds:'发音',dictionary:'词典'};
  const groupNames=['提供与获取信息','提议、请求与指示','表明立场与意图','表达情绪与态度','社交与礼仪'];
  const num=n=>n.toLocaleString('en-US');
  const percent=(n,total)=>total?100*n/total:0;
  const next=()=>Academy.icon('next');
  const link=(href,label)=>`<a class="ac-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
  const sourceLink=()=>`<button type="button" class="ac-link" data-cr-nav="sources">来源与范围 ${next()}</button>`;
  const audio=(ko,label='听示范')=>`<button class="ac-link cr-play" type="button" data-speak="${esc(ko)}"><span aria-hidden="true">▶</span> ${esc(label)}</button>`;
  const meter=(n,total)=>`<div class="ac-meter" aria-hidden="true"><div style="width:${percent(n,total)}%"></div></div>`;
  const tag=text=>`<span class="cr-tag">${esc(text)}</span>`;
  const checked=id=>state.courseChecks[id]>0;
  const countChecks=ids=>ids.filter(checked).length;
  const list = xs=>xs.map(esc).join(' · ');
  const summary=(k,v)=>v?`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`:'';
  let page='grades',level=0,skill=0,loadReference,query='',pos='all',band='all',shown=16,openRows=[];
  let userWords=new Map();
  const cache=new WeakMap();
  function shuffle(input){
    const a=[...input];
    for(let n=a.length-1;n>0;n--){
      const i=Math.floor(Math.random()*(n+1));
      [a[n],a[i]]=[a[i],a[n]];
    }
    return a;
  }

  // Only build the full-text index on the first search. Exact matches first,
  // then headword prefixes, headword substrings, then meaning and morphology.
  function searchWords(raw,words){
    const q=foldChinese(C.normalize(raw)),roots=Contexts.roots(q);
    const result=[[],[],[],[]];
    for(const w of words){
      const head=C.normalize(w.ko);
      if(head.includes(q)||roots.includes(w.ko)){result[head===q||roots.includes(w.ko)?0:head.startsWith(q)?1:2].push(w);continue}
      if(!cache.has(w)){
        const c=C.canInflect(w)?conjugate(w.ko,w.pos,w.rule):null;
        const r=w.entry||[];
        cache.set(w,foldChinese(C.normalize([w.hanja,w.zh,w.ja,w.en,w.pron,w.bridge,c?.present,c?.past,c?.modPresent,
          r[3],r[5],r[9],r[7],C.topics[r[10]],r[15],...(r[16]||[]),...(r[17]||[]),...(r[18]||[]),...(r[19]||[])].filter(Boolean).join('|'))));
      }
      if(cache.get(w).includes(q))result[3].push(w);
    }
    return result.flat();
  }
  function choices(w,words,meaning){
    const fmt=x=>x.zh;
    const meanings=x=>[x.zh,...(x.entry?.[19]||[])].flatMap(s=>String(s).split(/[，、；,;/]/)).filter(Boolean);
    const used=new Set(meanings(w)),others=[];
    if(meaning)for(const part of meanings({zh:meaning}))used.add(part);
    function offer(x,strict){
      if(!x||x.ko===w.ko||!x.zh||x.zh==='—'||(strict&&(x.pos!==w.pos||x.grade!==w.grade)))return;
      const parts=meanings(x);
      if(parts.some(s=>used.has(s))||others.some(y=>y.ko===x.ko))return;
      for(const s of parts)used.add(s);
      others.push(x);
    }
    for(const pool of [words,BUILTIN_VOCAB]){
      for(let i=0;others.length<3&&i<120;i++)offer(pool[Math.floor(Math.random()*pool.length)],i<96);
      if(others.length===3)break;
    }
    if(others.length<3)for(const x of BUILTIN_VOCAB){offer(x,false);if(others.length===3)break}
    return {fmt,others};
  }
  function dictionaryDetails(w,compact=false){
    const r=w.entry;
    if(!r)return '';
    // Empty columns are '' in a few rows and missing in most.
    const join=(xs,mark=' · ')=>xs?xs.join(mark):'';
    const details=[
      summary('本义',compact&&r[7]!==w.zh?r[7]:''),
      summary('释义',r[15]!==r[7]&&!/[가-힣]/.test(r[15])?r[15]:''),
      summary('原语',r[9]&&r[9]!==w.hanja?r[9]:''),
      summary('活用',C.inflection(w)?'':join(r[17])),summary('搭配',join(r[16])),
      summary('相关',join(r[18])),summary('其他义',join(r[19],' / ')),
      summary('词典标音',w.legacy&&r[8]&&'['+r[8]+']'!==w.pron?'['+r[8]+']':''),
      summary('示范读法',r[20]),summary('分级原表',r[3])
    ].join('');
    return `<div class="cr-evidence"><div class="ac-flex">${tag(C.label(w))}
      ${r[10]?tag(C.topics[r[10]]||r[10]):''}${r[22]?tag('2003 · '+r[22]):''}
      ${r[6]?link(C.dictionary(w),'国语院词典'):'<span class="ac-muted">课程释义</span>'}</div>
      ${details?`<dl>${details}</dl>`:''}
      ${compareWord(w)}
      ${compact&&w.exKo!==r[13]?`<details><summary>再看一个用例</summary>${usage(w)}</details>`:''}</div>`;
  }
  function inContext(q){
    return q.start===undefined?esc(q.ko):
      esc(q.ko.slice(0,q.start))+'<mark class="mark-ko">'+esc(q.ko.slice(q.start,q.end))+'</mark>'+esc(q.ko.slice(q.end));
  }
  function numericReading(q){
    return q?.spoken?`<p class="ac-muted">读作 <span lang="ko">${esc(q.spoken)}</span></p>`:'';
  }
  function contrastLine(q){
    return `<div class="cr-pair-row"><div class="ac-spread"><strong>${esc(q.answer)}</strong>${audio(C.exAudio(q.ko),'听例句')}</div>
      <p lang="ko">${inContext(q)}</p>${numericReading(q)}<p class="ac-muted">${esc(q.zh)}</p></div>`;
  }
  function compareWord(w){
    const group=C.familyById.get(w.id),r=w.entry,other=r[25],book=window.BOOK_EXAMPLES?.[r[0]];
    const examples=group?`<details class="cr-pairs"><summary>同形词辨析 · ${group.length} 种用法</summary>
      ${group.map(contrastLine).join('')}</details>`:'';
    const another=other?`<details class="cr-pairs"><summary>${other[0]?'对比另一种意思':'再读一句'}</summary>
      ${contrastLine({answer:other[0]||r[7],ko:other[1],zh:other[2]})}</details>`:'';
    const paired=book?`<details class="cr-pairs"><summary>跟书学 · ${esc(book[0])}</summary>
      ${contrastLine({answer:book[0],ko:book[1],zh:book[2]})}</details>`:'';
    return examples+another+paired;
  }
  function usage(w){
    const r=w.entry, ko=r?.[13];
    if(!ko)return '';
    const text=C.exAudio(ko),whole=r[24]||C.translation(ko);
    const turns=ko.split(' / '),lines=whole.split(' / '),paired=lines.length===turns.length;
    const hits=C.findForms(turns,w);
    let form='';
    const sentences=turns.map((k,i)=>{
      const hit=hits[i];
      if(hit&&!form)form=k.slice(...hit);
      const shown=hit?esc(k.slice(0,hit[0]))+`<mark class="mark-ko">${esc(k.slice(...hit))}</mark>`+esc(k.slice(hit[1])):esc(k);
      return `<p lang="ko">${shown}</p>${paired&&whole?`<p class="cr-zh">${esc(lines[i])}</p>`:''}`;
    }).join('');
    const f=C.inflection(w);
    return `<div class="cr-example">
      <div class="ac-spread"><b>${r[14]===1?'配套例句':ko.includes(' / ')?'对话':'用例'}</b>
      <div class="ac-flex">${audio(text,'朗读')}${Speaking.link(text,whole)}</div></div>
      ${sentences}${whole&&!paired?`<p class="cr-zh">${esc(whole)}</p>`:''}
      ${f&&!f.noun&&form&&!form.endsWith(f.ko)?`<p class="ac-muted cr-form">句中变形　<b lang="ko">${esc(form)}</b> ← <span lang="ko">${esc(f.phrase||f.ko)}</span></p>`:''}
      ${whole?'':'<small class="ac-muted">词典原例句，暂无中文译文。</small>'}</div>`;
  }
  function home(plan){
    const track=state.settings.wordTrack;
    const title=StudyPlan.strict(plan)?'自由练习':C.labels[track]||('备考 · '+C.gradeOf(plan.stage)+' 级');
    return `<button type="button" class="ac-sheet ac-task cr-home" data-cr-nav="grades">
      <span class="ac-tile book">${Academy.icon('book')}</span><span><b>分级课程与拓展</b>
      <small>1–6 级 · 10,635 词项 · 336 语法</small></span>
      <span class="ac-meta">${esc(title)}</span>${next()}</button>`;
  }
  function wordActions(key){
    const selected=state.settings.wordTrack===key;
    return `<div class="ac-flex cr-actions">
      <button class="ac-btn solid" type="button" data-cr-study="${key}">背单词 ${Academy.icon('arrow')}</button>
      <button class="ac-btn" type="button" data-cr-browse="${key}">看词表</button>
      <button class="ac-btn" type="button" data-cr-drill="meaning" data-key="${key}">测词义</button>
    </div>
    <button class="ac-link cr-pin" type="button" aria-pressed="${selected}" data-cr-track="${key}">${selected?Academy.icon('check')+' 已设为备考新词 · 取消':'设为备考新词优先范围'}</button>`;
  }
  function numbers(stat){
    return `<div class="cr-numbers">
      <div>${num(stat.seen)}<small>学过</small></div><div>${num(stat.known)}<small>记得</small></div>
      <div>${num(stat.solid)}<small>记得 · 重复 ≥ 3</small></div><div>${num(stat.review)}<small>到期</small></div>
    </div>`;
  }
  function tabGrades(){
    const key='n'+level,list=C.byGrade.get(level),stat=C.stats(list),units=C.gradeGrammar[level];
    const mastery=units.filter(g=>state.grammarDone[g.id]).length;
    const spread=C.stages[level].map(n=>STAGE_ORDER.indexOf(n)+1).join('、');
    const day=Daily.today(),focus=C.labels[state.settings.wordTrack]||'跟随备考阶段';
    const today=day.book?StudyPlan.dayLabel(day)+' · '+Books.roles[day.bookRole]:focus;
    const description=day.book?(StudyPlan.strict(day)?'新词、语法和阅读跟着本课，分级词包可自由练习。':
      '本课优先，新词不足时补充备考词汇（'+focus+'）。'):'语法和阅读跟随首页的备考阶段。';
    const total=C.stats(C.decks.get('n')),quota=state.settings.dailyNew||10;
    const days=x=>num(Math.ceil(x/quota));
    return `<div class="cr-grades" role="group" aria-label="选择分级课程">
      ${grades.map(n=>`<button type="button" data-cr-grade="${n}" aria-pressed="${n===level}">
        <strong>${n} 级</strong><small>${num(C.byGrade.get(n).length)}</small></button>`).join('')}
    </div>
    <div class="cr-cols">
    <section class="ac-sheet cr-section cr-words">
      <div class="ac-spread"><h2>${level} 级 · ${stages[level]}</h2><button type="button" class="ac-link" data-cr-quiz="${key}">抽测 12 题 ${next()}</button></div>
      <p class="ac-muted">分级词汇 · ${num(stat.total)} 项</p>${meter(stat.seen,stat.total)}${numbers(stat)}
      ${wordActions(key)}
    </section>
    <section class="ac-sheet cr-section">
      <div class="ac-spread"><h2>本级语法</h2>${tag(mastery+' / '+units.length+' 已掌握')}</div>
      ${meter(mastery,units.length)}
      ${units.filter(g=>!state.grammarDone[g.id]).concat(units.filter(g=>state.grammarDone[g.id])).slice(0,3)
        .map(g=>`<button class="cr-line" type="button" data-cr-unit="${g.id}"><strong lang="ko">${esc(g.pattern)}</strong><span>${esc(g.zh)}</span>${next()}</button>`).join('')}
      <div class="ac-flex cr-actions"><button type="button" class="ac-btn" data-cr-grammar="${level}">全部 ${units.length} 项</button>
        <button type="button" class="ac-btn" data-cr-drill="cloze" data-key="${key}">填空练习</button></div>
    </section>
    </div>
    <div class="cr-note" id="cr-plan"><b>${day.book?'每日教材':'备考新词'} · ${esc(today)}</b><p>${esc(description)}到期复习不限级别，重复的词共用进度。本级大致对应备考阶段 ${spread}。</p>
      <div class="ac-flex">${PlanUI.change(day.book?'换教材':'选教材')}
        <button type="button" class="ac-link" data-cr-route="${level}">选备考阶段 ${next()}</button>
        <button type="button" class="ac-link" data-cr-study="daily_srs">回到每日背词 ${next()}</button></div></div>
    <details class="ac-sheet cr-estimate"><summary>按每天 ${quota} 个新词估算　·　本级还需 ${days(stat.left)} 天</summary>
      <p>本级剩 ${num(stat.left)} 项，1–6 级合计剩 ${num(total.left)} 项。若每天把新词额度用在分级词上，初次过完所有未学词约需 ${days(total.left)} 天。</p>
      <p>已学过的词不重复计天。实际时间还要考虑到期复习、固定搭配和写作运用。可先抽测再决定优先级。</p>
      <button type="button" class="ac-link" data-cr-settings>调整每日份量 ${next()}</button></details>
    ${casePanel()}
    ${Contexts.panel(level)}
    ${topicPanel()}
    ${standards()}`;
  }


  function check(id,label,ko){
    return `<label class="cr-check"><input type="checkbox" data-cr-check="${id}" ${checked(id)?'checked':''}>
       <span>${esc(label)}${ko?`<small lang="ko">${esc(ko)}</small>`:''}</span></label>`;
  }
  const idsAt=(n,s)=>[0,1,2,3,4].map(i=>skillIds[s]+n+'_'+i);
  function standards(){
    const n=level, ids=idsAt(n,skill);
    const [items,prompt,ko,hint]=NIKL_SKILLS[skill*6+n-1];
    return `<section class="ac-sheet cr-section cr-standards" id="cr-standards">
      <div class="ac-spread"><h2>${n} 级能力清单</h2>${tag('自评 · '+countChecks(skillIds.flatMap((_,i)=>idsAt(n,i)))+' / 20')}</div>
      <p class="ac-muted">对照韩国《韩国语标准教育课程》原文，独立做到再勾选。听力按需练习。</p>
      <div class="cr-switch" role="group" aria-label="技能">
        ${skills.map((k,i)=>`<button type="button" data-cr-skill="${i}" aria-pressed="${skill===i}">${k} <small>${countChecks(idsAt(n,i))}/5</small></button>`).join('')}
      </div>
      <div class="cr-sides">
        <div>${items.map(([ko,zh],i)=>check(ids[i],zh,ko)).join('')}</div>
        <div class="cr-model">
          <h3>${Academy.icon(['ear','mic','book','pen'][skill])} ${skills[skill]}任务</h3>
          <p>${esc(prompt)}</p>
          ${skill===0?audio(ko,'听材料'):skill===2?`<p lang="ko">${esc(ko)}</p>`:''}
          <details><summary>${['听后看原文和答案','参考表达','核对答案','参考段落'][skill]}</summary>
            ${skill!==2?`<p lang="ko">${esc(ko)}</p>`:''}
            <div class="ac-flex">${audio(ko)}${Speaking.link(ko)}</div>
            <p>${esc(hint)}</p></details>
        </div>
      </div>
    </section>`;
  }
  function extensions(){
    const help=['补充 2003 年学习用词表中尚未覆盖的词项。','把词放进惯常组合里，记搭配和语境。','先从对话推断含义，再检查实际用法。','在阅读中辨认寓意，留意使用场合。','补充阅读里遇到的词组、专业用语和特殊词义。每张都有双语例句。','从阅读题、听力稿、语法和主题练习选出的补充用词。','从例句中重复出现的词语继续拓展。含口语、书面语及文化用词。','世宗、延世等教材课文用到的词和表达，每张都有双语例句。'];
    const st=C.stats(C.decks.get('extra'));
    return `<div class="cr-intro"><div class="ac-spread"><h2>拓展词库 · ${num(st.total)} 项</h2>
      <button type="button" class="ac-link" data-cr-browse="extra">浏览全部 ${next()}</button></div>
      <p>先学分级词，按需要补充惯用语和谚语。拓展词不单独对应 TOPIK 等级。</p></div>
      <div class="cr-cols">${extra.map((key,i)=>{
        const stat=C.stats(C.decks.get(key));
        return `<section class="ac-sheet cr-section"><div class="ac-spread"><h3>${C.labels[key]}</h3>${tag(num(stat.seen)+' / '+num(stat.total)+' 已学')}</div>
          ${meter(stat.seen,stat.total)}<p class="ac-muted">${help[i]}</p>${wordActions(key)}</section>`;
      }).join('')}</div>
      <div class="cr-note"><b>原版教材 · 1,000 张四语卡</b>
      <p>883 张已和分级词或拓展词共用，另有 117 张教材补充。原来的例句和进度保留。</p>
      <div class="ac-flex"><button class="ac-link" data-cr-study="legacy">背原版卡 ${next()}</button>
      <button class="ac-link" data-cr-browse="legacy">原版词表 ${next()}</button></div></div>`;
  }
  function topicPanel(){
    const rows=COURSE_TOPICS.map((r,i)=>[r,'tp'+i]).filter(([r])=>r[0]===level);
    const n=rows.length,done=countChecks(rows.map(x=>x[1]));
    return `<section class="ac-sheet cr-section cr-topics">
      <div class="ac-spread"><h2>${level} 级主题表达</h2>${tag('自评 · '+done+' / '+n)}</div>
      <p class="ac-muted">每次选一个主题，先试着说或写，再看示范。点击素材词查看释义和用例。</p>
      <details><summary>展开 ${n} 个主题</summary>
        ${rows.map(([[,name,ko,scope,task,model,zh,ids],id])=>`<details class="cr-topic">
          <summary>${esc(name)}　<span lang="ko">${esc(ko)}</span></summary>
          <p class="ac-muted">${esc(scope)}</p><p>${esc(task)}</p>
          <div class="ac-flex">${ids.map(word=>C.byId.get(word)).map(w=>`<button type="button" data-cr-detail="${esc(w.id)}" class="ctx-chip" lang="ko">${esc(w.ko)}</button>`).join('')}</div>
          ${response(model,zh,id)}
        </details>`).join('')}
      </details>
      <div class="ac-flex"><button type="button" class="ac-link" data-cr-nav="use">交际练习 ${next()}</button>
        <button type="button" class="ac-link" data-cr-nav="culture">文化任务 ${next()}</button></div>
    </section>`;
  }
  function response(model,zh,id){
    return `<details class="cr-model cr-response"><summary>参考表达</summary>
      <p lang="ko">${esc(model)}</p><p class="ac-muted">${esc(zh)}</p>
      <div class="ac-flex">${audio(model)}${Speaking.link(model,zh)}</div></details>${check(id,'能独立表达')}`;
  }
  function culture(){
    const key=r=>'ct'+r[0],bank=COURSE_CULTURE;
    const titles=['','初级起','中级起','高级起'];
    const groups=[
      ['生活体验',103,121],['产业与文化体验',122,137],['衣食住行与休闲',138,152],
      ['称呼、交往与家庭',153,165],['观念、历史与节庆',166,181],['制度与公共议题',182,198],
      ['城市、艺术与媒体',199,215]];
    return `<div class="cr-intro">
      <div class="ac-spread"><h2>文化与比较</h2>${tag('自评 · '+countChecks(bank.map(key))+' / '+bank.length)}</div>
      <p>34 项体验、77 项比较。可以用照片、地图或相关短文模拟场景，先用自己的话表达。比较时交代具体情况，避免把个别习惯说成普遍规律。</p></div>
      <div class="cr-groups">${groups.map(([name,lo,hi])=>{
        const rows=bank.filter(r=>r[0]>=lo&&r[0]<=hi);
        return `<details class="ac-sheet" data-cr-group="${lo}">
          <summary>${name}<small>${countChecks(rows.map(key))} / ${rows.length}</small></summary>
          <div class="cr-grid">${rows.map(row=>{
            const [id,ref,b,ko,task,model,zh]=row;
            return `<article class="cr-example">
              <div class="ac-spread">${tag(titles[b])}
              <button type="button" class="ac-link" data-ctx-open="${ref}">相关短文 ${next()}</button></div>
              <b>${esc(task)}</b><p class="ac-muted" lang="ko">${esc(ko)}</p>
              ${response(model,zh,key(row))}
            </article>`;
          }).join('')}</div>
        </details>`;
      }).join('')}</div>`;
  }

  function practiceLists(sound){
    const bank=sound?NIKL_SOUNDS:NIKL_FUNCTIONS;
    const id=i=>(sound?'ph':'fn')+i;
    const buckets=new Map();
    bank.forEach((r,i)=>{
      const name=sound?r[0]:groupNames[[11,22,34,45,52].findIndex(n=>i<n)];
      if(!buckets.has(name))buckets.set(name,[]);
      buckets.get(name).push(i);
    });
    return `<div class="cr-intro">
      <div class="ac-spread"><h2>${sound?'语音与听辨':'交际功能'}</h2>
      ${tag('自评 · '+countChecks(bank.map((_,i)=>id(i)))+' / '+bank.length)}</div>
      <p>${sound?'按语音现象练习，先听示范，再录音对照。口语变体用于听辨，跟读以规范读音为准。':'按交际目的学表达。先试着完成新任务，能独立表达再勾选。标注的级别为该功能首次出现的级别。'}</p></div>
      <div class="cr-groups">${[...buckets].map(([name,arr],idx)=>`<details class="ac-sheet" data-cr-group="${idx}" ${idx===0?'open':''}>
        <summary>${esc(name)}<small>${countChecks(arr.map(id))} / ${arr.length}</small></summary>
        <div class="cr-grid">${arr.map(i=>{
          const r=bank[i],ko=r[sound?2:3];
          return `<article class="cr-example">
            <div class="ac-spread"><b>${esc(r[1])}</b>${sound?'':tag(r[0]+' 级起 · '+r[2])}</div>
            ${sound?'':`<p class="cr-trans">${esc(r[5])}</p>`}
            <p lang="ko">${esc(ko)}</p>
            <p class="cr-trans" ${sound?'lang="ko"':''}>${esc(r[sound?3:4])}</p>
            ${sound?`<p class="cr-tip">${esc(r[4])}</p>`:''}
            <div class="ac-spread"><div class="ac-flex">${audio(ko)}${Speaking.link(ko,sound?'':r[4])}</div>
              ${check(id(i),sound?'能辨认':'能运用')}</div></article>`;
        }).join('')}</div>
      </details>`).join('')}</div>
      ${sound?'<p class="cr-note">示范使用韩语合成音。纠音提供录音对照和机器提示，不能代替教师的音素判断。</p>':''}`;
  }
  function syllabus(){
    let sumWords=0,sumGrammar=0;
    const rows=grades.map(n=>{
      const words=C.stats(C.byGrade.get(n)),units=C.gradeGrammar[n];
      const mastered=units.filter(g=>state.grammarDone[g.id]).length;
      sumWords+=words.total;sumGrammar+=units.length;
      return `<tr><th scope="row"><button type="button" class="ac-link" data-cr-grade="${n}" aria-label="打开 ${n} 级课程">${n} 级</button></th>
        <td>${num(words.seen)} / ${num(words.total)}</td><td>${mastered} / ${units.length}</td>
        <td>${num(sumWords)}</td><td>${sumGrammar}</td></tr>`;
    }).join('');
    return `<table class="cr-syllabus">
        <caption>分级进度和累计范围</caption>
        <thead><tr><th scope="col" rowspan="2">级别</th><th colspan="2" scope="colgroup">本级进度</th><th colspan="2" scope="colgroup">累计范围</th></tr>
        <tr><th scope="col">词项</th><th scope="col">语法</th><th scope="col">词项</th><th scope="col">语法</th></tr></thead>
        <tbody>${rows}</tbody></table>
      <p class="cr-legend">本级进度显示已学词项和已标记掌握的语法。点击级别可进入课程。</p>
      <a class="ac-btn cr-xlsx" href="./hanteum-syllabus.xlsx" download="hanteum-syllabus.xlsx">下载分级与拓展清单 · Excel ↓</a>
      <p class="cr-legend">下载需要联网。清单可筛选和填写自评，不会读取或更改应用进度。</p>`;
  }
  function sources(){
    const official='https://www.korean.go.kr/front/';
    const words=C.decks.get('n'),known=C.stats(words);
    return `<section class="ac-sheet cr-section cr-sources">
      <h2>学到哪里才够六级？</h2>
      <p>TOPIK II 按听力、写作、阅读总分定级。六级的纸笔试为 230–300 分，网考为 431–600 分。口语另考。请用限时整卷和批改后的写作判断差距。本站模考按纸笔试编排。</p>
      ${link('https://www.niied.go.kr/web/niied/contents/niied_topik','韩国国立国际教育院 · 考试与分级')}
      <h3>1–6 级课程</h3>
      <p>已学 ${num(known.seen)} / 10,635 个分级词项。原表同形异义、不同词性及词缀分别计项，整理后有 10,074 种不同写法。语法原表共 336 项，每项配两道练习。另有 98 个教材讲解单元，部分用法重叠。</p>
      ${syllabus()}
      <p>语境辨义覆盖 441 组相同写法的词目，共 1,002 个词项，另有 84 组用法对比，共 1,170 题。听例句时留意搭配和语法。题目沿用已有词卡，不额外计入词汇量。</p>
      <p>分级依据为国立国语院 2017 年《国际通用韩国语标准教育课程应用研究》第 4 阶段的修订附表。原报告第 80–81 页说明词汇目录可按学习需要调整。考试机构没有在等级标准中规定背完多少词就能获六级。</p>
      ${link(official+'reportData/reportDataView.do?mn_id=207&report_seq=932','国立国语院 · 研究报告与分级附表')}
      <p>听说读写 120 项自评依据文化体育观光部 2020-54 号《韩国语标准教育课程》表 3–6。韩文列出原文，中文为学习提示。语境练习按 2017 年研究表 81 的 144 项体裁与情境和表 89 的 100 项文化知识选题。主题练习参考表 13，文化体验与比较参考表 90、91。配套任务、解说、练习和抽测由本站编写，并非历届真题。</p>
      ${link(official+'etcData/etcDataView.do?mn_id=208&etc_seq=657','文化体育观光部 · 韩国语标准教育课程')}
      <h3>补充学习与查阅</h3>
      <p>2003 年《韩国语学习用词汇目录》用于安排同级常用写法的先后，另补 855 词。频度按写法参考，不代表义项或真题出现次数。再加词组、惯用语、谚语、266 项精读词句、1,728 项从教材和例句选出的补充词、584 项跟书学词句及原版卡，合计 18,189 张卡，共 17,603 种写法。</p>
      ${link(official+'etcData/etcDataView.do?mn_id=208&etc_seq=71','国立国语院 · 学习用词表')}
      <p>词典索引摘编自韩国国立国语院《韩国语基础词典》，含转引条和语法表达，和词卡有重叠。词目、释义、例句与活用等按学习需要整理和节选。长音符号 ː 和斜线分隔的不同读法据词典标示。发音为韩语合成示范，不一定体现长短音及每个读法。查辞典可核对原文和可用原音。</p>
      <div class="ac-flex">${link('https://krdict.korean.go.kr/kor/kboardPolicy/copyRightTermsInfo','词典使用条款')}
      ${link('https://creativecommons.org/licenses/by-sa/2.0/kr/','词典文本 · CC BY-SA 2.0 KR')}
      ${link('https://www.kogl.or.kr/info/licenseType1.do','课程原表 · 公共开放许可第 1 类')}
      ${link('https://github.com/heymian-dotcom/hanteum/blob/main/SOURCES.md','资料、修订与许可')}</div>
    </section>`;
  }


  // The large index is on demand. A saved entry contains only the learner's
  // selection, so it remains available without fetching the index again.
  const refLevels=['未标等级','初级','中级','高级'];
  const refId=r=>r[10]||r[0];
  const lexKey=(id,sense)=>String(id)+(sense?'_'+sense:'');
  const senses=id=>window.KR_SENSES?.['r'+id]||[];
  // Dictionary data stays compressed in the offline cache. Inflate small batches
  // on demand, yielding between them and exposing only a completed index.
  async function unpack(key,expected){
    if(window[key])return;
    const chunks=window[key+'_GZ'],list=key==='NIKL_REF';
    if(!Array.isArray(chunks))throw Error('missing '+key);
    const decoder=new TextDecoder('utf-8',{fatal:true});
    const out=list?[]:{};
    let count=0,last=performance.now();
    for(const packed of chunks){
      const s=atob(packed),b=new Uint8Array(s.length);
      for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);
      const rows=JSON.parse(decoder.decode(HanteumGunzip(b)));
      if(list)out.push(...rows);
      else for(const [id,values] of rows)out[id]=values;
      count+=rows.length;
      if(performance.now()-last>20){
        await new Promise(done=>setTimeout(done,0));
        last=performance.now();
      }
    }
    if(count!==expected)throw Error('incomplete '+key);
    delete window[key+'_GZ'];
    window[key]=out;
  }
  let supplement;
  function loadSenses(){
    if(window.KR_SENSES)return Promise.resolve();
    if(supplement)return supplement;
    supplement=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='./course-senses.js';
      script.onload=()=>unpack('KR_SENSES',12325).then(resolve,reject);
      script.onerror=reject;
      document.head.append(script);
    }).catch(()=>{
      supplement=null;
      if($('cr-hint'))$('cr-hint').textContent='暂时无法打开分义例句，可使用基本索引，联网后重新打开词典。';
    });
    return supplement;
  }
  function loadDict(){
    if(window.NIKL_REF)return Promise.resolve();
    if(loadReference)return loadReference;
    loadReference=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='./course-reference.js';
      script.onload=()=>unpack('NIKL_REF',56555).then(resolve,reject);
      script.onerror=reject;
      document.head.append(script);
    }).catch(()=>{
      loadReference=null;
      if($('cr-results'))$('cr-results').innerHTML='<p>本机还未下载词典索引。联网后重试，分级词表可以照常使用。</p><button type="button" class="ac-btn" data-cr-nav="dictionary">重新下载</button>';
    });
    return loadReference;
  }
  function dictionary(){
    return `<div class="cr-intro"><div class="ac-spread"><h2>韩中词典</h2>
      <button class="ac-link" data-cr-browse="custom" type="button">我的生词 ${next()}</button></div>
      <p>国立国语院《韩国语基础词典》索引 · 56,555 项。含转引、语法及短语，部分条目只有韩文。多义词可按义项记入生词。词典分级和课程六级是两套标准。</p></div>
      <div class="cr-find"><input id="cr-search" type="search" autocapitalize="off" autocorrect="off" spellcheck="false"
        aria-label="查词典" placeholder="韩语、常见变形或繁简中文" value="${esc(query)}">
        <select id="cr-pos" aria-label="词类"><option value="all">全部词类</option></select>
        <select id="cr-band" aria-label="词典等级"><option value="all">词典等级</option>
          ${[1,2,3,0].map(i=>`<option value="${i}" ${+band===i?'selected':''}>${refLevels[i]}</option>`).join('')}</select>
      </div><p class="ac-muted" id="cr-hint" role="status"></p>
      <div class="ac-spread"><p id="cr-found" class="ac-muted" role="status"></p>
        <button class="ac-link" data-cr-study="custom">背自建词 ${next()}</button></div>
      <div id="cr-results">正在打开本地索引…</div>`;
  }
  function findRefs(){
    if(!$('cr-results')||!window.NIKL_REF)return;
    userWords=new Map(state.customWords.filter(w=>w.ref).map(w=>[lexKey(w.ref,w.sense),w]));
    const q=C.normalize(query),zh=foldChinese(q),roots=Contexts.roots(q),results=[[],[],[],[]];
    for(const r of NIKL_REF){
      if((pos!=='all'&&pos!==r[2])||(band!=='all'&&+band!==r[9]))continue;
      if(!q){results[0].push(r);continue}
      const word=C.normalize(r[1]);
      if(word.includes(q)||roots.includes(r[1]))results[word===q||roots.includes(r[1])?0:word.startsWith(q)?1:2].push(r);
      else if((r[4]&&(C.normalize(r[4]).includes(q)||foldChinese(r[4]).includes(zh)))||r[6].some(s=>s.includes(zh)||s.includes(q)))
        results[r[6].some(s=>s.split(/[，、；,;]/).some(x=>foldChinese(x.trim())===zh))?0:3].push(r);
    }
    openRows=results.flat();
    renderRefs();
  }
  function refAction(id,i){
    const card=C.byDict.get(id), sense=senses(id)[i];
    // The card keeps the dictionary's Korean definition, while its Chinese is often corrected.
    const taught=card?senses(id).findIndex(s=>s[1]===card.koDef):-1;
    const matches=card&&(!sense||(taught>=0?taught===i:card.zh===sense[0]||card.entry?.[7]===sense[0]||(!i&&card.exKo===sense[2])));
    const w=matches?card:userWords.get(lexKey(id,i));
    if(w)return `<button type="button" class="ac-btn" data-cr-detail="${esc(w.id)}">${w.isCustom?'已收入':C.label(w)} · 看卡片</button>`;
    return `<button type="button" class="ac-btn" data-cr-save="${id}" data-cr-sense="${i}">＋ 加入生词</button>`;
  }
  function renderSenses(id){
    const rows=senses(id);
    if(!rows.length)return '';
    return `<details class="cr-senses" data-ref="${id}"><summary>分义学习 · ${rows.length} 个意思</summary>
      ${rows.map(([meaning,description,sample],i)=>`<div class="cr-sense">
        <p><b>${i+1}. ${esc(meaning)}</b></p>
        ${description!==meaning?`<p lang="ko">${esc(description)}</p>`:''}
        ${sample?`<p lang="ko">${esc(sample)}</p>`:''}
        <div class="ac-spread">${sample?audio(sample,'读用例'):''}${refAction(id,i)}</div>
      </div>`).join('')}</details>`;
  }
  function renderRefs(){
    if(!$('cr-results')||!window.NIKL_REF)return;
    const expanded=new Set(Array.from($('cr-results').querySelectorAll('[data-ref][open]'),el=>el.dataset.ref));
    const found=Contexts.roots(C.normalize(query));
    $('cr-found').textContent='找到 '+num(openRows.length)+' 项'+(found.length?' · 原形候选 '+found.join(' / '):'');
    if(!openRows.length){
      $('cr-results').innerHTML='<p class="cr-note">未找到词条。试用韩语原形、简体中文或缩短关键词。</p>';return;
    }
    $('cr-results').innerHTML=`<div class="cr-grid">${openRows.slice(0,shown).map(r=>{
      const [source,word,part,pron,etym,topic,meanings,definition,example]=r,id=refId(r);
      const w=C.byDict.get(id)||userWords.get(String(id));
      return `<article class="ac-sheet cr-entry">
        <div class="ac-flex"><h3 lang="ko">${esc(word)}</h3>${tag(C.posZH(part))}${r[9]?tag(refLevels[r[9]]):''}${audio(word,'听读')}
          ${pron?`<span class="ac-muted" lang="ko">[${esc(pron)}]</span>`:''} ${etym?esc(etym):''}
        </div>
        <p>${list(meanings)}</p>
        ${senses(id).length?renderSenses(id):`<p lang="ko">${esc(definition)}</p>
          ${example?`<details><summary>看用例</summary><p lang="ko">${esc(example)}</p>${audio(example,'读例句')}</details>`:''}`}
        <div class="ac-spread">
          ${link('https://krdict.korean.go.kr/chn/dicSearch/SearchView?ParaWordNo='+source,'原词条')}
          ${w?`<button type="button" class="ac-btn" data-cr-detail="${esc(w.id)}">${w.isCustom?'已收入':C.label(w)} · 看卡片</button>`:senses(id).length?'':refAction(id,0)}
        </div></article>`;
    }).join('')}</div>
    ${openRows.length>shown?'<button type="button" class="ac-btn cr-more" data-cr-more>显示更多</button>':''}`;
    for(const el of $('cr-results').querySelectorAll('[data-ref]')){
      if(expanded.has(el.dataset.ref))el.open=true;
    }
  }
  async function startDict(){
    const field=$('cr-search'),selector=$('cr-pos');
    let debounce;
    function update(){query=field.value.trim();pos=selector.value;band=$('cr-band').value;shown=16;findRefs()}
    field.oninput=e=>{clearTimeout(debounce);if(!e.isComposing)debounce=setTimeout(()=>{if(field.isConnected)update()},100)};
    field.addEventListener('compositionend',update);
    selector.onchange=update;$('cr-band').onchange=update;
    await Promise.all([loadDict(),loadSenses()]);
    if(!window.NIKL_REF||!field.isConnected)return;
    for(const p of new Set(NIKL_REF.map(r=>r[2])))selector.add(new Option(C.posZH(p),p));
    selector.value=pos;
    findRefs();
  }
  let parts;
  // The dictionary's part of speech for each headword, or nothing when it cannot be loaded.
  async function wordParts(){
    await loadDict();
    if(!parts&&window.NIKL_REF){
      parts=new Map();
      for(const r of NIKL_REF)parts.set(r[1],(parts.get(r[1])||new Set()).add(C.posId(r[2])));
    }
    return parts||new Map();
  }
  function saveRef(id,i=0){
    const ref=openRows.find(r=>refId(r)===id);
    if(!ref||!Number.isInteger(i)||i<0||i>=Math.max(1,senses(id).length))return;
    const key=lexKey(id,i);
    if(state.customWords.some(w=>w.ref===id&&lexKey(w.ref,w.sense)===key))return;
    const [,ko,part,pron,root,topic,meanings,explanation,use]=ref;
    const [zh,definition,example]=senses(id)[i]||[meanings[0],explanation,use],pos=C.posId(part);
    const exZh=C.translation(example);
    const hanja=/^[\u3400-\u9fff]+$/.test(root)?root:'';
    const entry=['ref'+key,0,ko,'',part,senses(id).length?example||definition:'',ref[0],zh,pron,root,topic,'','',example,2,definition,[],[],[],meanings.filter(m=>m!==zh)];
    state.customWords.unshift(C.settle({id:'dict_'+key,homonym:senses(id).length>1,sense:i,ko,pron:pron?'['+pron+']':'',pos,zh,ja:'',en:'',origin:hanja?'hanja':'other',
      hanja,stage:0,rule:'',trapRegular:false,exKo:example,exHighlight:ko,exZh,exJa:'',bridge:'',
      collocations:[],ref:id,entry,isCustom:true,addedAt:Date.now()}));
    saveState();updateHeaderStats();findRefs();
    if($('study-deck-select').value==='custom')buildStudyQueue(false,{preserveCurrent:true});
    showTinyNotice('已收入自建词包 · '+ko);
  }


  function caseCounts(){
    const all=C.cases[level],done=all.filter(t=>checked(t.key)).length;
    const retry=all.filter(t=>state.courseChecks[t.key]<0).length;
    return {done,retry,total:all.length,fresh:all.length-done-retry};
  }
  function casePanel(){
    const {done,retry,total,fresh}=caseCounts();
    if(!total)return '';
    return `<section id="cr-disambiguate" class="ac-sheet cr-section">
      <div class="ac-spread"><h2>看语境辨词义</h2>${tag('答对 '+done+' / '+total)}</div>
      <p class="ac-muted">读例句，选出这个词在句中的意思。答完可听对照句。相同写法的各个词义按级别加入，单独记录，不影响每日计划。</p>
      ${meter(done,total)}
      <div class="ac-spread">
        <div class="ac-flex cr-actions">
          <button type="button" class="ac-btn solid" data-cr-cases="next">${fresh?'练新题 · '+Math.min(6,fresh)+' 题':'混合复习 · '+Math.min(6,total)+' 题'}</button>
          <button type="button" class="ac-btn" data-cr-cases="retry" ${retry?'':'disabled'}>重温错题 · ${retry}</button>
        </div>
        <span class="ac-muted">未做 ${fresh}</span>
      </div>
    </section>`;
  }
  function practiceCases(mode){
    let pool=C.cases[level],limit=Math.min(6,pool.length);
    if(mode==='retry')pool=pool.filter(t=>state.courseChecks[t.key]<0);
    else if(pool.some(t=>!state.courseChecks[t.key]))pool=pool.filter(t=>!state.courseChecks[t.key]);
    if(!pool.length)return;
    const seen=new Set(),first=[],again=[];
    for(const item of shuffle(pool)){
      (seen.has(item.word.ko)?again:first).push(item);
      seen.add(item.word.ko);
    }
    const items=[...first,...again].slice(0,limit).map(t=>({
      context:t,title:t.ko,word:t.word,hint:t.word.ko+' 在这里是什么意思？',
      options:shuffle(t.choices.map(x=>x.answer)),answer:t.answer,explanation:t.zh,speak:C.exAudio(t.ko)
    }));
    quiz(items,level+' 级 · 语境辨义');
  }
  function rememberCase(item,ok){
    const id=item.key,time=Math.max(Date.now(),Math.abs(state.courseChecks[id]||0)+1);
    state.courseChecks[id]=ok?time:-time;
    saveState();
    const panel=$('cr-disambiguate');
    if(panel)panel.outerHTML=casePanel();
  }

  // Short diagnostics are independent of today's assignments. Only explicit
  // actions write to the user's starred list and grammar mistakes.
  function vocabQ(w,bank){
    const {fmt,others}=choices(w,bank);
    return {word:w,title:w.ko,hint:C.cue(w),options:shuffle([w,...others]).map(fmt),answer:fmt(w),
      explanation:[w.entry?.[15],w.exKo].filter(Boolean).join('　'),speak:C.audio(w)};
  }
  function clozeQ(q){
    const g=C.grammarById.get(q.gid);
    return {unit:g,title:q.sentence,hint:q.zh,options:shuffle([q.answer,...q.distractors]),answer:q.answer,
      explanation:q.sentence.replace('___',q.answer)+'　'+g.attach,speak:q.sentence.replace('___',q.answer)};
  }
  function quiz(items,title){
    const withContext=!!items[0]?.context;
    const dialog=document.createElement('dialog');
    dialog.className='cr-quiz ac-sheet';
    dialog.setAttribute('aria-label',title);
    document.body.appendChild(dialog);
    const mistakes=new Map();
    let idx=0,score=0,answered=false;
    const header=()=>`<div class="ac-spread"><b>${esc(title)}</b>
      <button class="ac-link" data-stop type="button">关闭</button></div>`;
    function render(){
      answered=false;
      const current=items[idx];
      const missed=[...mistakes.values()];
      dialog.innerHTML=header()+(current?`
        ${meter(idx,items.length)}
        <small>${current.word?'词义':'语法'} · ${idx+1} / ${items.length}</small>
        <h3 lang="ko">${withContext?inContext(current.context):esc(current.title)}</h3>
        <p>${esc(current.hint)}</p>
        ${withContext?audio(current.speak,'听句子'):''}
        <div class="cr-options">${current.options.map((s,index)=>`<button type="button" data-opt="${index}" ${current.unit?'lang="ko"':''}>${esc(s)}</button>`).join('')}</div>
        <div aria-live="polite" class="cr-answer"></div>`:`
        <h3>答对 ${score} / ${items.length}</h3>
        <p>${items.length===12?'抽样结果只用于定位弱项，不折算为 TOPIK 分数。':'请另造一句，检查能否独立运用。'}</p>
        ${missed.map(q=>`<div class="cr-miss"><b lang="ko">${esc(q.title)}</b><p>${esc(q.answer)}</p></div>`).join('')}
        <div class="ac-flex cr-actions">
          ${missed.length?`<button type="button" class="ac-btn solid" data-repeat>重做错题</button>
          <button type="button" class="ac-btn" data-mark>${withContext?'收藏错词':'收藏错词 · 语法加入错题本'}</button>`:
          '<button type="button" class="ac-btn solid" data-stop>完成</button>'}
        </div>`);
      dialog.scrollTop=0;
    }
    dialog.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.hasAttribute('data-stop')){dialog.close();return}
      if(b.hasAttribute('data-repeat')){items=[...mistakes.values()];mistakes.clear();idx=score=0;render();return}
      if(b.hasAttribute('data-mark')){
        for(const q of mistakes.values()){
          if(q.word&&!getProg(q.word.id).starred)toggleStar(q.word.id);
          if(q.unit)markGrammarMistake(q.unit.id);
        }
        b.disabled=true;b.textContent='已保存，可在收藏和错题本复习';return;
      }
      if(b.hasAttribute('data-next')){KoreanAudio.stop();idx++;render();return}
      if(b.dataset.opt===undefined||answered)return;
      answered=true;
      const current=items[idx],ok=current.options[+b.dataset.opt]===current.answer;
      if(withContext)rememberCase(current.context,ok);
      if(ok)score++;
      else mistakes.set(idx,current);
      for(const option of dialog.querySelectorAll('[data-opt]')){
        option.disabled=true;
        if(current.options[+option.dataset.opt]===current.answer)option.classList.add('right');
        else if(b===option)option.classList.add('wrong');
      }
      const comparisons=withContext?current.context.choices.filter(x=>x.key!==current.context.key):[];
      dialog.querySelector('.cr-answer').innerHTML=`<p><b>${ok?'答对了':'答案 · '+esc(current.answer)}</b></p>
        ${numericReading(current.context)}<p>${esc(current.explanation)}</p>
        ${window.ClaudeUI?.button('这题再讲讲',()=>ClaudeUI.about.question({title:current.title,question:[withContext?current.context.ko:current.title,current.hint].filter(Boolean).join('\n'),options:current.options,answer:current.options.indexOf(current.answer),pick:+b.dataset.opt,why:current.explanation}))??''}
        ${comparisons.length?`<details class="cr-pairs" ${ok?'':'open'}><summary>对比其他用法 · ${comparisons.length}</summary>${comparisons.map(contrastLine).join('')}</details>`:''}
        <div class="ac-spread">${withContext?'':audio(current.speak)}
          <button type="button" class="ac-btn solid" data-next>${idx+1===items.length?'看结果':'下一题'} ${next()}</button></div>`;
      dialog.querySelector('[data-next]').focus({preventScroll:true});
      if(withContext)dialog.querySelector('.cr-answer').scrollIntoView({block:'nearest'});
      else dialog.querySelector('[data-next]').scrollIntoView({block:'nearest'});
    };
    dialog.onclose=()=>{KoreanAudio.stop();dialog.remove();if(activeTab==='grammar')renderGrammarList()};
    render();dialog.showModal();
  }
  function sample(key){
    const words=C.decks.get(key),questions=shuffle(words).slice(0,8).map(w=>vocabQ(w,words));
    const grammar=shuffle(C.gradeGrammar[+key[1]]).slice(0,4);
    for(const g of grammar)questions.push(clozeQ(Daily.variants(g.id)[Math.floor(Math.random()*2)]));
    quiz(questions,key[1]+' 级抽测');
  }


  function open(target){
    if(!level)level=C.gradeOf(Daily.today().stage)||1;
    if(/^n[1-6]$/.test(target)){level=+target[1];page='grades'}
    else if(Object.hasOwn(pages,target)||target==='sources')page=target;
    const content={grades:tabGrades,culture,use:()=>practiceLists(false),sounds:()=>practiceLists(true),extra:extensions,dictionary,sources};
    $('panel-course').innerHTML=`<div class="ac-spread cr-heading"><h2>分级课程</h2>${sourceLink()}</div>
      <div class="cr-switch cr-pages" role="group" aria-label="课程内容">
      ${Object.entries(pages).map(([key,name])=>`<button type="button" data-cr-nav="${key}" aria-pressed="${page===key}">${name}</button>`).join('')}</div>
      ${page==='grades'?BookUI.courseLink(level):''}
      ${content[page]()}`;
    if(page==='dictionary')startDict();
  }
  function setTrack(key){
    if(!C.decks.has(key))key='path';
    state.settings.wordTrack=key;
    $('setting-track').value=key;
    saveState();
    if($('study-deck-select').value==='daily_srs')buildStudyQueue();
    updateHeaderStats();
    if(activeTab==='course')open();
    showTinyNotice('备考新词 · '+(C.labels[key]||'跟随备考阶段')+(StudyPlan.strict(Daily.today())?'。当前仍按教材学习。':''));
  }
  function study(key){
    $('study-deck-select').value=key;
    switchTab('study');buildStudyQueue();window.scrollTo(0,0);
  }
  function browse(key){
    $('vocab-search').value='';
    for(const id of ['stage','topic','pos','origin','rule','status'])$('filter-'+id).value=id==='stage'?key:'all';
    vocabPage=1;
    $('vocab-filters-wrap').classList.remove('hidden');
    if(activeTab==='vocab')renderVocabList(true);else switchTab('vocab');
  }
  function openGrammar(n){
    $('grammar-cat').value='nikl'+n;
    $('grammar-search').value='';
    $('grammar-mastery').value='all';
    switchTab('grammar','library');
  }
  function launch(mode,key){
    drillMode=mode;currentQ=null;
    $('drill-stage-filter').value=key;
    $('drill-mistake-only').checked=false;
    switchTab('drill');
  }
  function click(e){
    const b=e.target.closest?.('button');
    if(!b)return;
    const d=b.dataset;
    if(d.crNav){
      if(activeTab==='course'){
        KoreanAudio.stop();open(d.crNav);window.scrollTo(0,0);
      }else switchTab('course',d.crNav);
    }else if(d.crGrade){
      if(page==='sources')window.scrollTo(0,0);
      KoreanAudio.stop();level=+d.crGrade;open('grades');
    }else if(d.crSkill){
      KoreanAudio.stop();skill=+d.crSkill;
      const old=$('cr-standards'), top=old.getBoundingClientRect().top;
      old.outerHTML=standards();
      window.scrollBy(0,$('cr-standards').getBoundingClientRect().top-top);
    }else if(d.crSettings!==undefined)$('btn-settings').click();
    else if(d.crRoute){
      const options=C.stages[+d.crRoute],stage=Daily.today().stage;
      PlanUI.open('path',null,options.includes(stage)?stage:options[0]);
    }else if(d.crTrack)setTrack(state.settings.wordTrack===d.crTrack?'path':d.crTrack);
    else if(d.crStudy)study(d.crStudy);
    else if(d.crBrowse)browse(d.crBrowse);
    else if(d.crDrill)launch(d.crDrill,d.key);
    else if(d.crUnit)jumpToGrammar(d.crUnit);
    else if(d.crGrammar)openGrammar(d.crGrammar);
    else if(d.crPractice)quiz(Daily.variants(d.crPractice).map(clozeQ),'语法填空');
    else if(d.crQuiz)sample(d.crQuiz);
    else if(d.crCases)practiceCases(d.crCases);
    else if(d.crDetail)openWordDetail(d.crDetail,d.crMeaning);
    else if(d.crSave)saveRef(+d.crSave,+d.crSense||0);
    else if(d.crMore!==undefined){shown+=16;renderRefs()}
  }
  function init(){
    function opts(id,name,keys){
      const group=document.createElement('optgroup');
      group.label=name;
      for(const k of keys)group.append(new Option(C.labels[k]+' · '+num(C.decks.get(k).length),k));
      $(id).append(group);
    }
    $('setting-track').add(new Option('跟随备考阶段','path'));
    for(const id of ['filter-stage','study-deck-select','drill-stage-filter','setting-track']){
      if(id!=='setting-track')for(const n of STAGE_ORDER){const item=$(id).querySelector('[value="'+(id==='study-deck-select'?'stage':'')+n+'"]');if(item)item.textContent=PlanUI.examTitle(STAGE_ORDER.indexOf(n))}
      opts(id,'分级课程',gradeKeys);
      opts(id,id==='drill-stage-filter'?'词义练习':'更多词包',['n','extra',...extra,'legacy']);
    }
    $('setting-track').value=state.settings.wordTrack||'path';
    $('setting-track').addEventListener('change',e=>setTrack(e.target.value));
    for(const [key,zh] of Object.entries(C.topics))$('filter-topic').add(new Option(zh,key));
    for(const [key,zh] of Object.entries({phrase:'词组',idiom:'惯用语',proverb:'谚语',affix:'词缀',other:'其他及兼类词'}))$('filter-pos').add(new Option(zh,key));
    $('filter-origin').add(new Option('混合词','mixed'));
    $('study-deck-select').add(new Option('词库 · 当前筛选结果','filtered'));
    for(const n of grades)$('grammar-cat').add(new Option('分级 '+n+' 级 · '+C.gradeGrammar[n].length+' 项','nikl'+n));
    $('cr-reset').onclick=()=>browse('all');
    $('cr-study-filtered').onclick=()=>study('filtered');
    Contexts.init();
    document.addEventListener('click',click);
    $('panel-course').addEventListener('change',e=>{
      const id=e.target.dataset.crCheck;
      if(!id)return;
      const time=Math.max(Date.now(),Math.abs(state.courseChecks[id]||0)+1);
      state.courseChecks[id]=e.target.checked?time:-time;
      saveState();
      const root=e.target.closest('[data-cr-group]');
      const topics=e.target.closest('.cr-topics');
      if(topics){
        topics.querySelector('.cr-tag').textContent='自评 · '+topics.querySelectorAll(':checked').length+' / '+topics.querySelectorAll('[data-cr-check]').length;
      }else if(root){
        root.querySelector('summary small').textContent=root.querySelectorAll(':checked').length+' / '+root.querySelectorAll('input').length;
        const panel=$('panel-course');
        panel.querySelector('.cr-intro .cr-tag').textContent='自评 · '+panel.querySelectorAll(':checked').length+' / '+panel.querySelectorAll('input').length;
      }else{
        const part=$('cr-standards');
        part.querySelector('.cr-tag').textContent='自评 · '+countChecks(skillIds.flatMap((_,i)=>idsAt(level,i)))+' / 20';
        part.querySelector('[aria-pressed="true"] small').textContent=countChecks(idsAt(level,skill))+'/5';
      }
    });
  }
  function refresh(){if(activeTab==='course'&&page!=='dictionary')open()}
  return {open,refresh,init,home,searchWords,dictionaryDetails,usage,choices,findRefs,wordParts};
})();
