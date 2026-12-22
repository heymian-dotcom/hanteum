// The AI teacher: chat sheet, the 「AI 老师」 tab, essay marking, and the small buttons beside cards and answers.
window.ClaudeUI=(()=>{
  'use strict';
  const T=ClaudeTasks,L=Claude.library,$=id=>document.getElementById(id);
  const icon=n=>Academy.icon(n);
  const spark='<svg class="ac-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l1.9 5.1a2.6 2.6 0 0 0 1.5 1.5l5.1 1.9-5.1 1.9a2.6 2.6 0 0 0-1.5 1.5L12 20.5l-1.9-5.1a2.6 2.6 0 0 0-1.5-1.5L3.5 12l5.1-1.9a2.6 2.6 0 0 0 1.5-1.5z"/></svg>';
  const act=(name,label,cls='ac-link',extra='')=>`<button type="button" class="${cls}" data-ai-act="${name}" ${extra}>${label}</button>`;
  const newId=kind=>kind+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  const when=at=>new Date(at).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
  const clip=(s,n)=>{s=String(s||'').replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n)+'…':s};
  const say=lines=>KoreanAudio.play(lines);
  const speak=(ko,label='▶')=>`<button type="button" class="ai-play" data-speak="${esc(ko)}" aria-label="朗读">${label}</button>`;
  let root,view='ask',opened=null;

  /* ---------- buttons elsewhere in the app ---------- */
  // The context is built only when the button is tapped, so drawing a card stays cheap.
  const makers=new Map();let maker=0;
  // Buttons and word lists that are gone from the page need no data any more.
  let sweeping=0;
  function sweep(){
    sweeping=0;
    const shown=new Set(Array.from(document.querySelectorAll('[data-ai-ask]'),b=>+b.dataset.aiAsk));
    for(const id of makers.keys())if(!shown.has(id))makers.delete(id);
    const lists=new Set([document,...Array.from(panels.values(),x=>x.node)].flatMap(n=>Array.from(n.querySelectorAll('[data-ai-offer]'),b=>+b.dataset.aiOffer)));
    for(const id of offers.keys())if(!lists.has(id))offers.delete(id);
  }
  function button(label,make,cls='ai-chip'){
    const id=++maker;makers.set(id,make);
    if(makers.size>800&&!sweeping)sweeping=setTimeout(sweep,1000);
    return `<button type="button" class="${cls}" data-ai-ask="${id}">${spark}${label}</button>`;
  }

  /* ---------- saving ---------- */
  // Conversations are shared objects: the page, the sheet and a running answer all hold the same one.
  const shared=new Map();
  async function load(id){return shared.get(id)||keep(await L.get(id))}
  function keep(x){if(x)shared.set(x.id,x);return x}
  let era=0;
  const save=(x,touch)=>x.gone?Promise.resolve(x):L.put(x,touch);
  function forget(id){
    const x=shared.get(id);if(x)x.gone=true;
    shared.delete(id);
    panels.get(id)?.stop();panels.delete(id);
    for(const k of [id,'talk:'+id]){jobs.get(k)?.control.abort();failures.delete(k)}
    if(desk?.id===id)desk=null;
    if(opened?.id===id)opened=null;
    return L.remove(id);
  }
  // Everything still being written belongs to what is deleted, so it is stopped first.
  function wipe(){
    era++;
    for(const j of jobs.values())j.control.abort();
    for(const id of [...panels.keys(),...shared.keys()])forget(id);
    failures.clear();desk=opened=null;
    return L.clear();
  }

  /* ---------- long jobs keep running while other pages are used ---------- */
  const jobs=new Map(),answering=new Set();
  let ticking,awake;
  // A phone that locks its screen cuts the connection, so it is kept on until the work is done.
  function stayAwake(){
    const busy=jobs.size+answering.size>0;
    if(busy&&!awake&&!document.hidden)awake=navigator.wakeLock?.request('screen').catch(()=>null);
    else if(!busy&&awake){awake.then(lock=>lock?.release());awake=null}
  }
  function tick(){
    for(const el of document.querySelectorAll('[data-ai-clock]')){
      const j=jobs.get(el.dataset.aiClock);
      if(j)el.textContent=Math.round((Date.now()-j.start)/1000)+' 秒';
    }
    if(!jobs.size){clearInterval(ticking);ticking=null}
  }
  // show(result, error) draws the outcome and returns true if the learner can see it. Otherwise a notice says where it is.
  function job(id,label,work,show,where=''){
    if(jobs.has(id))return;
    const control=new AbortController(),j={id,label,start:Date.now(),stage:'正在准备',control},born=era;
    failures.delete(id);
    jobs.set(id,j);ticking||=setInterval(tick,1000);stayAwake();
    const stage=text=>{j.stage=text;for(const el of document.querySelectorAll(`[data-ai-stage="${CSS.escape(id)}"]`))el.textContent=text};
    work(control.signal,stage).then(async item=>{
      if(born!==era||control.signal.aborted)throw new Claude.Problem('已停止。','stopped');
      keep(item);await save(item);return [item];
    }).catch(e=>{
      if(e.kind!=='stopped')failures.set(id,e);
      if(!(e instanceof Claude.Problem))console.error(e);
      return [null,e];
    }).then(([item,e])=>{
      jobs.delete(id);stayAwake();
      if(!show(item,e)&&where&&e?.kind!=='stopped')showTinyNotice(item?label+'好了，在「'+where+'」里':label+'没有成功，到「'+where+'」可以重试');
    });
  }
  const failures=new Map();
  const progress=id=>{const j=jobs.get(id);return j?`<div class="ai-job" role="status"><i aria-hidden="true"></i><p><b>${esc(j.label)}</b><small><span data-ai-stage="${esc(id)}">${esc(j.stage)}</span> · <span data-ai-clock="${esc(id)}">${Math.round((Date.now()-j.start)/1000)} 秒</span>。可以先看别的页面，应用要开着，好了会提示。</small></p>${act('stop','停止','ac-link',`data-id="${esc(id)}"`)}</div>`:''};
  function trouble(e){
    if(!e)return '';
    const fix=['key','model','permission','cap'].includes(e.kind)?act('setup','打开设置'):e.kind==='billing'?'<a class="ac-link" href="https://platform.claude.com/spending/billing" target="_blank" rel="noopener noreferrer">查看余额 ↗</a>':'';
    return `<div class="ai-error" role="alert"><p>${esc(e.message||'出了点问题，请重试。')}</p>${e.detail&&e.kind!=='network'?`<details><summary>原始信息</summary><p>${esc(e.detail)}</p></details>`:''}${fix}</div>`;
  }

  /* ---------- words Claude suggests ---------- */
  const cards=ko=>allWords().filter(w=>w.ko===ko.trim());
  // The same spelling can have several cards. Only one whose Chinese shares a character with this meaning counts.
  function sameWord(w){
    const signs=s=>new Set(String(s||'').replace(/（[^）]*）|\([^)]*\)/g,'').match(/[\u4e00-\u9fff]/g)?.filter(c=>!'的地得了着过'.includes(c))||[]);
    const same=cards(w.ko).find(card=>String(card.zh).trim()===String(w.zh).trim());
    if(same)return same;
    const mine=signs(w.zh);
    return cards(w.ko).map(card=>{const other=signs(card.zh);return {card,shared:[...mine].filter(c=>other.has(c)).length+(w.pos===card.pos?.5:0)}})
      .filter(x=>x.shared>=1).sort((a,b)=>b.shared-a.shared)[0]?.card;
  }
  function wordRows(words,from){
    const fresh=words.filter(w=>!sameWord(w)).length;
    return `<div class="ai-words">${words.map((w,i)=>{
      const card=sameWord(w),starred=card&&getProg(card.id).starred;
      return `<div><div>${speak(w.ko)}<p><b lang="ko">${esc(w.ko)}</b> ${esc(w.zh)}${w.example_ko?`<small><span lang="ko">${esc(w.example_ko)}</span><br>${esc(w.example_zh||'')}</small>`:''}</p></div>
        ${card?.isCustom?'<span class="ac-muted">已在词包</span>':card?act('star',starred?'★ 已收藏':'☆ 收藏','ac-link',`data-word="${esc(card.id)}" aria-pressed="${!!starred}"`):act('save-word','＋ 收进词包','ac-link',`data-from="${from}" data-i="${i}"`)}</div>`;
    }).join('')}${fresh>1?act('save-all',`全部收进词包 · ${fresh} 个新词`,'ac-btn',`data-from="${from}"`):''}</div>`;
  }
  const offers=new Map();let offer=0;
  function wordsBlock(words){const from=++offer;offers.set(from,words);if(offers.size>300&&!sweeping)sweeping=setTimeout(sweep,1000);return `<div data-ai-offer="${from}">${wordRows(words,from)}</div>`}
  async function saveWords(words){
    const parts=await CourseUI.wordParts().catch(()=>new Map()),now=Date.now();
    // Nothing may wait from here on, so a second tap finds the word already there.
    const add=words.filter((w,i)=>w.ko?.trim()&&w.zh?.trim()&&!sameWord(w)&&words.findIndex(x=>x.ko.trim()===w.ko.trim()&&x.zh===w.zh)===i);
    if(!add.length)return 0;
    const made=settleBatchParts(add.map((w,i)=>{
      const ko=w.ko.trim(),predicate=ko.endsWith('다')&&ko.length>1,known=parts.get(ko);
      const fits=['noun','verb','adj','adv'].includes(w.pos)&&(predicate||!['verb','adj'].includes(w.pos))&&!(predicate&&w.pos==='noun'&&!known?.has('noun'))&&(!known||known.has(w.pos));
      const pos=fits?w.pos:'noun';
      return {id:'custom_'+now+'_'+i,ko,pron:'',pos,origin:'native',hanja:null,stage:0,rule:pos==='verb'||pos==='adj'?detectRule(ko,pos):pos,trapRegular:false,
        zh:w.zh.trim(),ja:'—',en:'—',bridge:'由 AI 老师整理，可对照词典核实。',exKo:w.example_ko||'',exHighlight:'',exZh:w.example_zh||'',exJa:'',collocations:[],isCustom:true,addedAt:now,guessed:!fits&&predicate};
    }),parts);
    state.customWords=[...made,...(state.customWords||[])];
    saveState();updateHeaderStats();
    if(activeTab==='vocab')renderVocabList(false);
    return made.length;
  }
  // A card under the sheet may show the same star.
  function refreshBelow(id){
    const box=$('modal-detail');
    if(box.dataset.word===id&&!box.classList.contains('hidden'))openWordDetail(id,box.dataset.meaning||undefined);
    if(activeTab==='study')renderFlashcard();
    if(activeTab==='vocab')renderVocabList(false);
  }

  /* ---------- questions ---------- */
  const mark=['①','②','③','④'];
  // picks[i] is the option chosen for question i, counted from 1.
  function questions(items,picks,scope){
    return items.map((q,i)=>{
      const pick=picks[i],done=Number.isInteger(pick);
      return `<div class="ai-question"><p class="ai-stem"><b>${i+1}</b> <span lang="ko">${Claude.render(q.prompt||q.question).replace(/^<p>|<\/p>$/g,'')}</span></p>
        <div class="ex-options">${q.options.map((o,n)=>`<button type="button" data-ai-act="pick" data-scope="${scope}" data-q="${i}" data-n="${n+1}" ${done?'disabled':''} class="${done?n+1===q.answer?'right':n+1===pick?'wrong':'':''}"><b>${mark[n]}</b><span lang="ko">${esc(o)}</span></button>`).join('')}</div>
        ${done?`<div class="ex-notes"><b>${pick===q.answer?'答对了':'正解 '+mark[q.answer-1]}</b>${Claude.render(q.why)}</div>`:''}</div>`;
    }).join('');
  }
  const tally=(items,picks)=>items.filter((q,i)=>picks[i]===q.answer).length;

  /* ---------- chat ---------- */
  const depth={low:'快',medium:'标准',high:'深入'};
  function conversation({ref='',title='',quick=[],starter=false,context=''}={}){
    return {id:ref?'chat:'+ref:newId('chat'),kind:'chat',title,quick,starter,context,tools:T.tools,messages:[],labels:{},picks:{}};
  }
  // Written when the first question is sent. Instructions and tools then stay as they are for the life of
  // the conversation, because the API rejects edited histories.
  const instructions=()=>[{type:'text',text:T.teacher,cache_control:{type:'ephemeral'}},...(Claude.config().profile?[{type:'text',text:T.profile()}]:[])];
  // Drops old reasoning, and tool calls that never got a result.
  const withoutThinking=messages=>messages.map((m,i)=>{
    if(m.role!=='assistant'||!Array.isArray(m.content))return m;
    const answered=new Set((Array.isArray(messages[i+1]?.content)?messages[i+1].content:[]).map(b=>b.tool_use_id));
    return {...m,content:m.content.filter(b=>b.type==='text'&&b.text||b.type==='tool_use'&&answered.has(b.id))};
  }).filter(m=>m.content.length);
  const goodQuiz=input=>input.questions?.length>0&&input.questions.every(q=>q.options?.length===4&&new Set(q.options).size===4);
  function useTool({name,input}){
    if(name==='lookup_words')return T.lookup(input.words);
    if(name==='study_record')return T.record(input.topic);
    if(name==='offer_words'){const have=input.words.filter(sameWord).map(w=>w.ko);return '已显示给学生。'+(have.length?'应用里已有卡片：'+have.join('、')+'。':'应用里都还没有卡片。')}
    if(name==='quiz')return goodQuiz(input)?'题目已显示。学生作答后会看到解析。':'每题必须正好有 4 个不同的选项，请改好后重新出题。';
    throw new Error('没有这个工具');
  }
  // One question and everything Claude does to answer it. The conversation changes only when the turn is complete,
  // or when the learner stops an answer that has already begun.
  async function converse(c,content,label,{onText,onStep,signal}={}){
    if(!c.messages.length){
      c.system=instructions();
      // The card or question goes with whatever is asked first, also after a failed start.
      if(c.context){
        const words=typeof content==='string'?content:content.find(b=>b.type==='text').text;
        label||=words;
        content=typeof content==='string'?c.context+'\n\n'+words:[...content.filter(b=>b.type!=='text'),{type:'text',text:c.context+'\n\n'+words}];
      }
    }
    const start=c.messages.length,messages=[...c.messages,{role:'user',content}];
    let clean=c.stripped,said='';
    const finish=()=>{
      c.messages=messages;c.stripped=clean;
      if(label)c.labels[start]=label;
      if(!c.title)c.title=clip(label||(typeof content==='string'?content:'照片'),24);
      return save(c);
    };
    for(let step=0;step<8;step++){
      let r;said='';
      const ask=()=>Claude.run({system:c.system,tools:c.tools,messages:clean?withoutThinking(messages):messages,onText:t=>{said=t;onText?.(t)},signal});
      try{
        try{r=await ask()}catch(e){
          // Reasoning from an older turn can become unreadable, for example after a change of key. Go on without it.
          if(e.kind!=='request'||clean||!messages.some(m=>m.role==='assistant'))throw e;
          clean=true;r=await ask();
        }
      }catch(e){
        if(e.kind!=='stopped'||!said.trim())throw e;
        messages.push({role:'assistant',content:[{type:'text',text:said.trim()+'…'}]});
        return finish();
      }
      if(!r.message.content.some(b=>b.type==='text'&&b.text.trim()||b.type==='tool_use'))throw new Claude.Problem('这次没有收到回答，请再问一次。');
      messages.push({role:'assistant',content:r.message.content});
      if(r.stop!=='tool_use')break;
      onStep?.();
      messages.push({role:'user',content:r.message.content.filter(b=>b.type==='tool_use').map(b=>{
        try{return {type:'tool_result',tool_use_id:b.id,content:useTool(b)}}
        catch(e){return {type:'tool_result',tool_use_id:b.id,is_error:true,content:'工具没有成功：'+e.message}}
      })});
      if(step===7)throw new Claude.Problem('这次查得太久，请把问题说得具体一点。');
    }
    return finish();
  }
  function transcript(c){
    // Word lists and quizzes stand under the explanation, also when Claude called for them first.
    let html='',later='';
    c.messages.forEach((m,i)=>{
      if(m.role==='user'){
        if(Array.isArray(m.content)&&m.content.some(b=>b.type==='tool_result'))return;
        const words=c.labels[i]||(typeof m.content==='string'?m.content:m.content.filter(b=>b.type==='text').map(b=>b.text).join('\n'));
        const photos=Array.isArray(m.content)?m.content.filter(b=>b.type==='image'):[];
        html+=later+mine(words,photos);later='';
        return;
      }
      for(const b of m.content){
        if(b.type==='text'&&b.text.trim())html+=`<div class="ai-reply">${Claude.render(b.text)}</div>`;
        if(b.type==='tool_use'&&b.name==='offer_words'&&b.input.words?.length)later+=`<div class="ai-reply"><h4>值得记的词</h4>${wordsBlock(b.input.words)}</div>`;
        if(b.type==='tool_use'&&b.name==='quiz'&&goodQuiz(b.input)){
          const picks=c.picks[b.id]||=[],n=b.input.questions.length,done=picks.filter(Number.isInteger).length;
          later+=`<div class="ai-reply ai-quiz"><h4>${esc(b.input.title||'小测')}</h4>${questions(b.input.questions,picks,'chat|'+b.id)}${done===n?`<div class="ac-spread"><b>答对 ${tally(b.input.questions,picks)} / ${n}</b>${act('quiz-review','讲讲我的错误','ac-link',`data-id="${b.id}"`)}</div>`:''}</div>`;
        }
      }
    });
    return html+later;
  }
  const mine=(words,photos=[])=>`<div class="ai-me">${photos.map(b=>`<img alt="发送的照片" src="data:${b.source.media_type};base64,${b.source.data}">`).join('')}${words?`<p>${esc(words).replace(/\n/g,'<br>')}</p>`:''}</div>`;
  const camera='<svg class="ac-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg>';
  const wait=words=>`<p class="ai-wait"><i></i><i></i><i></i> <span>${words}</span></p>`;
  const finePointer=()=>matchMedia('(pointer:fine)').matches;
  // Enter sends where there is a keyboard. While Korean or Chinese is being composed it belongs to the input method.
  const sends=e=>e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229&&finePointer();

  // One box per conversation. It moves between the tab and the sheet with its draft, photos and running answer.
  const panels=new Map();
  function panel(c){
    const old=panels.get(c.id);
    if(old)return old;
    for(const [id,x] of panels)if(panels.size>20&&x.idle())panels.delete(id);
    const node=document.createElement('div');
    node.className='ai-chat';
    node.innerHTML=`<div class="ai-log" aria-live="polite"></div>
      <div class="ai-quick"></div>
      <form class="ai-compose"><div class="ai-photos"></div><div>
        <label class="ai-attach" title="附上照片"><input type="file" accept="image/*" multiple hidden aria-label="附上照片">${camera}</label>
        <textarea rows="1" placeholder="问语法、词义或一段韩文" aria-label="向 AI 老师提问" autocomplete="off"></textarea>
        <button class="ac-btn solid" aria-label="发送"></button></div></form>`;
    const log=node.querySelector('.ai-log'),quick=node.querySelector('.ai-quick'),form=node.querySelector('form'),input=form.querySelector('textarea'),send=form.querySelector('button'),tray=form.querySelector('.ai-photos'),file=form.querySelector('input');
    // busy: the running request. tail: what stands below the saved conversation, a live answer or a failed question.
    let busy=null,sentAt=0,tail='',again=null,photos=[],preparing=0;
    const frameOf=()=>node.closest('.ai-scroll');
    const near=()=>{const f=frameOf();return Math.abs(f?f.scrollHeight-f.scrollTop-f.clientHeight:form.getBoundingClientRect().bottom-innerHeight)<160};
    const toEnd=()=>{const f=frameOf();if(f)f.scrollTop=f.scrollHeight;else if(node.isConnected)form.scrollIntoView({block:'end'})};
    const grow=()=>fit(input);
    function draw(){
      log.innerHTML=transcript(c)+tail;
      const ask=busy||c.starter&&c.messages.length?[]:c.quick||[];
      quick.innerHTML=ask.map(q=>`<button type="button">${esc(q)}</button>`).join('');
      send.innerHTML=busy?'停止':icon('arrow');send.setAttribute('aria-label',busy?'停止回答':'发送');
    }
    function drawPhotos(){
      tray.innerHTML=photos.map((p,i)=>`<span><img alt="待发送的照片" src="data:${p.source.media_type};base64,${p.source.data}"><button type="button" data-i="${i}" aria-label="移除这张照片">×</button></span>`).join('')+(preparing?'<small class="ac-muted">正在处理照片…</small>':'');
      send.disabled=preparing>0;
    }
    async function go(content,label){
      if(busy)return;
      const words=label||(typeof content==='string'?content:''),pictures=Array.isArray(content)?content.filter(b=>b.type==='image'):[];
      const live=html=>mine(words,pictures)+`<div class="ai-reply ai-live">${html}</div>`;
      const show=html=>{tail=live(html);const el=log.querySelector('.ai-live');if(el)el.innerHTML=html};
      busy=new AbortController();sentAt=performance.now();again=null;
      tail=live(wait('正在想'));
      answering.add(self);stayAwake();draw();toEnd();
      let frame=0,latest='';
      const settle=()=>{cancelAnimationFrame(frame);busy=null;answering.delete(self);stayAwake()};
      try{
        await converse(c,content,label,{signal:busy.signal,
          onText:t=>{latest=t;frame||=requestAnimationFrame(()=>{frame=0;const follow=near();show(Claude.render(latest));if(follow)toEnd()})},
          onStep:()=>{latest='';cancelAnimationFrame(frame);frame=0;show(wait('正在查你的记录和词库'))}});
        settle();tail='';
        const follow=near();draw();
        if(follow&&!log.querySelector('.ai-quiz:last-child'))toEnd();
        if(!node.isConnected&&!c.gone)showTinyNotice('老师回答好了：'+clip(c.title,16));
        document.dispatchEvent(new Event('hanteum:claude-chat'));
      }catch(e){
        settle();
        if(!(e instanceof Claude.Problem))console.error(e);
        const typed=typeof content==='string'&&!label;
        if(typed&&!latest.trim()&&!input.value){tail=trouble(e.kind==='stopped'?null:e);input.value=content;grow()}
        else{
          // What had already arrived stays readable until the next question.
          tail=mine(words,pictures)+(latest.trim()?`<div class="ai-reply">${Claude.render(latest)}<p class="ac-muted">回答没有写完，也没有保存。</p></div>`:'')+trouble(e.kind==='stopped'?null:e)+`<div class="ai-reply">${act('retry','重新提问','ac-btn')}</div>`;
          again=()=>go(content,label);
        }
        draw();
        if(e.kind!=='stopped'&&!node.isConnected)showTinyNotice('没有收到回答：'+clip(words,16)+'。回到原处可以重试');
      }
    }
    form.onsubmit=e=>{
      e.preventDefault();
      if(busy||preparing)return;
      const words=input.value.trim();
      if(!words&&!photos.length)return;
      const content=photos.length?[...photos,{type:'text',text:words||'请看这张照片，讲解里面的韩语。'}]:words,label=photos.length?words||'请看这张照片':undefined;
      input.value='';photos=[];drawPhotos();grow();
      go(content,label);
    };
    // The same button stops an answer. A double tap on send must not.
    send.onclick=e=>{if(busy){e.preventDefault();if(performance.now()-sentAt>600)busy.abort()}};
    input.oninput=grow;
    input.onkeydown=e=>{if(sends(e)){e.preventDefault();if(!busy)form.requestSubmit()}};
    quick.onclick=e=>{const b=e.target.closest('button');if(b)go(b.textContent)};
    file.onchange=async()=>{
      const chosen=[...file.files].slice(0,Math.max(0,4-photos.length));file.value='';
      if(!chosen.length)return;
      preparing++;drawPhotos();
      for(const f of chosen)try{photos.push(await Claude.photo(f))}catch(e){showTinyNotice(e.message)}
      preparing--;drawPhotos();
    };
    tray.onclick=e=>{const b=e.target.closest('button');if(b){photos.splice(+b.dataset.i,1);drawPhotos()}};
    log.addEventListener('click',e=>{
      const b=e.target.closest('[data-ai-act]');if(!b)return;
      const name=b.dataset.aiAct;
      if(name==='pick'&&b.dataset.scope.startsWith('chat|')){
        e.stopPropagation();
        const picks=c.picks[b.dataset.scope.slice(5)]||=[];picks[+b.dataset.q]=+b.dataset.n;
        if(c.messages.length)save(c);
        const s=frameOf()||document.scrollingElement,y=s.scrollTop;draw();s.scrollTop=y;
      }else if(name==='quiz-review'){
        e.stopPropagation();
        const use=c.messages.flatMap(m=>Array.isArray(m.content)?m.content:[]).find(x=>x.id===b.dataset.id),picks=c.picks[b.dataset.id]||[];
        go('我做完了小测「'+(use.input.title||'')+'」。\n'+use.input.questions.map((q,i)=>`第 ${i+1} 题选了「${q.options[picks[i]-1]}」，${picks[i]===q.answer?'对':'错，正解「'+q.options[q.answer-1]+'」'}`).join('\n')+'\n请讲讲我错在哪里，有没有共同的原因。','我做完了，讲讲我的错误');
      }else if(name==='retry'){e.stopPropagation();again?.()}
    });
    const blank=()=>!busy&&!input.value.trim()&&!photos.length&&!preparing&&!again;
    const self={go,node,grow,blank,asked:()=>sentAt>0,stop:()=>busy?.abort(),idle:()=>blank()&&!node.isConnected};
    panels.set(c.id,self);keep(c);
    draw();
    return self;
  }

  /* ---------- the sheet over other pages ---------- */
  let sheet;
  function openSheet(title,...content){
    if(!sheet){
      sheet=document.createElement('dialog');sheet.id='ai-sheet';
      sheet.innerHTML=`<header><h3></h3><button type="button" class="ac-link" data-ai-act="close">关闭</button></header><div class="ai-scroll"></div>`;
      sheet.addEventListener('close',()=>{
        document.documentElement.classList.remove('ai-lock');KoreanAudio.stop();
        sheet.querySelector('.ai-scroll').replaceChildren();
        // Space and Enter belong to the word card or the drill again.
        const quiz=document.querySelector('dialog[open] [data-next]');
        if(quiz)quiz.focus();else if(['study','drill'].includes(activeTab))document.activeElement?.blur();
      });
      sheet.addEventListener('pointerdown',e=>{sheet.pressed=e.target===sheet});
      sheet.addEventListener('click',e=>{if(e.target===sheet&&sheet.pressed)sheet.close()});
      document.body.append(sheet);
    }
    sheet.querySelector('h3').textContent=title;
    const body=sheet.querySelector('.ai-scroll');body.replaceChildren(...content);
    // Last in the page as well, so a notice finds the dialog that is really on top.
    if(!sheet.open){document.body.append(sheet);sheet.showModal();document.documentElement.classList.add('ai-lock')}
    body.scrollTop=body.scrollHeight;
  }
  function setupSheet(after){const box=document.createElement('div');openSheet(after?'连接 Claude':'AI 老师设置',box);setup(box,after)}
  async function ask({ref,title,context,question,quick}){
    if(!Claude.ready()){setupSheet(()=>ask({ref,title,context,question,quick}));return}
    const c=ref&&await load('chat:'+ref)||conversation({ref,title,quick,context}),box=panel(c);
    openSheet(title,box.node);box.grow();
    if(!c.messages.length&&!box.asked()&&box.blank())box.go(question,question);
  }

  /* ---------- contexts ---------- */
  const about={
    // The meaning shown on the page can differ from the main one of the card.
    word(w,here){
      if(here===w.zh)here='';
      return {ref:'word:'+w.id+(here?':'+hash(here):''),title:w.ko,question:'把这个词讲透',
      quick:['和近义词有什么区别','再给我五个例句，由易到难','用这个词考考我'],
      context:`<词卡>\n${w.ko}${w.hanja?'（'+w.hanja+'）':''}，${Curriculum.posLabel(w)}\n中文：${w.zh}${w.koDef?'\n韩文释义：'+w.koDef:''}${w.exKo?'\n例句：'+w.exKo+'（'+(w.exZh||'')+'）':''}\n</词卡>\n${here?'学生在当前课文里遇到的意思是「'+here+'」，和词卡不同时先讲这个意思，并说明两者是不是同一个词。\n':''}请讲：核心意思和语感、常见搭配、容易混淆的近义词、中国学生常犯的错，再给两三个例句。汉字词说明和中文意思的异同。`};
    },
    grammar(g){return {ref:'grammar:'+g.id,title:g.pattern,question:'讲透这个语法',
      quick:['和相近语法的区别','给我造句练习并批改','出几道题考我'],
      context:`<语法>\n${g.pattern}\n中文：${g.zh}\n接续：${g.attach||''}${g.compare?'\n辨析：'+g.compare:''}\n例句：${(g.examples||[]).map(e=>e.ko+'（'+e.zh+'）').join(' / ')}\n</语法>\n请讲：使用条件和语感、接续要点、和最容易混淆的语法怎么区分、TOPIK 里常见的考法。`}},
    // options stand in the order on the screen. typed is an answer written by hand instead of picked.
    question({ref,title,passage,question,options,answer,right=options[answer],pick,typed='',correct=pick===answer,why,zh}){return {ref:ref||'q:'+hash([passage,question,...options,pick,typed].join('|')),title,question:!typed&&!(pick>=0)||correct?'把这道题讲清楚':typed?'我为什么会写错':'我为什么会选错',
      quick:['原文逐句讲解','换一道类似的题考我','这题考的语法再讲细一点'],
      context:`<题目>\n${passage?passage+'\n\n':''}${question||''}\n${options.map((o,i)=>(i+1)+'. '+o).join('\n')}\n正解：${right}${typed?'\n学生写的：'+typed:pick>=0?'\n学生选了：'+options[pick]:''}${why?'\n应用里的解析：'+why:''}${zh?'\n译文：'+zh:''}\n</题目>\n请先指出判断的依据在哪几个字，再分析学生的答案。应用里的解析如果不够准确，请直接纠正。`}},
    paper({title,ref,score,wrong,types,blank}){
      // Answered questions say more about the mistakes. Beyond 25 they are taken evenly from the whole paper.
      const answered=wrong.filter(q=>q.pick),pool=answered.length?answered:wrong,step=Math.max(1,pool.length/25),sample=Array.from({length:Math.min(25,pool.length)},(_,i)=>pool[Math.floor(i*step)]);
      return {ref:'paper:'+ref,title,question:'分析这次模考',
      quick:['按弱点给我排三天练习','挑错得最可惜的三题讲','出两道同类题考我'],
      context:`<模考>\n${title}，得分 ${score}\n各题型答对：${types.join('、')}\n没有作答：${blank.length?'第 '+blank.join('、')+' 题':'无'}\n${sample.length<wrong.length?'答错和漏答共 '+wrong.length+' 道，下面从中抽取 '+sample.length+' 道':'答错和漏答共 '+wrong.length+' 道'}\n${sample.map(q=>`[第 ${q.num} 题 · ${q.type}] ${clip(q.passage,900)}\n${q.question}\n正解：${q.right}\n学生选了：${q.pick||'没有作答'}`).join('\n\n')}\n</模考>\n请先归纳错误的共同原因，按对得分的影响排序，每类举一两道题为证。再说每类下一步怎么练。没有作答的题单独说明是不是时间分配的问题。不要逐题罗列。`};
    },
    draft({title,task,box}){
      const text=box?.value.trim();
      if(!text){showTinyNotice('先写几句，再请老师批改');box?.focus();return null}
      return {ref:'draft:'+hash(task+text),title,question:'批改我写的这段',
      quick:['给我一个更地道的版本','只讲语法错误','按 TOPIK 标准，这段还差什么'],
      context:`<练习要求>\n${task}\n</练习要求>\n<学生写的>\n${text}\n</学生写的>\n请逐句检查。每处错误写出原文、改法和原因，再给一个保留学生原意的修改版。写得对的句子不要硬改。`};
    }
  };
  const hash=s=>{let h=0;for(const c of String(s))h=(h*31+c.codePointAt(0))|0;return (h>>>0).toString(36)};

  /* ---------- practice ---------- */
  function savedSet(kind,label,extra){return {id:newId('set'),kind:'set',type:kind,title:label,picks:[],...extra}}
  async function makeSet(kind,count,focus,signal,stage){
    const [,label]=T.kinds[kind];
    stage('正在出题');
    // One more than needed, because the check below may remove some.
    const made=await Claude.run({system:T.setter,messages:[{role:'user',content:T.setPrompt(kind,count+1,focus)}],schema:T.setSchema,effort:'high',signal,onSize:n=>stage('正在出题，已写 '+n+' 字')});
    const items=made.data.items.filter(T.sound);
    if(!items.length)throw new Claude.Problem('这次出的题不合格，请再试一次。','format');
    stage('正在请另一位老师核对答案');
    const checked=await Claude.run({system:T.solver,messages:[{role:'user',content:T.solverPrompt(items)}],schema:T.solverSchema,effort:'high',signal});
    const good=T.settleSet(items,checked.data.results).slice(0,count);
    if(!good.length)throw new Claude.Problem('核对时发现这批题的答案有争议，已全部丢弃。请再出一次。','format');
    return savedSet(kind,label,{items:good,dropped:items.length-Math.min(items.length,good.length),usd:made.usd+checked.usd});
  }
  async function makeStory(words,signal,stage){
    stage('正在用 '+words.length+' 个词写短文');
    const made=await Claude.run({system:T.setter,messages:[{role:'user',content:T.storyPrompt(words,T.level())}],schema:T.storySchema,signal,onSize:n=>stage('正在写短文，已写 '+n+' 字')});
    const items=made.data.items.filter(q=>T.sound({...q,passage:made.data.passage})).map(q=>({...q,passage:made.data.passage}));
    let good=[];
    if(items.length){
      stage('正在核对题目');
      const checked=await Claude.run({system:T.solver,messages:[{role:'user',content:T.solverPrompt(items)}],schema:T.solverSchema,effort:'high',signal});
      good=T.settleSet(items,checked.data.results).map(q=>({...q,passage:''}));
    }
    return savedSet('story',made.data.title,{story:{...made.data,items:undefined},items:good,words:words.map(w=>w.id)});
  }
  function storyWords(){
    const due=StudyPlan.due(),weak=T.weakWords(40),seen=new Set(),out=[];
    for(const w of [...weak.slice(0,6),...due,...weak]){
      if(out.length>=10)break;
      if(seen.has(w.ko)||w.ko.length<2||['proverb','affix'].includes(w.pos))continue;
      seen.add(w.ko);out.push(w);
    }
    return out;
  }
  // A finished set opens by itself only where nothing else is being worked on.
  const showNew=name=>item=>{
    if(activeTab!=='claude'||view!==name||opened||sheet?.open)return false;
    opened=item;draw();
    if(item)window.scrollTo(0,0);
    return true;
  };
  function start(id,label,work){
    for(const k of [...failures.keys()])if(k.startsWith('set:'))failures.delete(k);
    job(id,label,work,showNew('practice'),'AI 老师 → 练习');
    opened=null;draw();
  }
  function practice(box){
    if(opened?.kind==='set'){box.innerHTML=setPage(opened);return}
    const words=storyWords(),weakGrammar=T.grammarMisses(8),misses=Object.entries(T.readingMisses()).sort((a,b)=>b[1]-a[1]);
    const running=[...jobs.keys()].filter(k=>k.startsWith('set:')),failed=[...failures].filter(([k])=>k.startsWith('set:'));
    box.innerHTML=`${running.map(progress).join('')}${failed.map(([,e])=>trouble(e)).join('')}
      <div class="ai-cards">
        <button type="button" class="ac-sheet" data-ai-act="make-story" ${words.length<4?'disabled':''}><b>我的词写成短文</b><span>${words.length<4?'先背几个词，这里会用它们写文章':'用 '+esc(words.slice(0,4).map(w=>w.ko).join('、'))+' 等 '+words.length+' 个词写一篇，附 3 道题'}</span></button>
        <button type="button" class="ac-sheet" data-ai-act="make-set" data-kind="grammar" ${weakGrammar.length?'':'disabled'}><b>语法错题变式</b><span>${weakGrammar.length?'针对 '+esc(weakGrammar.slice(0,3).map(x=>x.g.pattern).join('、'))+' 换新句子再考':'答错过语法题后可用'}</span></button>
        <button type="button" class="ac-sheet" data-ai-act="make-set" data-kind="vocab" ${words.length<4?'disabled':''}><b>近义词辨析</b><span>${words.length<4?'先背几个词再来':'拿你记不牢的词，考搭配和区别'}</span></button>
      </div>
      <div class="ac-heading"><h2>出 TOPIK II 新题</h2>${misses.length?`<span class="ac-muted">你错得最多：${esc(misses[0][0])}</span>`:''}</div>
      <form class="ac-sheet ai-make" data-ai-form="set"><label>题型<select name="kind">${['阅读','听力'].map(s=>`<optgroup label="${s}">${Object.entries(T.kinds).filter(([,k])=>k[0]===s).map(([id,k])=>`<option value="${id}">${k[1]}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label>题数<select name="count">${[3,5,8].map(n=>`<option ${n===5?'selected':''}>${n}</option>`).join('')}</select></label>
        <button class="ac-btn solid">出题</button></form>
      <p class="ac-muted">题目由 Claude 原创，每道再由另一次独立作答核对，答案不一致的会丢掉。听力用本机的韩语语音朗读。</p>
      <div class="ac-heading"><h2>做过的练习</h2></div><div data-ai-list="set"><p class="ac-muted">还没有练习。</p></div>`;
    fill('set');
  }
  function setPage(s){
    const story=s.story,done=s.picks.filter(Number.isInteger).length;
    return `<div class="ac-spread ai-back">${act('back','← 全部练习')}<span class="ac-muted">${when(s.at)}${s.dropped?' · 核对后剔除 '+s.dropped+' 题':''}</span></div>
      ${story?`<article class="ac-sheet ex-box"><div class="ac-spread"><h2 lang="ko">${esc(story.title)}</h2>${speak(story.passage,'▶ 听全文')}</div>
        <div class="ai-passage" lang="ko">${marked(story.passage,story.glossary)}</div>
        <details><summary>中文翻译</summary><p>${esc(story.zh).replace(/\n+/g,'<br>')}</p></details>
        <details><summary>词语 · ${story.glossary.length}</summary>${wordsBlock(story.glossary)}</details></article>`:''}
      ${s.items.map((q,i)=>{
        const answered=Number.isInteger(s.picks[i]),listening=q.lines?.length>0;
        return `<article class="ac-sheet ex-box">${q.passage?`<div class="ai-passage" lang="ko">${esc(q.passage).replace(/\[\[(.+?)\]\]/g,'<u>$1</u>').replace(/\n/g,'<br>')}</div>`:''}
          ${listening?`<div class="ac-flex">${act('listen','▶ 播放听力','ac-btn',`data-q="${i}"`)}${answered?'':'<span class="ac-muted">答完显示原文</span>'}</div>${answered?`<div class="ai-lines" lang="ko">${q.lines.map(l=>`<p><b>${l.speaker==='m'?'남자':'여자'}</b> ${esc(l.text)}</p>`).join('')}</div>`:''}`:''}
          ${questions([q],[s.picks[i]],'set|'+i).replace('<b>1</b>','<b>'+(i+1)+'</b>')}
          ${answered?`${q.zh?`<details><summary>中文翻译</summary><p>${esc(q.zh).replace(/\n+/g,'<br>')}</p></details>`:''}${q.words?.length?`<details><summary>生词 · ${q.words.length}</summary>${wordsBlock(q.words)}</details>`:''}
          <div>${button('这题再讲讲',()=>about.question({ref:'set:'+s.id+':'+i,title:'第 '+(i+1)+' 题',passage:T.passageOf(q)||story?.passage,question:q.question,options:q.options,answer:q.answer-1,pick:s.picks[i]-1,why:q.why,zh:q.zh}))}</div>`:''}</article>`;
      }).join('')}
      ${s.items.length&&done===s.items.length?`<div class="ac-sheet ex-box ac-spread"><b>答对 ${tally(s.items,s.picks)} / ${s.items.length}</b><div class="ac-flex">${act('redo','再做一遍')}${act('back','再出新题','ac-btn solid')}</div></div>`:''}`;
  }
  // Marks the practised words in the story where their stem is visible.
  function marked(passage,words){
    let html=esc(passage).replace(/\n+/g,'<br>');
    const stems=[...new Set(words.map(w=>w.form&&passage.includes(w.form)?w.form:w.ko.replace(/하다$|되다$|다$/,'')).filter(s=>s.length>1))].sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
    return stems.length?html.replace(new RegExp('(?:'+stems.join('|')+')','g'),'<mark>$&</mark>'):html;
  }

  /* ---------- conversation ---------- */
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  let listening=null;
  const hush=()=>{listening?.abort();listening=null};
  function talk(box){
    if(opened?.kind==='talk'){talkPage(box,opened);return}
    box.innerHTML=`<p class="ac-muted">选一个场景，用韩语聊。说错的地方会当场改给你看，结束后有总评。</p>
      <div class="ai-cards">${T.scenes.map(([id,name,brief])=>`<button type="button" class="ac-sheet" data-ai-act="scene" data-id="${id}"><b>${name}</b><span>${esc(brief.split('。')[0].replace(/^你是/,'对方是').replace('学生','你'))}</span></button>`).join('')}</div>
      <form class="ac-sheet ai-make" data-ai-form="scene"><label class="ai-wide">自己定场景<input name="scene" maxlength="120" placeholder="例如：向房东说明水管漏水"></label><button class="ac-btn">开始</button></form>
      <div class="ac-heading"><h2>聊过的对话</h2></div><div data-ai-list="talk"><p class="ac-muted">还没有对话。</p></div>`;
    fill('talk');
  }
  async function startTalk(title,scene){
    const t={id:newId('talk'),kind:'talk',title,system:T.partner(scene,T.level()),messages:[],turns:[]};
    keep(opened=t);draw();
    turn(t,'');
  }
  const talkEnd=()=>{const s=document.scrollingElement;s.scrollTop=s.scrollHeight};
  function turn(t,words){
    const id='talk:'+t.id;
    if(jobs.has(id))return;
    hush();
    t.waiting=words;t.draft='';
    // Phones allow speech only after a tap has started it once.
    try{if(t.voice!==false)speechSynthesis.speak(new SpeechSynthesisUtterance(''))}catch{}
    const messages=[...t.messages,{role:'user',content:words||'（对话开始，请你先开口。）'}];
    job(id,'对方正在回答',async signal=>{
      const go=clean=>Claude.run({system:t.system,messages:clean?withoutThinking(messages):messages,schema:T.talkSchema,effort:'low',maxTokens:8000,signal});
      let r;try{r=await go(t.stripped)}catch(e){if(e.kind!=='request'||t.stripped||!t.messages.length)throw e;t.stripped=true;r=await go(true)}
      t.messages=[...messages,{role:'assistant',content:r.message.content}];
      t.turns.push({me:words,...r.data});t.waiting='';
      return t;
    },(ok,e)=>{
      if(e){t.waiting='';t.draft||=words}
      if(opened===t&&activeTab==='claude'){
        draw();talkEnd();
        if(finePointer())root.querySelector('.ai-compose textarea')?.focus({preventScroll:true});
        if(ok&&t.voice!==false)say([['f',t.turns.at(-1).reply_ko]]);
      }else if(activeTab==='claude'&&view==='talk'&&!opened)fill('talk');
      return true;
    });
    if(opened===t){draw();talkEnd()}
  }
  function talkPage(box,t){
    const id='talk:'+t.id,busy=jobs.has(id);
    box.innerHTML=`<div class="ac-spread ai-back">${act('back','← 全部对话')}<div class="ac-flex">${act('voice',t.voice===false?'自动朗读：关':'自动朗读：开')}${t.turns.some(x=>x.me)&&!t.wrap&&!busy?act('wrap','结束并点评','ac-btn'):''}</div></div>
      <h2 class="ai-title">${esc(t.title)}</h2>
      <div class="ai-log">${t.turns.map((x,i)=>`${x.me?`<div class="ai-me"><p lang="ko">${esc(x.me)}</p>${x.fix?`<div class="ai-fix"><p>${speak(x.fix.corrected)}<span lang="ko">${esc(x.fix.corrected)}</span></p><small>${esc(x.fix.why)}</small></div>`:'<small class="ai-ok">✓ 说得对</small>'}</div>`:''}
        <div class="ai-reply"><p>${speak(x.reply_ko)} <span lang="ko">${esc(x.reply_ko)}</span></p><details><summary>翻译</summary><p>${esc(x.reply_zh)}</p></details>${i===t.turns.length-1&&!t.wrap?`<details><summary>不知道怎么接？</summary><p lang="ko">${esc(x.hint_ko)}</p></details>`:''}</div>`).join('')}
        ${busy?`${t.waiting?`<div class="ai-me"><p lang="ko">${esc(t.waiting)}</p></div>`:''}<div class="ai-reply ac-spread">${wait(esc(jobs.get(id).label))}${act('stop','停止','ac-link',`data-id="${esc(id)}"`)}</div>`:''}${busy?'':trouble(failures.get(id))}${!busy&&!t.turns.length?act('restart','重新开始','ac-btn'):''}
        ${t.wrap?wrapBlock(t.wrap):''}</div>
      ${t.wrap?'':`<form class="ai-compose" data-ai-form="talk"><div>${Speech?`<button type="button" class="ac-btn" data-ai-act="mic" aria-pressed="false" ${busy?'disabled':''}>说话</button>`:''}
        <textarea rows="1" lang="ko" placeholder="${Speech?'点「说话」或直接输入':'输入韩语，也可以用键盘上的听写'}" aria-label="用韩语回答" autocapitalize="off" autocomplete="off" spellcheck="false" ${busy?'disabled':''}>${esc(t.draft||'')}</textarea><button class="ac-btn solid" aria-label="发送" ${busy?'disabled':''}>${icon('arrow')}</button></div>
        ${Speech?'<small class="ac-muted">说话时，浏览器会把声音送到它自己的识别服务。</small>':''}</form>`}`;
  }
  const wrapBlock=w=>`<div class="ai-reply ai-wrap"><h4>点评</h4><p>${esc(w.summary)}</p>${w.good.length?`<h4>说得好的地方</h4><ul>${w.good.map(x=>'<li>'+Claude.render(x).replace(/^<p>|<\/p>$/g,'')+'</li>').join('')}</ul>`:''}
    ${w.fixes.length?`<h4>最该改的</h4>${w.fixes.map(f=>`<div class="ai-change"><p lang="ko"><s>${esc(f.original)}</s></p><p>${speak(f.corrected)}<span lang="ko">${esc(f.corrected)}</span></p><small>${esc(f.why)}</small></div>`).join('')}`:''}
    ${w.expressions.length?`<h4>这个场景好用的说法</h4>${w.expressions.map(x=>`<div class="ai-example">${speak(x.ko)}<p><span lang="ko">${esc(x.ko)}</span><small>${esc(x.zh)}</small></p></div>`).join('')}`:''}<h4>下次</h4><p>${esc(w.next)}</p></div>`;
  function wrap(t){
    const id='talk:'+t.id;
    hush();
    job(id,'正在写点评',async signal=>{
      const messages=[...t.messages,{role:'user',content:T.wrapPrompt}];
      const r=await Claude.run({system:t.system,messages:withoutThinking(messages),schema:T.wrapSchema,signal});
      t.wrap=r.data;return t;
    },()=>{
      if(opened!==t||activeTab!=='claude')return false;
      draw();talkEnd();return true;
    },'AI 老师 → 对话');
    draw();talkEnd();
  }
  function mic(b){
    if(listening){const own=listening.button===b;hush();if(own)return}
    const t=opened,input=b.parentElement.querySelector('textarea'),before=input.value;
    KoreanAudio.stop();
    const r=listening=new Speech();r.button=b;r.lang='ko-KR';r.interimResults=true;r.continuous=false;
    const over=()=>{if(listening===r)listening=null;b.setAttribute('aria-pressed','false');b.textContent='说话'};
    r.onresult=e=>{if(listening!==r)return;input.value=t.draft=(before+' '+Array.from(e.results,x=>x[0].transcript).join('')).trim();fit(input)};
    r.onend=over;
    r.onerror=e=>{over();if(!['aborted','no-speech'].includes(e.error))showTinyNotice(e.error==='not-allowed'?'没有麦克风权限。可以改用键盘上的听写。':'这个浏览器的语音识别暂时用不了，可以改用键盘上的听写。')};
    try{r.start();b.setAttribute('aria-pressed','true');b.textContent='听着…'}catch{over()}
  }
  const fit=input=>{input.style.height='auto';input.style.height=Math.min(input.scrollHeight+2,150)+'px'};

  /* ---------- photos ---------- */
  function photoView(box){
    if(opened?.kind==='page'){box.innerHTML=pageView(opened);return}
    const id='page',e=failures.get(id);
    box.innerHTML=`${progress(id)}${trouble(e)}
      <label class="ac-sheet ai-drop"><input type="file" accept="image/*" multiple hidden data-ai-file="page" ${jobs.has(id)?'disabled':''}><b>拍一页课本、讲义或笔记</b><span>自动整理生词和语法，生词可以一键收进词包。最多一次 4 张。</span></label>
      <p class="ac-muted">照片只发给 Claude 处理，本应用不保存原图。手写作文请到「写作」页点「手写自评」，再拍照批改。</p>
      <div class="ac-heading"><h2>整理过的页面</h2></div><div data-ai-list="page"><p class="ac-muted">还没有。</p></div>`;
    fill('page');
  }
  function readPage(files){
    job('page','照片整理',async(signal,stage)=>{
      const photos=[];for(const f of [...files].slice(0,4))photos.push(await Claude.photo(f));
      stage('正在读照片里的内容');
      const r=await Claude.run({system:T.reader,messages:[{role:'user',content:[...photos,{type:'text',text:'请整理'+(photos.length>1?'这 '+photos.length+' 张照片':'这张照片')+'。学生现在的水平：'+T.level()+'。'}]}],schema:T.pageSchema,signal,onSize:n=>stage('正在整理，已写 '+n+' 字')});
      return {id:newId('page'),kind:'page',...r.data};
    },showNew('photo'),'AI 老师 → 拍课本');
    draw();
  }
  const pageView=p=>`<div class="ac-spread ai-back">${act('back','← 全部页面')}<span class="ac-muted">${when(p.at)}</span></div>
    <article class="ac-sheet ex-box"><h2>${esc(p.title)}</h2><p>${esc(p.summary)}</p>${p.unreadable?`<p class="ac-muted">看不清：${esc(p.unreadable)}</p>`:''}
      ${p.words.length?`<h3>生词 · ${p.words.length}</h3>${wordsBlock(p.words)}`:''}</article>
    ${p.grammar.length?`<article class="ac-sheet ex-box"><h3>语法</h3>${p.grammar.map((g,i)=>`<div class="ai-grammar"><p><b lang="ko">${esc(g.pattern)}</b> ${esc(g.zh)}</p><div class="ai-example">${speak(g.example_ko)}<p><span lang="ko">${esc(g.example_ko)}</span><small>${esc(g.example_zh)}</small></p></div>${button('讲透这个语法',()=>about.grammar({id:'page:'+p.id+':'+i,pattern:g.pattern,zh:g.zh,examples:[{ko:g.example_ko,zh:g.example_zh}]}))}</div>`).join('')}</article>`:''}
    ${p.tips.length?`<article class="ac-sheet ex-box"><h3>提示</h3><ul class="ai-tips">${p.tips.map(t=>'<li>'+Claude.render(t).replace(/^<p>|<\/p>$/g,'')+'</li>').join('')}</ul></article>`:''}`;

  /* ---------- progress report ---------- */
  const go={
    words(){$('study-deck-select').value='due';switchTab('study');buildStudyQueue()},
    weak(){openView('practice')},
    grammar(){drillMode='cloze';$('drill-mistake-only').checked=T.grammarMisses(1).length>0;currentQ=null;switchTab('drill')},
    reading(){drillMode='topik_read';$('drill-mistake-only').checked=readingMistakeCount()>0;currentQ=null;switchTab('drill')},
    listening(){switchTab('listening')},writing(){switchTab('writing')},talk(){openView('talk')},exam(){switchTab('exam')}
  };
  async function reportView(box){
    const id='report';
    box.innerHTML=`${progress(id)}${trouble(failures.get(id))}<div class="ac-sheet ai-make"><p>读取这台设备上的学习记录，找出最影响分数的弱点，排一周计划。</p>${act('report','开始诊断','ac-btn solid',jobs.has(id)?'disabled':'')}</div><div data-ai-report></div>`;
    const [last]=await L.list('report'),slot=box.querySelector('[data-ai-report]');
    if(!last||!slot)return;
    slot.innerHTML=`<article class="ac-sheet ex-box"><p class="ac-muted">${when(last.at)}</p><h2>${esc(last.headline)}</h2>
      ${last.strengths.length?`<h3>做得好的</h3><ul class="ai-tips">${last.strengths.map(s=>'<li>'+esc(s)+'</li>').join('')}</ul>`:''}
      ${last.weaknesses.length?`<h3>先补这些</h3>${last.weaknesses.map(w=>`<div class="ai-weak"><b>${esc(w.title)}</b><small>${esc(w.evidence)}</small><p>${esc(w.advice)}</p>${go[w.place]?act('go',T.places[w.place]+' '+icon('next'),'ac-link',`data-place="${w.place}"`):''}</div>`).join('')}`:''}
      <h3>这一周</h3><div class="ai-week">${last.plan.map(d=>`<div><b>${esc(d.day)}</b><ul>${d.tasks.map(t=>'<li>'+esc(t)+'</li>').join('')}</ul></div>`).join('')}</div>
      ${last.missing?`<p class="ac-muted">还缺的数据：${esc(last.missing)}</p>`:''}</article>`;
  }
  function makeReport(){
    job('report','诊断',async(signal,stage)=>{
      const r=await Claude.run({system:T.coach,messages:[{role:'user',content:T.report()}],schema:T.reportSchema,effort:'high',signal,onSize:n=>stage('正在写诊断，已写 '+n+' 字')});
      return {id:newId('report'),kind:'report',...r.data};
    },()=>{if(activeTab!=='claude'||view!=='report')return false;draw();return true},'AI 老师 → 诊断');
    draw();
  }

  /* ---------- essays, shown inside the 写作 page ---------- */
  const essays=new Map();
  // Draws nothing until the saved result is read, then fills its own box.
  function essay(ctx){
    essays.set(ctx.id,ctx);
    if(essays.size>80)essays.delete(essays.keys().next().value);
    queueMicrotask(()=>fillEssay(ctx.id));
    return `<section class="ai-essay" data-ai-essay="${esc(ctx.id)}"></section>`;
  }
  async function fillEssay(id){
    const ctx=essays.get(id),saved=await L.get('essay:'+id),task='essay:'+id;
    for(const box of document.querySelectorAll(`[data-ai-essay="${CSS.escape(id)}"]`)){
      const empty=!ctx.answers.some(a=>a.trim());
      box.innerHTML=`<h3>Claude 批改</h3>${progress(task)}${trouble(failures.get(task))}
        ${saved?essayResult(ctx,saved):''}
        ${jobs.has(task)?'':`<div class="ac-flex">${empty?'':act('grade',saved?'重新批改':'批改并打分',saved?'ac-link':'ac-btn solid',`data-id="${esc(id)}"`)}
          ${empty?`<label class="${saved?'ac-link':'ac-btn solid'}"><input type="file" accept="image/*" multiple hidden data-ai-file="essay" data-id="${esc(id)}">${saved?'重新拍照批改':'拍手写稿批改'}</label>`:''}</div>
          ${saved?'':`<p class="wr-muted">${ctx.q>52?'按官方评分项打分，由两次独立评分取平均，并逐句改错。':'逐空打分，说明能不能得分。'}分数是模拟，不代表官方成绩。</p>`}`}`;
    }
  }
  function grade(id,files){
    const ctx=essays.get(id),{q}=ctx;
    if(!Claude.ready()){setupSheet(()=>{sheet.close();grade(id,files)});return}
    job('essay:'+id,'第 '+q+' 题批改',async(signal,stage)=>{
      const photos=[];for(const f of [...(files||[])].slice(0,4))photos.push(await Claude.photo(f));
      const prompt=T.essayPrompt({...ctx,photo:photos.length>0}),content=photos.length?[...photos,{type:'text',text:prompt}]:prompt;
      stage('正在读你的作答');
      const ask=schema=>({system:T.examiner,messages:[{role:'user',content}],schema,effort:'high',signal});
      const first=Claude.run({...ask(T.gradeSchema),onSize:n=>stage('正在写讲评，已写 '+n+' 字')});
      // Real papers are marked by two people. The second marking never sees the first.
      const second=q>52?Claude.run(ask(T.secondSchema)).catch(e=>{if(e.kind==='stopped')throw e;return null}):null;
      const [a,b]=await Promise.all([first,second]);
      const data=T.settleGrade(q,a.data,ctx.answers);
      if(photos.length&&!data.transcript.trim())throw new Claude.Problem('没有在照片里认出韩文作答，请拍清楚一点再试。','photo');
      return {id:'essay:'+id,kind:'essay',q,title:ctx.title,...data,second:b?T.settleScores(q,b.data.scores):null,note:b?.data.note||''};
    },()=>{fillEssay(id);return !!document.querySelector(`[data-ai-essay="${CSS.escape(id)}"]`)&&activeTab==='writing'},'写作 → 记录');
    fillEssay(id);
  }
  const average=(a,b)=>b?Math.round((a.points+b.points)/2):a.points;
  function essayResult(ctx,r){
    const finals=r.scores.map((s,i)=>average(s,r.second?.[i])),total=finals.reduce((a,b)=>a+b,0),max=r.scores.reduce((a,s)=>a+s.max,0);
    const one=r.scores.reduce((a,s)=>a+s.points,0),two=r.second?.reduce((a,s)=>a+s.points,0);
    let html=esc(r.source);
    r.fixes.forEach((f,i)=>{html=html.replace(esc(f.original),()=>`<mark>${esc(f.original)}<sup>${i+1}</sup></mark>`)});
    return `<div class="ai-score"><strong>${total}</strong><span>/ ${max}</span><small>${r.second?`两次评分 ${one} 和 ${two}${Math.abs(one-two)>max*.15?'，差距较大，请以讲评为主':''}`:'模拟评分'} · ${when(r.at)}</small></div>
      <div class="ai-rubric">${r.scores.map((s,i)=>`<div><p><b>${s.name}</b><span>${finals[i]} / ${s.max}</span></p><div class="ac-meter"><div style="width:${100*finals[i]/s.max}%"></div></div><small>${esc(s.reason)}</small></div>`).join('')}</div>
      <p>${esc(r.overall)}</p>${r.note?`<p class="wr-muted">第二位评分：${esc(r.note)}</p>`:''}
      ${r.priorities.length?`<h4>下次先改这几点</h4><ol>${r.priorities.map(p=>`<li><b>${esc(p.title)}</b> ${esc(p.how)}</li>`).join('')}</ol>`:''}
      <h4>${r.transcript?'从照片认出的原文':'逐句改错'} · ${r.fixes.length} 处</h4>
      ${r.transcript||r.fixes.length?`<div class="ai-marked" lang="ko">${html.replace(/\n/g,'<br>')}</div>`:''}
      ${r.fixes.length?r.fixes.map((f,i)=>`<div class="ai-change"><p><sup>${i+1}</sup> <s lang="ko">${esc(f.original)}</s> → <b lang="ko">${esc(f.corrected)}</b> <span class="cr-tag">${esc(f.type)}</span></p><small>${esc(f.why)}</small></div>`).join(''):'<p class="wr-muted">没有发现明确的错误。</p>'}
      ${r.upgrades.length?`<details><summary>可以写得更高级 · ${r.upgrades.length}</summary>${r.upgrades.map(u=>`<div class="ai-change"><p lang="ko">${esc(u.from)} → <b>${esc(u.to)}</b></p><small>${esc(u.why)}</small></div>`).join('')}</details>`:''}
      ${r.strengths.length?`<details><summary>写得好的地方</summary><ul class="ai-tips">${r.strengths.map(s=>'<li>'+esc(s)+'</li>').join('')}</ul></details>`:''}
      <details><summary>保留你观点的高分版本</summary><p lang="ko" class="ai-rewrite">${esc(r.rewrite).replace(/\n/g,'<br>')}</p>${speak(r.rewrite,'▶ 听一遍')}</details>
      <div class="ac-flex">${ctx.adopt&&(!r.transcript||ctx.paper)?act('adopt','填入自评分','ac-btn',`data-id="${esc(ctx.id)}"`):''}${button('继续问',()=>({ref:'essay:'+ctx.id+':'+r.at,title:'第 '+ctx.q+' 题',question:'这篇怎样才能多拿 5 分',quick:['第一段怎么改','给我几个书面语句型','出一道类似的题'],context:`<题目>\n${ctx.task}\n</题目>\n<我的作答>\n${r.source}\n</我的作答>\n<批改结果>\n${total}/${max} 分。${r.overall}\n${r.fixes.map(f=>f.original+' → '+f.corrected+'：'+f.why).join('\n')}\n</批改结果>`}))}</div>`;
  }

  /* ---------- lists of saved work ---------- */
  const rowOf={
    set:s=>({title:(T.kinds[s.type]?.[0]?T.kinds[s.type][0]+' · ':'短文 · ')+s.title,detail:s.items.length?`${s.picks.filter(Number.isInteger).length} / ${s.items.length} 题${s.picks.filter(Number.isInteger).length===s.items.length?' · 答对 '+tally(s.items,s.picks):''}`:'短文'}),
    talk:t=>({title:t.title,detail:t.turns.filter(x=>x.me).length+' 轮'+(t.wrap?' · 已总评':'')}),
    page:p=>({title:p.title,detail:p.words.length+' 个词 · '+p.grammar.length+' 个语法'}),
    chat:x=>({title:x.title,detail:x.messages.filter(m=>m.role==='user'&&!(Array.isArray(m.content)&&m.content.some(b=>b.type==='tool_result'))).length+' 个问题'})
  };
  // Fills the list on the page, if that page is still open when the items have been read.
  const listed={};
  async function fill(kind){
    const rows=await L.list(kind),slot=root.querySelector(`[data-ai-list="${kind}"]`);
    if(!slot)return;
    slot.dataset.empty||=slot.innerHTML;
    if(!rows.length){slot.innerHTML=slot.dataset.empty;return}
    const n=listed[kind]||=40;
    slot.innerHTML=`<div class="ac-sheet ai-list">${rows.slice(0,n).map(x=>{const {title,detail}=rowOf[kind](x);return `<div><button type="button" data-ai-act="open" data-id="${esc(x.id)}"><b>${esc(title)}</b><small>${detail} · ${when(x.at)}</small></button>${act('delete','删除','ac-link',`data-id="${esc(x.id)}"`)}</div>`}).join('')}</div>${rows.length>n?act('more-rows',`继续显示 · 还有 ${rows.length-n} 条`,'ac-btn cr-more',`data-kind="${kind}"`):''}`;
  }

  /* ---------- connection and settings ---------- */
  function setup(box,after){
    const c=Claude.config(),{usd,calls}=Claude.spent();
    box.innerHTML=`<div class="ai-setup">${c.key?`<p><b>已连接</b> · 本机保存的 key 以 ${esc(c.key.slice(-4))} 结尾</p>`:`
        <p>AI 老师用你自己的 Claude API 额度。Max、Ultra 套餐每月自带额度，和聊天用量分开算，月底不累积。</p>
        <ol><li>用浏览器打开 <a href="https://claude.ai/settings/billing" target="_blank" rel="noopener noreferrer">claude.ai 的 Billing 设置 ↗</a>，在 API credits 里关联一个 Console 组织，领取额度。只能关联一个，选定后自己改不了。</li>
        <li>到 <a href="https://platform.claude.com/keys/api-keys" target="_blank" rel="noopener noreferrer">Console 的 API keys ↗</a> 新建一个 key，只给这个应用用。</li><li>复制 key，粘贴到下面。</li></ol>`}
      <form data-ai-form="key"><label>${c.key?'换一个 key':'API key'}<input name="key" type="password" placeholder="sk-ant-…" autocomplete="off" autocapitalize="off" spellcheck="false"></label><button class="ac-btn solid">${c.key?'更换':'连接'}</button></form>
      <p class="ai-status" role="status"></p>
      <ul class="ac-muted"><li>key 只存在这台设备的浏览器里，不进 JSON 备份、同步码和云同步。每台设备要各填一次。</li>
        <li>能打开这台设备浏览器的人就能用它。别在公用电脑上填，丢失设备时到 Console 删掉这个 key。</li>
        <li>你点 AI 按钮时，题目、你的作答或照片，以及一份学习概况会直接发给 Anthropic，按 API 条款保留最多 30 天。</li></ul>
      ${c.key?`<form data-ai-form="options"><label>模型<select name="model">${Object.entries(Claude.models).map(([id,m])=>`<option value="${id}" ${id===c.model?'selected':''}>${m.name} · ${m.note}</option>`).join('')}</select></label>
        <label>讲解深度<select name="effort">${Object.entries(depth).map(([id,n])=>`<option value="${id}" ${id===c.effort?'selected':''}>${n}</option>`).join('')}</select></label>
        <label>每月上限（美元，0 为不限）<input name="limit" type="number" min="0" step="1" inputmode="numeric" value="${c.limit}"></label>
        <label class="ai-check"><input name="profile" type="checkbox" ${c.profile?'checked':''}> 提问时附上学习概况（阶段、薄弱词、错题）</label></form>
        <p>本月在这台设备上约用了 <b>${Claude.money(usd)}</b>，共 ${calls} 次请求。这是按公开价格估算的，准确数字看 <a href="https://platform.claude.com/spending/cost" target="_blank" rel="noopener noreferrer">Console ↗</a>。</p>
        <div class="ac-flex">${act('forget','从本机移除 key')}${act('wipe','清空 AI 内容')}</div>`:''}</div>`;
    const status=box.querySelector('.ai-status');
    box.querySelector('[data-ai-form=key]').onsubmit=async e=>{
      e.preventDefault();e.stopPropagation();
      const field=e.target.key,submit=e.target.querySelector('button'),{key,error}=Claude.checkKey(field.value);
      if(error){status.textContent=error;return}
      submit.disabled=true;status.textContent='正在检查…';
      try{
        const model=await Claude.check(key),other=model!==Claude.config().model;
        const kept=Claude.configure({key,model});field.value='';
        showTinyNotice(!kept?'已连接。浏览器不允许保存，关闭页面后要重新填。':other?'已连接。这个 key 用不了原来的模型，已换成 '+Claude.models[model].name:'已连接 Claude');
        if(after)after();else setup(box);
      }catch(x){status.textContent=x.message+(x.detail&&x.kind!=='network'?'（'+clip(x.detail,120)+'）':'')}
      submit.disabled=false;
    };
    const options=box.querySelector('[data-ai-form=options]');
    if(options){
      options.onsubmit=e=>e.preventDefault();
      options.onchange=()=>{const f=options.elements;Claude.configure({model:f.model.value,effort:f.effort.value,limit:Math.max(0,Number(f.limit.value)||0),profile:f.profile.checked});showTinyNotice('已保存')};
    }
  }

  /* ---------- the tab ---------- */
  const views={ask:'问老师',talk:'对话',practice:'练习',photo:'拍课本',report:'诊断',setup:'设置'};
  // The conversation on the first page. Null means a new one.
  let desk=null;
  function askView(box){
    box.innerHTML='<div class="ac-sheet ai-desk"></div><div class="ac-heading"><h2>以前问过的</h2><button type="button" class="ac-link" data-ai-act="new-chat">新的提问</button></div><div data-ai-list="chat"><p class="ac-muted">还没有。单词、语法、阅读和错题旁边的 '+spark+' 也会存在这里。</p></div>';
    desk||=conversation({starter:true,quick:['我最近哪里最弱，先补什么','用我记不牢的词考考我','帮我理清 -는데 的各种用法','出中译韩练习，逐句批改我','TOPIK 54 题怎么拿高分']});
    box.querySelector('.ai-desk').append(panel(desk).node);panel(desk).grow();
    fill('chat');
  }
  const spending=()=>{const {limit}=Claude.config();return '本月约 '+Claude.money(Claude.spent().usd)+(limit?' / $'+limit:'')};
  function draw(){
    if(!root)return;
    const ready=Claude.ready();
    const shown=ready?view:'setup';
    root.innerHTML=`<div class="ac-spread ai-top"><h2>AI 老师 <small>Claude</small></h2>${ready?act('setup',spending(),'ac-link','data-ai-spend'):''}</div>
      ${ready?`<div class="ai-tabs" role="group" aria-label="AI 老师功能">${Object.entries(views).map(([id,n])=>`<button type="button" data-ai-act="view" data-view="${id}" aria-pressed="${shown===id}">${n}</button>`).join('')}</div>`:''}<div class="ai-body"></div>`;
    const box=root.querySelector('.ai-body');
    ({ask:askView,talk,practice,photo:photoView,report:reportView,setup:b=>{const s=document.createElement('div');s.className='ac-sheet ex-box';b.append(s);setup(s,ready?()=>draw():()=>{view='ask';draw()})}})[shown](box);
    const line=box.querySelector('[data-ai-form=talk] textarea');if(line?.value)fit(line);
  }
  function openView(name){
    view=name;opened=null;
    if(activeTab!=='claude')switchTab('claude');else{draw();window.scrollTo(0,0)}
  }
  function open(target){root=$('panel-claude');if(target&&views[target]){view=target;opened=null}draw()}
  function leave(){hush()}

  function home(){
    if(!Claude.ready())return `<div class="ac-sheet ai-home"><span class="ac-tile message">${spark}</span><p><b>AI 老师</b><small>接入 Claude，批改作文、对话、按错题出题</small></p>${act('home-setup','连接 '+icon('next'))}</div>`;
    const n=storyWords().length;
    return `<div class="ac-sheet ai-home"><span class="ac-tile message">${spark}</span><p><b>AI 老师</b><small>${n>=4?'今天有 '+n+' 个薄弱词可以写成短文':'问问题、练对话、改作文'}</small></p><div class="ac-flex">${act('home-ask','提问')}${n>=4?act('home-story','练短文'):act('home-talk','练对话')}</div></div>`;
  }

  const actions={
    close:()=>sheet.close(),
    // Over a word window or a quiz the settings open in the sheet, where they can be seen.
    setup:()=>{if(sheet?.open)setupSheet();else openView('setup')},
    view:b=>{hush();KoreanAudio.stop();view=b.dataset.view;opened=null;draw()},
    back:()=>{hush();KoreanAudio.stop();opened=null;draw();window.scrollTo(0,0)},
    stop:b=>jobs.get(b.dataset.id)?.control.abort(),
    // A new question that was begun and left comes back before an empty one is offered.
    'new-chat':()=>{
      desk=[...panels.keys()].map(id=>shared.get(id)).find(c=>c&&c!==desk&&c.starter&&!c.messages.length&&!panels.get(c.id).blank())||null;
      draw();window.scrollTo(0,0);
    },
    async open(b){
      const x=await load(b.dataset.id);if(!x)return;
      hush();if(x.kind==='chat')desk=x;else opened=x;
      draw();window.scrollTo(0,0);
    },
    'more-rows':b=>{listed[b.dataset.kind]+=100;fill(b.dataset.kind)},
    async delete(b){
      if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='确定删除';setTimeout(()=>{if(b.isConnected){b.dataset.sure='';b.textContent='删除'}},3000);return}
      const id=b.dataset.id,kind=b.closest('[data-ai-list]').dataset.aiList,here=desk?.id===id;
      await forget(id);
      if(here)draw();else fill(kind);
    },
    star(b){
      const id=b.dataset.word,w=allWords().find(x=>x.id===id);
      toggleStar(id);refreshOffer(b);refreshBelow(id);
      if(w)showTinyNotice((getProg(id).starred?'已收藏：':'已取消收藏：')+w.ko+'（'+clip(w.zh,20)+'）');
    },
    async 'save-word'(b){b.disabled=true;const w=offers.get(+b.dataset.from)?.[+b.dataset.i];if(w&&await saveWords([w]))showTinyNotice('已收进自建词包：'+w.ko);refreshOffer(b)},
    async 'save-all'(b){b.disabled=true;const n=await saveWords(offers.get(+b.dataset.from)||[]);showTinyNotice('已收进自建词包 · '+n+' 个词');refreshOffer(b)},
    'make-story':()=>{const words=storyWords();if(words.length>3)start('set:story','短文',(signal,stage)=>makeStory(words,signal,stage))},
    'make-set':b=>{
      const kind=b.dataset.kind;
      const focus=kind==='grammar'?'学生答错过这些语法点，请优先考它们：\n'+T.grammarMisses(8).map(x=>x.g.pattern+'：'+x.g.zh).join('\n'):'学生水平：'+T.level()+'。还在入门或初级时，题干只用初级词汇和语法，写一两句短句。\n学生记不牢这些词，请围绕它们出题：\n'+storyWords().map(T.gloss).join('\n');
      start('set:'+kind,T.kinds[kind][1],(signal,stage)=>makeSet(kind,5,focus,signal,stage));
    },
    pick(b){
      const [scope,i]=b.dataset.scope.split('|');
      if(scope!=='set'||opened?.kind!=='set')return;
      opened.picks[+i]=+b.dataset.n;save(opened,false);
      const y=scrollY;draw();window.scrollTo(0,y);
    },
    redo:()=>{opened.picks=[];save(opened,false);draw();window.scrollTo(0,0)},
    listen:b=>{const q=opened.items[+b.dataset.q];say(q.lines.map(l=>[l.speaker,l.text]))},
    scene:b=>{const [,name,brief]=T.scenes.find(s=>s[0]===b.dataset.id);startTalk(name,brief)},
    voice:b=>{opened.voice=opened.voice===false;KoreanAudio.stop();if(opened.turns.length)save(opened,false);b.textContent=opened.voice?'自动朗读：开':'自动朗读：关'},
    restart:()=>turn(opened,''),
    wrap:()=>wrap(opened),mic,
    report:makeReport,
    go:b=>go[b.dataset.place]?.(),
    grade:b=>grade(b.dataset.id),
    adopt(b){const ctx=essays.get(b.dataset.id);L.get('essay:'+b.dataset.id).then(r=>r&&ctx.adopt(r.scores.map((s,i)=>average(s,r.second?.[i]))))},
    forget:()=>{if(confirm('从这台设备移除 API key？AI 内容和学习记录都会保留。')){Claude.configure({key:''});if(sheet?.open)sheet.close();view='setup';draw()}},
    wipe:async()=>{if(confirm('删除这台设备上的全部 AI 对话、批改、练习和诊断？学习记录不受影响。')){const ok=await wipe();draw();showTinyNotice(ok?'已清空 AI 内容':'没有清空成功，请重新打开应用再试')}},
    'home-setup':()=>openView('setup'),'home-ask':()=>openView('ask'),'home-talk':()=>openView('talk'),
    'home-story':()=>{openView('practice');actions['make-story']()}
  };
  function refreshOffer(b){const box=b.closest('[data-ai-offer]');if(box)box.innerHTML=wordRows(offers.get(+box.dataset.aiOffer),+box.dataset.aiOffer)}
  function click(e){
    const q=e.target.closest?.('[data-ai-ask]');
    if(q){e.preventDefault();e.stopPropagation();const made=makers.get(+q.dataset.aiAsk)?.();if(made)ask(made);return}
    const b=e.target.closest?.('[data-ai-act]');
    if(b&&!b.disabled)actions[b.dataset.aiAct]?.(b);
  }
  function init(){
    root=$('panel-claude');
    // The question buttons sit inside cards that have click handlers of their own, so they are read first.
    document.addEventListener('click',e=>{if(e.target.closest?.('[data-ai-ask]'))click(e)},true);
    document.addEventListener('click',e=>{if(!e.target.closest?.('[data-ai-ask]'))click(e)});
    document.addEventListener('hanteum:claude',()=>{const el=root.querySelector('[data-ai-spend]');if(el)el.textContent=spending()});
    document.addEventListener('submit',e=>{
      const kind=e.target.dataset?.aiForm;if(!kind)return;
      e.preventDefault();
      if(kind==='set'){const type=e.target.kind.value,count=+e.target.count.value;start('set:'+type,T.kinds[type][1],(signal,stage)=>makeSet(type,count,'',signal,stage))}
      if(kind==='scene'){const s=e.target.scene.value.trim();if(s)startTalk(clip(s,20),s)}
      if(kind==='talk'){const words=e.target.querySelector('textarea').value.trim();hush();if(words&&opened?.kind==='talk'){KoreanAudio.stop();turn(opened,words)}}
    });
    document.addEventListener('input',e=>{if(opened?.kind==='talk'&&e.target.matches?.('[data-ai-form=talk] textarea')){opened.draft=e.target.value;fit(e.target)}});
    document.addEventListener('keydown',e=>{if(e.target.matches?.('[data-ai-form=talk] textarea')&&sends(e)){e.preventDefault();e.target.form.requestSubmit()}});
    // The system takes the screen lock back whenever the app is left.
    document.addEventListener('visibilitychange',()=>{if(!document.hidden){awake=null;stayAwake()}});
    document.addEventListener('change',e=>{
      const kind=e.target.dataset?.aiFile;if(!kind||!e.target.files?.length)return;
      if(kind==='page')readPage(e.target.files);
      if(kind==='essay')grade(e.target.dataset.id,[...e.target.files]);
    });
    document.addEventListener('hanteum:claude-chat',e=>{if(activeTab==='claude')fill('chat')});
  }
  return {init,open,leave,home,button,ask,about,essay,openView};
})();
