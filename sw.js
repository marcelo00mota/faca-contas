/* Faça Contas — service worker (web app instalável).
 *
 * Estratégia:
 * - Páginas (navegação): rede primeiro, para qualquer publicação nova
 *   aparecer na hora; o cache só entra se estiver sem internet.
 * - Arquivos do site (CSS, JS, ícones): cache primeiro e atualiza em
 *   segundo plano (stale-while-revalidate), para abrir rápido e offline.
 * - Só guarda pedidos GET do próprio site. Fontes e outros endereços
 *   externos nunca entram no cache.
 *
 * Ao mudar este arquivo ou os arquivos guardados, suba o número da
 * versão do cache para os aparelhos trocarem a cópia antiga.
 */
"use strict";

var CACHE = "faca-contas-v4";

var ARQUIVOS = [
  "/",
  "/aposentadoria",
  "/quanto-aportar",
  "/guia-juros-compostos",
  "/guia-aposentadoria",
  "/guia-quanto-aportar",
  "/sobre",
  "/privacidade",
  "/assets/style.css",
  "/assets/app.js",
  "/assets/icons/icon-192.png",
  "/assets/icons/icon-512.png",
  "/assets/icons/icon-maskable-512.png",
  "/assets/icons/apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(ARQUIVOS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (nomes) {
        return Promise.all(nomes.map(function (nome) {
          return nome === CACHE ? null : caches.delete(nome);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

function guardar(request, response) {
  if (!response || !response.ok) return response;
  var copia = response.clone();
  caches.open(CACHE).then(function (cache) { cache.put(request, copia); });
  return response;
}

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  /* Páginas: rede primeiro, cache como reserva offline. */
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(function (response) { return guardar(request, response); })
        .catch(function () {
          return caches.match(request, { ignoreSearch: true })
            .then(function (guardada) { return guardada || caches.match("/"); });
        })
    );
    return;
  }

  /* Demais arquivos do site: cache primeiro, rede atualiza atrás. */
  event.respondWith(
    caches.match(request).then(function (guardada) {
      var daRede = fetch(request)
        .then(function (response) { return guardar(request, response); })
        .catch(function () { return guardada; });
      return guardada || daRede;
    })
  );
});
