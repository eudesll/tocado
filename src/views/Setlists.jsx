/* Setlists.jsx — Cada show é um ingresso; a ordem é montada por toque ou arrasto. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../state/store.jsx';
import { navigate } from '../state/router.js';
import { Icon } from '../components/Icon.jsx';
import { DiscArt, IconButton, EmptyState } from '../components/ui.jsx';
import { SortableList } from '../components/SortableList.jsx';
import { usePoolDrag } from '../components/usePoolDrag.js';
import { getSetlist, setlistSongs, setlistMinutes, singerName } from '../state/selectors.js';
import { formatDuration, formatDateTime } from '../lib/format.js';
import { fold, pad2, plural } from '../lib/text.js';

import { t, localeTag } from '../i18n/index.ts';
export function Setlists({ activeId, ui, setUi, openSetlistForm }) {
  const { state, actions } = useStore();
  const active = getSetlist(state, activeId) || state.setlists[0] || null;
  const songs = useMemo(() => setlistSongs(state, active), [state, active]);
  const available = useMemo(() => {
    if (!active) return [];
    const q = fold(ui.setlistSearch);
    return state.songs
      .filter((s) => !active.songIds.includes(s.id))
      .filter((s) => !q || fold(s.title + ' ' + singerName(state, s.singerId)).includes(q))
      .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' }));
  }, [state, active, ui.setlistSearch]);

  // Onde a próxima música entra quando tocada (ou ativada pelo teclado):
  // 'end' ou um índice. Depois de inserir, avança para a posição seguinte —
  // assim dá para montar uma sequência no meio do show sem arrastar.
  const [insertAt, setInsertAt] = useState('end');
  const [announce, setAnnounce] = useState('');
  // A música que acabou de entrar ganha um brilho breve na lista.
  const [fresh, setFresh] = useState(null);
  const freshTimer = useRef(null);
  const flash = (songId) => {
    clearTimeout(freshTimer.current);
    setFresh(songId);
    freshTimer.current = setTimeout(() => setFresh(null), 1200);
  };
  useEffect(() => () => clearTimeout(freshTimer.current), []);
  useEffect(() => {
    setInsertAt('end');
  }, [active && active.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const place = (song) => {
    if (!active) return;
    flash(song.id);
    if (insertAt === 'end') {
      actions.setlistAdd(active.id, song.id);
      setAnnounce(t('{nome} entrou no fim do show, na posição {n}.', { nome: song.title, n: active.songIds.length + 1 }));
    } else {
      const pos = Math.min(insertAt, active.songIds.length);
      actions.setlistMove(active.id, song.id, pos);
      setInsertAt(pos + 1);
      setAnnounce(t('{nome} entrou na posição {n}.', { nome: song.title, n: pos + 1 }));
    }
  };

  const listRef = useRef(null);
  const zoneRef = useRef(null);
  const { drag, sourceProps } = usePoolDrag({
    listRef,
    zoneRef,
    onDrop: (songId, index) => {
      if (!active) return;
      actions.setlistMove(active.id, songId, index);
      flash(songId);
    }
  });

  if (!state.songs.length) {
    return <EmptyState icon="setlists">{t('Cadastre músicas no repertório para montar um setlist.')}</EmptyState>;
  }

  const minutes = setlistMinutes(songs);
  return (
    <>
      <nav className="tickets" aria-label={t('Setlists')}>
        {state.setlists.map((sl) => {
          const list = setlistSongs(state, sl);
          const min = setlistMinutes(list);
          return (
            <a
              key={sl.id}
              className="ticket"
              href={'#/setlists/' + encodeURIComponent(sl.id)}
              aria-current={active && sl.id === active.id ? 'true' : undefined}
            >
              <span>
                <small>
                  {t('Criado em {data}', {
                    data: new Date(sl.createdAt).toLocaleDateString(localeTag(), { day: 'numeric', month: 'short' }).replace('.', '')
                  })}
                </small>
                <strong title={sl.name}>{sl.name}</strong>
              </span>
              <span className="ticket-foot">
                <span>{plural(list.length, 'música', 'músicas')}</span>
                <span>{min ? min + ' min' : '—'}</span>
              </span>
            </a>
          );
        })}
        <button type="button" className="ticket ticket-new" onClick={() => openSetlistForm(null)}>
          <Icon name="plus" />
          <span>{t('Novo setlist')}</span>
        </button>
      </nav>

      {!active ? (
        <EmptyState icon="setlists">{t('Dê um nome ao show e escolha as músicas na ordem em que vai tocar.')}</EmptyState>
      ) : (
        <section className="show">
          <div className="show-main" ref={zoneRef}>
            <div className="show-head">
              <div>
                <h2>{active.name}</h2>
                <p className="show-meta">
                  {plural(songs.length, 'música', 'músicas')}
                  {minutes ? ' · ' + minutes + ' min' : ''} · {t('criado em {data}', { data: formatDateTime(active.createdAt) })}
                </p>
              </div>
              <div className="show-acts">
                <button type="button" className="btn btn-line btn-sm" onClick={() => openSetlistForm(active)}>
                  <Icon name="edit" /> {t('Editar')}
                </button>
                <button type="button" className="btn btn-ghost btn-sm btn-danger" onClick={() => actions.deleteSetlist(active.id)}>
                  <Icon name="trash" /> {t('Excluir')}
                </button>
              </div>
            </div>
            {!songs.length ? (
              <div className={'empty empty-sm' + (drag && drag.index != null ? ' is-target' : '')}>
                {t('Show vazio. Toque nas músicas ao lado ou arraste uma para cá.')}
              </div>
            ) : (
              <SortableList
                className="show-list"
                listRef={listRef}
                dropIndex={drag ? drag.index : null}
                items={songs}
                getKey={(s) => s.id}
                getLabel={(s) => s.title}
                freshKey={fresh}
                onMove={(songId, to) => actions.setlistMove(active.id, songId, to)}
                renderItem={(s, i, handle) => (
                  <div className="show-row">
                    {handle}
                    <span className="show-num">{pad2(i + 1)}</span>
                    <DiscArt song={s} className="disc-art-sm" />
                    <button type="button" className="show-title" onClick={() => navigate('song', s.id)}>
                      <strong title={s.title}>{s.title}</strong>
                      <span>
                        {singerName(state, s.singerId) || t('Sem cantor')}
                        {s.key ? ' · ' + s.key : ''}
                      </span>
                    </button>
                    <span className="show-dur">{formatDuration(s.duration)}</span>
                    <IconButton
                      icon="close"
                      label={t('Tirar {nome} do show', { nome: s.title })}
                      danger
                      onClick={() => actions.setlistRemove(active.id, s.id)}
                    />
                  </div>
                )}
              />
            )}
          </div>
          <aside className="pool">
            <h3>{t('Pôr no show')}</h3>
            <p className="pool-hint">
              {t('Toque numa música para pô-la no show, ou arraste até a posição')}
              {typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches
                ? t(' (segure e arraste)')
                : ''}
              .
            </p>
            <label className="pool-where">
              <span>{t('Onde entra')}</span>
              <select value={String(insertAt)} onChange={(e) => setInsertAt(e.target.value === 'end' ? 'end' : Number(e.target.value))}>
                <option value="end">{t('No fim')}</option>
                <option value="0">{t('No início')}</option>
                {songs.slice(0, -1).map((s, i) => (
                  <option key={s.id} value={i + 1}>
                    {t('Depois de {n}', { n: pad2(i + 1) })} · {s.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="search-field search-field-sm">
              <Icon name="search" />
              <input
                type="search"
                enterKeyHint="search"
                aria-label={t('Buscar música para pôr no show')}
                placeholder={t('Buscar música ou cantor')}
                autoComplete="off"
                value={ui.setlistSearch}
                onChange={(e) => setUi((u) => ({ ...u, setlistSearch: e.target.value }))}
              />
            </label>
            {!available.length ? (
              <p className="pool-empty">{ui.setlistSearch ? t('Nada com essa busca.') : t('Todo o repertório já está neste show.')}</p>
            ) : (
              <div className="pool-list">
                {available.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={'pool-pill' + (drag && drag.songId === s.id ? ' is-source' : '')}
                    title={t('Toque para pôr no show, ou arraste até a posição')}
                    {...sourceProps(s.id, s.title, () => place(s))}
                  >
                    <Icon name="plus" />
                    {s.title}
                  </button>
                ))}
              </div>
            )}
          </aside>
        </section>
      )}
      {drag && (
        <div className="drag-ghost" style={{ transform: 'translate(' + (drag.x + 12) + 'px, ' + (drag.y - 18) + 'px)' }} aria-hidden="true">
          <Icon name="plus" />
          {drag.label}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {drag ? (drag.index != null ? t('Soltar na posição {n}', { n: drag.index + 1 }) : t('Arraste até a lista do show')) : announce}
      </p>
    </>
  );
}
