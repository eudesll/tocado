import { t, getLocale } from '../i18n/index.ts'; /* music.js — Tons, círculo das quintas e trechos padrão. */

// Nomes das notas por idioma: solfejo em português e espanhol, letras em inglês.
const SOLFEGE = {
  pt: { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' },
  es: { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' }
};
const QUALITY = { pt: ['maior', 'menor'], es: ['mayor', 'menor'], en: ['major', 'minor'] };

/** Nome de uma nota escrita com letra ("C#", "Eb") no idioma atual: "Dó#", "Mi♭", "E♭". */
export function noteLocal(letterName) {
  const m = /^([A-G])([#b♭]?)$/.exec(String(letterName || '').trim());
  if (!m) return letterName || '';
  const acc = m[2] === '#' ? '#' : m[2] ? '♭' : '';
  const names = SOLFEGE[getLocale()];
  return (names ? names[m[1]] : m[1]) + acc;
}

/** Nome do tom no idioma atual: "Dó menor", "C minor", "Do menor". */
export function keyDisplayName(symbol) {
  const m = /^([A-G][#b]?)(m?)$/.exec(String(symbol || '').trim());
  if (!m) return '';
  const q = QUALITY[getLocale()] || QUALITY.pt;
  return noteLocal(m[1]) + ' ' + (m[2] ? q[1] : q[0]);
}

export const CIRCLE_MAJOR = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#', 'F'];
export const CIRCLE_MINOR = ['Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'A#m', 'Fm', 'Cm', 'Gm', 'Dm'];

export const SECTION_PRESETS = ['Intro', 'Verso 1', 'Pré-refrão', 'Refrão', 'Verso 2', 'Ponte', 'Solo', 'Final'];

/** Nome do tom para mostrar no idioma atual, ou o símbolo se não for conhecido. */
export function songKeyLabel(song) {
  if (!song || !song.key) return '';
  return keyDisplayName(song.key) || song.keyName || song.key;
}

export function circleIndex(key) {
  if (!key) return -1;
  return /m$/.test(key) ? CIRCLE_MINOR.indexOf(key) : CIRCLE_MAJOR.indexOf(key);
}

export function keyCaption(key) {
  if (!key) return t('Sem tom definido nesta música. Cadastre um tom para destacá-lo no círculo.');
  const isMinor = /m$/.test(key);
  const index = circleIndex(key);
  if (index < 0) return t('Tom {tom} — não mapeado no círculo das quintas.', { tom: key });
  const relative = isMinor ? CIRCLE_MAJOR[index] : CIRCLE_MINOR[index];
  return t('Tom {tom} ({nome}). Tonalidade relativa: {relativa} ({nomeRelativa}).', {
    tom: key,
    nome: keyDisplayName(key),
    relativa: relative,
    nomeRelativa: keyDisplayName(relative)
  });
}

export const markLetter = (i) => String.fromCharCode(65 + (i % 26));

/** Unidades avaliadas no ensaio: os trechos, ou a música inteira. */
export function practiceUnits(song) {
  return song.sections && song.sections.length ? song.sections : [{ id: 'full', name: t('Música inteira'), confidence: 3 }];
}
