'use strict';
// A stand-in for api.anthropic.com: the list of models and streamed messages. `script`
// maps "text", or the last words of a system prompt, to a function of the request. For a
// form it returns the data. { status, type, message } refuses, { stop } ends early.
const https=require('node:https'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
function certificate(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hanteum-tls-')),key=path.join(dir,'k'),cert=path.join(dir,'c');
  execFileSync('openssl',['req','-x509','-newkey','ec','-pkeyopt','ec_paramgen_curve:prime256v1','-nodes','-keyout',key,'-out',cert,'-days','2','-subj','/CN=api.anthropic.com','-addext','subjectAltName=DNS:api.anthropic.com'],{stdio:'ignore'});
  const pair={key:fs.readFileSync(key),cert:fs.readFileSync(cert)};fs.rmSync(dir,{recursive:true});return pair;
}
/** Which of the app's forms a schema is, told by its fields. */
const formOf=b=>{const p=b.output_config?.format?.schema?.properties;if(!p)return 'text';const k=Object.keys(p).join();
  return p.lines?'story':p.repairs?'story_check':p.criteria?'essay':p.parts?'scan':p.verdict&&p.corrected?'sentence':p.verdict?'coach':p.sentences?'read':p.answers?'quiz_check':p.checks?'quiz_why':p.questions?'quiz':p.phrases?'oral':p.word?'check':k;};
async function start(script={},{tls=false}={}){
  const seen=[],open={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST','access-control-expose-headers':'*'};
  const work=async(req,res)=>{
    const parts=[];for await(const d of req)parts.push(d);
    if(req.method==='OPTIONS')return res.writeHead(200,{...open,'access-control-allow-headers':req.headers['access-control-request-headers']||'*'}).end();
    const at=new URL(req.url,'http://x').pathname,key=req.headers['x-api-key']||String(req.headers.authorization||'').replace(/^Bearer /,''),send=(status,body)=>{res.writeHead(status,{'content-type':'application/json','request-id':'req_1',...open});res.end(JSON.stringify(body));};
    const refuse=(status,type,message)=>send(status,{type:'error',error:{type,message},request_id:'req_1'});
    if(script.key!==undefined&&key!==script.key){seen.push({url:at,key});return refuse(401,'authentication_error','invalid x-api-key');}
    if(at==='/v1/models')return send(200,{data:[{type:'model',id:'claude-opus-5-6',display_name:'Claude Opus 5.6',created_at:'2026-12-01T00:00:00Z'}],has_more:false,first_id:'a',last_id:'a'});
    if(at!=='/v1/messages')return refuse(404,'not_found_error','not found');
    const body=JSON.parse(Buffer.concat(parts)),form=formOf(body);
    seen.push({url:at,key,body,form,beta:req.headers['anthropic-beta'],direct:req.headers['anthropic-dangerous-direct-browser-access']});
    const x=await (script[form]||(()=>form==='check'?{word:'ready'}:'Hello.'))(body,seen);
    if(x?.status)return refuse(x.status,x.type||'api_error',x.message||'x');
    res.writeHead(200,{'content-type':'text/event-stream','request-id':'req_1',...open});
    const say=(type,data)=>res.write(`event: ${type}\ndata: ${JSON.stringify({type,...data})}\n\n`),usage={input_tokens:1000,output_tokens:1,cache_creation_input_tokens:0,cache_read_input_tokens:0};
    say('message_start',{message:{id:'msg_1',type:'message',role:'assistant',model:x?.model||body.model,content:[],stop_reason:null,stop_sequence:null,usage}});
    say('content_block_start',{index:0,content_block:{type:'thinking',thinking:'',signature:''}});say('content_block_delta',{index:0,delta:{type:'signature_delta',signature:'c2ln'}});say('content_block_stop',{index:0});
    const text=typeof x==='string'?x:x?.stop?x.text||'':JSON.stringify(x);
    if(text){
      say('content_block_start',{index:1,content_block:{type:'text',text:'',citations:null}});
      for(let i=0;i<text.length;i+=30)say('content_block_delta',{index:1,delta:{type:'text_delta',text:text.slice(i,i+30)}});
      if(body.tools)say('content_block_delta',{index:1,delta:{type:'citations_delta',citation:{type:'web_search_result_location',url:'https://www.topik.go.kr/y',title:'TOPIK',cited_text:'x',encrypted_index:'x'}}});
      say('content_block_stop',{index:1});
    }
    // What was written has to leave first.
    if(x?.cut)return setTimeout(()=>res.destroy(),60);
    say('message_delta',{delta:{stop_reason:x?.stop||'end_turn',stop_sequence:null},usage:{output_tokens:500,...(body.tools&&{server_tool_use:{web_search_requests:2}})}});say('message_stop',{});res.end();
  };
  const answer=(q,r)=>work(q,r).catch(e=>{console.error('claude fake',e.message);r.destroy();}),server=tls?https.createServer(certificate(),answer):http.createServer(answer);
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  return {script,seen,port:server.address().port,base:`http${tls?'s':''}://127.0.0.1:${server.address().port}`,close(){server.closeAllConnections();server.close();}};
}
module.exports={start,formOf};
