/* Setlists.jsx — Cada show é um ingresso; a ordem é montada por toque ou arrasto. */
import { useMemo, useRef } from 'react';
import { useStore } from '../state/store.jsx';
import { navigate } from '../state/router.js';
import { Icon } from '../components/Icon.jsx';
import { DiscArt, IconButton, EmptyState } from '../components/ui.jsx';
import { SortableList } from '../components/SortableList.jsx';
import { usePoolDrag } from '../components/usePoolDrag.js';
import { getSetlist, setlistSongs, setlistMinutes, singerName } from '../state/selectors.js';
import { formatDuration, formatDateTime } from '../lib/format.js';
import { fold, pad2, plural } from '../lib/text.js';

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

  const listRef = useRef(null);
  const zoneRef = useRef(null);
  const { drag, sourceProps } = usePoolDrag({
    listRef,
    zoneRef,
    onDrop: (songId, index) => active && actions.setlistMove(active.id, songId, index)
  });

  if (!state.songs.length) {
    return <EmptyState icon="setlists">Cadastre músicas no repertório para montar um setlist.</EmptyState>;
  }

  const minutes = setlistMinutes(songs);
  return (
    <>
      <div className="tickets" role="list" aria-label="Setlists">
        {state.setlists.map((sl) => {
          const list = setlistSongs(state, sl);
          const min = setlistMinutes(list);
          return (
            <a key={sl.id} role="listitem" className="ticket" href={'#/setlists/' + encodeURIComponent(sl.id)} aria-current={active && sl.id === active.id ? 'true' : undefined}>
              <span>
                <small>Criado em {new Date(sl.createdAt).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')}</small>
                <strong>{sl.name}</strong>
              </span>
              <span className="ticket-foot"><span>{plural(list.length, 'música', 'músicas')}</span><span>{min ? min + ' min' : '—'}</span></span>
            </a>
          );
        })}
        <button type="button" className="ticket ticket-new" onClick={() => openSetlistForm(null)}><Icon name="plus" /><span>Novo setlist</span></button>
      </div>

      {!active ? (
        <EmptyState icon="setlists">Dê um nome ao show e escolha as músicas na ordem em que vai tocar.</EmptyState>
      ) : (
        <section className="show">
          <div className="show-main" ref={zoneRef}>
            <div className="show-head">
              <div>
                <h2>{active.name}</h2>
                <p className="show-meta">{plural(songs.length, 'música', 'músicas')}{minutes ? ' · ' + minutes + ' min' : ''} · criado em {formatDateTime(active.createdAt)}</p>
              </div>
              <div className="show-acts">
                <button type="button" className="btn btn-line btn-sm" onClick={() => openSetlistForm(active)}><Icon name="edit" /> Editar</button>
                <button type="button" className="btn btn-ghost btn-sm btn-danger" onClick={() => actions.deleteSetlist(active.id)}><Icon name="trash" /> Excluir</button>
              </div>
            </div>
            {!songs.length ? (
              <div className={'empty empty-sm' + (drag && drag.index != null ? ' is-target' : '')}>Show vazio. Toque nas músicas ao lado ou arraste uma para cá.</div>
            ) : (
              <SortableList
                className="show-list"
                listRef={listRef}
                dropIndex={drag ? drag.index : null}
                items={songs}
                getKey={(s) => s.id}
                getLabel={(s) => s.title}
                onMove={(songId, to) => actions.setlistMove(active.id, songId, to)}
                renderItem={(s, i, handle) => (
                  <div className="show-row">
                    {handle}
                    <span className="show-num">{pad2(i + 1)}</span>
                    <DiscArt song={s} className="disc-art-sm" />
                    <button type="button" className="show-title" onClick={() => navigate('song', s.id)}>
                      <strong>{s.title}</strong>
                      <span>{singerName(state, s.singerId) || 'Sem cantor'}{s.key ? ' · ' + s.key : ''}</span>
                    </button>
                    <span className="show-dur">{formatDuration(s.duration)}</span>
                    <IconButton icon="close" label={'Tirar ' + s.title + ' do show'} danger onClick={() => actions.setlistRemove(active.id, s.id)} />
                  </div>
                )}
              />
            )}
          </div>
          <aside className="pool">
            <h3>Pôr no show</h3>
            <p className="pool-hint">Toque para pôr no fim, ou arraste até a posição{typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? ' (segure e arraste)' : ''}.</p>
            <label className="search-field search-field-sm">
              <Icon name="search" />
              <input type="search" enterKeyHint="search" aria-label="Buscar música para pôr no show" placeholder="Buscar música ou cantor"
                autoComplete="off" value={ui.setlistSearch} onChange={(e) => setUi((u) => ({ ...u, setlistSearch: e.target.value }))} />
            </label>
            {!available.length ? (
              <p className="pool-empty">{ui.setlistSearch ? 'Nada com essa busca.' : 'Todo o repertório já está neste show.'}</p>
            ) : (
              <div className="pool-list">
                {available.map((s) => (
                  <button key={s.id} type="button" className={'pool-pill' + (drag && drag.songId === s.id ? ' is-source' : '')}
                    title="Toque para pôr no fim do show, ou arraste até a posição" {...sourceProps(s.id, s.title, () => actions.setlistAdd(active.id, s.id))}>
                    <Icon name="plus" />{s.title}
                  </button>
                ))}
              </div>
            )}
          </aside>
        </section>
      )}
      {drag && (
        <div className="drag-ghost" style={{ transform: 'translate(' + (drag.x + 12) + 'px, ' + (drag.y - 18) + 'px)' }} aria-hidden="true">
          <Icon name="plus" />{drag.label}
        </div>
      )}
      <p className="sr-only" aria-live="polite">{drag ? (drag.index != null ? 'Soltar na posição ' + (drag.index + 1) : 'Arraste até a lista do show') : ''}</p>
    </>
  );
}
