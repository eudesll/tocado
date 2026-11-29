/* =========================================================================
 * keyAnalysis.js — Análise de áudio para estimar o tom (sem rede, sem DOM).
 * Roda dentro de um Web Worker (keyWorker.js) para não travar a interface,
 * e também direto no navegador/testes quando não há Worker.
 * ========================================================================= */
export const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const NAMES_PT = ['Dó', 'Dó#', 'Ré', 'Ré#', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Lá#', 'Si'];

/* ---------------------------------------------------------------------------
 * Cromagrama por FFT
 * Janela de 16384 amostras (~2,7 Hz por faixa a 44,1 kHz): resolução suficiente
 * para separar semitons já na região grave. Cada faixa do espectro entre 55 Hz
 * e 2 kHz vai para a nota mais próxima (só se estiver a menos de 0,4 semitom),
 * com compressão logarítmica para o baixo e a bateria não dominarem.
 * ------------------------------------------------------------------------- */
const FFT_SIZE = 16384;

function fftMagnitudes(re) {
  const n = re.length;
  const im = new Float64Array(n);
  // Reordenação por bits invertidos.
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const t = re[i];
      re[i] = re[j];
      re[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k + len / 2];
        const ai = im[i + k + len / 2];
        const tr = ar * cr - ai * ci;
        const ti = ar * ci + ai * cr;
        re[i + k + len / 2] = re[i + k] - tr;
        im[i + k + len / 2] = im[i + k] - ti;
        re[i + k] += tr;
        im[i + k] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
  const mags = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) mags[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]);
  return mags;
}

/**
 * Cromagrama por saliência harmônica: cada nota candidata (Dó2 a Si6) soma a
 * energia dos seus 5 primeiros harmônicos (com peso decrescente). Assim o 3º
 * harmônico — que soa na quinta — reforça a nota que o gerou em vez de inflar
 * a quinta, o erro mais comum da versão anterior. Normalizado 0–1.
 */
export function chroma(samples, sampleRate) {
  const bins = new Array(12).fill(0);
  if (samples.length < FFT_SIZE) return bins;
  const window = new Float64Array(FFT_SIZE);
  for (let i = 0; i < FFT_SIZE; i++) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1));
  const binOf = (f) => (f * FFT_SIZE) / sampleRate;
  const nyquistBin = FFT_SIZE / 2 - 1;
  // Para cada nota, as faixas (de-até) de cada harmônico, ±0,3 semitom.
  const notes = [];
  for (let m = 36; m <= 95; m++) {
    const f0 = 440 * Math.pow(2, (m - 69) / 12);
    const harmonics = [];
    for (let h = 1; h <= 5; h++) {
      const lo = Math.max(1, Math.floor(binOf(h * f0 * Math.pow(2, -0.3 / 12))));
      const hi = Math.min(nyquistBin, Math.ceil(binOf(h * f0 * Math.pow(2, 0.3 / 12))));
      if (lo <= hi && h * f0 < 5000) harmonics.push([lo, hi, Math.pow(0.8, h - 1)]);
    }
    notes.push({ pc: m % 12, harmonics });
  }
  const hop = FFT_SIZE / 2;
  for (let start = 0; start + FFT_SIZE <= samples.length; start += hop) {
    const frame = new Float64Array(FFT_SIZE);
    for (let i = 0; i < FFT_SIZE; i++) frame[i] = samples[start + i] * window[i];
    const mags = fftMagnitudes(frame);
    const sal = notes.map((n) =>
      n.harmonics.reduce((sum, [lo, hi, w]) => {
        let peak = 0;
        for (let k = lo; k <= hi; k++) if (mags[k] > peak) peak = mags[k];
        return sum + w * peak;
      }, 0)
    );
    const local = new Array(12).fill(0);
    // Só picos locais contam: vazamento de uma nota para a vizinha não vira nota.
    sal.forEach((v, i) => {
      if ((i > 0 && sal[i - 1] > v) || (i < sal.length - 1 && sal[i + 1] > v)) return;
      local[notes[i].pc] += Math.log1p(v);
    });
    // Cada trecho pesa igual: um refrão alto não apaga o resto.
    const max = Math.max(...local);
    if (max > 0) for (let p = 0; p < 12; p++) bins[p] += local[p] / max;
  }
  const max = Math.max(...bins) || 1;
  return bins.map((v) => v / max);
}

function correlation(a, b) {
  const n = a.length;
  const ma = a.reduce((s, v) => s + v, 0) / n;
  const mb = b.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

// Três perfis de tom consagrados; a média é mais estável que qualquer um sozinho.
const PROFILES = [
  // Krumhansl-Kessler
  [
    [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
    [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
  ],
  // Temperley (Kostka-Payne)
  [
    [0.748, 0.06, 0.488, 0.082, 0.67, 0.46, 0.096, 0.715, 0.104, 0.366, 0.057, 0.4],
    [0.712, 0.084, 0.474, 0.618, 0.049, 0.46, 0.105, 0.747, 0.404, 0.067, 0.133, 0.33]
  ],
  // Albrecht-Shanahan
  [
    [0.238, 0.006, 0.111, 0.006, 0.137, 0.094, 0.016, 0.214, 0.009, 0.08, 0.008, 0.081],
    [0.22, 0.006, 0.104, 0.123, 0.019, 0.103, 0.012, 0.214, 0.062, 0.022, 0.061, 0.052]
  ]
];

/**
 * Correlação (Pearson) do cromagrama com os perfis de tom nos 24 tons.
 * A confiança combina a força da melhor correlação com a distância para a
 * segunda colocada (que não seja a relativa, que soa parecida por natureza).
 */
// Abaixo desta diferença de correlação, maior e relativa menor estão empatados
// na prática (mesmas notas): mostramos as duas leituras.
const RELATIVE_TIE = 0.06;

const keyOf = (pc, mode) => ({
  key: NAMES[pc] + (mode === 'minor' ? 'm' : ''),
  keyName: NAMES_PT[pc] + (mode === 'minor' ? ' menor' : ' maior')
});

export function estimateKey(c) {
  const scores = [];
  for (let tonic = 0; tonic < 12; tonic++) {
    ['major', 'minor'].forEach((mode, m) => {
      const rotated = c.map((_, i) => c[(i + tonic) % 12]); // energia do grau i a partir da tônica
      const score = PROFILES.reduce((sum, pair) => sum + correlation(rotated, pair[m]), 0) / PROFILES.length;
      scores.push({ pc: tonic, mode, score });
    });
  }
  scores.sort((x, y) => y.score - x.score);
  const best = scores[0];
  const relativePc = best.mode === 'major' ? (best.pc + 9) % 12 : (best.pc + 3) % 12;
  const relative = scores.find((sc) => sc.pc === relativePc && sc.mode !== best.mode);
  const rival = scores.find((sc) => sc !== best && sc !== relative) || scores[1];
  const margin = Math.max(0, best.score - rival.score);
  const confidence = Math.max(0, Math.min(1, Math.max(0, best.score) * 0.6 + Math.min(1, margin * 6) * 0.4));
  const tie = relative && best.score - relative.score < RELATIVE_TIE;
  // Empate com a relativa: no máximo confiança média.
  const finalConfidence = tie ? Math.min(confidence, 0.6) : confidence;
  return {
    ...keyOf(best.pc, best.mode),
    // Leitura alternativa quando a relativa empata (ex.: Ré maior × Si menor).
    alternative: tie ? keyOf(relative.pc, relative.mode) : null,
    relativeGap: relative ? Math.round((best.score - relative.score) * 1000) / 1000 : null,
    confidence: Math.round(finalConfidence * 100) / 100
  };
}
