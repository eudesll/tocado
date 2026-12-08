/* =========================================================================
 * useVirtualGrid.js — Desenha só as linhas visíveis de uma grade grande.
 *
 * Com repertórios de centenas de músicas, montar todas as capas deixa a tela
 * pesada. Acima do limite, a grade mede uma linha (colunas vêm do próprio CSS
 * da grade), calcula quais linhas estão na janela e deixa espaço vazio em cima
 * e embaixo do tamanho certo, para a rolagem continuar natural.
 * Abaixo do limite, renderiza tudo — nada muda para repertórios pequenos.
 * ========================================================================= */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export const VIRTUAL_THRESHOLD = 200;
const OVERSCAN_ROWS = 3;
const FIRST_PAINT = 48; // itens na primeira pintura, antes de medir

export function useVirtualGrid(count, { threshold = VIRTUAL_THRESHOLD } = {}) {
  const ref = useRef(null);
  const enabled = count > threshold;
  const [range, setRange] = useState({ start: 0, end: Math.min(count, FIRST_PAINT), padTop: 0, padBottom: 0 });
  const frame = useRef(0);

  const measure = useCallback(() => {
    const grid = ref.current;
    if (!grid || !enabled) return;
    const cs = getComputedStyle(grid);
    const cols = Math.max(1, cs.gridTemplateColumns.split(' ').filter(Boolean).length);
    const gap = parseFloat(cs.rowGap) || 0;
    const first = grid.querySelector(':scope > *:not([data-spacer])');
    const rowH = first ? first.getBoundingClientRect().height : 0;
    if (!rowH) return;
    const stride = rowH + gap;
    const totalRows = Math.ceil(count / cols);
    const top = grid.getBoundingClientRect().top + parseFloat(cs.paddingTop || 0) - (range.padTop || 0);
    const viewH = window.innerHeight || document.documentElement.clientHeight;
    const firstRow = Math.max(0, Math.floor(-top / stride) - OVERSCAN_ROWS);
    const lastRow = Math.min(totalRows, Math.ceil((viewH - top) / stride) + OVERSCAN_ROWS);
    const next = {
      start: firstRow * cols,
      end: Math.min(count, Math.max(lastRow, firstRow + 1) * cols),
      padTop: firstRow * stride,
      padBottom: Math.max(0, (totalRows - Math.max(lastRow, firstRow + 1)) * stride)
    };
    setRange((cur) =>
      cur.start === next.start && cur.end === next.end && cur.padTop === next.padTop && cur.padBottom === next.padBottom ? cur : next
    );
  }, [count, enabled, range.padTop]);

  useLayoutEffect(() => {
    if (!enabled) return;
    measure();
  }, [enabled, measure]);

  useEffect(() => {
    if (!enabled) return undefined;
    const onScroll = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(measure);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame.current);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [enabled, measure]);

  if (!enabled) return { ref, enabled, start: 0, end: count, style: undefined };
  return {
    ref,
    enabled,
    start: range.start,
    end: Math.min(range.end, count),
    style: { paddingTop: range.padTop, paddingBottom: range.padBottom }
  };
}
