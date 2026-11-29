/* =========================================================================
 * storage.js — Persistência local-first.
 *
 * Usa IndexedDB (bem mais espaço que o localStorage, que trava perto de 5 MB
 * e enchia com as fotos dos cantores). Na primeira execução migra os dados da
 * chave antiga do localStorage. Sem IndexedDB (navegadores muito antigos ou
 * testes), cai para o localStorage.
 * ========================================================================= */
import { defaultState, normalizeStored } from './sanitize.ts';
import type { State } from './types.ts';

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

let dbPromise: Promise<IDBDatabase> | null = null;
function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('IndexedDB bloqueado por outra aba'));
    });
  }
  return dbPromise;
}

function idb<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(DB_STORE, mode);
        const store = tx.objectStore(DB_STORE);
        const req = fn(store);
        tx.oncomplete = () => resolve(req && req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('Transação cancelada'));
      })
  );
}

function readLegacy(): unknown {
  try {
    const raw = globalThis.localStorage && globalThis.localStorage.getItem(LEGACY_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.warn('Dados antigos ilegíveis no localStorage:', e);
    return null;
  }
}

function clean(raw: unknown): State {
  if (!raw) return defaultState();
  const result = normalizeStored(raw);
  if (result.ok) return result.state;
  console.warn('Dados locais inválidos; iniciando um estado vazio.', result.error);
  return defaultState();
}

/** Qual mecanismo está em uso: 'indexeddb' ou 'localstorage'. */
export const backend = hasIndexedDb() ? 'indexeddb' : 'localstorage';

/** Carrega o estado, migrando do localStorage na primeira vez. */
/* ---------- Cópia de emergência ao fechar a página ----------
 * Uma gravação no IndexedDB iniciada enquanto a página descarrega pode não
 * terminar. Nesse momento guardamos também uma cópia síncrona no
 * localStorage; ao abrir, ela vale se for a mais recente, e é apagada. */
const PENDING_KEY = 'tocado_pendente_v1';

/** Guarda o estado de forma síncrona (para pagehide). Falha em silêncio se não couber. */
export function savePendingSync(state: State): boolean {
  if (backend !== 'indexeddb') return false;
  try {
    globalThis.localStorage.setItem(PENDING_KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    return false;
  }
}

function takePending(): unknown {
  try {
    const raw = globalThis.localStorage && globalThis.localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    globalThis.localStorage.removeItem(PENDING_KEY);
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

/** Limpa a cópia de emergência depois que o IndexedDB confirmou a gravação. */
export function clearPending(): void {
  try {
    globalThis.localStorage && globalThis.localStorage.removeItem(PENDING_KEY);
  } catch (e) {
    /* nada a fazer */
  }
}

export async function load(): Promise<State> {
  if (backend === 'localstorage') return clean(readLegacy());
  try {
    const pending = takePending();
    if (pending) {
      const state = clean(pending);
      await idb('readwrite', (s) => s.put(state, STATE_KEY));
      return state;
    }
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
      } catch (e) {
        /* sem espaço: a cópia antiga continua lá */
      }
    }
    return state;
  } catch (e) {
    console.error('IndexedDB indisponível; usando o localStorage.', e);
    return clean(readLegacy());
  }
}

/** Salva o estado. Retorna true/false. */
export async function save(state: State): Promise<boolean> {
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

export async function clear(): Promise<boolean> {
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
export async function quota(): Promise<{ usage: number; quota: number } | null> {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const { usage, quota: total } = await navigator.storage.estimate();
      return { usage: usage || 0, quota: total || 0 };
    }
  } catch (e) {
    /* sem suporte */
  }
  return null;
}

/** Pede ao navegador para não apagar os dados sob pressão de espaço. */
export async function persist(): Promise<boolean> {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch (e) {
    /* sem suporte */
  }
  return false;
}
