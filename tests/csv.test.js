'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadScript } = require('./helpers');

function loadCsv() {
  return loadScript('js/csv.js').Csv;
}

// Objetos criados dentro do vm têm outro prototype; comparação por JSON evita isso.
function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

test('parse respeita aspas, vírgulas internas e CRLF', () => {
  const { parse } = loadCsv();
  assert.deepEqual(plain(parse('Construção,Chico Buarque\r\n"Águas, de Março",Djavan\r\n')), [
    ['Construção', 'Chico Buarque'],
    ['Águas, de Março', 'Djavan']
  ]);
});

test('parse desconsidera BOM e aspas escapadas', () => {
  const { parse } = loadCsv();
  assert.deepEqual(plain(parse('\uFEFF"Diz ""que"" sim",Maria Bethânia')), [
    ['Diz "que" sim', 'Maria Bethânia']
  ]);
});

test('records ignora cabeçalho e linhas incompletas', () => {
  const { records } = loadCsv();
  const result = records('música,cantor\nConstrução,Chico Buarque\nSem cantor\n,Djavan\nÁguas de Março,Djavan');
  assert.deepEqual(plain(result.items), [
    { title: 'Construção', singer: 'Chico Buarque' },
    { title: 'Águas de Março', singer: 'Djavan' }
  ]);
  assert.equal(result.skipped, 2);
});
