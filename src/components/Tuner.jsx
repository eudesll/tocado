/* =========================================================================
 * Tuner.jsx — Afinador do ensaio.
 *
 * Duas formas de afinar:
 *   - Microfone: mostra a nota que você canta ou toca e o desvio em cents.
 *   - Lá de referência: toca um Lá (440 Hz, ajustável) para afinar de ouvido
 *     quando não há microfone à mão.
 * Tudo roda no aparelho; o áudio do microfone não sai dele.
 * ========================================================================= */
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { detectPitch, noteOf, freqOfMidi } from '../lib/pitch.js';

const IN_TUNE = 5; // cents
const HOLD_MS = 700; // mantém a última nota um instante depois do silêncio
const TICK_MS = 50; // ~20 leituras por segundo
const A_MIN = 430;
const A_MAX = 450;

const AudioCtx = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;

function micError(err) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
    return 'O microfone só funciona em https ou em localhost. Use o Lá de referência.';
  const name = err && err.name;
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Sem permissão para o microfone. Libere nas configurações do navegador ou use o Lá de referência.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Nenhum microfone encontrado. Use o Lá de referência.';
  if (name === 'NotReadableError') return 'O microfone está em uso por outro app. Feche-o ou use o Lá de referência.';
  return 'Não foi possível abrir o microfone. Use o Lá de referência.';
}

const fmtHz = (f) => f.toFixed(1).replace('.', ',') + ' Hz';

export function Tuner() {
  const [a4, setA4] = useState(440);
  const [octave, setOctave] = useState(4); // Lá4 = 440 Hz, Lá3 = 220 Hz
  const [listening, setListening] = useState(false);
  const [toneOn, setToneOn] = useState(false);
  const [reading, setReading] = useState(null); // { note, freq }
  const [error, setError] = useState('');

  const ctxRef = useRef(null);
  const micRef = useRef(null); // { stream, source, analyser, timer }
  const toneRef = useRef(null); // { osc, osc2, gain }
  const a4Ref = useRef(a4);
  a4Ref.current = a4;

  const ctx = () => {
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
    m.stream.getTracks().forEach((t) => t.stop());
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
    const ac = ctx();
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
    micRef.current = { stream, source, analyser, timer };
    setListening(true);
  };

  /* ---------- Lá de referência ---------- */
  const toneFreq = freqOfMidi(octave === 4 ? 69 : 57, a4);

  const stopTone = () => {
    const t = toneRef.current;
    if (!t) return;
    const ac = ctxRef.current;
    const end = ac.currentTime + 0.08;
    t.gain.gain.cancelScheduledValues(ac.currentTime);
    t.gain.gain.setValueAtTime(t.gain.gain.value, ac.currentTime);
    t.gain.gain.linearRampToValueAtTime(0, end); // sem estalo ao parar
    t.osc.stop(end + 0.02);
    t.osc2.stop(end + 0.02);
    toneRef.current = null;
    setToneOn(false);
  };

  const startTone = () => {
    if (!AudioCtx) {
      setError('Este navegador não toca áudio gerado. Tente outro navegador.');
      return;
    }
    setError('');
    const ac = ctx();
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0, ac.currentTime);
    gain.gain.linearRampToValueAtTime(0.22, ac.currentTime + 0.04);
    // Seno com um pouco da oitava acima: soa claro até em alto-falante de celular.
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = toneFreq;
    const osc2 = ac.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = toneFreq * 2;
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

  // A referência ou a oitava mudou com o Lá tocando: ajusta sem cortar o som.
  useEffect(() => {
    const t = toneRef.current;
    if (!t) return;
    const ac = ctxRef.current;
    t.osc.frequency.setTargetAtTime(toneFreq, ac.currentTime, 0.02);
    t.osc2.frequency.setTargetAtTime(toneFreq * 2, ac.currentTime, 0.02);
  }, [toneFreq]);

  // Sair da tela (ou do app) solta o microfone e cala o Lá.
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
  const cents = note ? Math.max(-50, Math.min(50, note.cents)) : 0;
  const inTune = note && Math.abs(note.cents) <= IN_TUNE;
  const hint = !listening
    ? ''
    : !note
      ? 'Cante ou toque uma nota longa.'
      : inTune
        ? 'Afinado'
        : note.cents < 0
          ? 'Baixo — suba um pouco'
          : 'Alto — desça um pouco';

  return (
    <div className="panel tuner" id="afinador">
      <h2>Afinador</h2>
      <div className={'tuner-face' + (inTune ? ' in-tune' : '') + (listening ? ' is-on' : '')}>
        <p className="tuner-note" aria-hidden="true">
          {note ? (
            <>
              {note.namePt}
              <small>
                {note.name}
                {note.octave}
              </small>
            </>
          ) : (
            <span className="tuner-idle">{listening ? '…' : '—'}</span>
          )}
        </p>
        <div className="tuner-meter" aria-hidden="true">
          <span className="tuner-zone" />
          <span className="tuner-center" />
          <span className="tuner-needle" style={{ transform: 'translateX(' + cents + '%)', opacity: note ? 1 : 0 }} />
        </div>
        <div className="tuner-scale" aria-hidden="true">
          <span>−50</span>
          <span>0</span>
          <span>+50 cents</span>
        </div>
        <p className="tuner-hint" role="status" aria-live="polite">
          {note ? (
            <>
              {hint} · {note.cents > 0 ? '+' : note.cents < 0 ? '−' : ''}
              {Math.abs(note.cents)} cents · {fmtHz(reading.freq)}
            </>
          ) : (
            hint
          )}
          {note && (
            <span className="sr-only">
              {' '}
              Nota {note.namePt} {note.octave}.
            </span>
          )}
        </p>
      </div>

      <div className="tuner-acts">
        <button
          type="button"
          className={'btn btn-sm ' + (listening ? 'btn-primary' : 'btn-line')}
          aria-pressed={listening}
          onClick={() => (listening ? stopMic() : startMic())}
        >
          <Icon name="mic" /> {listening ? 'Parar microfone' : 'Ouvir pelo microfone'}
        </button>
        <button
          type="button"
          className={'btn btn-sm ' + (toneOn ? 'btn-primary' : 'btn-line')}
          aria-pressed={toneOn}
          onClick={() => (toneOn ? stopTone() : startTone())}
        >
          <Icon name={toneOn ? 'stop' : 'speaker'} /> {toneOn ? 'Parar o Lá' : 'Tocar Lá'}
        </button>
      </div>

      <div className="tuner-ref">
        <div className="tuner-oct" role="group" aria-label="Oitava do Lá de referência">
          <button type="button" className="filter-chip" aria-pressed={octave === 4} onClick={() => setOctave(4)}>
            Lá 4 · agudo
          </button>
          <button type="button" className="filter-chip" aria-pressed={octave === 3} onClick={() => setOctave(3)}>
            Lá 3 · grave
          </button>
        </div>
        <div className="tuner-a4" role="group" aria-label="Frequência de referência do Lá">
          <button
            type="button"
            className="icon-btn"
            aria-label="Baixar a referência em 1 Hz"
            disabled={a4 <= A_MIN}
            onClick={() => setA4((v) => Math.max(A_MIN, v - 1))}
          >
            −
          </button>
          <span>
            Lá = <strong>{a4} Hz</strong>
          </span>
          <button
            type="button"
            className="icon-btn"
            aria-label="Subir a referência em 1 Hz"
            disabled={a4 >= A_MAX}
            onClick={() => setA4((v) => Math.min(A_MAX, v + 1))}
          >
            +
          </button>
        </div>
      </div>
      <p className="muted small">{toneOn ? 'Tocando ' + fmtHz(toneFreq) + '. ' : ''}O áudio do microfone é analisado só neste aparelho.</p>
      {error && (
        <p className="tuner-error small" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
