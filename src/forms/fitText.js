/* fitText.js — Campo-título do holofote: encolhe a fonte até o texto caber
 * numa linha (um <input> não quebra linha). */
import { useLayoutEffect } from 'react';

export function useFitText(ref, value, min = 26) {
  useLayoutEffect(() => {
    const input = ref.current;
    if (!input) return;
    input.style.fontSize = '';
    let size = parseFloat(getComputedStyle(input).fontSize) || 64;
    let guard = 40;
    while (input.scrollWidth > input.clientWidth + 1 && size > min && guard--) {
      size -= 4;
      input.style.fontSize = size + 'px';
    }
  }, [ref, value, min]);
}
