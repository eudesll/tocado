/* =========================================================================
 * songKey.js — Descoberta do tom (key) de uma música
 *
 * Não existe base pública de tons com API aberta e sem chave. Então:
 *   1. busca-se a música na iTunes Search API (CORS liberado);
 *   2. obtém-se o preview oficial de ~30 s;
 *   3. o áudio é decodificado com Web Audio API e vira um cromagrama por
 *      saliência harmônica (FFT), correlacionado com três perfis de tom
 *      (Krumhansl-Kessler, Temperley e Albrecht-Shanahan). Quando o tom
 *      maior e a relativa menor empatam (mesmas notas), as duas leituras vão
 *      para a interface.
 *   Até 3 gravações da mesma música entram como amostras (keyAnalysis.js).
 *
 * O resultado é uma ESTIMATIVA. Devolvemos também a confiança (0–1) e qual
 * faixa foi encontrada, para a interface mostrar e o usuário conferir.
 * ========================================================================= */
import { getJson, getArrayBuffer } from './http.js';
import { fold } from './text.js';
import { chroma, estimateKey } from './keyAnalysis.js';

export { estimateKey } from './keyAnalysis.js';

const clean = (s) =>
  fold(s)
    .replace(/[^a-z0-9 ]/g, '')
    .trim();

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
      const artistOk = (t) =>
        !wantArtist || clean(t.artistName).indexOf(wantArtist) !== -1 || wantArtist.indexOf(clean(t.artistName)) !== -1;
      const exactAll = tracks.filter((t) => titleOk(t) && artistOk(t) && t.previewUrl);
      const exact = exactAll[0];
      const best = exact || tracks.find(titleOk) || tracks[0];
      return {
        // Outras gravações da mesma música (ao vivo, remasterizada) viram amostras extras.
        extraUrls: exactAll
          .slice(1)
          .map((t) => t.previewUrl)
          .filter((u) => u !== best.previewUrl)
          .slice(0, 2),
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

// A análise pesa alguns segundos: roda num Worker para a interface não travar.
let worker = null;
let seq = 0;
const pending = new Map();
function getWorker() {
  if (worker !== null) return worker;
  try {
    worker = new Worker(new URL('./keyWorker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const job = pending.get(e.data.id);
      if (!job) return;
      pending.delete(e.data.id);
      if (e.data.error) job.reject(new Error(e.data.error));
      else job.resolve(e.data.result);
    };
    worker.onerror = () => {
      pending.forEach((job) => job.reject(new Error('Falha na análise')));
      pending.clear();
    };
  } catch (err) {
    worker = false; // sem Worker: calcula na própria página
  }
  return worker;
}

function chromaInWorker(samples, sampleRate) {
  const w = getWorker();
  if (!w) return Promise.resolve(chroma(samples, sampleRate));
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    w.postMessage({ id, samples, sampleRate }, [samples.buffer]);
  });
}

/** Decodifica o preview e devolve o cromagrama (canais somados). */
function analyze(arrayBuffer) {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return Promise.reject(new Error('Web Audio não disponível'));
  const ctx = new Ctx();
  return ctx
    .decodeAudioData(arrayBuffer)
    .then((audio) => {
      const limit = Math.min(audio.length, audio.sampleRate * 30);
      const mono = new Float32Array(limit);
      for (let ch = 0; ch < audio.numberOfChannels; ch++) {
        const data = audio.getChannelData(ch);
        for (let i = 0; i < limit; i++) mono[i] += data[i] / audio.numberOfChannels;
      }
      ctx.close();
      return chromaInWorker(mono, audio.sampleRate);
    })
    .catch((e) => {
      try {
        ctx.close();
      } catch (ignore) {
        /* já fechado */
      }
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
  return findPreview(artist, title)
    .then((found) => {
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
      // Mais amostras: o preview principal e, se houver, outras gravações da mesma música.
      const urls = [found.url, ...(found.extraUrls || [])];
      return Promise.all(
        urls.map((url) =>
          getArrayBuffer(url, { timeout: 15000, cache: 'no-store' })
            .then(analyze)
            .catch(() => null)
        )
      ).then((chromas) => {
        const ok = chromas.filter(Boolean);
        if (!ok.length) return base;
        const sum = new Array(12).fill(0);
        ok.forEach((c) =>
          c.forEach((v, i) => {
            sum[i] += v;
          })
        );
        const est = estimateKey(sum);
        // Quando as gravações concordam entre si, a confiança sobe um pouco.
        const agree = ok.length > 1 && ok.every((c) => estimateKey(c).key === est.key);
        const conf = Math.min(1, est.confidence * (found.exact ? 1 : 0.5) + (agree ? 0.1 : 0));
        return Object.assign(base, {
          key: est.key,
          keyName: est.keyName,
          keyAlt: est.alternative ? est.alternative.key : '',
          relativeGap: est.relativeGap,
          keyConfidence: Math.round(conf * 100) / 100,
          samples: ok.length,
          keySource: 'Estimativa por áudio (' + found.source + ')'
        });
      });
    })
    .catch(() => null);
}
