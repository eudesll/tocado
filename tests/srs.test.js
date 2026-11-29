import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as SRS from '../src/lib/srs.ts';

test('dayIndex usa o dia do calendário local, ancorado em UTC', () => {
  const early = new Date(2026, 0, 15, 0, 5);
  const late = new Date(2026, 0, 15, 23, 55);
  const expected = Math.floor(Date.UTC(2026, 0, 15) / SRS.MS_PER_DAY);
  assert.equal(SRS.dayIndex(early), expected);
  assert.equal(SRS.dayIndex(late), expected);
  assert.equal(SRS.dayIndex(new Date(2026, 0, 16, 0, 5)), expected + 1);
});

test('newCard começa sem estabilidade e pendente hoje', () => {
  const card = SRS.newCard('song_1');
  assert.equal(card.songId, 'song_1');
  assert.equal(card.stability, 0);
  assert.equal(card.reps, 0);
  assert.equal(card.due, SRS.todayIndex());
  assert.deepEqual(card.history, []);
});

test('primeiro ensaio usa a estabilidade inicial de cada nota', () => {
  const day = 20000;
  const s = [1, 2, 3, 4].map((g) => SRS.schedule(SRS.newCard('x'), g, day));
  assert.deepEqual(
    s.map((c) => c.stability),
    [0.212, 1.293, 2.307, 8.296]
  );
  assert.deepEqual(
    s.map((c) => c.interval),
    [1, 1, 2, 8]
  );
  // Nota melhor → música mais fácil.
  assert.ok(s[0].difficulty > s[1].difficulty && s[1].difficulty > s[2].difficulty && s[2].difficulty >= s[3].difficulty);
  // O primeiro "não saiu" não conta como lapso: a música ainda não estava firme.
  assert.equal(s[0].lapses, 0);
});

test('no dia marcado a chance de sair bem é 90%', () => {
  const card = SRS.schedule(SRS.newCard('x'), 3, 20000);
  assert.ok(Math.abs(SRS.retrievability(card.stability, card.stability) - 0.9) < 1e-9);
  assert.equal(SRS.nextInterval(10), 10);
});

test('saiu bem faz o intervalo crescer; não saiu derruba e conta lapso', () => {
  let card = SRS.schedule(SRS.newCard('x'), 3, 20000);
  const first = card.interval;
  card = SRS.schedule(card, 3, card.due);
  assert.ok(card.interval > first);
  const before = card.stability;
  const lapse = SRS.schedule(card, 1, card.due);
  assert.ok(lapse.stability < before);
  assert.equal(lapse.interval, 1);
  assert.equal(lapse.lapses, 1);
  assert.ok(lapse.difficulty > card.difficulty);
});

test('ensaiar atrasado, se sair bem, rende mais estabilidade', () => {
  let card = SRS.schedule(SRS.newCard('x'), 3, 20000);
  card = SRS.schedule(card, 3, card.due);
  const onTime = SRS.schedule(card, 3, card.due);
  const late = SRS.schedule(card, 3, card.due + 20);
  assert.ok(late.stability > onTime.stability);
});

test('repetir no mesmo dia não reduz a estabilidade de quem saiu bem', () => {
  const card = SRS.schedule(SRS.newCard('x'), 3, 20000);
  const again = SRS.schedule(card, 3, 20000);
  assert.ok(again.stability >= card.stability);
});

test('schedule limita a nota a 1..4 e não muta o cartão original', () => {
  const original = SRS.newCard('song_1');
  const high = SRS.schedule(original, 99, 20000);
  const low = SRS.schedule(original, -5, 20000);
  assert.equal(high.history[0].grade, 4);
  assert.equal(low.history[0].grade, 1);
  assert.equal(original.history.length, 0);
});

test('nota da música: média arredondada, limitada a 2 se um trecho não saiu', () => {
  assert.equal(SRS.songGrade([3, 4]), 4);
  assert.equal(SRS.songGrade([3, 3, 2]), 3);
  assert.equal(SRS.songGrade([4, 4, 1]), 2);
  assert.equal(SRS.songGrade([1, 1]), 1);
  assert.equal(SRS.songGrade([]), 3);
});

test('conversão de notas do SM-2', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(SRS.gradeFromSm2), [1, 1, 1, 2, 3, 4]);
});

test('isDue compara o dia marcado com o dia informado', () => {
  const card = { due: 100 };
  assert.equal(SRS.isDue(card, 99), false);
  assert.equal(SRS.isDue(card, 100), true);
  assert.equal(SRS.isDue(card, 101), true);
  assert.equal(SRS.isDue(null, 100), false);
});

test('formatInterval gera rótulos legíveis', () => {
  assert.equal(SRS.formatInterval(0), 'hoje');
  assert.equal(SRS.formatInterval(1), '1 dia');
  assert.equal(SRS.formatInterval(2), '2 dias');
  assert.equal(SRS.formatInterval(30), '1 mês');
  assert.equal(SRS.formatInterval(365), '1 ano');
});

test('domínio cresce com ensaios bons e recomendação reflete o estado', () => {
  let card = SRS.newCard('song_1');
  assert.equal(SRS.mastery(card), 0);
  assert.equal(SRS.recommendation(card), 'Começar a praticar');
  let day = 20000;
  for (let i = 0; i < 5; i++) {
    card = SRS.schedule(card, 3, day);
    day = card.due;
  }
  assert.ok(SRS.mastery(card, card.lastReview) > 50);
  assert.equal(typeof SRS.recommendation(card), 'string');
});
