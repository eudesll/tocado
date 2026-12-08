/* =========================================================================
 * Modal.jsx — Janelas do app.
 *   - spot: cadastro em tela cheia, "no holofote" (música, cantor, setlist).
 *   - drawer: gaveta lateral para tarefas menores (vídeos, confirmações).
 * Foco preso dentro da janela, Esc fecha, o foco volta para quem abriu.
 * ========================================================================= */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';

import { t, tx } from '../i18n/index.ts';
const ModalContext = createContext(null);

// Saída pelo mesmo caminho da entrada, mais curta (180 ms). Nos testes e com
// "reduzir movimento" a janela some na hora.
const EXIT_MS = 180;
const instantExit = () =>
  import.meta.env.MODE === 'test' ||
  (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

export function ModalProvider({ children }) {
  const [content, setContent] = useState(null);
  const [closing, setClosing] = useState(false);
  const timer = useRef(null);
  const close = useCallback(() => {
    clearTimeout(timer.current);
    if (instantExit()) {
      setContent(null);
      return;
    }
    setClosing(true);
    timer.current = setTimeout(() => {
      setContent(null);
      setClosing(false);
    }, EXIT_MS);
  }, []);
  const open = useCallback((node) => {
    clearTimeout(timer.current);
    setClosing(false);
    setContent(node);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const value = useMemo(() => ({ open, close, isOpen: !!content && !closing }), [open, close, content, closing]);

  useEffect(() => {
    document.body.classList.toggle('modal-open', !!content);
  }, [content]);

  return (
    <ModalContext.Provider value={value}>
      {children}
      {content && (
        <div className="modal-layer" data-closing={closing ? '' : undefined}>
          {content}
        </div>
      )}
    </ModalContext.Provider>
  );
}

export function useModal() {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error('useModal fora do ModalProvider');
  return ctx;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ModalShell({
  title,
  hint,
  spot,
  onSubmit,
  submitLabel = t('Salvar'),
  submitDisabled,
  submitBusy,
  hideSubmit,
  cancelLabel = t('Cancelar'),
  children,
  footerExtra,
  danger
}) {
  const { close } = useModal();
  const box = useRef(null);
  const opener = useRef(typeof document !== 'undefined' ? document.activeElement : null);

  useEffect(() => {
    const first =
      box.current &&
      (box.current.querySelector('[data-autofocus]') || box.current.querySelector('input:not([type="hidden"]), select, textarea'));
    const t = setTimeout(() => (first || box.current) && (first || box.current).focus(), 30);
    const back = opener.current;
    return () => {
      clearTimeout(t);
      if (back && document.contains(back) && back.focus) back.focus();
    };
  }, []);

  // Esc fecha mesmo antes de o foco entrar na janela (ele chega ~30 ms depois).
  // Dentro da janela, o onKeyDown abaixo trata primeiro e marca o evento.
  useEffect(() => {
    const onDocKey = (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener('keydown', onDocKey);
    return () => document.removeEventListener('keydown', onDocKey);
  }, [close]);

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== 'Tab' || !box.current) return;
    const items = Array.from(box.current.querySelectorAll(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null || el === document.activeElement
    );
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (onSubmit) onSubmit(e);
  };

  return (
    // Clicar fora é só um atalho de mouse: Esc e o botão Fechar são os caminhos acessíveis.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className={'modal-overlay' + (spot ? ' is-spot' : '')}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onKeyDown={onKeyDown}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <div className="modal-header">
          <h2>{title}</h2>
          {hint && <p className="modal-hint">{hint}</p>}
          <button type="button" className="icon-btn modal-close" onClick={close} aria-label={t('Fechar')}>
            <Icon name="close" />
          </button>
        </div>
        <form className="modal-form" onSubmit={submit} noValidate>
          <div className="modal-body">{children}</div>
          <div className="modal-footer">
            {!hideSubmit && (
              <button
                type="submit"
                className={'btn ' + (danger ? 'btn-danger-solid' : 'btn-primary')}
                disabled={submitDisabled || submitBusy}
              >
                {submitBusy || submitLabel}
              </button>
            )}
            <button type="button" className="btn btn-ghost" onClick={close}>
              {cancelLabel}
            </button>
            {footerExtra}
            {spot && (
              <span className="modal-keys" aria-hidden="true">
                {tx('{enter} salva · {esc} fecha', { enter: <kbd key="e">Enter</kbd>, esc: <kbd key="x">Esc</kbd> })}
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

/** Confirmação para ações realmente irreversíveis (as demais usam "Desfazer"). */
export function ConfirmDialog({ title, message, confirmLabel, onConfirm, danger }) {
  const { close } = useModal();
  return (
    <ModalShell
      title={title}
      submitLabel={confirmLabel}
      danger={danger}
      onSubmit={() => {
        close();
        onConfirm();
      }}
    >
      <div className="confirm-text">{message}</div>
    </ModalShell>
  );
}
