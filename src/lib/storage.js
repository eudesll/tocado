/* =========================================================================
 * storage.js — Persistência local-first.
 *
 * Usa IndexedDB (bem mais espaço que o localStorage, que trava perto de 5 MB
 * e enchia com as fotos dos cantores). Na primeira execução migra os dados da
 * chave antiga do localStorage. Sem IndexedDB (navegadores muito antigos ou
 * testes), cai para o localStorage.
 * ========================================================================= */
import { defaultState, normalizeStored } from './sanitize.js';

// Chave legada preservada: alterá-la perderia os dados de quem usa a versão antiga.
export const LEGACY_KEY = 'repertorio_musical_v1';
const DB_NAME = 'tocado';
const DB_STORE = 'kv';
const STATE_KEY = 'state';

function hasIndexedDb() {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch (e) {
    return false;
  }
}

let dbPromise = null;
function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('IndexedDB bloqueado por outra aba'));
    });
  }
  return dbPromise;
}

function idb(mode, fn) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, mode);
    const store = tx.objectStore(DB_STORE);
    const req = fn(store);
    tx.oncomplete = () => resolve(req && req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transação cancelada'));
  }));
}

function readLegacy() {
  try {
    const raw = globalThis.localStorage && globalThis.localStorage.getItem(LEGACY_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.warn('Dados antigos ilegíveis no localStorage:', e);
    return null;
  }
}

function clean(raw) {
  if (!raw) return defaultState();
  const result = normalizeStored(raw);
  if (result.ok) return result.state;
  console.warn('Dados locais inválidos; iniciando um estado vazio.', result.error);
  return defaultState();
}

/** Qual mecanismo está em uso: 'indexeddb' ou 'localstorage'. */
export const backend = hasIndexedDb() ? 'indexeddb' : 'localstorage';

/** Carrega o estado, migrando do localStorage na primeira vez. */
export async function load() {
  if (backend === 'localstorage') return clean(readLegacy());
  try {
    const stored = await idb('readonly', (s) => s.get(STATE_KEY));
    if (stored) return clean(stored);
    const legacy = readLegacy();
    const state = clean(legacy);
    if (legacy) {
      await idb('readwrite', (s) => s.put(state, STATE_KEY));
      // Mantém uma cópia renomeada por segurança em vez de apagar de vez.
      try {
        globalThis.localStorage.setItem(LEGACY_KEY + '_migrado', '1');
        globalThis.localStorage.removeItem(LEGACY_KEY);
      } catch (e) { /* sem espaço: a cópia antiga continua lá */ }
    }
    return state;
  } catch (e) {
    console.error('IndexedDB indisponível; usando o localStorage.', e);
    return clean(readLegacy());
  }
}

/** Salva o estado. Retorna true/false. */
export async function save(state) {
  if (backend === 'localstorage') {
    try {
      globalThis.localStorage.setItem(LEGACY_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.error('Falha ao salvar dados:', e);
      return false;
    }
  }
  try {
    await idb('readwrite', (s) => s.put(state, STATE_KEY));
    return true;
  } catch (e) {
    console.error('Falha ao salvar dados:', e);
    return false;
  }
}

export async function clear() {
  try {
    if (backend === 'indexeddb') await idb('readwrite', (s) => s.delete(STATE_KEY));
    globalThis.localStorage && globalThis.localStorage.removeItem(LEGACY_KEY);
    return true;
  } catch (e) {
    console.error('Falha ao limpar dados:', e);
    return false;
  }
}

/** Espaço usado/disponível na origem (quando o navegador informa). */
export async function quota() {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const { usage, quota: total } = await navigator.storage.estimate();
      return { usage: usage || 0, quota: total || 0 };
    }
  } catch (e) { /* sem suporte */ }
  return null;
}

/** Pede ao navegador para não apagar os dados sob pressão de espaço. */
export async function persist() {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch (e) { /* sem suporte */ }
  return false;
}
