// Keeps the game for the next time, so that it starts fast and without the net, and never in the way of a newer one:
// The page itself always comes from the net, if there is one. Everything it needs has a mark of its contents in its address
// (vite.config.js), so what is kept under an address never goes out of date. A page is kept only together with all its files.
// To get rid of all this, publish a file here that only says: registration.unregister().
const BOX = 'under-the-c', HOME = new URL('./', location).href, PATIENCE = 5000; // ms
const lasting = (url) => /\/assets\/[^/]+-[\w-]{8}\.\w+$/.test(url.pathname) || /^\?[0-9a-f]{8}$/.test(url.search);
/** The same for every version of a file. */
const name = (url) => new URL(url).pathname.replace(/(\/assets\/[^/]+)-[\w-]{8}(\.\w+)$/, '$1$2');

/** Keeps a page once all that it names is here, and lets go of what neither it nor the one before needs. */
let last = Promise.resolve(); // one page after the other: the tidying up for one must not take away what the next has just brought
const store = (page) => (last = last.catch(() => {}).then(() => put(page)));
async function put(page) {
  const box = await caches.open(BOX), html = await page.text(), files = [...html.matchAll(/["(](\.\/[^")]+)/g)].map((m) => new URL(m[1], HOME)).filter(lasting).map(String);
  const was = await (await box.match(HOME))?.text(); if (was === html) return;
  await Promise.all([...new Set(files)].map(async (f) => { if (await box.match(f)) return; const r = await fetch(f); if (!r.ok) throw new Error(f); await box.put(f, r); }));
  await box.put(HOME, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  const names = new Set(files.map(name)); // the page before this one may still be open
  for (const { url } of await box.keys()) if (names.has(name(url)) && !files.includes(url) && !was?.includes(url.slice(HOME.length))) await box.delete(url);
}
async function keep(url, answer) {
  if (!answer.ok || answer.status !== 200) return;
  const box = await caches.open(BOX); await box.put(url, answer);
}

addEventListener('install', (e) => { skipWaiting(); e.waitUntil(fetch(HOME, { cache: 'no-cache' }).then((r) => r.ok && store(r)).catch(() => {})); });
addEventListener('activate', (e) => e.waitUntil(clients.claim()));
addEventListener('fetch', (e) => {
  const { request: q } = e, url = new URL(q.url);
  if (q.method !== 'GET' || url.origin !== location.origin || q.cache === 'no-store' || q.headers.has('range')) return;
  if (q.mode === 'navigate') {
    if (url.origin + url.pathname !== HOME) return;
    const net = fetch(q, { cache: 'no-cache' }), copy = net.then((r) => r.ok && r.clone());
    e.waitUntil(copy.then((r) => r && store(r)).catch(() => {}));
    e.respondWith((async () => {
      const kept = await caches.match(HOME); if (!kept) return net;
      // A net that is there but does not answer gets some time. The new page is kept when it does come, for the next time.
      return Promise.race([net.then((r) => (r.status >= 500 ? kept : r), () => kept), new Promise((r) => setTimeout(r, PATIENCE, kept))]);
    })());
  } else if (lasting(url)) {
    e.respondWith(caches.match(q.url).then((kept) => kept ?? fetch(q).then((r) => { e.waitUntil(keep(q.url, r.clone())); return r; })));
  } else e.respondWith(fetch(q).then((r) => { e.waitUntil(keep(q.url, r.clone())); return r; }).catch(async (x) => (await caches.match(q.url)) ?? Promise.reject(x)));
});
