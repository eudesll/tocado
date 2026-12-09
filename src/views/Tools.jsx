/* =========================================================================
 * Tools.jsx — Utilitários no estilo Holofote: uma coisa por vez, no centro
 * do palco. Afinador e dicionário de acordes alternam por abas.
 * Rotas: #/utilitarios/afinador e #/utilitarios/acordes.
 * ========================================================================= */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon.jsx';
import { Tuner } from '../components/Tuner.jsx';
import { GuitarDiagram, PianoDiagram } from '../components/ChordDiagrams.jsx';
import { navigate } from '../state/router.js';
import { noteLocal, keyDisplayName } from '../lib/music.js';
import {
  ROOTS,
  QUALITIES,
  FIELD_MODES,
  FUNCTION_NAMES,
  chordInfo,
  parseChord,
  guitarVoicings,
  voicingMidi,
  harmonicField
} from '../lib/chords.js';
import { playNotes, canPlay } from '../lib/synth.js';
import { pad2 } from '../lib/text.js';
import { t } from '../i18n/index.ts';

const TABS = [
  { id: 'afinador', label: 'Afinador', icon: 'mic' },
  { id: 'acordes', label: 'Acordes', icon: 'music' }
];

export function Tools({ tab }) {
  const current = TABS.some((x) => x.id === tab) ? tab : 'afinador';
  return (
    <div className="tools">
      <div className="pill-tabs ho-tabs" role="tablist" aria-label={t('Utilitários')}>
        {TABS.map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={current === tb.id} onClick={() => navigate('tools', tb.id)}>
            <Icon name={tb.icon} /> {t(tb.label)}
          </button>
        ))}
      </div>
      {current === 'afinador' ? <Tuner /> : <ChordDictionary />}
    </div>
  );
}

function ChordDictionary() {
  const [root, setRoot] = useState('C');
  // O campo harmônico segue a tônica escolhida, não o grau que se toca nele.
  const [fieldKey, setFieldKey] = useState('C');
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
    setFieldKey(parsed.root);
  };

  return (
    <section className="ho-chords" aria-label={t('Dicionário de acordes')}>
      <form className="chord-search ho-search" onSubmit={onSearch} role="search">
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
      </form>
      {error && (
        <p className="chord-error small" role="alert">
          {error}
        </p>
      )}

      <div className="ho-chord-title" aria-live="polite">
        <p className="eyebrow">{info.notes.map((n) => n.nameLocal).join(' · ')}</p>
        <h2 className="spot-title">{info.symbol.replace(/b/g, '♭')}</h2>
        <p className="spot-who">{info.nameLocal}</p>
      </div>

      <div className="ho-roots" role="group" aria-label={t('Tônica')}>
        {ROOTS.map((r) => (
          <button
            key={r.id}
            type="button"
            className="ho-root"
            aria-pressed={root === r.id}
            onClick={() => {
              setRoot(r.id);
              setFieldKey(r.id);
              setError('');
            }}
          >
            {r.id.replace('b', '♭')} <small>{noteLocal(r.id)}</small>
          </button>
        ))}
      </div>
      <div className="chips chips-center ho-qualities" role="group" aria-label={t('Tipo de acorde')}>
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

      <HarmonicField
        fieldKey={fieldKey}
        current={{ root, quality }}
        onPick={(d) => {
          setRoot(d.rootId);
          setQuality(d.quality);
          setError('');
        }}
      />

      <h3 className="sr-only">{t('Violão')}</h3>
      {voicings.length ? (
        <div className="ho-shapes">
          {voicings.map((v, i) => (
            <figure key={v.frets.join(',')} className="ho-shape">
              <span className="ho-shape-num" aria-hidden="true">
                {pad2(i + 1)}
              </span>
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
      <p className="muted small ho-legend">
        {t('Da 6ª corda (Mi grave, à esquerda) para a 1ª. ○ solta, × abafada; a tônica aparece em destaque.')}
      </p>

      <h3 className="sr-only">{t('Teclado')}</h3>
      <div className="ho-piano">
        <PianoDiagram midis={pianoMidis} rootPc={info.root.pc} labels={labels} />
        {canPlay() && (
          <button type="button" className="btn btn-line btn-sm" onClick={() => playNotes(pianoMidis, { strum: 0 })}>
            <Icon name="speaker" /> {t('Ouvir no teclado')}
          </button>
        )}
      </div>
    </section>
  );
}

const FUNCTION_ORDER = { T: 0, S: 1, D: 2 };

/**
 * Campo harmônico da tônica escolhida: os sete graus com numeral, acorde e
 * função. Tocar num grau mostra o acorde acima sem tirar o campo do tom.
 */
function HarmonicField({ fieldKey, current, onPick }) {
  const [mode, setMode] = useState('maior');
  const [tetrads, setTetrads] = useState(false);
  const [playing, setPlaying] = useState(-1);
  const timers = useRef([]);
  const field = useMemo(() => harmonicField(fieldKey, mode, tetrads), [fieldKey, mode, tetrads]);
  const keyName = keyDisplayName(fieldKey + (mode === 'maior' ? '' : 'm'));

  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPlaying(-1);
  };
  useEffect(() => stop, []);
  useEffect(stop, [fieldKey, mode, tetrads]);

  // Toca os sete graus em sequência, cada um em posição fechada perto do Dó central.
  const playField = () => {
    stop();
    field.forEach((d, i) => {
      timers.current.push(
        setTimeout(() => {
          setPlaying(i);
          const info = chordInfo(d.rootId, d.quality);
          const base = 48 + info.root.pc + (info.root.pc < 5 ? 12 : 0);
          playNotes(
            info.notes.map((n) => base + n.interval),
            { strum: 0.02, dur: 1.2 }
          );
        }, i * 620)
      );
    });
    timers.current.push(setTimeout(() => setPlaying(-1), field.length * 620 + 400));
  };

  return (
    <section className="hf" aria-labelledby="hfTitle">
      <div className="hf-head">
        <h3 id="hfTitle">{t('Campo harmônico de {tom}', { tom: keyName })}</h3>
        <div className="hf-controls">
          <div className="chips" role="group" aria-label={t('Modo do campo harmônico')}>
            {Object.entries(FIELD_MODES).map(([id, m]) => (
              <button key={id} type="button" className="filter-chip" aria-pressed={mode === id} onClick={() => setMode(id)}>
                {t(m.label)}
              </button>
            ))}
          </div>
          <div className="chips" role="group" aria-label={t('Notas por acorde')}>
            <button type="button" className="filter-chip" aria-pressed={!tetrads} onClick={() => setTetrads(false)}>
              {t('Tríades')}
            </button>
            <button type="button" className="filter-chip" aria-pressed={tetrads} onClick={() => setTetrads(true)}>
              {t('Tétrades')}
            </button>
          </div>
        </div>
      </div>
      <ol className="hf-degrees">
        {field.map((d, i) => {
          const isCurrent = d.rootId === current.root && d.quality === current.quality;
          return (
            <li key={d.degree}>
              <button
                type="button"
                className={'hf-degree hf-' + d.fn + (playing === i ? ' is-playing' : '')}
                aria-pressed={isCurrent}
                style={{ '--fn': FUNCTION_ORDER[d.fn] }}
                onClick={() => onPick(d)}
              >
                <span className="hf-roman">{d.roman}</span>
                <span className="hf-symbol">{d.symbol.replace(/b/g, '♭')}</span>
                <span className="hf-fn">
                  <i aria-hidden="true" />
                  {t(FUNCTION_NAMES[d.fn])}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="hf-foot">
        <p className="muted small">{t('Toque num grau para ver o acorde; o campo continua no tom de {tom}.', { tom: keyName })}</p>
        {canPlay() && (
          <button type="button" className="btn btn-line btn-sm" onClick={playing >= 0 ? stop : playField}>
            <Icon name={playing >= 0 ? 'stop' : 'speaker'} /> {playing >= 0 ? t('Parar') : t('Ouvir o campo')}
          </button>
        )}
      </div>
    </section>
  );
}
