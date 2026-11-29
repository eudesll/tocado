/* =========================================================================
 * synth.js — Som simples para ouvir acordes: corda "dedilhada" com Web Audio.
 * Um oscilador triangular passa por um filtro que fecha com o tempo, como uma
 * corda que perde o brilho, e o volume cai em curva exponencial.
 * ========================================================================= */
let ctx = null;

function audio() {
  const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export const canPlay = () => typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

function pluck(ac, out, midi, at, dur, level) {
  const osc = ac.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = hz(midi);
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(8000, hz(midi) * 8), at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(200, hz(midi) * 1.5), at + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(level, at + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  osc.connect(filter).connect(g).connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

/**
 * Toca notas MIDI. strum: atraso entre cordas em segundos (0 = bloco).
 * @returns {boolean} false quando o navegador não toca áudio gerado
 */
export function playNotes(midis, { strum = 0.035, dur = 2.2 } = {}) {
  const ac = audio();
  if (!ac || !midis.length) return false;
  const out = ac.createGain();
  out.gain.value = 0.9;
  out.connect(ac.destination);
  const level = 0.32 / Math.sqrt(midis.length);
  const t0 = ac.currentTime + 0.02;
  midis.forEach((m, i) => pluck(ac, out, m, t0 + i * strum, dur, level));
  return true;
}
