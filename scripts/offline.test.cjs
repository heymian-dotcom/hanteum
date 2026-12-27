// Integration test for HTTPS-equivalent localhost on a nested path.
// Run with Playwright and Chromium installed: node --test scripts/offline.test.cjs
const {test} = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const base = path.resolve(__dirname, '..');
const types = {'.html':'text/html','.png':'image/png','.svg':'image/svg+xml',
  '.js':'text/javascript','.css':'text/css','.mp3':'audio/mpeg','.webmanifest':'application/manifest+json'};

test('nested install, MP3 byte ranges, offline playback and controlled update', async t => {
  let offline = false, revision = 1;
  const server = http.createServer((req,res) => {
    const url = new URL(req.url, 'http://localhost');
    if (offline) return res.writeHead(503).end();
    if (url.pathname === '/setup') return res.writeHead(200, {'Content-Type':'text/html'}).end('setup');
    if (!url.pathname.startsWith('/study/')) return res.writeHead(404).end();
    const file = url.pathname.slice(7) || 'index.html';
    if (!types[path.extname(file)] || !fs.existsSync(path.join(base,file))) return res.writeHead(404).end();
    let data = fs.readFileSync(path.join(base,file));
    if (file === 'sw.js' && revision === 2) data = data.toString().replace(/SHELL_PREFIX \+ 'v\d+'/, "SHELL_PREFIX + 'test-next'");
    if (file === 'index.html' && revision === 2) data = data.toString().replace('</body>','<div id="new-version"></div></body>');
    res.writeHead(200, {'Content-Type':types[path.extname(file)],'Cache-Control':'no-store'});
    res.end(data);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(45000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin + '/setup');
  await page.evaluate(async () => {
    await caches.open('some-other-app');
    await caches.open('hanteum-offline-v9');
    await caches.open('hanteum-shell:' + location.origin + '/other/:v7');
  });
  await page.goto(origin + '/study/');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const initial = await page.evaluate(async () => {
    const keys = await caches.keys();
    const name = keys.find(k => k.startsWith('hanteum-shell:' + location.origin + '/study/:'));
    const cache = await caches.open(name);
    return {keys, name, files:(await cache.keys()).map(req=>new URL(req.url).pathname.slice(7))};
  });
  assert(initial.keys.includes('some-other-app'));
  assert(initial.keys.includes('hanteum-shell:' + origin + '/other/:v7'));
  assert(!initial.keys.includes('hanteum-offline-v9'));
  for (const file of fs.readdirSync(base).filter(f=>/\.(js|css|svg|png|webmanifest|html)$/.test(f))) {
    assert(initial.files.includes(file), 'Not cached: ' + file);
  }
  assert(initial.files.includes('audio/index.js') && initial.files.includes(''));
  const files = await page.evaluate(async () => {
    const lines = listeningBank.flatMap(g=>g.lines);
    const pair = ['m','f'].map(sex=>lines.filter(([v])=>v===sex).sort((a,b)=>a[1].length-b[1].length)[0]);
    const urls = pair.map(([v,txt])=>KoreanAudio.url(txt,v));
    const r = await fetch(urls[0], {headers:{Range:'bytes=0-1'}});
    await fetch(urls[1]);
    return {status:r.status, size:(await r.blob()).size, pair, urls};
  });
  assert.equal(files.status,206);
  assert.equal(files.size,2);
  offline = true;
  await page.context().setOffline(true);
  await page.goto(origin + '/study/index.html?installed=true');
  const output = await page.evaluate(async ({pair,urls}) => {
    const parts = [];
    for (const range of ['bytes=-17','bytes=0-4','bytes=3-','bytes=999999999-']) {
      const res = await fetch(urls[0], {headers:{Range:range}});
      parts.push([res.status, (await res.blob()).size]);
    }
    const size = (await (await fetch(urls[0])).blob()).size;
    let lines = [];
    const played = await KoreanAudio.play(pair, {rate:1.5, onLine:i=>lines.push(i)});
    return {parts, size, lines, played};
  }, files);
  assert.deepEqual(output.parts, [[206,17],[206,5],[206,output.size-3],[416,0]]);
  assert.equal(output.played,true);
  assert.deepEqual(output.lines,[0,1]);
  offline = false;
  revision = 2;
  await page.context().setOffline(false);
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
  await page.locator('#app-update button').first().click();
  await page.locator('#new-version').waitFor({state:'attached'});
  await page.waitForFunction(async old => !(await caches.keys()).includes(old), initial.name);
  await page.waitForLoadState('load');
  const survived = await page.evaluate(async urls => {
    const cache = await caches.open('hanteum-audio-v1');
    return Promise.all(urls.map(async url=>!!(await cache.match(url))));
  },files.urls);
  assert.deepEqual(survived, [true,true]);
  assert.deepEqual(errors, []);
});
