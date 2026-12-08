/* SongDetail.jsx — Ficha da música: capa, trechos, letra, vídeos e agenda. */
import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../state/store.jsx';
import { Icon } from '../components/Icon.jsx';
import { DiscHero, KeyChip, DueChip, SectionTitle, CircleOfFifths, ActivityWave, EmptyState } from '../components/ui.jsx';
import { getSong, isDueSong, cardOf, activityEvents, sectionStatus } from '../state/selectors.js';
import { formatDuration, dueLabel, formatDateTime } from '../lib/format.js';
import { formatInterval, currentRetrievability } from '../lib/srs.ts';
import { keyCaption, markLetter } from '../lib/music.js';
import { confidenceLabel } from '../lib/songKey.js';
import * as YouTube from '../lib/youtube.js';
import { safeUrl } from '../lib/sanitize.ts';
import { navigate, hrefFor } from '../state/router.js';

import { t, tx, localeTag } from '../i18n/index.ts';
// O YouTube rejeita embeds sem Referer (erro 153); páginas file:// não enviam origem.
const canEmbed = () => location.protocol === 'http:' || location.protocol === 'https:';

function Player({ video, title }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
    const onMessage = (e) => {
      if (!YouTube.isYoutubeOrigin(e.origin)) return;
      let d = e.data;
      if (typeof d === 'string') {
        try {
          d = JSON.parse(d);
        } catch (err) {
          return;
        }
      }
      if (d && d.event === 'onError') setFailed(true);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [video.id]);

  if (failed || !canEmbed()) {
    const thumb = safeUrl(video.thumb) || YouTube.thumbUrl(video.id);
    return (
      <div className="player-poster">
        <img src={thumb} alt="" loading="lazy" />
        <a
          className="poster-play"
          href={safeUrl(video.url) || YouTube.watchUrl(video.id)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('Assistir no YouTube')}
        >
          <Icon name="play" />
        </a>
        <span className="poster-note">{t('Abra o vídeo em uma nova aba para assistir')}</span>
      </div>
    );
  }
  return (
    <iframe
      src={'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(video.id) + '?rel=0&enablejsapi=1'}
      referrerPolicy="strict-origin-when-cross-origin"
      title={t('Vídeo de {nome}', { nome: title })}
      allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
    />
  );
}

const CONF_WORD = { 1: 'não saiu', 2: 'com tropeços', 3: 'sem avaliação', 4: 'saiu bem', 5: 'fluente' };

export function SongDetail({ songId, openSongForm, openVideos }) {
  const { state, actions } = useStore();
  const song = getSong(state, songId);
  const [videoId, setVideoId] = useState(null);
  const events = useMemo(() => (song ? activityEvents(state, song.id) : []), [state, song]);

  if (!song) {
    return (
      <EmptyState>
        Essa música não existe mais.{' '}
        <a className="link" href="#/repertorio">
          {t('Voltar ao repertório')}
        </a>
      </EmptyState>
    );
  }

  const card = cardOf(song);
  const due = isDueSong(song);
  const sections = song.sections.filter((u) => u && u.name);
  const vids = song.youtubeVideos.filter((v) => YouTube.parseVideoId(v && v.id));
  const current = vids.find((v) => v.id === videoId) || vids[0] || null;
  const searching = song.keyPending || song.lyricsPending;
  const needsData = !searching && (!song.key || !song.lyrics);
  const lowKey = song.key && (confidenceLabel(song.keyConfidence) === 'baixa' || !!song.keyAlt);

  return (
    <>
      <a className="back-link" href="#/repertorio">
        <Icon name="arrowLeft" /> Repertório
      </a>
      <DiscHero
        song={song}
        headingLevel={1}
        eyebrow={
          <>
            {t('Ficha da música')}
            {song.genre ? (
              <>
                {' '}
                · <b>{song.genre}</b>
              </>
            ) : null}
          </>
        }
        chips={
          <>
            <KeyChip song={song} />
            {song.duration ? <span className="chip">{formatDuration(song.duration)}</span> : null}
            <span className="chip">Dificuldade {song.difficulty}/5</span>
            <DueChip song={song} />
          </>
        }
        actions={
          <>
            <a className="btn btn-primary btn-go" href={'#/ensaios/' + encodeURIComponent(song.id)}>
              <Icon name="play" /> {due ? t('Ensaiar agora') : 'Ensaiar'}
            </a>
            <button type="button" className="btn btn-line btn-lg" onClick={() => openSongForm(song)}>
              <Icon name="edit" /> Editar
            </button>
            <button type="button" className="btn btn-line btn-lg" onClick={() => openVideos(song.id)}>
              <Icon name="video" /> {t('Vídeos')}
            </button>
            {needsData && (
              <button type="button" className="btn btn-ghost btn-lg" onClick={() => actions.enrichSong(song.id)}>
                <Icon name="spark" /> {t('Buscar tom/letra')}
              </button>
            )}
          </>
        }
      />

      {lowKey && (
        <div className="notice">
          <Icon name="alert" />
          {song.keyAlt ? (
            <p>
              {tx(
                song.keyMatch
                  ? 'O tom estimado foi {tom}, mas {alt} (a relativa, com as mesmas notas) ficou praticamente empatado na faixa “{faixa}”. Toque junto para conferir.'
                  : 'O tom estimado foi {tom}, mas {alt} (a relativa, com as mesmas notas) ficou praticamente empatado. Toque junto para conferir.',
                { tom: <b key="t">{song.key}</b>, alt: <b key="a">{song.keyAlt}</b>, faixa: song.keyMatch }
              )}
            </p>
          ) : (
            <p>
              {tx(
                song.keyMatch
                  ? 'O tom {tom} foi estimado com {baixa} a partir da faixa “{faixa}”. Confira tocando junto e corrija se precisar.'
                  : 'O tom {tom} foi estimado com {baixa}. Confira tocando junto e corrija se precisar.',
                { tom: <b key="t">{song.key}</b>, baixa: <b key="b">{t('confiança baixa')}</b>, faixa: song.keyMatch }
              )}
            </p>
          )}
          {song.keyAlt && (
            <button
              type="button"
              className="btn btn-line btn-sm"
              onClick={() =>
                actions.updateSong(song.id, {
                  key: song.keyAlt,
                  keyName: '',
                  keyAlt: '',
                  keySource: t('Escolhido por você entre as duas leituras'),
                  keyConfidence: null
                })
              }
            >
              {t('Usar {tom}', { tom: song.keyAlt })}
            </button>
          )}
          <button type="button" className="btn btn-line btn-sm" onClick={() => openSongForm(song)}>
            Corrigir
          </button>
        </div>
      )}

      <div className="with-aside detail">
        <div>
          <SectionTitle
            tip={t('As marcações A, B, C acompanham a sugestão de ensaio e a tela de avaliação. Toque num trecho para ensaiar só ele.')}
          >
            {t('Trechos')}
          </SectionTitle>
          {!sections.length ? (
            <p className="muted">
              Nenhum trecho cadastrado — o ensaio avalia a música inteira.{' '}
              <button type="button" className="link" onClick={() => openSongForm(song)}>
                {t('Marcar trechos')}
              </button>
            </p>
          ) : (
            <div className="parts">
              {sections.map((u, i) => {
                const st = sectionStatus(u);
                const conf = st.confidence;
                return (
                  <a key={u.id} className={'part part-go' + (conf <= 2 || st.due ? ' weak' : '')} href={hrefFor('practice', song.id, u.id)}>
                    <span className="sr-only">{t('Ensaiar só o trecho')}</span> <span className="unit-mark">{markLetter(i)}</span>{' '}
                    <span className="part-body">
                      <span className="part-name">{u.name}</span>{' '}
                      <span className="part-meta">
                        {st.card
                          ? st.due
                            ? t('ensaiar o trecho hoje')
                            : t('próximo do trecho: {data}', { data: dueLabel(st.card).toLowerCase() })
                          : t(CONF_WORD[conf])}
                      </span>
                    </span>
                    <span className="part-conf" aria-hidden="true">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <i key={n} className={n <= conf ? 'on' : undefined} />
                      ))}
                    </span>
                  </a>
                );
              })}
            </div>
          )}

          <SectionTitle tip={t('A letra fica à mão para estudar divisão, respiração e interpretação.')}>{t('Letra')}</SectionTitle>
          {song.lyrics ? (
            <>
              <pre className="lyrics lyrics-reading">{song.lyrics}</pre>
              {(song.lyricsSource || song.lyricsMatch) && (
                <p className="muted small">
                  {t('Fonte: {fonte}', { fonte: t(song.lyricsSource) })}
                  {song.lyricsMatch ? ' · ' + t('faixa “{faixa}”', { faixa: song.lyricsMatch }) : ''}
                </p>
              )}
            </>
          ) : (
            <p className="muted">
              {song.lyricsPending
                ? t('Buscando a letra na internet…')
                : t('Letra não disponível. Use Editar para colar a letra ou buscar novamente.')}
            </p>
          )}

          <SectionTitle tip={t('Vídeos de referência ficam anexados à música e tocam aqui.')}>{t('Vídeos')}</SectionTitle>
          {current ? (
            <div className="videos">
              <div className="mini-player">
                <Player key={current.id} video={current} title={song.title} />
              </div>
              <div className="video-choices">
                {vids.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    className="video-choice"
                    aria-pressed={v.id === current.id}
                    onClick={() => setVideoId(v.id)}
                  >
                    <img src={safeUrl(v.thumb) || YouTube.thumbUrl(v.id)} alt="" loading="lazy" />
                    <span>
                      <strong>{v.title}</strong>
                      <small>{v.channel || 'YouTube'}</small>
                    </span>
                  </button>
                ))}
                <a className="link small" target="_blank" rel="noopener noreferrer" href={YouTube.watchUrl(current.id)}>
                  Abrir no YouTube <Icon name="external" />
                </a>
              </div>
            </div>
          ) : (
            <div className="actions-row">
              <a
                className="btn btn-line"
                target="_blank"
                rel="noopener noreferrer"
                href={safeUrl(song.youtubeSearchUrl) || YouTube.songSearchUrl(song.title, '')}
              >
                <Icon name="search" /> {t('Buscar no YouTube')}
              </a>
              <button type="button" className="btn btn-line" onClick={() => openVideos(song.id)}>
                <Icon name="plus" /> {t('Adicionar vídeo')}
              </button>
            </div>
          )}

          <ActivityWave events={events} days={90} />
        </div>
        <aside className="aside-stack">
          <div className="panel center">
            <SectionTitle as="h3" tip={t('O tom da música e sua relativa ficam destacados no mesmo círculo usado no ensaio.')}>
              {t('Círculo das quintas')}
            </SectionTitle>
            <CircleOfFifths songKey={song.key} />
            <p className="muted small">{keyCaption(song.key)}</p>
            {song.keySource && (
              <p className="muted small">
                Origem: {song.keySource}
                {song.keyConfidence != null ? ' · confiança ' + confidenceLabel(song.keyConfidence) : ''}
              </p>
            )}
          </div>
          <div className="panel">
            <h3>{t('Agendamento')}</h3>
            <p className="small">{tx('Próximo ensaio: {data}', { data: <strong key="d">{dueLabel(card)}</strong> })}</p>
            <p className="small">
              {tx('Intervalo atual: {intervalo} · ensaios: {n}', {
                intervalo: <strong key="i">{formatInterval(card.interval)}</strong>,
                n: <strong key="n">{card.reps || 0}</strong>
              })}
            </p>
            {card.reps > 0 && (
              <p className="small">
                {tx('Chance de sair bem hoje: {pct} · dificuldade {dif}/10', {
                  pct: <strong key="p">{Math.round(currentRetrievability(card) * 100)}%</strong>,
                  dif: (
                    <strong key="d">
                      {card.difficulty.toLocaleString(localeTag(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                    </strong>
                  )
                })}
              </p>
            )}
            <p className="small muted">{t('Adicionada em {data}', { data: formatDateTime(song.createdAt) })}</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-danger"
            onClick={() => {
              actions.deleteSong(song.id);
              navigate('songs');
            }}
          >
            <Icon name="trash" /> {t('Excluir música')}
          </button>
        </aside>
      </div>
    </>
  );
}
