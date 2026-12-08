/* =========================================================================
 * App.jsx — Casca do Tocadô: rotas, cabeçalho, paleta, atalhos e janelas.
 * ========================================================================= */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StoreProvider, useStore } from './state/store.jsx';
import { ToastProvider, useToast } from './state/toast.jsx';
import { ModalProvider, useModal } from './components/Modal.jsx';
import { useRoute, navigate, VIEWS } from './state/router.js';
import { useTheme } from './state/theme.js';
import { useAppUpdate } from './state/updates.js';
import { Header } from './components/Header.jsx';
import { Palette } from './components/Palette.jsx';
import { Icon } from './components/Icon.jsx';
import { Dashboard } from './views/Dashboard.jsx';
import { Repertoire } from './views/Repertoire.jsx';
import { Setlists } from './views/Setlists.jsx';
import { Practice } from './views/Practice.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { SongDetail } from './views/SongDetail.jsx';
import { exportBackup } from './lib/backup.js';

// Telas e formulários menos usados chegam só quando abertos: a primeira
// carga fica menor e a tela Hoje aparece mais cedo.
const named = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const Tools = named(() => import('./views/Tools.jsx'), 'Tools');
const Method = named(() => import('./views/Method.jsx'), 'Method');
const Settings = named(() => import('./views/Settings.jsx'), 'Settings');
const SongForm = named(() => import('./forms/SongForm.jsx'), 'SongForm');
const SingerForm = named(() => import('./forms/SingerForm.jsx'), 'SingerForm');
const SetlistForm = named(() => import('./forms/SetlistForm.jsx'), 'SetlistForm');
const VideosForm = named(() => import('./forms/VideosForm.jsx'), 'VideosForm');

const ViewLoading = () => (
  <p className="loading muted" data-loading="">
    {t('Carregando…')}
  </p>
);
const lazyModal = (el) => <Suspense fallback={null}>{el}</Suspense>;
import { dueSongs } from './state/selectors.js';
import { todayLabel } from './lib/format.js';

import { t, getLocale, onLocaleChange } from './i18n/index.ts';
const INITIAL_UI = {
  repTab: 'songs',
  search: '',
  songFilters: { singer: '', genre: '', dueOnly: false, sort: 'title', dir: 'asc' },
  setlistSearch: '',
  practiceSearch: ''
};

function Shell() {
  const { state } = useStore();
  const modal = useModal();
  const toast = useToast();
  const route = useRoute();
  const [theme, toggleTheme] = useTheme();
  const update = useAppUpdate();
  const [ui, setUi] = useState(INITIAL_UI);
  const [palette, setPalette] = useState(false);
  const mainRef = useRef(null);

  const openSongForm = useCallback((song) => modal.open(lazyModal(<SongForm song={song || null} />)), [modal]);
  const openSingerForm = useCallback(
    (singer, autoSearch) => modal.open(lazyModal(<SingerForm singer={singer || null} autoSearch={autoSearch} />)),
    [modal]
  );
  const openSetlistForm = useCallback((setlist) => modal.open(lazyModal(<SetlistForm setlist={setlist || null} />)), [modal]);
  const openVideos = useCallback((songId) => modal.open(lazyModal(<VideosForm songId={songId} />)), [modal]);

  // Troca de tela: volta ao topo e leva o foco ao título (leitores de tela).
  useEffect(() => {
    modal.close();
    window.scrollTo(0, 0);
    const t = setTimeout(() => {
      const target = mainRef.current && (mainRef.current.querySelector('[data-autofocus]') || mainRef.current.querySelector('h1'));
      if (target) target.focus({ preventScroll: true });
    }, 0);
    return () => clearTimeout(t);
  }, [route.view, route.param, route.sub]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ctrl/⌘ + K abre a paleta de qualquer lugar.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Dicas: a primeira espera um instante; as seguintes abrem na hora.
  useEffect(() => {
    let count = 0;
    const over = (e) => {
      const tip = e.target.closest && e.target.closest('.tip');
      if (!tip || (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.tip') === tip)) return;
      count++;
      document.body.classList.add('tip-active');
    };
    const out = (e) => {
      const tip = e.target.closest && e.target.closest('.tip');
      if (!tip || (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.tip') === tip)) return;
      count = Math.max(0, count - 1);
      if (!count) document.body.classList.remove('tip-active');
    };
    document.addEventListener('pointerover', over);
    document.addEventListener('pointerout', out);
    return () => {
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerout', out);
    };
  }, []);

  const commands = useMemo(() => {
    const go = (view, param) => () => navigate(view, param);
    const list = [
      { group: t('Ir para'), icon: 'today', label: t('Hoje'), hint: t('visão geral'), run: go('dashboard') },
      { group: t('Ir para'), icon: 'library', label: t('Repertório'), hint: t('músicas e cantores'), run: go('songs') },
      { group: t('Ir para'), icon: 'setlists', label: t('Setlists'), hint: t('ordem do show'), run: go('setlists') },
      { group: t('Ir para'), icon: 'practice', label: t('Ensaios'), hint: t('prática espaçada'), run: go('practice') },
      { group: t('Ir para'), icon: 'tools', label: t('Afinador'), hint: t('utilitários'), run: go('tools', 'afinador') },
      { group: t('Ir para'), icon: 'tools', label: t('Dicionário de acordes'), hint: t('utilitários'), run: go('tools', 'acordes') },
      { group: t('Ir para'), icon: 'settings', label: t('Ajustes'), hint: t('backup e dados'), run: go('data') },
      { group: t('Ações'), icon: 'plus', label: t('Nova música'), hint: t('cadastrar'), run: () => openSongForm(null) },
      { group: t('Ações'), icon: 'mic', label: t('Novo cantor'), hint: t('cadastrar'), run: () => openSingerForm(null) },
      { group: t('Ações'), icon: 'setlists', label: t('Novo setlist'), hint: t('cadastrar'), run: () => openSetlistForm(null) },
      {
        group: t('Ações'),
        icon: theme === 'dark' ? 'sun' : 'moon',
        label: t('Alternar tema claro/escuro'),
        hint: t('aparência'),
        run: toggleTheme
      },
      {
        group: t('Ações'),
        icon: 'download',
        label: t('Exportar backup JSON'),
        hint: t('dados'),
        run: () => {
          exportBackup(state);
          toast.show(t('Backup exportado.'));
        }
      }
    ];
    state.songs.forEach((s) =>
      list.push({ group: t('Músicas'), icon: 'music', label: s.title, hint: s.key || t('abrir ficha'), run: go('song', s.id) })
    );
    state.singers.forEach((sg) =>
      list.push({
        group: t('Cantores'),
        icon: 'mic',
        label: sg.name,
        hint: t('ver músicas'),
        run: () => {
          setUi((u) => ({
            ...u,
            repTab: 'songs',
            search: '',
            songFilters: { ...u.songFilters, singer: sg.id, genre: '', dueOnly: false }
          }));
          navigate('songs');
        }
      })
    );
    return list;
  }, [state, theme, toggleTheme, openSongForm, openSingerForm, openSetlistForm, toast]);

  const view = route.view;
  const meta = VIEWS[view];
  const due = dueSongs(state).length;
  const headHidden = view === 'dashboard' || view === 'song' || (view === 'practice' && route.param);

  let pageActions = null;
  if (view === 'songs') {
    pageActions = (
      <>
        <button type="button" className="btn btn-line" onClick={() => openSingerForm(null)}>
          <Icon name="mic" /> {t('Cantor')}
        </button>
        <button type="button" className="btn btn-primary" onClick={() => openSongForm(null)}>
          <Icon name="plus" /> {t('Música')}
        </button>
      </>
    );
  } else if (view === 'setlists') {
    pageActions = (
      <button type="button" className="btn btn-primary" onClick={() => openSetlistForm(null)}>
        <Icon name="plus" /> {t('Novo setlist')}
      </button>
    );
  } else if (view === 'practice' && !route.param) {
    pageActions = (
      <a className="btn btn-line" href="#/metodo">
        <Icon name="info" /> {t('Como funciona')}
      </a>
    );
  }

  let content;
  switch (view) {
    case 'songs':
      content = <Repertoire ui={ui} setUi={setUi} openSongForm={openSongForm} openSingerForm={openSingerForm} openVideos={openVideos} />;
      break;
    case 'setlists':
      content = <Setlists activeId={route.param} ui={ui} setUi={setUi} openSetlistForm={openSetlistForm} />;
      break;
    case 'practice':
      content = (
        <Practice
          songId={route.param}
          sectionId={route.sub}
          search={ui.practiceSearch}
          setSearch={(v) => setUi((u) => ({ ...u, practiceSearch: v }))}
          onAddSong={() => openSongForm(null)}
        />
      );
      break;
    case 'song':
      content = <SongDetail songId={route.param} openSongForm={openSongForm} openVideos={openVideos} />;
      break;
    case 'tools':
      content = <Tools tab={route.param} />;
      break;
    case 'method':
      content = <Method />;
      break;
    case 'data':
      content = <Settings />;
      break;
    default:
      content = <Dashboard onAddSong={() => openSongForm(null)} />;
  }

  return (
    <>
      <a
        className="skip-link"
        href="#conteudo"
        onClick={(e) => {
          e.preventDefault();
          mainRef.current && mainRef.current.focus();
        }}
      >
        {t('Pular para o conteúdo')}
      </a>
      <div className="app">
        <Header view={view} dueCount={due} theme={theme} onToggleTheme={toggleTheme} onOpenPalette={() => setPalette(true)} />
        <main className="main" id="conteudo" ref={mainRef} tabIndex={-1}>
          <div className={'page-head' + (headHidden ? ' sr-only' : '')}>
            <div>
              {view === 'dashboard' && <p className="eyebrow eyebrow-accent">{todayLabel()}</p>}
              <h1 tabIndex={-1}>{t(meta.title)}</h1>
              <p className="page-sub">{t(meta.sub)}</p>
            </div>
            {pageActions && <div className="page-actions">{pageActions}</div>}
          </div>
          <ErrorBoundary resetKey={route.view + '/' + (route.param || '') + '/' + (route.sub || '')}>
            <Suspense fallback={<ViewLoading />}>{content}</Suspense>
          </ErrorBoundary>
        </main>
      </div>
      {palette && <Palette commands={commands} onClose={() => setPalette(false)} />}
      {update.available && (
        <div className="update-banner" role="status">
          <Icon name="spark" />
          <span>{t('Nova versão do Tocadô disponível.')}</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={update.apply}>
            {t('Atualizar')}
          </button>
          <button type="button" className="icon-btn" aria-label={t('Agora não')} onClick={update.dismiss}>
            <Icon name="close" />
          </button>
        </div>
      )}
    </>
  );
}

function Loading() {
  return (
    <div className="boot" role="status" aria-live="polite">
      <span className="boot-mark" aria-hidden="true" />
      {t('Abrindo o repertório…')}
    </div>
  );
}

function Gate() {
  const { state } = useStore();
  // Trocar o idioma remonta a casca: todos os textos são refeitos no idioma
  // novo, sem recarregar a página nem os dados.
  const [lang, setLang] = useState(getLocale);
  useEffect(() => onLocaleChange(setLang), []);
  return state ? <Shell key={lang} /> : <Loading />;
}

export default function App({ initialState }) {
  return (
    <ToastProvider>
      <StoreProvider initialState={initialState}>
        <ModalProvider>
          <Gate />
        </ModalProvider>
      </StoreProvider>
    </ToastProvider>
  );
}
