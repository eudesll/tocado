/* VideosForm.jsx — Vídeos de referência da música (gaveta lateral). */
import { useState } from 'react';
import { useStore } from '../state/store.jsx';
import { useToast } from '../state/toast.jsx';
import { ModalShell } from '../components/Modal.jsx';
import { Icon } from '../components/Icon.jsx';
import { getSong } from '../state/selectors.js';
import * as YouTube from '../lib/youtube.js';
import { safeUrl } from '../lib/sanitize.ts';

import { t } from '../i18n/index.ts';
export function VideosForm({ songId }) {
  const { state, actions } = useStore();
  const toast = useToast();
  const song = getSong(state, songId);
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  if (!song) return null;

  const submit = () => {
    const id = YouTube.parseVideoId(link);
    if (!id) {
      toast.show(t('Link inválido. Use uma URL do YouTube ou o ID de 11 caracteres.'));
      return;
    }
    if (song.youtubeVideos.some((v) => v.id === id)) {
      toast.show(t('Esse vídeo já está na música.'));
      return;
    }
    setBusy(true);
    YouTube.enrich(id).then((v) => {
      actions.addVideo(song.id, v);
      setLink('');
      setBusy(false);
      toast.show(t('Vídeo adicionado.'));
    });
  };

  const searchHref = safeUrl(song.youtubeSearchUrl) || YouTube.songSearchUrl(song.title, '');
  return (
    <ModalShell
      title={t('Vídeos — {nome}', { nome: song.title })}
      submitLabel={t('Adicionar vídeo')}
      submitBusy={busy ? t('Buscando vídeo…') : null}
      cancelLabel={t('Fechar')}
      onSubmit={submit}
    >
      <p className="muted">{t('Encontre interpretações e aulas no YouTube e cole o link aqui para tocar na ficha da música.')}</p>
      <a className="btn btn-line" href={searchHref} target="_blank" rel="noopener noreferrer">
        <Icon name="search" /> {t('Buscar no YouTube')}
      </a>
      <h3 className="drawer-title">{t('Vídeos da música ({n})', { n: song.youtubeVideos.length })}</h3>
      {song.youtubeVideos.length ? (
        <div className="video-list">
          {song.youtubeVideos.map((v) => (
            <div className="video-card" key={v.id}>
              <a href={safeUrl(v.url) || YouTube.watchUrl(v.id)} target="_blank" rel="noopener noreferrer">
                <img src={safeUrl(v.thumb) || YouTube.thumbUrl(v.id)} alt="" loading="lazy" />
              </a>
              <div>
                <strong>{v.title}</strong>
                <span className="muted small">{v.channel || 'YouTube'}</span>
                <button type="button" className="btn btn-ghost btn-sm btn-danger" onClick={() => actions.removeVideo(song.id, v.id)}>
                  {t('Remover')}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted small">{t('Nenhum vídeo ainda.')}</p>
      )}
      <div className="field">
        <label htmlFor="videoLink">{t('Adicionar vídeo')}</label>
        <input
          id="videoLink"
          data-autofocus
          autoComplete="off"
          placeholder={t('Cole a URL do YouTube ou o ID de 11 caracteres')}
          value={link}
          onChange={(e) => setLink(e.target.value)}
        />
      </div>
    </ModalShell>
  );
}
