import { test } from 'vitest';
import assert from 'node:assert/strict';
import { estimateKey, confidenceLabel } from '../src/lib/songKey.js';

// Cromagrama sintético: energia nas notas de uma escala, com tônica e quinta reforçadas.
function chromaFor(notes, tonic, fifth) {
  const c = new Array(12).fill(0.05);
  notes.forEach((pc) => {
    c[pc] = 0.5;
  });
  c[tonic] = 1;
  c[fifth] = 0.8;
  return c;
}

test('estimateKey reconhece Dó maior e Lá menor', () => {
  const cMajor = estimateKey(chromaFor([0, 2, 4, 5, 7, 9, 11], 0, 7));
  assert.equal(cMajor.key, 'C');
  assert.equal(cMajor.keyName, 'Dó maior');

  const aMinor = estimateKey(chromaFor([9, 11, 0, 2, 4, 5, 7], 9, 4));
  assert.equal(aMinor.key, 'Am');
});

test('estimateKey devolve confiança entre 0 e 1, maior para sinais nítidos', () => {
  const clear = estimateKey(chromaFor([0, 2, 4, 5, 7, 9, 11], 0, 7));
  const noisy = estimateKey(new Array(12).fill(0).map((_, i) => 0.5 + ((i * 7) % 5) / 20));
  assert.ok(clear.confidence >= 0 && clear.confidence <= 1);
  assert.ok(clear.confidence > noisy.confidence);
});

test('confidenceLabel traduz a confiança', () => {
  assert.equal(confidenceLabel(0.9), 'alta');
  assert.equal(confidenceLabel(0.5), 'média');
  assert.equal(confidenceLabel(0.1), 'baixa');
  assert.equal(confidenceLabel(null), '');
});

test('estimateKey aponta a relativa quando as duas leituras empatam', () => {
  // Notas de Sol maior / Mi menor com peso parecido em Sol e Mi.
  const c = new Array(12).fill(0.05);
  [7, 9, 11, 0, 2, 4, 6].forEach((pc) => {
    c[pc] = 0.5;
  });
  c[7] = 0.9;
  c[4] = 0.9;
  const r = estimateKey(c);
  assert.ok(['G', 'Em'].includes(r.key));
  assert.ok(r.alternative && ['G', 'Em'].includes(r.alternative.key) && r.alternative.key !== r.key);
  assert.ok(r.confidence <= 0.6);
});
