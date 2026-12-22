// Direct calls to the Claude API with the learner's own key. The key, the running cost and everything Claude
// wrote stay on this device. None of it enters the learning record, its JSON backup, sync codes or cloud sync.
window.Claude=(()=>{
  'use strict';
  const CONFIG='hanteum_claude_v1',USAGE='hanteum_claude_usage_v1';
  // US dollars per million tokens: input, output, cache read. A five-minute cache write costs 1.25 times the input.
  const models={
    'claude-opus-5-6':{name:'Opus 5.6',note:'默认，讲解和批改都够细',price:[4,20,.2]},
    'claude-fable-5-2':{name:'Fable 5.2',note:'能力最强，约贵一倍，回答更慢',price:[8,40,.2]}
  };
  // Models that may finish a reply when a safety check stops the chosen one.
  const others={'claude-opus-5-5':[4,20,.2],'claude-opus-5':[5,25,.5],'claude-opus-4-8':[5,25,.5],'claude-fable-5-1':[10,50,1]};
  const efforts={low:'快',medium:'标准',high:'深入'};
  const read=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}};
  const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};

  /* ---------- settings ---------- */
  let memory=null;
  function config(){
    const c=memory||read(CONFIG);
    return {key:typeof c.key==='string'?c.key:'',model:models[c.model]?c.model:'claude-opus-5-6',
      effort:efforts[c.effort]?c.effort:'medium',limit:Number.isFinite(c.limit)&&c.limit>=0?c.limit:200,profile:c.profile!==false};
  }
  function configure(change){
    const next={...config(),...change};
    // Private windows may refuse storage. The key then lasts until the page closes.
    memory=write(CONFIG,next)?null:next;
    document.dispatchEvent(new Event('hanteum:claude'));
    return !memory;
  }
  const ready=()=>!!config().key;
  // Tells apart the kinds of credentials people paste by mistake.
  function checkKey(text){
    const key=String(text||'').replace(/\s+/g,'');
    if(!key)return {error:'请粘贴 API key。'};
    if(key.startsWith('sk-ant-admin'))return {error:'这是管理用的 Admin key，不能用来对话。请到 Console 的 API keys 页面新建普通 key。'};
    if(key.startsWith('sk-ant-oat'))return {error:'这是 Claude 订阅的登录令牌，只能给 Claude Code 用。请到 Console 的 API keys 页面新建普通 key。'};
    if(!/^sk-ant-[\w-]{20,}$/.test(key))return {error:'格式不对。API key 以 sk-ant- 开头，请整段复制。'};
    return {key};
  }

  /* ---------- cost, estimated on this device ---------- */
  const month=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
  function cost(model,u){
    // Each attempt is listed with its own model when another one had to step in.
    if(u?.iterations?.length)return u.iterations.reduce((sum,x)=>sum+cost(x.model||model,{...x,iterations:null}),0);
    const [input,output,cached]=models[model]?.price||others[model]||models['claude-opus-5-6'].price;
    return ((u?.input_tokens||0)*input+(u?.cache_creation_input_tokens||0)*input*1.25+(u?.cache_read_input_tokens||0)*cached+(u?.output_tokens||0)*output)/1e6;
  }
  function spent(){const m=read(USAGE)[month()];return {usd:Number(m?.usd)||0,calls:Number(m?.calls)||0}}
  function charge(model,usage){
    const all=read(USAGE),k=month(),usd=cost(model,usage),was=spent();
    const kept=Object.fromEntries(Object.entries(all).sort().slice(-11));
    kept[k]={usd:was.usd+usd,calls:was.calls+1};
    write(USAGE,kept);
    document.dispatchEvent(new Event('hanteum:claude'));
    return usd;
  }
  const money=n=>'$'+(n>=1?n.toFixed(2):n>=.01?n.toFixed(2):n>0?'0.01 以内':'0');

  /* ---------- what Claude wrote, in its own database ---------- */
  let opening;const shelf=new Map();
  function database(){
    return opening||=new Promise(resolve=>{
      try{
        const q=indexedDB.open('hanteum-claude',1);
        q.onupgradeneeded=()=>q.result.createObjectStore('items',{keyPath:'id'}).createIndex('kind',['kind','at']);
        q.onsuccess=()=>{
          const db=q.result;
          // Safari may end the connection while the app is in the background.
          db.onclose=()=>{opening=null};db.onversionchange=()=>{opening=null;db.close()};
          resolve(db);
        };
        q.onerror=q.onblocked=()=>{opening=null;resolve(null)};
      }catch{opening=null;resolve(null)}
    });
  }
  async function tx(mode,use,again=true){
    const db=await database();
    if(!db)throw new Error('no database');
    let t;
    try{t=db.transaction('items',mode)}catch(e){
      opening=null;
      if(again)return tx(mode,use,false);
      throw e;
    }
    return new Promise((resolve,reject)=>{
      const q=use(t.objectStore('items'));
      t.oncomplete=()=>resolve(q?.result);t.onerror=t.onabort=()=>reject(t.error);
    });
  }
  let warned=false;
  const library={
    async put(item,touch=true){
      if(touch||!item.at)item.at=Date.now();
      try{await tx('readwrite',s=>s.put(item));shelf.delete(item.id)}catch{
        shelf.set(item.id,item);
        if(!warned)showTinyNotice('浏览器没有保存成功，这些 AI 内容关闭页面后会消失');
        warned=true;
      }
      return item;
    },
    async get(id){return shelf.get(id)||await tx('readonly',s=>s.get(id)).catch(()=>null)||null},
    async list(kind){
      const rows=await tx('readonly',s=>s.index('kind').getAll(IDBKeyRange.bound([kind,0],[kind,Infinity]))).catch(()=>null)||[];
      return [...rows.filter(x=>!shelf.has(x.id)),...[...shelf.values()].filter(x=>x.kind===kind)].sort((a,b)=>b.at-a.at);
    },
    async remove(id){shelf.delete(id);await tx('readwrite',s=>s.delete(id)).catch(()=>{})},
    async clear(){shelf.clear();return tx('readwrite',s=>s.clear()).then(()=>true,()=>false)}
  };

  /* ---------- requests ---------- */
  let client,clientKey,loading;
  class Problem extends Error{
    constructor(message,kind='',detail=''){super(message);this.name='Problem';this.kind=kind;this.detail=detail}
  }
  function sdk(){
    if(window.AnthropicSDK)return Promise.resolve();
    return loading||=new Promise((resolve,reject)=>{
      const s=document.createElement('script');
      s.src='./claude-sdk.js';s.onload=resolve;
      s.onerror=()=>{loading=null;s.remove();reject(new Problem('连接 Claude 的程序没有下载成功，请联网后重试。','network'))};
      document.head.append(s);
    });
  }
  async function connect(){
    const {key}=config();
    if(!key)throw new Problem('还没有连接 Claude。','key');
    await sdk();
    // The key may have been changed in another tab. It belongs to the person holding this device,
    // and requests go from here straight to Anthropic.
    if(!client||clientKey!==key){client=new AnthropicSDK({apiKey:key,dangerouslyAllowBrowser:true,maxRetries:2,timeout:600000});clientKey=key}
    return client;
  }
  function explain(e){
    if(e instanceof Problem)return e;
    const A=window.AnthropicSDK,detail=e?.error?.error?.message||e?.message||'';
    if(!A)return new Problem('请求没有完成，请重试。','',detail);
    if(e instanceof A.APIUserAbortError||e?.name==='AbortError')return new Problem('已停止。','stopped');
    if(e instanceof A.APIConnectionError)return new Problem(navigator.onLine===false?'现在没有网络。联网后再试，其他练习可以照常用。':'连不上 Claude。请检查网络，公司网络或部分地区可能无法访问。','network',detail);
    // These arrive under several status codes, so the wording decides.
    if(/credit balance/i.test(detail))return new Problem('API 额度不足。请到 Console 的 Billing 页面查看余额。','billing',detail);
    if(/usage limit|spend(ing)? limit/i.test(detail))return new Problem('到了 Console 里设置的花费上限，可以在那里调高。','billing',detail);
    if(/\bCORS\b/.test(detail))return new Problem('这个 Console 组织不允许从浏览器直接访问，请换一个组织的 key。','permission',detail);
    if(e instanceof A.AuthenticationError)return new Problem('这个 API key 无效或已被删除，请重新设置。','key',detail);
    if(e?.status===402||e?.type==='billing_error'||e?.error?.error?.type==='billing_error')return new Problem('API 额度不足。请到 Console 的 Billing 页面查看余额。','billing',detail);
    if(e instanceof A.PermissionDeniedError)return new Problem('这个 key 没有权限使用当前模型，或所在地区不受支持。','permission',detail);
    if(e instanceof A.NotFoundError)return new Problem('这个 key 用不了当前模型，请在设置里换一个。','model',detail);
    if(e instanceof A.RateLimitError)return new Problem('请求太频繁，或到了 Console 设置的花费上限。请稍后再试。','limit',detail);
    if(e instanceof A.APIError&&e.status>=500)return new Problem('Claude 现在很忙，请过一会儿再试。','busy',detail);
    if(e instanceof A.APIError&&e.status===400)return new Problem('Claude 没有接受这次请求。','request',detail);
    return new Problem('请求没有完成，请重试。','',detail);
  }
  const textOf=message=>message.content.filter(b=>b.type==='text').map(b=>b.text).join('\n').trim();
  function overLimit(){const {limit}=config();return limit>0&&spent().usd>=limit}
  // When another model finished the reply, reasoning and tool calls from before the change must not be sent back.
  function settle(content){
    const cut=content.findLastIndex(b=>b.type==='fallback');
    return cut<0?content:content.filter((b,i)=>i>=cut||b.type==='text');
  }
  // One request. onText receives the visible text so far. With a schema the reply is returned as `data`.
  async function run({system,messages,schema,tools,effort,maxTokens=32000,onText,onSize,signal}){
    if(overLimit())throw new Problem('本机估算的花费已到你设的每月上限。可以在 AI 老师的设置里调高。','cap');
    const {model,effort:chosen}=config();
    let stream,size=0,billed=false;
    try{
      const api=await connect();
      stream=api.beta.messages.stream({
        model,max_tokens:maxTokens,system,messages,...(tools?{tools}:{}),
        cache_control:{type:'ephemeral'},
        output_config:{effort:effort||chosen,...(schema?{format:{type:'json_schema',schema}}:{})},
        // If a safety check wrongly stops a reply, the API answers with an earlier model instead.
        betas:['server-side-fallback-2026-07-01'],fallbacks:'default'
      },{signal});
      let text='';
      stream.on('text',part=>{text+=part;size+=part.length;onText?.(text);onSize?.(size)});
      const message=await stream.finalMessage();
      const usd=charge(message.model||model,message.usage);billed=true;
      message.content=settle(message.content);
      const stop=message.stop_reason;
      if(stop==='refusal')throw new Problem('Claude 的安全检查拦下了这次回答，换个说法再试。','refusal');
      if(stop==='schema_enforcement_failed')throw new Problem('这次的结果格式不完整，请重试一次。','format');
      if(stop==='max_tokens'&&(schema||tools))throw new Problem('回答太长，被截断了，请重试或减少内容。','length');
      let data;
      if(schema){
        const last=message.content.filter(b=>b.type==='text').at(-1);
        try{data=JSON.parse(last.text)}catch{throw new Problem('这次的结果格式不完整，请重试一次。','format')}
      }
      return {message,text:textOf(message),data,usd,stop};
    }catch(e){
      // A reply that was stopped is billed up to that point. Its final count never arrives, so the text is counted.
      const begun=stream?.currentMessage;
      if(begun&&!billed)charge(begun.model||model,{...begun.usage,output_tokens:Math.max(begun.usage?.output_tokens||0,size)});
      throw explain(e);
    }
  }
  // Asks for the model's details. This checks the key, costs nothing and returns a model the key may use.
  async function check(key){
    try{
      await sdk();
      const probe=new AnthropicSDK({apiKey:key,dangerouslyAllowBrowser:true,maxRetries:1,timeout:20000}),wanted=config().model;
      let missing;
      for(const id of [wanted,...Object.keys(models).filter(id=>id!==wanted)]){
        try{await probe.models.retrieve(id);return id}catch(e){if(!(e instanceof AnthropicSDK.NotFoundError))throw e;missing||=e}
      }
      throw missing;
    }catch(e){throw explain(e)}
  }

  /* ---------- replies as page content ---------- */
  // Escapes first, then allows a small set of marks. A line "▶ 한국어 | 中文" becomes an example with a play button.
  const inline=s=>esc(s).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g,'$1<em>$2</em>');
  const plain=s=>s.replace(/\*\*|`/g,'').trim();
  function render(text){
    const out=[];let list='',quote=[];
    const close=()=>{if(list){out.push('</'+list+'>');list=''}if(quote.length){out.push('<blockquote>'+quote.map(inline).join('<br>')+'</blockquote>');quote=[]}};
    for(const raw of String(text||'').split('\n')){
      const line=raw.trimEnd(),t=line.trim();
      if(!t){close();continue}
      const example=/^(?:[-*]\s+)?▶\s*(.+)$/.exec(t);
      if(example){
        close();
        const [ko,...zh]=example[1].split(/\s*[|｜]\s*/);
        out.push(`<div class="ai-example"><button type="button" data-speak="${esc(plain(ko))}" aria-label="朗读">▶</button><p><span lang="ko">${inline(ko)}</span>${zh.length?`<small>${inline(zh.join(' '))}</small>`:''}</p></div>`);
        continue;
      }
      const head=/^(#{1,4})\s+(.+)$/.exec(t),bullet=/^[-*•]\s+(.+)$/.exec(t),number=/^(\d+)[.、]\s+(.+)$/.exec(t),cited=/^>\s?(.*)$/.exec(t);
      if(cited){if(list)close();quote.push(cited[1]);continue}
      if(quote.length)close();
      if(head){close();out.push('<h4>'+inline(head[2])+'</h4>');continue}
      if(/^(-{3,}|\*{3,})$/.test(t)){close();out.push('<hr>');continue}
      if(bullet||number){
        const kind=bullet?'ul':'ol';
        if(list!==kind){close();out.push('<'+kind+(number&&+number[1]>1?` start="${+number[1]}"`:'')+'>');list=kind}
        out.push('<li>'+inline(bullet?bullet[1]:number[2])+'</li>');continue;
      }
      if(list&&/^\s{2,}/.test(line)){out[out.length-1]=out.at(-1).replace(/<\/li>$/,'<br>'+inline(t)+'</li>');continue}
      close();out.push('<p>'+inline(t)+'</p>');
    }
    close();
    return out.join('');
  }

  // Photos are scaled down on the device. That keeps small print readable and requests small.
  async function photo(file,edge=2000){
    const url=URL.createObjectURL(file);
    try{
      const img=new Image();img.src=url;
      await img.decode().catch(()=>{throw new Problem('这张图片打不开，请换 JPG 或 PNG。','photo')});
      const scale=Math.min(1,edge/Math.max(img.naturalWidth,img.naturalHeight));
      const c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));
      const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
      const data=c.toDataURL('image/jpeg',.85);
      return {type:'image',source:{type:'base64',media_type:'image/jpeg',data:data.slice(data.indexOf(',')+1)}};
    }finally{URL.revokeObjectURL(url)}
  }

  return {models,efforts,config,configure,ready,checkKey,check,spent,cost,money,overLimit,library,run,render,photo,textOf,Problem};
})();
