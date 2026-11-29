/* =========================================================================
 * pitch.js — Detecção de altura para o afinador (método McLeod, NSDF).
 *
 * detectPitch recebe um trecho de áudio mono e devolve a frequência
 * fundamental e a "clareza" (0–1) do som. A função de diferença quadrática
 * normalizada (NSDF) evita o erro clássico de oitava da autocorrelação
 * simples: escolhe o primeiro pico que chega perto do maior, não o maior.
 * ========================================================================= */

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const NOTE_NAMES_PT = ['Dó', 'Dó#', 'Ré', 'Ré#', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Lá#', 'Si'];

const MIN_FREQ = 60;    // abaixo do Si0 de um baixo de 5 cordas, folga para vozes graves
const MAX_FREQ = 1400;  // acima do Fá6 de um soprano
const SILENCE_RMS = 0.01;
const PEAK_RATIO = 0.9;

/** Raiz da média dos quadrados (volume) de um trecho. */
export function rms(buf) {
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  return Math.sqrt(sum / buf.length);
}

/**
 * @param {Float32Array} buf  amostras (–1..1)
 * @param {number} sampleRate
 * @returns {{ freq: number, clarity: number } | null}  null em silêncio ou ruído
 */
export function detectPitch(buf, sampleRate) {
  if (!buf || buf.length < 64 || rms(buf) < SILENCE_RMS) return null;
  const n = buf.length;
  const minLag = Math.max(2, Math.floor(sampleRate / MAX_FREQ));
  const maxLag = Math.min(n - 2, Math.ceil(sampleRate / MIN_FREQ));
  const nsdf = new Float32Array(maxLag + 2);
  for (let tau = 0; tau <= maxLag + 1; tau++) {
    let acf = 0;
    let energy = 0;
    for (let i = 0; i < n - tau; i++) {
      acf += buf[i] * buf[i + tau];
      energy += buf[i] * buf[i] + buf[i + tau] * buf[i + tau];
    }
    nsdf[tau] = energy > 0 ? (2 * acf) / energy : 0;
  }

  // Picos positivos entre cruzamentos por zero, a partir do primeiro mergulho.
  const peaks = [];
  let tau = minLag;
  while (tau <= maxLag && nsdf[tau] > 0) tau++;
  let best = -1;
  for (; tau <= maxLag; tau++) {
    if (nsdf[tau] > 0 && nsdf[tau] >= nsdf[tau - 1] && nsdf[tau] > nsdf[tau + 1]) {
      peaks.push(tau);
      if (best < 0 || nsdf[tau] > nsdf[best]) best = tau;
    }
  }
  if (best < 0) return null;
  const threshold = nsdf[best] * PEAK_RATIO;
  const chosen = peaks.find((p) => nsdf[p] >= threshold);

  // Interpolação parabólica para precisão abaixo de uma amostra.
  const a = nsdf[chosen - 1];
  const b = nsdf[chosen];
  const c = nsdf[chosen + 1];
  const denom = a - 2 * b + c;
  const shift = denom === 0 ? 0 : 0.5 * (a - c) / denom;
  const period = chosen + shift;
  const clarity = Math.min(1, b - 0.25 * (a - c) * shift);
  const freq = sampleRate / period;
  if (freq < MIN_FREQ || freq > MAX_FREQ) return null;
  return { freq, clarity };
}

/**
 * Nota mais próxima de uma frequência, com o desvio em cents.
 * @param {number} freq
 * @param {number} [a4=440] frequência de referência do Lá central
 */
export function noteOf(freq, a4) {
  const ref = a4 || 440;
  const midiFloat = 69 + 12 * Math.log2(freq / ref);
  const midi = Math.round(midiFloat);
  const pc = ((midi % 12) + 12) % 12;
  return {
    midi,
    name: NOTE_NAMES[pc],
    namePt: NOTE_NAMES_PT[pc],
    octave: Math.floor(midi / 12) - 1,
    cents: Math.round((midiFloat - midi) * 100),
    target: ref * Math.pow(2, (midi - 69) / 12)
  };
}

/** Frequência de uma nota MIDI com a referência dada. */
export function freqOfMidi(midi, a4) {
  return (a4 || 440) * Math.pow(2, (midi - 69) / 12);
}
