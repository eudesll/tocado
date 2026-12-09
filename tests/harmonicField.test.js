/* Campo harmônico: graus, qualidades, grafia no tom e funções. */
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { harmonicField, chordInfo } from '../src/lib/chords.js';

const symbols = (...args) => harmonicField(...args).map((d) => d.symbol);

test('Dó maior em tríades e tétrades', () => {
  assert.deepEqual(symbols('C', 'maior', false), ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°']);
  assert.deepEqual(symbols('C', 'maior', true), ['C7M', 'Dm7', 'Em7', 'F7M', 'G7', 'Am7', 'Bm7(b5)']);
  assert.deepEqual(
    harmonicField('C', 'maior', true).map((d) => d.roman),
    ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'viiø']
  );
  assert.deepEqual(
    harmonicField('C')
      .map((d) => d.fn)
      .join(''),
    'TSTSDTD'
  );
});

test('grafia correta no tom: Fá# maior tem Mi#°, Si♭ maior usa bemóis', () => {
  assert.deepEqual(symbols('F#', 'maior'), ['F#', 'G#m', 'A#m', 'B', 'C#', 'D#m', 'E#°']);
  assert.deepEqual(symbols('Bb', 'maior', true), ['Bb7M', 'Cm7', 'Dm7', 'Eb7M', 'F7', 'Gm7', 'Am7(b5)']);
  // O acorde por trás de E#° é o F° do dicionário.
  const e = harmonicField('F#', 'maior')[6];
  assert.equal(e.rootId, 'F');
  assert.equal(chordInfo(e.rootId, e.quality).notes.length, 3);
});

test('menores: natural e harmônico', () => {
  assert.deepEqual(symbols('A', 'natural', true), ['Am7', 'Bm7(b5)', 'C7M', 'Dm7', 'Em7', 'F7M', 'G7']);
  assert.deepEqual(symbols('A', 'harmonico', true), ['Am7M', 'Bm7(b5)', 'C+', 'Dm7', 'E7', 'F7M', 'G#°7']);
  assert.deepEqual(symbols('Eb', 'natural'), ['Ebm', 'F°', 'Gb', 'Abm', 'Bbm', 'Cb', 'Db']);
});

test('todo grau aponta para um acorde que o dicionário conhece', () => {
  for (const root of ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) {
    for (const mode of ['maior', 'natural', 'harmonico']) {
      for (const tet of [false, true]) {
        harmonicField(root, mode, tet).forEach((d) => assert.ok(chordInfo(d.rootId, d.quality), root + ' ' + mode + ' ' + d.symbol));
      }
    }
  }
});
