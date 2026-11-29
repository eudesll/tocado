/* =========================================================================
 * http.js — Cliente HTTP compartilhado
 *
 * - Timeout, cancelamento e deduplicação de chamadas simultâneas.
 * - Cache em memória (minutos) e cache persistente (Cache Storage, 7 dias)
 *   das respostas JSON: buscar de novo a mesma música não gasta rede, e sem
 *   internet o app ainda usa o que já buscou antes.
 * - Quando um serviço externo não responde (sem rede, tempo esgotado, erro
 *   do servidor), avisa quem estiver ouvindo (onServiceIssue) e registra no
 *   diagnóstico. "Não encontrado" (404) não é falha do serviço.
 * ========================================================================= */
import { logError } from './errorLog.js';

export const DEFAULT_TIMEOUT = 12000;
export const DEFAULT_TTL = 10 * 60 * 1000; // 10 minutos em memória
export const PERSIST_TTL = 7 * 24 * 60 * 60 * 1000; // 7 dias no aparelho
export const API_CACHE = 'tocado-api-v1';

let cache = Object.create(null);
const inflight = Object.create(null);
const issueListeners = new Set();

const SERVICES = [
  [/(^|\.)itunes\.apple\.com$/, 'Apple Music'],
  [/(^|\.)mzstatic\.com$/, 'Apple Music'],
  [/(^|\.)lrclib\.net$/, 'LRCLIB (letras)'],
  [/(^|\.)lyrics\.ovh$/, 'Lyrics.ovh (letras)'],
  [/(^|\.)wikipedia\.org$/, 'Wikipédia'],
  [/(^|\.)noembed\.com$/, 'YouTube (dados do vídeo)']
];

/** Nome amigável do serviço por trás de uma URL. */
export function serviceOf(url) {
  let host = '';
  try {
    host = new URL(url).hostname;
  } catch (e) {
    return 'serviço externo';
  }
  const hit = SERVICES.find(([re]) => re.test(host));
  return hit ? hit[1] : host;
}

/** Ouve falhas de serviços externos: fn({ service, reason, url }). */
export function onServiceIssue(fn) {
  issueListeners.add(fn);
  return () => issueListeners.delete(fn);
}

class HttpError extends Error {
  constructor(status) {
    super('HTTP ' + status);
    this.status = status;
  }
}

function isOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/** Classifica a falha: null quando não é culpa do serviço (ex.: 404). */
function issueReason(err) {
  if (isOffline()) return 'offline';
  if (err && err.timeout) return 'timeout';
  if (err instanceof HttpError) return err.status >= 500 || err.status === 429 ? 'http' : null;
  return 'rede'; // TypeError do fetch: DNS, CORS, conexão recusada…
}

function report(url, err) {
  const reason = issueReason(err);
  if (!reason) return;
  const service = serviceOf(url);
  logError(
    'servico',
    service +
      ': ' +
      (reason === 'offline'
        ? 'sem internet'
        : reason === 'timeout'
          ? 'não respondeu a tempo'
          : reason === 'http'
            ? 'erro do servidor (' + err.message + ')'
            : 'falha de rede'),
    String(url).split('?')[0]
  );
  issueListeners.forEach((fn) => fn({ service, reason, url }));
}

/** Executa fetch com AbortController e timeout. */
export function request(url, options = {}) {
  const timeout = options.timeout == null ? DEFAULT_TIMEOUT : options.timeout;
  let controller = null;
  try {
    if (typeof globalThis.AbortController === 'function') controller = new globalThis.AbortController();
  } catch (e) {
    controller = null;
  }

  const init = {
    method: options.method || 'GET',
    headers: options.headers || { Accept: 'application/json' },
    cache: options.cache || 'default'
  };
  if (controller) init.signal = controller.signal;
  if (options.body != null) init.body = options.body;

  let timer = null;
  const fetchPromise = globalThis.fetch(url, init);
  const timed = new Promise((resolve, reject) => {
    timer = setTimeout(() => {
      if (controller) controller.abort();
      const err = new Error('Tempo esgotado após ' + Math.round(timeout / 1000) + ' s');
      err.timeout = true;
      reject(err);
    }, timeout);
  });

  return Promise.race([fetchPromise, timed])
    .then((response) => {
      clearTimeout(timer);
      if (!response.ok) throw new HttpError(response.status);
      return response;
    })
    .catch((err) => {
      clearTimeout(timer);
      if (options.report !== false) report(url, err);
      throw err;
    });
}

/* ---------- Cache persistente ---------- */

function persistentCache() {
  try {
    if (typeof caches === 'undefined' || (typeof window !== 'undefined' && window.isSecureContext === false)) return null;
    return caches.open(API_CACHE);
  } catch (e) {
    return null;
  }
}

async function readPersisted(url, maxAge, opening) {
  if (!opening) return null;
  try {
    const store = await opening;
    const res = await store.match(url);
    if (!res) return null;
    const at = Number(res.headers.get('x-tocado-at')) || 0;
    if (maxAge != null && Date.now() - at > maxAge) return null;
    return await res.json();
  } catch (e) {
    return null;
  }
}

async function writePersisted(url, data) {
  const opening = persistentCache();
  if (!opening) return;
  try {
    const store = await opening;
    await store.put(
      url,
      new Response(JSON.stringify(data), {
        headers: { 'content-type': 'application/json', 'x-tocado-at': String(Date.now()) }
      })
    );
  } catch (e) {
    /* cota cheia ou modo privado: segue só com o cache em memória */
  }
}

/** Apaga o cache persistente das buscas. */
export async function clearPersistentCache() {
  try {
    if (typeof caches !== 'undefined') await caches.delete(API_CACHE);
  } catch (e) {
    /* nada a fazer */
  }
  cache = Object.create(null);
}

/**
 * GET JSON com cache e deduplicação de chamadas simultâneas.
 * Ordem: memória → aparelho (até 7 dias) → rede. Se a rede falhar, usa a
 * cópia do aparelho mesmo vencida, antes de desistir.
 */
export function getJson(url, options = {}) {
  const ttl = options.cacheTtl == null ? DEFAULT_TTL : options.cacheTtl;
  const persistTtl = options.persistTtl == null ? PERSIST_TTL : options.persistTtl;
  const cached = cache[url];
  if (ttl > 0 && cached && cached.expires > Date.now()) return Promise.resolve(cached.data);
  if (inflight[url]) return inflight[url];

  const remember = (data) => {
    if (ttl > 0) cache[url] = { data, expires: Date.now() + ttl };
    return data;
  };

  const store = persistTtl > 0 ? persistentCache() : null;
  const promise = (async () => {
    // Sem Cache Storage (testes, http comum), vai direto à rede.
    if (store) {
      const saved = await readPersisted(url, persistTtl, store);
      if (saved != null) return remember(saved);
    }
    try {
      const data = await request(url, options).then((r) => r.json());
      if (store) writePersisted(url, data);
      return remember(data);
    } catch (err) {
      if (store) {
        const stale = await readPersisted(url, null, store);
        if (stale != null) return remember(stale);
      }
      throw err;
    }
  })();

  inflight[url] = promise;
  const cleanup = () => {
    delete inflight[url];
  };
  promise.then(cleanup, cleanup);
  return promise;
}

/** GET binário (áudio, imagem) sem cache. */
export function getArrayBuffer(url, options = {}) {
  return request(url, options).then((response) => response.arrayBuffer());
}

/** Timeout para promessas arbitrárias (não cancela a origem). */
export function withTimeout(promise, ms, fallback) {
  let timer = null;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([promise, timeout]).then(
    (value) => {
      clearTimeout(timer);
      return value;
    },
    (err) => {
      clearTimeout(timer);
      throw err;
    }
  );
}

export function clearCache() {
  cache = Object.create(null);
}
