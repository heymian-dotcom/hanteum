// The second teacher: Claude, through Anthropic's own SDK, straight from this browser with
// the owner's own key. It answers the same requests as ai-openai.js and returns the same
// shape, so the pages do not care who answered. It reads text and pictures. It cannot
// listen or speak, so sound stays with OpenAI.
(function(root){
'use strict';
const T=root.AiTeach||require('./ai-teach.js'),{Fail}=T;
// Chosen by the owner. Anthropic keeps requests to this model for 30 days.
const MODEL='claude-opus-5-6',SONNET='claude-sonnet-4-6',BEST='max',ROOM=128000;
// US dollars per million tokens, read on 2026-12-24: input, cache written, cache read, output.
const PRICE=[4,5,0.2,20],SONNET_PRICE=[3,3.75,0.3,15],SEARCH=0.01,M=1e6;
function cost(usage,model=MODEL){
  const u=usage||{},[i,w,r,o]=model===SONNET?SONNET_PRICE:PRICE;
  return ((u.input_tokens||0)*i+(u.cache_creation_input_tokens||0)*w+(u.cache_read_input_tokens||0)*r+(u.output_tokens||0)*o)/M+(u.server_tool_use?.web_search_requests||0)*SEARCH;
}
/** For an answer nobody saw the end of. Claude has read the input and thought about it. */
const guess=(sent,got,seconds,model)=>cost({input_tokens:Math.ceil(sent*0.7),output_tokens:got+1500+Math.round(seconds*50)},model);

let loading=null;
function sdk(){
  if(root.AnthropicSDK)return Promise.resolve(root.AnthropicSDK.Anthropic);
  return loading||=new Promise((ok,no)=>{
    const s=root.document.createElement('script');
    s.src='./vendor/anthropic.js';s.onload=()=>ok(root.AnthropicSDK.Anthropic);s.onerror=()=>{loading=null;s.remove();no(new Fail('offline'));};
    root.document.head.append(s);
  });
}
/** The word for an error, from the classes of the SDK. ai.js holds the sentences. */
function problem(A,e,live=false){
  if(e instanceof Fail)return e;
  if(e instanceof A.APIUserAbortError)return new Fail('stopped');
  // A line that broke, or one that never came about although this device has a network.
  if(e instanceof A.APIConnectionError||!(e instanceof A.APIError))return new Fail(live||root.navigator?.onLine===false?'claude_lost':'claude_down');
  const text=String(e.message||''),type=e.type||e.error?.error?.type||'';
  if(type==='billing_error'||e.status===402||/credit balance/i.test(text))return new Fail('claude_quota');
  if(/spend_limit/.test(JSON.stringify(e.error||''))||/spend limit|usage limits/i.test(text))return new Fail('claude_cap');
  if(e instanceof A.AuthenticationError)return new Fail('claude_key');
  if(e instanceof A.PermissionDeniedError)return new Fail(type==='forbidden'||/region|country|territor|location/i.test(text)?'claude_region':'claude_denied');
  if(e instanceof A.NotFoundError)return new Fail('claude_model');
  if(e instanceof A.RateLimitError)return new Fail('claude_busy');
  if(type==='overloaded_error'||e.status===529)return new Fail('claude_busy');
  if(e.status===413||/too long|too large/i.test(text))return new Fail('openai_too_long');
  if(/image/i.test(text))return new Fail('image_type');
  return new Fail(e.status>=500||!e.status?'claude_down':'claude_refused');
}

/** Claude's schemas know no limits on numbers and lists. The answer is checked in ai-teach.js. */
function plain(schema){
  if(Array.isArray(schema))return schema.map(plain);
  if(!schema||typeof schema!=='object')return schema;
  const {minimum,maximum,minItems,maxItems,...rest}=schema,out=Object.fromEntries(Object.entries(rest).map(([k,v])=>[k,k==='enum'||k==='required'?v:plain(v)]));
  const said=[minimum!==undefined&&`from ${minimum}`,maximum!==undefined&&`to ${maximum}`,minItems!==undefined&&minItems===maxItems&&`exactly ${minItems} items`].filter(Boolean).join(' ');
  return said&&typeof out.type==='string'?{...out,description:[out.description,said].filter(Boolean).join('. ')}:out;
}
/** From the form that OpenAI takes to the one that Claude takes. */
function translate(input){
  const system=[],messages=[],part=c=>{
    if(c.type==='input_text')return {type:'text',text:c.text};
    if(c.type==='input_image'){const [,media_type,data]=/^data:([^;]+);base64,(.*)$/s.exec(c.image_url)||[];if(!data)throw new Fail('image_type');return {type:'image',source:{type:'base64',media_type,data}};}
    throw new Fail('need_openai');
  };
  for(const m of input){
    if(m.role==='developer')system.push(m.content);
    else messages.push({role:m.role,content:typeof m.content==='string'?m.content:m.content.map(part)});
  }
  return {system:system.join('\n\n'),messages};
}

class Claude{
  /** key(): the open key, or ''. spend: open() and add(kind,usd). base: another address, only in tests. */
  constructor(o){Object.assign(this,{base:undefined,online:async()=>{},touch(){}},o);}
  textModel(){return this.sonnet?SONNET:MODEL;}
  async #client(){
    const key=this.key();
    if(!key)throw new Fail('signin');
    this.touch();
    const A=await sdk();
    return [A,new A({apiKey:key,authToken:null,baseURL:this.base||'https://api.anthropic.com',dangerouslyAllowBrowser:true,
      fetch:(url,init)=>fetch(url,{...init,redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'}),
      maxRetries:2,timeout:3600000})];
  }
  async list(){
    const [A,c]=await this.#client();
    try{const all=[];for await(const m of c.models.list({limit:100}))all.push(m.id);return all;}catch(e){throw problem(A,e);}
  }
  /**
   * One answer. Returns { text, data, model, links }. There is no way to pick up an answer
   * after the line has broken, so `resume` always ends in "gone" and the question is asked anew.
   */
  async respond({kind,effort=BEST,input,schema,search,max=ROOM,signal,onText=()=>{},resume}){
    if(signal?.aborted)throw new Fail('stopped');
    if(resume)throw new Fail('openai_gone');
    await this.spend.open();
    const [A,client]=await this.#client(),{system,messages}=translate(input),links=new Map();
    // A form that Claude could not keep to is billed and thrown away. A second try can work.
    for(let turn=0;;turn++){
      const done=await this.#turns(A,client,{system,messages,kind,effort,schema,search,max,signal,onText,links});
      if(done.stop_reason==='schema_enforcement_failed'&&!turn)continue;
      if(done.stop_reason==='refusal')throw new Fail('claude_refused');
      if(done.stop_reason!=='end_turn'&&done.stop_reason!=='stop_sequence')throw new Fail('claude_cut');
      const texts=done.said.filter(b=>b.type==='text');
      // With a schema the answer is the last text. Anything before it is a note on the way.
      const text=schema?texts.at(-1)?.text||'':texts.map(b=>b.text).join('');
      if(!text.trim())throw new Fail('claude_cut');
      let data;
      if(schema)try{data=JSON.parse(text);}catch{throw new Fail('claude_cut');}
      return {text,data,model:done.model,links:[...links].map(([url,title])=>({url,title}))};
    }
  }
  /** One request, and more when Claude pauses in the middle of a search. */
  async #turns(A,client,{system,messages,kind,effort,schema,search,max,signal,onText,links}){
    const history=[...messages],said=[],size=JSON.stringify(messages).replace(/"data":"[^"]+/g,'x'.repeat(3000)).length+system.length;
    for(let turn=0;turn<6;turn++){
      const began=Date.now();
      let got=0,live=false,stream;
      try{
        const model=this.textModel(),sonnet=model===SONNET;
        const api=sonnet?client.messages:client.beta.messages;
        const output_config={effort:sonnet&&effort===BEST?'high':effort,...(schema&&{format:{type:'json_schema',schema:plain(schema)}})};
        stream=api.stream({model,max_tokens:sonnet?Math.min(max,64000):max,...(system&&{system}),messages:history,output_config,
          ...(sonnet?{thinking:{type:'adaptive'}}:{betas:['server-side-fallback-2026-07-01'],fallbacks:'default'}),
          ...(search&&{tools:[{type:sonnet?'web_search_20250305':'web_search_20260318',name:'web_search',allowed_domains:search,max_uses:8}]})},{signal});
        for await(const e of stream){
          this.touch();live=true;
          if(e.type==='content_block_delta'&&e.delta.type==='text_delta'){got+=e.delta.text.length;if(!schema)onText(e.delta.text);}
        }
        const m=await stream.finalMessage();
        live=false;
        await this.spend.add(kind,cost(m.usage,model));
        for(const b of m.content){
          said.push(b);
          for(const c of b.type==='text'?b.citations||[]:[])if(/^https:\/\//.test(c.url||''))links.set(c.url,String(c.title||c.url).slice(0,160));
        }
        if(m.stop_reason!=='pause_turn')return {stop_reason:m.stop_reason,model:m.model,said};
        history.push({role:'assistant',content:m.content});
      }catch(e){
        const fault=problem(A,e,live);
        // Nothing is billed for a request that was turned away. A broken or stopped answer is.
        if(live)await this.spend.add(kind,guess(size,got,(Date.now()-began)/1000,this.textModel()));
        throw fault;
      }
    }
    throw new Fail('claude_cut');
  }
}
const AiClaude={Claude,MODEL,SONNET,cost,plain,translate,problem};
if(typeof module!=='undefined')module.exports=AiClaude;
root.AiClaude=AiClaude;
})(typeof window==='undefined'?globalThis:window);
