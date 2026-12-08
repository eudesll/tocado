/* =========================================================================
 * SortableList.jsx — Lista reordenável por arrasto, com toque ou mouse.
 *
 * O arrasto nativo do HTML (drag and drop) não funciona no celular; aqui
 * usamos Pointer Events: a linha acompanha o dedo 1:1 a partir de onde foi
 * pega, as vizinhas abrem espaço com uma transição curta e a ordem só é
 * gravada ao soltar. Pela alça também dá para mover com ↑ e ↓ no teclado.
 * ========================================================================= */
import { useRef, useState } from 'react';
import { Icon } from './Icon.jsx';

import { t } from '../i18n/index.ts';
export function SortableList({ items, getKey, getLabel, onMove, renderItem, className, listRef: externalRef, dropIndex, freshKey }) {
  const innerRef = useRef(null);
  const listRef = externalRef || innerRef;
  const drag = useRef(null);
  const [view, setView] = useState(null); // { key, dy, target, height }

  const rows = () => Array.from(listRef.current ? listRef.current.children : []);

  const start = (e, key, index) => {
    if (e.button != null && e.button !== 0) return;
    const rowEls = rows();
    const rects = rowEls.map((el) => el.getBoundingClientRect());
    drag.current = {
      key,
      index,
      startY: e.clientY,
      rects,
      pointerId: e.pointerId,
      height: rects[index].height + 8,
      scrollY0: window.scrollY
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {
      /* sem captura */
    }
    setView({ key, dy: 0, target: index, height: rects[index].height + 8 });
  };

  const move = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    e.preventDefault();
    // Rola a página quando o dedo chega perto das bordas.
    const edge = 72;
    if (e.clientY < edge) window.scrollBy(0, -8);
    else if (e.clientY > window.innerHeight - edge) window.scrollBy(0, 8);
    const dy = e.clientY - d.startY + (window.scrollY - d.scrollY0);
    const center = d.rects[d.index].top + d.rects[d.index].height / 2 + dy;
    // Posição final = quantas outras linhas ficaram acima do centro da arrastada.
    let target = 0;
    d.rects.forEach((r, i) => {
      if (i !== d.index && center > r.top + r.height / 2) target++;
    });
    setView({ key: d.key, dy, target, height: d.height });
  };

  const end = (e) => {
    const d = drag.current;
    if (!d || (e && e.pointerId !== d.pointerId)) return;
    drag.current = null;
    const target = view ? view.target : d.index;
    setView(null);
    if (target !== d.index) onMove(d.key, target);
  };

  const onKey = (e, key, index) => {
    if (e.key === 'ArrowUp' && index > 0) {
      e.preventDefault();
      onMove(key, index - 1);
    } else if (e.key === 'ArrowDown' && index < items.length - 1) {
      e.preventDefault();
      onMove(key, index + 1);
    }
  };

  const draggingIndex = view ? items.findIndex((it) => getKey(it) === view.key) : -1;

  return (
    <ol
      className={
        'sortable' + (view ? ' is-sorting' : '') + (dropIndex === items.length ? ' drop-end' : '') + (className ? ' ' + className : '')
      }
      ref={listRef}
    >
      {items.map((item, index) => {
        const key = getKey(item);
        let style;
        let cls = 'sortable-item' + (dropIndex === index ? ' drop-before' : '') + (freshKey != null && freshKey === key ? ' is-fresh' : '');
        if (view) {
          if (key === view.key) {
            cls += ' is-dragging';
            style = { transform: 'translateY(' + view.dy + 'px)' };
          } else if (draggingIndex < view.target && index > draggingIndex && index <= view.target) {
            style = { transform: 'translateY(' + -view.height + 'px)' };
          } else if (draggingIndex > view.target && index < draggingIndex && index >= view.target) {
            style = { transform: 'translateY(' + view.height + 'px)' };
          }
        }
        const handle = (
          <button
            type="button"
            className="sortable-handle"
            aria-label={t('Mover {nome} (arraste ou use ↑ e ↓)', { nome: getLabel(item) })}
            title={t('Arraste para reordenar')}
            onPointerDown={(e) => start(e, key, index)}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
            onKeyDown={(e) => onKey(e, key, index)}
          >
            <Icon name="grip" />
          </button>
        );
        return (
          <li key={key} className={cls} style={style}>
            {renderItem(item, index, handle)}
          </li>
        );
      })}
    </ol>
  );
}
