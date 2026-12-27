const assert=require('node:assert/strict');
const http=require('node:http');
const path=require('node:path');
const fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const base=path.resolve(__dirname,'..');
async function setup(t,engine=chromium,width=390) {
  let blocked=false;
  const server=http.createServer((req,res)=>{
    if(blocked)return req.socket.destroy();
    const url=new URL(req.url,'http://localhost');
    const file=url.pathname.slice(9)||'index.html';
    const type={html:'text/html',js:'application/javascript',css:'text/css',webmanifest:'application/manifest+json',
      xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      mp3:'audio/mpeg',svg:'image/svg+xml',png:'image/png'}[file.split('.').pop()];
    if(!url.pathname.startsWith('/hanteum/')||!type||!/^(audio\/(m\/)?([0-9a-f]{2}\/)?)?[a-z0-9.-]+$/.test(file)
      ||!fs.existsSync(path.join(base,file)))return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':type});
    res.end(fs.readFileSync(path.join(base,file)));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const browser=await engine.launch(engine===webkit?{}:{
    executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  });
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,timezoneId:'Asia/Hong_Kong'});
  p.blockOrigin=()=>{blocked=true};
  p.setDefaultTimeout(12000);p.setDefaultNavigationTimeout(45000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await p.clock.setFixedTime(new Date('2026-12-21T09:00:00+08:00'));
  await p.goto('http://127.0.0.1:'+server.address().port+'/hanteum/');
  await p.waitForSelector('.dy-tasks');
  return p;
}

module.exports={setup,chromium,webkit};
