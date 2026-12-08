import { test } from 'vitest';
import assert from 'node:assert/strict';
import { detectPitch, noteOf, freqOfMidi } from '../src/lib/pitch.js';

const SR = 48000;
function tone(freq, { n = 2048, harmonics = [1], noise = 0 } = {}) {
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = 0;
    harmonics.forEach((amp, h) => {
      v += amp * Math.sin((2 * Math.PI * freq * (h + 1) * i) / SR);
    });
    buf[i] = 0.3 * v + noise * (Math.random() * 2 - 1);
  }
  return buf;
}
const cents = (a, b) => 1200 * Math.log2(a / b);

test('detecta o Lá 440 Hz com erro menor que 2 cents', () => {
  const p = detectPitch(tone(440), SR);
  assert.ok(p);
  assert.ok(Math.abs(cents(p.freq, 440)) < 2, p.freq);
  assert.ok(p.clarity > 0.9);
});

test('não erra a oitava com harmônicos fortes (corda de violão, voz)', () => {
  // Segundo harmônico mais forte que a fundamental: armadilha clássica da autocorrelação.
  for (const f of [82.41, 110, 196, 329.63, 659.25]) {
    const p = detectPitch(tone(f, { harmonics: [0.6, 1, 0.5, 0.3], n: 4096 }), SR);
    assert.ok(p, 'sem leitura em ' + f);
    assert.ok(Math.abs(cents(p.freq, f)) < 5, f + ' → ' + p.freq);
  }
});

test('aguenta um pouco de ruído', () => {
  const p = detectPitch(tone(261.63, { noise: 0.03 }), SR);
  assert.ok(p && Math.abs(cents(p.freq, 261.63)) < 5);
});

test('silêncio não vira nota', () => {
  assert.equal(detectPitch(new Float32Array(2048), SR), null);
  assert.equal(
    detectPitch(
      tone(440).map((v) => v * 0.01),
      SR
    ),
    null
  );
});

test('noteOf dá nome, oitava e desvio em cents', () => {
  assert.deepEqual((({ name, nameLocal, octave, cents: c }) => ({ name, nameLocal, octave, c }))(noteOf(440)), {
    name: 'A',
    nameLocal: 'Lá',
    octave: 4,
    c: 0
  });
  const flat = noteOf(440 * Math.pow(2, -10 / 1200));
  assert.equal(flat.name, 'A');
  assert.equal(flat.cents, -10);
  assert.equal(noteOf(261.63).nameLocal, 'Dó');
  assert.equal(noteOf(261.63).octave, 4);
  // Com Lá = 442, um 440 soa 8 cents baixo.
  assert.equal(noteOf(440, 442).cents, -8);
  assert.equal(Math.round(freqOfMidi(57, 440)), 220);
});
