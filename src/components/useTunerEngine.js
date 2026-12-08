/* =========================================================================
 * useTunerEngine.js — O motor do afinador, sem aparência.
 *
 * - Microfone: lê a nota (método McLeod) ~20 vezes por segundo, com mediana
 *   das últimas leituras e um instante de "segurar" depois do silêncio.
 * - Nota de referência: um seno com um pouco da oitava acima, que entra e
 *   sai sem estalo. Por padrão o Lá (440 Hz, ajustável); qualquer nota MIDI
 *   pode ser pedida (ex.: as cordas soltas do violão).
 * Tudo roda no aparelho; o áudio do microfone não sai dele.
 * ========================================================================= */
import { useEffect, useRef, useState } from 'react';
import { detectPitch, noteOf, freqOfMidi } from '../lib/pitch.js';
import { t } from '../i18n/index.ts';

export const IN_TUNE = 5; // cents
const HOLD_MS = 700; // mantém a última nota um instante depois do silêncio
const TICK_MS = 50; // ~20 leituras por segundo
export const A_MIN = 430;
export const A_MAX = 450;

const AudioCtx = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;

function micError(err) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
    return t('O microfone só funciona em https ou em localhost. Use o Lá de referência.');
  const name = err && err.name;
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return t('Sem permissão para o microfone. Libere nas configurações do navegador ou use o Lá de referência.');
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return t('Nenhum microfone encontrado. Use o Lá de referência.');
  if (name === 'NotReadableError') return t('O microfone está em uso por outro app. Feche-o ou use o Lá de referência.');
  return t('Não foi possível abrir o microfone. Use o Lá de referência.');
}

export function useTunerEngine() {
  const [a4, setA4] = useState(440);
  const [toneMidi, setToneMidi] = useState(69); // Lá4 = 440 Hz
  const [listening, setListening] = useState(false);
  const [toneOn, setToneOn] = useState(false);
  const [reading, setReading] = useState(null); // { note, freq }
  const [error, setError] = useState('');

  const ctxRef = useRef(null);
  const micRef = useRef(null); // { stream, source, timer }
  const toneRef = useRef(null); // { osc, osc2, gain }
  const a4Ref = useRef(a4);
  a4Ref.current = a4;

  const audio = () => {
    if (!ctxRef.current) ctxRef.current = new AudioCtx();
    if (ctxRef.current.state === 'suspended') ctxRef.current.resume();
    return ctxRef.current;
  };

  /* ---------- Microfone ---------- */
  const stopMic = () => {
    const m = micRef.current;
    if (!m) return;
    clearInterval(m.timer);
    m.source.disconnect();
    m.stream.getTracks().forEach((track) => track.stop());
    micRef.current = null;
    setListening(false);
    setReading(null);
  };

  const startMic = async () => {
    setError('');
    if (!AudioCtx || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError(micError());
      return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
    } catch (err) {
      setError(micError(err));
      return;
    }
    const ac = audio();
    const source = ac.createMediaStreamSource(stream);
    const analyser = ac.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    const recent = [];
    let lastHeard = 0;
    const timer = setInterval(() => {
      analyser.getFloatTimeDomainData(buf);
      const p = detectPitch(buf, ac.sampleRate);
      const now = performance.now();
      if (p && p.clarity > 0.85) {
        recent.push(p.freq);
        if (recent.length > 5) recent.shift();
        // Mediana das últimas leituras: estável sem atrasar muito.
        const freq = recent.slice().sort((x, y) => x - y)[Math.floor(recent.length / 2)];
        lastHeard = now;
        setReading({ note: noteOf(freq, a4Ref.current), freq });
      } else if (now - lastHeard > HOLD_MS) {
        recent.length = 0;
        setReading(null);
      }
    }, TICK_MS);
    micRef.current = { stream, source, timer };
    setListening(true);
  };

  /* ---------- Nota de referência ---------- */
  const toneFreq = freqOfMidi(toneMidi, a4);

  const stopTone = () => {
    const tone = toneRef.current;
    if (!tone) return;
    const ac = ctxRef.current;
    const end = ac.currentTime + 0.08;
    tone.gain.gain.cancelScheduledValues(ac.currentTime);
    tone.gain.gain.setValueAtTime(tone.gain.gain.value, ac.currentTime);
    tone.gain.gain.linearRampToValueAtTime(0, end); // sem estalo ao parar
    tone.osc.stop(end + 0.02);
    tone.osc2.stop(end + 0.02);
    toneRef.current = null;
    setToneOn(false);
  };

  /** Começa a tocar; com `midi`, já toca essa nota (ex.: uma corda solta). */
  const startTone = (midi) => {
    const freq = typeof midi === 'number' ? freqOfMidi(midi, a4Ref.current) : toneFreq;
    if (typeof midi === 'number') setToneMidi(midi);
    if (!AudioCtx) {
      setError(t('Este navegador não toca áudio gerado. Tente outro navegador.'));
      return;
    }
    setError('');
    const ac = audio();
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0, ac.currentTime);
    gain.gain.linearRampToValueAtTime(0.22, ac.currentTime + 0.04);
    // Seno com um pouco da oitava acima: soa claro até em alto-falante de celular.
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const osc2 = ac.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2;
    const g2 = ac.createGain();
    g2.gain.value = 0.18;
    osc.connect(gain);
    osc2.connect(g2).connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc2.start();
    toneRef.current = { osc, osc2, gain };
    setToneOn(true);
  };

  // A referência ou a nota mudou com o som tocando: ajusta sem cortar.
  useEffect(() => {
    const tone = toneRef.current;
    if (!tone) return;
    const ac = ctxRef.current;
    tone.osc.frequency.setTargetAtTime(toneFreq, ac.currentTime, 0.02);
    tone.osc2.frequency.setTargetAtTime(toneFreq * 2, ac.currentTime, 0.02);
  }, [toneFreq]);

  // Sair da tela (ou do app) solta o microfone e cala a nota.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) {
        stopMic();
        stopTone();
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      stopMic();
      stopTone();
      if (ctxRef.current) ctxRef.current.close();
    };
  }, []);

  const note = reading && reading.note;
  return {
    a4,
    setA4,
    toneMidi,
    setToneMidi,
    toneFreq,
    listening,
    toneOn,
    reading,
    note,
    cents: note ? Math.max(-50, Math.min(50, note.cents)) : 0,
    inTune: !!note && Math.abs(note.cents) <= IN_TUNE,
    error,
    startMic,
    stopMic,
    startTone,
    stopTone
  };
}

/** Frase curta para o que o microfone está ouvindo. */
export function tunerHint(engine) {
  if (!engine.listening) return '';
  if (!engine.note) return t('Cante ou toque uma nota longa.');
  if (engine.inTune) return t('Afinado');
  return engine.note.cents < 0 ? t('Baixo — suba um pouco') : t('Alto — desça um pouco');
}

export const fmtHz = (f) => f.toFixed(1).replace('.', ',') + ' Hz';
