/* =========================================================================
 * i18n — Idiomas do Tocadô (português, inglês, espanhol).
 *
 * Catálogo no estilo "gettext": o texto em português fica no código e é a
 * própria chave — o código continua legível e, se faltar tradução, aparece o
 * português. Os outros idiomas ficam em en.js e es.js.
 *
 *   t('Nova música')                          → "New song"
 *   t('Ensaiar {título}', { título: s.title }) → "Practice Cigano"
 *   plural(3, 'música', 'músicas')            → "3 songs" (ver lib/text.js)
 *
 * O idioma é escolhido em Ajustes (padrão: o do navegador) e fica salvo no
 * aparelho. Trocar de idioma remonta o app, então qualquer módulo pode chamar
 * t() na hora de desenhar — inclusive fora dos componentes.
 * ========================================================================= */

type Catalog = Record<string, string>;
export type LocaleId = 'pt' | 'en' | 'es';

export const LOCALES = [
  { id: 'pt', label: 'Português', tag: 'pt-BR' },
  { id: 'en', label: 'English', tag: 'en-US' },
  { id: 'es', label: 'Español', tag: 'es-ES' }
];
// Os catálogos chegam sob demanda: quem usa português não baixa os outros.
const CATALOGS: Partial<Record<LocaleId, Catalog>> = {};
const LOADERS: Record<Exclude<LocaleId, 'pt'>, () => Promise<{ default: Catalog }>> = {
  en: () => import('./en.ts'),
  es: () => import('./es.ts')
};

/** Baixa o catálogo de um idioma (uma vez só). */
export async function loadLocale(id: LocaleId): Promise<void> {
  if (id === 'pt' || CATALOGS[id]) return;
  const mod = await LOADERS[id]();
  CATALOGS[id] = mod.default;
}
const KEY = 'tocado_idioma';

function detect(): LocaleId {
  try {
    const saved = globalThis.localStorage && globalThis.localStorage.getItem(KEY);
    if (saved && LOCALES.some((l) => l.id === saved)) return saved as LocaleId;
  } catch (e) {
    /* sem armazenamento */
  }
  const nav = (typeof navigator !== 'undefined' && navigator.language) || 'pt';
  const base = nav.slice(0, 2).toLowerCase();
  return LOCALES.some((l) => l.id === base) ? (base as LocaleId) : 'pt';
}

let current: LocaleId = detect();
const listeners = new Set<(id: LocaleId) => void>();

export const getLocale = (): LocaleId => current;
/** Etiqueta BCP 47 para datas e números (ex.: "pt-BR"). */
export const localeTag = (): string => (LOCALES.find((l) => l.id === current) || LOCALES[0]).tag;

export async function setLocale(id: string): Promise<void> {
  if (!LOCALES.some((l) => l.id === id) || id === current) return;
  await loadLocale(id as LocaleId);
  current = id as LocaleId;
  try {
    globalThis.localStorage && globalThis.localStorage.setItem(KEY, id);
  } catch (e) {
    /* sem armazenamento: vale só nesta visita */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = localeTag();
  listeners.forEach((fn) => fn(current));
}

export function onLocaleChange(fn: (id: LocaleId) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Traduz um texto (a chave é o português) e preenche {variáveis}. */
export function t(text: string, vars?: Record<string, string | number>): string {
  const catalog = CATALOGS[current];
  let out = (catalog && catalog[text]) || text;
  if (vars) out = out.replace(/\{([^{}]+)\}/g, (m: string, k: string) => (vars[k] == null ? m : String(vars[k])));
  return out;
}

/** Só para os testes: o catálogo de um idioma. */
export const catalogOf = (id: LocaleId): Catalog | null => CATALOGS[id] || null;

if (typeof document !== 'undefined') document.documentElement.lang = localeTag();

/** Pronto para desenhar: o catálogo do idioma detectado já chegou. */
export const ready: Promise<void> = loadLocale(current).catch(() => {
  current = 'pt';
});

/**
 * Como t(), mas para frases com elementos no meio (negrito, links):
 *   tx('O tom {tom} foi estimado', { tom: <b>Am</b> })
 * devolve uma lista para usar como filhos no JSX.
 */
export function tx(text: string, vars: Record<string, unknown>): unknown[] {
  const parts = t(text).split(/\{([^{}]+)\}/);
  return parts.map((part, i) => (i % 2 === 1 ? (part in vars ? vars[part] : '{' + part + '}') : part)).filter((p) => p !== '');
}
