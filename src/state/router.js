/* router.js — Rotas por hash (#/repertorio, #/musica/ID…): funcionam no
 * GitHub Pages sem configuração de servidor e dão suporte ao botão Voltar. */
import { useEffect, useState } from 'react';

export const VIEWS = {
  dashboard: { path: '', title: 'Hoje', sub: 'O que ensaiar agora' },
  songs: { path: 'repertorio', title: 'Repertório', sub: 'Músicas e cantores do seu repertório' },
  setlists: { path: 'setlists', title: 'Setlists', sub: 'Monte a ordem do show com as músicas do repertório' },
  practice: { path: 'ensaios', title: 'Ensaios', sub: 'Prática espaçada, uma música por vez' },
  song: { path: 'musica', title: 'Música', sub: 'Ficha da música' },
  method: { path: 'metodo', title: 'Como funciona', sub: 'O método por trás das revisões' },
  data: { path: 'ajustes', title: 'Ajustes', sub: 'Backup, importação e armazenamento' }
};

const BY_PATH = Object.fromEntries(Object.entries(VIEWS).map(([view, v]) => [v.path, view]));

export function parseHash(hash) {
  const parts = String(hash || '').replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const view = BY_PATH[parts[0] || ''] || 'dashboard';
  return { view, param: parts[1] || null };
}

export function hrefFor(view, param) {
  const path = (VIEWS[view] || VIEWS.dashboard).path;
  return '#/' + path + (param ? '/' + encodeURIComponent(param) : '');
}

export function navigate(view, param) {
  const next = hrefFor(view, param);
  if (window.location.hash !== next) window.location.hash = next;
}

export function useRoute() {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
