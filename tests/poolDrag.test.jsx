/* usePoolDrag: arrastar do "Pôr no show" até uma posição (mouse e toque). */
import { test, afterEach, vi } from 'vitest';
import assert from 'node:assert/strict';
import { useRef } from 'react';
import { render, fireEvent, cleanup, act } from '@testing-library/react';
import { usePoolDrag } from '../src/components/usePoolDrag.js';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const ROW = 40; // cada linha da lista ocupa 40 px, a partir do topo 100
function rect(top, height) {
  return { top, bottom: top + height, left: 0, right: 300, width: 300, height, x: 0, y: top, toJSON() {} };
}

function Harness({ onDrop, onTap }) {
  const listRef = useRef(null);
  const zoneRef = useRef(null);
  const { drag, sourceProps } = usePoolDrag({ listRef, zoneRef, onDrop });
  return (
    <div>
      <div ref={zoneRef} data-testid="zone">
        <ol ref={listRef}>
          {['A', 'B', 'C'].map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
      </div>
      <button type="button" data-testid="pill" {...sourceProps('s9', 'Nova', onTap)}>
        Nova
      </button>
      <output data-testid="state">{drag ? drag.songId + '@' + drag.index : 'idle'}</output>
    </div>
  );
}

function setup() {
  const drops = [];
  const taps = [];
  const utils = render(<Harness onDrop={(id, i) => drops.push([id, i])} onTap={() => taps.push(1)} />);
  const zone = utils.getByTestId('zone');
  zone.getBoundingClientRect = () => rect(100, ROW * 3);
  Array.from(zone.querySelectorAll('li')).forEach((li, i) => {
    li.getBoundingClientRect = () => rect(100 + i * ROW, ROW);
  });
  return { ...utils, drops, taps, pill: utils.getByTestId('pill'), state: () => utils.getByTestId('state').textContent };
}

const pe = (type, x, y, extra = {}) =>
  new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0, ...extra });

test('mouse: arrastar além de 6 px até entre B e C solta na posição 2', () => {
  const t = setup();
  act(() => {
    t.pill.dispatchEvent(pe('pointerdown', 150, 400, { pointerType: 'mouse' }));
  });
  act(() => {
    window.dispatchEvent(pe('pointermove', 152, 402, { pointerType: 'mouse' }));
  });
  assert.equal(t.state(), 'idle'); // ainda abaixo do limiar
  act(() => {
    window.dispatchEvent(pe('pointermove', 150, 300, { pointerType: 'mouse' }));
  });
  act(() => {
    window.dispatchEvent(pe('pointermove', 150, 185, { pointerType: 'mouse' }));
  }); // abaixo do meio de B
  assert.equal(t.state(), 's9@2');
  act(() => {
    window.dispatchEvent(pe('pointerup', 150, 185, { pointerType: 'mouse' }));
  });
  assert.deepEqual(t.drops, [['s9', 2]]);
  // O clique que encerra o arrasto não vira "toque" (não põe no fim de novo).
  fireEvent.click(t.pill);
  assert.equal(t.taps.length, 0);
});

test('mouse: soltar fora da lista cancela', () => {
  const t = setup();
  act(() => {
    t.pill.dispatchEvent(pe('pointerdown', 150, 400, { pointerType: 'mouse' }));
  });
  act(() => {
    window.dispatchEvent(pe('pointermove', 600, 600, { pointerType: 'mouse' }));
  });
  assert.equal(t.state(), 's9@null');
  act(() => {
    window.dispatchEvent(pe('pointerup', 600, 600, { pointerType: 'mouse' }));
  });
  assert.deepEqual(t.drops, []);
});

test('toque: segurar 350 ms inicia; deslizar antes disso só rola a página', () => {
  vi.useFakeTimers();
  const t = setup();
  // Deslize rápido: não arrasta.
  act(() => {
    t.pill.dispatchEvent(pe('pointerdown', 150, 400, { pointerType: 'touch' }));
  });
  act(() => {
    window.dispatchEvent(pe('pointermove', 150, 440, { pointerType: 'touch' }));
  });
  act(() => {
    vi.advanceTimersByTime(400);
  });
  assert.equal(t.state(), 'idle');
  act(() => {
    window.dispatchEvent(pe('pointerup', 150, 440, { pointerType: 'touch' }));
  });
  // Segurar e arrastar até o topo: entra na posição 0.
  act(() => {
    t.pill.dispatchEvent(pe('pointerdown', 150, 400, { pointerType: 'touch' }));
  });
  act(() => {
    vi.advanceTimersByTime(360);
  });
  assert.equal(t.state(), 's9@null');
  act(() => {
    window.dispatchEvent(pe('pointermove', 150, 105, { pointerType: 'touch' }));
  });
  assert.equal(t.state(), 's9@0');
  act(() => {
    window.dispatchEvent(pe('pointerup', 150, 105, { pointerType: 'touch' }));
  });
  assert.deepEqual(t.drops, [['s9', 0]]);
});

test('toque simples continua sendo "pôr no show"', () => {
  const t = setup();
  fireEvent.click(t.pill);
  assert.equal(t.taps.length, 1);
});
