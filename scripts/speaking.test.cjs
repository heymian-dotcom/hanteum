// Nested-path PWA, an actual Web Audio microphone stream with deterministic
// Chromium input, and an injected recognizer to avoid external voice services.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {execFileSync,spawnSync}=require('node:child_process');
const http=require('node:http');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const root=path.resolve(__dirname,'..');

async function setup(t,mic=false){
  const args=[];
  if(mic){
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hanteum-test-'));
    t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
    const file=path.join(tmp,'voice.wav');
    execFileSync('ffmpeg',['-v','error','-i',path.join(root,'audio/d6/d6c9202d954b.mp3'),'-ac','1','-ar','48000',file]);
    args.push('--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+file);
  }
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');
    const file=url.pathname.slice('/app/'.length)||'index.html';
    const mime={html:'text/html',css:'text/css',js:'text/javascript',mp3:'audio/mpeg',png:'image/png',svg:'image/svg+xml',webmanifest:'application/manifest+json'};
    const type=mime[file.split('.').pop()];
    if(!url.pathname.startsWith('/app/')||!type||!/^(?:audio\/(?:m\/)?(?:[\da-f]{2}\/)?)?[a-z\d.-]+$/.test(file)||!fs.existsSync(path.join(root,file)))return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':type});
    res.end(fs.readFileSync(path.join(root,file)));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const browser=await chromium.launch({args,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('dialog',dialog=>dialog.accept());
  t.after(()=>assert.deepEqual(errors,[]));
  page.setDefaultTimeout(8000);
  await page.addInitScript(()=>{
    window.starts=[];
    window.SpeechRecognition=class {
      start(track){starts.push([this.lang,track.kind])}
      stop(){
        this.onresult({resultIndex:0,results:[[{transcript:'이름이 모예요'}]]});
        this.onend();
      }
      abort(){this.onend()}
    };
    const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.mics=[];
    navigator.mediaDevices.getUserMedia=async opts=>{
      const stream=await original(opts);
      mics.push(stream.getAudioTracks()[0]);
      return stream;
    };
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/app/#speaking');
  await page.waitForSelector('#sp-scene');
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  return page;
}

test('focus practice, local upload, WAV export, denial recovery, contrast and links back to the lesson',async t=>{
  const p=await setup(t);
  const action=a=>p.locator('[data-sp="'+a+'"]').first().click();
  const text=()=>p.textContent('.sp-prompt h3');
  assert.equal(await text(),'이름이 뭐예요?');
  await action('part');
  assert.equal(await text(),'이름이');
  const mp3=await p.evaluate(()=>KoreanAudio.url('이름이'));
  await p.check('#sp-asr');
  await p.setInputFiles('#sp-file',path.join(root,mp3));
  await p.waitForSelector('.sp-analysis');
  assert.equal(await p.evaluate(()=>starts.length),0);
  assert.equal(await p.evaluate(()=>Speaking.summary().count),'0 / 42');
  const [download]=await Promise.all([p.waitForEvent('download'),action('save')]);
  const wav=fs.readFileSync(await download.path());
  assert.equal(wav.subarray(0,4).toString(),'RIFF');
  assert.equal(wav.readUInt32LE(40),wav.length-44);
  await action('delete');
  assert.equal(await p.locator('.sp-result').count(),0);
  await action('part');
  await p.setInputFiles('#sp-file',{name:'bad.wav',mimeType:'audio/wav',buffer:Buffer.from('invalid')});
  await p.waitForFunction(()=>document.querySelector('#sp-status').textContent.includes('无法读取'));
  await p.evaluate(()=>navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('denied','NotAllowedError')));
  await action('record');
  await p.waitForSelector('#sp-status.warn');
  assert.match(await p.textContent('#sp-status'),/权限未开启/);
  assert.equal(await p.evaluate(()=>starts.length),0);
  await p.selectOption('#sp-scene','6');
  assert.deepEqual((await p.locator('.sp-contrast button').allTextContents()).map(t=>t.trim()),['달','탈','딸']);
  await p.selectOption('#sp-scene','7');
  assert.equal(await p.locator('.sp-contrast button').count(),2);
  for(const tab of ['study','grammar','listening','exam']){
    await p.evaluate(n=>switchTab(n),tab);
    assert.equal(new URL(p.url()).hash,'');
    if(tab==='listening'){
      await p.click('[data-ex="choose:1:0"]');
      await p.click('[data-ex="grade"]');
    }
    if(tab==='exam'){
      await p.click('[data-ex="start:listening"]');
      assert.equal(await p.locator('#panel-exam .sp-link').count(),0);
      await p.click('[data-ex="submit"]');
      await p.locator('[data-ex="goto:0"]').first().click();
    }
    const src=p.locator('#panel-'+tab+' [data-practice-ko]:visible').first();
    const expected=await src.getAttribute('data-practice-ko');
    await src.click();
    assert.equal(await text(),expected);
    assert.equal(await p.isChecked('#sp-asr'),false);
    await action('back');
    assert.equal(await src.getAttribute('data-practice-ko'),expected);
  }
});

test('offline microphone A/B, opt-in transcript difference, clearing tracks and private state',{
  skip:spawnSync('ffmpeg',['-version']).status!==0
},async t=>{
  const p=await setup(t,true);
  await p.evaluate(async()=>{await (await fetch(KoreanAudio.url('이름이 뭐예요?'))).arrayBuffer()});
  await p.context().setOffline(true);
  await p.reload();
  const record=async()=>{
    await p.locator('[data-sp=record]').last().click();
    await p.waitForSelector('#sp-meter');
    await p.waitForTimeout(2060);
    await p.click('[data-sp=stop]');
    await p.waitForSelector('.sp-analysis');
  };
  await record();
  assert.match(await p.textContent('.sp-analysis'),/用时接近/);
  assert.equal(await p.evaluate(()=>starts.length),0);
  await p.click('[data-sp=both]');
  await p.check('#sp-asr');
  await record();
  assert.deepEqual(await p.evaluate(()=>starts),[['ko-KR','audio']]);
  assert.equal(await p.textContent('.sp-diff'),'뭐모');
  assert.ok(await p.isVisible('[data-sp=previous]'));
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.hanteum_speaking_v1)),{index:0,attempts:{0:2}});
  await p.locator('[data-sp=record]').first().click();
  await p.waitForSelector('#sp-meter');
  await p.click('[data-tab=home]');
  assert.deepEqual(await p.evaluate(()=>mics.map(t=>t.readyState)),['ended','ended','ended']);
  await p.evaluate(()=>switchTab('speaking'));
  assert.equal(await p.locator('.sp-result').count(),0);
  assert.equal(await p.isChecked('#sp-asr'),false);
});

test('classroom voice can compare two unscripted takes offline, uses no recognizer and releases its own microphone',{
  skip:spawnSync('ffmpeg',['-version']).status!==0
},async t=>{
  const p=await setup(t,true);
  const act=k=>p.click('[data-bkv="'+k+'"]');
  const start=async()=>{
    await act('start');
    await p.waitForSelector('#bkv-meter');
    await p.waitForFunction(()=>document.getElementById('bkv-meter')?.value>.04);
  };
  await p.evaluate(()=>switchTab('books',{id:'K4B-09',role:'act'}));
  await p.context().setOffline(true);
  await p.reload();
  await p.waitForSelector('#bk-record');
  const first=await p.evaluate(()=>JSON.stringify(state.bookStudy));
  await start();
  await p.waitForFunction(()=>document.getElementById('bkv-time').textContent.startsWith('0:01'));
  await act('finish');
  await act('play0');
  assert.equal(await p.innerText('[data-bkv=play0]'),'停止');
  await start();
  await p.waitForFunction(()=>document.getElementById('bkv-time').textContent.startsWith('0:01'));
  await act('finish');
  assert.equal(await p.locator('.bkv-row').count(),2);
  await act('play1');
  const [file]=await Promise.all([p.waitForEvent('download'),act('save1')]);
  const wav=fs.readFileSync(await file.path());
  assert.equal(wav.subarray(0,4).toString(),'RIFF');
  assert.equal(wav.readUInt32LE(40),wav.length-44);
  assert.equal(await p.evaluate(()=>JSON.stringify(state.bookStudy)),first);
  await act('clear');
  assert.equal(await p.locator('.bkv-row').count(),0);
  await start();
  await p.click('.bk-part[data-bk-part="grammar"]');
  assert.equal(await p.locator('#bk-record').count(),0);
  await p.click('.bk-part[data-bk-part="class"]');
  assert.equal(await p.locator('.bkv-row').count(),0);
  await start();
  await p.click('[data-tab=home]');
  assert.deepEqual(await p.evaluate(()=>mics.map(t=>t.readyState)),['ended','ended','ended','ended']);
  assert.deepEqual(await p.evaluate(()=>starts),[]);
  await p.evaluate(()=>switchTab('books'));
  await p.evaluate(()=>navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('denied','NotAllowedError')));
  await act('start');
  await p.waitForFunction(()=>document.querySelector('.bkv-note')?.textContent.includes('权限未开启'));
  assert.equal(await p.locator('[data-bkv=start]').count(),1);
});
