/* actions/practice.js — Ensaios: registro e agendamento (FSRS). */
import * as SRS from '../../lib/srs.ts';
import { generateId } from '../../lib/sanitize.ts';
import { practiceUnits } from '../../lib/music.js';
import { getSong } from '../selectors.js';
import { mapById } from '../helpers.js';

/** Ações de ensaios: registro e agendamento (fsrs). ctx: { ref, commit, withUndo, enrichSong, enrichSinger }. */
export function practiceActions({ ref, commit }) {
  return {
    /**
     * Registra o ensaio. Cada trecho avaliado recebe uma nota de 1 a 4 e tem o
     * próprio agendamento FSRS atualizado.
     * - Música inteira: a música recebe a média arredondada (um trecho que
     *   "não saiu" limita a nota a 2) e também é reagendada.
     * - Um trecho só (opts.sectionId): só o trecho é reagendado; a data da
     *   música inteira não muda.
     */
    recordPractice(songId, gradesById, opts) {
      const song = getSong(ref.current, songId);
      if (!song) return null;
      const sectionId = opts && opts.sectionId;
      const all = practiceUnits(song);
      const units = sectionId ? all.filter((u) => u.id === sectionId) : all;
      if (!units.length) return null;
      const ratings = units.map((u) => ({ id: u.id, name: u.name, grade: gradesById[u.id] }));
      if (ratings.some((r) => r.grade == null)) return null;
      const day = SRS.todayIndex();
      const avg = ratings.reduce((a, r) => a + r.grade, 0) / ratings.length;
      const grade = SRS.songGrade(ratings.map((r) => r.grade));
      const songCard = song.card || SRS.newCard(song.id);
      const nextSongCard = sectionId ? songCard : SRS.schedule(songCard, grade, day);
      const sectionCards = {};
      song.sections.forEach((sec) => {
        const r = ratings.find((x) => x.id === sec.id);
        if (r) sectionCards[sec.id] = SRS.schedule(sec.card || SRS.newCard(song.id), r.grade, day);
      });
      const focus = sectionId ? sectionCards[sectionId] : nextSongCard;
      const prevInterval = sectionId
        ? ((song.sections.find((x) => x.id === sectionId) || {}).card || {}).interval || 0
        : songCard.interval || 0;
      commit((s) => ({
        ...s,
        songs: mapById(s.songs, songId, (cur) => ({
          ...cur,
          card: nextSongCard,
          sections: cur.sections.map((sec) => {
            const r = ratings.find((x) => x.id === sec.id);
            return r ? { ...sec, confidence: SRS.CONFIDENCE_OF_GRADE[r.grade], card: sectionCards[sec.id] } : sec;
          })
        })),
        sessions: [
          ...s.sessions,
          {
            id: generateId('session'),
            songId,
            songTitle: song.title,
            sectionId: sectionId || null,
            sectionName: sectionId ? units[0].name : '',
            day,
            date: new Date().toISOString(),
            grade,
            avgGrade: Math.round(avg * 100) / 100,
            ratings,
            prevInterval,
            newInterval: focus.interval
          }
        ]
      }));
      return {
        avg,
        grade,
        section: sectionId ? { id: sectionId, name: units[0].name } : null,
        due: focus.due,
        interval: focus.interval,
        prevInterval,
        mastery: SRS.mastery(focus),
        stability: focus.stability,
        difficulty: focus.difficulty,
        reps: focus.reps,
        lapses: focus.lapses,
        recommendation: SRS.recommendation(focus),
        weak: ratings.filter((r) => r.grade <= 2).sort((a, b) => a.grade - b.grade)
      };
    }
  };
}
