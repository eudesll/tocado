/* Idiomas: toda chave usada no código tem tradução em inglês e espanhol,
 * com as mesmas variáveis {…}; e as funções de idioma se comportam. */
import { test, afterEach, beforeAll } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { t, tx, setLocale, getLocale, catalogOf, loadLocale } from '../src/i18n/index.ts';
import { DYNAMIC_KEYS } from '../src/i18n/dynamic.ts';
import { keyDisplayName, noteLocal } from '../src/lib/music.js';
import { plural } from '../src/lib/text.js';
import { formatInterval } from '../src/lib/srs.ts';

afterEach(() => setLocale('pt'));
beforeAll(async () => {
  await loadLocale('en');
  await loadLocale('es');
});

function files(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === 'i18n' ? [] : files(p);
    return /\.(jsx?|ts)$/.test(n) ? [p] : [];
  });
}

/** Primeiro argumento de uma chamada a partir de `start` (logo depois do "("). */
function firstArg(src, start) {
  let depth = 0;
  let quote = null;
  for (let j = start; j < src.length; j++) {
    const c = src[j];
    if (quote) {
      if (c === '\\') j++;
      else if (c === quote) quote = null;
    } else if (c === "'" || c === '"' || c === '`') quote = c;
    else if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) {
      if (depth === 0) return src.slice(start, j);
      depth--;
    } else if (c === ',' && depth === 0) return src.slice(start, j);
  }
  return '';
}

function usedKeys() {
  const keys = new Set(DYNAMIC_KEYS);
  const lit = /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g;
  for (const f of files('src')) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/(?<![\w.])(t|tx)\(/g)) {
      for (const s of firstArg(src, m.index + m[0].length).matchAll(lit)) {
        const v = (s[1] ?? s[2]).replace(/\\'/g, "'");
        if (/[A-Za-zÀ-ú]/.test(v) && v !== 'timeout') keys.add(v);
      }
    }
    for (const m of src.matchAll(/(?<![\w.])plural\(([^)]*)\)/g)) {
      for (const s of m[1].matchAll(/'([^']+)'/g)) keys.add(s[1]);
    }
    for (const m of src.matchAll(/\b(?:text|openLabel)="([^"]+)"/g)) keys.add(m[1]);
  }
  return keys;
}

const vars = (s) => [...s.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]).sort();

for (const id of ['en', 'es']) {
  test('catálogo ' + id + ' traduz toda chave usada no código, com as mesmas variáveis', () => {
    const catalog = catalogOf(id);
    const missing = [...usedKeys()].filter((k) => !(k in catalog));
    assert.deepEqual(missing, []);
    const badVars = Object.entries(catalog).filter(([k, v]) => vars(k).join() !== vars(v).join());
    assert.deepEqual(badVars, []);
  });
}

test('en e es têm exatamente as mesmas chaves', () => {
  assert.deepEqual(Object.keys(catalogOf('en')).sort(), Object.keys(catalogOf('es')).sort());
});

test('t traduz, preenche variáveis e cai no português quando falta', async () => {
  assert.equal(getLocale(), 'pt');
  assert.equal(t('Nova música'), 'Nova música');
  await setLocale('en');
  assert.equal(t('Nova música'), 'New song');
  assert.equal(t('Ensaiar {nome}', { nome: 'Cigano' }), 'Practice Cigano');
  assert.equal(t('Texto que não existe'), 'Texto que não existe');
  await setLocale('es');
  assert.equal(t('Hoje'), 'Hoy');
  const parts = tx('Usar {tom}', { tom: { el: 'Am' } });
  assert.deepEqual(parts, ['Usar ', { el: 'Am' }]);
});

test('notas, tons, plurais e intervalos mudam com o idioma', async () => {
  assert.equal(keyDisplayName('Am'), 'Lá menor');
  assert.equal(noteLocal('Bb'), 'Si♭');
  await setLocale('en');
  assert.equal(keyDisplayName('Am'), 'A minor');
  assert.equal(keyDisplayName('F#'), 'F# major');
  assert.equal(plural(3, 'música', 'músicas'), '3 songs');
  assert.equal(formatInterval(1), '1 day');
  assert.equal(formatInterval(60), '2 months');
  await setLocale('es');
  assert.equal(keyDisplayName('Am'), 'La menor');
  assert.equal(keyDisplayName('C'), 'Do mayor');
  assert.equal(formatInterval(14), '14 días');
});
