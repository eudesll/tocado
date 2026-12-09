/* =========================================================================
 * chords.js — Dicionário de acordes: fórmulas, nomes, leitura de cifra e
 * posições no violão.
 *
 * As posições não vêm de uma tabela: para cada acorde o app procura formas
 * tocáveis no braço (até 4 casas de abertura, baixo na tônica, todas as notas
 * essenciais presentes, no máximo 4 dedos contando a pestana) e mostra as
 * mais confortáveis primeiro.
 * ========================================================================= */
import { t } from '../i18n/index.ts';
import { noteLocal } from './music.js';

export const ROOTS = [
  { id: 'C', pc: 0 },
  { id: 'C#', pc: 1 },
  { id: 'D', pc: 2 },
  { id: 'Eb', pc: 3 },
  { id: 'E', pc: 4 },
  { id: 'F', pc: 5 },
  { id: 'F#', pc: 6 },
  { id: 'G', pc: 7 },
  { id: 'Ab', pc: 8 },
  { id: 'A', pc: 9 },
  { id: 'Bb', pc: 10 },
  { id: 'B', pc: 11 }
];

/**
 * Tipos de acorde. intervals: semitons a partir da tônica; required: os que
 * não podem faltar no violão (a quinta justa costuma ser omitida).
 */
export const QUALITIES = [
  { id: '', label: 'maior', pt: 'maior', intervals: [0, 4, 7], required: [0, 4, 7] },
  { id: 'm', label: 'menor', pt: 'menor', intervals: [0, 3, 7], required: [0, 3, 7] },
  { id: '7', label: '7', pt: 'com sétima', intervals: [0, 4, 7, 10], required: [0, 4, 10] },
  { id: 'm7', label: 'm7', pt: 'menor com sétima', intervals: [0, 3, 7, 10], required: [0, 3, 10] },
  { id: '7M', label: '7M', pt: 'com sétima maior', intervals: [0, 4, 7, 11], required: [0, 4, 11] },
  { id: 'm7M', label: 'm7M', pt: 'menor com sétima maior', intervals: [0, 3, 7, 11], required: [0, 3, 11] },
  { id: '6', label: '6', pt: 'com sexta', intervals: [0, 4, 7, 9], required: [0, 4, 9] },
  { id: 'm6', label: 'm6', pt: 'menor com sexta', intervals: [0, 3, 7, 9], required: [0, 3, 9] },
  { id: '9', label: '9', pt: 'com sétima e nona', intervals: [0, 4, 7, 10, 14], required: [0, 4, 10, 14] },
  { id: 'add9', label: 'add9', pt: 'com nona', intervals: [0, 4, 7, 14], required: [0, 4, 14] },
  { id: 'm9', label: 'm9', pt: 'menor com sétima e nona', intervals: [0, 3, 7, 10, 14], required: [0, 3, 10, 14] },
  { id: 'sus4', label: 'sus4', pt: 'com quarta suspensa', intervals: [0, 5, 7], required: [0, 5, 7] },
  { id: 'sus2', label: 'sus2', pt: 'com segunda suspensa', intervals: [0, 2, 7], required: [0, 2, 7] },
  { id: '7sus4', label: '7sus4', pt: 'com sétima e quarta', intervals: [0, 5, 7, 10], required: [0, 5, 10] },
  { id: 'm7(b5)', label: 'm7(♭5)', pt: 'meio-diminuto', intervals: [0, 3, 6, 10], required: [0, 3, 6, 10] },
  { id: '°', label: '°', pt: 'diminuto', intervals: [0, 3, 6], required: [0, 3, 6] },
  { id: '°7', label: '°7', pt: 'diminuto com sétima', intervals: [0, 3, 6, 9], required: [0, 3, 6, 9] },
  { id: '+', label: '+', pt: 'aumentado', intervals: [0, 4, 8], required: [0, 4, 8] },
  { id: '5', label: '5', pt: 'power chord (tônica e quinta)', intervals: [0, 7], required: [0, 7] }
];

const INTERVAL_NAMES = {
  0: 'tônica',
  2: '2ª maior',
  3: '3ª menor',
  4: '3ª maior',
  5: '4ª justa',
  6: '5ª diminuta',
  7: '5ª justa',
  8: '5ª aumentada',
  9: '6ª maior',
  10: '7ª menor',
  11: '7ª maior',
  14: '9ª maior'
};
// No °7, o intervalo de 9 semitons é a 7ª diminuta.
const intervalName = (q, i) => t(q.id === '°7' && i === 9 ? '7ª diminuta' : INTERVAL_NAMES[i]);

const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Bemóis para tônicas com bemol, para Fá e para menores que pedem bemol. */
function prefersFlats(root, q) {
  if (root.id.includes('b') || root.id === 'F') return true;
  const minorish = /^m|°|b5/.test(q.id);
  return minorish && ['C', 'D', 'G'].includes(root.id);
}

export const findRoot = (id) => ROOTS.find((r) => r.id === id) || null;
export const findQuality = (id) => QUALITIES.find((q) => q.id === id) || null;

/** Notas, intervalos e nomes de um acorde. */
export function chordInfo(rootId, qualityId) {
  const root = findRoot(rootId);
  const q = findQuality(qualityId);
  if (!root || !q) return null;
  const names = prefersFlats(root, q) ? FLATS : SHARPS;
  const notes = q.intervals.map((i) => {
    const pc = (root.pc + i) % 12;
    return { pc, interval: i, name: i === 0 ? root.id : names[pc], intervalName: intervalName(q, i) };
  });
  notes.forEach((n) => {
    n.nameLocal = noteLocal(n.name);
  });
  return {
    root,
    quality: q,
    symbol: root.id + q.id,
    nameLocal: noteLocal(root.id) + ' ' + t(q.pt),
    notes
  };
}

/** Lê uma cifra digitada ("F#m7", "Bb7M", "C°", "Am7(b5)", "Gsus4"). */
export function parseChord(text) {
  const t = String(text || '')
    .trim()
    .replace(/♭/g, 'b')
    .replace(/♯/g, '#')
    .replace(/\s+/g, '');
  const m = /^([A-Ga-g])([#b]?)(.*)$/.exec(t);
  if (!m) return null;
  let rootId = m[1].toUpperCase() + m[2];
  const enh = { Db: 'C#', 'D#': 'Eb', Gb: 'F#', 'G#': 'Ab', 'A#': 'Bb', Cb: 'B', Fb: 'E', 'E#': 'F', 'B#': 'C' };
  if (enh[rootId]) rootId = enh[rootId];
  let rest = m[3]
    .replace(/^(maj7|M7|7\+|Δ7?)$/, '7M')
    .replace(/^(m|min)(maj7|M7|7\+)$/, 'm7M')
    .replace(/^min/, 'm')
    .replace(/^(dim7|o7|º7)$/, '°7')
    .replace(/^(dim|o|º)$/, '°')
    .replace(/^(aug|\+5|#5)$/, '+')
    .replace(/^(m7b5|ø|ø7|m7\(b5\)|m7-5|m7\(-5\))$/, 'm7(b5)')
    .replace(/^sus$/, 'sus4')
    .replace(/^(2)$/, 'add9')
    .replace(/^M$/, '');
  if (!findRoot(rootId) || !findQuality(rest)) return null;
  return { root: rootId, quality: rest };
}

/* ---------- Posições no violão ---------- */

export const TUNING = [40, 45, 50, 55, 59, 64]; // Mi2 Lá2 Ré3 Sol3 Si3 Mi4 (6ª → 1ª corda)
const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'E'];
const MAX_FRET = 12;
const SPAN = 3; // casa mais baixa + 3 = 4 casas de abertura

/**
 * Posições tocáveis de um acorde, da mais confortável para a menos.
 * Cada posição: { frets: [6 valores, -1 = corda abafada], baseFret, barre }.
 */
export function guitarVoicings(rootId, qualityId, limit) {
  const info = chordInfo(rootId, qualityId);
  if (!info) return [];
  const pcs = new Set(info.notes.map((n) => n.pc));
  const required = info.quality.required.map((i) => (info.root.pc + i) % 12);
  const rootPc = info.root.pc;
  const found = new Map();

  for (let base = 0; base <= MAX_FRET - SPAN; base++) {
    const lo = Math.max(1, base);
    const hi = base + SPAN;
    const options = TUNING.map((open) => {
      const opts = [-1];
      if (base <= 3 && pcs.has(open % 12)) opts.push(0);
      for (let f = lo; f <= hi; f++) if (pcs.has((open + f) % 12)) opts.push(f);
      return opts;
    });
    const cur = new Array(6);
    const walk = (s) => {
      if (s === 6) {
        consider(cur.slice());
        return;
      }
      for (const f of options[s]) {
        cur[s] = f;
        walk(s + 1);
      }
    };
    const consider = (frets) => {
      const played = frets.map((f, s) => (f < 0 ? null : TUNING[s] + f));
      const first = played.findIndex((p) => p != null);
      if (first < 0 || first > 2) return; // no máximo 2 cordas graves abafadas
      if (played[first] % 12 !== rootPc) return; // baixo na tônica
      const count = played.filter((p) => p != null).length;
      if (count < Math.min(4, info.notes.length + 1) && !(info.quality.id === '5' && count >= 2)) return;
      // Abafadas no meio das cordas tocadas: no máximo uma, e nunca junto de
      // corda solta (vira uma forma estranha de pegar).
      let last = 5;
      while (played[last] == null) last--;
      const inner = frets.slice(first, last + 1).filter((f) => f < 0).length;
      if (inner > 1 || 5 - last > (info.quality.id === '5' ? 3 : 2)) return;
      if (inner && frets.includes(0)) return;
      const have = new Set(played.filter((p) => p != null).map((p) => p % 12));
      if (!required.every((pc) => have.has(pc))) return;
      const fretted = frets.filter((f) => f > 0);
      const minF = fretted.length ? Math.min(...fretted) : 0;
      const maxF = fretted.length ? Math.max(...fretted) : 0;
      if (maxF - minF > SPAN) return;
      // Corda solta só em forma de primeira posição (nada além da 3ª casa).
      const opens = frets.filter((f) => f === 0).length;
      if (opens && maxF > 3) return;
      // Dedos: até 4 casas pressionadas, um dedo cada. Com mais que isso, só
      // com pestana na casa mais baixa — e a pestana não pode passar por
      // corda solta ou abafada.
      let barre = null;
      let fingers = fretted.length;
      if (fretted.length > 4) {
        const idx = frets.map((f, s) => (f === minF ? s : -1)).filter((s) => s >= 0);
        if (idx.length < 2) return;
        const from = idx[0];
        const to =
          frets.length -
          1 -
          frets
            .slice()
            .reverse()
            .findIndex((f) => f >= minF);
        if (frets.slice(from, to + 1).some((f) => f <= 0)) return;
        fingers = fretted.length - idx.length + 1;
        if (fingers > 4) return;
        barre = { fret: minF, from, to: idx[idx.length - 1] };
      }
      const key = frets.join(',');
      if (found.has(key)) return;
      const muted = frets.filter((f) => f < 0).length;
      const score =
        minF * 1.2 + muted * 1.6 + inner * 4 + (maxF - minF) * 0.8 + fingers * 0.5 - opens * 0.6 - count * 0.4 + (first === 0 ? 0 : 0.6);
      found.set(key, { frets, baseFret: minF, region: opens ? 0 : minF, barre, score });
    };
    walk(0);
  }

  const sorted = Array.from(found.values()).sort((a, b) => a.score - b.score);
  // Uma posição por região do braço: evita mostrar variações quase iguais.
  const out = [];
  for (const v of sorted) {
    if (out.some((o) => Math.abs(o.region - v.region) < 2)) continue;
    out.push(v);
    if (out.length >= (limit || 4)) break;
  }
  return out.sort((a, b) => a.region - b.region);
}

/** Notas MIDI de uma posição, da corda grave para a aguda. */
export function voicingMidi(frets) {
  return frets.map((f, s) => (f < 0 ? null : TUNING[s] + f)).filter((n) => n != null);
}

export const stringName = (s) => STRING_NAMES[s];

/* ---------- Campo harmônico ---------- */

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const ROOT_BY_PC = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/**
 * Modos do campo harmônico. Para cada grau: intervalo a partir da tônica,
 * numeral romano, tipo de acorde em tríade e em tétrade, e função harmônica
 * (T tônica, S subdominante, D dominante).
 */
export const FIELD_MODES = {
  maior: {
    label: 'Maior',
    degrees: [
      [0, 'I', '', '7M', 'T'],
      [2, 'ii', 'm', 'm7', 'S'],
      [4, 'iii', 'm', 'm7', 'T'],
      [5, 'IV', '', '7M', 'S'],
      [7, 'V', '', '7', 'D'],
      [9, 'vi', 'm', 'm7', 'T'],
      [11, 'vii°', '°', 'm7(b5)', 'D']
    ]
  },
  natural: {
    label: 'Menor natural',
    degrees: [
      [0, 'i', 'm', 'm7', 'T'],
      [2, 'ii°', '°', 'm7(b5)', 'S'],
      [3, 'III', '', '7M', 'T'],
      [5, 'iv', 'm', 'm7', 'S'],
      [7, 'v', 'm', 'm7', 'D'],
      [8, 'VI', '', '7M', 'S'],
      [10, 'VII', '', '7', 'D']
    ]
  },
  harmonico: {
    label: 'Menor harmônico',
    // III aumentado não tem tétrade no dicionário: fica a tríade (+).
    degrees: [
      [0, 'i', 'm', 'm7M', 'T'],
      [2, 'ii°', '°', 'm7(b5)', 'S'],
      [3, 'III+', '+', '+', 'T'],
      [5, 'iv', 'm', 'm7', 'S'],
      [7, 'V', '', '7', 'D'],
      [8, 'VI', '', '7M', 'S'],
      [11, 'vii°', '°', '°7', 'D']
    ]
  }
};

export const FUNCTION_NAMES = { T: 'tônica', S: 'subdominante', D: 'dominante' };

/** Nome da nota com a letra certa para o grau (ex.: Mi# em Fá# maior). */
function spell(rootId, degreeIndex, pc) {
  const letter = LETTERS[(LETTERS.indexOf(rootId[0]) + degreeIndex) % 7];
  const diff = (((pc - LETTER_PC[letter]) % 12) + 12) % 12;
  const acc = { 0: '', 1: '#', 2: '##', 11: 'b', 10: 'bb' }[diff];
  return acc == null ? ROOT_BY_PC[pc] : letter + acc;
}

/**
 * Campo harmônico de uma tônica.
 * @param {string} rootId  tônica (um id de ROOTS, ex.: 'F#')
 * @param {'maior'|'natural'|'harmonico'} mode
 * @param {boolean} tetrads  true para acordes de quatro notas (7M, m7…)
 * @returns {{ degree: number, roman: string, name: string, symbol: string,
 *   rootId: string, quality: string, fn: 'T'|'S'|'D' }[]}
 */
export function harmonicField(rootId, mode = 'maior', tetrads = false) {
  const root = findRoot(rootId);
  const m = FIELD_MODES[mode];
  if (!root || !m) return [];
  return m.degrees.map(([interval, roman, triad, tetrad, fn], i) => {
    const pc = (root.pc + interval) % 12;
    const quality = tetrads ? tetrad : triad;
    const name = spell(root.id, i, pc);
    return {
      degree: i + 1,
      // Na tétrade, o grau meio-diminuto se escreve com ø (viiø, iiø).
      roman: quality === 'm7(b5)' ? roman.replace('°', 'ø') : roman,
      name,
      symbol: name + quality,
      rootId: ROOT_BY_PC[pc],
      quality,
      fn
    };
  });
}
