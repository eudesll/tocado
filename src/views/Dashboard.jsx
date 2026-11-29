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
        Próxima no ensaio ·{' '}
        <b>
          {index + 1} de {total}
        </b>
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
            Trecho {unit.mark} · {unit.section.name}
          </span>
        )}
        <span className={'chip' + (late ? ' chip-hot' : '')}>{dueLabel(unit.card)}</span>
        <span className="chip">{unit.mastery}% de domínio</span>
      </div>
    </>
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
      <section className={'spot' + (intro.current ? ' spot-intro' : '')} aria-label="Sugestão de hoje">
        {units.length ? (
          <>
            <div className={'spot-stage' + (swapping ? ' is-swapping' : '')}>
              <Spot unit={units[shownIndex]} index={shownIndex} total={units.length} />
            </div>
            <div className="spot-cta">
              {units[current].section ? (
                <a className="btn btn-primary btn-go" href={hrefFor('practice', units[current].song.id, units[current].section.id)}>
                  <Icon name="play" /> Ensaiar o trecho {units[current].mark}
                </a>
              ) : (
                <a className="btn btn-primary btn-go" href={hrefFor('practice', units[current].song.id)}>
                  <Icon name="play" /> Começar ensaio <small>{minutes} min</small>
                </a>
              )}
              {units[current].section ? (
                <a className="btn btn-line btn-lg" href={hrefFor('practice', units[current].song.id)}>
                  Música inteira
                </a>
              ) : (
                <a className="btn btn-line btn-lg" href="#/ensaios">
                  Ver todos os ensaios
                </a>
              )}
            </div>
          </>
        ) : state.songs.length ? (
          <>
            <div className="spot-stage">
              <p className="eyebrow">Sem pendências</p>
              <div className="spot-title-wrap">
                <h2 className="spot-title">Tudo em dia.</h2>
              </div>
              <p className="spot-who">Nenhum trecho frágil ou ensaio pendente. Escolha uma música para manter o ritmo.</p>
            </div>
            <div className="spot-cta">
              <a className="btn btn-primary btn-go" href="#/repertorio">
                <Icon name="library" /> Abrir repertório
              </a>
              <a className="btn btn-line btn-lg" href="#/setlists">
                Abrir setlists
              </a>
            </div>
          </>
        ) : (
          <>
            <div className="spot-stage">
              <p className="eyebrow">Primeiro ensaio</p>
              <div className="spot-title-wrap">
                <h2 className="spot-title">Repertório vazio.</h2>
              </div>
              <p className="spot-who">Adicione a primeira música — tom, letra e vídeos chegam sozinhos.</p>
            </div>
            <div className="spot-cta">
              <button type="button" className="btn btn-primary btn-go" onClick={onAddSong}>
                <Icon name="plus" /> Adicionar música
              </button>
              <a className="btn btn-line btn-lg" href="#/ajustes">
                Importar CSV ou backup
              </a>
            </div>
          </>
        )}
      </section>

      {units.length > 0 && (
        <section className="queue-section">
          <SectionTitle>Na fila de hoje</SectionTitle>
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
                  <span className="sr-only">Pôr no holofote:</span>{' '}
                  {photo && <img className="queue-photo" src={photo} alt="" loading="lazy" />}
                  <span className="queue-num">{pad2(i + 1)}</span>{' '}
                  <span className="queue-body">
                    <span className="queue-title">{u.song.title}</span>{' '}
                    <span className="queue-meta">
                      {singer ? singer.name : 'Sem cantor'}
                      {key ? ' · ' + key : ''}
                    </span>{' '}
                    <span className="queue-foot">
                      <span>{u.section ? 'Trecho ' + u.mark + ' · ' + u.section.name : dueLabel(u.card)}</span>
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
                <span className="kicker">Repertório</span>
                <span className="queue-title">Nova música</span>
                <span className="queue-meta">Digite o nome — tom, letra e foto do artista chegam sozinhos.</span>
              </span>
            </button>
          </div>
        </section>
      )}

      <Stats
        label="Resumo do repertório"
        items={[
          { label: state.songs.length === 1 ? 'Música' : 'Músicas', value: state.songs.length },
          { label: 'Ensaios para hoje', value: due.length, hot: due.length > 0 },
          { label: 'Domínio médio', value: avgMastery(state) + '%' },
          { label: 'Sequência', value: streak, unit: streak === 1 ? 'dia' : 'dias' }
        ]}
      />

      <ActivityWave events={events} days={typeof window !== 'undefined' && window.innerWidth < 640 ? 30 : 60} />

      <div className="two-columns">
        <section>
          <SectionTitle>Prontidão por música</SectionTitle>
          {!state.songs.length ? (
            <p className="muted">As músicas aparecem aqui, da mais frágil para a mais firme.</p>
          ) : (
            <div className="line-list">
              {ranked.map(({ song, mastery }) => (
                <div className="line-row" key={song.id}>
                  <div className="line-main">
                    <button type="button" className="link-title" onClick={() => navigate('song', song.id)}>
                      {song.title}
                    </button>
                    <span className="line-meta">
                      {singerName(state, song.singerId) || 'Sem cantor'} · {dueLabel(cardOf(song))}
                    </span>
                  </div>
                  <span className="meter" role="img" aria-label={'Domínio ' + mastery + '%'}>
                    <span style={{ width: Math.max(4, mastery) + '%' }} className={mastery >= 70 ? 'good' : undefined} />
                  </span>
                  <span className="line-pct">{mastery}%</span>
                </div>
              ))}
            </div>
          )}
        </section>
        <section>
          <SectionTitle>Últimos ensaios</SectionTitle>
          {!sessions.length ? (
            <p className="muted">Nenhum ensaio registrado ainda.</p>
          ) : (
            <div className="line-list">
              {sessions.map((s) => (
                <div className="line-row" key={s.id}>
                  <div className="line-main">
                    <strong>{s.songTitle || 'Música removida'}</strong>
                    <span className="line-meta">
                      {formatDateTime(s.date)} · {gradeLabel(s.grade).toLowerCase()} · próximo em {formatInterval(s.newInterval)}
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
