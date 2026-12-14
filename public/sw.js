// Version du cache. À INCRÉMENTER dès qu'on soupçonne un navigateur de servir
// une version périmée : `activate` supprime tout cache dont la clé diffère, donc
// changer ce numéro purge les anciens fragments chez tous les visiteurs.
// Symptôme typique : l'app marche sur un appareil et pas sur un autre.
const CACHE = 'mcp-v22';
const OFFLINE_URL = '/offline';

// La vitrine ne doit PAS avoir de service worker en cache. Si ce SW se retrouve
// enregistré sur le domaine vitrine (héritage d'une ancienne version), il
// s'auto-détruit : purge des caches, désinscription, puis rechargement des
// onglets → l'utilisateur récupère immédiatement la vraie version fraîche.
const VITRINE_HOSTS = ['moncleanerpro.fr', 'www.moncleanerpro.fr'];
const SELF_DESTRUCT = VITRINE_HOSTS.includes(self.location.hostname);

if (SELF_DESTRUCT) {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', e => {
    e.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: 'window' });
      clients.forEach(c => c.navigate(c.url));
    })());
  });
  // On n'intercepte AUCUNE requête : tout passe par le réseau (contenu frais).
} else {

// On précache la page hors-ligne. Le HTML des navigations est mis en cache au
// fil de l'eau (network-first) pour que l'app puisse S'OUVRIR hors-ligne — la
// fraîcheur est garantie par le versionnage du cache (purge à l'activation) +
// le rechargement sur `controllerchange` après un déploiement.
const PRECACHE = ['/offline'];

// Photos stockées chez Supabase (rapports de ménage, photos de logement, logos) :
// chaque fichier a un chemin unique et ne change jamais, on peut donc le garder
// sur le téléphone et l'afficher instantanément les fois suivantes. Cache à part,
// NON purgé à chaque version de l'app (sinon on retéléchargerait toutes les
// photos après chaque déploiement), et plafonné pour ne pas remplir le téléphone.
const PHOTOS = 'mcp-photos-v1';
const PHOTOS_MAX = 300;

function estPhotoStockee(request, url) {
  return request.destination === 'image'
    && url.hostname.endsWith('.supabase.co')
    && url.pathname.startsWith('/storage/v1/object/public/');
}

async function limiterPhotos() {
  const c = await caches.open(PHOTOS);
  const cles = await c.keys();
  // Les plus anciennes d'abord (ordre d'insertion) : on retire le surplus.
  for (let i = 0; i < cles.length - PHOTOS_MAX; i++) await c.delete(cles[i]);
}

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== PHOTOS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const { request } = e;
  const url = new URL(request.url);

  // Photos Supabase : gardées sur le téléphone (voir PHOTOS plus haut).
  if (request.method === 'GET' && estPhotoStockee(request, url)) {
    e.respondWith((async () => {
      const c = await caches.open(PHOTOS);
      const gardee = await c.match(request);
      if (gardee) return gardee;
      // Une balise <img> demande la photo sans CORS → réponse « opaque », que
      // Chrome compte pour ~7 Mo chacune dans le quota de stockage. Supabase
      // autorise le CORS (Access-Control-Allow-Origin: *) : on la redemande en
      // CORS pour garder une réponse normale, à sa vraie taille.
      let res;
      try { res = await fetch(request.url, { mode: 'cors', credentials: 'omit' }); }
      catch { return fetch(request); }
      if (res.ok) c.put(request, res.clone()).then(limiterPhotos).catch(() => {});
      return res;
    })());
    return;
  }

  if (url.hostname !== location.hostname) return; // pas Supabase / externes
  if (request.method !== 'GET') return;

  // Assets immuables de Next (hashés) : cache-first
  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(
      caches.match(request).then(cached => cached || fetch(request).then(res => {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(request, clone));
        return res;
      }))
    );
    return;
  }

  // Navigations (pages) : réseau d'abord, on met la réponse en cache pour pouvoir
  // rouvrir l'app hors-ligne ; repli = HTML en cache de cette page, sinon la page
  // hors-ligne. Le cache versionné est purgé à chaque déploiement (activate).
  // Réseau faible : s'il ne répond pas en 3 s et qu'une version est gardée, on
  // l'affiche tout de suite (la réponse réseau, si elle arrive, met le cache à
  // jour pour la fois suivante) — au lieu d'un écran blanc dans une cave.
  if (request.mode === 'navigate') {
    e.respondWith((async () => {
      const reseau = fetch(request).then(res => {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(request, clone));
        return res;
      });
      const garde = await caches.match(request);
      if (!garde) {
        try { return await reseau; } catch { return (await caches.match(OFFLINE_URL)) || Response.error(); }
      }
      const delai = new Promise(resolve => setTimeout(() => resolve(garde), 3000));
      try { return await Promise.race([reseau, delai]); } catch { return garde; }
    })());
    return;
  }

  // Autres GET same-origin : réseau, repli cache
  e.respondWith(fetch(request).catch(() => caches.match(request)));
});

// ── Push : afficher la notification système (sonnerie/vibration gérées par l'OS) ──
self.addEventListener('push', e => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch { data = { title: 'MonCleanerPro', body: e.data ? e.data.text() : '' }; }
  const title = data.title || 'MonCleanerPro';
  const options = {
    body: data.body || '',
    icon: '/icon-192.png',
    badge: '/favicon-48.png',
    tag: data.tag || undefined,
    renotify: !!data.tag,
    vibrate: [120, 60, 120],
    data: { url: data.url || '/' },
  };
  e.waitUntil(self.registration.showNotification(title, options));
});

// ── Clic sur la notification : ouvrir / focus l'app sur la bonne page ──
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const client of list) {
        if ('focus' in client) {
          client.navigate(target).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
    })
  );
});
}
