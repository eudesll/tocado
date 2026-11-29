/* main.jsx — Ponto de entrada. */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { installGlobalHandlers } from './lib/errorLog.js';
import './styles/index.css';

installGlobalHandlers();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
