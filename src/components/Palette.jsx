/* Palette.jsx — Paleta de comandos (Ctrl/⌘ + K). Abre sem animação:
 * é uma ação de teclado de alta frequência. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { fold } from '../lib/text.js';

import { t } from '../i18n/index.ts';
export function Palette({ commands, onClose }) {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const input = useRef(null);
  const list = useRef(null);
  const opener = useRef(document.activeElement);

  const results = useMemo(() => {
    const q = fold(query);
    if (!q) return commands.slice(0, 14);
    return commands.filter((c) => fold(c.label + ' ' + c.hint + ' ' + c.group).includes(q)).slice(0, 20);
  }, [commands, query]);

  useEffect(() => {
    input.current && input.current.focus();
    document.body.classList.add('palette-open');
    const back = opener.current;
    return () => {
      document.body.classList.remove('palette-open');
      if (back && back.focus && document.contains(back)) back.focus();
    };
  }, []);

  useEffect(() => {
    setIndex(0);
  }, [query]);

  useEffect(() => {
    const el = list.current && list.current.querySelector('[aria-selected="true"]');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }, [index]);

  const run = (i) => {
    const item = results[i];
    if (!item) return;
    onClose();
    item.run();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIndex((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIndex((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(index);
    }
  };

  let lastGroup = null;
  return (
    // Clicar fora fecha (atalho de mouse); Esc faz o mesmo pelo teclado.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className="palette-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* O diálogo concentra as setas/Enter do combobox, que é quem tem o foco. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div className="palette" role="dialog" aria-modal="true" aria-label={t('Comandos e busca')} onKeyDown={onKeyDown}>
        <div className="palette-field">
          <Icon name="search" />
          <input
            ref={input}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="paletteList"
            aria-autocomplete="list"
            aria-activedescendant={results.length ? 'paletteOpt' + index : undefined}
            autoComplete="off"
            spellCheck="false"
            enterKeyHint="go"
            placeholder={t('Buscar música, ir para… ou executar um comando')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <kbd>Esc</kbd>
        </div>
        <ul className="palette-list" id="paletteList" role="listbox" aria-label={t('Resultados')} ref={list}>
          {!results.length && <li className="palette-empty">{t('Nada encontrado para essa busca.')}</li>}
          {results.map((item, i) => {
            const header =
              item.group !== lastGroup ? (
                <li className="palette-group" role="presentation" key={'g' + item.group}>
                  {item.group}
                </li>
              ) : null;
            lastGroup = item.group;
            return [
              header,
              // Opções do listbox: o teclado chega a elas pelo combobox (setas + Enter).
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <li
                key={item.group + item.label + i}
                id={'paletteOpt' + i}
                className="palette-item"
                role="option"
                aria-selected={i === index}
                onMouseMove={() => setIndex(i)}
                onClick={() => run(i)}
              >
                <Icon name={item.icon} />
                <span className="palette-label">{item.label}</span>
                <span className="palette-hint">{item.hint}</span>
              </li>
            ];
          })}
        </ul>
        <div className="palette-foot" aria-hidden="true">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> navegar
          </span>
          <span>
            <kbd>Enter</kbd> abrir
          </span>
          <span>
            <kbd>Esc</kbd> fechar
          </span>
        </div>
      </div>
    </div>
  );
}
