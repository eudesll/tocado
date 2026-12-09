/* =========================================================================
 * Tuner.jsx — Afinador no estilo Holofote: a nota ouvida ocupa o centro,
 * gigante e em itálico, sob o mesmo foco de luz da tela Hoje.
 * A lógica (microfone, detecção, nota de referência) vive em useTunerEngine.js.
 * ========================================================================= */
import { Icon } from './Icon.jsx';
import { useTunerEngine, tunerHint, fmtHz, A_MIN, A_MAX } from './useTunerEngine.js';
import { t } from '../i18n/index.ts';

export function Tuner() {
  const e = useTunerEngine();
  const hint = tunerHint(e);
  return (
    <section className="ho-stage" aria-labelledby="tunerTitle">
      <h2 className="sr-only" id="tunerTitle">
        {t('Afinador')}
      </h2>
      <p className="eyebrow">
        {e.listening ? t('Ouvindo') : e.toneOn ? t('Tocando') : t('Afinador')} ·{' '}
        <b>{e.toneOn ? fmtHz(e.toneFreq) : t('Lá') + ' = ' + e.a4 + ' Hz'}</b>
      </p>
      <div className={'ho-note' + (e.inTune ? ' in-tune' : '')} aria-hidden="true">
        {e.note ? (
          <>
            <span className="ho-note-name">{e.note.nameLocal}</span>
            <span className="ho-note-oct">{e.note.octave}</span>
          </>
        ) : (
          <span className={'ho-note-name' + (e.toneOn ? '' : ' ho-idle')}>{t('Lá')}</span>
        )}
      </div>
      <div className={'ho-line' + (e.inTune ? ' in-tune' : '')} aria-hidden="true">
        <span className="ho-line-zone" />
        <span className="ho-line-dot" style={{ transform: 'translateX(' + e.cents + '%)', opacity: e.note ? 1 : 0 }} />
      </div>
      <p className="ho-hint" role="status" aria-live="polite">
        {e.note ? (
          <>
            {hint} · {e.note.cents > 0 ? '+' : e.note.cents < 0 ? '−' : ''}
            {Math.abs(e.note.cents)} cents · {fmtHz(e.reading.freq)}
            <span className="sr-only"> {t('Nota {nota}.', { nota: e.note.nameLocal + e.note.octave })}</span>
          </>
        ) : (
          hint || t('Cante ou toque uma nota longa, ou ouça o Lá para afinar de ouvido.')
        )}
      </p>
      <div className="spot-cta">
        <button
          type="button"
          className="btn btn-primary btn-go"
          aria-pressed={e.listening}
          onClick={() => (e.listening ? e.stopMic() : e.startMic())}
        >
          <Icon name="mic" /> {e.listening ? t('Parar microfone') : t('Ouvir pelo microfone')}
        </button>
        <button
          type="button"
          className={'btn btn-lg ' + (e.toneOn ? 'btn-primary' : 'btn-line')}
          aria-pressed={e.toneOn}
          onClick={() => (e.toneOn ? e.stopTone() : e.startTone())}
        >
          <Icon name={e.toneOn ? 'stop' : 'speaker'} /> {e.toneOn ? t('Parar o Lá') : t('Tocar Lá')}
        </button>
      </div>
      <div className="ho-ref">
        <div className="chips chips-center" role="group" aria-label={t('Oitava do Lá de referência')}>
          <button type="button" className="filter-chip" aria-pressed={e.toneMidi === 69} onClick={() => e.setToneMidi(69)}>
            {t('Lá 4 · agudo')}
          </button>
          <button type="button" className="filter-chip" aria-pressed={e.toneMidi === 57} onClick={() => e.setToneMidi(57)}>
            {t('Lá 3 · grave')}
          </button>
        </div>
        <div className="tuner-a4" role="group" aria-label={t('Frequência de referência do Lá')}>
          <button
            type="button"
            className="icon-btn"
            aria-label={t('Baixar a referência em 1 Hz')}
            disabled={e.a4 <= A_MIN}
            onClick={() => e.setA4((v) => Math.max(A_MIN, v - 1))}
          >
            −
          </button>
          <span>
            {t('Lá')} = <strong>{e.a4} Hz</strong>
          </span>
          <button
            type="button"
            className="icon-btn"
            aria-label={t('Subir a referência em 1 Hz')}
            disabled={e.a4 >= A_MAX}
            onClick={() => e.setA4((v) => Math.min(A_MAX, v + 1))}
          >
            +
          </button>
        </div>
      </div>
      <p className="muted small ho-privacy">{t('O áudio do microfone é analisado só neste aparelho.')}</p>
      {e.error && (
        <p className="tuner-error small" role="alert">
          {e.error}
        </p>
      )}
    </section>
  );
}
