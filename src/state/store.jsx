/* =========================================================================
 * store.jsx — Estado do app (repertório, ensaios, setlists) e suas ações.
 *
 * - O estado é imutável: cada ação gera um objeto novo, o que torna o
 *   "Desfazer" trivial (guardamos a versão anterior).
 * - Persistência em IndexedDB com gravação agrupada (debounce).
 * - Sincronização entre abas via BroadcastChannel.
 * - Busca automática (tom, letra, foto) roda em segundo plano e nunca
 *   sobrescreve o que o usuário preencheu.
 * ========================================================================= */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as Storage from '../lib/storage.js';
import * as SRS from '../lib/srs.js';
import * as SongKey from '../lib/songKey.js';
import * as SongLyrics from '../lib/songLyrics.js';
import * as ArtistPhoto from '../lib/artistPhoto.js';
import * as Csv from '../lib/csv.js';
import { songSearchUrl } from '../lib/youtube.js';
import { generateId, sanitizeState, defaultState, text, LIMITS } from '../lib/sanitize.js';
import { keyDisplayName, practiceUnits } from '../lib/music.js';
import { fold, plural } from '../lib/text.js';
import { getSinger, getSong, singerName } from './selectors.js';
import { useToast } from './toast.jsx';

const StoreContext = createContext(null);

const withCards = (state) => ({
  ...state,
  songs: state.songs.map((s) => (s.card ? s : { ...s, card: SRS.newCard(s.id) }))
});

const mapById = (list, id, fn) => list.map((item) => (item.id === id ? fn(item) : item));

export function StoreProvider({ children, initialState }) {
  const toast = useToast();
  const [db, setDb] = useState(initialState ? withCards(initialState) : null);
  const ref = useRef(db);
  const revision = useRef(0);
  const fromOtherTab = useRef(false);
  const channel = useRef(null);
  const saveTimer = useRef(null);
  const enrichTokens = useRef({});

  /** Aplica uma alteração imutável. recipe(prev) → next. */
  const commit = useCallback((recipe) => {
    const next = recipe(ref.current);
    if (!next || next === ref.current) return ref.current;
    ref.current = next;
    revision.current++;
    setDb(next);
    return next;
  }, []);

  // Carregamento inicial (IndexedDB, com migração do localStorage antigo).
  useEffect(() => {
    if (initialState) return undefined;
    let alive = true;
    Storage.load().then((state) => {
      if (!alive) return;
      const ready = withCards(state);
      ref.current = ready;
      setDb(ready);
      Storage.persist();
    });
    return () => { alive = false; };
  }, [initialState]);

  // Grava em lote e avisa as outras abas.
  useEffect(() => {
    if (!db) return undefined;
    if (fromOtherTab.current) { fromOtherTab.current = false; return undefined; }
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      Storage.save(db).then((ok) => {
        if (!ok) {
          toast.show('Não foi possível salvar. Exporte um backup em Ajustes para não perder dados.');
          return;
        }
        if (channel.current) channel.current.postMessage({ type: 'saved', at: Date.now() });
      });
    }, 150);
    return () => clearTimeout(saveTimer.current);
  }, [db, toast]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
    const bc = new BroadcastChannel('tocado');
    channel.current = bc;
    bc.onmessage = (e) => {
      if (!e.data || e.data.type !== 'saved') return;
      Storage.load().then((state) => {
        fromOtherTab.current = true;
        const ready = withCards(state);
        ref.current = ready;
        setDb(ready);
        toast.show('Dados sincronizados a partir de outra aba.');
      });
    };
    return () => bc.close();
  }, [toast]);

  /** Executa uma ação destrutiva oferecendo "Desfazer" por alguns segundos. */
  const withUndo = useCallback((message, recipe) => {
    const before = ref.current;
    commit(recipe);
    const afterRevision = revision.current;
    toast.show(message, {
      action: {
        label: 'Desfazer',
        run: () => {
          if (revision.current !== afterRevision) {
            toast.show('Não dá mais para desfazer: houve outras mudanças depois.');
            return;
          }
          ref.current = before;
          revision.current++;
          setDb(before);
          toast.show('Desfeito.');
        }
      },
      duration: 7000
    });
  }, [commit, toast]);

  /* ------------------------- Busca automática ------------------------- */

  const enrichSong = useCallback((songId, options = {}) => {
    const song = getSong(ref.current, songId);
    if (!song) return Promise.resolve(null);
    const wantKey = options.key !== false && !song.key;
    const wantLyrics = options.lyrics !== false && !song.lyrics;
    if (!wantKey && !wantLyrics) return Promise.resolve(null);
    const { title, singerId } = song;
    const artist = singerName(ref.current, singerId);
    const token = generateId('enrich');
    enrichTokens.current[songId] = token;
    commit((s) => ({ ...s, songs: mapById(s.songs, songId, (x) => ({ ...x, keyPending: wantKey, lyricsPending: wantLyrics })) }));

    return Promise.all([
      wantKey ? SongKey.search(artist, title).catch(() => null) : null,
      wantLyrics ? SongLyrics.search(artist, title).catch(() => null) : null
    ]).then(([keyResult, lyricsResult]) => {
      if (enrichTokens.current[songId] !== token) return null;
      let changed = false;
      commit((s) => ({
        ...s,
        songs: mapById(s.songs, songId, (cur) => {
          const next = { ...cur, keyPending: false, lyricsPending: false };
          // A música mudou de título/cantor durante a busca: descarta o resultado.
          if (cur.title !== title || cur.singerId !== singerId) return next;
          if (keyResult) {
            if (keyResult.key && !cur.key) {
              Object.assign(next, {
                key: keyResult.key,
                keyName: keyResult.keyName || keyDisplayName(keyResult.key),
                keySource: keyResult.keySource || 'Estimativa automática',
                keyConfidence: keyResult.keyConfidence == null ? null : keyResult.keyConfidence,
                keyMatch: keyResult.match || '',
                keyAlt: keyResult.keyAlt || ''
              });
              changed = true;
            }
            if (keyResult.durationMin && !cur.duration) { next.duration = keyResult.durationMin; changed = true; }
          }
          if (lyricsResult && lyricsResult.lyrics && !cur.lyrics) {
            next.lyrics = text(lyricsResult.lyrics, LIMITS.lyrics);
            next.lyricsSource = lyricsResult.source || 'Internet';
            next.lyricsMatch = lyricsResult.match || '';
            changed = true;
          }
          return next;
        })
      }));
      if (changed) toast.show('Tom e letra atualizados para "' + title + '".');
      return changed;
    });
  }, [commit, toast]);

  const enrichSinger = useCallback((singerId, expectedName) => {
    const singer = getSinger(ref.current, singerId);
    if (!singer) return Promise.resolve(null);
    const name = expectedName || singer.name;
    const token = generateId('photo');
    enrichTokens.current['singer:' + singerId] = token;
    commit((s) => ({ ...s, singers: mapById(s.singers, singerId, (x) => ({ ...x, photoPending: true })) }));
    return ArtistPhoto.fetchInfo(name).catch(() => null).then((info) => {
      if (enrichTokens.current['singer:' + singerId] !== token) return null;
      commit((s) => ({
        ...s,
        singers: mapById(s.singers, singerId, (cur) => {
          const next = { ...cur, photoPending: false };
          if (cur.name === name && info) {
            if (!cur.photo && !cur.photoUrl) {
              next.photo = info.dataUrl || null;
              next.photoUrl = info.url || null;
              next.photoSource = info.source || null;
            }
            if (!cur.genre && info.genre) next.genre = info.genre;
            if (!cur.notes && info.bio) next.notes = info.bio;
          }
          next.photoMissing = !(next.photo || next.photoUrl);
          next.photoUpdatedAt = new Date().toISOString();
          return next;
        })
      }));
      return info;
    });
  }, [commit]);

  /* ------------------------------ Ações ------------------------------ */
  const actions = useMemo(() => ({
    commit,
    withUndo,
    enrichSong,
    enrichSinger,

    saveSong(values, existingId) {
      const youtubeSearchUrl = songSearchUrl(values.title, values.singerId ? singerName(ref.current, values.singerId) : '');
      if (existingId) {
        commit((s) => ({ ...s, songs: mapById(s.songs, existingId, (cur) => ({ ...cur, ...values, youtubeSearchUrl })) }));
        return existingId;
      }
      const id = generateId('song');
      const song = {
        id,
        createdAt: new Date().toISOString(),
        notes: '',
        youtubeVideos: [],
        keyPending: false,
        lyricsPending: false,
        ...values,
        youtubeSearchUrl,
        card: SRS.newCard(id)
      };
      commit((s) => ({ ...s, songs: [...s.songs, song] }));
      return id;
    },

    updateSong(id, patch) {
      commit((s) => ({ ...s, songs: mapById(s.songs, id, (cur) => ({ ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) })) }));
    },

    deleteSong(id) {
      const song = getSong(ref.current, id);
      if (!song) return;
      withUndo('Música "' + song.title + '" excluída.', (s) => ({
        ...s,
        songs: s.songs.filter((x) => x.id !== id),
        sessions: s.sessions.filter((x) => x.songId !== id),
        setlists: s.setlists.map((l) => ({ ...l, songIds: l.songIds.filter((sid) => sid !== id) }))
      }));
    },

    saveSinger(values, existingId) {
      if (existingId) {
        commit((s) => ({ ...s, singers: mapById(s.singers, existingId, (cur) => ({ ...cur, ...values })) }));
        return existingId;
      }
      const id = generateId('singer');
      commit((s) => ({
        ...s,
        singers: [...s.singers, {
          id, genre: '', notes: '', photo: null, photoUrl: null, photoSource: null,
          photoMissing: false, photoPending: false, photoUpdatedAt: new Date().toISOString(), ...values
        }]
      }));
      return id;
    },

    deleteSinger(id) {
      const singer = getSinger(ref.current, id);
      if (!singer) return;
      const linked = ref.current.songs.filter((x) => x.singerId === id).length;
      withUndo('Cantor "' + singer.name + '" excluído' + (linked ? ' (' + plural(linked, 'música ficou', 'músicas ficaram') + ' sem cantor).' : '.'), (s) => ({
        ...s,
        singers: s.singers.filter((x) => x.id !== id),
        songs: s.songs.map((x) => (x.singerId === id ? { ...x, singerId: null } : x))
      }));
    },

    saveSetlist(values, existingId) {
      if (existingId) {
        commit((s) => ({ ...s, setlists: mapById(s.setlists, existingId, (cur) => ({ ...cur, ...values })) }));
        return existingId;
      }
      const id = generateId('setlist');
      commit((s) => ({ ...s, setlists: [...s.setlists, { id, songIds: [], createdAt: new Date().toISOString(), ...values }] }));
      return id;
    },

    deleteSetlist(id) {
      const list = ref.current.setlists.find((l) => l.id === id);
      if (!list) return;
      withUndo('Setlist "' + list.name + '" excluído.', (s) => ({ ...s, setlists: s.setlists.filter((l) => l.id !== id) }));
    },

    setlistAdd(id, songId) {
      commit((s) => ({ ...s, setlists: mapById(s.setlists, id, (l) => (l.songIds.includes(songId) ? l : { ...l, songIds: [...l.songIds, songId] })) }));
    },

    setlistRemove(id, songId) {
      const song = getSong(ref.current, songId);
      withUndo('"' + (song ? song.title : 'Música') + '" saiu do show.', (s) => ({
        ...s, setlists: mapById(s.setlists, id, (l) => ({ ...l, songIds: l.songIds.filter((x) => x !== songId) }))
      }));
    },

    /** Move uma música para a posição `to` (índice final). */
    setlistMove(id, songId, to) {
      commit((s) => ({
        ...s,
        setlists: mapById(s.setlists, id, (l) => {
          const ids = l.songIds.filter((x) => x !== songId);
          const pos = Math.max(0, Math.min(to, ids.length));
          ids.splice(pos, 0, songId);
          return { ...l, songIds: ids };
        })
      }));
    },

    addVideo(songId, video) {
      commit((s) => ({
        ...s,
        songs: mapById(s.songs, songId, (cur) => (cur.youtubeVideos.some((v) => v.id === video.id)
          ? cur : { ...cur, youtubeVideos: [...cur.youtubeVideos, video] }))
      }));
    },

    removeVideo(songId, videoId) {
      withUndo('Vídeo removido.', (s) => ({
        ...s, songs: mapById(s.songs, songId, (cur) => ({ ...cur, youtubeVideos: cur.youtubeVideos.filter((v) => v.id !== videoId) }))
      }));
    },

    /**
     * Registra o ensaio. Cada trecho avaliado recebe uma nota de 1 a 4 e tem o
     * próprio agendamento FSRS atualizado.
     * - Música inteira: a música recebe a média arredondada (um trecho que
     *   "não saiu" limita a nota a 2) e também é reagendada.
     * - Um trecho só (opts.sectionId): só o trecho é reagendado; a data da
     *   música inteira não muda.
     */
    recordPractice(songId, gradesById, opts) {
      const song = getSong(ref.current, songId);
      if (!song) return null;
      const sectionId = opts && opts.sectionId;
      const all = practiceUnits(song);
      const units = sectionId ? all.filter((u) => u.id === sectionId) : all;
      if (!units.length) return null;
      const ratings = units.map((u) => ({ id: u.id, name: u.name, grade: gradesById[u.id] }));
      if (ratings.some((r) => r.grade == null)) return null;
      const day = SRS.todayIndex();
      const avg = ratings.reduce((a, r) => a + r.grade, 0) / ratings.length;
      const grade = SRS.songGrade(ratings.map((r) => r.grade));
      const songCard = song.card || SRS.newCard(song.id);
      const nextSongCard = sectionId ? songCard : SRS.schedule(songCard, grade, day);
      const sectionCards = {};
      song.sections.forEach((sec) => {
        const r = ratings.find((x) => x.id === sec.id);
        if (r) sectionCards[sec.id] = SRS.schedule(sec.card || SRS.newCard(song.id), r.grade, day);
      });
      const focus = sectionId ? sectionCards[sectionId] : nextSongCard;
      const prevInterval = sectionId ? ((song.sections.find((x) => x.id === sectionId) || {}).card || {}).interval || 0 : songCard.interval || 0;
      commit((s) => ({
        ...s,
        songs: mapById(s.songs, songId, (cur) => ({
          ...cur,
          card: nextSongCard,
          sections: cur.sections.map((sec) => {
            const r = ratings.find((x) => x.id === sec.id);
            return r ? { ...sec, confidence: SRS.CONFIDENCE_OF_GRADE[r.grade], card: sectionCards[sec.id] } : sec;
          })
        })),
        sessions: [...s.sessions, {
          id: generateId('session'),
          songId,
          songTitle: song.title,
          sectionId: sectionId || null,
          sectionName: sectionId ? units[0].name : '',
          day,
          date: new Date().toISOString(),
          grade,
          avgGrade: Math.round(avg * 100) / 100,
          ratings,
          prevInterval,
          newInterval: focus.interval
        }]
      }));
      return {
        avg,
        grade,
        section: sectionId ? { id: sectionId, name: units[0].name } : null,
        due: focus.due,
        interval: focus.interval,
        prevInterval,
        mastery: SRS.mastery(focus),
        stability: focus.stability,
        difficulty: focus.difficulty,
        reps: focus.reps,
        lapses: focus.lapses,
        recommendation: SRS.recommendation(focus),
        weak: ratings.filter((r) => r.grade <= 2).sort((a, b) => a.grade - b.grade)
      };
    },

    /** Substitui tudo por um backup já validado (com desfazer). */
    replaceAll(next, message) {
      withUndo(message || 'Dados substituídos.', () => withCards(next));
    },

    async reset() {
      await Storage.clear();
      withUndo('Todos os dados foram apagados.', () => defaultState());
    },

    importCsv(csvText) {
      const parsed = Csv.records(csvText);
      if (!parsed.items.length) return { ok: false, message: 'Nenhuma linha válida encontrada no CSV.' };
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
          singer = { id: generateId('singer'), name: singerRaw, genre: '', notes: '', photo: null, photoUrl: null, photoSource: null, photoMissing: false, photoPending: false, photoUpdatedAt: null };
          next.singers.push(singer);
          addedSingers++;
        }
        const exists = next.songs.some((s) => fold(s.title) === fold(title) && s.singerId === singer.id);
        if (exists) { duplicates++; return; }
        const id = generateId('song');
        next.songs.push({
          id, title, singerId: singer.id, genre: '', key: '', keyName: '', keySource: '', keyConfidence: null, keyMatch: '', keyAlt: '',
          difficulty: 1, duration: null, lyrics: '', lyricsSource: '', lyricsMatch: '', notes: '', sections: [],
          youtubeVideos: [], youtubeSearchUrl: songSearchUrl(title, singer.name), createdAt: new Date().toISOString(),
          card: SRS.newCard(id), keyPending: false, lyricsPending: false
        });
        addedSongs++;
      });
      const clean = sanitizeState(next);
      if (!clean.ok) return { ok: false, message: 'Erro ao validar os dados: ' + clean.error };
      const ignored = parsed.skipped + duplicates;
      withUndo('CSV importado: ' + plural(addedSongs, 'música', 'músicas') + ' e ' + plural(addedSingers, 'cantor', 'cantores') +
        (ignored ? ' · ' + plural(ignored, 'linha ignorada', 'linhas ignoradas') : '') + '.', () => withCards(clean.state));
      return { ok: true };
    },

    addDebugData() {
      const names = ['Chico Buarque', 'Maria Bethânia', 'Djavan'];
      if (ref.current.singers.some((s) => names.includes(s.name))) return false;
      const now = new Date().toISOString();
      const singer = (name, notes) => ({ id: generateId('singer'), name, genre: 'MPB', notes, photo: null, photoUrl: null, photoSource: null, photoMissing: true, photoPending: false, photoUpdatedAt: now });
      const s1 = singer('Chico Buarque', 'Cantor e compositor brasileiro — biografia de exemplo.');
      const s2 = singer('Maria Bethânia', 'Cantora brasileira — biografia de exemplo.');
      const s3 = singer('Djavan', 'Cantor e compositor brasileiro — biografia de exemplo.');
      const base = { difficulty: 2, notes: '', keyConfidence: null, keyMatch: '', keyAlt: '', lyricsMatch: '', youtubeSearchUrl: '', keyPending: false, lyricsPending: false };
      const songs = [
        { ...base, id: generateId('song'), title: 'Construção', singerId: s1.id, genre: 'MPB', key: 'Fm', keyName: 'Fá menor', keySource: 'Exemplo', duration: 6.38, createdAt: '2026-11-15T14:30:00.000Z', lyrics: 'Amou daquela vez como se fosse a última\nBeijou sua mulher como se fosse a última\nE cada filho seu como se fosse o único.', lyricsSource: 'Exemplo', sections: [{ id: generateId('section'), name: 'Verso 1', confidence: 2 }, { id: generateId('section'), name: 'Refrão', confidence: 3 }], youtubeVideos: [] },
        { ...base, id: generateId('song'), title: 'Águas de Março', singerId: s3.id, genre: 'Bossa nova', key: 'F#m', keyName: 'Fá# menor', keySource: 'Exemplo', duration: 4.55, createdAt: '2026-11-12T10:15:00.000Z', lyrics: 'É pau, é pedra, é o fim do caminho\nÉ um resto de toco, é um pouco sozinho.', lyricsSource: 'Exemplo', sections: [], youtubeVideos: [] },
        { ...base, id: generateId('song'), title: 'O Bêbado e a Equilibrista', singerId: s2.id, genre: 'MPB', key: 'Am', keyName: 'Lá menor', keySource: 'Exemplo', duration: 4.2, createdAt: '2026-11-10T09:00:00.000Z', lyrics: '', lyricsSource: '', sections: [], youtubeVideos: [] },
        { ...base, id: generateId('song'), title: 'Cigano', singerId: s3.id, genre: 'MPB', key: 'Cm', keyName: 'Dó menor', keySource: 'Exemplo', duration: 4.43, createdAt: '2026-11-08T18:45:00.000Z', lyrics: '', lyricsSource: '', sections: [{ id: generateId('section'), name: 'Refrão', confidence: 1 }], youtubeVideos: [] }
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
  }), [commit, withUndo, enrichSong, enrichSinger]);

  const value = useMemo(() => ({ state: db, actions }), [db, actions]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore fora do StoreProvider');
  return ctx;
}
