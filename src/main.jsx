/* main.jsx — Ponto de entrada. */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { installGlobalHandlers } from './lib/errorLog.js';
import { ready } from './i18n/index.ts';
import './styles/index.css';

installGlobalHandlers();

// Espera o catálogo do idioma (se não for português) antes da primeira pintura.
ready.finally(() =>
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
);
