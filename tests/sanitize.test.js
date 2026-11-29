import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as S from '../src/lib/sanitize.ts';
import * as YouTube from '../src/lib/youtube.js';

test('safeUrl aceita http(s), data de imagem e rejeita esquemas perigosos', () => {
  assert.equal(S.safeUrl('https://exemplo.com/foto.jpg'), 'https://exemplo.com/foto.jpg');
  assert.equal(S.safeUrl('http://exemplo.com'), 'http://exemplo.com');
  assert.equal(S.safeUrl('javascript:alert(1)'), '');
  assert.equal(S.safeUrl('data:image/png;base64,AAAA'), '');
  assert.match(S.safeUrl('data:image/png;base64,AAAA', true), /^data:image\/png/);
  assert.equal(S.safeUrl('data:image/svg+xml;base64,AAAA', true), '');
});

test('sanitizeState rejeita formatos inválidos', () => {
  assert.equal(S.sanitizeState(null).ok, false);
  assert.equal(S.sanitizeState({ songs: [] }).ok, false);
  assert.equal(S.sanitizeState({ singers: [], songs: [] }).ok, true);
});

test('sanitizeState remove URLs perigosas e normaliza campos', () => {
  const result = S.sanitizeState({
    version: 1,
    singers: [
      {
        id: 'singer_1',
        name: '  Artista Teste  ',
        photo: 'javascript:alert(1)',
        photoUrl: 'data:text/html,<script>alert(1)</script>',
        photoPending: 'sim'
      }
    ],
    songs: [
      {
        id: 'song_1',
        title: '  Música Teste  ',
        singerId: 'singer_1',
        difficulty: 99,
        duration: 'abc',
        key: 'Am',
        sections: [{ id: 'sec_1', name: 'Refrão', confidence: 9 }],
        youtubeVideos: [
          {
            id: 'dQw4w9WgXcQ',
            url: 'javascript:alert(1)',
            thumb: 'javascript:alert(1)',
            title: '<b>Vídeo</b>'
          }
        ]
      }
    ],
    sessions: [{ day: 1, quality: 4, date: 'data-invalida' }],
    setlists: [{ name: 'Show', songIds: ['song_1', 'song_inexistente'] }]
  });

  assert.equal(result.ok, true);
  const singer = result.state.singers[0];
  assert.equal(singer.name, 'Artista Teste');
  assert.equal(singer.photo, null);
  assert.equal(singer.photoUrl, null);
  assert.equal(singer.photoPending, true);

  const song = result.state.songs[0];
  assert.equal(song.title, 'Música Teste');
  assert.equal(song.difficulty, 5);
  assert.equal(song.duration, null);
  assert.equal(song.sections[0].confidence, 5);
  assert.match(song.youtubeVideos[0].url, /^https:\/\/www\.youtube\.com\/watch\?v=dQw4w9WgXcQ$/);
  assert.match(song.youtubeVideos[0].thumb, /^https:\/\/i\.ytimg\.com\//);
  assert.equal(result.state.sessions[0].date.length > 0, true);
  // Sessão do SM-2 (quality 4) vira nota do FSRS "saiu bem" (3).
  assert.equal(result.state.sessions[0].grade, 3);
  assert.deepEqual(result.state.setlists[0].songIds, ['song_1']);
});

test('sanitizeState ignora itens sem campos obrigatórios e respeita limites', () => {
  const result = S.sanitizeState({
    singers: [{ name: '' }, { name: 'Válido' }],
    songs: [{ title: '' }, { title: 'X'.repeat(500) }]
  });
  assert.equal(result.ok, true);
  assert.equal(result.state.singers.length, 1);
  assert.equal(result.state.songs.length, 1);
  assert.equal(result.state.songs[0].title.length, 300);
  assert.equal(result.warnings.length, 2);
});

test('generateId e uniqueId mantêm IDs seguros e únicos', () => {
  const id = S.generateId('song');
  assert.match(id, /^song_[a-z0-9]+_[a-z0-9]+$/);
  const result = S.sanitizeState({
    singers: [
      { id: 'a b', name: 'Um' },
      { id: 'a b', name: 'Dois' }
    ],
    songs: []
  });
  assert.notEqual(result.state.singers[0].id, undefined);
  assert.notEqual(result.state.singers[0].id, result.state.singers[1].id);
});

test('estimateSize retorna tamanho positivo', () => {
  assert.ok(S.estimateSize({ a: 'b'.repeat(1000) }) > 1000);
});

test('YouTube normaliza links e só aceita origens oficiais', () => {
  assert.equal(YouTube.parseVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10'), 'dQw4w9WgXcQ');
  assert.equal(YouTube.parseVideoId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(YouTube.parseVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(YouTube.parseVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(YouTube.parseVideoId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(YouTube.parseVideoId('https://exemplo.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(YouTube.parseVideoId('curto'), null);
  assert.equal(YouTube.isYoutubeOrigin('https://www.youtube.com'), true);
  assert.equal(YouTube.isYoutubeOrigin('https://www.youtube-nocookie.com'), true);
  assert.equal(YouTube.isYoutubeOrigin('https://evil-youtube.com'), false);
  assert.match(YouTube.songSearchUrl('Águas de Março', 'Tom Jobim'), /search_query=Tom%20Jobim%20%C3%81guas%20de%20Mar%C3%A7o/);
});

test('cartão do SM-2 vira cartão do FSRS sem adiar o ensaio marcado', () => {
  const result = S.sanitizeState({
    singers: [],
    songs: [
      {
        id: 'song_1',
        title: 'Antiga',
        card: {
          songId: 'song_1',
          ease: 2.6,
          interval: 12,
          repetitions: 3,
          due: 20012,
          lastReview: 19994,
          lapses: 0,
          history: [
            { day: 19980, quality: 4, interval: 1, ease: 2.5 },
            { day: 19988, quality: 4, interval: 6, ease: 2.5 },
            { day: 19994, quality: 5, interval: 12, ease: 2.6 }
          ]
        }
      }
    ]
  });
  const card = result.state.songs[0].card;
  assert.ok(card.stability > 0);
  assert.ok(card.difficulty >= 1 && card.difficulty <= 10);
  assert.equal(card.reps, 3);
  assert.equal(card.lastReview, 19994);
  assert.equal(card.due, 20012);
  assert.equal(card.history.length, 3);
  assert.equal(card.history[2].grade, 4);
  assert.equal(card.ease, undefined);
  // Ler de novo não converte duas vezes.
  const again = S.sanitizeState(result.state).state.songs[0].card;
  assert.deepEqual(again, card);
});
