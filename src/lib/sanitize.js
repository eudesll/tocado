/* =========================================================================
 * sanitize.js — Esquema dos dados, migração e validação/sanitização.
 * Usado ao carregar do armazenamento local e ao importar backups.
 * ========================================================================= */

import * as SRS from './srs.js';
export const SCHEMA_VERSION = 4;

export const LIMITS = {
  singers: 5000,
  songs: 20000,
  sessions: 50000,
  setlists: 1000,
  text: 20000,
  lyrics: 200000,
  photo: 600000,
  videos: 50,
  sections: 100,
  history: 2000
};

const nowIso = () => new Date().toISOString();

export function defaultState() {
  return {
    version: SCHEMA_VERSION,
    singers: [],
    songs: [],
    sessions: [],
    setlists: [],
    createdAt: nowIso()
  };
}

/** Texto curto, sem caracteres de controle e com limite de tamanho. */
export function text(value, max) {
  if (value == null) return '';
  const s = String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const limit = max || LIMITS.text;
  return s.length > limit ? s.slice(0, limit) : s;
}

const bool = (value) => !!value;

function integer(value, min, max, fallback) {
  let n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  n = Math.round(n);
  return Math.min(max, Math.max(min, n));
}

function decimal(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function isoDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function generateId(prefix) {
  return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}

const validId = (value) => /^[A-Za-z0-9_-]{1,100}$/.test(String(value || ''));

function uniqueId(value, prefix, used) {
  let id = validId(value) ? String(value) : generateId(prefix);
  if (used[id]) id = generateId(prefix);
  used[id] = true;
  return id;
}

/** Apenas URLs http(s); data URLs de imagem são aceitas quando permitido. */
export function safeUrl(value, allowImageData) {
  const s = text(value, LIMITS.photo);
  if (!s) return '';
  if (allowImageData && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(s)) {
    return s.slice(0, LIMITS.photo);
  }
  if (/^https?:\/\//i.test(s)) return s.slice(0, 4096);
  return '';
}

function sanitizeSections(list) {
  if (!Array.isArray(list)) return [];
  const used = Object.create(null);
  const out = [];
  list.slice(0, LIMITS.sections).forEach((raw) => {
    if (!raw || typeof raw !== 'object') return;
    const name = text(raw.name, 200).trim();
    if (!name) return;
    const section = { id: uniqueId(raw.id, 'section', used), name, confidence: integer(raw.confidence, 1, 5, 3) };
    // Agendamento próprio do trecho (FSRS), criado no primeiro ensaio dele.
    const card = sanitizeCard(raw.card);
    if (card) section.card = card;
    out.push(section);
  });
  return out;
}

function sanitizeVideos(list) {
  if (!Array.isArray(list)) return [];
  const used = Object.create(null);
  const out = [];
  list.slice(0, LIMITS.videos).forEach((raw) => {
    if (!raw || typeof raw !== 'object') return;
    const id = text(raw.id, 11);
    if (!/^[A-Za-z0-9_-]{11}$/.test(id) || used[id]) return;
    used[id] = true;
    out.push({
      id,
      url: safeUrl(raw.url) || 'https://www.youtube.com/watch?v=' + id,
      thumb: safeUrl(raw.thumb) || 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg',
      title: text(raw.title, 300) || 'Vídeo do YouTube',
      channel: text(raw.channel, 200)
    });
  });
  return out;
}

function sanitizeHistory(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(-LIMITS.history).filter((raw) => raw && typeof raw === 'object').map((raw) => ({
    day: integer(raw.day, 0, 1000000, 0),
    grade: integer(raw.grade, 1, 4, 3),
    interval: integer(raw.interval, 0, 100000, 0),
    stability: decimal(raw.stability, 0, 100000, 0),
    difficulty: decimal(raw.difficulty, 0, 10, 0),
    r: raw.r == null ? null : decimal(raw.r, 0, 1, null)
  }));
}

/** Cartão do SM-2 (versões até a 3): tem fator de facilidade e não tem estabilidade. */
const isSm2Card = (raw) => raw.stability == null && (raw.ease != null || raw.repetitions != null ||
  (Array.isArray(raw.history) && raw.history.some((h) => h && h.quality != null)));

function sanitizeCard(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (isSm2Card(raw)) {
    raw = SRS.fromSm2({
      songId: text(raw.songId, 100) || null,
      due: integer(raw.due, 0, 1000000, 0),
      history: Array.isArray(raw.history)
        ? raw.history.slice(-LIMITS.history).filter((h) => h && typeof h === 'object')
          .map((h) => ({ day: integer(h.day, 0, 1000000, 0), quality: integer(h.quality, 0, 5, 0) }))
        : []
    });
  }
  return {
    songId: text(raw.songId, 100) || null,
    stability: decimal(raw.stability, 0, 100000, 0),
    difficulty: decimal(raw.difficulty, 0, 10, 0),
    interval: integer(raw.interval, 0, 100000, 0),
    reps: integer(raw.reps, 0, 100000, 0),
    lapses: integer(raw.lapses, 0, 100000, 0),
    due: integer(raw.due, 0, 1000000, 0),
    lastReview: raw.lastReview == null ? null : integer(raw.lastReview, 0, 1000000, 0),
    history: sanitizeHistory(raw.history)
  };
}

function sanitizeSinger(raw, usedIds) {
  if (!raw || typeof raw !== 'object') return null;
  const name = text(raw.name, 200).trim();
  if (!name) return null;
  return {
    id: uniqueId(raw.id, 'singer', usedIds),
    name,
    genre: text(raw.genre, 120),
    notes: text(raw.notes, LIMITS.text),
    photo: safeUrl(raw.photo, true) || null,
    photoUrl: safeUrl(raw.photoUrl) || null,
    photoSource: text(raw.photoSource, 200) || null,
    photoMissing: bool(raw.photoMissing),
    photoPending: bool(raw.photoPending),
    photoUpdatedAt: isoDate(raw.photoUpdatedAt)
  };
}

function sanitizeSong(raw, usedIds, singerIds) {
  if (!raw || typeof raw !== 'object') return null;
  const title = text(raw.title, 300).trim();
  if (!title) return null;
  const singerId = text(raw.singerId, 100);
  return {
    id: uniqueId(raw.id, 'song', usedIds),
    title,
    singerId: singerIds[singerId] ? singerId : null,
    genre: text(raw.genre, 120),
    difficulty: integer(raw.difficulty, 1, 5, 1),
    duration: raw.duration == null || raw.duration === '' ? null : decimal(raw.duration, 0, 600, null),
    key: text(raw.key, 20),
    keyName: text(raw.keyName, 80),
    keySource: text(raw.keySource, 200),
    // Confiança da estimativa automática do tom (0–1); null quando informado à mão.
    keyConfidence: raw.keyConfidence == null || raw.keyConfidence === '' ? null : decimal(raw.keyConfidence, 0, 1, null),
    // Faixa encontrada na busca automática ("Título — Artista"), para conferência.
    keyMatch: text(raw.keyMatch, 300),
    // Leitura alternativa quando maior e relativa menor empatam (ex.: "Bm" para "D").
    keyAlt: /^[A-G]#?m?$/.test(String(raw.keyAlt || '')) ? String(raw.keyAlt) : '',
    lyrics: text(raw.lyrics, LIMITS.lyrics),
    lyricsSource: text(raw.lyricsSource, 200),
    lyricsMatch: text(raw.lyricsMatch, 300),
    notes: text(raw.notes, LIMITS.text),
    sections: sanitizeSections(raw.sections),
    youtubeVideos: sanitizeVideos(raw.youtubeVideos),
    youtubeSearchUrl: safeUrl(raw.youtubeSearchUrl),
    createdAt: isoDate(raw.createdAt) || nowIso(),
    card: sanitizeCard(raw.card),
    keyPending: bool(raw.keyPending),
    lyricsPending: bool(raw.lyricsPending)
  };
}

function sanitizeSession(raw) {
  if (!raw || typeof raw !== 'object') return null;
  // Sessões do SM-2 guardavam "quality" (0–5); as do FSRS guardam "grade" (1–4).
  const legacy = raw.grade == null && raw.avgGrade == null;
  const gradeOf = (r) => (legacy ? SRS.gradeFromSm2(integer(r.quality, 0, 5, 0)) : integer(r.grade, 1, 4, 3));
  const ratings = Array.isArray(raw.ratings)
    ? raw.ratings.slice(0, LIMITS.sections).filter((r) => r && typeof r === 'object').map((r) => ({
      id: text(r.id, 100),
      name: text(r.name, 200),
      grade: gradeOf(r)
    }))
    : [];
  const avg = ratings.length ? ratings.reduce((a, r) => a + r.grade, 0) / ratings.length : 3;
  return {
    id: validId(raw.id) ? String(raw.id) : generateId('session'),
    songId: text(raw.songId, 100) || null,
    songTitle: text(raw.songTitle, 300),
    // Ensaio de um trecho só: a música inteira não foi reagendada.
    sectionId: text(raw.sectionId, 100) || null,
    sectionName: text(raw.sectionName, 200),
    day: integer(raw.day, 0, 1000000, 0),
    date: isoDate(raw.date) || nowIso(),
    grade: legacy ? SRS.gradeFromSm2(Math.round(decimal(raw.avgQuality != null ? raw.avgQuality : raw.quality, 0, 5, 3))) : integer(raw.grade, 1, 4, 3),
    avgGrade: legacy ? Math.round(avg * 100) / 100 : decimal(raw.avgGrade, 1, 4, avg),
    ratings,
    prevInterval: integer(raw.prevInterval, 0, 100000, 0),
    newInterval: integer(raw.newInterval, 0, 100000, 0)
  };
}

function sanitizeSetlist(raw, usedIds, songIds) {
  if (!raw || typeof raw !== 'object') return null;
  const name = text(raw.name, 200).trim();
  if (!name) return null;
  const songs = [];
  if (Array.isArray(raw.songIds)) {
    raw.songIds.slice(0, LIMITS.songs).forEach((id) => {
      const sid = text(id, 100);
      if (songIds[sid] && songs.indexOf(sid) === -1) songs.push(sid);
    });
  }
  return { id: uniqueId(raw.id, 'setlist', usedIds), name, songIds: songs, createdAt: isoDate(raw.createdAt) || nowIso() };
}

/**
 * Valida e normaliza um estado vindo de backup, importação ou armazenamento.
 * Retorna { ok, state, warnings } ou { ok: false, error }.
 */
export function sanitizeState(data) {
  if (!data || typeof data !== 'object') {
    return { ok: false, error: 'O arquivo não contém um objeto JSON válido.' };
  }
  if (!Array.isArray(data.singers) || !Array.isArray(data.songs)) {
    return { ok: false, error: 'Formato inválido: "singers" e "songs" precisam ser listas.' };
  }

  const warnings = [];
  const singerIds = Object.create(null);
  const singers = [];
  data.singers.slice(0, LIMITS.singers).forEach((raw) => {
    const singer = sanitizeSinger(raw, singerIds);
    if (singer) singers.push(singer);
    else warnings.push('Cantor ignorado por não ter nome válido.');
  });
  if (data.singers.length > LIMITS.singers) {
    warnings.push('Alguns cantores foram ignorados por exceder o limite de ' + LIMITS.singers + '.');
  }

  const songIds = Object.create(null);
  const songs = [];
  data.songs.slice(0, LIMITS.songs).forEach((raw) => {
    const song = sanitizeSong(raw, songIds, singerIds);
    if (song) songs.push(song);
    else warnings.push('Música ignorada por não ter título válido.');
  });
  if (data.songs.length > LIMITS.songs) {
    warnings.push('Algumas músicas foram ignoradas por exceder o limite de ' + LIMITS.songs + '.');
  }

  const sessions = Array.isArray(data.sessions)
    ? data.sessions.slice(-LIMITS.sessions).map(sanitizeSession).filter(Boolean)
    : [];

  const setlistIds = Object.create(null);
  const setlists = Array.isArray(data.setlists)
    ? data.setlists.slice(0, LIMITS.setlists).map((raw) => sanitizeSetlist(raw, setlistIds, songIds)).filter(Boolean)
    : [];

  return {
    ok: true,
    warnings,
    state: {
      version: SCHEMA_VERSION,
      singers,
      songs,
      sessions,
      setlists,
      createdAt: isoDate(data.createdAt) || nowIso()
    }
  };
}

/** Ajusta dados de versões antigas antes da sanitização. */
export function migrate(parsed) {
  const data = Object.assign({}, parsed);
  const version = Number(data.version) || 1;
  if (version < 2 && !Array.isArray(data.setlists)) data.setlists = [];
  // v3: confiança/faixa da busca automática — campos novos, opcionais.
  // v4: SM-2 → FSRS. A conversão fica em sanitizeCard/sanitizeSession, para
  //     valer também para backups importados.
  data.version = SCHEMA_VERSION;
  return data;
}

/** Normaliza qualquer objeto salvo, tolerando campos ausentes. */
export function normalizeStored(parsed) {
  const data = migrate(parsed || {});
  return sanitizeState({
    version: data.version,
    singers: Array.isArray(data.singers) ? data.singers : [],
    songs: Array.isArray(data.songs) ? data.songs : [],
    sessions: Array.isArray(data.sessions) ? data.sessions : [],
    setlists: Array.isArray(data.setlists) ? data.setlists : [],
    createdAt: data.createdAt || nowIso()
  });
}

export function estimateSize(state) {
  try {
    return new Blob([JSON.stringify(state)]).size;
  } catch (e) {
    return JSON.stringify(state).length;
  }
}
