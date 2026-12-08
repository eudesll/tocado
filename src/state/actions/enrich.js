/* =========================================================================
 * actions/enrich.js — Busca automática de tom, letra e foto, em segundo plano.
 * Nunca sobrescreve o que o usuário preencheu; se a música (ou o cantor) mudar
 * durante a busca, o resultado é descartado.
 * ========================================================================= */
import * as SongKey from '../../lib/songKey.js';
import * as SongLyrics from '../../lib/songLyrics.js';
import * as ArtistPhoto from '../../lib/artistPhoto.js';
import { generateId, text, LIMITS } from '../../lib/sanitize.ts';
import { keyDisplayName } from '../../lib/music.js';
import { getSinger, getSong, singerName } from '../selectors.js';
import { mapById } from '../helpers.js';

import { t } from '../../i18n/index.ts';
export function createEnrich({ ref, commit, toast, enrichTokens }) {
  const enrichSong = (songId, options = {}) => {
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
            if (keyResult.durationMin && !cur.duration) {
              next.duration = keyResult.durationMin;
              changed = true;
            }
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
      if (changed) toast.show(t('Tom e letra atualizados para "{nome}".', { nome: title }));
      return changed;
    });
  };

  const enrichSinger = (singerId, expectedName) => {
    const singer = getSinger(ref.current, singerId);
    if (!singer) return Promise.resolve(null);
    const name = expectedName || singer.name;
    const token = generateId('photo');
    enrichTokens.current['singer:' + singerId] = token;
    commit((s) => ({ ...s, singers: mapById(s.singers, singerId, (x) => ({ ...x, photoPending: true })) }));
    return ArtistPhoto.fetchInfo(name)
      .catch(() => null)
      .then((info) => {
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
  };

  return { enrichSong, enrichSinger };
}
