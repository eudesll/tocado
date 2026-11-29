/* Auditoria de acessibilidade com axe-core em cada tela.
 * O contraste de cores é conferido no Playwright (navegador real): o jsdom
 * não calcula estilos de verdade. */
import { test, beforeEach, afterEach } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, fireEvent, act, cleanup, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import App from '../src/App.jsx';
import { defaultState } from '../src/lib/sanitize.ts';
import { newCard } from '../src/lib/srs.ts';

function sampleState() {
  const s = defaultState();
  s.singers.push({
    id: 'sg1',
    name: 'Djavan',
    genre: 'MPB',
    notes: 'Cantor.',
    photo: null,
    photoUrl: null,
    photoSource: null,
    photoMissing: true,
    photoPending: false,
    photoUpdatedAt: null
  });
  const song = (id, title, extra = {}) => ({
    id,
    title,
    singerId: 'sg1',
    genre: 'MPB',
    difficulty: 2,
    duration: 4.5,
    key: 'Cm',
    keyName: 'Dó menor',
    keySource: 'Teste',
    keyConfidence: null,
    keyMatch: '',
    keyAlt: '',
    lyrics: 'Verso um\nVerso dois',
    lyricsSource: '',
    lyricsMatch: '',
    notes: '',
    sections: [],
    youtubeVideos: [],
    youtubeSearchUrl: '',
    createdAt: '2026-11-01T10:00:00.000Z',
    card: newCard(id),
    keyPending: false,
    lyricsPending: false,
    ...extra
  });
  s.songs.push(
    song('m1', 'Cigano', {
      sections: [
        { id: 'sA', name: 'Refrão', confidence: 1 },
        { id: 'sB', name: 'Verso 1', confidence: 3 }
      ]
    }),
    song('m2', 'Azul'),
    song('m3', 'Oceano')
  );
  s.setlists.push({ id: 'l1', name: 'Show de sexta', songIds: ['m1', 'm2'], createdAt: '2026-11-02T10:00:00.000Z' });
  return s;
}

async function go(hash) {
  await act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 30));
  });
  // Telas carregadas sob demanda: espera sair o "Carregando…".
  await waitFor(() => assert.equal(document.querySelector('[data-loading]'), null));
}

async function audit() {
  const result = await axe.run(document.body, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } }
  });
  return result.violations.map(
    (v) =>
      v.id +
      ' (' +
      v.nodes.length +
      '): ' +
      v.help +
      ' → ' +
      v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(' '))
        .join(' | ')
  );
}

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '#/';
});
afterEach(() => cleanup());

const ROUTES = [
  '#/',
  '#/repertorio',
  '#/setlists/l1',
  '#/ensaios',
  '#/ensaios/m1',
  '#/ensaios/m1/sA',
  '#/musica/m1',
  '#/utilitarios/afinador',
  '#/utilitarios/acordes',
  '#/metodo',
  '#/ajustes'
];

for (const route of ROUTES) {
  test('axe sem violações em ' + route, async () => {
    render(<App initialState={sampleState()} />);
    await go(route);
    assert.deepEqual(await audit(), []);
  });
}

test('axe sem violações no cadastro de música aberto', async () => {
  render(<App initialState={sampleState()} />);
  await go('#/repertorio');
  fireEvent.click(await screen.findByRole('button', { name: /^Música$/ }));
  await screen.findByRole('dialog', { name: 'Nova música' });
  assert.deepEqual(await audit(), []);
});
