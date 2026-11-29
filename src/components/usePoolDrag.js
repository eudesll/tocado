/* =========================================================================
 * usePoolDrag.js — Arrastar uma música do "Pôr no show" para uma posição.
 *
 * Mouse: arrasta ao mover mais de 6 px. Toque: segura ~350 ms e arrasta
 * (antes disso o dedo rola a lista normalmente). Um toque simples continua
 * pondo a música no fim. Uma "etiqueta" acompanha o ponteiro e uma linha
 * marca onde a música vai entrar.
 * ========================================================================= */
import { useEffect, useRef, useState } from 'react';

const MOUSE_THRESHOLD = 6;
const TOUCH_HOLD = 350;
const TOUCH_SLOP = 8;

export function usePoolDrag({ listRef, zoneRef, onDrop }) {
  const [drag, setDragState] = useState(null); // { songId, label, x, y, index }
  const current = useRef(null);
  const setDrag = (next) => {
    current.current = next;
    setDragState(next);
  };
  const pending = useRef(null);
  const dragging = useRef(null);
  const justDragged = useRef(false);

  const indexAt = (y) => {
    const list = listRef.current;
    if (!list) return 0;
    const rows = Array.from(list.children);
    let index = 0;
    rows.forEach((row) => {
      const r = row.getBoundingClientRect();
      if (y > r.top + r.height / 2) index++;
    });
    return index;
  };

  const overZone = (x, y) => {
    const zone = zoneRef.current;
    if (!zone) return false;
    const r = zone.getBoundingClientRect();
    return x >= r.left - 24 && x <= r.right + 24 && y >= r.top - 40 && y <= r.bottom + 40;
  };

  const begin = (p, x, y) => {
    dragging.current = p;
    pending.current = null;
    setDrag({ songId: p.songId, label: p.label, x, y, index: overZone(x, y) ? indexAt(y) : null });
  };

  useEffect(() => {
    const move = (e) => {
      const p = pending.current;
      if (p && e.pointerId === p.pointerId) {
        const dist = Math.hypot(e.clientX - p.x, e.clientY - p.y);
        if (p.type === 'mouse' && dist > MOUSE_THRESHOLD) begin(p, e.clientX, e.clientY);
        else if (p.type !== 'mouse' && dist > TOUCH_SLOP) {
          clearTimeout(p.timer);
          pending.current = null;
        }
        return;
      }
      const d = dragging.current;
      if (!d || e.pointerId !== d.pointerId) return;
      e.preventDefault();
      // Perto das bordas, rola a página junto.
      if (e.clientY < 72) window.scrollBy(0, -8);
      else if (e.clientY > window.innerHeight - 72) window.scrollBy(0, 8);
      const cur = current.current;
      if (cur) setDrag({ ...cur, x: e.clientX, y: e.clientY, index: overZone(e.clientX, e.clientY) ? indexAt(e.clientY) : null });
    };
    const up = (e) => {
      const p = pending.current;
      if (p && e.pointerId === p.pointerId) {
        clearTimeout(p.timer);
        pending.current = null;
        return;
      }
      const d = dragging.current;
      if (!d || e.pointerId !== d.pointerId) return;
      dragging.current = null;
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      const cur = current.current;
      setDrag(null);
      if (cur && cur.index != null && e.type === 'pointerup') onDrop(cur.songId, cur.index);
    };
    // Enquanto arrasta no toque, impede a rolagem nativa da página.
    const block = (e) => {
      if (dragging.current) e.preventDefault();
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    document.addEventListener('touchmove', block, { passive: false });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      document.removeEventListener('touchmove', block);
    };
  }); // ouvintes sempre com o onDrop mais recente

  /** Props para cada pílula arrastável. */
  const sourceProps = (songId, label, onTap) => ({
    onPointerDown: (e) => {
      if (e.button != null && e.button !== 0) return;
      const p = { songId, label, pointerId: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY };
      if (e.pointerType !== 'mouse') {
        p.timer = setTimeout(() => {
          if (pending.current === p) {
            if (navigator.vibrate) navigator.vibrate(10);
            begin(p, p.x, p.y);
          }
        }, TOUCH_HOLD);
      }
      pending.current = p;
    },
    onClick: (e) => {
      if (justDragged.current) {
        e.preventDefault();
        return;
      }
      onTap();
    },
    onContextMenu: (e) => {
      if (dragging.current || pending.current) e.preventDefault();
    }
  });

  return { drag, sourceProps };
}
