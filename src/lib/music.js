/* music.js — Tons, círculo das quintas e trechos padrão. */

export const KEY_NAMES = {
  C: 'Dó maior',
  'C#': 'Dó# maior',
  D: 'Ré maior',
  'D#': 'Ré# maior',
  E: 'Mi maior',
  F: 'Fá maior',
  'F#': 'Fá# maior',
  G: 'Sol maior',
  'G#': 'Sol# maior',
  A: 'Lá maior',
  'A#': 'Lá# maior',
  B: 'Si maior',
  Cm: 'Dó menor',
  'C#m': 'Dó# menor',
  Dm: 'Ré menor',
  'D#m': 'Ré# menor',
  Em: 'Mi menor',
  Fm: 'Fá menor',
  'F#m': 'Fá# menor',
  Gm: 'Sol menor',
  'G#m': 'Sol# menor',
  Am: 'Lá menor',
  'A#m': 'Lá# menor',
  Bm: 'Si menor'
};

export const CIRCLE_MAJOR = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#', 'F'];
export const CIRCLE_MINOR = ['Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'A#m', 'Fm', 'Cm', 'Gm', 'Dm'];

export const SECTION_PRESETS = ['Intro', 'Verso 1', 'Pré-refrão', 'Refrão', 'Verso 2', 'Ponte', 'Solo', 'Final'];

export function keyDisplayName(symbol) {
  if (!symbol) return '';
  return KEY_NAMES[String(symbol).trim()] || '';
}

/** Nome do tom para mostrar: "Dó menor", ou o símbolo se não for conhecido. */
export function songKeyLabel(song) {
  if (!song || !song.key) return '';
  return song.keyName || keyDisplayName(song.key) || song.key;
}

export function circleIndex(key) {
  if (!key) return -1;
  return /m$/.test(key) ? CIRCLE_MINOR.indexOf(key) : CIRCLE_MAJOR.indexOf(key);
}

export function keyCaption(key) {
  if (!key) return 'Sem tom definido nesta música. Cadastre um tom para destacá-lo no círculo.';
  const isMinor = /m$/.test(key);
  const index = circleIndex(key);
  if (index < 0) return 'Tom ' + key + ' — não mapeado no círculo das quintas.';
  const relative = isMinor ? CIRCLE_MAJOR[index] : CIRCLE_MINOR[index];
  return 'Tom ' + key + ' (' + (KEY_NAMES[key] || '') + '). Tonalidade relativa: ' + relative + ' (' + (KEY_NAMES[relative] || '') + ').';
}

export const markLetter = (i) => String.fromCharCode(65 + (i % 26));

/** Unidades avaliadas no ensaio: os trechos, ou a música inteira. */
export function practiceUnits(song) {
  return song.sections && song.sections.length ? song.sections : [{ id: 'full', name: 'Música inteira', confidence: 3 }];
}
