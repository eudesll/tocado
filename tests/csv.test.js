import { test } from 'vitest';
import assert from 'node:assert/strict';
import { parse, records } from '../src/lib/csv.js';

test('parse respeita aspas, vírgulas internas e CRLF', () => {
  assert.deepEqual((parse('Construção,Chico Buarque\r\n"Águas, de Março",Djavan\r\n')), [
    ['Construção', 'Chico Buarque'],
    ['Águas, de Março', 'Djavan']
  ]);
});

test('parse desconsidera BOM e aspas escapadas', () => {
  assert.deepEqual((parse('\uFEFF"Diz ""que"" sim",Maria Bethânia')), [
    ['Diz "que" sim', 'Maria Bethânia']
  ]);
});

test('records ignora cabeçalho e linhas incompletas', () => {
  const result = records('música,cantor\nConstrução,Chico Buarque\nSem cantor\n,Djavan\nÁguas de Março,Djavan');
  assert.deepEqual(result.items, [
    { title: 'Construção', singer: 'Chico Buarque' },
    { title: 'Águas de Março', singer: 'Djavan' }
  ]);
  assert.equal(result.skipped, 2);
});
