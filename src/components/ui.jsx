/* ui.jsx — Peças visuais compartilhadas (capas, anéis, dicas, círculo das quintas…). */
import { useMemo } from 'react';
import { Icon } from './Icon.jsx';
import { useStore } from '../state/store.jsx';
import { getSinger, singerPhoto, cardOf, masteryOf, isDueSong, singerName } from '../state/selectors.js';
import { hueOf, plural } from '../lib/text.js';
import { formatDuration, formatDayShort, daysUntil, dueLabel } from '../lib/format.js';
import { CIRCLE_MAJOR, CIRCLE_MINOR, circleIndex, songKeyLabel, keyDisplayName } from '../lib/music.js';
import { safeUrl } from '../lib/sanitize.ts';
import { todayIndex } from '../lib/srs.ts';
import { confidenceLabel } from '../lib/songKey.js';

import { t } from '../i18n/index.ts';
/** Dica discreta: aparece no hover/foco do ícone de informação. */
export function Tip({ children }) {
  return (
    <button type="button" className="tip" aria-label={t('Dica: {texto}', { texto: children })}>
      <Icon name="info" />
      <span className="tip-body" role="tooltip" aria-hidden="true">
        {children}
      </span>
    </button>
  );
}

export function SectionTitle({ children, tip, as: Tag = 'h2' }) {
  return (
    <div className="section-heading">
      <Tag className="section-title">{children}</Tag>
      {tip && <Tip>{tip}</Tip>}
    </div>
  );
}

export function MasteryRing({ value, size = 36 }) {
  const pct = Math.max(0, Math.min(100, Math.round(value || 0)));
  const r = 15;
  const c = 2 * Math.PI * r;
  return (
    <svg className="ring" viewBox="0 0 36 36" width={size} height={size} role="img" aria-label={t('Domínio {pct}%', { pct })}>
      <circle className="ring-bg" cx="18" cy="18" r={r} />
      <circle
        className="ring-fg"
        cx="18"
        cy="18"
        r={r}
        strokeDasharray={c.toFixed(2)}
        strokeDashoffset={(c * (1 - pct / 100)).toFixed(2)}
        transform="rotate(-90 18 18)"
      />
    </svg>
  );
}

/** Cor de capa estável por cantor (ou pela música, se não houver cantor). */
export function useDiscHue(song) {
  const { state } = useStore();
  const singer = song ? getSinger(state, song.singerId) : null;
  return hueOf(singer ? singer.name : song && song.title);
}

/** Capa quadrada: cor do cantor com a foto por cima, quando houver. */
export function DiscArt({ song, className }) {
  const { state } = useStore();
  const singer = getSinger(state, song.singerId);
  const photo = safeUrl(singerPhoto(singer), true);
  return (
    <span
      className={'disc-art' + (className ? ' ' + className : '')}
      style={{ '--h': hueOf(singer ? singer.name : song.title) }}
      aria-hidden="true"
    >
      {photo ? (
        <img src={photo} alt="" loading="lazy" />
      ) : (
        <span className="disc-initial">
          {String(song.title || '?')
            .charAt(0)
            .toUpperCase()}
        </span>
      )}
    </span>
  );
}

export function Avatar({ singer, size = 40 }) {
  const photo = safeUrl(singerPhoto(singer), true);
  const style = { width: size, height: size, '--h': hueOf(singer ? singer.name : '') };
  if (!photo) {
    return (
      <span className="avatar avatar-initial" style={{ ...style, fontSize: Math.round(size * 0.44) }} aria-hidden="true">
        {singer && singer.name ? singer.name.charAt(0).toUpperCase() : '?'}
      </span>
    );
  }
  return <img className="avatar" style={style} src={photo} alt={singer ? t('Foto de {nome}', { nome: singer.name }) : ''} loading="lazy" />;
}

/** Selo de tom: mostra se foi estimado automaticamente e com que confiança. */
export function KeyChip({ song }) {
  if (!song.key) return song.keyPending ? <span className="chip">{t('Buscando tom…')}</span> : null;
  const label = songKeyLabel(song);
  const conf = confidenceLabel(song.keyConfidence);
  const title = [song.keySource && t(song.keySource), song.keyMatch && t('Faixa encontrada: {faixa}', { faixa: song.keyMatch })]
    .filter(Boolean)
    .join(' · ');
  return (
    <span className={'chip' + (conf === 'baixa' ? ' chip-warn' : '')} title={title || undefined}>
      {label}
      {song.keyAlt && <small> {t('ou {tom}', { tom: keyDisplayName(song.keyAlt) || song.keyAlt })}</small>}
      {conf && <small> · {t('estimado, confiança {nivel}', { nivel: t(conf) })}</small>}
    </span>
  );
}

export function DueChip({ song }) {
  const card = cardOf(song);
  const due = isDueSong(song);
  return <span className={'chip' + (due && daysUntil(card.due) < 0 ? ' chip-hot' : '')}>{due ? dueLabel(card) : t('Ensaio em dia')}</span>;
}

/** Capa de música para as grades: abre a ficha (ou o ensaio) e traz ações próprias. */
export function DiscTile({ song, onOpen, openLabel, actions }) {
  const { state } = useStore();
  const singer = getSinger(state, song.singerId);
  const photo = safeUrl(singerPhoto(singer), true);
  const due = isDueSong(song);
  const facts = [song.key, song.duration ? formatDuration(song.duration) : ''].filter(Boolean).join(' · ');
  return (
    <article className="disc-tile" style={{ '--h': hueOf(singer ? singer.name : song.title) }}>
      {photo && <img className="disc-tile-photo" src={photo} alt="" loading="lazy" />}
      <button
        type="button"
        className="disc-tile-open"
        onClick={onOpen}
        aria-label={t(openLabel || 'Abrir ficha de {nome}', { nome: song.title })}
      />
      <div className="disc-tile-top">
        {facts ? <span className="disc-tile-key">{facts}</span> : <span />}
        {due && (
          <span className="disc-due">
            <i aria-hidden="true" />
            ensaiar
          </span>
        )}
      </div>
      <div className="disc-tile-body">
        <h3 title={song.title}>{song.title}</h3>
        <p>{singer ? singer.name : t('Sem cantor')}</p>
        <div className="disc-tile-foot">
          <MasteryRing value={masteryOf(song)} />
          {actions && <div className="disc-tile-acts">{actions}</div>}
        </div>
      </div>
    </article>
  );
}

export function IconButton({ icon, label, onClick, danger, disabled, className }) {
  return (
    <button
      type="button"
      className={'icon-btn' + (danger ? ' danger' : '') + (className ? ' ' + className : '')}
      onClick={onClick}
      title={label}
      aria-label={label}
      disabled={disabled}
    >
      <Icon name={icon} />
    </button>
  );
}

/** Cabeçalho de capa (ficha, ensaio): disco grande e título em cartaz. */
export function DiscHero({ song, eyebrow, chips, actions, headingLevel = 2 }) {
  const { state } = useStore();
  const Tag = 'h' + headingLevel;
  const len = String(song.title || '').length;
  const size = len > 36 ? ' is-xlong' : len > 18 ? ' is-long' : '';
  const mastery = masteryOf(song);
  return (
    <section className="disc-hero">
      <div className="disc-hero-art">
        <DiscArt song={song} className="disc-art-xl" />
      </div>
      <div className="disc-hero-text">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <Tag className={'disc-hero-title' + size} tabIndex={-1} data-autofocus>
          {song.title}
        </Tag>
        <p className="disc-hero-who">{singerName(state, song.singerId) || t('Sem cantor')}</p>
        {chips && <div className="chips">{chips}</div>}
        <div className="disc-hero-foot">
          <span className="disc-hero-ring">
            <MasteryRing value={mastery} size={48} />
            <span>
              <strong>{mastery}%</strong>
              {t('de domínio')}
            </span>
          </span>
          {actions && <div className="disc-hero-acts">{actions}</div>}
        </div>
      </div>
    </section>
  );
}

/** Onda de atividade: uma barra por dia, altura pelo número de atividades. */
export function ActivityWave({ events, days }) {
  const { bars, active } = useMemo(() => {
    const byDay = {};
    events.forEach((e) => {
      (byDay[e.day] = byDay[e.day] || []).push(e.label);
    });
    const today = todayIndex();
    let max = 1;
    let count = 0;
    for (let d = today - days + 1; d <= today; d++) {
      const n = (byDay[d] || []).length;
      if (n) count++;
      max = Math.max(max, n);
    }
    const list = [];
    for (let d = today - days + 1; d <= today; d++) {
      const labels = byDay[d] || [];
      list.push({ day: d, n: labels.length, v: labels.length ? 0.3 + (0.7 * labels.length) / max : 0, labels });
    }
    return { bars: list, active: count };
  }, [events, days]);
  return (
    <section className="wave-section">
      <div className="wave-head">
        <span>{t('Últimos {n} dias', { n: days })}</span>
        <span>{plural(active, 'dia ativo', 'dias ativos')}</span>
      </div>
      <div
        className="wave"
        role="img"
        aria-label={t('Atividade nos últimos {n} dias: {ativos}', { n: days, ativos: plural(active, 'dia ativo', 'dias ativos') })}
      >
        {bars.map((b, i) => (
          <span
            key={b.day}
            className={'wave-bar' + (b.n ? ' on' : '') + (i === bars.length - 1 ? ' today' : '')}
            style={{ '--v': b.v }}
            title={
              formatDayShort(b.day) +
              ' · ' +
              (b.n ? plural(b.n, 'atividade', 'atividades') + '\n' + b.labels.join('\n') : t('sem atividade'))
            }
          />
        ))}
      </div>
    </section>
  );
}

/** Círculo das quintas em SVG, com o tom e a relativa. */
export function CircleOfFifths({ songKey }) {
  const index = circleIndex(songKey);
  const isMinor = !!songKey && /m$/.test(songKey);
  const point = (angle, radius) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return [100 + Math.cos(rad) * radius, 100 + Math.sin(rad) * radius];
  };
  const wedge = (r1, r2, start, end) => {
    const a = point(start, r2);
    const b = point(end, r2);
    const c = point(end, r1);
    const d = point(start, r1);
    return `M${a[0].toFixed(2)} ${a[1].toFixed(2)} A${r2} ${r2} 0 0 1 ${b[0].toFixed(2)} ${b[1].toFixed(2)} L${c[0].toFixed(2)} ${c[1].toFixed(2)} A${r1} ${r1} 0 0 0 ${d[0].toFixed(2)} ${d[1].toFixed(2)} Z`;
  };
  const cells = [];
  for (let i = 0; i < 12; i++) {
    [
      [64, 92, CIRCLE_MAJOR[i], false],
      [32, 62, CIRCLE_MINOR[i], true]
    ].forEach(([r1, r2, label, minorRing]) => {
      const active = index === i && minorRing === isMinor;
      const relative = index === i && minorRing !== isMinor;
      const lp = point(i * 30, (r1 + r2) / 2);
      cells.push(
        <g key={label} className={'cf-cell' + (active ? ' active' : '') + (relative ? ' relative' : '')}>
          <path d={wedge(r1, r2, i * 30 - 15, i * 30 + 15)} />
          <text x={lp[0].toFixed(2)} y={lp[1].toFixed(2)}>
            {label}
          </text>
        </g>
      );
    });
  }
  return (
    <svg
      className="cf-svg"
      viewBox="0 0 200 200"
      role="img"
      aria-label={songKey ? t('Círculo das quintas com o tom {tom} destacado', { tom: songKey }) : t('Círculo das quintas')}
    >
      {cells}
      <circle className="cf-center" cx="100" cy="100" r="30" />
      <text className="cf-center-label" x="100" y="97">
        {songKey || '—'}
      </text>
      <text className="cf-center-caption" x="100" y="112">
        TOM
      </text>
    </svg>
  );
}

export function EmptyState({ icon = 'music', children }) {
  return (
    <div className="empty">
      <span className="empty-mark">
        <Icon name={icon} />
      </span>
      <div>{children}</div>
    </div>
  );
}

export function Stats({ items, label }) {
  return (
    <section className="stats" aria-label={label}>
      {items.map((it) => (
        <div key={it.label}>
          <strong className={it.hot ? 'hot' : undefined}>
            {it.value}
            {it.unit && <small>{it.unit}</small>}
          </strong>
          <span>{it.label}</span>
        </div>
      ))}
    </section>
  );
}

export { formatDayShort };
