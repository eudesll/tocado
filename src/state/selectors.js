/* selectors.js — Consultas derivadas do estado (sem efeitos colaterais). */
import * as SRS from '../lib/srs.ts';
import { markLetter } from '../lib/music.js';

import { t } from '../i18n/index.ts';
export const getSong = (state, id) => state.songs.find((s) => s.id === id) || null;
export const getSinger = (state, id) => state.singers.find((s) => s.id === id) || null;
export const getSetlist = (state, id) => state.setlists.find((s) => s.id === id) || null;

export function singerName(state, id) {
  const s = getSinger(state, id);
  return s ? s.name : '';
}

export const cardOf = (song) => song.card || SRS.newCard(song.id);
export const masteryOf = (song) => SRS.mastery(cardOf(song));
export const isDueSong = (song) => SRS.isDue(cardOf(song));

export const dueSongs = (state) => state.songs.filter(isDueSong);

export function avgMastery(state) {
  if (!state.songs.length) return 0;
  return Math.round(state.songs.reduce((sum, s) => sum + masteryOf(s), 0) / state.songs.length);
}

/** Dias seguidos com ensaio (conta ontem se ainda não ensaiou hoje). */
export function computeStreak(state) {
  if (!state.sessions.length) return 0;
  const days = new Set(state.sessions.map((s) => s.day));
  let day = SRS.todayIndex();
  if (!days.has(day)) day--;
  let count = 0;
  while (days.has(day)) {
    count++;
    day--;
  }
  return count;
}

export function practicedToday(state) {
  const today = new Date().toDateString();
  return state.sessions.filter((s) => new Date(s.date).toDateString() === today).length;
}

export function setlistSongs(state, setlist) {
  if (!setlist) return [];
  return (setlist.songIds || []).map((id) => getSong(state, id)).filter(Boolean);
}

export const setlistMinutes = (songs) => Math.round(songs.reduce((sum, s) => sum + (Number(s.duration) || 0), 0));

/**
 * Situação de um trecho: a última nota (confiança 1–5), a chance de sair bem
 * hoje pelo agendamento próprio dele e se o ensaio do trecho já venceu.
 */
export function sectionStatus(section, day) {
  let confidence = Number(section && section.confidence);
  if (!Number.isFinite(confidence)) confidence = 3;
  const card = section && section.card;
  const practiced = !!(card && card.reps);
  return {
    confidence,
    practiced,
    r: practiced ? SRS.currentRetrievability(card, day) : null,
    due: practiced ? SRS.isDue(card, day) : false,
    card: practiced ? card : null
  };
}

/** Peso do trecho na fila: menor = mais fraco = vem antes. */
function weakness(st) {
  // Nota da última vez manda; depois, a chance de sair bem hoje.
  // Trecho nunca ensaiado sozinho fica no meio (chance desconhecida).
  return st.confidence * 10 + (st.r == null ? 9.5 : st.r * 10);
}

/**
 * Fila de trechos para reforçar, do mais fraco para o mais firme: os que
 * saíram mal na última vez e os que o agendamento do trecho já venceu —
 * mesmo que a música inteira não esteja pendente.
 */
export function sectionQueue(state, limit, day) {
  const today = typeof day === 'number' ? day : SRS.todayIndex();
  const items = [];
  state.songs.forEach((song) => {
    (song.sections || []).forEach((section, i) => {
      if (!section || !section.name) return;
      const st = sectionStatus(section, today);
      if (st.confidence > 2 && !st.due) return;
      items.push({ song, section, mark: markLetter(i), ...st, score: weakness(st) });
    });
  });
  items.sort((a, b) => a.score - b.score || a.song.title.localeCompare(b.song.title, 'pt-BR'));
  return typeof limit === 'number' ? items.slice(0, limit) : items;
}

/** Trechos mais frágeis do repertório para a tela Hoje, no máximo um por música. */
export function weakestUnits(state, limit) {
  const today = SRS.todayIndex();
  let units = [];
  state.songs.forEach((song) => {
    const card = cardOf(song);
    (song.sections || []).forEach((u, i) => {
      if (!u || !u.name) return;
      const st = sectionStatus(u, today);
      if (st.confidence > 3 && !st.due) return;
      units.push({
        song,
        card,
        section: u,
        confidence: st.confidence,
        score: weakness(st),
        mastery: SRS.mastery(card),
        mark: markLetter(i)
      });
    });
  });
  units.sort((a, b) => a.score - b.score || a.mastery - b.mastery);
  const seen = new Set();
  units = units.filter((u) => (seen.has(u.song.id) ? false : (seen.add(u.song.id), true)));
  if (!units.length) {
    dueSongs(state)
      .slice(0, limit)
      .forEach((song) => {
        const card = cardOf(song);
        units.push({ song, card, section: null, confidence: 0, mastery: SRS.mastery(card), mark: 'A' });
      });
  }
  return units.slice(0, limit);
}

/** Eventos com dia e descrição: ensaios e músicas adicionadas. */
export function activityEvents(state, songId) {
  const events = [];
  state.sessions.forEach((s) => {
    if (s.day == null || (songId && s.songId !== songId)) return;
    events.push({ day: s.day, label: t('Ensaio: {nome}', { nome: s.songTitle || t('música') }) });
  });
  state.songs.forEach((s) => {
    if (!s.createdAt || (songId && s.id !== songId)) return;
    const d = new Date(s.createdAt);
    if (!Number.isNaN(d.getTime())) events.push({ day: SRS.dayIndex(d), label: t('Adicionada: {nome}', { nome: s.title }) });
  });
  return events;
}

export function songSortValue(state, s, key) {
  const card = cardOf(s);
  switch (key) {
    case 'singer':
      return singerName(state, s.singerId);
    case 'genre':
      return s.genre || '';
    case 'key':
      return s.key || '';
    case 'duration':
      return Number(s.duration) || 0;
    case 'review':
      return card.due;
    case 'created':
      return Date.parse(s.createdAt) || 0;
    default:
      return s.title || '';
  }
}

export function singerPhoto(singer) {
  if (!singer) return '';
  return singer.photo || singer.photoUrl || '';
}
