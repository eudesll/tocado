/* =========================================================================
 * types.ts — Tipos do domínio do Tocadô.
 *
 * Primeira etapa da migração para TypeScript: o núcleo de dados (agendamento,
 * validação e armazenamento) já é tipado; as telas continuam em JSX e usam
 * estes módulos normalmente.
 * ========================================================================= */

/** Índice do dia do calendário local (dias desde 1970-01-01, ancorado em UTC). */
export type DayIndex = number;

/** Nota de um ensaio: 1 não saiu · 2 com tropeços · 3 saiu bem · 4 fluente. */
export type Grade = 1 | 2 | 3 | 4;

/** Uma linha do histórico de um cartão. */
export interface HistoryEntry {
  day: DayIndex;
  grade: number;
  interval: number;
  stability: number;
  difficulty: number;
  /** Chance de sair bem no momento do ensaio (null no primeiro). */
  r: number | null;
}

/** Cartão de agendamento FSRS (de uma música ou de um trecho). */
export interface Card {
  songId: string | null;
  stability: number;
  difficulty: number;
  interval: number;
  reps: number;
  lapses: number;
  due: DayIndex;
  lastReview: DayIndex | null;
  history: HistoryEntry[];
}

export interface Section {
  id: string;
  name: string;
  /** Última avaliação na escala 1–5 usada nas listas (3 = sem avaliação). */
  confidence: number;
  /** Agendamento próprio do trecho, criado no primeiro ensaio dele. */
  card?: Card;
}

export interface Video {
  id: string;
  url: string;
  thumb: string;
  title: string;
  channel: string;
}

export interface Song {
  id: string;
  title: string;
  singerId: string | null;
  genre: string;
  difficulty: number;
  /** Duração em minutos (decimal). */
  duration: number | null;
  key: string;
  keyName: string;
  keySource: string;
  keyConfidence: number | null;
  keyMatch: string;
  keyAlt: string;
  lyrics: string;
  lyricsSource: string;
  lyricsMatch: string;
  notes: string;
  sections: Section[];
  youtubeVideos: Video[];
  youtubeSearchUrl: string;
  createdAt: string;
  card: Card | null;
  keyPending: boolean;
  lyricsPending: boolean;
}

export interface Singer {
  id: string;
  name: string;
  genre: string;
  notes: string;
  photo: string | null;
  photoUrl: string | null;
  photoSource: string | null;
  photoMissing: boolean;
  photoPending: boolean;
  photoUpdatedAt: string | null;
}

export interface SessionRating {
  id: string;
  name: string;
  grade: number;
}

export interface Session {
  id: string;
  songId: string | null;
  songTitle: string;
  sectionId: string | null;
  sectionName: string;
  day: DayIndex;
  date: string;
  grade: number;
  avgGrade: number;
  ratings: SessionRating[];
  prevInterval: number;
  newInterval: number;
}

export interface Setlist {
  id: string;
  name: string;
  songIds: string[];
  createdAt: string;
}

export interface State {
  version: number;
  singers: Singer[];
  songs: Song[];
  sessions: Session[];
  setlists: Setlist[];
  createdAt: string;
}

export type SanitizeResult = { ok: true; state: State; warnings: string[] } | { ok: false; error: string };
