/* Repertoire.jsx — Repertório no estilo discoteca: capas, cantores e filtros. */
import { useMemo } from 'react';
import { useStore } from '../state/store.jsx';
import { navigate } from '../state/router.js';
import { Icon } from '../components/Icon.jsx';
import { DiscTile, IconButton, EmptyState, Avatar } from '../components/ui.jsx';
import { isDueSong, singerPhoto, singerName, songSortValue } from '../state/selectors.js';
import { fold, plural, hueOf } from '../lib/text.js';
import { safeUrl } from '../lib/sanitize.ts';

const SORTS = [
  ['title', 'asc', 'Título (A–Z)'],
  ['title', 'desc', 'Título (Z–A)'],
  ['singer', 'asc', 'Cantor (A–Z)'],
  ['genre', 'asc', 'Gênero (A–Z)'],
  ['key', 'asc', 'Tom (A–Z)'],
  ['duration', 'asc', 'Duração (menor)'],
  ['review', 'asc', 'Ensaio mais próximo'],
  ['created', 'desc', 'Adicionadas recentemente']
];

function Tabs({ tab, onTab, songs, singers }) {
  return (
    <div className="rep-tabs">
      <div className="pill-tabs" role="tablist" aria-label="Repertório">
        <button type="button" role="tab" aria-selected={tab === 'songs'} onClick={() => onTab('songs')}>
          <Icon name="library" /> Músicas
        </button>
        <button type="button" role="tab" aria-selected={tab === 'singers'} onClick={() => onTab('singers')}>
          <Icon name="mic" /> Cantores
        </button>
      </div>
      <span className="muted small">
        {plural(songs, 'música', 'músicas')} · {plural(singers, 'cantor', 'cantores')}
      </span>
    </div>
  );
}

function ArtistRail({ active, onPick }) {
  const { state } = useStore();
  const counts = {};
  state.songs.forEach((s) => {
    if (s.singerId) counts[s.singerId] = (counts[s.singerId] || 0) + 1;
  });
  const singers = state.singers
    .filter((sg) => counts[sg.id])
    .sort((a, b) => counts[b.id] - counts[a.id] || a.name.localeCompare(b.name, 'pt-BR'));
  if (!singers.length) return null;
  return (
    <div className="artist-rail" role="group" aria-label="Filtrar por cantor">
      <button type="button" className="artist" aria-pressed={!active} onClick={() => onPick('')}>
        <span className="artist-face artist-all" aria-hidden="true">
          <Icon name="library" />
        </span>
        Todos
      </button>
      {singers.map((sg) => {
        const photo = safeUrl(singerPhoto(sg), true);
        return (
          <button
            key={sg.id}
            type="button"
            className="artist"
            aria-pressed={active === sg.id}
            onClick={() => onPick(active === sg.id ? '' : sg.id)}
            title={sg.name + ' · ' + plural(counts[sg.id], 'música', 'músicas')}
          >
            <span className="artist-face" style={{ '--h': hueOf(sg.name) }} aria-hidden="true">
              {photo ? <img src={photo} alt="" loading="lazy" /> : sg.name.charAt(0).toUpperCase()}
            </span>
            <span className="artist-name">{sg.name.split(' ')[0]}</span>
          </button>
        );
      })}
    </div>
  );
}

function Singers({ onEdit, onAdd }) {
  const { state, actions } = useStore();
  if (!state.singers.length) {
    return (
      <EmptyState icon="mic">
        Nenhum cantor ainda.{' '}
        <button type="button" className="link" onClick={onAdd}>
          Cadastrar o primeiro
        </button>
        .
      </EmptyState>
    );
  }
  return (
    <div className="singer-grid">
      {state.singers.map((sg) => {
        const count = state.songs.filter((s) => s.singerId === sg.id).length;
        const hasPhoto = !!singerPhoto(sg);
        return (
          <article className="singer-card" key={sg.id}>
            <button type="button" className="singer-open" onClick={() => onEdit(sg, 'filter')} title={'Ver músicas de ' + sg.name}>
              <Avatar singer={sg} size={112} />
              <strong>{sg.name}</strong>
              <span className="muted small">
                {plural(count, 'música', 'músicas')}
                {sg.genre ? ' · ' + sg.genre : ''}
              </span>
              {sg.photoPending && <span className="tag">Buscando foto…</span>}
              {!sg.photoPending && !hasPhoto && (
                <span className="tag tag-warn">
                  <Icon name="alert" /> {sg.photoMissing ? 'Foto não encontrada' : 'Sem foto'}
                </span>
              )}
            </button>
            <div className="singer-actions">
              {!hasPhoto && !sg.photoPending && (
                <button type="button" className="btn btn-sm btn-line" onClick={() => actions.enrichSinger(sg.id)}>
                  Buscar foto
                </button>
              )}
              <IconButton icon="edit" label={'Editar ' + sg.name} onClick={() => onEdit(sg)} />
              <IconButton icon="trash" label={'Excluir ' + sg.name} danger onClick={() => actions.deleteSinger(sg.id)} />
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function Repertoire({ ui, setUi, openSongForm, openSingerForm, openVideos }) {
  const { state, actions } = useStore();
  const f = ui.songFilters;
  const setF = (patch) => setUi((u) => ({ ...u, songFilters: { ...u.songFilters, ...patch } }));

  const genres = useMemo(
    () => Array.from(new Set(state.songs.map((s) => s.genre).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [state.songs]
  );
  const dueCount = useMemo(() => state.songs.filter(isDueSong).length, [state.songs]);

  const list = useMemo(() => {
    const q = fold(ui.search);
    const out = state.songs.filter((s) => {
      if (f.singer && s.singerId !== f.singer) return false;
      if (f.genre && s.genre !== f.genre) return false;
      if (f.dueOnly && !isDueSong(s)) return false;
      if (!q) return true;
      return fold(
        s.title + ' ' + singerName(state, s.singerId) + ' ' + (s.genre || '') + ' ' + (s.key || '') + ' ' + (s.lyrics || '')
      ).includes(q);
    });
    const dir = f.dir === 'desc' ? -1 : 1;
    return out.sort((a, b) => {
      const va = songSortValue(state, a, f.sort);
      const vb = songSortValue(state, b, f.sort);
      const cmp =
        typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'pt-BR', { sensitivity: 'base' });
      return cmp * dir || a.title.localeCompare(b.title, 'pt-BR');
    });
  }, [state, f, ui.search]);

  const tabs = (
    <Tabs tab={ui.repTab} onTab={(t) => setUi((u) => ({ ...u, repTab: t }))} songs={state.songs.length} singers={state.singers.length} />
  );

  if (ui.repTab === 'singers') {
    return (
      <>
        {tabs}
        <Singers
          onAdd={() => openSingerForm(null)}
          onEdit={(sg, mode) => {
            if (mode === 'filter') {
              setUi((u) => ({
                ...u,
                repTab: 'songs',
                search: '',
                songFilters: { ...u.songFilters, singer: sg.id, genre: '', dueOnly: false }
              }));
            } else openSingerForm(sg);
          }}
        />
      </>
    );
  }

  const hasFilters = !!(ui.search || f.singer || f.genre || f.dueOnly);
  return (
    <>
      {tabs}
      <label className="search-field">
        <Icon name="search" />
        <input
          type="search"
          enterKeyHint="search"
          aria-label="Buscar música"
          placeholder="Buscar por música, cantor, tom ou trecho da letra"
          autoComplete="off"
          value={ui.search}
          onChange={(e) => setUi((u) => ({ ...u, search: e.target.value }))}
        />
      </label>
      <ArtistRail active={f.singer} onPick={(id) => setF({ singer: id })} />
      <div className="filter-chips">
        <button
          type="button"
          className="filter-chip"
          aria-pressed={!f.dueOnly && !f.genre}
          onClick={() => setF({ dueOnly: false, genre: '' })}
        >
          Todas <span className="n">{state.songs.length}</span>
        </button>
        <button type="button" className="filter-chip" aria-pressed={!!f.dueOnly} onClick={() => setF({ dueOnly: !f.dueOnly })}>
          <i className="dot" aria-hidden="true" />
          Para ensaiar <span className="n">{dueCount}</span>
        </button>
        {genres.map((g) => (
          <button
            key={g}
            type="button"
            className="filter-chip"
            aria-pressed={f.genre === g}
            onClick={() => setF({ genre: f.genre === g ? '' : g })}
          >
            {g}
          </button>
        ))}
        <label className="sort-select">
          <span className="sr-only">Ordenar músicas</span>
          <select
            value={f.sort + ':' + f.dir}
            onChange={(e) => {
              const [sort, dir] = e.target.value.split(':');
              setF({ sort, dir });
            }}
          >
            {SORTS.map(([k, d, label]) => (
              <option key={k + d} value={k + ':' + d}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {hasFilters && (
        <p className="filter-count">
          Exibindo <strong>{list.length}</strong> de <strong>{state.songs.length}</strong> {state.songs.length === 1 ? 'música' : 'músicas'}{' '}
          ·{' '}
          <button
            type="button"
            className="link"
            onClick={() => setUi((u) => ({ ...u, search: '', songFilters: { ...u.songFilters, singer: '', genre: '', dueOnly: false } }))}
          >
            limpar filtros
          </button>
        </p>
      )}
      {!list.length ? (
        <EmptyState>
          {state.songs.length ? (
            'Nenhuma música corresponde aos filtros.'
          ) : (
            <>
              Seu repertório está vazio.{' '}
              <button type="button" className="link" onClick={() => openSongForm(null)}>
                Adicionar a primeira música
              </button>
              .
            </>
          )}
        </EmptyState>
      ) : (
        <>
          <h2 className="sr-only">Músicas</h2>
          <div className="disc-grid">
            {list.map((s) => (
              <DiscTile
                key={s.id}
                song={s}
                onOpen={() => navigate('song', s.id)}
                actions={
                  <>
                    {isDueSong(s) && <IconButton icon="practice" label={'Ensaiar ' + s.title} onClick={() => navigate('practice', s.id)} />}
                    <IconButton icon="video" label={'Vídeos de ' + s.title} onClick={() => openVideos(s.id)} />
                    <IconButton icon="edit" label={'Editar ' + s.title} onClick={() => openSongForm(s)} />
                    <IconButton icon="trash" label={'Excluir ' + s.title} danger onClick={() => actions.deleteSong(s.id)} />
                  </>
                }
              />
            ))}
          </div>
        </>
      )}
    </>
  );
}
