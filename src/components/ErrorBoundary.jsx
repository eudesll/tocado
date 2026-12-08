/* ErrorBoundary.jsx — Se uma tela quebrar, mostra um aviso em vez de uma
 * página em branco, registra o erro no diagnóstico e oferece saídas. */
import { Component } from 'react';
import { logError } from '../lib/errorLog.js';

import { t } from '../i18n/index.ts';
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    logError(
      'tela',
      error && error.message,
      ((error && error.stack) || '') + (info && info.componentStack ? '\n' + info.componentStack : '')
    );
  }

  componentDidUpdate(prev) {
    // Trocar de tela limpa o erro: a próxima pode funcionar.
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="crash" role="alert">
        <h2>{t('Algo deu errado nesta tela.')}</h2>
        <p className="muted">{t('Seus dados continuam salvos. O erro foi anotado em Ajustes → Diagnóstico, de onde dá para copiá-lo.')}</p>
        <div className="actions-row">
          <a className="btn btn-primary" href="#/">
            {t('Voltar para Hoje')}
          </a>
          <a className="btn btn-line" href="#/ajustes">
            {t('Abrir o diagnóstico')}
          </a>
          <button type="button" className="btn btn-ghost" onClick={() => this.setState({ error: null })}>
            {t('Tentar de novo')}
          </button>
        </div>
      </section>
    );
  }
}
