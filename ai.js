// The AI side of the app, seen from the pages. Everything here is inert until the owner
// opens the account on this device: visitors to the public site see no AI.
//
// The account is in ai-lock.js: one password and one passkey open the keys, which are
// stored only encrypted. ai-openai.js sends the OpenAI key to OpenAI, ai-claude.js sends
// the Claude key to Anthropic, and nobody else gets either. There is no server of our own.
window.AI=(()=>{
  'use strict';
  const H=window.PhoneAI,L=window.AiLock,T=window.AiTeach,{OpenAI,MODELS}=window.AiOpenAI,{Claude}=window.AiClaude,NOTES='hanteum_ai',SPEND='hanteum_ai_spend';
  const fault=(code,extra)=>Object.assign(Error(code),{code},extra);
  const name9=()=>[...crypto.getRandomValues(new Uint8Array(9))].map(x=>'abcdefghijklmnopqrstuvwxyz234567'[x%32]).join('')+Date.now().toString(36);
  const pause=ms=>new Promise(ok=>setTimeout(ok,ms));
  // Never inside a frame: another site could lay its own page over the password field.
  const possible=window.top===window.self&&!!(window.crypto?.subtle&&window.indexedDB);
  const read=k=>{try{const x=JSON.parse(localStorage.getItem(k));return x&&typeof x==='object'&&!Array.isArray(x)?x:{};}catch{return {};}},write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};

  const messages={
    phone_model:'本项目未开放当前文字模型。请检查项目权限或在「文字模型」选择可用的型号。',
    phone_space:'这台设备不能保存密钥。请检查可用空间和浏览器的存储设置。',phone_changed:'这台设备的 AI 状态已改变。请重新打开。',phone_password:'本机密码不对，或保存的密钥已损坏。',phone_broken:'无法读取本机密钥。请重新设置本机 AI。',misread:'这一句 AI 读得不准，先用内置录音。',
    signin:'已经上锁，请重新登录。',no_key:'这个账户还没有 OpenAI 密钥，请先贴上。',bad_key:'这不像完整的密钥。请重新复制一次。',wrong_box:'这是另一家的密钥。OpenAI 的以 sk-proj- 开头，Claude 的以 sk-ant- 开头。',need_openai:'声音和录音只有 OpenAI 做得到。请先在「账户与用量」加入 OpenAI 密钥。',
    claude_key:'Anthropic 不接受这条 Claude 密钥。请核对有没有贴漏，或换一条。',claude_quota:'Claude 账户没有余额，请到 Anthropic Console 充值。',claude_cap:'已到你在 Anthropic Console 设定的用量上限。',claude_region:'Anthropic 不支持现在的地区或网络。',
    claude_denied:'这条 Claude 密钥没有权限。请到 Anthropic Console 查看。',claude_model:'这个账户无法使用所选 Claude 模型。请核对项目权限，或选择另一款文字模型。',claude_busy:'Claude 太忙，稍等一会再试。',claude_down:'连不上 Claude，稍后再试。若一直这样，可能是 Anthropic 不支持现在的网络或地区。',claude_lost:'和 Claude 的连线断了。再按一次会重新作答，断线前用掉的仍会收费。',
    claude_refused:'Claude 没有回答这个要求，请换个说法。',claude_cut:'Claude 的回答没有写完，请再试一次。',code:'登录码不完整。请在原来的设备重新复制一次。',
    openai_cap:'已到你在 OpenAI 设定的用量上限，请到 OpenAI 网站调高。',storage:'这台设备存不下新的 AI 记录。请到「记录」删除一些。',
    day_limit:'今天的估算用量已到你设的上限，明天自动恢复，也可以在「账户与用量」调高。',month_limit:'本月的估算用量已到上限，可以在「账户与用量」调高每日上限。',
    openai_region:'OpenAI 不支持现在的地区或网络。',openai_quota:'OpenAI 账户没有余额，请到 OpenAI 网站充值。',openai_key:'OpenAI 不接受这条密钥。请核对有没有贴漏，或换一条。',
    openai_model:'这个 OpenAI 账户或项目还不能使用选定的文字或语音模型。请到 OpenAI 的 Limits 查看。',openai_denied:'密钥的权限不够。请在 OpenAI 检查所选模型及功能的权限。',openai_verify:'OpenAI 要求先验证账户身份，请到 OpenAI 网站的 Settings → General 查看。',openai_busy:'OpenAI 太忙，稍等一会再试。',openai_down:'连不上 OpenAI，稍后再试。',
    openai_hidden:'OpenAI 拒绝了这次请求，但浏览器看不到原因。最常见是余额用完、到了你设的上限，或密钥没有这个模型的权限。请到 OpenAI 网站查看。',openai_gone:'这个回答已经过期，请再问一次。',
    openai_refused:'模型没有回答这个要求，请换个说法。',openai_cut:'回答没有写完，请再试一次。',openai_too_long:'内容太长，请缩短再试。',
    no_questions:'这次写的题都没有通过复核，请再试一次。',audio_type:'这个录音格式不支持。',unheard:'没有听清这一句。请靠近麦克风，在安静的地方照着原句再读一次。',no_text:'没有找到韩文。请贴上韩文原文，或换一张清楚的照片。',image_type:'只支持照片或截图。',not_found:'找不到这个记录。',
    vault_full:'记录已满，请删除一些旧记录。',voice_long:'对话已满 30 分钟，自动结束。',voice_idle:'一段时间没有声音，已自动结束。',
    offline:'网络断了。请检查网络。',mic_denied:'请在浏览器设置里允许使用麦克风。',mic_none:'找不到可用的麦克风。',stopped:'已停止。',server:'出了点问题，请再试一次。',
  };
  // lock.js brings sentences of its own.
  const say=e=>e instanceof L.LockError?e.message:messages[e?.code]||messages.server;

  // ---------- Storage on this device ----------
  const connections=new Map();
  const db=()=>{
    const scope=H.scope();
    if(connections.has(scope))return connections.get(scope);
    const forget=()=>connections.delete(scope);
    const p=new Promise((ok,no)=>{
      const r=indexedDB.open(scope==='legacy'?'hanteum-ai':'hanteum-ai-'+scope,1);
      r.onupgradeneeded=()=>{const d=r.result;for(const n of ['vault','slots'])if(!d.objectStoreNames.contains(n))d.createObjectStore(n);};
      // Safari drops the connection of an app that was in the background.
      r.onsuccess=()=>{r.result.onclose=forget;r.result.onversionchange=()=>{r.result.close();forget();};ok(r.result);};
      r.onerror=()=>{forget();no(r.error);};
    });
    connections.set(scope,p);return p;
  };
  async function store(name,mode,work,again=true){
    const scope=H.scope();
    try{
      const t=(await db()).transaction(name,mode),r=work(t.objectStore(name));
      return await new Promise((ok,no)=>{t.oncomplete=()=>ok(r?.result);t.onabort=()=>no(t.error||r?.error||Error('storage'));});
    }catch(e){
      if(again&&e?.name!=='QuotaExceededError'&&scope===H.scope()){connections.delete(scope);return store(name,mode,work,false);}
      throw fault('storage');
    }
  }
  const box=name=>({
    get:k=>store(name,'readonly',s=>s.get(k)),set:(k,v)=>store(name,'readwrite',s=>s.put(v,k)),
    del:k=>store(name,'readwrite',s=>s.delete(k)),keys:()=>store(name,'readonly',s=>s.getAllKeys()),clear:()=>store(name,'readwrite',s=>s.clear()),
  });
  const vault=box('vault'),slots=box('slots');

  // ---------- The account ----------
  const clean=k=>{k=String(k||'').replace(/\s/g,'');return /^sk-[A-Za-z0-9_-]{20,400}$/.test(k)?k:'';};
  const isClaude=k=>/^sk-ant-/.test(k);
  const mine=()=>{const k=H.active()?H.current():L.keys().openai;return k&&clean(k.key)&&!isClaude(k.key)?k:null;};
  const touch=()=>H.active()?H.touch():L.touch();
  const status=()=>H.active()?(H.check()?'open':'locked'):L.state();
  const second=()=>{const k=H.active()?H.current()?.claude:L.keys().claude;return k&&clean(k.key)&&isClaude(k.key)?k:null;};
  // Either key opens the written part. Sound needs the one of OpenAI.
  const has=teacher=>possible&&!!(teacher==='claude'?second():mine());
  const isOn=()=>has('gpt')||has('claude'),known=()=>possible&&status()!=='new';
  const listeners=new Set(),emit=()=>{for(const f of listeners)f();};
  L.watch(()=>{if(!H.active())emit();});
  H.watch(emit);
  const notesKey=()=>H.active()?'hanteum_'+H.scope():NOTES;
  // What this device has learnt about the key: the models it may use and how to ask them.
  const notes=()=>{const k=mine(),n=read(notesKey());return k&&n.at===k.at?n:{at:k?.at,models:[]};};
  const learn=x=>write(notesKey(),{...notes(),...x});
  let asking=null;
  function lookUp(){
    if(!has('gpt')||Date.now()-notes().seen<864e5)return;
    const scope=H.scope(),at=mine()?.at;
    asking||=client().list().then(models=>{
      if(scope===H.scope()&&at===mine()?.at)learn({models:models.filter(m=>/^gpt-/.test(m)),seen:Date.now()});
    },()=>{}).finally(()=>{asking=null;});
  }
  async function validate(value,signal,mini){
    const key=clean(value);
    if(!key)throw fault('bad_key');
    if(isClaude(key))throw fault('wrong_box');
    if(signal?.aborted)throw fault('stopped');
    let way='';
    const test=new OpenAI({key:()=>key,phoneMini:()=>mini,spend,online,pause,way:{get:()=>way,set:w=>{way=w;}}}),models=(await test.list(signal)).filter(m=>/^gpt-/.test(m));
    if(mini!==undefined&&models.length&&!models.includes(test.textModel()))throw fault('phone_model');
    await test.respond({kind:'check',effort:'low',max:25000,signal,input:[{role:'user',content:'Reply with the single word: ready'}]});
    if(signal?.aborted)throw fault('stopped');
    return {key,at:Date.now(),models,way};
  }
  async function setupPhone(pass,value,signal,mini=false,teacher='gpt',sonnet=false){
    if(!possible)throw fault('signin');
    let meta;
    await H.setup(pass,async()=>{
      const old=H.current()||{};
      if(teacher==='claude')return {...old,claude:await testClaude(value,signal,sonnet)};
      const {key,...other}=await validate(value,signal,mini);
      meta=other;return {...old,key,at:meta.at,mini};
    },signal);
    if(H.active())choose(teacher==='claude'?{sonnet}:{mini});
    if(meta&&H.active()&&H.current()?.at===meta.at)write(notesKey(),{...meta,wayAt:meta.at,seen:meta.at});
  }
  async function connect(value,signal,mini=false){
    if(H.active()||L.state()!=='open')throw fault('signin');
    const {key,at,models,way}=await validate(value,signal,mini||undefined);
    if(H.active()||L.state()!=='open')throw fault('signin');
    // Short, because the login code carries it.
    await L.change(keys=>{keys.openai={key,at};});
    write(notesKey(),{at,models,way,wayAt:at,seen:at});
    choose({mini});
  }

  /** The same for the key of Claude. */
  async function testClaude(value,signal,sonnet){
    const key=clean(value);
    if(!key)throw fault('bad_key');
    if(!isClaude(key))throw fault('wrong_box');
    if(signal?.aborted)throw fault('stopped');
    await new Claude({key:()=>key,sonnet,spend:purse('claude')}).respond({kind:'check',effort:'low',max:4000,signal,input:[{role:'user',content:'Reply with the single word: ready'}]});
    if(signal?.aborted)throw fault('stopped');
    return {key,at:Date.now()};
  }
  async function connectClaude(value,signal,sonnet=false){
    if(H.active()||L.state()!=='open')throw fault('signin');
    const claude=await testClaude(value,signal,sonnet);
    if(H.active()||L.state()!=='open')throw fault('signin');
    await L.change(keys=>{keys.claude=claude;});
    choose({sonnet});
  }
  const forget=teacher=>H.active()||!pair()?Promise.reject(fault('signin')):L.change(keys=>{delete keys[teacher==='claude'?'claude':'openai'];}).then(emit);
  async function editPhone(pass,teacher,value,signal,mini=false,sonnet=false){
    if(!H.active()||!H.check())throw fault('signin');
    await H.open(pass,signal);
    if(value!==null)return setupPhone(pass,value,signal,mini,teacher,sonnet);
    if(!pair())throw fault('signin');
    return H.setup(pass,async()=>{
      const {claude,...gpt}=H.current();
      return teacher==='claude'?gpt:{claude};
    },signal);
  }

  /** The login code. It also carries the settings of the cloud sync, inside the encryption. */
  async function loginCode(){
    if(H.active())throw fault('signin');
    const cfg=loadCloudCfg(),ready=isCloudConfigured(cfg)&&(cfg.provider!=='gist'||cfg.gistId),sync=ready?encodeCloudConfig(cfg):'';
    if((L.keys().sync||'')!==sync)await L.change(k=>{if(sync)k.sync=sync;else delete k.sync;});
    return {code:L.code(),sync:!!sync};
  }
  // The passkey sheet of Safari needs the tap itself, so nothing may be awaited before it.
  const join=(code,password)=>H.active()?Promise.reject(fault('signin')):L.join(code,password).then(async()=>{
    emit();
    const sync=L.keys().sync;
    if(!sync||isCloudConfigured(loadCloudCfg()))return '';
    try{saveCloudCfg(decodeCloudConfig(sync));return await syncWithCloud({silent:true})?'synced':'sync_failed';}catch{return 'sync_failed';}
  });

  // ---------- Money ----------
  const day=()=>{const d=new Date(),two=n=>String(n).padStart(2,'0');return [d.getFullYear(),two(d.getMonth()+1),two(d.getDate())].join('-');};
  // Stops a fault that runs on by itself, and a day that gets out of hand. Chosen by the owner.
  const LIMITS=[1,3,10,30,100,300],DAYS=10;
  const spend={
    totals(){
      const d=day(),all=read(SPEND),m=all[d.slice(0,7)]||{},limit=LIMITS.includes(all.limit)?all.limit:30;
      return {today:m.days?.[d]||0,month:m.total||0,dayLimit:limit,monthLimit:limit*DAYS,claudeMonth:m.claude||0,claudeEver:all.claude||0};
    },
    limit(n){if(LIMITS.includes(n))write(SPEND,{...read(SPEND),limit:n});},
    async open(){const t=spend.totals();if(t.today>=t.dayLimit)throw fault('day_limit');if(t.month>=t.monthLimit)throw fault('month_limit');},
    async add(kind,usd,from='gpt'){
      if(!(usd>0))return;
      const d=day(),id=d.slice(0,7),{limit,claude=0,...all}=read(SPEND),m=all[id]||{total:0,days:{}},extra=from==='claude'?usd:0;
      m.total+=usd;m.days[d]=(m.days[d]||0)+usd;if(extra)m.claude=(m.claude||0)+extra;all[id]=m;
      write(SPEND,{...Object.fromEntries(Object.entries(all).sort().slice(-3)),...(limit&&{limit}),...(claude+extra&&{claude:claude+extra})});
    },
  };
  const purse=from=>({open:spend.open,add:(kind,usd)=>spend.add(kind,usd,from)});

  const visible=()=>document.hidden?new Promise(ok=>{const f=()=>{if(!document.hidden){document.removeEventListener('visibilitychange',f);ok();}};document.addEventListener('visibilitychange',f);}):Promise.resolve();
  // Waits for the screen and for a network, as long as it takes.
  const online=async signal=>{
    await visible();
    if(navigator.onLine===false&&!signal?.aborted)await new Promise(ok=>{addEventListener('online',ok,{once:true});signal?.addEventListener('abort',ok,{once:true});});
  };
  // Bind all continuations (including network retries) to the profile and key
  // which started the request. A later switch cannot pay for the old work.
  function client(){
    const scope=H.scope(),at=mine()?.at,mini=choice().mini;
    const same=()=>scope===H.scope()&&mine()?.at===at;
    return new OpenAI({key:()=>same()?mine()?.key||'':'',spend,online,pause,touch,phoneMini:()=>mini,
      way:{get:()=>{const n=notes();return Date.now()-n.wayAt<864e5?n.way:'';},
        set:way=>{if(same())learn({way,wayAt:Date.now()});}}});
  }
  function removePhone(){
    if(!H.active())return;
    const scope=H.scope(),n=notesKey(),prefix='hanteum_ai_draft_'+scope+'_';
    H.drop();
    try{
      localStorage.removeItem(n);localStorage.removeItem(n+'_jobs');localStorage.removeItem(n+'_teacher');
      for(const k of Object.keys(sessionStorage))if(k.startsWith(prefix))sessionStorage.removeItem(k);
    }catch{}
    try{indexedDB.deleteDatabase('hanteum-ai-'+scope);}catch{}
  }

  function claudeClient(){
    const scope=H.scope(),at=second()?.at;
    return new Claude({sonnet:choice().sonnet,key:()=>scope===H.scope()&&second()?.at===at?second()?.key||'':'',spend:purse('claude'),online,touch});
  }

  // ---------- Two teachers ----------
  const NAMES={gpt:'GPT',claude:'Claude',auto:'智能分工'},CHOICE=()=>H.active()?notesKey()+'_teacher':'hanteum_ai_teacher';
  // Faults of one house that the other may not have. A stop or a broken line is the same for both.
  const SWITCH=/^(?:openai|claude)_(?:quota|busy|down)$/;
  const other=t=>t==='claude'?'gpt':'claude',pair=()=>has('gpt')&&has('claude');
  const choice=()=>{const x=read(CHOICE());return {
    mini:typeof x.mini==='boolean'?x.mini:H.active()&&H.current()?.mini===true,sonnet:x.sonnet===true,
    main:['gpt','claude'].includes(x.main)?x.main:'auto',both:x.both!==false,substitute:x.substitute!==false};};
  const choose=x=>{write(CHOICE(),{...choice(),...x});emit();};
  function main(kind){
    const pick=choice().main;
    const t=pick==='auto'?(['read','coach','debrief','why','essay','contrast'].includes(kind)?'claude':'gpt'):pick;
    return has(t)?t:other(t);
  }
  // Writing, solving without the key, and checking the explanations are separate.
  const seat=o=>!pair()?main():o.kind==='quiz_why'||o.kind==='quiz_check'&&o.turn===2?other(main()):main(o.kind);
  /** One request to one teacher, and to the other one when the first cannot answer.
   *  The owner wants Claude at full strength always, so a quick answer is a matter of GPT. */
  async function ask(o,{ai,claude,teacher,only=false,on=()=>{}}={}){
    const sound=o.input.some(m=>Array.isArray(m.content)&&m.content.some(c=>c.type==='input_audio'));
    if(sound&&!has('gpt'))throw fault('need_openai');
    const first=sound?'gpt':teacher||seat(o),run=t=>(t==='claude'?claude.respond({...o,effort:'max'}):ai.respond(o)).then(x=>({...x,teacher:t}));
    if(!has(first))throw fault('signin');
    try{return await run(first);}
    catch(e){
      const next=other(first);
      if(only||sound||!choice().substitute||o.kind.startsWith('quiz')||o.resume||o.signal?.aborted||!has(next)||!SWITCH.test(e.code))throw e;
      on({type:'switch',from:first,to:next,why:e.code});
      return run(next);
    }
  }

  // Keeps the screen on while something runs. The first request must follow a tap at once.
  let lock=null,holders=0;
  const grab=()=>{if(holders&&!lock&&!document.hidden)navigator.wakeLock?.request('screen').then(l=>{if(!holders)return l.release();lock=l;l.onrelease=()=>{lock=null;};},()=>{});};
  document.addEventListener('visibilitychange',grab);
  function stayAwake(){
    holders++;grab();
    let mine=true;
    return ()=>{if(!mine)return;mine=false;if(!--holders){lock?.release().catch(()=>{});lock=null;}};
  }

  // ---------- Records ----------
  const TYPES=['chat','sentence','essay','read','quiz','oral','coach','profile'];
  async function keep(id,type,title,data){
    const scope=H.scope();
    if(!TYPES.includes(type)||(id==='profile')!==(type==='profile'))throw fault('server');
    if(!(await vault.get(id))&&(await vault.keys()).length>=900)throw fault('vault_full');
    if(scope!==H.scope())throw fault('signin');
    await vault.set(id,{type,title:String(title||'').slice(0,120),at:Date.now(),data:JSON.parse(JSON.stringify(data??null))});
  }
  const about=async()=>String((await vault.get('profile').catch(()=>null))?.data?.text||'').slice(0,1500);
  const records={
    async list(){
      const ids=(await vault.keys()).filter(k=>k!=='profile'),all=await Promise.all(ids.map(async id=>({id,...await vault.get(id)})));
      return all.filter(x=>x.type).map(({id,type,title,at})=>({id,type,title,at})).sort((a,b)=>b.at-a.at);
    },
    async get(id){const x=await vault.get(id);if(!x)throw fault('not_found');return {id,...x};},
    set:keep,del:id=>vault.del(id),
  };

  // ---------- Work ----------
  // Each answer has an id at OpenAI. It is noted under the job and the exact question, so
  // that a job started again after a reload picks up what is already paid for.
  // OpenAI drops an answer some ten minutes after it is done, and long thought takes time before that.
  const FRESH=30*60000,digest=async x=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x))))].slice(0,12).map(b=>b.toString(16).padStart(2,'0')).join('');
  async function sweep(){for(const k of await slots.keys())if(!(Date.now()-(await slots.get(k))?.at<FRESH))await slots.del(k);}
  const slot=(job,o,one)=>{
    const scope=H.scope(),place=one?Promise.resolve(job+':'):digest([o.kind,o.turn||0,o.input]).then(h=>job+':'+h);
    return {get:async()=>{const k=await place;if(scope!==H.scope())return null;const x=await slots.get(k).catch(()=>null);return x&&Date.now()-x.at<FRESH?x:null;},
      set:async v=>{try{const k=await place;if(scope!==H.scope())return;v?await slots.set(k,{...v,at:Date.now()}):await slots.del(k);}catch{}}};
  };
  const clear=async job=>{for(const k of await slots.keys())if(k.startsWith(job+':'))await slots.del(k);};
  // The name of unfinished work, found again by what it is about.
  const pending={
    all:()=>Object.fromEntries(Object.entries(read(notesKey()+'_jobs')).filter(([,v])=>Date.now()-v.at<FRESH)),
    async name(data){const k=await digest([data.kind,data.lang,data.count,data.quick,data.teacher,data.context,data.images,data.image,data.sound]),all=pending.all();all[k]||={id:name9(),at:Date.now()};write(notesKey()+'_jobs',all);return all[k].id;},
    done(id){write(notesKey()+'_jobs',Object.fromEntries(Object.entries(pending.all()).filter(([,v])=>v.id!==id)));},
  };
  /** Runs one piece of work and returns its result. `on` hears {type:'text'|'step'|'again'}. */
  async function job(what,data,on=()=>{},signal){
    if(!isOn())throw fault('signin');
    const off=stayAwake(),scope=H.scope(),ai=client(),claude=claudeClient();
    let id=data.id;
    try{
      id||=what==='make'?await pending.name(data):name9();
      sweep().catch(()=>{});
      const more={signal,onLine:()=>on({type:'again'})},seats=new Set(),tool={pause:4000,respond:o=>scope!==H.scope()?Promise.reject(fault('signin')):ask({...more,...o,slot:slot(id,o,what==='talk')},{ai,claude,teacher:data.teacher,only:data.only,on}).then(x=>{seats.add(x.teacher);return x;})},b={...data,id,about:await about()};
      let r;
      if(what==='check')r=await check(on,signal,ai,claude);
      else if(what==='talk'){
        const {text,model,links}=await tool.respond({kind:b.kind,resume:!!b.resume,input:T.talk(b),effort:b.quick?'low':undefined,search:b.search?T.SOURCES:undefined,onText:text=>on({type:'text',text})});
        r={text,by:model,links,teacher:[...seats][0]};
      }else{
        const out=b.kind==='quiz'?await T.quiz(tool,b,signal,step=>on({type:'step',step})):await T.job(tool,b,signal);
        if(scope!==H.scope())throw fault('signin');
        out.teachers=[...seats];
        // What was read aloud is not kept, and a photo only becomes text.
        if(!['speech','scan'].includes(b.kind)&&!b.quiet)await keep(id,b.kind,b.title,b.kind==='quiz'?{...out,answers:[]}:{...(b.note&&typeof b.note==='object'?b.note:{}),result:out}).catch(()=>{});
        r={data:out};
      }
      if(scope!==H.scope())throw fault('signin');
      pending.done(id);clear(id).catch(()=>{});
      return {...r,id};
    }catch(e){
      // Broken off by the line or by the lock, it can go on later. Anything else is over.
      if(scope===H.scope()&&id&&!['offline','signin','openai_down','claude_down','claude_lost'].includes(e.code)){pending.done(id);clear(id).catch(()=>{});}
      throw e;
    }finally{off();}
  }
  /** One small call to everything the two keys are for. */
  async function check(on,signal,ai,claude){
    const {results}=has('gpt')?await ai.check(on,signal,await sample()):{results:[]};
    if(has('claude')&&!signal?.aborted){
      on({type:'step',step:'claude'});
      const t=Date.now(),schema={type:'object',additionalProperties:false,properties:{word:{type:'string'}},required:['word']};
      try{const x=await claude.respond({kind:'check',effort:'low',max:8000,signal,schema,input:[{role:'user',content:'Reply with the single word: ready'}]});results.push({name:'claude',model:x.model,ok:true,ms:Date.now()-t});}
      catch(e){results.push({name:'claude',model:claude.textModel(),ok:false,error:e.code||'server',ms:Date.now()-t});}
    }
    return {results};
  }
  // One of the app's own recordings, to try the dictation with.
  const sample=()=>fetch(KoreanAudio.url('한국어를 공부해요.')).then(r=>r.ok?r.blob():null).then(b=>b&&new Blob([b],{type:'audio/mpeg'})).catch(()=>null);
  /** A Korean text read aloud, as an MP3. ai-voice.js keeps it. */
  const aloud=o=>has('gpt')?client().read(o):Promise.reject(fault(isOn()?'need_openai':'signin'));
  async function hear(blob,lang,signal){
    if(!has('gpt'))throw fault(isOn()?'need_openai':'signin');
    const ai=client();
    for(let turn=0;;turn++){
      try{return await ai.transcribe(blob,T.HEARD[lang]||[],signal);}
      catch(e){if(turn>2||signal?.aborted||!['offline','openai_busy','openai_down'].includes(e.code))throw e;await online(signal);await pause(1200*(turn+1));}
    }
  }
  const voice=async start=>{if(!has('gpt'))throw fault(isOn()?'need_openai':'signin');return client().converse({...start,about:await about()});};

  if(possible)addEventListener('load',()=>{navigator.storage?.persist?.().catch(()=>{});H.resume();lookUp();});
  L.watch(()=>{if(!H.active())lookUp();});
  return {possible,status,setupPhone,editPhone,removePhone,textModel:()=>client().textModel(),aloud,on:isOn,has,pair,main,other,choice,choose,NAMES,known,lock:L,connect,connectClaude,forget,loginCode,join,
    job,hear,voice,records,spend,LIMITS,stayAwake,visible,online,pause,id:name9,say,fault,MODELS,onChange(f){listeners.add(f);return ()=>listeners.delete(f);}};
})();
