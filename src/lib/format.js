/* format.js — Datas, durações e rótulos de ensaio no idioma escolhido. */
import { MS_PER_DAY, todayIndex, formatInterval } from './srs.ts';
import { localeTag } from '../i18n/index.ts';

import { t } from '../i18n/index.ts';
export function formatDuration(min) {
  const total = Math.round(Number(min) * 60);
  if (!Number.isFinite(total) || total <= 0) return '';
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(localeTag(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Dia (índice SM-2) como data longa: "29 de nov. de 2026". */
export function formatDay(day) {
  if (day == null) return '—';
  return new Date(day * MS_PER_DAY).toLocaleDateString(localeTag(), {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

/** Dia como data curta: "29 nov". */
export function formatDayShort(day) {
  return new Date(day * MS_PER_DAY)
    .toLocaleDateString(localeTag(), { timeZone: 'UTC', day: 'numeric', month: 'short' })
    .replace('.', '')
    .replace(' de ', ' ');
}

export const daysUntil = (day) => day - todayIndex();

export function dueLabel(card) {
  const diff = daysUntil(card.due);
  if (diff < 0) {
    const late = Math.abs(diff);
    if (late === 1) return t('Atrasada há 1 dia');
    if (late <= 7) return t('Atrasada há {n} dias', { n: late });
    // Depois de uma semana, a data diz mais que "400d".
    const since = new Date(card.due * MS_PER_DAY);
    const sameYear = since.getUTCFullYear() === new Date().getUTCFullYear();
    return t('Atrasada desde {data}', {
      data: since
        .toLocaleDateString(
          localeTag(),
          sameYear ? { timeZone: 'UTC', day: 'numeric', month: 'short' } : { timeZone: 'UTC', month: 'short', year: 'numeric' }
        )
        .replace('.', '')
    });
  }
  if (diff === 0) return t('Para hoje');
  return t('Em {intervalo}', { intervalo: formatInterval(diff) });
}

export function todayLabel() {
  const txt = new Date().toLocaleDateString(localeTag(), { weekday: 'long', day: 'numeric', month: 'long' });
  return txt.charAt(0).toUpperCase() + txt.slice(1);
}

export function formatBytes(n) {
  if (n < 1024) return n + ' B';
  const fmt = (v, d) => v.toLocaleString(localeTag(), { minimumFractionDigits: d, maximumFractionDigits: d });
  if (n < 1024 * 1024) return fmt(n / 1024, 1) + ' KB';
  if (n < 1024 * 1024 * 1024) return fmt(n / (1024 * 1024), 2) + ' MB';
  return fmt(n / (1024 * 1024 * 1024), 2) + ' GB';
}
