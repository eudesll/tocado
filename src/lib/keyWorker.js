/* keyWorker.js — Calcula o cromagrama fora da thread da interface. */
import { chroma } from './keyAnalysis.js';

self.onmessage = (e) => {
  const { id, samples, sampleRate } = e.data;
  try {
    self.postMessage({ id, result: chroma(samples, sampleRate) });
  } catch (err) {
    self.postMessage({ id, error: err.message });
  }
};
