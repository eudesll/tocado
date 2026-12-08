/* =========================================================================
 * Tuner.jsx — Afinador (aparência). A lógica vive em useTunerEngine.js.
 *   - Microfone: mostra a nota que você canta ou toca e o desvio em cents.
 *   - Lá de referência: para afinar de ouvido quando não há microfone.
 * ========================================================================= */
import { Icon } from './Icon.jsx';
import { useTunerEngine, tunerHint, fmtHz, A_MIN, A_MAX } from './useTunerEngine.js';
import { t } from '../i18n/index.ts';

export function Tuner() {
  const engine = useTunerEngine();
  const { a4, setA4, toneMidi, setToneMidi, toneFreq, listening, toneOn, reading, note, cents, inTune, error } = engine;
  const { startMic, stopMic, startTone, stopTone } = engine;
  const octave = toneMidi === 57 ? 3 : 4;
  const setOctave = (o) => setToneMidi(o === 3 ? 57 : 69);
  const hint = tunerHint(engine);

  return (
    <div className="panel tuner" id="afinador">
      <h2>{t('Afinador')}</h2>
      <div className={'tuner-face' + (inTune ? ' in-tune' : '') + (listening ? ' is-on' : '')}>
        <p className="tuner-note" aria-hidden="true">
          {note ? (
            <>
              {note.nameLocal}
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
          {note && <span className="sr-only"> {t('Nota {nota}.', { nota: note.nameLocal + note.octave })}</span>}
        </p>
      </div>

      <div className="tuner-acts">
        <button
          type="button"
          className={'btn btn-sm ' + (listening ? 'btn-primary' : 'btn-line')}
          aria-pressed={listening}
          onClick={() => (listening ? stopMic() : startMic())}
        >
          <Icon name="mic" /> {listening ? t('Parar microfone') : t('Ouvir pelo microfone')}
        </button>
        <button
          type="button"
          className={'btn btn-sm ' + (toneOn ? 'btn-primary' : 'btn-line')}
          aria-pressed={toneOn}
          onClick={() => (toneOn ? stopTone() : startTone())}
        >
          <Icon name={toneOn ? 'stop' : 'speaker'} /> {toneOn ? t('Parar o Lá') : t('Tocar Lá')}
        </button>
      </div>

      <div className="tuner-ref">
        <div className="tuner-oct" role="group" aria-label={t('Oitava do Lá de referência')}>
          <button type="button" className="filter-chip" aria-pressed={octave === 4} onClick={() => setOctave(4)}>
            {t('Lá 4 · agudo')}
          </button>
          <button type="button" className="filter-chip" aria-pressed={octave === 3} onClick={() => setOctave(3)}>
            {t('Lá 3 · grave')}
          </button>
        </div>
        <div className="tuner-a4" role="group" aria-label={t('Frequência de referência do Lá')}>
          <button
            type="button"
            className="icon-btn"
            aria-label={t('Baixar a referência em 1 Hz')}
            disabled={a4 <= A_MIN}
            onClick={() => setA4((v) => Math.max(A_MIN, v - 1))}
          >
            −
          </button>
          <span>
            {t('Lá')} = <strong>{a4} Hz</strong>
          </span>
          <button
            type="button"
            className="icon-btn"
            aria-label={t('Subir a referência em 1 Hz')}
            disabled={a4 >= A_MAX}
            onClick={() => setA4((v) => Math.min(A_MAX, v + 1))}
          >
            +
          </button>
        </div>
      </div>
      <p className="muted small">
        {toneOn ? t('Tocando {freq}.', { freq: fmtHz(toneFreq) }) + ' ' : ''}
        {t('O áudio do microfone é analisado só neste aparelho.')}
      </p>
      {error && (
        <p className="tuner-error small" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
