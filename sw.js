// 离线可用：有网时取最新版并更新缓存，没网或网慢时用缓存里的那份。
const CACHE = 'cinesub-v2';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const cached = () => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'));
  // no-cache：每次都向服务器核对是否有新版，不用浏览器里可能过期 10 分钟的副本
  const fresh = fetch(req.url, { cache: 'no-cache' }).then(res => {
    // 带查询参数的（版本检查）不存，免得缓存越积越多
    if (res.ok && !new URL(req.url).search) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  // 网络 2.5 秒内没回应就先用缓存，影院里信号差也能马上打开
  const timeout = new Promise(resolve => setTimeout(resolve, 2500)).then(cached);
  e.respondWith(Promise.race([fresh.catch(cached), timeout]).then(r => r || fresh));
});
