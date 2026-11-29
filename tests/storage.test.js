import { test, beforeEach } from 'vitest';
import assert from 'node:assert/strict';
import * as Storage from '../src/lib/storage.ts';
import { SCHEMA_VERSION, defaultState } from '../src/lib/sanitize.ts';

// O jsdom não tem IndexedDB: aqui o armazenamento usa o fallback em localStorage,
// que segue o mesmo caminho de migração e sanitização.
beforeEach(() => localStorage.clear());

test('sem IndexedDB, usa o localStorage', () => {
  assert.equal(Storage.backend, 'localstorage');
});

test('load migra dados v1, cria setlists e aplica sanitização', async () => {
  localStorage.setItem(
    Storage.LEGACY_KEY,
    JSON.stringify({
      version: 1,
      singers: [{ id: 's1', name: 'Cantor', photo: 'javascript:alert(1)' }],
      songs: [{ id: 'm1', title: 'Música', singerId: 's1', createdAt: '2026-02-01T10:00:00.000Z', lyrics: 'linha 1\nlinha 2' }],
      sessions: [],
      createdAt: '2026-02-01T10:00:00.000Z'
    })
  );
  const state = await Storage.load();
  assert.equal(state.version, SCHEMA_VERSION);
  assert.deepEqual(state.setlists, []);
  assert.equal(state.singers[0].photo, null);
  assert.equal(state.songs[0].title, 'Música');
  assert.equal(state.songs[0].keyConfidence, null);
});

test('load retorna estado padrão para JSON inválido', async () => {
  localStorage.setItem(Storage.LEGACY_KEY, '{invalido');
  const state = await Storage.load();
  assert.deepEqual(state.songs, []);
  assert.deepEqual(state.singers, []);
  assert.equal(state.version, SCHEMA_VERSION);
});

test('save e load fazem roundtrip do estado', async () => {
  const state = defaultState();
  state.singers.push({ id: 's1', name: 'Cantor', genre: 'MPB' });
  state.songs.push({ id: 'm1', title: 'Música', singerId: 's1', card: null, keyConfidence: 0.8 });
  assert.equal(await Storage.save(state), true);
  assert.ok(localStorage.getItem(Storage.LEGACY_KEY));
  const loaded = await Storage.load();
  assert.equal(loaded.singers.length, 1);
  assert.equal(loaded.songs[0].singerId, 's1');
  assert.equal(loaded.songs[0].keyConfidence, 0.8);
});

test('clear apaga os dados salvos', async () => {
  await Storage.save(defaultState());
  await Storage.clear();
  assert.equal(localStorage.getItem(Storage.LEGACY_KEY), null);
});
