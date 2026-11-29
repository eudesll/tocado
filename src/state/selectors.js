/* selectors.js — Consultas derivadas do estado (sem efeitos colaterais). */
import * as SRS from '../lib/srs.js';
import { markLetter } from '../lib/music.js';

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
  while (days.has(day)) { count++; day--; }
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

/** Trechos mais frágeis do repertório, no máximo um por música. */
export function weakestUnits(state, limit) {
  let units = [];
  state.songs.forEach((song) => {
    const card = cardOf(song);
    (song.sections || []).forEach((u, i) => {
      if (!u || !u.name) return;
      let conf = Number(u.confidence);
      if (!Number.isFinite(conf)) conf = 3;
      if (conf > 3) return;
      units.push({ song, card, section: u, confidence: conf, mastery: SRS.mastery(card), mark: markLetter(i) });
    });
  });
  units.sort((a, b) => a.confidence - b.confidence || a.mastery - b.mastery);
  const seen = new Set();
  units = units.filter((u) => (seen.has(u.song.id) ? false : (seen.add(u.song.id), true)));
  if (!units.length) {
    dueSongs(state).slice(0, limit).forEach((song) => {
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
    events.push({ day: s.day, label: 'Ensaio: ' + (s.songTitle || 'música') });
  });
  state.songs.forEach((s) => {
    if (!s.createdAt || (songId && s.id !== songId)) return;
    const d = new Date(s.createdAt);
    if (!Number.isNaN(d.getTime())) events.push({ day: SRS.dayIndex(d), label: 'Adicionada: ' + s.title });
  });
  return events;
}

export function songSortValue(state, s, key) {
  const card = cardOf(s);
  switch (key) {
    case 'singer': return singerName(state, s.singerId);
    case 'genre': return s.genre || '';
    case 'key': return s.key || '';
    case 'duration': return Number(s.duration) || 0;
    case 'review': return card.due;
    case 'created': return Date.parse(s.createdAt) || 0;
    default: return s.title || '';
  }
}

export function singerPhoto(singer) {
  if (!singer) return '';
  return singer.photo || singer.photoUrl || '';
}
