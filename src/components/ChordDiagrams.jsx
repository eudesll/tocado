/* ChordDiagrams.jsx — Braço do violão e teclado para o dicionário de acordes (SVG). */
import { TUNING } from '../lib/chords.js';

import { t } from '../i18n/index.ts';
const STRING_LABEL = ['6ª', '5ª', '4ª', '3ª', '2ª', '1ª'];

/** Diagrama de uma posição no violão: 6ª corda à esquerda, como nas revistas de cifra. */
export function GuitarDiagram({ voicing, rootPc, symbol }) {
  const { frets, barre } = voicing;
  const fretted = frets.filter((f) => f > 0);
  const maxF = fretted.length ? Math.max(...fretted) : 0;
  const minF = fretted.length ? Math.min(...fretted) : 0;
  const open = frets.includes(0) || maxF <= 4;
  const start = open ? 1 : minF;
  const rows = Math.max(4, maxF - start + 1);
  const W = 132;
  const left = 26;
  const right = 14;
  const top = 26;
  const rowH = 24;
  const gap = (W - left - right) / 5;
  const x = (s) => left + s * gap;
  const y = (f) => top + (f - start + 0.5) * rowH;
  const H = top + rows * rowH + 12;
  const words = frets
    .map((f, s) =>
      f < 0
        ? t('{corda} corda abafada', { corda: STRING_LABEL[s] })
        : f === 0
          ? t('{corda} corda solta', { corda: STRING_LABEL[s] })
          : t('{corda} corda casa {casa}', { corda: STRING_LABEL[s], casa: f })
    )
    .join(', ');

  return (
    <svg
      className="gdiagram"
      viewBox={'0 0 ' + W + ' ' + H}
      role="img"
      aria-label={symbol + ': ' + words + (barre ? ', ' + t('pestana na casa {casa}', { casa: barre.fret }) : '')}
    >
      {/* Pestana fixa (traste zero) ou número da casa inicial */}
      {open ? (
        <rect x={x(0) - 1} y={top - 4} width={x(5) - x(0) + 2} height="4" rx="1" className="g-nut" />
      ) : (
        <text x={left - 10} y={y(start) + 4} className="g-fretnum" textAnchor="end">
          {start}ª
        </text>
      )}
      {Array.from({ length: rows + 1 }, (_, r) => (
        <line key={'f' + r} x1={x(0)} x2={x(5)} y1={top + r * rowH} y2={top + r * rowH} className="g-fret" />
      ))}
      {frets.map((_, s) => (
        <line key={'s' + s} x1={x(s)} x2={x(s)} y1={top} y2={top + rows * rowH} className="g-string" />
      ))}
      {frets.map((f, s) =>
        f > 0 ? null : (
          <text key={'m' + s} x={x(s)} y={top - 10} textAnchor="middle" className={f < 0 ? 'g-mute' : 'g-open'}>
            {f < 0 ? '×' : '○'}
          </text>
        )
      )}
      {barre && (
        <rect x={x(barre.from) - 8} y={y(barre.fret) - 8} width={x(barre.to) - x(barre.from) + 16} height="16" rx="8" className="g-barre" />
      )}
      {frets.map((f, s) => {
        if (f <= 0) return null;
        if (barre && f === barre.fret && s >= barre.from && s <= barre.to) return null;
        const isRoot = (TUNING[s] + f) % 12 === rootPc;
        return <circle key={'d' + s} cx={x(s)} cy={y(f)} r="7.5" className={isRoot ? 'g-dot g-root' : 'g-dot'} />;
      })}
    </svg>
  );
}

const WHITE = [0, 2, 4, 5, 7, 9, 11];
const BLACK_AFTER = { 0: 1, 2: 3, 5: 6, 7: 8, 9: 10 }; // tecla branca → preta à direita

/** Teclado com as notas do acorde em posição fechada, a partir do Dó central. */
export function PianoDiagram({ midis, rootPc, labels }) {
  const lo = 60;
  const hi = Math.max(83, Math.ceil((Math.max(...midis) + 1 - 60) / 12) * 12 + 59);
  const whites = [];
  for (let m = lo; m <= hi; m++) if (WHITE.includes(m % 12)) whites.push(m);
  const ww = 22;
  const W = whites.length * ww + 2;
  const H = 96;
  const on = new Set(midis);
  const label = (m) => (labels && labels[m]) || '';
  return (
    <svg
      className="piano"
      viewBox={'0 0 ' + W + ' ' + (H + 20)}
      role="img"
      aria-label={t('Teclado com as notas {notas}', { notas: midis.map(label).join(', ') })}
    >
      {whites.map((m, i) => (
        <g key={m}>
          <rect
            x={1 + i * ww}
            y="1"
            width={ww - 1}
            height={H}
            rx="3"
            className={'p-white' + (on.has(m) ? (m % 12 === rootPc ? ' p-root' : ' p-on') : '')}
          />
          {on.has(m) && (
            <text x={1 + i * ww + ww / 2 - 0.5} y={H - 8} textAnchor="middle" className="p-label">
              {label(m)}
            </text>
          )}
        </g>
      ))}
      {whites.map((m, i) => {
        const b = BLACK_AFTER[m % 12];
        if (b == null || m + 1 > hi) return null;
        const bm = m + 1;
        return (
          <g key={'b' + bm}>
            <rect
              x={1 + i * ww + ww * 0.66}
              y="1"
              width={ww * 0.68}
              height={H * 0.6}
              rx="2.5"
              className={'p-black' + (on.has(bm) ? (bm % 12 === rootPc ? ' p-root' : ' p-on') : '')}
            />
            {on.has(bm) && (
              <text x={1 + i * ww + ww} y={H + 15} textAnchor="middle" className="p-label p-label-out">
                {label(bm)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
