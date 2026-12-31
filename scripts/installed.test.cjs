const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setup,chromium,webkit}=require('./study-context.cjs');

for(const engine of [chromium,...(process.env.HANTEUM_WEBKIT?[webkit]:[])]){
  test(engine.name()+' checks the installed version, restores missing study files and preserves progress offline',async t=>{
    const p=await setup(t,engine,engine===webkit?320:390);
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
    const endpoint=p.url();
    await p.tap('.dy-tasks [data-act=grammar]');
    await p.tap('#today-grammar [data-answer="1"]');
    const initial=await p.evaluate(async()=>{
      const key=(await caches.keys()).find(n=>n.startsWith('hanteum-shell:'+location.href+':'));
      const shell=await caches.open(key);
      const name=new URL('course-contrasts.js',location.href).href;
      const url=KoreanAudio.url(Daily.questions('grammar',Daily.today().grammar[0])[0].full);
      const bytes=(await (await fetch(url)).arrayBuffer()).byteLength;
      return {key,name,removed:await shell.delete(name),url,bytes,answer:Daily.today().grammar[0]};
    });
    assert.ok(initial.removed&&initial.bytes>800);
    await p.tap('#btn-settings');
    assert.ok(initial.key.endsWith((await p.innerText('#app-version')).split(' ').pop()));
    const waitText=part=>p.waitForFunction(s=>document.querySelector('#offline-status').textContent.includes(s),part);
    const shot=async label=>{
      const layout=await p.evaluate(()=>{
        const root=document.querySelector('#modal-settings>div');
        return {top:root.scrollTop-(window.wasAt??=root.scrollTop),extraWidth:root.scrollWidth-root.clientWidth,
          height:document.querySelector('.cr-install').offsetHeight};
      });
      assert.equal(layout.top,0,label+' leaves the settings where they were');
      assert.ok(layout.extraWidth<=1,label+' overflow: '+layout.extraWidth+'px');
      if(process.env.HANTEUM_SCREEN_DIR)await p.screenshot({animations:'disabled',path:process.env.HANTEUM_SCREEN_DIR+'/restore-'+engine.name()+'-'+label+'.png'});
      return layout.height;
    };
    await waitText('缺少 1 个文件');
    // The version stands at the end of the settings.
    await p.locator('#check-updates').evaluate(b=>b.scrollIntoView({block:'center'}));
    const height=await shot('missing');
    // While the settings slide in, Playwright finds the button unstable and tries again from
    // other scroll positions. That would move the page, not the app.
    await p.evaluate(()=>Promise.all(document.querySelector('#modal-settings').getAnimations({subtree:true}).map(x=>x.finished)));
    await p.tap('#check-updates');
    await waitText('已补齐教材');
    assert.equal(await shot('ready'),height,'update status keeps the daily controls in place');
    assert.equal(await p.locator('.cr-install').getAttribute('data-ready'),'true');
    const restored=await p.evaluate(async init=>{
      const shell=await caches.open(init.key);
      const course=await shell.match(init.name);
      const audio=await (await caches.open('hanteum-audio-v1')).match(init.url);
      return [!!course,(await audio.arrayBuffer()).byteLength,Daily.today().grammar[0]];
    },initial);
    assert.deepEqual(restored,[true,initial.bytes,initial.answer]);
    p.blockOrigin();
    if(engine===chromium)await p.context().setOffline(true);
    await p.goto(endpoint+'index.html?launch=screen');
    await p.waitForSelector('.dy-tasks');
    await p.tap('#btn-settings');
    await waitText('文字教材可离线使用');
    assert.equal(await p.evaluate(()=>Curriculum.cases.flat().length),1170);
    assert.deepEqual(await p.evaluate(()=>Daily.today().grammar[0]),initial.answer);
    await p.tap('#btn-close-settings');
    await p.evaluate(()=>switchTab('grammar'));
    await p.tap('#today-grammar [data-lesson="0"]');
    assert.match(await p.innerText('#today-grammar'),/1 \/ 2/);
  });
}
