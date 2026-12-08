/* actions/data.js — Dados: backup, CSV, apagar tudo e dados de teste. */
import * as Storage from '../../lib/storage.ts';
import * as SRS from '../../lib/srs.ts';
import * as Csv from '../../lib/csv.js';
import { songSearchUrl } from '../../lib/youtube.js';
import { generateId, sanitizeState, defaultState, text } from '../../lib/sanitize.ts';
import { fold, plural } from '../../lib/text.js';
import { withCards } from '../helpers.js';

import { t } from '../../i18n/index.ts';
/** Ações de dados: backup, csv, apagar tudo e dados de teste. ctx: { ref, commit, withUndo, enrichSong, enrichSinger }. */
export function dataActions({ ref, commit, withUndo }) {
  return {
    /** Substitui tudo por um backup já validado (com desfazer). */
    replaceAll(next, message) {
      withUndo(message || t('Dados substituídos.'), () => withCards(next));
    },

    async reset() {
      await Storage.clear();
      withUndo(t('Todos os dados foram apagados.'), () => defaultState());
    },

    importCsv(csvText) {
      const parsed = Csv.records(csvText);
      if (!parsed.items.length) return { ok: false, message: t('Nenhuma linha válida encontrada no CSV.') };
      let addedSingers = 0;
      let addedSongs = 0;
      let duplicates = 0;
      const next = { ...ref.current, singers: [...ref.current.singers], songs: [...ref.current.songs] };
      parsed.items.forEach((item) => {
        const singerRaw = text(item.singer, 200).trim();
        const title = text(item.title, 300).trim();
        if (!singerRaw || !title) return;
        let singer = next.singers.find((sg) => fold(sg.name) === fold(singerRaw));
        if (!singer) {
          singer = {
            id: generateId('singer'),
            name: singerRaw,
            genre: '',
            notes: '',
            photo: null,
            photoUrl: null,
            photoSource: null,
            photoMissing: false,
            photoPending: false,
            photoUpdatedAt: null
          };
          next.singers.push(singer);
          addedSingers++;
        }
        const exists = next.songs.some((s) => fold(s.title) === fold(title) && s.singerId === singer.id);
        if (exists) {
          duplicates++;
          return;
        }
        const id = generateId('song');
        next.songs.push({
          id,
          title,
          singerId: singer.id,
          genre: '',
          key: '',
          keyName: '',
          keySource: '',
          keyConfidence: null,
          keyMatch: '',
          keyAlt: '',
          difficulty: 1,
          duration: null,
          lyrics: '',
          lyricsSource: '',
          lyricsMatch: '',
          notes: '',
          sections: [],
          youtubeVideos: [],
          youtubeSearchUrl: songSearchUrl(title, singer.name),
          createdAt: new Date().toISOString(),
          card: SRS.newCard(id),
          keyPending: false,
          lyricsPending: false
        });
        addedSongs++;
      });
      const clean = sanitizeState(next);
      if (!clean.ok) return { ok: false, message: t('Erro ao validar os dados: {erro}', { erro: t(clean.error) }) };
      const ignored = parsed.skipped + duplicates;
      withUndo(
        t('CSV importado: {musicas} e {cantores}', {
          musicas: plural(addedSongs, 'música', 'músicas'),
          cantores: plural(addedSingers, 'cantor', 'cantores')
        }) +
          (ignored ? ' · ' + plural(ignored, 'linha ignorada', 'linhas ignoradas') : '') +
          '.',
        () => withCards(clean.state)
      );
      return { ok: true };
    },

    addDebugData() {
      const names = ['Chico Buarque', 'Maria Bethânia', 'Djavan'];
      if (ref.current.singers.some((s) => names.includes(s.name))) return false;
      const now = new Date().toISOString();
      const singer = (name, notes) => ({
        id: generateId('singer'),
        name,
        genre: 'MPB',
        notes,
        photo: null,
        photoUrl: null,
        photoSource: null,
        photoMissing: true,
        photoPending: false,
        photoUpdatedAt: now
      });
      const s1 = singer('Chico Buarque', 'Cantor e compositor brasileiro — biografia de exemplo.');
      const s2 = singer('Maria Bethânia', 'Cantora brasileira — biografia de exemplo.');
      const s3 = singer('Djavan', 'Cantor e compositor brasileiro — biografia de exemplo.');
      const base = {
        difficulty: 2,
        notes: '',
        keyConfidence: null,
        keyMatch: '',
        keyAlt: '',
        lyricsMatch: '',
        youtubeSearchUrl: '',
        keyPending: false,
        lyricsPending: false
      };
      const songs = [
        {
          ...base,
          id: generateId('song'),
          title: 'Construção',
          singerId: s1.id,
          genre: 'MPB',
          key: 'Fm',
          keyName: 'Fá menor',
          keySource: 'Exemplo',
          duration: 6.38,
          createdAt: '2026-11-15T14:30:00.000Z',
          lyrics:
            'Amou daquela vez como se fosse a última\nBeijou sua mulher como se fosse a última\nE cada filho seu como se fosse o único.',
          lyricsSource: 'Exemplo',
          sections: [
            { id: generateId('section'), name: 'Verso 1', confidence: 2 },
            { id: generateId('section'), name: 'Refrão', confidence: 3 }
          ],
          youtubeVideos: []
        },
        {
          ...base,
          id: generateId('song'),
          title: 'Águas de Março',
          singerId: s3.id,
          genre: 'Bossa nova',
          key: 'F#m',
          keyName: 'Fá# menor',
          keySource: 'Exemplo',
          duration: 4.55,
          createdAt: '2026-11-12T10:15:00.000Z',
          lyrics: 'É pau, é pedra, é o fim do caminho\nÉ um resto de toco, é um pouco sozinho.',
          lyricsSource: 'Exemplo',
          sections: [],
          youtubeVideos: []
        },
        {
          ...base,
          id: generateId('song'),
          title: 'O Bêbado e a Equilibrista',
          singerId: s2.id,
          genre: 'MPB',
          key: 'Am',
          keyName: 'Lá menor',
          keySource: 'Exemplo',
          duration: 4.2,
          createdAt: '2026-11-10T09:00:00.000Z',
          lyrics: '',
          lyricsSource: '',
          sections: [],
          youtubeVideos: []
        },
        {
          ...base,
          id: generateId('song'),
          title: 'Cigano',
          singerId: s3.id,
          genre: 'MPB',
          key: 'Cm',
          keyName: 'Dó menor',
          keySource: 'Exemplo',
          duration: 4.43,
          createdAt: '2026-11-08T18:45:00.000Z',
          lyrics: '',
          lyricsSource: '',
          sections: [{ id: generateId('section'), name: 'Refrão', confidence: 1 }],
          youtubeVideos: []
        }
      ].map((s) => ({ ...s, card: SRS.newCard(s.id) }));
      // Uma música já em dia, para exercitar o filtro de ensaios pendentes.
      const today = SRS.todayIndex();
      songs[1].card = [3, 3, 4].reduce((c, g, i) => SRS.schedule(c, g, today - 20 + i * 8), songs[1].card);
      commit((s) => ({
        ...s,
        singers: [...s.singers, s1, s2, s3],
        songs: [...s.songs, ...songs],
        setlists: [...s.setlists, { id: generateId('setlist'), name: 'Show de exemplo', songIds: songs.map((x) => x.id), createdAt: now }]
      }));
      return true;
    }
  };
}
