// Stands in for api.anthropic.com with real event streams, so the official SDK runs unchanged and nothing is billed.
const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'*'};
const usage={input_tokens:1000,output_tokens:500,cache_creation_input_tokens:0,cache_read_input_tokens:0};
function stream({content,stop='end_turn',model='claude-opus-5-6'}){
  const events=[['message_start',{message:{id:'msg_'+Math.random().toString(36).slice(2),type:'message',role:'assistant',model,content:[],stop_reason:null,stop_sequence:null,usage:{...usage,output_tokens:1}}}]];
  content.forEach((block,index)=>{
    const start=block.type==='text'?{type:'text',text:''}:block.type==='tool_use'?{...block,input:{}}:block.type==='thinking'?{type:'thinking',thinking:'',signature:''}:block;
    events.push(['content_block_start',{index,content_block:start}]);
    if(block.type==='thinking')events.push(['content_block_delta',{index,delta:{type:'signature_delta',signature:block.signature}}]);
    const text=block.type==='text'?block.text:block.type==='tool_use'?JSON.stringify(block.input):'';
    for(let i=0;i<text.length;i+=40)events.push(['content_block_delta',{index,delta:block.type==='text'?{type:'text_delta',text:text.slice(i,i+40)}:{type:'input_json_delta',partial_json:text.slice(i,i+40)}}]);
    events.push(['content_block_stop',{index}]);
  });
  events.push(['message_delta',{delta:{stop_reason:stop,stop_sequence:null},usage:{output_tokens:500}}],['message_stop',{}]);
  return events.map(([type,data])=>`event: ${type}\ndata: ${JSON.stringify({type,...data})}\n\n`).join('');
}
const text=t=>({content:[{type:'thinking',signature:'sig'+Math.random()},{type:'text',text:typeof t==='string'?t:JSON.stringify(t)}]});
const failure=(status,type,message)=>({status,error:{type:'error',error:{type,message}}});
// reply(body, index) returns text(...), {content,stop}, failure(...) or 'abort'.
async function mock(page,reply){
  const calls=[];
  await page.route('https://api.anthropic.com/**',async route=>{
    const request=route.request();
    if(request.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
    const body=request.postDataJSON?.()||null,url=new URL(request.url());
    calls.push({path:url.pathname,body,headers:request.headers()});
    const r=await reply(body,calls.length-1,url.pathname);
    if(r==='abort')return route.abort();
    if(r?.error)return route.fulfill({status:r.status,headers:{...cors,'x-should-retry':'false'},contentType:'application/json',body:JSON.stringify(r.error)});
    if(url.pathname.startsWith('/v1/models'))return route.fulfill({status:200,headers:cors,contentType:'application/json',body:JSON.stringify({type:'model',id:'claude-opus-5-6',display_name:'Claude Opus 5.6',created_at:'2026-11-01T00:00:00Z'})});
    return route.fulfill({status:200,headers:cors,contentType:'text/event-stream',body:stream(r)}).catch(()=>{});
  });
  return calls;
}
module.exports={mock,text,failure};
