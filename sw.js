// Bump this version whenever a shell file changes. Installation is atomic. A new
// shell waits until existing tabs close or the user accepts the update.
const SHELL_PREFIX = 'hanteum-shell:' + self.registration.scope + ':';
const CACHE_NAME = SHELL_PREFIX + 'v27';
const AUDIO_CACHE_NAME = 'hanteum-audio-v1';
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './icon.svg', './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable.png',
  './book-catalog.js', './book-forms.js', './book-words.js', './book-lessons.js', './book-activities.js', './book-output.js', './book-goals.js', './book-resources.js', './book-patterns.js', './book-pattern-ui.js', './book-topics.js', './book-topic-ui.js', './book-topik.js', './books.js', './book-review.js', './book-record.js', './book-press-ui.js', './book-references.js', './book-grammar.js', './book-ui.js', './books.css',
  './search-fold.js', './course.css', './course-lexicon.js', './course-examples.js', './course-inflect.js', './course-contrasts.js', './course-reference.js', './course-senses.js', './course-grammar.js', './course-skills.js', './course-culture.js', './course-topics.js', './curriculum.js', './dict-inflate.js', './course-ui.js', './audio-packs.js',
  './study-plan.js', './study-companions.js', './study-exercises.js', './plan-ui.js', './plan.css', './daily.css', './daily-material.js', './daily-readings.js', './course-texts.js', './course-forms.js', './contexts.js', './daily.js', './daily-ui.js',
  './seoul.svg', './audio/index.js', './voice.js', './academy.js', './academy.css', './nav.js', './nav.css',
  './advanced.js', './reading-plus.js', './listening-data.js', './writing.js',
  './speaking-data.js', './recorder.js', './mic-worklet.js', './acoustic.js',
  './pronunciation.js', './speaking.js', './speaking.css',
  './writing.css', './papers.js', './exam.js', './offline.js', './sw.js',
  './firebase-config.js', './ai-account.js', './ai-old.js', './study-transfer.js', './ai-teach.js', './ai-openai.js', './ai-claude.js', './ai.js', './ai-talk.js', './ai-worklet.js', './ai-context.js', './ai-ui.js', './ai-voice.js', './ai.css'
];
const shell = new Set(ASSETS.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache =>
    cache.addAll([...shell].map(url => new Request(url, {cache:'reload'})))
  ));
});

// A settings check uses metadata only, never reads the full lexicon into
// memory. Only a manual check can restore evicted files of this revision.
async function checkShell(repair) {
  const cache = await caches.open(CACHE_NAME);
  const keys = new Set((await cache.keys()).map(r => r.url));
  const missing = [...shell].filter(url => !keys.has(url));
  const version = CACHE_NAME.slice(SHELL_PREFIX.length);
  let remaining = missing.length;
  if (repair && remaining && !self.registration.waiting && !self.registration.installing) {
    const response = await fetch(self.location.href, {cache:'no-store'});
    const marker = "const CACHE_NAME = SHELL_PREFIX + '" + version + "';";
    if (response.ok && (await response.text()).includes(marker)) {
      await cache.addAll(missing.map(url => new Request(url, {cache:'reload'})));
      remaining = 0;
    }
  }
  return {version, remaining, repaired:missing.length-remaining};
}

self.addEventListener('message', event => {
  if (event.data?.type === 'CHECK_SHELL' && event.ports[0]) {
    const port = event.ports[0];
    event.waitUntil(checkShell(event.data.repair === true)
      .then(info => port.postMessage(info)).catch(() => port.postMessage({error:true})));
    return;
  }
  if (event.data === 'SKIP_WAITING' || event.data?.type === 'SKIP_WAITING') {
    event.waitUntil(self.skipWaiting());
  }
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key =>
      /^hanteum-offline-v[1-9]$/.test(key) ||
      (key.startsWith(SHELL_PREFIX) && key !== CACHE_NAME));
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  const url = new URL(req.url);
  // A launcher can append tracking parameters to the app's navigation URL.
  if (req.mode === 'navigate') { url.search = ''; url.hash = ''; }
  if (shell.has(url.href)) {
    event.respondWith(caches.open(CACHE_NAME).then(cache =>
      cache.match(url.href)).then(cached => cached || fetch(req)));
    return;
  }
  const path = req.url.slice(self.registration.scope.length);
  if (/^audio\/(?:m\/)?[a-f0-9]{2}\/[a-f0-9]{12}\.mp3$/.test(path)) {
    event.respondWith(audioResponse(req));
  }
});

// Both Chrome and Safari can request MP3 byte ranges, including Safari's initial
// bytes=0-1 format probe. Cache a complete 200 response and return only the
// requested bytes. The Cache API rejects attempts to store a 206 response.
async function audioResponse(req) {
  let cache, response;
  try {
    cache = await caches.open(AUDIO_CACHE_NAME);
    response = await cache.match(req.url);
  } catch { /* Private mode may disable Cache Storage. */ }
  if (!response) {
    response = await fetch(req.url);
    if (response.status !== 200 || !response.headers.get('content-type')?.startsWith('audio/')) return response;
    if (cache) {
      try { await cache.put(req.url, response.clone()); } catch { /* Still play if the cache is full. */ }
    }
  }
  const range = /^bytes=(\d*)-(\d*)$/i.exec(req.headers.get('range') || '');
  if (!range || (!range[1] && !range[2])) return response;
  const blob = await response.blob();
  const size = blob.size;
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
  if (start > end || start >= size) {
    return new Response(null, {status:416, headers:{'Content-Range':'bytes */' + size}});
  }
  return new Response(blob.slice(start, end + 1), {status:206, headers:{
    'Accept-Ranges':'bytes', 'Content-Type':'audio/mpeg',
    'Content-Length':String(end - start + 1),
    'Content-Range':'bytes ' + start + '-' + end + '/' + size
  }});
}
