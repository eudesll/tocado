/* SingerForm.jsx — Cadastro de cantor no holofote: o retrato, o gênero e a
 * biografia chegam enquanto você digita (Wikipédia e Apple Music). */
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store.jsx';
import { useToast } from '../state/toast.jsx';
import { useModal, ModalShell } from '../components/Modal.jsx';
import { Icon } from '../components/Icon.jsx';
import { useFitText } from './fitText.js';
import * as ArtistPhoto from '../lib/artistPhoto.js';
import { safeUrl } from '../lib/sanitize.ts';
import { fold } from '../lib/text.js';

import { t } from '../i18n/index.ts';
export function SingerForm({ singer, autoSearch }) {
  const { actions } = useStore();
  const toast = useToast();
  const { close } = useModal();
  const nameRef = useRef(null);
  const fileRef = useRef(null);
  const [name, setName] = useState(singer ? singer.name : '');
  const [draft, setDraft] = useState(() => ({
    dataUrl: singer ? singer.photo : null,
    url: singer ? singer.photoUrl : null,
    source: singer ? singer.photoSource : null,
    genre: singer ? singer.genre : '',
    bio: singer ? singer.notes : '',
    missing: singer ? singer.photoMissing : false,
    queryName: singer ? singer.name : ''
  }));
  const [status, setStatus] = useState(t('Foto, gênero e biografia chegam sozinhos enquanto você digita.'));
  const token = useRef(0);
  const lastQuery = useRef(singer ? singer.name : '');

  useFitText(nameRef, name);

  const search = (query, force) => {
    const q = query.trim();
    if (q.length < 3) return;
    if (!force && q === lastQuery.current && (draft.dataUrl || draft.url || draft.missing)) return;
    lastQuery.current = q;
    const my = ++token.current;
    setStatus(t('Buscando “{nome}” na Wikipédia e na Apple Music…', { nome: q }));
    ArtistPhoto.fetchInfo(q)
      .catch(() => null)
      .then((r) => {
        if (my !== token.current) return;
        if (!r || (!r.url && !r.genre && !r.bio)) {
          setDraft({ dataUrl: null, url: null, source: null, genre: '', bio: '', missing: true, queryName: q });
          setStatus(t('Nada encontrado para “{nome}”. Você pode enviar uma foto e preencher o gênero depois.', { nome: q }));
          return;
        }
        setDraft({ ...r, missing: !r.url, queryName: q });
        setStatus(
          r.title && fold(r.title) !== fold(q)
            ? t('Dados de {fonte} (página “{pagina}” — confira se é a pessoa certa).', {
                fonte: t(r.source || 'internet'),
                pagina: r.title
              })
            : t('Dados de {fonte}.', { fonte: t(r.source || 'internet') })
        );
      });
  };

  useEffect(() => {
    if (autoSearch && name) search(name, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (fold(name) === fold(lastQuery.current)) return undefined;
    const timer = setTimeout(() => search(name), 600);
    return () => clearTimeout(timer);
  }, [name]); // eslint-disable-line react-hooks/exhaustive-deps

  const onFile = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    ArtistPhoto.fromFile(file)
      .then((r) => {
        token.current++;
        setDraft((d) => ({ ...d, dataUrl: r.dataUrl, url: null, source: r.source, missing: false, queryName: name.trim() }));
        setStatus(t('Foto enviada por você.'));
      })
      .catch((err) => toast.show(t(err.message)));
  };

  const submit = () => {
    const n = name.trim();
    if (!n) {
      toast.show(t('Digite o nome do cantor.'));
      nameRef.current && nameRef.current.focus();
      return;
    }
    // Só aproveita o rascunho se ele é deste nome (evita salvar a foto de outra pessoa).
    const matches = fold(draft.queryName || '') === fold(n) || draft.source === 'Enviada pelo usuário';
    const nameChanged = !!(singer && fold(singer.name) !== fold(n));
    const keep = singer && !nameChanged ? singer : {};
    const photo = (matches && draft.dataUrl) || keep.photo || null;
    const photoUrl = (matches && draft.url) || keep.photoUrl || null;
    const values = {
      name: n,
      genre: (matches && draft.genre) || keep.genre || '',
      notes: (matches && draft.bio) || keep.notes || '',
      photo,
      photoUrl,
      photoSource: (matches && draft.source) || keep.photoSource || null,
      photoMissing: !(photo || photoUrl),
      photoUpdatedAt: new Date().toISOString()
    };
    const id = actions.saveSinger(values, singer && singer.id);
    close();
    toast.show(photo || photoUrl ? t('Cantor salvo com foto.') : t('Cantor salvo. Buscando dados…'));
    if (!(photo || photoUrl) || !values.genre || !values.notes) actions.enrichSinger(id, n);
  };

  const src = safeUrl(draft.dataUrl || draft.url, true);
  return (
    <ModalShell
      spot
      title={singer ? t('Editar cantor') : t('Novo cantor')}
      hint={t('foto, gênero e biografia chegam sozinhos')}
      submitLabel={t('Salvar cantor')}
      onSubmit={submit}
    >
      <div className="spot-form spot-singer">
        <div className={'spot-portrait' + (src ? ' has-photo' : '')}>
          {src ? <img src={src} alt={t('Foto de {nome}', { nome: name })} /> : <Icon name="mic" />}
        </div>
        <button type="button" className="spot-link" onClick={() => fileRef.current.click()}>
          <Icon name="upload" /> {src ? t('Trocar foto') : t('Enviar foto')}
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
        <label className="sr-only" htmlFor="singerName">
          {t('Nome do artista')}
        </label>
        <input
          id="singerName"
          ref={nameRef}
          className="spot-field spot-field-name"
          data-autofocus
          required
          autoComplete="off"
          spellCheck="false"
          enterKeyHint="done"
          placeholder={t('Quem canta?')}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <p className="spot-note">{status}</p>
        <div className="spot-facts">
          <label className="spot-fact">
            <small>Gênero</small>
            <input
              autoComplete="off"
              placeholder="—"
              value={draft.genre || ''}
              onChange={(e) => setDraft((d) => ({ ...d, genre: e.target.value, queryName: name.trim() }))}
            />
          </label>
        </div>
        {draft.bio && <p className="spot-bio">{draft.bio}</p>}
      </div>
    </ModalShell>
  );
}
