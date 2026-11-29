/* SetlistForm.jsx — Setlist no holofote: o nome do show e as músicas na
 * ordem dos toques, com o total de minutos somando na hora. */
import { useMemo, useRef, useState } from 'react';
import { useStore } from '../state/store.jsx';
import { useToast } from '../state/toast.jsx';
import { useModal, ModalShell } from '../components/Modal.jsx';
import { useFitText } from './fitText.js';
import { navigate } from '../state/router.js';
import { singerName, getSong } from '../state/selectors.js';
import { formatDuration } from '../lib/format.js';
import { pad2, plural } from '../lib/text.js';

export function SetlistForm({ setlist }) {
  const { state, actions } = useStore();
  const toast = useToast();
  const { close } = useModal();
  const nameRef = useRef(null);
  const [name, setName] = useState(setlist ? setlist.name : '');
  const [picked, setPicked] = useState(setlist ? setlist.songIds.filter((id) => getSong(state, id)) : []);
  useFitText(nameRef, name);

  const pool = useMemo(() => state.songs.slice().sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')), [state.songs]);
  const total = Math.round(picked.reduce((sum, id) => sum + (Number((getSong(state, id) || {}).duration) || 0), 0));

  const submit = () => {
    const n = name.trim();
    if (!n) {
      toast.show('Dê um nome ao show.');
      nameRef.current && nameRef.current.focus();
      return;
    }
    const id = actions.saveSetlist({ name: n, songIds: picked }, setlist && setlist.id);
    close();
    toast.show(setlist ? 'Setlist atualizado.' : 'Setlist criado.');
    navigate('setlists', id);
  };

  return (
    <ModalShell
      spot
      title={setlist ? 'Editar setlist' : 'Novo setlist'}
      hint="toque nas músicas na ordem do show"
      submitLabel={setlist ? 'Salvar setlist' : 'Criar setlist'}
      onSubmit={submit}
    >
      <div className="spot-form spot-setlist">
        <label className="sr-only" htmlFor="setlistName">
          Nome do setlist
        </label>
        <input
          id="setlistName"
          ref={nameRef}
          className="spot-field spot-field-name"
          data-autofocus
          required
          maxLength={200}
          autoComplete="off"
          spellCheck="false"
          enterKeyHint="done"
          placeholder="Nome do show"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        {pool.length ? (
          <div className="pick-grid">
            <div>
              <p className="spot-label">
                Repertório <span>toque na ordem do show</span>
              </p>
              {pool.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="pick"
                  disabled={picked.includes(s.id)}
                  onClick={() => setPicked((p) => [...p, s.id])}
                >
                  <span>
                    {s.title} <em>{singerName(state, s.singerId)}</em>
                  </span>
                  <small>{formatDuration(s.duration)}</small>
                </button>
              ))}
            </div>
            <div>
              <p className="spot-label">Ordem do show</p>
              {picked.length ? (
                picked.map((id, i) => {
                  const s = getSong(state, id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className="pick-row"
                      title="Tirar do show"
                      aria-label={'Tirar ' + s.title + ' do show'}
                      onClick={() => setPicked((p) => p.filter((x) => x !== id))}
                    >
                      <b>{pad2(i + 1)}</b>
                      <span>{s.title}</span>
                      <small>{formatDuration(s.duration)}</small>
                    </button>
                  );
                })
              ) : (
                <p className="spot-note">Nada ainda. Toque nas músicas ao lado.</p>
              )}
              {picked.length > 0 && (
                <p className="pick-total">
                  {total ? total + ' min' : ''}
                  <small>{plural(picked.length, 'música', 'músicas')}</small>
                </p>
              )}
            </div>
          </div>
        ) : (
          <p className="spot-note">Cadastre músicas no repertório para montar a ordem do show.</p>
        )}
      </div>
    </ModalShell>
  );
}
