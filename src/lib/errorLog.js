/* =========================================================================
 * errorLog.js — Registro local de erros e diagnóstico.
 *
 * Guarda os últimos erros só neste aparelho (nada é enviado a lugar nenhum).
 * Em Ajustes → Diagnóstico dá para ver, copiar e limpar — útil para relatar
 * um problema sem precisar abrir o console do navegador.
 * ========================================================================= */
const KEY = 'tocado_diagnostico_v1';
const MAX = 50;
const listeners = new Set();
// Cópia estável da lista: useSyncExternalStore exige o mesmo objeto enquanto
// nada mudar (uma lista nova a cada leitura faz a tela renderizar sem fim).
let snapshot = null;

function read() {
  try {
    const raw = globalThis.localStorage && globalThis.localStorage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function write(list) {
  snapshot = list.slice(-MAX);
  try {
    globalThis.localStorage && globalThis.localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX)));
  } catch (e) {
    /* armazenamento cheio ou bloqueado: o registro é opcional */
  }
}

/**
 * Registra um erro.
 * @param {'erro'|'promessa'|'servico'|'armazenamento'|'tela'} kind
 * @param {string} message
 * @param {string} [detail]
 */
export function logError(kind, message, detail) {
  const entry = {
    at: new Date().toISOString(),
    kind,
    message: String(message || 'Erro sem mensagem').slice(0, 300),
    detail: detail ? String(detail).slice(0, 1200) : ''
  };
  const list = getLog().map((e) => ({ ...e }));
  // Erros repetidos em sequência viram um só, com contador.
  const last = list[list.length - 1];
  if (last && last.kind === entry.kind && last.message === entry.message) {
    last.count = (last.count || 1) + 1;
    last.at = entry.at;
  } else {
    list.push(entry);
  }
  write(list);
  listeners.forEach((fn) => fn());
  return entry;
}

export function getLog() {
  if (!snapshot) snapshot = read();
  return snapshot;
}

export function clearLog() {
  write([]);
  listeners.forEach((fn) => fn());
}

/** Avisa quando o registro muda (para a tela de Ajustes). */
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let installed = false;
/** Captura erros não tratados da página. */
export function installGlobalHandlers() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (e) => {
    // Erro de carregamento de imagem/recurso não tem e.error; ignorar evita ruído.
    if (!e.error && !e.message) return;
    logError('erro', e.message || (e.error && e.error.message), e.error && e.error.stack);
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    logError('promessa', (r && r.message) || String(r), r && r.stack);
  });
}

/** Texto para colar num relato de problema: versão, ambiente, dados e erros. */
export function diagnosticReport({ version, schema, backend, counts }) {
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const lines = [
    'Tocadô — diagnóstico',
    'Gerado em: ' + new Date().toISOString(),
    'Versão do app: ' + (version || '?') + ' · esquema dos dados: v' + (schema || '?'),
    'Navegador: ' + (nav.userAgent || '?'),
    'Idioma: ' + (nav.language || '?') + ' · online: ' + (nav.onLine === false ? 'não' : 'sim'),
    'Armazenamento: ' + (backend || '?'),
    'Dados: ' +
      Object.entries(counts || {})
        .map(([k, v]) => k + ' ' + v)
        .join(', '),
    ''
  ];
  const log = getLog();
  lines.push(log.length ? 'Últimos erros (' + log.length + '):' : 'Nenhum erro registrado.');
  log
    .slice()
    .reverse()
    .forEach((e) => {
      lines.push('- ' + e.at + ' [' + e.kind + ']' + (e.count > 1 ? ' ×' + e.count : '') + ' ' + e.message);
      if (e.detail) lines.push('  ' + e.detail.split('\n').slice(0, 4).join('\n  '));
    });
  return lines.join('\n');
}
