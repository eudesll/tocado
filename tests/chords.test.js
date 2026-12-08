import { test } from 'vitest';
import assert from 'node:assert/strict';
import { chordInfo, parseChord, guitarVoicings, voicingMidi } from '../src/lib/chords.js';

const shapes = (c) => {
  const p = parseChord(c);
  return guitarVoicings(p.root, p.quality, 4).map((v) => v.frets.map((f) => (f < 0 ? 'x' : f)).join(''));
};

test('notas e nomes dos acordes', () => {
  const am7 = chordInfo('A', 'm7');
  assert.equal(am7.symbol, 'Am7');
  assert.equal(am7.nameLocal, 'Lá menor com sétima');
  assert.deepEqual(
    am7.notes.map((n) => n.name),
    ['A', 'C', 'E', 'G']
  );
  assert.deepEqual(
    chordInfo('F', '').notes.map((n) => n.nameLocal),
    ['Fá', 'Lá', 'Dó']
  );
  assert.deepEqual(
    chordInfo('Bb', '7').notes.map((n) => n.name),
    ['Bb', 'D', 'F', 'Ab']
  );
  assert.deepEqual(
    chordInfo('C', '°7').notes.map((n) => n.intervalName),
    ['tônica', '3ª menor', '5ª diminuta', '7ª diminuta']
  );
});

test('lê cifras em várias grafias', () => {
  assert.deepEqual(parseChord('f#m7'), { root: 'F#', quality: 'm7' });
  assert.deepEqual(parseChord('Bbmaj7'), { root: 'Bb', quality: '7M' });
  assert.deepEqual(parseChord('A#'), { root: 'Bb', quality: '' });
  assert.deepEqual(parseChord('Bø'), { root: 'B', quality: 'm7(b5)' });
  assert.deepEqual(parseChord('Cdim'), { root: 'C', quality: '°' });
  assert.deepEqual(parseChord('Gsus'), { root: 'G', quality: 'sus4' });
  assert.equal(parseChord('H7'), null);
  assert.equal(parseChord('Cxyz'), null);
});

test('as formas abertas clássicas aparecem primeiro', () => {
  assert.equal(shapes('C')[0], 'x32010');
  assert.equal(shapes('G')[0], '320003');
  assert.equal(shapes('D')[0], 'xx0232');
  assert.equal(shapes('Am')[0], 'x02210');
  assert.equal(shapes('E7')[0], '020100');
  assert.equal(shapes('C7M')[0], 'x32000');
});

test('acordes de pestana saem com a pestana certa', () => {
  const p = parseChord('F');
  const [f] = guitarVoicings(p.root, p.quality, 4);
  assert.deepEqual(f.frets, [1, 3, 3, 2, 1, 1]);
  assert.deepEqual(f.barre, { fret: 1, from: 0, to: 5 });
  assert.ok(shapes('Bm').includes('x24432'));
});

test('toda posição tem só notas do acorde, baixo na tônica e todas as essenciais', () => {
  for (const c of ['C', 'Dm', 'E7', 'F#m7(b5)', 'Bb7M', 'G9', 'Asus4', 'C°7', 'Eb+', 'Cadd9']) {
    const p = parseChord(c);
    const info = chordInfo(p.root, p.quality);
    const pcs = new Set(info.notes.map((n) => n.pc));
    const vs = guitarVoicings(p.root, p.quality, 4);
    assert.ok(vs.length >= 2, c);
    vs.forEach((v) => {
      const midis = voicingMidi(v.frets);
      assert.equal(midis[0] % 12, info.root.pc, c + ' baixo');
      midis.forEach((m) => assert.ok(pcs.has(m % 12), c + ' nota fora'));
      const fretted = v.frets.filter((x) => x > 0);
      if (fretted.length) assert.ok(Math.max(...fretted) - Math.min(...fretted) <= 3, c + ' abertura');
    });
  }
});
