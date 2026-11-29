/* text.js — Normalização de texto compartilhada (busca sem acentos). */

/** Minúsculas, sem acentos e sem espaços nas pontas. */
export function fold(value) {
  return String(value == null ? '' : value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}

/** Plural simples em português: plural(2, 'música', 'músicas') → "2 músicas". */
export function plural(n, one, many) {
  return n + ' ' + (n === 1 ? one : many);
}

export const pad2 = (n) => (n < 10 ? '0' + n : String(n));

/** Matiz estável (0–359) derivado de um texto, para capas e avatares. */
export function hueOf(value) {
  let h = 0;
  String(value || '')
    .split('')
    .forEach((ch) => {
      h = (h * 31 + ch.charCodeAt(0)) % 360;
    });
  return h;
}
