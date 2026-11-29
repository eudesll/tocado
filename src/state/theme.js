/* theme.js — Tema claro ("matinê") / escuro ("palco"). Segue o sistema até
 * o usuário escolher; a barra de status do celular acompanha o tema. */
import { useCallback, useEffect, useState } from 'react';

// Chave legada preservada para não perder a preferência de quem já usava o app.
const THEME_KEY = 'repertorio_theme';
const media = () => (window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null);

function saved() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'dark' || t === 'light' ? t : null;
  } catch (e) {
    return null;
  }
}

export function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute('content', theme === 'dark' ? '#0b0a08' : '#f2eadc');
  });
}

export function useTheme() {
  const [theme, setTheme] = useState(() => saved() || (media() && media().matches ? 'dark' : 'light'));

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const m = media();
    if (!m) return undefined;
    const onChange = () => {
      if (!saved()) setTheme(m.matches ? 'dark' : 'light');
    };
    m.addEventListener('change', onChange);
    return () => m.removeEventListener('change', onChange);
  }, []);

  const toggle = useCallback(() => {
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (e) {
        /* sem armazenamento */
      }
      return next;
    });
  }, []);

  return [theme, toggle];
}
