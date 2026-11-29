/* =========================================================================
 * Icon.jsx — Ícones próprios do Tocadô (SVG inline, herdam currentColor).
 *
 * Direção "Palco": traço fino e arredondado, e nos ícones de navegação uma
 * parte "de luz" (classe ic-glow) em laranja, que acende na aba ativa —
 * como o holofote da tela Hoje.
 * ========================================================================= */

const P = {
  // Navegação (com parte de luz)
  today: (
    <>
      <path className="ic-glow" d="M9.7 7.2 5.6 18.6h12.8L14.3 7.2z" />
      <rect x="8.6" y="2.6" width="6.8" height="4.6" rx="1.4" />
      <path d="M9.7 7.2 5.6 18.6M14.3 7.2l4.1 11.4" />
      <path d="M4 20.6h16" />
    </>
  ),
  library: (
    <>
      <circle className="ic-glow" cx="12" cy="12" r="3.4" />
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="3.4" />
      <path d="M12 5.4a6.6 6.6 0 0 1 6.6 6.6M5.4 12a6.6 6.6 0 0 0 6.6 6.6" />
      <circle cx="12" cy="12" r=".6" fill="currentColor" />
    </>
  ),
  setlists: (
    <>
      <path className="ic-glow" d="M3.5 6.5h10v11h-10v-3a2.5 2.5 0 0 0 0-5z" />
      <path d="M3.5 6.5h17v3a2.5 2.5 0 0 0 0 5v3h-17v-3a2.5 2.5 0 0 0 0-5z" />
      <path d="M13.5 7.5v1.6M13.5 11.2v1.6M13.5 14.9v1.6" />
      <path d="M6.5 10.5h4M6.5 13.5h2.6" />
    </>
  ),
  practice: (
    <>
      <path className="ic-glow" d="M7.7 17.5h8.6l-2.4-11.6h-3.8z" />
      <path d="M6 21h12L14.7 4.4a1 1 0 0 0-1-.8h-3.4a1 1 0 0 0-1 .8z" />
      <path d="M12 17.5 16.6 7.2" />
      <path d="M7.4 17.5h9.2" />
      <circle cx="15.5" cy="9.6" r="1.2" fill="currentColor" />
    </>
  ),

  tools: (
    <>
      <path className="ic-glow" d="M10.2 3.5h3.6v6.3a1.8 1.8 0 0 1-3.6 0z" />
      <path d="M8.4 3v6.8a3.6 3.6 0 0 0 7.2 0V3" />
      <path d="M12 13.4V21" />
      <path d="M10.2 21h3.6" />
      <path d="M18.6 6.4a5 5 0 0 1 0 5.2M5.4 6.4a5 5 0 0 0 0 5.2" />
    </>
  ),

  // Ferramentas e ações
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6" />
    </>
  ),
  settings: (
    <>
      <path d="M6 3.5v8.5M6 16v4.5M12 3.5v1.5M12 9v11.5M18 3.5v10.5M18 18v2.5" />
      <rect x="4" y="12" width="4" height="4" rx="1.3" />
      <rect x="10" y="5" width="4" height="4" rx="1.3" />
      <rect x="16" y="14" width="4" height="4" rx="1.3" />
    </>
  ),
  moon: <path d="M20.5 14.2A8.6 8.6 0 1 1 9.8 3.5a7 7 0 0 0 10.7 10.7z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.4v2.1M12 19.5v2.1M4.6 4.6l1.5 1.5M17.9 17.9l1.5 1.5M2.4 12h2.1M19.5 12h2.1M4.6 19.4l1.5-1.5M17.9 6.1l1.5-1.5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  play: <path d="M8 5.8v12.4a1 1 0 0 0 1.5.86l10.2-6.2a1 1 0 0 0 0-1.72L9.5 4.94A1 1 0 0 0 8 5.8z" fill="currentColor" stroke="none" />,
  music: (
    <>
      <path d="M9 18V5.5l11-2.5v13" />
      <path d="M9 9.5l11-2.5" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="2.5" width="6" height="11.5" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" />
    </>
  ),
  speaker: (
    <>
      <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" />
      <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11" />
    </>
  ),
  stop: <rect x="6.5" y="6.5" width="11" height="11" rx="2.2" fill="currentColor" stroke="none" />,
  video: (
    <>
      <rect x="3" y="8" width="18" height="12.5" rx="2" />
      <path d="m3.4 8 2.4-4.2 15 .1L19 8M9 4l-2.3 4M14 4l-2.3 4M19 4l-2.3 4" />
      <path d="m10.5 11.5 4 2.5-4 2.5z" />
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" />
      <path d="m14.5 5.5 4 4" />
    </>
  ),
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14" />,
  check: <path d="M4 12.5l5 5L20 6.5" />,
  alert: (
    <>
      <path d="M12 3 2.5 20h19z" />
      <path d="M12 9v5M12 17.4v.6" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.6v.4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5.5l3.5 2" />
    </>
  ),
  spark: (
    <>
      <path d="M12 3.5l1.6 4.6a2 2 0 0 0 1.3 1.3l4.6 1.6-4.6 1.6a2 2 0 0 0-1.3 1.3L12 18.5l-1.6-4.6a2 2 0 0 0-1.3-1.3L4.5 11l4.6-1.6a2 2 0 0 0 1.3-1.3z" />
      <path d="M19 17v4M17 19h4" />
    </>
  ),
  download: <path d="M12 3v12M7 10l5 5 5-5M4 21h16" />,
  upload: <path d="M12 21V9M7 14l5-5 5 5M4 3h16" />,
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.3-5.7" />
      <path d="M20 3v5h-5" />
    </>
  ),
  arrowLeft: <path d="M19 12H5M11 6l-6 6 6 6" />,
  arrowUp: <path d="M12 19V5M6 11l6-6 6 6" />,
  arrowDown: <path d="M12 5v14M6 13l6 6 6-6" />,
  grip: (
    <>
      <circle cx="9" cy="6" r="1.2" fill="currentColor" />
      <circle cx="15" cy="6" r="1.2" fill="currentColor" />
      <circle cx="9" cy="12" r="1.2" fill="currentColor" />
      <circle cx="15" cy="12" r="1.2" fill="currentColor" />
      <circle cx="9" cy="18" r="1.2" fill="currentColor" />
      <circle cx="15" cy="18" r="1.2" fill="currentColor" />
    </>
  ),
  lines: <path d="M4 6h16M4 11h16M4 16h10M4 21h7" />,
  external: (
    <>
      <path d="M14 4h6v6M20 4l-9 9" />
      <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </>
  ),
  command: <path d="M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z" />
};

export function Icon({ name, className, size, title }) {
  const shape = P[name] || P.music;
  return (
    <svg
      className={'icon' + (className ? ' ' + className : '')}
      viewBox="0 0 24 24"
      width={size || undefined}
      height={size || undefined}
      aria-hidden={title ? undefined : 'true'}
      role={title ? 'img' : undefined}
      focusable="false"
    >
      {title && <title>{title}</title>}
      {shape}
    </svg>
  );
}

export const ICON_NAMES = Object.keys(P);
