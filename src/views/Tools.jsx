/* =========================================================================
 * Tools.jsx — Utilitários: afinador e dicionário de acordes.
 * Rotas: #/utilitarios/afinador e #/utilitarios/acordes.
 * ========================================================================= */
import { useMemo, useState } from 'react';
import { Icon } from '../components/Icon.jsx';
import { Tuner } from '../components/Tuner.jsx';
import { GuitarDiagram, PianoDiagram } from '../components/ChordDiagrams.jsx';
import { navigate } from '../state/router.js';
import { noteLocal } from '../lib/music.js';
import { ROOTS, QUALITIES, chordInfo, parseChord, guitarVoicings, voicingMidi } from '../lib/chords.js';
import { playNotes, canPlay } from '../lib/synth.js';

import { t } from '../i18n/index.ts';
const TABS = [
  { id: 'afinador', label: 'Afinador', icon: 'mic' },
  { id: 'acordes', label: 'Acordes', icon: 'music' }
];

export function Tools({ tab }) {
  const current = TABS.some((x) => x.id === tab) ? tab : 'afinador';
  return (
    <div className="tools">
      <div className="pill-tabs" role="tablist" aria-label={t('Utilitários')}>
        {TABS.map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={current === tb.id} onClick={() => navigate('tools', tb.id)}>
            <Icon name={tb.icon} /> {t(tb.label)}
          </button>
        ))}
      </div>
      {current === 'afinador' ? (
        <div className="tools-tuner">
          <Tuner />
          <p className="muted small">{t('Sem microfone por perto? Toque o Lá de referência e afine de ouvido.')}</p>
        </div>
      ) : (
        <ChordDictionary />
      )}
    </div>
  );
}

function ChordDictionary() {
  const [root, setRoot] = useState('C');
  const [quality, setQuality] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const info = useMemo(() => chordInfo(root, quality), [root, quality]);
  const voicings = useMemo(() => guitarVoicings(root, quality, 4), [root, quality]);

  // Posição fechada no teclado, a partir da tônica na oitava central.
  const pianoMidis = info.notes.map((n) => 60 + info.root.pc + n.interval);
  const labels = Object.fromEntries(info.notes.map((n, i) => [pianoMidis[i], n.name]));

  const onSearch = (e) => {
    e.preventDefault();
    const parsed = parseChord(query);
    if (!parsed) {
      setError(t('Não reconheci essa cifra. Exemplos: F#m7, Bb7M, C°, Am7(b5), G7sus4.'));
      return;
    }
    setError('');
    setRoot(parsed.root);
    setQuality(parsed.quality);
  };

  return (
    <div className="chords">
      <form className="chord-search" onSubmit={onSearch} role="search">
        <label className="search-field">
          <Icon name="search" />
          <input
            type="search"
            enterKeyHint="search"
            aria-label={t('Digite uma cifra')}
            placeholder={t('Digite a cifra — ex.: F#m7, Bb7M, Am7(b5)')}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck="false"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button type="submit" className="btn btn-line">
          {t('Mostrar')}
        </button>
      </form>
      {error && (
        <p className="chord-error small" role="alert">
          {error}
        </p>
      )}

      <div className="chord-pick" role="group" aria-label={t('Tônica')}>
        {ROOTS.map((r) => (
          <button
            key={r.id}
            type="button"
            className="filter-chip chord-root"
            aria-pressed={root === r.id}
            onClick={() => {
              setRoot(r.id);
              setError('');
            }}
          >
            <b>{r.id.replace('b', '♭')}</b> <small>{noteLocal(r.id)}</small>
          </button>
        ))}
      </div>
      <div className="chord-pick" role="group" aria-label={t('Tipo de acorde')}>
        {QUALITIES.map((q) => (
          <button
            key={q.id || 'maj'}
            type="button"
            className="filter-chip"
            aria-pressed={quality === q.id}
            title={t(q.pt)}
            onClick={() => {
              setQuality(q.id);
              setError('');
            }}
          >
            {q.label}
          </button>
        ))}
      </div>

      <section className="chord-head" aria-live="polite">
        <h2 className="chord-symbol">{info.symbol.replace(/b/g, '♭')}</h2>
        <p className="chord-name">{info.nameLocal}</p>
        <div className="chips">
          {info.notes.map((n) => (
            <span key={n.interval} className={'chip' + (n.interval === 0 ? ' chip-hot' : '')}>
              {n.nameLocal} · {n.intervalName}
            </span>
          ))}
        </div>
      </section>

      <section className="block">
        <h3 className="chord-sub">{t('Violão')}</h3>
        {voicings.length ? (
          <div className="gdiagrams">
            {voicings.map((v) => (
              <figure key={v.frets.join(',')} className="gcard">
                <GuitarDiagram voicing={v} rootPc={info.root.pc} symbol={info.symbol} />
                <figcaption>
                  <span className="gcode">{v.frets.map((f) => (f < 0 ? 'x' : f)).join(' ')}</span>
                  {canPlay() && (
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={t('Ouvir {acorde} nesta posição', { acorde: info.symbol })}
                      onClick={() => playNotes(voicingMidi(v.frets))}
                    >
                      <Icon name="speaker" />
                    </button>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <p className="muted">{t('Nenhuma posição confortável encontrada para esse acorde.')}</p>
        )}
        <p className="muted small">
          {t('Da 6ª corda (Mi grave, à esquerda) para a 1ª. ○ solta, × abafada; a tônica aparece em destaque.')}
        </p>
      </section>

      <section className="block">
        <h3 className="chord-sub">{t('Teclado')}</h3>
        <div className="piano-wrap">
          <PianoDiagram midis={pianoMidis} rootPc={info.root.pc} labels={labels} />
          {canPlay() && (
            <button type="button" className="btn btn-line btn-sm" onClick={() => playNotes(pianoMidis, { strum: 0 })}>
              <Icon name="speaker" /> {t('Ouvir')}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
