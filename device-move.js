// Voluntary, authenticated provisioning to another device. The public invitation
// contains no account data. Neither invitation nor payload goes to a web server.
// The receiving browser keeps a non-exportable, expiring key for one deposit.
window.DeviceMove=(()=>{
  'use strict';
  const H=PhoneAI,L=AiLock,S=StudyTransfer,subtle=window.crypto?.subtle;
  const PAIR='HANTEUM-PAIR-1.',MOVE='HANTEUM-MOVE-1.',LIFE=15*60*1000,LIMIT=24000000;
  const curve={name:'ECDH',namedCurve:'P-256'},enc=new TextEncoder(),dec=new TextDecoder();
  const problem=(message)=>Object.assign(Error(message),{userMessage:message});
  const expired='收机码已过期或已使用。请在新手机重新生成。';
  const mismatch='配对不符。请回到生成收机码的那部手机和原来的主屏幕图标。';
  const invalid='换机包不完整或无法验证。请重新复制整个设备码，或用换机文件接收。';
  const size='进度较大，请用「换手机 · 学习进度」单独备份。';
  const unavailable='浏览器无法保存临时配对。请使用更新的 Safari 或主屏幕应用，检查可用空间。';
  const count=x=>Object.keys(x.progress).length;
  const fmt=ms=>new Date(ms).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
  const readable=e=>e.userMessage||AI.say(e);
  const cancelled=signal=>{if(signal.aborted)throw AI.fault('stopped');};
  function b64(x){
    const bytes=new Uint8Array(x),chunks=[];
    for(let i=0;i<bytes.length;i+=16383)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16383)));
    return btoa(chunks.join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function bytes(s){
    const raw=atob(s.replace(/-/g,'+').replace(/_/g,'/')),out=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
    if(b64(out)!==s)throw problem(invalid);
    return out;
  }
  const publicPart=async pair=>b64(await subtle.exportKey('raw',pair.publicKey));
  const generate=()=>subtle.generateKey(curve,false,['deriveBits']);
  function checkTime(until){
    if(!Number.isSafeInteger(until)||until<=Date.now()||until>Date.now()+LIFE+90000)throw problem(expired);
  }
  async function invitation(code){
    if(!code.startsWith(PAIR)||code.length>145)throw problem('请贴新手机生成的收机码，旧登录码不能用来配对。');
    const [time,pub,...extra]=code.slice(PAIR.length).split('.');
    if(!/^\d{13}$/.test(time)||pub?.length!==87||extra.length)throw problem(mismatch);
    checkTime(+time);
    let publicKey;
    try{publicKey=await subtle.importKey('raw',bytes(pub),curve,false,[]);}catch{throw problem(mismatch);}
    const hash=new Uint8Array(await subtle.digest('SHA-256',enc.encode(code)));
    const mark=[...hash.slice(0,6)].map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase().match(/.{4}/g).join(' ');
    return {until:+time,code,pub,mark,publicKey};
  }
  // Read, replace, or atomically consume a single invitation. The private key
  // survives a page eviction while the owner switches to AirDrop or Files.
  async function pending({put,take}={}){
    let db;
    try{
      db=await new Promise((ok,no)=>{
        const r=indexedDB.open('hanteum-device-pair-v1',1);
        r.onupgradeneeded=()=>r.result.createObjectStore('receiving');
        r.onsuccess=()=>ok(r.result);r.onerror=r.onblocked=()=>no(Error());
      });
      return await new Promise((ok,no)=>{
        const tx=db.transaction('receiving','readwrite'),store=tx.objectStore('receiving'),q=store.get('one');
        let value;
        q.onsuccess=()=>{
          const r=q.result;
          try{
            if(put){store.put(put,'one');value=put;}
            else if(r){
              if(r.until<=Date.now()||take===r.code)store.delete('one');
              if(r.until>Date.now()&&(!take||take===r.code))value=r;
            }
          }catch{tx.abort();}
        };
        tx.oncomplete=()=>ok(value);tx.onabort=()=>no(Error());
      });
    }catch{throw problem(unavailable);}finally{db?.close();}
  }
  async function receiver(fresh=false){
    let r=fresh?null:await pending();
    if(!r){
      const kp=await generate(),until=Date.now()+LIFE;
      r=await pending({put:{privateKey:kp.privateKey,until,code:PAIR+until+'.'+await publicPart(kp)}});
    }
    return invitation(r.code);
  }
  // Ephemeral P-256 ECDH, HKDF-SHA256 and authenticated encryption, via Web Crypto.
  // Bind the device, expiry, protocol, origin and both public keys to this package.
  async function keys(privateKey,publicKey,code,sender,iv,use){
    const context=enc.encode([location.origin,MOVE,code,sender].join('|'));
    const shared=await subtle.deriveBits({name:'ECDH',public:publicKey},privateKey,256);
    const base=await subtle.importKey('raw',shared,'HKDF',false,['deriveKey']);
    new Uint8Array(shared).fill(0);
    const key=await subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:iv,info:context},base,{name:'AES-GCM',length:256},false,[use]);
    return [{name:'AES-GCM',iv,additionalData:context},key];
  }
  function accounts(data){
    return [data?.key&&'OpenAI',data?.claude&&'Claude'].filter(Boolean).join(' ＋ ');
  }
  // Never serialize an account, a login code, a session or cloud credentials.
  // Whitelist just the two provider entries after normal, fresh source auth.
  function provision(){
    const src=H.active()?H.current():L.keys(),a=H.active()?src:src.openai,b=src?.claude;
    const out={};
    if(a?.key)Object.assign(out,{key:a.key,at:a.at,mini:a.mini===true});
    if(b?.key)out.claude={key:b.key,at:b.at};
    if(!H.validKey(out))throw problem('这台手机还没有可搬的 AI 服务。请先在账户中加入密钥。');
    return out;
  }
  async function send(to,pass,signal,includePractice){
    checkTime(to.until);
    const scope=H.scope();
    // Safari requires WebAuthn to start synchronously in the submit event.
    await (H.active()?H.open(pass,signal):L.open(pass));
    const guard=()=>{
      cancelled(signal);checkTime(to.until);
      if(!AI.on()||scope!==H.scope())throw AI.fault('signin');
      if(lockedRecord)throw problem('本机学习进度未能载入。请先检查原记录。');
    };
    guard();
    const kp=await generate(),sender=await publicPart(kp),iv=crypto.getRandomValues(new Uint8Array(12));
    const args=await keys(kp.privateKey,to.publicKey,to.code,sender,iv,'encrypt');
    guard();
    const services=provision(),titles=accounts(services);
    const plain=enc.encode(JSON.stringify({v:1,services,study:S.snapshot(),practice:includePractice?S.practice():null,prefs:AI.choice(),limit:AI.spend.totals().dayLimit}));
    let sealed;
    try{
      if(plain.length>LIMIT*.73)throw problem(size);
      sealed=await subtle.encrypt(...args,plain);
    }finally{plain.fill(0);}
    guard();
    return {code:MOVE+[to.pub,sender,b64(iv),b64(sealed)].join('.'),titles};
  }
  async function unpack(text,to){
    checkTime(to.until);
    if(!text.startsWith(MOVE))throw problem('请贴旧手机传回的设备码，或选取换机文件。原 AI 登录码、同步码和收机码都不能代替。');
    if(text.length>LIMIT)throw problem(size);
    const [target,sender,nonce,cipher,...extra]=text.slice(MOVE.length).split('.');
    if(target!==to.pub)throw problem(mismatch);
    if(sender?.length!==87||nonce?.length!==16||!cipher||extra.length)throw problem(invalid);
    const r=await pending();
    if(!r||r.code!==to.code)throw problem(expired);
    try{
      const pub=await subtle.importKey('raw',bytes(sender),curve,false,[]);
      const args=await keys(r.privateKey,pub,to.code,sender,bytes(nonce),'decrypt');
      const buf=new Uint8Array(await subtle.decrypt(...args,bytes(cipher)));
      let body;
      try{body=JSON.parse(dec.decode(buf));}finally{buf.fill(0);}
      if(body?.v!==1||!H.validKey(body.services))throw Error();
      return body;
    }catch{throw problem(invalid);}
  }
  async function receive(text,to,pass,signal){
    if(H.exists())throw AI.fault('phone_changed');
    let prefs,limit,study,practice,consumed=false;
    try{await H.setup(pass,async()=>{
      const body=await unpack(text,to);
      cancelled(signal);checkTime(to.until);
      study=body.study;practice=body.practice;S.merge(study);
      prefs=body.prefs;limit=body.limit;
      const a=body.services,at=Date.now();
      return {...(a.key&&{key:a.key,at,mini:a.mini===true}),...(a.claude&&{claude:{key:a.claude.key,at}})};
    },signal,()=>{
      checkTime(to.until);cancelled(signal);
      try{S.persist(study,practice);}catch{throw problem('进度未能保存，请检查容量。原进度和账户保留。');}
    },async()=>{
      if(!await pending({take:to.code}))throw problem(expired);
      consumed=true;
    });}catch(e){
      if(consumed)throw Object.assign(problem(readable(e)+' 此收机码已作废。请解决问题后重新配对。'),{restart:true});
      throw e;
    }
    if(L.state()==='open')L.shut();
    if(prefs)AI.choose({mini:prefs.mini===true,sonnet:prefs.sonnet===true,main:['gpt','claude'].includes(prefs.main)?prefs.main:'auto',both:prefs.both!==false,substitute:prefs.substitute!==false});
    if(AI.LIMITS.includes(limit))AI.spend.limit(Math.min(limit,AI.spend.totals().dayLimit));
    S.setFirst(true);S.finish();
  }
  const action=(id,label,solid=false)=>`<button type="button" class="ac-btn${solid?' solid':''}" id="mv-${id}">${label}</button>`;
  const field=(id,label,ac='current-password')=>`<label class="ai-field">${label}<input id="mv-${id}" type="password" autocomplete="${ac}" required spellcheck="false" autocapitalize="none"></label>`;
  const box=(id,label,placeholder)=>`<label class="ai-field">${label}<textarea id="mv-${id}" rows="2" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${placeholder}"></textarea></label>`;
  const note=(s)=>`<p class="ac-muted">${s}</p>`;
  const verify=(mark,label)=>`<div class="mv-mark"><span>${label}</span><b>${mark}</b></div>`;
  async function stamp(text){
    const h=await subtle.digest('SHA-256',enc.encode(text));
    return [...new Uint8Array(h,0,4)].map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
  }
  function open(){
    if(document.querySelector('#mv-modal'))return;
    const d=document.createElement('dialog');
    d.className='ac-sheet ai-dialog mv-dialog';d.id='mv-modal';
    d.setAttribute('aria-labelledby','mv-title');
    d.innerHTML=`<div class="ac-spread ai-dialog-head"><h2 id="mv-title">AI 和进度一起搬</h2><button type="button" class="ac-link" id="mv-close">关闭</button></div><div class="ai-dialog-body">
      <section id="mv-view"></section><p id="mv-note" role="status" aria-live="polite"></p></div>`;
    const q=id=>d.querySelector('#mv-'+id),view=q('view'),stop=new AbortController(),signal=stop.signal;
    const say=s=>{q('note').textContent=s;};
    const draw=html=>{view.innerHTML=html;view.parentElement.scrollTop=0;say('');};
    const on=(id,f)=>{q(id).onclick=f;};
    let turn=0,timer;
    const close=()=>{stop.abort();clearInterval(timer);d.close();};
    d.onclose=()=>{stop.abort();turn++;clearInterval(timer);d.replaceChildren();d.remove();};
    on('close',close);document.body.append(d);d.showModal();
    function watch(to){
      clearInterval(timer);
      timer=setInterval(()=>{
        if(Date.now()>=to.until){
          clearInterval(timer);turn++;
          draw(note(expired)+action('again','重新开始'));on('again',home);
        }
      },1000);
    }
    function copy(id,code,success){
      on(id,async()=>{
        try{await navigator.clipboard.writeText(code);say(success);}
        catch{
          if(!q('manual')){
            view.insertAdjacentHTML('beforeend',box('manual','请全选复制',''));
            q('manual').readOnly=true;q('manual').value=code;
          }
          q('manual').focus();q('manual').select();q('manual').setSelectionRange(0,code.length);
          say('请长按选中的文字，选择复制。');
        }
      });
    }
    function home(){
      turn++;clearInterval(timer);
      if(!AI.possible||!subtle||lockedRecord){draw(note('请从主屏幕或 Safari 直接打开，确认学习记录能正常载入。'));return;}
      draw(`<p>两台手机都从平时使用的图标进入这里，先在新手机开始。</p>
        <div class="mv-steps">${action('new','新手机 · 接收',true)}${action('old','旧手机 · 发送')}</div>
        ${note('已连接的 OpenAI、Claude 和学习进度会一起搬。新手机无需输入 API 密钥或设置 passkey。旧手机保留原数据。')}
        ${note('配对有效 15 分钟。只在自己的两台设备间操作。对话、密码和云同步凭证不会一并传送。')}
        <button class="ac-link" type="button" id="mv-plain">只需要学习进度</button>`);
      on('new',()=>start());on('old',source);
      on('plain',()=>{close();S.show();});
    }
    function back(){
      if(!q('back'))view.insertAdjacentHTML('beforeend','<button type="button" class="ac-link" id="mv-back">返回</button>');
      on('back',home);
    }
    async function start(fresh=false){
      const id=++turn;
      if(H.exists()){draw(note('这台手机已有本机 AI，不会覆盖。返回后可以只合并进度。若要更换服务，请到「账户与用量」管理密钥。'));back();return;}
      draw(note('正在生成收机码…'));
      try{
        const to=await receiver(fresh);
        if(signal.aborted||turn!==id)return;
        watch(to);
        draw(`<h3>1　把收机码给旧手机</h3>
          ${note('点复制，在旧手机选「旧手机 · 发送」并粘贴。对照两边的配对标记。')}
          ${verify(to.mark,'配对标记')}<div class="ac-flex">${action('copy','复制收机码',true)}<small>${fmt(to.until)} 前有效</small></div>
          <h3>2　接收旧手机传回的资料</h3>
          ${box('reply','设备码','HANTEUM-MOVE-1.…')}
          <div class="ac-flex">${action('read','预览设备码')}${action('file','选换机文件')}</div>
          <input type="file" id="mv-input" accept=".txt,text/plain" hidden>
          ${note('两部 iPhone 开启通用剪贴板后可直接复制、粘贴。若改用隔空投送，请先将换机文件存入「文件」。')}
          <div class="ac-spread"><button type="button" class="ac-link" id="mv-reset">作废收机码</button><button type="button" class="ac-link" id="mv-back">返回</button></div>`);
        copy('copy',to.code,'已复制。请到旧手机粘贴，核对标记后授权。');
        back();
        on('reset',async()=>{try{await pending({take:to.code});home();say('已作废。旧设备码不能再使用。');}catch(e){say(readable(e));}});
        const load=async source=>{
          const button=q('read');if(button.disabled)return;
          button.disabled=true;say('正在核对这份资料…');
          try{
            const text=(await source()).trim().replace(/\s/g,'');
            const body=await unpack(text,to),signature=await stamp(text);
            if(signal.aborted||turn!==id)return;
            const merged=S.merge(body.study);
            confirm(to,text,signature,body.study,accounts(body.services),merged,body.practice);
          }catch(e){if(!signal.aborted&&turn===id)say(e.userMessage||invalid);}
          finally{button.disabled=false;}
        };
        on('read',()=>load(()=>q('reply').value));
        on('file',()=>q('input').click());
        q('input').onchange=e=>{
          const f=e.target.files[0];e.target.value='';
          if(!f)return;
          if(f.size>LIMIT)return say(size);
          load(()=>f.text());
        };
      }catch(e){if(!signal.aborted&&turn===id){draw(note(e.userMessage||unavailable));back();}}
    }
    function confirm(to,text,signature,study,titles,merged,practice){
      const known=Object.values(merged.progress).filter(p=>p.status==='known').length;
      draw(`<h3>接收 ${titles}</h3>${verify(signature,'换机包标记')}
        <p>本机 ${count(state)} 条词卡记录，收到 ${count(study)} 条。合并后共 ${count(merged)} 条，记得 ${known} 词。</p>
        ${note('核对标记与旧手机相同再确认。同一词卡取最近更新，教材、语法、阅读和每日练习一起合并。')}
        ${practice?note('含写作、听力、模考、历届卷和跟读进度。相同题目优先保留本机草稿。计时中的考试留在原机。'):''}
        <form class="ai-login ph-form">
          <input type="text" value="한틈 · 本机 AI" autocomplete="username" hidden>
          ${field('pass','为新手机设置本机密码（至少 10 个字符）','new-password')}
          ${field('again','确认本机密码','new-password')}
          <button class="ac-btn solid" id="mv-confirm">确认标记并接收</button>
        </form>${note('以后打开先背词。请记住这个密码，闲置后用它解锁本机 AI。')}`);
      back();
      view.querySelector('form').onsubmit=async e=>{
        e.preventDefault();
        const pass=q('pass'),again=q('again'),go=q('confirm');
        if(go.disabled)return;
        if(pass.value!==again.value)return say('两次输入的本机密码不同。');
        const bad=L.tooWeak(pass.value);if(bad)return say(AI.say(new L.LockError(bad)));
        const id=++turn;
        go.disabled=q('back').disabled=true;say('正在本机加密并合并进度…');
        try{
          await receive(text,to,pass.value,signal);
          close();showTinyNotice(titles+' 已接收，进度已合并。');
        }catch(x){
          if(signal.aborted||id!==turn)return;
          if(x.restart){
            clearInterval(timer);draw(action('restart','重新配对'));say(readable(x));on('restart',home);
          }else{say(readable(x));go.disabled=q('back').disabled=false;}
        }finally{pass.value=again.value='';}
      };
    }
    function source(){
      if(!AI.known()){draw(note('这里还没有 AI 账户。请在已经保存密钥的旧手机上操作。'));back();return;}
      const local=H.active(),scope=H.scope();
      draw(`<h3>旧手机 · 授权发送</h3>
        ${box('invite','新手机的收机码','HANTEUM-PAIR-1.…')}
        <div id="mv-match"></div>
        <form class="ai-login ph-form">
          <label class="ai-check"><input type="checkbox" id="mv-practice" checked>一起搬写作草稿、听力、已交模考、历届卷和跟读次数</label>
          <label class="ai-check"><input type="checkbox" id="mv-trust" required>已核对新手机上的标记，允许它使用我的付费 AI 和学习进度</label>
          ${field('password',local?'旧手机的本机密码':'原 AI 账户密码')}
          <button class="ac-btn solid" id="mv-authorize" disabled>${local?'授权并生成设备码':'用原 passkey 授权发送'}</button>
        </form>
        ${note(local?'只在这台手机验证本机密码。':'只在旧手机做一次原账户验证。新手机不需要这把 passkey。')}`);
      back();
      let to;
      const code=q('invite'),go=q('authorize'),pass=q('password'),trust=q('trust');
      const ready=()=>{go.disabled=!to||!trust.checked;};
      trust.onchange=ready;
      code.oninput=async()=>{
        const id=++turn;to=null;trust.checked=false;ready();clearInterval(timer);q('match').replaceChildren();say('');
        if(!code.value.trim())return;
        try{
          const target=await invitation(code.value.replace(/\s/g,''));
          if(turn!==id||signal.aborted)return;
          to=target;watch(to);
          q('match').innerHTML=verify(to.mark,'配对标记');ready();
        }catch(e){if(turn===id&&!signal.aborted)say(readable(e));}
      };
      view.querySelector('form').onsubmit=async e=>{
        e.preventDefault();
        if(go.disabled||!trust.checked||!to)return;
        if(scope!==H.scope())return say('已切换账户，请返回重新开始。');
        const practice=q('practice');
        go.disabled=trust.disabled=code.disabled=practice.disabled=q('back').disabled=true;
        const id=++turn;
        say('确认后将在旧手机加密，请保持页面打开。');
        try{
          const packet=await send(to,pass.value,signal,practice.checked),signature=await stamp(packet.code);
          if(signal.aborted||id!==turn)return;
          draw(`<h3>${packet.titles} ＋ 学习进度</h3>
            ${note('把设备码复制到新手机。资料较多时，可用隔空投送发送换机文件，两种方式任选一种。')}
            ${verify(signature,'换机包标记')}
            ${action('copy','复制设备码',true)}${action('share','分享换机文件')}<button type="button" id="mv-save" class="ac-link">保存到文件</button>
            ${note('只发给自己的新手机，'+fmt(to.until)+' 前确认接收。换机后请删除文件。')}`);
          copy('copy',packet.code,'已复制。请回到新手机粘贴设备码，再核对换机包标记。');
          const file=()=>new File([packet.code],'hanteum-move-'+todayStr()+'.txt',{type:'text/plain'});
          const download=f=>{
            const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;
            d.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
          };
          on('save',()=>download(file()));
          on('share',async()=>{
            try{
              const f=file();
              if(navigator.share&&navigator.canShare?.({files:[f]}))await navigator.share({files:[f]});
              else download(f);
            }catch(e){say(e.name==='AbortError'?'已取消分享。':'分享失败，请用「保存到文件」或复制设备码。');}
          });
        }catch(e){
          if(!signal.aborted&&turn===id){
            say(readable(e));go.disabled=trust.disabled=code.disabled=practice.disabled=q('back').disabled=false;
          }
        }finally{pass.value='';}
      };
    }
    home();
  }
  document.addEventListener('click',e=>{
    if(!e.target.closest?.('[data-device-move]'))return;
    if(!document.getElementById('modal-settings').classList.contains('hidden'))document.getElementById('btn-close-settings').click();
    open();
  });
  return {open};
})();
