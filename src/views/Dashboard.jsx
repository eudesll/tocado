/* Dashboard.jsx — Hoje: a música da vez no holofote, a fila e o ritmo. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../state/store.jsx';
import { navigate, hrefFor } from '../state/router.js';
import { Icon } from '../components/Icon.jsx';
import { MasteryRing, ActivityWave, Stats, SectionTitle } from '../components/ui.jsx';
import {
  weakestUnits,
  dueSongs,
  avgMastery,
  computeStreak,
  activityEvents,
  getSinger,
  singerName,
  singerPhoto,
  masteryOf,
  cardOf
} from '../state/selectors.js';
import { dueLabel, daysUntil, formatDateTime } from '../lib/format.js';
import { formatInterval, gradeLabel } from '../lib/srs.ts';
import { songKeyLabel } from '../lib/music.js';
import { hueOf, pad2 } from '../lib/text.js';
import { safeUrl } from '../lib/sanitize.ts';

import { t } from '../i18n/index.ts';
// A entrada coreografada roda só na primeira visita da sessão: Hoje é aberta
// várias vezes ao dia, e animação frequente cansa.
let introPlayed = false;

function titleSize(title) {
  const len = String(title || '').length;
  return len > 36 ? ' is-xlong' : len > 18 ? ' is-long' : '';
}

function Spot({ unit, index, total }) {
  const { state } = useStore();
  const song = unit.song;
  const late = daysUntil(unit.card.due) < 0;
  const key = songKeyLabel(song);
  return (
    <>
      <p className="eyebrow">
        {t('Próxima no ensaio')} · <b>{t('{n} de {total}', { n: index + 1, total })}</b>
      </p>
      <div className="spot-title-wrap">
        <span className="spot-ghost" aria-hidden="true">
          {pad2(index + 1)}
        </span>
        <h2 className={'spot-title' + titleSize(song.title)}>{song.title}</h2>
      </div>
      <p className="spot-who">{singerName(state, song.singerId)}</p>
      <div className="chips chips-center">
        {key && <span className="chip">{key}</span>}
        {unit.section && (
          <span className="chip">
            {t('Trecho {letra}', { letra: unit.mark })} · {unit.section.name}
          </span>
        )}
        <span className={'chip' + (late ? ' chip-hot' : '')}>{dueLabel(unit.card)}</span>
        <span className="chip">{t('{pct}% de domínio', { pct: unit.mastery })}</span>
      </div>
    </>
  );
}

const STEPS_KEY = 'tocado_primeiros_passos';

/** Primeiros passos: três etapas que se marcam sozinhas conforme o uso. */
function FirstSteps({ onAddSong }) {
  const { state } = useStore();
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(STEPS_KEY) === 'ok';
    } catch (e) {
      return false;
    }
  });
  const firstSong = state.songs[0];
  const withSections = state.songs.find((s) => s.sections && s.sections.length);
  const steps = [
    {
      done: state.songs.length > 0,
      title: t('Adicione uma música'),
      text: t('Digite o nome: tom, letra e foto do artista chegam sozinhos.'),
      action: (
        <button type="button" className="btn btn-primary btn-sm" onClick={onAddSong}>
          <Icon name="plus" /> {t('Adicionar música')}
        </button>
      )
    },
    {
      done: !!withSections,
      title: t('Marque os trechos'),
      text: t('Verso, refrão, ponte: o ensaio avalia cada trecho e começa pelo mais fraco.'),
      action: firstSong ? (
        <a className="btn btn-line btn-sm" href={'#/musica/' + encodeURIComponent(firstSong.id)}>
          {t('Abrir a ficha')}
        </a>
      ) : null
    },
    {
      done: state.sessions.length > 0,
      title: t('Faça o primeiro ensaio'),
      text: t('Toque, diga como cada trecho saiu e o app marca o próximo ensaio.'),
      action: firstSong ? (
        <a className="btn btn-line btn-sm" href="#/ensaios">
          {t('Ir para Ensaios')}
        </a>
      ) : null
    }
  ];
  const doneCount = steps.filter((x) => x.done).length;
  if (hidden || doneCount === steps.length) return null;
  const hide = () => {
    try {
      localStorage.setItem(STEPS_KEY, 'ok');
    } catch (e) {
      /* sem armazenamento: some só nesta visita */
    }
    setHidden(true);
  };
  const next = steps.findIndex((x) => !x.done);
  return (
    <section className="first-steps" aria-labelledby="firstStepsTitle">
      <div className="first-steps-head">
        <h2 id="firstStepsTitle">{t('Primeiros passos')}</h2>
        <span className="first-steps-count">
          {doneCount} de {steps.length}
        </span>
        <button type="button" className="link small" onClick={hide}>
          {t('Já sei usar')}
        </button>
      </div>
      <ol className="first-steps-list">
        {steps.map((step, i) => (
          <li key={step.title} className={'first-step' + (step.done ? ' is-done' : '') + (i === next ? ' is-next' : '')}>
            <span className="first-step-num" aria-hidden="true">
              {step.done ? <Icon name="check" /> : pad2(i + 1)}
            </span>
            <div>
              <h3>
                {step.title}
                {step.done && <span className="sr-only"> {t('(feito)')}</span>}
              </h3>
              <p>{step.text}</p>
              {!step.done && i === next && step.action}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Dashboard({ onAddSong }) {
  const { state } = useStore();
  const units = useMemo(() => weakestUnits(state, 3), [state]);
  const due = useMemo(() => dueSongs(state), [state]);
  const [spot, setSpot] = useState(0);
  const [swapping, setSwapping] = useState(false);
  const [shown, setShown] = useState(0);
  const intro = useRef(!introPlayed);
  useEffect(() => {
    introPlayed = true;
  }, []);

  const current = Math.min(spot, Math.max(0, units.length - 1));
  const timer = useRef(null);
  const pick = (i) => {
    setSpot(i);
    if (i === shown) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setSwapping(true);
    clearTimeout(timer.current);
    // Crossfade curto com blur: esconde a troca de uma música pela outra.
    timer.current = setTimeout(
      () => {
        setShown(i);
        setSwapping(false);
      },
      reduce ? 0 : 150
    );
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  const shownIndex = Math.min(shown, Math.max(0, units.length - 1));

  const minutes = Math.max(6, units.length * 4);
  const streak = computeStreak(state);
  const ranked = useMemo(
    () =>
      state.songs
        .map((song) => ({ song, mastery: masteryOf(song) }))
        .sort((a, b) => a.mastery - b.mastery)
        .slice(0, 6),
    [state.songs]
  );
  const sessions = useMemo(
    () =>
      state.sessions
        .slice()
        .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0))
        .slice(0, 5),
    [state.sessions]
  );
  const events = useMemo(() => activityEvents(state), [state]);

  return (
    <>
      <section className={'spot' + (intro.current ? ' spot-intro' : '')} aria-label={t('Sugestão de hoje')}>
        {units.length ? (
          <>
            <div className={'spot-stage' + (swapping ? ' is-swapping' : '')}>
              <Spot unit={units[shownIndex]} index={shownIndex} total={units.length} />
            </div>
            <div className="spot-cta">
              {units[current].section ? (
                <a className="btn btn-primary btn-go" href={hrefFor('practice', units[current].song.id, units[current].section.id)}>
                  <Icon name="play" /> {t('Ensaiar o trecho')} {units[current].mark}
                </a>
              ) : (
                <a className="btn btn-primary btn-go" href={hrefFor('practice', units[current].song.id)}>
                  <Icon name="play" /> {t('Começar ensaio')} <small>{minutes} min</small>
                </a>
              )}
              {units[current].section ? (
                <a className="btn btn-line btn-lg" href={hrefFor('practice', units[current].song.id)}>
                  {t('Música inteira')}
                </a>
              ) : (
                <a className="btn btn-line btn-lg" href="#/ensaios">
                  {t('Ver todos os ensaios')}
                </a>
              )}
            </div>
          </>
        ) : state.songs.length ? (
          <>
            <div className="spot-stage">
              <p className="eyebrow">{t('Sem pendências')}</p>
              <div className="spot-title-wrap">
                <h2 className="spot-title">{t('Tudo em dia.')}</h2>
              </div>
              <p className="spot-who">{t('Nenhum trecho frágil ou ensaio pendente. Escolha uma música para manter o ritmo.')}</p>
            </div>
            <div className="spot-cta">
              <a className="btn btn-primary btn-go" href="#/repertorio">
                <Icon name="library" /> {t('Abrir repertório')}
              </a>
              <a className="btn btn-line btn-lg" href="#/setlists">
                {t('Abrir setlists')}
              </a>
            </div>
          </>
        ) : (
          <>
            <div className="spot-stage">
              <p className="eyebrow">{t('Primeiro ensaio')}</p>
              <div className="spot-title-wrap">
                <h2 className="spot-title">{t('Repertório vazio.')}</h2>
              </div>
              <p className="spot-who">{t('Adicione a primeira música — tom, letra e vídeos chegam sozinhos.')}</p>
            </div>
            <div className="spot-cta">
              <button type="button" className="btn btn-primary btn-go" onClick={onAddSong}>
                <Icon name="plus" /> {t('Adicionar música')}
              </button>
              <a className="btn btn-line btn-lg" href="#/ajustes">
                {t('Importar CSV ou backup')}
              </a>
            </div>
          </>
        )}
      </section>

      {units.length > 0 && (
        <section className="queue-section">
          <SectionTitle>{t('Na fila de hoje')}</SectionTitle>
          <div className="queue">
            {units.map((u, i) => {
              const singer = getSinger(state, u.song.singerId);
              const photo = safeUrl(singerPhoto(singer), true);
              const key = songKeyLabel(u.song);
              return (
                <button
                  key={u.song.id}
                  type="button"
                  className="queue-card"
                  aria-pressed={i === current}
                  style={{ '--h': hueOf(u.song.title) }}
                  onClick={() => pick(i)}
                >
                  {/* O nome acessível soma esta dica ao texto visível do cartão. */}
                  <span className="sr-only">{t('Pôr no holofote:')}</span>{' '}
                  {photo && <img className="queue-photo" src={photo} alt="" loading="lazy" />}
                  <span className="queue-num">{pad2(i + 1)}</span>{' '}
                  <span className="queue-body">
                    <span className="queue-title" title={u.song.title}>
                      {u.song.title}
                    </span>{' '}
                    <span className="queue-meta">
                      {singer ? singer.name : t('Sem cantor')}
                      {key ? ' · ' + key : ''}
                    </span>{' '}
                    <span className="queue-foot">
                      <span>{u.section ? t('Trecho {letra}', { letra: u.mark }) + ' · ' + u.section.name : dueLabel(u.card)}</span>
                      <MasteryRing value={u.mastery} />
                    </span>
                  </span>
                </button>
              );
            })}
            <button type="button" className="queue-card queue-add" onClick={onAddSong}>
              <span className="queue-add-mark" aria-hidden="true">
                <Icon name="plus" />
              </span>
              <span className="queue-body">
                <span className="kicker">{t('Repertório')}</span>
                <span className="queue-title">{t('Nova música')}</span>
                <span className="queue-meta">{t('Digite o nome — tom, letra e foto do artista chegam sozinhos.')}</span>
              </span>
            </button>
          </div>
        </section>
      )}

      <FirstSteps onAddSong={onAddSong} />

      <Stats
        label={t('Resumo do repertório')}
        items={[
          { label: state.songs.length === 1 ? t('Música') : t('Músicas'), value: state.songs.length },
          { label: t('Ensaios para hoje'), value: due.length, hot: due.length > 0 },
          { label: t('Domínio médio'), value: avgMastery(state) + '%' },
          { label: t('Sequência'), value: streak, unit: t(streak === 1 ? 'dia' : 'dias') }
        ]}
      />

      <ActivityWave events={events} days={typeof window !== 'undefined' && window.innerWidth < 640 ? 30 : 60} />

      <div className="two-columns">
        <section>
          <SectionTitle>{t('Prontidão por música')}</SectionTitle>
          {!state.songs.length ? (
            <p className="muted">{t('As músicas aparecem aqui, da mais frágil para a mais firme.')}</p>
          ) : (
            <div className="line-list">
              {ranked.map(({ song, mastery }) => (
                <div className="line-row" key={song.id}>
                  <div className="line-main">
                    <button type="button" className="link-title" onClick={() => navigate('song', song.id)}>
                      {song.title}
                    </button>
                    <span className="line-meta">
                      {singerName(state, song.singerId) || t('Sem cantor')} · {dueLabel(cardOf(song))}
                    </span>
                  </div>
                  <span className="meter" role="img" aria-label={t('Domínio {pct}%', { pct: mastery })}>
                    <span style={{ width: Math.max(4, mastery) + '%' }} className={mastery >= 70 ? 'good' : undefined} />
                  </span>
                  <span className="line-pct">{mastery}%</span>
                </div>
              ))}
            </div>
          )}
        </section>
        <section>
          <SectionTitle>{t('Últimos ensaios')}</SectionTitle>
          {!sessions.length ? (
            <p className="muted">{t('Nenhum ensaio registrado ainda.')}</p>
          ) : (
            <div className="line-list">
              {sessions.map((s) => (
                <div className="line-row" key={s.id}>
                  <div className="line-main">
                    <strong>{s.songTitle || t('Música removida')}</strong>
                    <span className="line-meta">
                      {formatDateTime(s.date)} · {gradeLabel(s.grade).toLowerCase()} ·{' '}
                      {t('próximo em {intervalo}', { intervalo: formatInterval(s.newInterval) })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
