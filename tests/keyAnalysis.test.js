/* Estimativa de tom com áudio sintético: acordes com harmônicos, como uma
 * gravação simplificada. Garante que o caminho chroma → perfil acerta tons
 * conhecidos e aponta a relativa quando ela empata. */
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { chroma, estimateKey } from '../src/lib/keyAnalysis.js';

const SR = 22050;
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** Toca uma sequência de acordes (listas de notas MIDI), 1 s cada, com 4 harmônicos. */
function render(chords, seconds = 1) {
  const per = Math.round(SR * seconds);
  const out = new Float32Array(per * chords.length);
  chords.forEach((notes, c) => {
    for (let i = 0; i < per; i++) {
      const t = i / SR;
      const env = Math.min(1, i / 400) * Math.exp(-t * 1.2);
      let v = 0;
      notes.forEach((m) => {
        const f = midiHz(m);
        for (let h = 1; h <= 4; h++) v += Math.sin(2 * Math.PI * f * h * t) / (h * h);
      });
      out[c * per + i] = 0.15 * env * v;
    }
  });
  return out;
}

// Acordes com baixo: tônica uma oitava abaixo, como num violão.
const C = [36, 48, 52, 55],
  F = [41, 53, 57, 60],
  G = [43, 55, 59, 62],
  G7 = [43, 55, 59, 62, 65];
const Am = [45, 57, 60, 64],
  Dm = [38, 50, 53, 57],
  E = [40, 52, 56, 59],
  E7 = [40, 52, 56, 59, 62];
const D = [38, 50, 54, 57],
  A = [45, 57, 61, 64],
  Bm = [47, 59, 62, 66];

test('cadência I–IV–V–I em Dó maior → C', () => {
  const r = estimateKey(chroma(render([C, F, G7, C, Am, F, G, C]), SR));
  assert.equal(r.key, 'C');
  assert.ok(r.confidence > 0.3);
});

test('progressão em Ré maior → D', () => {
  const r = estimateKey(chroma(render([D, G, A, D, Bm, G, A, D]), SR));
  assert.equal(r.key, 'D');
});

test('i–iv–V7–i em Lá menor → Am (ou C com Am como alternativa)', () => {
  const r = estimateKey(chroma(render([Am, Dm, E7, Am, Am, Dm, E, Am]), SR));
  assert.ok(r.key === 'Am' || (r.key === 'C' && r.alternative === 'Am'), JSON.stringify(r));
});

test('silêncio não quebra a estimativa', () => {
  const r = estimateKey(chroma(new Float32Array(SR * 2), SR));
  assert.equal(typeof r.key, 'string');
  assert.ok(r.confidence >= 0 && r.confidence <= 1);
});
