import { test } from 'vitest';
import assert from 'node:assert/strict';
import { sectionQueue, sectionStatus, weakestUnits } from '../src/state/selectors.js';
import { sanitizeState } from '../src/lib/sanitize.ts';
import { splitVerses } from '../src/components/LyricsGuide.jsx';
import * as SRS from '../src/lib/srs.ts';

const DAY = 20000;
const sec = (id, name, confidence, card) => ({ id, name, confidence, ...(card ? { card } : {}) });
const practiced = (grade, day) => SRS.schedule(SRS.newCard('x'), grade, day);
const song = (id, title, sections, card) => ({ id, title, sections, card: card || { ...SRS.newCard(id), due: DAY + 30 } });

test('fila de trechos: o mais fraco primeiro, mesmo com a música em dia', () => {
  const state = {
    songs: [
      song('a', 'Alfa', [sec('a1', 'Verso', 2), sec('a2', 'Refrão', 4)]),
      song('b', 'Beta', [sec('b1', 'Ponte', 1)]),
      // Saiu bem há tempos: o agendamento do trecho venceu.
      song('c', 'Gama', [sec('c1', 'Solo', 4, practiced(3, DAY - 40))]),
      // Firme e em dia: fica fora.
      song('d', 'Delta', [sec('d1', 'Final', 5, practiced(4, DAY - 1))])
    ]
  };
  const q = sectionQueue(state, undefined, DAY);
  assert.deepEqual(
    q.map((x) => x.section.id),
    ['b1', 'a1', 'c1']
  );
  assert.equal(q[0].mark, 'A');
  assert.equal(q[2].due, true);
  assert.ok(q[2].r < 0.9);
  // Nenhuma das músicas está pendente: a fila vem dos trechos.
  assert.equal(SRS.isDue(state.songs[0].card, DAY), false);
});

test('sectionStatus de trecho nunca ensaiado sozinho', () => {
  const st = sectionStatus(sec('x', 'Intro', 3), DAY);
  assert.deepEqual([st.practiced, st.r, st.due, st.card], [false, null, false, null]);
});

test('Hoje põe o trecho mais fraco de cada música na frente', () => {
  const state = { songs: [song('a', 'Alfa', [sec('a1', 'Verso', 3), sec('a2', 'Refrão', 1)]), song('b', 'Beta', [sec('b1', 'Ponte', 2)])] };
  const units = weakestUnits(state, 3);
  assert.deepEqual(
    units.map((u) => u.section.id),
    ['a2', 'b1']
  );
});

test('sanitize guarda o agendamento do trecho', () => {
  const card = practiced(3, DAY);
  const out = sanitizeState({
    singers: [],
    songs: [{ id: 'song_1', title: 'X', sections: [sec('sec_1', 'Refrão', 4, card), sec('sec_2', 'Verso', 3)] }]
  });
  const [s1, s2] = out.state.songs[0].sections;
  assert.equal(s1.card.stability, card.stability);
  assert.equal(s1.card.reps, 1);
  assert.equal(s2.card, undefined);
});

test('splitVerses separa versos e estrofes, ignorando linhas vazias', () => {
  const v = splitVerses('Primeiro verso\nSegundo verso\n\n\n  Nova estrofe  \nÚltimo\n');
  assert.deepEqual(
    v.map((x) => x.text),
    ['Primeiro verso', 'Segundo verso', 'Nova estrofe', 'Último']
  );
  assert.deepEqual(
    v.map((x) => x.stanza),
    [1, 1, 2, 2]
  );
  assert.deepEqual(splitVerses(''), []);
});
