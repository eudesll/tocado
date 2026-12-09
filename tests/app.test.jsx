import { test, beforeEach, afterEach, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, fireEvent, act, cleanup, within } from '@testing-library/react';
import App from '../src/App.jsx';
import { defaultState } from '../src/lib/sanitize.ts';
import { newCard, todayIndex } from '../src/lib/srs.ts';

function sampleState() {
  const s = defaultState();
  s.singers.push({
    id: 'sg1',
    name: 'Djavan',
    genre: 'MPB',
    notes: '',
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
    lyrics: 'linha',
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
    song('m2', 'Azul', { card: { ...newCard('m2'), due: todayIndex() + 10, interval: 10 } }),
    song('m3', 'Oceano')
  );
  s.setlists.push({ id: 'l1', name: 'Show de sexta', songIds: ['m1', 'm2', 'm3'], createdAt: '2026-11-02T10:00:00.000Z' });
  return s;
}

async function go(hash) {
  await act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '#/';
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test('Hoje mostra o trecho mais frágil no holofote e a fila', async () => {
  render(<App initialState={sampleState()} />);
  assert.ok(await screen.findByRole('heading', { name: 'Cigano', level: 2 }));
  assert.ok(screen.getAllByText('Trecho A · Refrão').length >= 1);
  assert.ok(screen.getByRole('button', { name: /Nova música/ }));
});

test('excluir música no repertório oferece desfazer', async () => {
  render(<App initialState={sampleState()} />);
  await go('#/repertorio');
  assert.ok(await screen.findByRole('button', { name: 'Abrir ficha de Azul' }));
  fireEvent.click(screen.getByRole('button', { name: 'Excluir Azul' }));
  assert.equal(screen.queryByRole('button', { name: 'Abrir ficha de Azul' }), null);
  fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));
  assert.ok(screen.getByRole('button', { name: 'Abrir ficha de Azul' }));
});

test('filtro "Para ensaiar" e busca pela letra funcionam juntos', async () => {
  render(<App initialState={sampleState()} />);
  await go('#/repertorio');
  fireEvent.click(await screen.findByRole('button', { name: /Para ensaiar/ }));
  assert.equal(screen.queryByRole('button', { name: 'Abrir ficha de Azul' }), null);
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar música' }), { target: { value: 'ocea' } });
  assert.ok(screen.getByRole('button', { name: 'Abrir ficha de Oceano' }));
  assert.equal(screen.queryByRole('button', { name: 'Abrir ficha de Cigano' }), null);
});

test('setlist reordena pelo teclado e a busca do "Pôr no show" não quebra', async () => {
  render(<App initialState={sampleState()} />);
  await go('#/setlists/l1');
  await screen.findByRole('button', { name: /Mover Cigano/ });
  const order = () => Array.from(document.querySelectorAll('.show-title strong')).map((el) => el.textContent);
  assert.deepEqual(order(), ['Cigano', 'Azul', 'Oceano']);
  fireEvent.keyDown(screen.getByRole('button', { name: /Mover Cigano/ }), { key: 'ArrowDown' });
  assert.deepEqual(order(), ['Azul', 'Cigano', 'Oceano']);
  fireEvent.change(screen.getByRole('searchbox', { name: /Buscar música para pôr no show/ }), { target: { value: 'x' } });
  assert.ok(screen.getByText(/Nada com essa busca|Todo o repertório/));
});

test('ensaio: notas pelo teclado, conclusão e resultado', async () => {
  render(<App initialState={sampleState()} />);
  await go('#/ensaios/m1');
  assert.ok(await screen.findByText('Pratique trecho a trecho'));
  fireEvent.keyDown(document.body, { key: '5' }); // fora da escala: ignorada
  fireEvent.keyDown(document.body, { key: '4' });
  fireEvent.keyDown(document.body, { key: '4' });
  const pressed = Array.from(document.querySelectorAll('.rating-btn[aria-pressed="true"]')).map((b) => b.dataset.q);
  assert.deepEqual(pressed, ['4', '4']);
  fireEvent.click(screen.getByRole('button', { name: /Concluir ensaio/ }));
  assert.ok(await screen.findByRole('heading', { name: 'Música firme.' }));
});

test('afinador fica em Utilitários, não no ensaio', async () => {
  render(<App initialState={sampleState()} />);
  await go('#/ensaios/m1');
  await screen.findByText('Pratique trecho a trecho');
  assert.equal(screen.queryByRole('heading', { name: 'Afinador' }), null);
  await go('#/utilitarios');
  assert.ok(await screen.findByRole('heading', { name: 'Afinador' }));
  assert.ok(screen.getByRole('link', { name: /Utilitários/ }).getAttribute('aria-current'));
  fireEvent.click(screen.getByRole('button', { name: /Tocar Lá/ }));
  assert.ok(await screen.findByRole('alert'));
  fireEvent.click(screen.getByRole('button', { name: 'Subir a referência em 1 Hz' }));
  assert.ok(screen.getByText('441 Hz'));
});

test('dicionário de acordes: escolher, digitar cifra e ver posições', async () => {
  render(<App initialState={sampleState()} />);
  await go('#/utilitarios/acordes');
  assert.ok(await screen.findByRole('heading', { name: 'C' }));
  fireEvent.click(screen.getByRole('button', { name: 'A Lá' }));
  fireEvent.click(screen.getByRole('button', { name: 'm7' }));
  assert.ok(screen.getByRole('heading', { name: 'Am7' }));
  assert.ok(screen.getByText('Lá menor com sétima'));
  assert.ok(
    screen.getByRole('img', {
      name: /^Am7: 6ª corda abafada, 5ª corda solta, 4ª corda casa 2, 3ª corda solta, 2ª corda casa 1, 1ª corda solta/
    })
  );
  const input = screen.getByLabelText('Digite uma cifra');
  fireEvent.change(input, { target: { value: 'F#m7(b5)' } });
  fireEvent.submit(input.closest('form'));
  assert.ok(screen.getByRole('heading', { name: 'F#m7(♭5)' }));
  assert.ok(screen.getByText('Fá# meio-diminuto'));
  fireEvent.change(input, { target: { value: 'H7' } });
  fireEvent.submit(input.closest('form'));
  assert.ok(screen.getByRole('alert'));
});

test('ensaio de um trecho só não mexe na data da música', async () => {
  const state = sampleState();
  render(<App initialState={state} />);
  await go('#/ensaios');
  assert.ok(await screen.findByText('Trechos para reforçar'));
  fireEvent.click(screen.getByRole('link', { name: /Ensaiar o trecho A Refrão Cigano/ }));
  await go('#/ensaios/m1/sA');
  assert.ok(await screen.findByText('Refrão', { selector: '.eyebrow b' }));
  // Só um trecho para avaliar.
  assert.equal(document.querySelectorAll('.unit').length, 1);
  fireEvent.keyDown(document.body, { key: '3' });
  fireEvent.click(screen.getByRole('button', { name: /Concluir ensaio/ }));
  assert.ok(await screen.findByRole('heading', { name: 'Bom trabalho.' }));
  assert.ok(screen.getByText(/a data da música inteira não mudou/));
  // A música continua pendente para hoje; o trecho ganhou agenda própria.
  await go('#/musica/m1');
  const part = await screen.findByRole('link', { name: /Ensaiar só o trecho A Refrão/ });
  assert.match(part.textContent, /próximo do trecho/);
});

test('ensaio completo começa pelo trecho mais fraco e a letra vai verso a verso', async () => {
  const state = sampleState();
  state.songs[0].lyrics = 'Primeiro verso\nSegundo verso\n\nTerceiro verso';
  render(<App initialState={state} />);
  await go('#/ensaios/m1');
  await screen.findByText('Pratique trecho a trecho');
  // O Refrão (nota 1 da última vez) vem destacado antes do Verso 1.
  assert.match(document.querySelector('.unit.active h3').textContent, /Refrão/);
  fireEvent.click(screen.getByText(/Ver letra/));
  const stage = document.querySelector('.verse-stage');
  const cur = () => document.querySelector('.verse-cur').textContent;
  assert.equal(cur(), 'Verso 1 de 3: Primeiro verso');
  fireEvent.click(stage); // tocar no cartão avança
  assert.equal(cur(), 'Verso 2 de 3: Segundo verso');
  fireEvent.keyDown(document.querySelector('.verse-cur'), { key: 'ArrowRight' });
  assert.equal(cur(), 'Verso 3 de 3: Terceiro verso');
  assert.match(document.querySelector('.verse-count').textContent, /estrofe 2/);
  fireEvent.click(screen.getByRole('button', { name: 'Inteira' }));
  assert.ok(document.querySelector('.lyrics-guide pre.lyrics'));
});

test('cadastro de música recusa tom inválido e salva o válido', async () => {
  render(<App initialState={sampleState()} />);
  await go('#/repertorio');
  fireEvent.click(await screen.findByRole('button', { name: /^Música$/ }));
  const dialog = await screen.findByRole('dialog', { name: 'Nova música' });
  fireEvent.change(within(dialog).getByLabelText('Nome da música'), { target: { value: 'Flor de Lis' } });
  const keyInput = dialog.querySelector('.spot-fact input');
  fireEvent.change(keyInput, { target: { value: 'H#' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Pôr no repertório' }));
  assert.ok(screen.getByText(/Tom inválido/));
  fireEvent.change(keyInput, { target: { value: 'A' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Pôr no repertório' }));
  assert.ok(await screen.findByRole('button', { name: 'Abrir ficha de Flor de Lis' }));
});

test('paleta abre com Ctrl+K e navega para a música', async () => {
  render(<App initialState={sampleState()} />);
  await screen.findByRole('heading', { name: 'Cigano', level: 2 });
  fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
  const dialog = await screen.findByRole('dialog', { name: 'Comandos e busca' });
  const input = within(dialog).getByRole('combobox');
  fireEvent.change(input, { target: { value: 'oceano' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  await act(async () => {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  assert.match(window.location.hash, /#\/musica\/m3/);
});

test('campo harmônico: o grau mostra o acorde e o campo fica no tom', async () => {
  render(<App initialState={sampleState()} />);
  await go('#/utilitarios/acordes');
  assert.ok(await screen.findByRole('heading', { name: 'Campo harmônico de Dó maior' }));
  fireEvent.click(screen.getByRole('button', { name: /^viAm/ }));
  assert.ok(screen.getByRole('heading', { name: 'Am' }));
  assert.ok(screen.getByRole('heading', { name: 'Campo harmônico de Dó maior' }));
  assert.equal(screen.getByRole('button', { name: /^viAm/ }).getAttribute('aria-pressed'), 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Tétrades' }));
  assert.ok(screen.getByRole('button', { name: /^viiøBm7\(♭5\)/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Menor harmônico' }));
  assert.ok(screen.getByRole('heading', { name: 'Campo harmônico de Dó menor' }));
  assert.ok(screen.getByRole('button', { name: /^VG7/ }));
  // Escolher outra tônica move o campo.
  fireEvent.click(screen.getByRole('button', { name: 'G Sol' }));
  assert.ok(screen.getByRole('heading', { name: 'Campo harmônico de Sol menor' }));
});
