/* actions/setlists.js — Setlists e a ordem do show. */
import { generateId } from '../../lib/sanitize.ts';
import { getSong } from '../selectors.js';
import { mapById } from '../helpers.js';

/** Ações de setlists e a ordem do show. ctx: { ref, commit, withUndo, enrichSong, enrichSinger }. */
export function setlistsActions({ ref, commit, withUndo }) {
  return {
    saveSetlist(values, existingId) {
      if (existingId) {
        commit((s) => ({ ...s, setlists: mapById(s.setlists, existingId, (cur) => ({ ...cur, ...values })) }));
        return existingId;
      }
      const id = generateId('setlist');
      commit((s) => ({ ...s, setlists: [...s.setlists, { id, songIds: [], createdAt: new Date().toISOString(), ...values }] }));
      return id;
    },

    deleteSetlist(id) {
      const list = ref.current.setlists.find((l) => l.id === id);
      if (!list) return;
      withUndo('Setlist "' + list.name + '" excluído.', (s) => ({ ...s, setlists: s.setlists.filter((l) => l.id !== id) }));
    },

    setlistAdd(id, songId) {
      commit((s) => ({
        ...s,
        setlists: mapById(s.setlists, id, (l) => (l.songIds.includes(songId) ? l : { ...l, songIds: [...l.songIds, songId] }))
      }));
    },

    setlistRemove(id, songId) {
      const song = getSong(ref.current, songId);
      withUndo('"' + (song ? song.title : 'Música') + '" saiu do show.', (s) => ({
        ...s,
        setlists: mapById(s.setlists, id, (l) => ({ ...l, songIds: l.songIds.filter((x) => x !== songId) }))
      }));
    },

    /** Move uma música para a posição `to` (índice final). */
    setlistMove(id, songId, to) {
      commit((s) => ({
        ...s,
        setlists: mapById(s.setlists, id, (l) => {
          const ids = l.songIds.filter((x) => x !== songId);
          const pos = Math.max(0, Math.min(to, ids.length));
          ids.splice(pos, 0, songId);
          return { ...l, songIds: ids };
        })
      }));
    }
  };
}
