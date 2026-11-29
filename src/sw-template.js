/* =========================================================================
 * sw.js — Service worker do Tocadô (gerado no build a partir de
 * src/sw-template.js). Guarda o app para abrir e usar offline.
 * Os dados do usuário ficam no IndexedDB. As respostas das buscas externas
 * ficam num cache à parte (tocado-api-v1), gerido pelo app, e são preservadas
 * nas atualizações.
 *
 * A versão nova NÃO assume sozinha: ela espera o app pedir (SKIP_WAITING)
 * quando o usuário toca em "Atualizar", para não trocar o código no meio de
 * um ensaio ou de um cadastro.
 * ========================================================================= */
'use strict';

const CACHE_NAME = 'tocado-__VERSION__';
const PRECACHE = __PRECACHE__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // cache: 'reload' ignora o cache HTTP; sem isso a versão nova pode guardar arquivos velhos.
      cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })))
    )
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME && key !== 'tocado-api-v1' && key.startsWith('tocado')).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  let url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Navegação: rede primeiro (pega a versão publicada); offline, o app em cache.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./'))));
    return;
  }

  // Arquivos com hash no nome nunca mudam: cache primeiro, rede como reserva.
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
    )
  );
});
