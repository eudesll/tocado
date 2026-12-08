// Ambiente de testes: jsdom não implementa algumas APIs de navegador usadas pelo app.
if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent() {
      return false;
    }
  });
}
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = function () {};
if (!window.requestAnimationFrame) window.requestAnimationFrame = (fn) => setTimeout(fn, 0);
localStorage.setItem('tocado_idioma', 'pt');
