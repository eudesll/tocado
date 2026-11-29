/* =========================================================================
 * songKey.js — Descoberta do tom (key) de uma música
 *
 * Não existe base pública de tons com API aberta e sem chave. Então:
 *   1. busca-se a música na iTunes Search API (CORS liberado);
 *   2. obtém-se o preview oficial de ~30 s;
 *   3. o áudio é decodificado com Web Audio API e analisado por um
 *      cromagrama (Goertzel) correlacionado com os perfis de
 *      Krumhansl-Schmuckler — método clássico de estimação de tom.
 *
 * O resultado é uma ESTIMATIVA. Devolvemos também a confiança (0–1) e qual
 * faixa foi encontrada, para a interface mostrar e o usuário conferir.
 * ========================================================================= */
import { getJson, getArrayBuffer } from './http.js';
import { fold } from './text.js';

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NAMES_PT = ['Dó', 'Dó#', 'Ré', 'Ré#', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Lá#', 'Si'];

// Perfis de Krumhansl-Schmuckler.
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

const clean = (s) => fold(s).replace(/[^a-z0-9 ]/g, '').trim();

/**
 * Encontra a música e devolve a URL do preview, dizendo se a faixa bate com
 * o título/artista pedidos (exact) ou se é só o primeiro resultado.
 */
export function findPreview(artist, title) {
  const query = (artist ? artist + ' ' : '') + title;
  const url = 'https://itunes.apple.com/search?term=' + encodeURIComponent(query) + '&entity=song&limit=8&country=BR';
  return getJson(url, { timeout: 8000, cacheTtl: 60 * 60 * 1000 })
    .then((d) => {
      const tracks = d.results || [];
      if (!tracks.length) return null;
      const wantTitle = clean(title);
      const wantArtist = clean(artist);
      const titleOk = (t) => {
        const got = clean(t.trackName);
        return got && (got === wantTitle || got.indexOf(wantTitle) !== -1 || wantTitle.indexOf(got) !== -1);
      };
      const artistOk = (t) => !wantArtist || clean(t.artistName).indexOf(wantArtist) !== -1 || wantArtist.indexOf(clean(t.artistName)) !== -1;
      const exact = tracks.find((t) => titleOk(t) && artistOk(t));
      const best = exact || tracks.find(titleOk) || tracks[0];
      return {
        url: best.previewUrl || null,
        durationSec: best.trackTimeMillis ? Math.round(best.trackTimeMillis / 1000) : null,
        track: best.trackName,
        artist: best.artistName,
        exact: !!exact,
        source: 'Apple Music'
      };
    })
    .catch(() => null);
}

/** Potência de uma frequência via algoritmo de Goertzel. */
function goertzel(samples, sampleRate, freq) {
  const n = samples.length;
  const k = Math.round((freq * n) / sampleRate);
  const w = (2 * Math.PI * k) / n;
  const coeff = 2 * Math.cos(w);
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < n; i++) {
    const s = samples[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s;
  }
  return s1 * s1 + s2 * s2 - coeff * s1 * s2;
}

/** Cromagrama: soma de energia das 12 classes de altura (normalizado 0–1). */
export function chroma(samples, sampleRate) {
  const bins = new Array(12).fill(0);
  const frame = 1024;
  const freqs = [];
  for (let pc = 0; pc < 12; pc++) {
    freqs[pc] = [];
    for (let oct = 3; oct <= 5; oct++) {
      const midi = 12 * (oct + 1) + pc; // C4 = 60
      freqs[pc].push(440 * Math.pow(2, (midi - 69) / 12));
    }
  }
  let frames = 0;
  for (let start = 0; start + frame <= samples.length; start += frame * 2) {
    const slice = samples.subarray(start, start + frame);
    for (let p = 0; p < 12; p++) {
      for (let o = 0; o < freqs[p].length; o++) bins[p] += goertzel(slice, sampleRate, freqs[p][o]);
    }
    frames++;
  }
  if (!frames) return bins;
  const max = Math.max(...bins) || 1;
  return bins.map((v) => v / max);
}

function correlation(a, b) {
  const n = a.length;
  const ma = a.reduce((s, v) => s + v, 0) / n;
  const mb = b.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

/**
 * Correlação (Pearson) com os perfis de Krumhansl-Schmuckler nos 24 tons.
 * A confiança combina a força da melhor correlação com a distância para a
 * segunda colocada (que não seja a relativa, que soa parecida por natureza).
 */
export function estimateKey(c) {
  const scores = [];
  for (let tonic = 0; tonic < 12; tonic++) {
    ['major', 'minor'].forEach((mode) => {
      const profile = mode === 'major' ? MAJOR : MINOR;
      const rotated = profile.map((_, i) => c[(i + tonic) % 12]);
      // rotated[i] = energia do grau i a partir da tônica
      scores.push({ pc: tonic, mode, score: correlation(rotated, profile) });
    });
  }
  scores.sort((x, y) => y.score - x.score);
  const best = scores[0];
  const relativePc = best.mode === 'major' ? (best.pc + 9) % 12 : (best.pc + 3) % 12;
  const rival = scores.find((s) => s !== best && !(s.pc === relativePc && s.mode !== best.mode)) || scores[1];
  const margin = Math.max(0, best.score - rival.score);
  const confidence = Math.max(0, Math.min(1, best.score * 0.6 + Math.min(1, margin * 6) * 0.4));
  return {
    key: NAMES[best.pc] + (best.mode === 'minor' ? 'm' : ''),
    keyName: NAMES_PT[best.pc] + (best.mode === 'minor' ? ' menor' : ' maior'),
    confidence: Math.round(confidence * 100) / 100
  };
}

function analyze(arrayBuffer) {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return Promise.reject(new Error('Web Audio não disponível'));
  const ctx = new Ctx();
  return ctx.decodeAudioData(arrayBuffer).then((audio) => {
    const data = audio.getChannelData(0);
    const limit = Math.min(data.length, audio.sampleRate * 30);
    const c = chroma(data.subarray(0, limit), audio.sampleRate);
    ctx.close();
    return estimateKey(c);
  }).catch((e) => {
    try { ctx.close(); } catch (ignore) { /* já fechado */ }
    throw e;
  });
}

/** Rótulo para a confiança: alta, média ou baixa. */
export function confidenceLabel(value) {
  if (value == null) return '';
  if (value >= 0.7) return 'alta';
  if (value >= 0.45) return 'média';
  return 'baixa';
}

/**
 * Busca na internet e estima o tom. Retorna a duração mesmo quando o áudio não
 * pode ser analisado (CORS, formato etc.). Se a faixa achada não bate com o
 * título/artista pedidos, a confiança é reduzida.
 */
export function search(artist, title) {
  if (!title) return Promise.resolve(null);
  return findPreview(artist, title).then((found) => {
    if (!found) return null;
    const base = {
      durationSec: found.durationSec,
      durationMin: found.durationSec ? Math.round((found.durationSec / 60) * 100) / 100 : null,
      track: found.track,
      trackArtist: found.artist,
      match: [found.track, found.artist].filter(Boolean).join(' — '),
      exact: found.exact,
      previewSource: found.source
    };
    if (!found.url) return base;
    return getArrayBuffer(found.url, { timeout: 15000, cache: 'no-store' })
      .then(analyze)
      .then((est) => Object.assign(base, {
        key: est.key,
        keyName: est.keyName,
        keyConfidence: Math.round(est.confidence * (found.exact ? 1 : 0.5) * 100) / 100,
        keySource: 'Estimativa por áudio (' + found.source + ')'
      }))
      .catch(() => base);
  }).catch(() => null);
}
