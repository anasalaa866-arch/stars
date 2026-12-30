// ═══════════════════════════════════════════════════════════════════
//  Cafelax Stars — Service Worker (v241 · 2026-11-28)
//  ───────────────────────────────────────────────────────────────────
//  اللي كان غلط في النسخة القديمة:
//   ١) urlsToCache فيه '/CafelaxStars.html' وهو مش موجود في الريبو
//      (الملف اسمه index.html). و cache.addAll بترفض الكل لو ملف
//      واحد مش لاقيه — يعني التنصيب كان بيفشل من أساسه.
//   ٠) وقبل ده كله: التسجيل نفسه كان بمسار مطلق '/service-worker.js'
//      والصفحة تحت /stars/ — فكان بيرجع 404 والـ SW معمرهوش اتسجّل.
//   ٢) الـ fetch كان cache-first لكل حاجة من غير أي مراجعة للشبكة:
//      أول ما index.html يتكاش، الموبايل بيفضل على نفس النسخة للأبد.
//      ده معناه إن أي تحديث لـ Stars مش بيوصل لمديري المحلات اللي
//      فتحوا التطبيق قبل كده، إلا لو مسحوا بيانات الموقع بإيدهم.
//   ٣) CACHE_NAME ثابت 'v1' وماتغيّرش، فتنضيف الكاش القديم عمره
//      ما اشتغل.
//
//  اللي اتعمل: الصفحة نفسها بقت network-first — أي نسخة جديدة توصل
//  على طول، والكاش بيشتغل وقت قطع النت بس. باقي الملفات cache-first
//  مع تحديث في الخلفية. يعني مش هتحتاج تزوّد رقم نسخة مع كل رفعة.
// ═══════════════════════════════════════════════════════════════════
const CACHE = 'cafelax-stars-v281';
// 🖼️ صور الأصناف المصغّرة — الصفحة بتملاها (posWarmImages) وبتفضل مع كل تحديث
const IMG_CACHE = 'cafelax-stars-img';

// ⚠️ كل المسارات نسبية: الصفحة متستضافة تحت /stars/ على GitHub Pages،
//    والمسار المطلق '/...' بيروح على الروت ويرجع 404 — وده اللي كان
//    بيخلّي التنصيب يفشل من أساسه.
// الثابت بس — index.html متعمّد مش هنا عشان ييجي من الشبكة دايماً
const STATIC = [
  './manifest.json',
  './prep-core.js?v=2',
  'https://cdn.jsdelivr.net/npm/sortablejs@1.15.0/Sortable.min.js'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // كل ملف لوحده — ملف ناقص مايوقّفش التنصيب كله زي ما كان بيحصل
    await Promise.all(STATIC.map(u =>
      cache.add(u).catch(e => console.warn('[SW] اتعدّى', u, e.message))
    ));
    // 📶 v279: نسخة احتياطي من الصفحة. من غيرها أول فتح من غير نت بعد أي تحديث كان بيطلع فاضي (الكاش القديم بيتمسح)
    await fetch('./', { cache:'no-store' }).then(r => r.ok && cache.put('./', r)).catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n !== CACHE && n !== IMG_CACHE).map(n => {
      console.log('[SW] بيمسح كاش قديم:', n);
      return caches.delete(n);
    }));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if(req.method !== 'GET') return;
  if(req.url.includes('/api/')) return;        // الـ API من الشبكة دايماً

  let url;
  try{ url = new URL(req.url); }catch(e){ return; }

  const isPage = req.mode === 'navigate'
              || req.destination === 'document'
              || url.pathname === '/'
              || url.pathname.endsWith('.html');

  // ── الصفحة: الشبكة الأول ──
  if(isPage){
    // ⚡ v241: النت الضعيف — بنستنى الشبكة أقل من ثانية بس. لو اتأخرت، بنفتح النسخة
    //   المحفوظة على طول، والشبكة بتكمّل في الخلفية وتحفظ النسخة الجديدة للمرة الجاية.
    event.respondWith((async () => {
      const netP = fetch(req, { cache: 'no-store' }).then(async net => {
        if(net && net.ok){
          const cache = await caches.open(CACHE);
          await cache.put(req, net.clone()).catch(()=>{});
        }
        return net;
      });
      event.waitUntil(netP.catch(()=>{}));
      try{
        const cached = await caches.match(req) || await caches.match('./');
        if(!cached) return await netP;
        const net = await Promise.race([netP, new Promise(r => setTimeout(() => r(null), 800))]);
        return (net && net.ok) ? net : cached;
      }catch(e){
        // مفيش نت — هات آخر نسخة متكاشة
        return (await caches.match(req))
            || (await caches.match('./'))
            || new Response('مفيش اتصال بالنت، ومفيش نسخة محفوظة.',
                 { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  // ── صور الأصناف المصغّرة: من الجهاز، ولو مش محفوظة بتنزل مرة وتتحفظ ──
  if(url.hostname === 'cdn.shopify.com' && url.searchParams.get('width') === '240'){
    event.respondWith((async () => {
      const cache = await caches.open(IMG_CACHE);
      const hit = await cache.match(req.url, { ignoreVary: true });
      if(hit) return hit;
      try{
        const res = await fetch(req.url, { mode:'cors', credentials:'omit', headers:{ Accept:'image/webp,*/*' } });
        if(res.ok){ event.waitUntil(cache.put(req.url, res.clone()).catch(()=>{})); return res; }
      }catch(e){}
      return fetch(req);
    })());
    return;
  }

  // ── باقي الملفات: الكاش الأول مع تحديث في الخلفية ──
  event.respondWith((async () => {
    const cached = await caches.match(req);
    const fetching = fetch(req).then(res => {
      if(res && ((res.status === 200 && res.type === 'basic')
                 || /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname))){   // الخط كان بيأخّر أول رسم مع النت البطيء
        const copy = res.clone();   // لازم تتنسخ دلوقتي قبل ما الصفحة تقرا الرد
        caches.open(CACHE).then(c => c.put(req, copy).catch(()=>{}));
      }
      return res;
    }).catch(() => cached);
    return cached || fetching;
  })());
});

// ═══ 🔔 v247: إشعارات المندوب ═══
self.addEventListener('push', event => {
  let d = {};
  try{ d = event.data ? event.data.json() : {}; }catch(e){ d = { title:'Stars', body: event.data ? event.data.text() : '' }; }
  const icon = './icons/icon-192x192.png', badge = './icons/icon-96x96.png';
  event.waitUntil(self.registration.showNotification(d.title || 'Stars', {
    body: d.body || '', tag: d.tag || 'stars', renotify: true, silent: !!d.silent,
    icon, badge, dir: 'rtl', lang: 'ar', vibrate: d.silent ? [] : [200, 100, 200],
    data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || './', self.registration.scope).href;
  const ofd = new URL(url).searchParams.get('ofd');
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type:'window', includeUncontrolled:true });
    const c = list.find(w => w.url.startsWith(self.registration.scope));
    if(c){ await c.focus(); if(ofd) c.postMessage({ type:'push-open', ofd }); return; }
    await self.clients.openWindow(url);
  })());
});
