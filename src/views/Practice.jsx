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

import { t, localeTag } from '../i18n/index.ts';
/** Situação de um trecho em poucas palavras (para chips e listas). */
export function sectionStatusText(st) {
  const parts = [];
  if (st.confidence <= 2) parts.push(confidenceWord(st.confidence));
  if (st.r != null) parts.push((st.due ? t('venceu') + ' · ' : '') + t('chance de sair bem {pct}%', { pct: Math.round(st.r * 100) }));
  else if (st.confidence > 2) parts.push(t('ainda sem ensaio só dele'));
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
      <SectionTitle
        tip={t(
          'Os trechos que saíram mal da última vez e os que o agendamento do próprio trecho já venceu — mesmo que a música inteira não esteja pendente. Ensaiar um trecho só não muda a data da música.'
        )}
      >
        {t('Trechos para reforçar')}
      </SectionTitle>
      <div className="parts parts-queue">
        {shown.map((q) => (
          <a
            key={q.song.id + ':' + q.section.id}
            className={'part part-go' + (q.confidence <= 2 ? ' weak' : '')}
            href={hrefFor('practice', q.song.id, q.section.id)}
          >
            <span className="sr-only">{t('Ensaiar o trecho')}</span> <span className="unit-mark">{q.mark}</span>{' '}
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
          {all ? t('Mostrar menos') : t('Ver os {n} trechos', { n: queue.length })}
        </button>
      )}
    </section>
  );
}

/** Confiança do trecho (1–5) em palavras. */
function confidenceWord(conf) {
  return t(conf <= 1 ? 'não saiu' : conf === 2 ? 'com tropeços' : conf === 3 ? 'sem avaliação' : conf === 4 ? 'saiu bem' : 'fluente');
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
                {t('Próximo ensaio')} · <b>{plural(due.length, 'pendente', 'pendentes')}</b>
              </>
            ) : (
              <>
                {t('Nada pendente')} · <b>{t('sugestão para reforçar')}</b>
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
                <Icon name="play" /> {t('Começar ensaio')}
              </a>
              <a className="btn btn-line btn-lg" href={'#/musica/' + encodeURIComponent(next.id)}>
                {t('Ver ficha')}
              </a>
            </>
          }
        />
      ) : (
        <EmptyState>
          Cadastre uma música para começar a ensaiar.{' '}
          <button type="button" className="link" onClick={onAddSong}>
            {t('Nova música')}
          </button>
        </EmptyState>
      )}

      <Stats
        label={t('Resumo dos ensaios')}
        items={[
          { label: 'Pendentes', value: due.length, hot: due.length > 0 },
          { label: t('Ensaiadas hoje'), value: practicedToday(state) },
          { label: t('Domínio médio'), value: avgMastery(state) + '%' },
          { label: t('Sequência'), value: streak, unit: streak === 1 ? 'dia' : 'dias' }
        ]}
      />

      <SectionQueue />

      {due.length > 1 && (
        <section className="block">
          <SectionTitle
            tip={t(
              'Um ensaio fica pendente quando a chance estimada de a música sair bem cai para 90%. Quanto antes você ensaiar, mais confiável fica o agendamento.'
            )}
          >
            {t('Para ensaiar')}
          </SectionTitle>
          <div className="disc-grid">
            {due.slice(1).map((s) => (
              <DiscTile
                key={s.id}
                song={s}
                openLabel="Ensaiar {nome}"
                onOpen={() => navigate('practice', s.id)}
                actions={<IconButton icon="music" label={t('Ficha de {nome}', { nome: s.title })} onClick={() => navigate('song', s.id)} />}
              />
            ))}
          </div>
        </section>
      )}

      {state.songs.length > due.length && (
        <section className="block">
          <SectionTitle tip={t('Ensaios extras também contam: o app atualiza o agendamento da música escolhida.')}>
            {t('Ensaiar outra')}
          </SectionTitle>
          <label className="search-field">
            <Icon name="search" />
            <input
              type="search"
              enterKeyHint="search"
              aria-label={t('Buscar música para ensaiar')}
              placeholder={t('Buscar música ou cantor')}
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
                  openLabel="Ensaiar {nome}"
                  onOpen={() => navigate('practice', s.id)}
                  actions={
                    <IconButton icon="music" label={t('Ficha de {nome}', { nome: s.title })} onClick={() => navigate('song', s.id)} />
                  }
                />
              ))}
            </div>
          ) : (
            <p className="muted">{t('Nenhuma música corresponde à busca.')}</p>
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
      toast.show(t('Avalie todos os trechos antes de concluir.'));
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
              {t('Ensaio do trecho {letra}', { letra: markOf(focusSection) })} · <b>{focusSection.name}</b>
            </>
          ) : (
            <>
              {t('Ensaio')} ·{' '}
              <b>
                {t(units.length === 1 ? '{n} de {total} trecho avaliado' : '{n} de {total} trechos avaliados', {
                  n: rated,
                  total: units.length
                })}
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
                {t('Música inteira')}
              </a>
            )}
            <a className="btn btn-ghost btn-lg" href="#/ensaios">
              {t('Cancelar ensaio')}
            </a>
          </>
        }
      />
      <div
        className="rate-progress"
        role="progressbar"
        aria-label={t('Trechos avaliados')}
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
          <SectionTitle
            tip={t(
              'Toque e cante cada trecho e diga como saiu: de 1 (não saiu) a 4 (fluente). As teclas 1 a 4 avaliam o trecho destacado e o foco avança sozinho.'
            )}
          >
            {t('Pratique trecho a trecho')}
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
              <Icon name="check" /> {t('Marcar todos como Saiu bem (3)')}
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
                  <Tip>{t('Da última vez: {nota}. Compare com como saiu agora.', { nota: confidenceWord(conf) })}</Tip>
                </div>
                <div className="rating-group" role="group" aria-label={t('Nota para {nome}', { nome: u.name })}>
                  {GRADES.map((g) => (
                    <button
                      key={g.value}
                      type="button"
                      className={'rating-btn' + (sel === g.value ? ' selected' : '')}
                      data-q={g.value}
                      aria-pressed={sel === g.value}
                      title={t(g.hint)}
                      onClick={() => rate(u.id, g.value, false)}
                    >
                      <b>{g.value}</b>
                      <span>{t(g.label)}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {/* A letra fica recolhida para dar espaço aos trechos; aberta, guia verso a verso. */}
          <details className="lyrics-peek">
            <summary>
              <Icon name="lines" /> {t('Ver letra')}
              {song.lyrics ? '' : ' (não cadastrada)'}
            </summary>
            {song.lyrics ? (
              <LyricsGuide lyrics={song.lyrics} />
            ) : (
              <p className="muted small">{t('Letra não disponível. Use Editar na ficha da música para colar a letra.')}</p>
            )}
          </details>
          <div className="actions-row">
            <button type="button" className="btn btn-primary btn-go" onClick={finish}>
              <Icon name="check" /> {t('Concluir ensaio')}
            </button>
            <a className="btn btn-ghost" href="#/ensaios">
              Cancelar
            </a>
          </div>
        </div>
        <aside className="aside-stack">
          <div className="panel center">
            <SectionTitle as="h3" tip={t('A borda mostra os tons maiores e o interior, os menores; a relativa aparece marcada.')}>
              {t('Círculo das quintas')}
            </SectionTitle>
            <CircleOfFifths songKey={song.key} />
            <p className="muted small">{keyCaption(song.key)}</p>
          </div>
          <div className="panel">
            <h3>{t('Dica de execução')}</h3>
            <p className="small">
              {t(
                'Comece pelos trechos que saíram pior da última vez, devagar e com o metrônomo se precisar. Depois de avaliar, o app marca o próximo ensaio e destaca o que ficou fraco.'
              )}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Result({ song, result, onAgain }) {
  const title = result.section
    ? result.grade >= 4
      ? t('Trecho firme.')
      : result.grade === 3
        ? t('Bom trabalho.')
        : result.grade === 2
          ? t('Quase lá.')
          : t('Volta logo.')
    : result.grade >= 4
      ? t('Música firme.')
      : result.grade === 3
        ? t('Bom ensaio.')
        : result.grade === 2
          ? t('Quase lá.')
          : t('Volta logo.');
  const sub =
    result.grade >= 4
      ? t('Saiu solta: ela pode descansar mais tempo.')
      : result.grade === 3
        ? t('Bom trabalho — continue no ritmo.')
        : result.grade === 2
          ? t('Chegou ao fim com tropeços; o próximo ensaio vem mais cedo.')
          : t('Tudo bem: ensaiar de novo amanhã é o que mais ajuda agora.');
  return (
    <>
      <section className="spot result">
        <p className="eyebrow">
          {song ? song.title + ' · ' : ''}
          {result.section ? t('trecho {nome}', { nome: result.section.name }) + ' · ' : ''}
          <b>
            {t(result.section ? 'nota' : 'nota da música')}: {gradeLabel(result.grade).toLowerCase()}
          </b>
        </p>
        <div className="spot-title-wrap">
          <h2 className="spot-title" tabIndex={-1} data-autofocus>
            {title}
          </h2>
        </div>
        <p className="spot-who">
          {result.section ? t('O trecho tem agora o próprio agendamento; a data da música inteira não mudou.') : sub}{' '}
          {result.recommendation}.
        </p>
        <div className="spot-cta">
          <a className="btn btn-primary btn-go" href="#/ensaios">
            <Icon name="play" /> {t('Ensaiar outra')}
          </a>
          {song && (
            <button type="button" className="btn btn-line btn-lg" onClick={onAgain}>
              <Icon name="refresh" /> {result.section ? t('Repetir o trecho') : t('Repetir esta')}
            </button>
          )}
          {song && result.section && (
            <a className="btn btn-line btn-lg" href={hrefFor('practice', song.id)}>
              {t('Ensaiar a música inteira')}
            </a>
          )}
        </div>
      </section>
      <Stats
        label={t('Resultado')}
        items={[
          { label: result.section ? t('Próximo ensaio do trecho') : t('Próximo ensaio'), value: formatDayShort(result.due) },
          { label: t('Intervalo'), value: formatInterval(result.interval) },
          { label: t('Domínio estimado'), value: result.mastery + '%' },
          {
            label: t('Dificuldade'),
            value: result.difficulty.toLocaleString(localeTag(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
            unit: '/ 10'
          }
        ]}
      />
      {result.weak.length > 0 && (
        <section className="block">
          <SectionTitle>{t('Precisam de atenção')}</SectionTitle>
          <div className="chips">
            {result.weak.map((w) => (
              <span key={w.id} className="chip chip-hot">
                {w.name} · {gradeLabel(w.grade).toLowerCase()}
              </span>
            ))}
          </div>
          <p className="muted small">
            {t('Prática deliberada: no próximo ensaio, comece por esses trechos, devagar, e só então suba o andamento.')}
          </p>
        </section>
      )}
      <p className="muted small center">
        {t('Intervalo anterior: {antes} → novo: {depois} · estabilidade: {estab} · ensaios: {n} · vezes que não saiu: {lapsos}', {
          antes: formatInterval(result.prevInterval),
          depois: formatInterval(result.interval),
          estab: formatInterval(Math.round(result.stability)),
          n: result.reps,
          lapsos: result.lapses
        })}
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
        {t('Essa música não existe mais.')}{' '}
        <a className="link" href="#/ensaios">
          {t('Voltar aos ensaios')}
        </a>
      </EmptyState>
    );
  }
  if (song && sectionId && !result && !song.sections.some((x) => x.id === sectionId)) {
    return (
      <EmptyState>
        {t('Esse trecho não existe mais.')}{' '}
        <a className="link" href={hrefFor('practice', song.id)}>
          {t('Ensaiar a música inteira')}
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
