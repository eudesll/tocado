/* Practice.jsx — Ensaios: escolher a música, praticar trecho a trecho, avaliar e agendar (FSRS). */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../state/store.jsx';
import { navigate, hrefFor } from '../state/router.js';
import { Icon } from '../components/Icon.jsx';
import {
  DiscHero,
  DiscTile,
  IconButton,
  ActivityWave,
  Stats,
  SectionTitle,
  Tip,
  CircleOfFifths,
  KeyChip,
  EmptyState
} from '../components/ui.jsx';
import {
  dueSongs,
  avgMastery,
  computeStreak,
  practicedToday,
  activityEvents,
  getSong,
  singerName,
  masteryOf,
  cardOf,
  sectionQueue,
  sectionStatus
} from '../state/selectors.js';
import { dueLabel, daysUntil, formatDayShort } from '../lib/format.js';
import { formatInterval, GRADES, gradeLabel } from '../lib/srs.ts';
import { practiceUnits, markLetter, keyCaption } from '../lib/music.js';
import { fold, plural } from '../lib/text.js';
import { useToast } from '../state/toast.jsx';
import { LyricsGuide } from '../components/LyricsGuide.jsx';

/** Situação de um trecho em poucas palavras (para chips e listas). */
export function sectionStatusText(st) {
  const parts = [];
  if (st.confidence <= 2) parts.push(confidenceWord(st.confidence));
  if (st.r != null) parts.push((st.due ? 'venceu · ' : '') + 'chance de sair bem ' + Math.round(st.r * 100) + '%');
  else if (st.confidence > 2) parts.push('ainda sem ensaio só dele');
  return parts.join(' · ');
}

/** Trechos mais fracos do repertório, cada um com atalho para ensaiar só ele. */
function SectionQueue() {
  const { state } = useStore();
  const [all, setAll] = useState(false);
  const queue = useMemo(() => sectionQueue(state), [state]);
  if (!queue.length) return null;
  const shown = all ? queue : queue.slice(0, 6);
  return (
    <section className="block">
      <SectionTitle tip="Os trechos que saíram mal da última vez e os que o agendamento do próprio trecho já venceu — mesmo que a música inteira não esteja pendente. Ensaiar um trecho só não muda a data da música.">
        Trechos para reforçar
      </SectionTitle>
      <div className="parts parts-queue">
        {shown.map((q) => (
          <a
            key={q.song.id + ':' + q.section.id}
            className={'part part-go' + (q.confidence <= 2 ? ' weak' : '')}
            href={hrefFor('practice', q.song.id, q.section.id)}
          >
            <span className="sr-only">Ensaiar o trecho</span> <span className="unit-mark">{q.mark}</span>{' '}
            <span className="part-body">
              <span className="part-name">{q.section.name}</span>{' '}
              <span className="part-meta">
                {q.song.title} · {sectionStatusText(q)}
              </span>
            </span>
            <Icon name="play" />
          </a>
        ))}
      </div>
      {queue.length > 6 && (
        <button type="button" className="link" onClick={() => setAll((v) => !v)}>
          {all ? 'Mostrar menos' : 'Ver os ' + queue.length + ' trechos'}
        </button>
      )}
    </section>
  );
}

/** Confiança do trecho (1–5) em palavras. */
function confidenceWord(conf) {
  return conf <= 1 ? 'não saiu' : conf === 2 ? 'com tropeços' : conf === 3 ? 'sem avaliação' : conf === 4 ? 'saiu bem' : 'fluente';
}

function Setup({ search, setSearch, onAddSong }) {
  const { state } = useStore();
  const due = useMemo(() => dueSongs(state), [state]);
  const next = due[0] || state.songs.slice().sort((a, b) => masteryOf(a) - masteryOf(b))[0] || null;
  const streak = computeStreak(state);
  const others = useMemo(() => {
    const q = fold(search);
    return state.songs
      .filter((s) => !due.includes(s))
      .filter((s) => !q || fold(s.title + ' ' + singerName(state, s.singerId) + ' ' + (s.genre || '')).includes(q))
      .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' }));
  }, [state, due, search]);

  return (
    <>
      {next ? (
        <DiscHero
          song={next}
          eyebrow={
            due.length ? (
              <>
                Próximo ensaio · <b>{plural(due.length, 'pendente', 'pendentes')}</b>
              </>
            ) : (
              <>
                Nada pendente · <b>sugestão para reforçar</b>
              </>
            )
          }
          chips={
            <>
              <KeyChip song={next} />
              <span className={'chip' + (daysUntil(cardOf(next).due) < 0 ? ' chip-hot' : '')}>{dueLabel(cardOf(next))}</span>
              {next.sections.length > 0 && <span className="chip">{plural(next.sections.length, 'trecho', 'trechos')}</span>}
            </>
          }
          actions={
            <>
              <a className="btn btn-primary btn-go" href={'#/ensaios/' + encodeURIComponent(next.id)}>
                <Icon name="play" /> Começar ensaio
              </a>
              <a className="btn btn-line btn-lg" href={'#/musica/' + encodeURIComponent(next.id)}>
                Ver ficha
              </a>
            </>
          }
        />
      ) : (
        <EmptyState>
          Cadastre uma música para começar a ensaiar.{' '}
          <button type="button" className="link" onClick={onAddSong}>
            Nova música
          </button>
        </EmptyState>
      )}

      <Stats
        label="Resumo dos ensaios"
        items={[
          { label: 'Pendentes', value: due.length, hot: due.length > 0 },
          { label: 'Ensaiadas hoje', value: practicedToday(state) },
          { label: 'Domínio médio', value: avgMastery(state) + '%' },
          { label: 'Sequência', value: streak, unit: streak === 1 ? 'dia' : 'dias' }
        ]}
      />

      <SectionQueue />

      {due.length > 1 && (
        <section className="block">
          <SectionTitle tip="Um ensaio fica pendente quando a chance estimada de a música sair bem cai para 90%. Quanto antes você ensaiar, mais confiável fica o agendamento.">
            Para ensaiar
          </SectionTitle>
          <div className="disc-grid">
            {due.slice(1).map((s) => (
              <DiscTile
                key={s.id}
                song={s}
                openLabel="Ensaiar "
                onOpen={() => navigate('practice', s.id)}
                actions={<IconButton icon="music" label={'Ficha de ' + s.title} onClick={() => navigate('song', s.id)} />}
              />
            ))}
          </div>
        </section>
      )}

      {state.songs.length > due.length && (
        <section className="block">
          <SectionTitle tip="Ensaios extras também contam: o app atualiza o agendamento da música escolhida.">Ensaiar outra</SectionTitle>
          <label className="search-field">
            <Icon name="search" />
            <input
              type="search"
              enterKeyHint="search"
              aria-label="Buscar música para ensaiar"
              placeholder="Buscar música ou cantor"
              autoComplete="off"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {others.length ? (
            <div className="disc-grid disc-grid-sm">
              {others.map((s) => (
                <DiscTile
                  key={s.id}
                  song={s}
                  openLabel="Ensaiar "
                  onOpen={() => navigate('practice', s.id)}
                  actions={<IconButton icon="music" label={'Ficha de ' + s.title} onClick={() => navigate('song', s.id)} />}
                />
              ))}
            </div>
          ) : (
            <p className="muted">Nenhuma música corresponde à busca.</p>
          )}
        </section>
      )}

      <ActivityWave events={activityEvents(state)} days={window.innerWidth < 640 ? 30 : 60} />
    </>
  );
}

function Rate({ song, sectionId, onDone }) {
  const { actions } = useStore();
  const toast = useToast();
  const allUnits = practiceUnits(song);
  const units = sectionId ? allUnits.filter((u) => u.id === sectionId) : allUnits;
  const markOf = (u) => markLetter(allUnits.indexOf(u));
  const focusSection = sectionId ? units[0] : null;
  const focusStatus = focusSection ? sectionStatus(focusSection) : null;
  const [ratings, setRatings] = useState({});
  // O ensaio começa pelo trecho mais fraco: nota mais baixa da última vez e,
  // no empate, a menor chance de sair bem hoje.
  const [activeUnit, setActiveUnit] = useState(
    () =>
      units.slice().sort((a, b) => {
        const sa = sectionStatus(a);
        const sb = sectionStatus(b);
        return sa.confidence - sb.confidence || (sa.r == null ? 0.95 : sa.r) - (sb.r == null ? 0.95 : sb.r);
      })[0].id
  );
  const rated = units.filter((u) => ratings[u.id] != null).length;
  const card = cardOf(song);
  const rootRef = useRef(null);

  const rate = (unitId, q, advance) => {
    const next = { ...ratings, [unitId]: q };
    setRatings(next);
    if (advance) {
      const idx = units.findIndex((u) => u.id === unitId);
      for (let k = 1; k <= units.length; k++) {
        const cand = units[(idx + k) % units.length];
        if (next[cand.id] == null) {
          setActiveUnit(cand.id);
          return;
        }
      }
    }
    setActiveUnit(unitId);
  };

  // Atalho: teclas 1–4 avaliam o trecho destacado e avançam para o próximo.
  useEffect(() => {
    const onKey = (e) => {
      if (!/^[1-4]$/.test(e.key) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) ||
        document.body.classList.contains('modal-open') ||
        document.body.classList.contains('palette-open')
      )
        return;
      e.preventDefault();
      rate(activeUnit, Number(e.key), true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const finish = () => {
    if (rated < units.length) {
      toast.show('Avalie todos os trechos antes de concluir.');
      const missing = units.find((u) => ratings[u.id] == null);
      if (missing) setActiveUnit(missing.id);
      return;
    }
    onDone(actions.recordPractice(song.id, ratings, { sectionId }));
  };

  return (
    <div ref={rootRef}>
      <DiscHero
        song={song}
        eyebrow={
          focusSection ? (
            <>
              Ensaio do trecho {markOf(focusSection)} · <b>{focusSection.name}</b>
            </>
          ) : (
            <>
              Ensaio ·{' '}
              <b>
                {rated} de {units.length} {units.length === 1 ? 'trecho avaliado' : 'trechos avaliados'}
              </b>
            </>
          )
        }
        chips={
          <>
            <KeyChip song={song} />
            {focusStatus ? (
              <span className={'chip' + (focusStatus.confidence <= 2 || focusStatus.due ? ' chip-hot' : '')}>
                {sectionStatusText(focusStatus)}
              </span>
            ) : (
              <span className={'chip' + (daysUntil(card.due) < 0 ? ' chip-hot' : '')}>{dueLabel(card)}</span>
            )}
          </>
        }
        actions={
          <>
            {focusSection && (
              <a className="btn btn-line btn-lg" href={hrefFor('practice', song.id)}>
                Música inteira
              </a>
            )}
            <a className="btn btn-ghost btn-lg" href="#/ensaios">
              Cancelar ensaio
            </a>
          </>
        }
      />
      <div
        className="rate-progress"
        role="progressbar"
        aria-label="Trechos avaliados"
        aria-valuemin={0}
        aria-valuemax={units.length}
        aria-valuenow={rated}
      >
        {units.map((u) => {
          const q = ratings[u.id];
          return <i key={u.id} className={q == null ? '' : q === 1 ? 'bad' : q === 2 ? 'mid' : 'ok'} />;
        })}
      </div>
      <div className="with-aside">
        <div>
          <SectionTitle tip="Toque e cante cada trecho e diga como saiu: de 1 (não saiu) a 4 (fluente). As teclas 1 a 4 avaliam o trecho destacado e o foco avança sozinho.">
            Pratique trecho a trecho
          </SectionTitle>
          {units.length > 1 && (
            <button
              type="button"
              className="btn btn-line btn-sm rate-all"
              onClick={() => {
                const all = {};
                units.forEach((u) => {
                  all[u.id] = 3;
                });
                setRatings(all);
              }}
            >
              <Icon name="check" /> Marcar todos como Saiu bem (3)
            </button>
          )}
          {units.map((u) => {
            const sel = ratings[u.id];
            let conf = Number(u.confidence);
            if (!Number.isFinite(conf)) conf = 3;
            return (
              <div
                key={u.id}
                className={'unit' + (activeUnit === u.id ? ' active' : '') + (sel != null ? ' rated' : '')}
                onFocus={() => setActiveUnit(u.id)}
              >
                <div className="unit-head">
                  <span className="unit-mark">{markOf(u)}</span>
                  <h3>{u.name}</h3>
                  <Tip>{'Da última vez: ' + confidenceWord(conf) + '. Compare com como saiu agora.'}</Tip>
                </div>
                <div className="rating-group" role="group" aria-label={'Nota para ' + u.name}>
                  {GRADES.map((g) => (
                    <button
                      key={g.value}
                      type="button"
                      className={'rating-btn' + (sel === g.value ? ' selected' : '')}
                      data-q={g.value}
                      aria-pressed={sel === g.value}
                      title={g.hint}
                      onClick={() => rate(u.id, g.value, false)}
                    >
                      <b>{g.value}</b>
                      <span>{g.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {/* A letra fica recolhida para dar espaço aos trechos; aberta, guia verso a verso. */}
          <details className="lyrics-peek">
            <summary>
              <Icon name="lines" /> Ver letra{song.lyrics ? '' : ' (não cadastrada)'}
            </summary>
            {song.lyrics ? (
              <LyricsGuide lyrics={song.lyrics} />
            ) : (
              <p className="muted small">Letra não disponível. Use Editar na ficha da música para colar a letra.</p>
            )}
          </details>
          <div className="actions-row">
            <button type="button" className="btn btn-primary btn-go" onClick={finish}>
              <Icon name="check" /> Concluir ensaio
            </button>
            <a className="btn btn-ghost" href="#/ensaios">
              Cancelar
            </a>
          </div>
        </div>
        <aside className="aside-stack">
          <div className="panel center">
            <SectionTitle as="h3" tip="A borda mostra os tons maiores e o interior, os menores; a relativa aparece marcada.">
              Círculo das quintas
            </SectionTitle>
            <CircleOfFifths songKey={song.key} />
            <p className="muted small">{keyCaption(song.key)}</p>
          </div>
          <div className="panel">
            <h3>Dica de execução</h3>
            <p className="small">
              Comece pelos trechos que saíram pior da última vez, devagar e com o metrônomo se precisar. Depois de avaliar, o app marca o
              próximo ensaio e destaca o que ficou fraco.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Result({ song, result, onAgain }) {
  const what = result.section ? 'O trecho' : 'A música';
  const title = result.section
    ? result.grade >= 4
      ? 'Trecho firme.'
      : result.grade === 3
        ? 'Bom trabalho.'
        : result.grade === 2
          ? 'Quase lá.'
          : 'Volta logo.'
    : result.grade >= 4
      ? 'Música firme.'
      : result.grade === 3
        ? 'Bom ensaio.'
        : result.grade === 2
          ? 'Quase lá.'
          : 'Volta logo.';
  const sub =
    result.grade >= 4
      ? 'Saiu solta: ela pode descansar mais tempo.'
      : result.grade === 3
        ? 'Bom trabalho — continue no ritmo.'
        : result.grade === 2
          ? 'Chegou ao fim com tropeços; o próximo ensaio vem mais cedo.'
          : 'Tudo bem: ensaiar de novo amanhã é o que mais ajuda agora.';
  return (
    <>
      <section className="spot result">
        <p className="eyebrow">
          {song ? song.title + ' · ' : ''}
          {result.section ? 'trecho ' + result.section.name + ' · ' : ''}
          <b>
            {result.section ? 'nota' : 'nota da música'}: {gradeLabel(result.grade).toLowerCase()}
          </b>
        </p>
        <div className="spot-title-wrap">
          <h2 className="spot-title" tabIndex={-1} data-autofocus>
            {title}
          </h2>
        </div>
        <p className="spot-who">
          {result.section ? what + ' tem agora o próprio agendamento; a data da música inteira não mudou.' : sub} {result.recommendation}.
        </p>
        <div className="spot-cta">
          <a className="btn btn-primary btn-go" href="#/ensaios">
            <Icon name="play" /> Ensaiar outra
          </a>
          {song && (
            <button type="button" className="btn btn-line btn-lg" onClick={onAgain}>
              <Icon name="refresh" /> {result.section ? 'Repetir o trecho' : 'Repetir esta'}
            </button>
          )}
          {song && result.section && (
            <a className="btn btn-line btn-lg" href={hrefFor('practice', song.id)}>
              Ensaiar a música inteira
            </a>
          )}
        </div>
      </section>
      <Stats
        label="Resultado"
        items={[
          { label: result.section ? 'Próximo ensaio do trecho' : 'Próximo ensaio', value: formatDayShort(result.due) },
          { label: 'Intervalo', value: formatInterval(result.interval) },
          { label: 'Domínio estimado', value: result.mastery + '%' },
          { label: 'Dificuldade', value: result.difficulty.toFixed(1).replace('.', ','), unit: '/ 10' }
        ]}
      />
      {result.weak.length > 0 && (
        <section className="block">
          <SectionTitle>Precisam de atenção</SectionTitle>
          <div className="chips">
            {result.weak.map((w) => (
              <span key={w.id} className="chip chip-hot">
                {w.name} · {gradeLabel(w.grade).toLowerCase()}
              </span>
            ))}
          </div>
          <p className="muted small">
            Prática deliberada: no próximo ensaio, comece por esses trechos, devagar, e só então suba o andamento.
          </p>
        </section>
      )}
      <p className="muted small center">
        Intervalo anterior: {formatInterval(result.prevInterval)} → novo: {formatInterval(result.interval)} · estabilidade:{' '}
        {formatInterval(Math.round(result.stability))} · ensaios: {result.reps} · vezes que não saiu: {result.lapses}
      </p>
    </>
  );
}

export function Practice({ songId, sectionId, search, setSearch, onAddSong }) {
  const { state } = useStore();
  const [result, setResult] = useState(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    setResult(null);
  }, [songId, sectionId]);
  const song = songId ? getSong(state, songId) : null;

  if (songId && !song && !result) {
    return (
      <EmptyState>
        Essa música não existe mais.{' '}
        <a className="link" href="#/ensaios">
          Voltar aos ensaios
        </a>
      </EmptyState>
    );
  }
  if (song && sectionId && !result && !song.sections.some((x) => x.id === sectionId)) {
    return (
      <EmptyState>
        Esse trecho não existe mais.{' '}
        <a className="link" href={hrefFor('practice', song.id)}>
          Ensaiar a música inteira
        </a>
      </EmptyState>
    );
  }
  if (result)
    return (
      <Result
        song={song}
        result={result}
        onAgain={() => {
          setResult(null);
          setRound((r) => r + 1);
        }}
      />
    );
  if (song) return <Rate key={song.id + ':' + (sectionId || '') + ':' + round} song={song} sectionId={sectionId} onDone={setResult} />;
  return <Setup search={search} setSearch={setSearch} onAddSong={onAddSong} />;
}
