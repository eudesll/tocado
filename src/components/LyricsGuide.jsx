/* =========================================================================
 * LyricsGuide.jsx — Letra verso a verso durante o ensaio.
 *
 * Um guia para acompanhar enquanto toca: o verso da vez em destaque, o
 * anterior e o próximo apagados. Toque no verso (ou use → / espaço) para
 * avançar e ← para voltar — dá para trabalhar uma frase de cada vez e
 * repetir a que travou. "Inteira" mostra a letra toda.
 * ========================================================================= */
import { useMemo, useState } from 'react';

import { t } from '../i18n/index.ts';
/** Quebra a letra em versos, guardando em que estrofe cada um está. */
export function splitVerses(lyrics) {
  const verses = [];
  let stanza = 1;
  let blank = false;
  String(lyrics || '')
    .split(/\r?\n/)
    .forEach((raw) => {
      const line = raw.trim();
      if (!line) {
        blank = true;
        return;
      }
      if (blank && verses.length) stanza++;
      blank = false;
      verses.push({ text: line, stanza });
    });
  return verses;
}

export function LyricsGuide({ lyrics }) {
  const verses = useMemo(() => splitVerses(lyrics), [lyrics]);
  const [mode, setMode] = useState('verse');
  const [at, setAt] = useState(0);
  const i = Math.min(at, Math.max(0, verses.length - 1));
  const go = (n) => setAt(Math.max(0, Math.min(verses.length - 1, n)));

  if (!verses.length) return null;
  const cur = verses[i];
  const prev = verses[i - 1];
  const next = verses[i + 1];
  const stanzas = verses[verses.length - 1].stanza;

  const onKey = (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(i + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(i - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      go(0);
    }
  };

  return (
    <div className="lyrics-guide">
      <div className="lyrics-guide-modes" role="group" aria-label={t('Modo da letra')}>
        <button type="button" className="filter-chip" aria-pressed={mode === 'verse'} onClick={() => setMode('verse')}>
          {t('Verso a verso')}
        </button>
        <button type="button" className="filter-chip" aria-pressed={mode === 'all'} onClick={() => setMode('all')}>
          {t('Inteira')}
        </button>
      </div>
      {mode === 'all' ? (
        <pre className="lyrics">{lyrics}</pre>
      ) : (
        <>
          {/* O botão é o verso atual (Enter/espaço avançam, ← volta). Tocar em
              qualquer ponto do cartão também avança — atalho de toque/mouse. */}
          {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
          <div className="verse-stage" onClick={() => go(i + 1)}>
            <p className="verse verse-prev" aria-hidden="true">
              {prev && prev.stanza === cur.stanza ? prev.text : ' '}
            </p>
            <button
              type="button"
              className="verse verse-cur"
              key={i}
              onKeyDown={onKey}
              onClick={(e) => {
                e.stopPropagation();
                go(i + 1);
              }}
            >
              <span className="sr-only">
                Verso {i + 1} de {verses.length}:
              </span>{' '}
              {cur.text}
            </button>
            <p className="verse verse-next" aria-hidden="true">
              {next ? (next.stanza !== cur.stanza ? '· ' + next.text : next.text) : t('fim da letra')}
            </p>
          </div>
          <p className="sr-only" aria-live="polite">
            {cur.text}
          </p>
          <div className="verse-nav">
            <button
              type="button"
              className="btn btn-line btn-sm"
              disabled={i === 0}
              onClick={() => go(i - 1)}
              aria-label={t('Verso anterior')}
            >
              ←
            </button>
            <span className="verse-count">
              verso <b>{i + 1}</b> de {verses.length}
              {stanzas > 1 ? ' · estrofe ' + cur.stanza : ''}
            </span>
            <button
              type="button"
              className="btn btn-line btn-sm"
              disabled={i >= verses.length - 1}
              onClick={() => go(i + 1)}
              aria-label={t('Próximo verso')}
            >
              →
            </button>
            {i > 0 && (
              <button type="button" className="link small" onClick={() => go(0)}>
                {t('Do início')}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
