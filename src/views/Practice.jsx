/* Practice.jsx — Ensaios: escolher, cantar sem olhar a letra, avaliar e agendar. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../state/store.jsx';
import { navigate } from '../state/router.js';
import { Icon } from '../components/Icon.jsx';
import { DiscHero, DiscTile, IconButton, ActivityWave, Stats, SectionTitle, Tip, CircleOfFifths, KeyChip, EmptyState } from '../components/ui.jsx';
import { dueSongs, avgMastery, computeStreak, practicedToday, activityEvents, getSong, singerName, masteryOf, cardOf } from '../state/selectors.js';
import { dueLabel, daysUntil, formatDayShort } from '../lib/format.js';
import { formatInterval } from '../lib/srs.js';
import { practiceUnits, markLetter, keyCaption } from '../lib/music.js';
import { fold, plural } from '../lib/text.js';
import { useToast } from '../state/toast.jsx';

const LABELS = ['Esqueci', 'Muito difícil', 'Difícil', 'Razoável', 'Bom', 'Perfeito'];

function Setup({ search, setSearch, onAddSong }) {
  const { state } = useStore();
  const due = useMemo(() => dueSongs(state), [state]);
  const next = due[0] || state.songs.slice().sort((a, b) => masteryOf(a) - masteryOf(b))[0] || null;
  const streak = computeStreak(state);
  const others = useMemo(() => {
    const q = fold(search);
    return state.songs.filter((s) => !due.includes(s))
      .filter((s) => !q || fold(s.title + ' ' + singerName(state, s.singerId) + ' ' + (s.genre || '')).includes(q))
      .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' }));
  }, [state, due, search]);

  return (
    <>
      {next ? (
        <DiscHero
          song={next}
          eyebrow={due.length ? <>Próximo ensaio · <b>{plural(due.length, 'pendente', 'pendentes')}</b></> : <>Nada pendente · <b>sugestão para reforçar</b></>}
          chips={<>
            <KeyChip song={next} />
            <span className={'chip' + (daysUntil(cardOf(next).due) < 0 ? ' chip-hot' : '')}>{dueLabel(cardOf(next))}</span>
            {next.sections.length > 0 && <span className="chip">{plural(next.sections.length, 'trecho', 'trechos')}</span>}
          </>}
          actions={<>
            <a className="btn btn-primary btn-go" href={'#/ensaios/' + encodeURIComponent(next.id)}><Icon name="play" /> Começar ensaio</a>
            <a className="btn btn-line btn-lg" href={'#/musica/' + encodeURIComponent(next.id)}>Ver ficha</a>
          </>}
        />
      ) : (
        <EmptyState>Cadastre uma música para começar a ensaiar. <button type="button" className="link" onClick={onAddSong}>Nova música</button></EmptyState>
      )}

      <Stats label="Resumo dos ensaios" items={[
        { label: 'Pendentes', value: due.length, hot: due.length > 0 },
        { label: 'Ensaiadas hoje', value: practicedToday(state) },
        { label: 'Domínio médio', value: avgMastery(state) + '%' },
        { label: 'Sequência', value: streak, unit: streak === 1 ? 'dia' : 'dias' }
      ]} />

      {due.length > 1 && (
        <section className="block">
          <SectionTitle tip="Uma revisão fica pendente quando o intervalo do cartão SM-2 vence. Quanto antes você avaliar, mais confiável fica o agendamento.">Para revisar</SectionTitle>
          <div className="disc-grid">
            {due.slice(1).map((s) => (
              <DiscTile key={s.id} song={s} openLabel="Ensaiar " onOpen={() => navigate('practice', s.id)}
                actions={<IconButton icon="music" label={'Ficha de ' + s.title} onClick={() => navigate('song', s.id)} />} />
            ))}
          </div>
        </section>
      )}

      {state.songs.length > due.length && (
        <section className="block">
          <SectionTitle tip="Ensaios extras não substituem as revisões: eles atualizam o cartão da música escolhida.">Ensaiar outra</SectionTitle>
          <label className="search-field">
            <Icon name="search" />
            <input type="search" enterKeyHint="search" aria-label="Buscar música para ensaiar" placeholder="Buscar música ou cantor"
              autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          {others.length ? (
            <div className="disc-grid disc-grid-sm">
              {others.map((s) => (
                <DiscTile key={s.id} song={s} openLabel="Ensaiar " onOpen={() => navigate('practice', s.id)}
                  actions={<IconButton icon="music" label={'Ficha de ' + s.title} onClick={() => navigate('song', s.id)} />} />
              ))}
            </div>
          ) : <p className="muted">Nenhuma música corresponde à busca.</p>}
        </section>
      )}

      <ActivityWave events={activityEvents(state)} days={window.innerWidth < 640 ? 30 : 60} />
    </>
  );
}

function Rate({ song, onDone }) {
  const { actions } = useStore();
  const toast = useToast();
  const units = practiceUnits(song);
  const [ratings, setRatings] = useState({});
  const [activeUnit, setActiveUnit] = useState(units[0].id);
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
        if (next[cand.id] == null) { setActiveUnit(cand.id); return; }
      }
    }
    setActiveUnit(unitId);
  };

  // Atalho: teclas 0–5 avaliam o trecho destacado e avançam para o próximo.
  useEffect(() => {
    const onKey = (e) => {
      if (!/^[0-5]$/.test(e.key) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.body.classList.contains('modal-open') || document.body.classList.contains('palette-open')) return;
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
    onDone(actions.recordPractice(song.id, ratings));
  };

  return (
    <div ref={rootRef}>
      <DiscHero
        song={song}
        eyebrow={<>Ensaio · <b>{rated} de {units.length} {units.length === 1 ? 'trecho avaliado' : 'trechos avaliados'}</b></>}
        chips={<><KeyChip song={song} /><span className={'chip' + (daysUntil(card.due) < 0 ? ' chip-hot' : '')}>{dueLabel(card)}</span></>}
        actions={<a className="btn btn-line btn-lg" href="#/ensaios">Cancelar ensaio</a>}
      />
      <div className="rate-progress" role="progressbar" aria-label="Trechos avaliados" aria-valuemin={0} aria-valuemax={units.length} aria-valuenow={rated}>
        {units.map((u) => {
          const q = ratings[u.id];
          return <i key={u.id} className={q == null ? '' : q <= 1 ? 'bad' : q === 2 ? 'mid' : 'ok'} />;
        })}
      </div>
      <div className="with-aside">
        <div>
          <SectionTitle tip="Dê uma nota de 0 (esqueci) a 5 (perfeito) para cada trecho. As teclas 0 a 5 avaliam o trecho destacado e o foco avança sozinho.">Cante sem olhar a letra</SectionTitle>
          <button type="button" className="btn btn-line btn-sm rate-all" onClick={() => { const all = {}; units.forEach((u) => { all[u.id] = 3; }); setRatings(all); }}>
            <Icon name="check" /> Marcar todos como Razoável (3)
          </button>
          {units.map((u, i) => {
            const sel = ratings[u.id];
            let conf = Number(u.confidence);
            if (!Number.isFinite(conf)) conf = 3;
            return (
              <div key={u.id} className={'unit' + (activeUnit === u.id ? ' active' : '') + (sel != null ? ' rated' : '')} onFocus={() => setActiveUnit(u.id)}>
                <div className="unit-head">
                  <span className="unit-mark">{markLetter(i)}</span>
                  <h3>{u.name}</h3>
                  <Tip>{'Confiança anterior: ' + conf + '/5. Compare com o que você sente agora.'}</Tip>
                </div>
                <div className="rating-group" role="group" aria-label={'Nota para ' + u.name}>
                  {LABELS.map((label, q) => (
                    <button key={q} type="button" className={'rating-btn' + (sel === q ? ' selected' : '')} data-q={q}
                      aria-pressed={sel === q} title={label} onClick={() => rate(u.id, q, false)}>
                      <b>{q}</b><span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {/* A letra fica recolhida para não virar consulta durante o teste de recuperação. */}
          <details className="lyrics-peek">
            <summary><Icon name="lines" /> Consultar letra{song.lyrics ? '' : ' (não cadastrada)'}</summary>
            {song.lyrics ? <pre className="lyrics">{song.lyrics}</pre> : <p className="muted small">Letra não disponível. Use Editar na ficha da música para colar a letra.</p>}
          </details>
          <div className="actions-row">
            <button type="button" className="btn btn-primary btn-go" onClick={finish}><Icon name="check" /> Concluir ensaio</button>
            <a className="btn btn-ghost" href="#/ensaios">Cancelar</a>
          </div>
        </div>
        <aside className="aside-stack">
          <div className="panel center">
            <SectionTitle as="h3" tip="A borda mostra os tons maiores e o interior, os menores; a relativa aparece marcada.">Círculo das quintas</SectionTitle>
            <CircleOfFifths songKey={song.key} />
            <p className="muted small">{keyCaption(song.key)}</p>
          </div>
          <div className="panel">
            <h3>Dica de execução</h3>
            <p className="small">Trechos com confiança baixa merecem atenção primeiro. Depois de avaliar, o sistema agenda a próxima revisão e destaca o que ficou fraco.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Result({ song, result, onAgain }) {
  const title = result.avg >= 4 ? 'Memória consolidada.' : result.avg >= 3 ? 'Bom ensaio.' : 'Volta mais cedo.';
  const sub = result.avg >= 4 ? 'Excelente! Essa música está firme.' : result.avg >= 3 ? 'Bom trabalho — continue no ritmo.' : 'Tudo bem: revisões mais cedo aceleram a fixação.';
  return (
    <>
      <section className="spot result">
        <p className="eyebrow">{song ? song.title + ' · ' : ''}<b>nota média {result.avg.toFixed(1).replace('.', ',')} / 5</b></p>
        <div className="spot-title-wrap"><h2 className="spot-title" tabIndex={-1} data-autofocus>{title}</h2></div>
        <p className="spot-who">{sub} {result.recommendation}.</p>
        <div className="spot-cta">
          <a className="btn btn-primary btn-go" href="#/ensaios"><Icon name="play" /> Ensaiar outra</a>
          {song && <button type="button" className="btn btn-line btn-lg" onClick={onAgain}><Icon name="refresh" /> Repetir esta</button>}
        </div>
      </section>
      <Stats label="Resultado" items={[
        { label: 'Próxima revisão', value: formatDayShort(result.due) },
        { label: 'Intervalo', value: formatInterval(result.interval) },
        { label: 'Domínio estimado', value: result.mastery + '%' },
        { label: 'Facilidade', value: result.ease.toFixed(2).replace('.', ',') }
      ]} />
      {result.weak.length > 0 && (
        <section className="block">
          <SectionTitle>Precisam de atenção</SectionTitle>
          <div className="chips">{result.weak.map((w) => <span key={w.id} className="chip chip-hot">{w.name} · {w.quality}/5</span>)}</div>
          <p className="muted small">Prática deliberada: no próximo estudo, comece por esses trechos, logo além da sua zona de conforto.</p>
        </section>
      )}
      <p className="muted small center">Intervalo anterior: {formatInterval(result.prevInterval)} → novo: {formatInterval(result.interval)} · revisões bem-sucedidas: {result.reps} · lapsos: {result.lapses}</p>
    </>
  );
}

export function Practice({ songId, search, setSearch, onAddSong }) {
  const { state } = useStore();
  const [result, setResult] = useState(null);
  const [round, setRound] = useState(0);
  useEffect(() => { setResult(null); }, [songId]);
  const song = songId ? getSong(state, songId) : null;

  if (songId && !song && !result) {
    return <EmptyState>Essa música não existe mais. <a className="link" href="#/ensaios">Voltar aos ensaios</a></EmptyState>;
  }
  if (result) return <Result song={song} result={result} onAgain={() => { setResult(null); setRound((r) => r + 1); }} />;
  if (song) return <Rate key={song.id + ':' + round} song={song} onDone={setResult} />;
  return <Setup search={search} setSearch={setSearch} onAddSong={onAddSong} />;
}
