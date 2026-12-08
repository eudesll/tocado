/* actions/singers.js — Cantores. */
import { generateId } from '../../lib/sanitize.ts';
import { plural } from '../../lib/text.js';
import { getSinger } from '../selectors.js';
import { mapById } from '../helpers.js';

import { t } from '../../i18n/index.ts';
/** Ações de cantores. ctx: { ref, commit, withUndo, enrichSong, enrichSinger }. */
export function singersActions({ ref, commit, withUndo }) {
  return {
    saveSinger(values, existingId) {
      if (existingId) {
        commit((s) => ({ ...s, singers: mapById(s.singers, existingId, (cur) => ({ ...cur, ...values })) }));
        return existingId;
      }
      const id = generateId('singer');
      commit((s) => ({
        ...s,
        singers: [
          ...s.singers,
          {
            id,
            genre: '',
            notes: '',
            photo: null,
            photoUrl: null,
            photoSource: null,
            photoMissing: false,
            photoPending: false,
            photoUpdatedAt: new Date().toISOString(),
            ...values
          }
        ]
      }));
      return id;
    },

    deleteSinger(id) {
      const singer = getSinger(ref.current, id);
      if (!singer) return;
      const linked = ref.current.songs.filter((x) => x.singerId === id).length;
      withUndo(
        linked
          ? t('Cantor "{nome}" excluído ({musicas} sem cantor).', {
              nome: singer.name,
              musicas: plural(linked, 'música ficou', 'músicas ficaram')
            })
          : t('Cantor "{nome}" excluído.', { nome: singer.name }),
        (s) => ({
          ...s,
          singers: s.singers.filter((x) => x.id !== id),
          songs: s.songs.map((x) => (x.singerId === id ? { ...x, singerId: null } : x))
        })
      );
    }
  };
}
