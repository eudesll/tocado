/* =========================================================================
 * srs.js — Agendamento dos ensaios com FSRS-6 (Free Spaced Repetition Scheduler)
 *
 * Cada música tem um cartão com dois números:
 *   - estabilidade (S): quantos dias a música aguenta sem ensaio antes de a
 *     chance de ela "sair bem" cair para 90%;
 *   - dificuldade (D, 1–10): quanto a música resiste a ficar firme.
 * A partir deles o FSRS calcula a recuperabilidade R (a chance de tocar bem
 * hoje) e marca o próximo ensaio para quando R chegar à retenção desejada.
 *
 * Notas (iguais às do FSRS):
 *   1 Não saiu · 2 Com tropeços · 3 Saiu bem · 4 Fluente
 *
 * Fórmulas e parâmetros padrão da implementação de referência py-fsrs
 * (open-spaced-repetition). Os cartões antigos, do SM-2, são convertidos
 * refazendo o histórico com o FSRS (ver fromSm2).
 * ========================================================================= */
export const MS_PER_DAY = 86400000;

/** Parâmetros padrão do FSRS-6 (w0…w20). */
export const DEFAULT_W = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796,
  1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542
];
/** Chance de a música sair bem no dia do ensaio marcado. */
export const DESIRED_RETENTION = 0.9;
export const MAX_INTERVAL = 36500;

export const GRADES = [
  { value: 1, label: 'Não saiu', hint: 'Travou, perdeu a forma ou precisou parar.' },
  { value: 2, label: 'Com tropeços', hint: 'Chegou ao fim, mas com erros ou hesitação.' },
  { value: 3, label: 'Saiu bem', hint: 'Tocou e cantou com segurança, pequenos deslizes.' },
  { value: 4, label: 'Fluente', hint: 'Saiu solto, com espaço para interpretar.' }
];
export const gradeLabel = (g) => (GRADES[clampGrade(g) - 1] || GRADES[2]).label;

const W = DEFAULT_W;
const DECAY = -W[20];
const FACTOR = Math.pow(0.9, 1 / DECAY) - 1;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, d) => Math.round(v * Math.pow(10, d)) / Math.pow(10, d);

export function clampGrade(g) {
  return clamp(Math.round(Number(g) || 1), 1, 4);
}

/**
 * Índice inteiro do dia do calendário LOCAL, ancorado à meia-noite UTC.
 * Evita o deslocamento de um dia em fusos extremos: toda a aplicação usa
 * o mesmo índice e o formata novamente em UTC (ver formatDay no app).
 */
export function dayIndex(date) {
  var d = date ? new Date(date) : new Date();
  if (isNaN(d.getTime())) return todayIndex();
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_PER_DAY);
}

export function todayIndex() {
  return dayIndex(new Date());
}

export function addDays(dayIdx, n) {
  return dayIdx + n;
}

/* ---------- Fórmulas do FSRS ---------- */

/** Recuperabilidade: chance de sair bem depois de t dias com estabilidade S. */
export function retrievability(elapsedDays, stability) {
  if (!(stability > 0)) return 0;
  return Math.pow(1 + FACTOR * Math.max(0, elapsedDays) / stability, DECAY);
}

const initStability = (g) => Math.max(0.001, W[g - 1]);
const initDifficultyRaw = (g) => W[4] - Math.exp(W[5] * (g - 1)) + 1;
const initDifficulty = (g) => clamp(initDifficultyRaw(g), 1, 10);

function nextDifficulty(d, g) {
  const delta = -W[6] * (g - 3);
  const damped = d + (10 - d) * delta / 9; // amortecimento linear perto de 10
  return clamp(W[7] * initDifficultyRaw(4) + (1 - W[7]) * damped, 1, 10); // volta à média
}

function recallStability(d, s, r, g) {
  const hard = g === 2 ? W[15] : 1;
  const easy = g === 4 ? W[16] : 1;
  return s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp((1 - r) * W[10]) - 1) * hard * easy);
}

function forgetStability(d, s, r) {
  const longTerm = W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]);
  return Math.min(longTerm, s / Math.exp(W[17] * W[18]));
}

function sameDayStability(s, g) {
  let inc = Math.exp(W[17] * (g - 3 + W[18])) * Math.pow(s, -W[19]);
  if (g >= 2) inc = Math.max(1, inc);
  return s * inc;
}

/** Dias até a recuperabilidade cair à retenção desejada. */
export function nextInterval(stability, retention) {
  const r = retention || DESIRED_RETENTION;
  const days = (stability / FACTOR) * (Math.pow(r, 1 / DECAY) - 1);
  return clamp(Math.round(days), 1, MAX_INTERVAL);
}

/* ---------- Cartões ---------- */

/** Cria o cartão de agendamento inicial de uma música. */
export function newCard(songId) {
  return {
    songId: songId || null,
    stability: 0,       // dias até a chance de sair bem cair a 90%
    difficulty: 0,      // 1–10; 0 = ainda sem ensaio
    interval: 0,        // dias entre o último ensaio e o próximo
    reps: 0,            // ensaios registrados
    lapses: 0,          // vezes em que a música "não saiu"
    due: todayIndex(),  // dia (índice) do próximo ensaio
    lastReview: null,   // dia (índice) do último ensaio
    history: []         // [{ day, grade, interval, stability, difficulty, r }]
  };
}

/**
 * Registra um ensaio com nota de 1 a 4 e retorna um NOVO cartão.
 * @param {object} card    cartão atual
 * @param {number} grade   1 Não saiu · 2 Com tropeços · 3 Saiu bem · 4 Fluente
 * @param {number} [reviewDay] dia do ensaio (índice); padrão: hoje
 */
export function schedule(card, grade, reviewDay) {
  const g = clampGrade(grade);
  const day = typeof reviewDay === 'number' ? reviewDay : todayIndex();
  const base = card || newCard(null);
  let s;
  let d;
  let r = null;

  if (!(base.stability > 0) || base.lastReview == null) {
    s = initStability(g);
    d = initDifficulty(g);
  } else {
    const elapsed = Math.max(0, day - base.lastReview);
    r = retrievability(elapsed, base.stability);
    d = nextDifficulty(base.difficulty || initDifficulty(3), g);
    if (elapsed < 1) s = sameDayStability(base.stability, g);
    else if (g === 1) s = forgetStability(base.difficulty || initDifficulty(3), base.stability, r);
    else s = recallStability(base.difficulty || initDifficulty(3), base.stability, r, g);
  }

  s = clamp(s, 0.001, MAX_INTERVAL);
  const interval = g === 1 ? 1 : nextInterval(s);
  const history = Array.isArray(base.history) ? base.history.slice() : [];
  history.push({ day, grade: g, interval, stability: round(s, 3), difficulty: round(d, 3), r: r == null ? null : round(r, 3) });

  return {
    ...base,
    stability: round(s, 3),
    difficulty: round(d, 3),
    interval,
    reps: (base.reps || 0) + 1,
    lapses: (base.lapses || 0) + (g === 1 && base.lastReview != null ? 1 : 0),
    lastReview: day,
    due: addDays(day, interval),
    history
  };
}

/**
 * Nota da música a partir das notas dos trechos: a média arredondada, mas um
 * trecho que "não saiu" limita a música a "com tropeços" (2) — ela chegou ao
 * fim, só que não inteira.
 */
export function songGrade(grades) {
  const list = (grades || []).map(clampGrade);
  if (!list.length) return 3;
  const avg = clampGrade(list.reduce((a, g) => a + g, 0) / list.length);
  return list.includes(1) ? Math.min(avg, 2) : avg;
}

/** Confiança do trecho (escala 1–5 usada nas listas) para cada nota. */
export const CONFIDENCE_OF_GRADE = { 1: 1, 2: 2, 3: 4, 4: 5 };

/** Nota do SM-2 (0–5) para a nota do FSRS (1–4). */
export function gradeFromSm2(quality) {
  const q = Math.round(Number(quality) || 0);
  return q <= 2 ? 1 : q === 3 ? 2 : q === 4 ? 3 : 4;
}

/**
 * Converte um cartão do SM-2 refazendo seu histórico com o FSRS.
 * Sem histórico, mantém só a data marcada; com histórico, nunca adia o
 * ensaio que o SM-2 já tinha marcado.
 */
export function fromSm2(old) {
  const fresh = { ...newCard(old && old.songId), due: old && Number.isFinite(old.due) ? old.due : todayIndex() };
  const hist = old && Array.isArray(old.history) ? old.history.slice().sort((a, b) => a.day - b.day) : [];
  if (!hist.length) return fresh;
  const card = hist.reduce((c, h) => schedule(c, gradeFromSm2(h.quality), h.day), fresh);
  // Nunca adia um ensaio já marcado pelo SM-2: fica a data mais cedo das duas.
  if (card.due > fresh.due && fresh.due >= card.lastReview) {
    return { ...card, due: fresh.due, interval: Math.max(1, fresh.due - card.lastReview) };
  }
  return card;
}

/** Músicas cujo ensaio está pendente (due <= hoje). */
export function isDue(card, day) {
  if (!card) return false;
  return (card.due == null ? 0 : card.due) <= (typeof day === 'number' ? day : todayIndex());
}

/** Rótulo legível para o intervalo (ex.: "3 dias", "1 mês"). */
export function formatInterval(days) {
  if (days <= 0) return 'hoje';
  if (days === 1) return '1 dia';
  if (days < 30) return days + ' dias';
  if (days < 365) {
    var meses = Math.round(days / 30);
    return meses + (meses === 1 ? ' mês' : ' meses');
  }
  var anos = Math.round(days / 365 * 10) / 10;
  return anos + (anos === 1 ? ' ano' : ' anos');
}

/** Chance (0–1) de a música sair bem hoje. */
export function currentRetrievability(card, day) {
  if (!card || card.lastReview == null || !(card.stability > 0)) return 0;
  const today = typeof day === 'number' ? day : todayIndex();
  return retrievability(today - card.lastReview, card.stability);
}

/**
 * Domínio (0–100): 30% é a chance de sair bem hoje e 70% é a firmeza
 * (estabilidade em escala logarítmica; 120 dias ou mais conta como firme).
 * A firmeza pesa mais porque, logo depois de um ensaio, a chance é sempre
 * perto de 100% — mesmo quando a música mal saiu.
 */
export function mastery(card, day) {
  if (!card || !card.reps || !(card.stability > 0)) return 0;
  const r = currentRetrievability(card, day);
  const firm = Math.min(1, Math.log(1 + card.stability) / Math.log(1 + 120));
  return Math.round(clamp(0.3 * r + 0.7 * firm, 0, 1) * 100);
}

/** Sugestão de próxima ação (usada na interface). */
export function recommendation(card) {
  if (!card || !card.reps) return 'Começar a praticar';
  const m = mastery(card);
  if (m < 40) return 'Reforçar os trechos difíceis';
  if (m < 70) return 'Praticar com atenção';
  if (isDue(card)) return 'Ensaio de manutenção';
  return 'Manter (ensaio agendado)';
}
