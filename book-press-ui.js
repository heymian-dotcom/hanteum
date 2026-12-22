// Publisher records and alternate editions use the same exercise IDs as the
// shelf. Only original reading prompts and individual study notes live here.
'use strict';
window.BookPressUI=({B,$,root,act,jump,link,shelf,next,normalize,searchTerms,open,paceBox,sound})=>{
  const cats={all:'全部',exam:'TOPIK II',new:'新延世',old:'经典版',read:'阅读',short:'短期课程',uni:'大学韩国语',grammar:'词汇与语法',use:'专项',teach:'教师与儿童'};
  const press=[...B.press.values()];
  const parts={words:'词卡',grammar:'语法',reading:'读听',sound:'发音',write:'表达'};
  const glossary={phonics:'项',grade:'分册',chapter:'章',guide:'补充练习',initial:'索引练习',unit:'课'};
  const chapter=(p,i)=>p.chapters?.findLastIndex(([first])=>first<=i+1);
  const label=(p,i)=>p.chapters?'第 '+(chapter(p,i)+1)+' 章 · '+(i+1):p.exam?'题型 '+B.pad(i+1):p.mode==='guide'||p.mode==='initial'?glossary[p.mode]+' '+(i+1):'第 '+(i+(p.start||1))+' '+glossary[p.mode||'unit'];
  const title=(p,i)=>p.exam?p.guides[i][2]:p.guides[i][0];
  const target=(p,i)=>({id:p.id,role:String(i+1)});
  const topicButton=(p,i,text,cls)=>jump(text,p.id,String(i+1),'',cls);
  function resume(){
    const pos=B.current().lastTopic;
    if(!pos)return '';
    const p=B.press.get(pos.ref),i=pos.step;
    return topicButton(p,i,`<span><small>上次专题 · ${label(p,i)}</small><b>${esc(p.zh)}　${esc(title(p,i))}</b></span>${next()}`,'bk-resume');
  }
  function intro(){
    return `<div class="bp-links" aria-label="专项教材">${jump(Academy.icon('message')+'按话题找课','themes')}${jump(Academy.icon('words')+'延世总目 · '+press.length,'press')}${jump(Academy.icon('pen')+'教材填空','forms')}${jump(Academy.icon('goal')+'句型默写','patterns')}${jump(Academy.icon('book')+'TOPIK II 阅读','pub1794')}${jump(Academy.icon('ear')+'TOPIK II 听力','pub1793')}</div>`;
  }
  function edition(p){
    const num=p.exam?'题型':p.mode==='chapter'?'章':p.mode?'项':'课';
    return p.guides?`${p.guides.length} ${num} · 已完成 ${B.sectionsDone(p)}`:'对应书架 '+p.match.length+' 册';
  }
  let query='',cat='all',shown=18;
  function index(p){
    if(p.keys)return p.keys;
    const ks=[p.zh,p.title,cats[p.cat],...p.nums];
    if(p.zh.includes('100 小时'))ks.push(p.zh.replace('100','一百'));
    if(p.zh.includes('一个月'))ks.push(p.zh.replace('一个月','一月'));
    if(p.idx===1832)ks.push('9788968500318');
    if(p.idx===1900)ks.push('商务韩语','商业韩国语','商務韓語');
    if(p.idx===1776)ks.push('时事韩语','時事韓語');
    if(p.idx===1794||p.idx===1793)ks.push('TOPIK 2','TOPIKⅡ','TOPIK 6级','TOPIK 6','考题','考点');
    ks.push(p.zh.replace('韩国语','韩语'),p.zh.replace('韩国语','韩文'));
    p.keys=ks.map(normalize);
    if(p.guides)p.names=p.guides.map((_,i)=>normalize(label(p,i)+title(p,i)));
    return p.keys;
  }
  function matches(terms,filter='all'){
    const matches=[];
    for(const p of press){
      if(filter!=='all'&&p.cat!==filter)continue;
      const fields=index(p);
      const left=terms.filter(v=>!fields.some(field=>!(v.length<4&&/^\d{10,13}$/.test(field))&&field.includes(v)));
      if(left.length){
        if(left.some(s=>/^\d{1,3}$/.test(s)))continue;
        const step=p.names?.findIndex(k=>left.every(v=>k.includes(v)))??-1;
        if(step>=0)matches.push({p,step,score:2});
      }else matches.push({p,score:fields.includes(terms.join(''))||terms.some(k=>fields.includes(k))?0:1});
    }
    return matches.sort((a,b)=>a.score-b.score);
  }
  function hit({p,step}){
    const summary=`<span><small>${cats[p.cat]} · ${p.year} 年 · ${edition(p)}</small><b>${esc(p.zh)}${step!==undefined?'　'+label(p,step)+' '+esc(title(p,step)):''}</b><span lang="ko">${esc(p.title)}</span></span>${next()}`;
    return jump(summary,p.id,step!==undefined?String(step+1):'','','bk-hit');
  }
  function include(hits,terms){
    for(const row of matches(terms)){
      // A main volume ISBN already has its own shelf hit. Keep other editions
      // reachable without counting the same first result twice.
      if(row.p.match.length&&terms.every(q=>row.p.match.some(pair=>{
        const [k,r]=pair.split('/');
        const book=B.tracks.get(k).books.find(b=>b.role===r);
        return [book.title,book.isbn,book.also].filter(Boolean).some(x=>normalize(x)===q);
      })))continue;
      hits.push({score:row.score+(row.p.match.length?1:0),html:hit(row)});
    }
  }
  const routes=[
    ['初级 1',[1802,1707,1708,1709]],['初级 2',[1803,1949,1948,1950]],
    ['中级 1',[1804,1710,1711,1712,1699,1700,1701,1702]],
    ['中级 2',[1875,1713,1714,1715,1703,1704,1705,1706]],
    ['高级',[1876,1695,1698,1696,1697]],['大学生延世韩国语',[2132,2133,2130,2131,2134,2135]],
  ];
  function academic(){
    return `<div class="ac-spread bk-head">${jump('← 延世总目','press')}${shelf()}</div>
      <h2>大学韩国语</h2><p class="bk-endnote ac-muted">按书名中的等级和技能找分册。可从词汇语法开始，再选同级的校园生活或听课场景。大学生系列按 101 到 302 另列。</p>
      <div class="bp-cats">${routes.map(([name],i)=>act(name,`data-bp-group="${i}"`,'bp-cat')).join('')}</div>
      ${routes.map(([name,ids],i)=>`<h3 class="bk-head bp-group" id="bp-group-${i}">${name} · ${ids.length}</h3>
        <div class="ac-sheet bk-list">${ids.map(n=>hit({p:B.press.get('pub'+n)})).join('')}</div>`).join('')}`;
  }
  function catalogue(){
    return `<div class="ac-spread bk-head">${shelf()}${link('https://press.yonsei.ac.kr/info/search.asp?page=1&cur_pack=0&cate=&sfield=&gtxt=&bcate2=B11&cate1=A1&txts=','出版社书目')}</div>
      <div class="ac-spread"><h2>延世教材总目</h2>${jump('按大学分级 '+next(),'academic')}</div>
      <p class="ac-muted bk-endnote">收录延世大学出版社「韩国语」分类的 ${press.length} 条记录，含书架已有教材、合订本、不同语种、教师用书与旧版。每条记录可能包含多个书号。</p>
      <div class="ac-flex bq-refs">${jump('句型默写 · 309','patterns')}${jump('发音五章','pub1559')}</div>
      <div class="bk-search"><input type="search" id="bp-query" value="${esc(query)}" placeholder="搜时事、100 小时、发音、书号…" aria-label="搜索延世书目" autocomplete="off"></div>
      <div class="bp-cats" role="group" aria-label="延世图书分类">${Object.entries(cats).map(([k,t])=>act(t,`data-bp-cat="${k}" aria-pressed="${cat===k}"`,'bp-cat')).join('')}</div>
      <div id="bp-result"></div>`;
  }
  function search(){
    const raw=query.trim();
    const tokens=searchTerms(raw);
    const hits=matches(tokens,cat);
    $('bp-result').innerHTML=`<div class="ac-spread"><p class="bk-endnote ac-muted" role="status">${cats[cat]} · ${hits.length} 条${hits.length?'':'，可换用韩文书名或 ISBN'}</p>
        ${cat!=='all'||query?act('显示全部','data-bp-reset'):''}</div>
      <div class="ac-sheet bk-list">${hits.slice(0,shown).map(hit).join('')}</div>
      ${hits.length>shown?act('查看更多 · 余 '+(hits.length-shown)+' 条','data-bp-more','ac-btn bp-more'):''}`;
  }
  function chapterList(p,i){
    if(!p.chapters)return '';
    return `<details class="bk-mini bp-sections"><summary>全书 ${p.chapters.length} 章 · 第 ${chapter(p,i)+1} 章「${esc(p.chapters[chapter(p,i)][1])}」</summary>
      <div class="bk-list">${p.chapters.map(([begin,name,ko],n)=>{
        const end=(p.chapters[n+1]?.[0]||p.study.length+1)-1;
        const indexes=Array.from({length:end-begin+1},(_,k)=>begin-1+k),left=indexes.filter(k=>!B.sectionRead(p,k));
        return topicButton(p,left[0]??(begin-1),`<span><b>${n+1}　${esc(name)}　<span lang="ko">${esc(ko)}</span></b>
          <small>${indexes.length-left.length} / ${indexes.length} 项完成</small></span>${next()}`,'bk-hit');
      }).join('')}</div></details>`;
  }
  function bookInfo(p,i){
    const scope=p.exam?'出版社列出题型篇和 5 套实战卷。下方是 Hanteum 自编的 TOPIK II 纸笔考练习，按相近技能配题。原书套卷请用正版书。':
      p.mode==='phonics'?'按原书五章组织发音自练，可听示范并录音对比。每章内的细分、例词和练习由 Hanteum 选配。':
      p.mode==='grade'?'按教师用书 1–8 册选择课堂任务。每册可直接对照《三周完成延世韩国语》相应的 15 课。':
      p.idx===923?'旧套书已停售。出版资料列出 25 课，未列逐课标题。以下按同名新版 25 课配练习，顺序请与手上的旧版对照。':
      p.mode==='guide'?'本页为 Hanteum 按教材方向设计的补充练习。出版社没有列出完整分课目录，编号仅表示这里的练习顺序。':
      p.mode==='initial'?'按出版社首字母分组，另有分项与综合练习。'+(p.pattern==='M'?'中级题目和 M 编号由 Hanteum 自编。':'句型编号参考公开目录，用法和例句由 Hanteum 编写。'):
      p.study?'按公开目录顺序列出中文主题。任务由 Hanteum 设计，搭配书架上的相近练习，原文与录音请用正版教材。':
      '根据版本和册次打开对应书架。并行语种与合订版共用主题和进度，印刷页码与翻译可能不同。';
    return `<div class="ac-spread bk-head">${jump('← 延世总目','press')}${jump('教材书架','shelf')}</div>
      <article class="ac-sheet bk-title bp-title">
      <div class="ac-spread"><span class="bk-label">${cats[p.cat]} · ${p.year} 年</span>${link(p.url,'出版社书页')}</div>
      <h2>${esc(p.zh)}</h2><p lang="ko">${esc(p.title)}</p>
      <p class="ac-muted bk-endnote">${scope}</p>
      ${p.contents?link(p.contents,p.idx===923?'核对版本':'核对章节'):''}
      ${p.cat==='uni'?jump('大学教材分级','academic'):''}
      ${p.idx===923?jump('对照新版目录','pub1538'):''}
      ${[1530,1532].includes(p.idx)?'<p class="ac-muted bk-endnote">书店所列第 15 章题名为「수신」，含义待核。该章练习参考同系列的韩文版，实际内容以原书为准。</p>':''}
      ${p.pattern?jump('句型默写 · '+BOOK_PATTERNS[p.pattern].length+' 项 '+next(),'patterns',p.pattern):''}
      ${chapterList(p,i)}
      <details class="bk-mini"><summary>核对书号 · ${p.nums.length} 个</summary><p>出版社记录中可能同时列有套书与分册号。部分旧书另列换算后的 13 位 ISBN。</p>
        ${p.nums.map(k=>`<div>ISBN ${k}</div>`).join('')}
        ${p.idx===1832?'<p>本册出版社印有误号，书架采用教保文库和 Aladin 所列编号。</p>':''}</details>
      </article>`;
  }
  function related(p){
    return `<h3 class="bk-head">书架对应分册</h3><div class="ac-sheet bk-list">${p.match.map(m=>{
      const [id,role]=m.split('/'),t=B.tracks.get(id),book=t.books.find(x=>x.role===role);
      return jump(`<span><small>已读 ${B.tally(t,role)} / ${B.bookUnits(t,role).length} 课</small><b>${B.series[t.s].short} ${t.v} · ${B.roles[role]}</b><span lang="ko">${esc(book.title)}</span></span>${next()}`,id,role,'','bk-hit');
    }).join('')}</div>`;
  }
  const range=g=>g.questions[0].num+(g.questions.length>1?'–'+g.questions.at(-1).num:'');
  function drills(p,i){
    const [first,last,,tip]=p.guides[i],kind=p.exam.kind;
    const groups=Exam.paper(kind).filter(g=>g.questions[0].num>=first&&g.questions[0].num<=last);
    const read=kind==='reading';
    const done=g=>read?state.readingDone?.[g.id]?.correct:Exam.passed(g);
    return `<p>${esc(tip)}</p><p class="bk-endnote bk-label">自编练习 · 第 ${first}–${last} 题 · ${groups.filter(done).length} / ${groups.length} 组已答对</p>
      <div class="bk-list bp-drills">${groups.map(g=>act(`<i class="bk-number ${done(g)?'done':''}">${range(g)}</i><span>${esc(g.title||g.type)}${done(g)?'　✓':''}</span>${next()}`,
        `data-bp-ex="${g.id}"`,'bk-hit')).join('')}</div>
      <div class="ac-flex">${act('历届公开真题','data-bp-past')}${act('整卷计时模考','data-bp-mock')}${act('写作 51–54','data-bp-writing')}</div>`;
  }
  function exercise(p,i){
    const [,key,tip]=p.study[i],u=B.units.get(key),plan=Daily.today();
    const on=plan.bookRef===p.id&&plan.bookStep===i;
    const role=B.roleOf(u),part=p.part;
    const bySkill=part==='reading'&&p.title.includes('듣기')?'选「先听后读」，听完再看文字。':
      part==='write'&&p.title.includes('말하기')?'先口述一遍，再写下关键词。':'';
    const set=p.pattern&&BOOK_PATTERNS[p.pattern];
    const start=set?.findIndex(([ch])=>p.study[i][0].startsWith(ch));
    return `<p class="bk-prompt">${esc(tip)}</p>
      ${start>=0?jump('练习 '+set[start][0]+' 组 · '+set.filter(([ch])=>ch===set[start][0]).length+' 项 '+next(),'patterns',p.pattern,String(start+1)):''}
      ${part==='sound'&&u.soundSample?sound(u):''}
      ${p.mode==='grade'?`<div class="ac-spread"><small>ISBN ${p.nums[i+1]}</small>${jump('对应 15 课',u.t.id,'short3')}</div>`:''}
      <div class="bp-match"><p class="bk-label">配套练习 · ${B.label(u)} · ${esc(u.zh)}</p>
        <p class="ac-muted">${bySkill}可使用本课词卡、示范音和语法题。</p>
        <div class="ac-flex">${jump('打开'+parts[part]+' '+next(),u.id,role,part,'ac-btn solid')}
          ${Object.entries(parts).filter(([k])=>k!==part&&(k!=='sound'||u.soundSample)).map(([k,v])=>jump(v,u.id,role,k)).join('')}</div>
      </div>
      ${p.part==='write'||p.part==='sound'||p.cat==='short'||p.cat==='use'?BookRecord.block(p.id+'/'+i):''}
      <div class="ac-spread bp-daily">
        ${on?act('看今日计划 '+next(),'data-bp-today'):act(B.active()?'改从这项开始跟书':'设为每日教材','data-bp-follow')}
        ${on?act('停止跟书','data-bk-stop'):''}
        ${act('调整计划',`data-pl-pick="${p.id}" data-pl-role="${i+1}"`)}
      </div>
      <small>${on?'已加入今日计划。':''}跟书后每天优先练对应的单词、语法和阅读。已答的题保留，听力自选。</small>
      ${on?paceBox(plan):''}`;
  }
  function topic(p,i){
    const progress=B.sectionsDone(p),num=p.guides.length,done=B.sectionRead(p,i);
    const drafted=B.current().drafts[B.sectionKey(p,i)]?.text||'';
    const nav=(step,text)=>B.topicValid(p,step)?topicButton(p,step,text):'<span></span>';
    return `<article class="ac-sheet bk-practice bp-topic" id="bp-topic">
        <div class="ac-spread"><span class="bk-label">${label(p,i)}　·　已完成 ${progress} / ${num}</span>
        <label class="bk-check"><input data-bp-mark type="checkbox" ${done?'checked':''}> 已完成</label></div>
        <h3>${esc(title(p,i))}</h3>${p.exam?drills(p,i):exercise(p,i)}
        <details class="bk-mini" ${drafted?'open':''}><summary>${p.exam?'错因与笔记':'任务笔记'} · 自动保存</summary>
          <textarea id="bp-draft" maxlength="300" rows="3" spellcheck="false" aria-label="专题笔记" placeholder="写下答案、线索或需要复习的表达">${esc(drafted)}</textarea>
          ${p.exam?'':window.ClaudeUI?.button('让 AI 老师批改',()=>ClaudeUI.about.draft({title:title(p,i),task:title(p,i)+'\n'+(p.study[i]?.[2]||''),box:$('bp-draft')}))??''}</details>
        <div class="ac-spread bp-nav">${nav(i-1,'← 上一项')}${act('看目录','data-bp-toc')}${nav(i+1,'下一项 →')}</div>
      </article>
      <div id="bp-toc" class="ac-spread bk-head"><h3>${p.exam?'按题型练习':p.chapters?'发音练习':p.mode==='grade'?'分册目录':p.mode==='guide'||p.mode==='initial'?'补充练习':'分课主题'}</h3><span class="ac-muted">${num} 项</span></div>
      <div class="ac-sheet bk-list">${p.guides.map((row,k)=>{
        const seen=B.sectionRead(p,k),note=B.current().drafts[B.sectionKey(p,k)]?.text;
        const subtitle=p.exam?'练习 '+row[0]+'–'+row[1]:B.label(B.units.get(row[1]));
        return topicButton(p,k,`<i class="bk-number ${seen?'done':''}">${seen?'✓':B.pad(k+1)}</i>
          <span><b>${esc(title(p,k))}${i===k?'<em>当前</em>':''}</b><small>${label(p,k)} · ${subtitle}${note?' · 有笔记':''}</small></span>${next()}`,'bk-hit');
      }).join('')}</div>`;
  }
  function page(p,role){
    return bookInfo(p,+role-1)+(p.match.length?related(p):topic(p,+role-1));
  }
  function choose(p,role){
    if(p.match.length)return {id:p.id};
    const pos=B.current().lastTopic;
    let i=Number(role)-1;
    if(!B.topicValid(p,i)){
      i=pos?.ref===p.id?pos.step:p.guides.findIndex((_,k)=>!B.sectionRead(p,k));
      if(i<0)i=0;
    }
    B.rememberTopic(p,i);
    return target(p,i);
  }
  function direct(u){
    const pos=B.current().lastTopic,p=B.press.get(pos?.ref);
    if(p?.study?.[pos.step][1]!==u.id)return '';
    return topicButton(p,pos.step,`← ${esc(p.zh)} · ${esc(title(p,pos.step))}`,'ac-link bp-back');
  }
  function click(d,current){
    if(d.bpCat||'bpReset' in d){
      cat=d.bpCat||'all';
      if(!d.bpCat)query=$('bp-query').value='';
      shown=18;
      root.querySelectorAll('[data-bp-cat]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.bpCat===cat)));
      search();
    }else if('bpMore' in d){
      shown+=18;search();
    }else if('bpPast' in d)switchTab('exam','papers');
    else if('bpMock' in d)switchTab('exam');
    else if('bpWriting' in d)switchTab('writing',51);
    else if('bpToday' in d)switchTab('home');
    else if('bpGroup' in d)$('bp-group-'+d.bpGroup).scrollIntoView({block:'start'});
    else if('bpToc' in d)$('bp-toc').scrollIntoView({block:'start'});
    else if(d.bpEx){
      const p=B.press.get(current.id);
      if(p.exam.kind==='reading')jumpToReading(d.bpEx);
      else switchTab('listening',d.bpEx);
    }else if('bpFollow' in d){
      const p=B.press.get(current.id),i=+current.role-1,u=B.units.get(p.study[i][1]);
      B.follow(u,B.roleOf(u),p.id,i);
      open();showTinyNotice('已跟随本书的专题顺序。已答的题保留。');
    }else return false;
    return true;
  }
  function change(current,box){
    const p=B.press.get(current.id),i=+current.role-1;
    if(B.topicValid(p,i)&&box.checked!==B.sectionRead(p,i))B.toggle(p,'reader/'+i);
    open();
  }
  function input(current,node){
    if(node.id==='bp-query'){
      query=node.value;shown=18;search();
    }
    if(node.id==='bp-draft')B.draft(B.press.get(current.id),node.value,+current.role-1);
  }
  return {resume,intro,edition,cats,matches,include,catalogue,academic,search,page,choose,direct,click,change,input,label,title,topicButton};
};
