/* Header.jsx — Pílula de vidro com a navegação e as ferramentas.
 * O destaque desliza até a aba ativa (250 ms, ease-out); na primeira pintura
 * ele já nasce no lugar, sem animar. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { hrefFor } from '../state/router.js';

import { t } from '../i18n/index.ts';
const NAV = [
  { view: 'dashboard', label: 'Hoje', icon: 'today' },
  { view: 'songs', label: 'Repertório', icon: 'library' },
  { view: 'setlists', label: 'Setlists', icon: 'setlists' },
  { view: 'practice', label: 'Ensaios', icon: 'practice' },
  { view: 'tools', label: 'Utilitários', icon: 'tools' }
];

// A ficha da música e "Como funciona" vivem dentro de Repertório e Ensaios.
const NAV_OF = { song: 'songs', method: 'practice', data: null };

export function Header({ view, dueCount, theme, onToggleTheme, onOpenPalette }) {
  const navRef = useRef(null);
  const hlRef = useRef(null);
  const [ready, setReady] = useState(false);
  const active = view in NAV_OF ? NAV_OF[view] : view;

  useLayoutEffect(() => {
    const nav = navRef.current;
    const hl = hlRef.current;
    if (!nav || !hl) return undefined;
    const place = () => {
      const el = nav.querySelector('[aria-current="page"]');
      if (!el) {
        hl.style.opacity = '0';
        return;
      }
      hl.style.opacity = '';
      hl.style.width = el.offsetWidth + 'px';
      hl.style.transform = 'translateX(' + el.offsetLeft + 'px)';
      if (el.scrollIntoView && nav.scrollWidth > nav.clientWidth) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    place();
    window.addEventListener('resize', place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    return () => window.removeEventListener('resize', place);
  }, [active, dueCount]);

  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <header className="app-header">
      <a className="brand" href={hrefFor('dashboard')} aria-label={t('Tocadô — Hoje')}>
        <img className="brand-mark" src="./icons/icon.svg" alt="" width="26" height="26" />
        <span className="brand-name">Tocadô</span>
      </a>
      <nav className="nav" ref={navRef} aria-label={t('Navegação principal')} data-ready={ready ? '' : undefined}>
        <span className="nav-highlight" ref={hlRef} aria-hidden="true" />
        {NAV.map((item) => (
          <a key={item.view} href={hrefFor(item.view)} className="nav-item" aria-current={active === item.view ? 'page' : undefined}>
            <Icon name={item.icon} className="nav-icon" />
            <span>{t(item.label)}</span>
            {item.view === 'practice' && dueCount > 0 && (
              <span className="badge" aria-label={t('{n} pendentes', { n: dueCount })}>
                {dueCount}
              </span>
            )}
          </a>
        ))}
      </nav>
      <div className="header-tools">
        <button type="button" className="tool-btn" onClick={onOpenPalette} title={t('Buscar ou executar comando (Ctrl/⌘ + K)')}>
          <Icon name="search" />
          <span className="sr-only">{t('Buscar ou executar comando')}</span>
          <kbd className="tool-kbd">Ctrl K</kbd>
        </button>
        <button
          type="button"
          className="tool-btn"
          onClick={onToggleTheme}
          aria-pressed={theme === 'dark'}
          title={theme === 'dark' ? t('Tema palco (escuro) — clique para alternar') : t('Tema matinê (claro) — clique para alternar')}
          aria-label={theme === 'dark' ? t('Ativar tema claro') : t('Ativar tema escuro')}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
        <a
          className="tool-btn"
          href={hrefFor('data')}
          aria-current={view === 'data' ? 'page' : undefined}
          title={t('Ajustes e dados')}
          aria-label={t('Ajustes e dados')}
        >
          <Icon name="settings" />
        </a>
      </div>
    </header>
  );
}
