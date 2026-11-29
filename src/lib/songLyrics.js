/* =========================================================================
 * songLyrics.js — Busca da letra de uma música na internet
 * Fontes públicas, sem chave e com CORS: LRCLIB → lyrics.ovh.
 * Devolve também qual faixa foi encontrada, para o usuário conferir.
 * ========================================================================= */
import { getJson, withTimeout } from './http.js';
import { fold } from './text.js';

function lrclib(artist, title) {
  const url = 'https://lrclib.net/api/search?track_name=' + encodeURIComponent(title) + '&artist_name=' + encodeURIComponent(artist || '');
  return getJson(url, { timeout: 8000, cacheTtl: 24 * 60 * 60 * 1000 })
    .then((data) => {
      const hits = (data || []).filter((x) => x.plainLyrics);
      if (!hits.length) return null;
      const want = fold(artist);
      const hit = hits.find((x) => want && fold(x.artistName).indexOf(want) !== -1) || hits[0];
      return {
        lyrics: hit.plainLyrics,
        source: 'LRCLIB',
        match: [hit.trackName, hit.artistName].filter(Boolean).join(' — '),
        exact: !want || fold(hit.artistName).indexOf(want) !== -1
      };
    })
    .catch(() => null);
}

function lyricsOvh(artist, title) {
  const url = 'https://api.lyrics.ovh/v1/' + encodeURIComponent(artist) + '/' + encodeURIComponent(title);
  return getJson(url, { timeout: 8000, cacheTtl: 24 * 60 * 60 * 1000 })
    .then((d) => (d && d.lyrics ? { lyrics: d.lyrics, source: 'lyrics.ovh', match: title + ' — ' + artist, exact: true } : null))
    .catch(() => null);
}

export function search(artist, title) {
  if (!title) return Promise.resolve(null);
  return withTimeout(
    // A lyrics.ovh exige um artista na URL e responde 404 sem ele.
    lrclib(artist, title).then((r) => r || (artist ? lyricsOvh(artist, title) : null)),
    12000,
    null
  ).catch(() => null);
}
