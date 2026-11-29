/* helpers.js — Utilitários puros usados pelo store e pelas ações. */
import * as SRS from '../lib/srs.ts';

/** Troca o item de id dado pelo resultado de fn(item). */
export const mapById = (list, id, fn) => list.map((item) => (item.id === id ? fn(item) : item));

/** Garante um cartão de agendamento em cada música. */
export const withCards = (state) => ({
  ...state,
  songs: state.songs.map((s) => (s.card ? s : { ...s, card: SRS.newCard(s.id) }))
});
