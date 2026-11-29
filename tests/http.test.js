import { test, vi, afterEach } from 'vitest';
import assert from 'node:assert/strict';
import * as Net from '../src/lib/http.js';

afterEach(() => {
  vi.unstubAllGlobals();
  Net.clearCache();
});

test('getJson deduplica chamadas simultâneas e usa cache', async () => {
  let calls = 0;
  let resolveFetch;
  vi.stubGlobal('fetch', () => {
    calls++;
    return new Promise((resolve) => {
      resolveFetch = resolve;
    });
  });
  const url = 'https://api.exemplo.com/dados';

  const first = Net.getJson(url, { timeout: 1000 });
  const second = Net.getJson(url, { timeout: 1000 });
  assert.equal(first, second);
  assert.equal(calls, 1);

  resolveFetch({ ok: true, json: async () => ({ valor: 1 }) });
  assert.deepEqual(await first, { valor: 1 });

  const cached = await Net.getJson(url, { timeout: 1000 });
  assert.deepEqual(cached, { valor: 1 });
  assert.equal(calls, 1);

  Net.clearCache();
  const afterClear = Net.getJson(url, { timeout: 1000 });
  assert.notEqual(afterClear, first);
  assert.equal(calls, 2);
  resolveFetch({ ok: true, json: async () => ({ valor: 2 }) });
  assert.deepEqual(await afterClear, { valor: 2 });
});

test('getJson rejeita respostas HTTP de erro', async () => {
  vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
  await assert.rejects(Net.getJson('https://api.exemplo.com/erro'), /HTTP 404/);
});

test('request aborta e rejeita por timeout', async () => {
  vi.stubGlobal('fetch', () => new Promise(() => {}));
  await assert.rejects(Net.request('https://api.exemplo.com/lento', { timeout: 20 }), /Tempo esgotado/);
});

test('withTimeout devolve fallback sem rejeitar', async () => {
  const value = await Net.withTimeout(new Promise(() => {}), 20, 'fallback');
  assert.equal(value, 'fallback');
});

test('withTimeout preserva resolução e rejeição da promessa original', async () => {
  assert.equal(await Net.withTimeout(Promise.resolve('ok'), 100, 'x'), 'ok');
  await assert.rejects(Net.withTimeout(Promise.reject(new Error('falha')), 100, 'x'), /falha/);
});

/** CacheStorage mínimo em memória para testar o cache persistente. */
function fakeCaches() {
  const stores = new Map();
  return {
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const map = stores.get(name);
      return {
        match: async (url) => (map.has(url) ? map.get(url).clone() : undefined),
        put: async (url, res) => {
          map.set(url, res);
        }
      };
    },
    delete: async (name) => stores.delete(name),
    stores
  };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

test('getJson guarda no aparelho e usa a cópia quando a rede cai', async () => {
  const fake = fakeCaches();
  vi.stubGlobal('caches', fake);
  let up = true;
  let calls = 0;
  vi.stubGlobal('fetch', async () => {
    calls++;
    if (!up) throw new TypeError('Failed to fetch');
    return { ok: true, status: 200, json: async () => ({ letra: 'lá lá' }) };
  });
  const url = 'https://lrclib.net/api/search?q=teste';
  assert.deepEqual(await Net.getJson(url), { letra: 'lá lá' });
  await flush();
  // Memória limpa: vem do aparelho, sem rede.
  Net.clearCache();
  assert.deepEqual(await Net.getJson(url), { letra: 'lá lá' });
  assert.equal(calls, 1);
  // Cópia vencida + rede fora: ainda devolve a cópia.
  Net.clearCache();
  up = false;
  assert.deepEqual(await Net.getJson(url, { persistTtl: 1 }), { letra: 'lá lá' });
  await Net.clearPersistentCache();
  await assert.rejects(Net.getJson(url), /Failed to fetch/);
});

test('falha de serviço é avisada e registrada; 404 não é falha', async () => {
  const { getLog, clearLog } = await import('../src/lib/errorLog.js');
  clearLog();
  const seen = [];
  const off = Net.onServiceIssue((e) => seen.push(e));
  vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
  await assert.rejects(Net.getJson('https://api.lyrics.ovh/v1/a/b'));
  assert.equal(seen.length, 0);
  vi.stubGlobal('fetch', async () => ({ ok: false, status: 503, json: async () => ({}) }));
  await assert.rejects(Net.getJson('https://itunes.apple.com/search?term=x'));
  vi.stubGlobal('fetch', async () => {
    throw new TypeError('Failed to fetch');
  });
  await assert.rejects(Net.getJson('https://lrclib.net/api/search?q=y'));
  off();
  assert.deepEqual(
    seen.map((e) => [e.service, e.reason]),
    [
      ['Apple Music', 'http'],
      ['LRCLIB (letras)', 'rede']
    ]
  );
  const log = getLog();
  assert.equal(log.length, 2);
  assert.match(log[0].message, /Apple Music: erro do servidor \(HTTP 503\)/);
  // A consulta (com o nome da música) não vai para o registro.
  assert.ok(!log[1].detail.includes('?'));
});

test('serviceOf dá nomes amigáveis', () => {
  assert.equal(Net.serviceOf('https://itunes.apple.com/search?x'), 'Apple Music');
  assert.equal(Net.serviceOf('https://pt.wikipedia.org/w/api.php'), 'Wikipédia');
  assert.equal(Net.serviceOf('https://exemplo.com/a'), 'exemplo.com');
});

test('registro de erros devolve a mesma lista enquanto nada muda', async () => {
  const { getLog, logError, clearLog } = await import('../src/lib/errorLog.js');
  clearLog();
  const a = getLog();
  assert.equal(getLog(), a);
  logError('erro', 'falhou');
  logError('erro', 'falhou');
  const b = getLog();
  assert.notEqual(b, a);
  assert.equal(getLog(), b);
  assert.equal(b.length, 1);
  assert.equal(b[0].count, 2);
});
