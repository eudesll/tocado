/* actions/songs.js — Músicas e vídeos. */
import * as SRS from '../../lib/srs.ts';
import { songSearchUrl } from '../../lib/youtube.js';
import { generateId } from '../../lib/sanitize.ts';
import { getSong, singerName } from '../selectors.js';
import { mapById } from '../helpers.js';

import { t } from '../../i18n/index.ts';
/** Ações de músicas e vídeos. ctx: { ref, commit, withUndo, enrichSong, enrichSinger }. */
export function songsActions({ ref, commit, withUndo }) {
  return {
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
      withUndo(t('Música "{nome}" excluída.', { nome: song.title }), (s) => ({
        ...s,
        songs: s.songs.filter((x) => x.id !== id),
        sessions: s.sessions.filter((x) => x.songId !== id),
        setlists: s.setlists.map((l) => ({ ...l, songIds: l.songIds.filter((sid) => sid !== id) }))
      }));
    },

    addVideo(songId, video) {
      commit((s) => ({
        ...s,
        songs: mapById(s.songs, songId, (cur) =>
          cur.youtubeVideos.some((v) => v.id === video.id) ? cur : { ...cur, youtubeVideos: [...cur.youtubeVideos, video] }
        )
      }));
    },

    removeVideo(songId, videoId) {
      withUndo(t('Vídeo removido.'), (s) => ({
        ...s,
        songs: mapById(s.songs, songId, (cur) => ({ ...cur, youtubeVideos: cur.youtubeVideos.filter((v) => v.id !== videoId) }))
      }));
    }
  };
}
