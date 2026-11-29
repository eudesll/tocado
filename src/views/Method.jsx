/* Method.jsx — Como funciona: a ciência por trás das revisões. */
export function Method() {
  return (
    <div className="prose">
      <a className="back-link" href="#/ensaios">← Voltar aos ensaios</a>
      <div className="panel">
        <p>Escolha uma música, cante sem consultar a letra e avalie de <strong>0</strong> (esqueci) a <strong>5</strong> (perfeito). O app aplica o algoritmo SM-2 para agendar a próxima revisão no intervalo ideal: quanto melhor a nota, mais tempo até a próxima; se errar, a música volta em 1 dia.</p>
        <p className="muted small">Revisões pendentes aparecem com o selo “revisar” no repertório e no contador da aba Ensaios.</p>
      </div>
      <div className="callout"><strong>Síntese:</strong> o app combina <em>repetição espaçada</em> (quando ensaiar) com <em>prática deliberada</em> (o que ensaiar dentro da sessão). A primeira cuida da retenção de longo prazo; a segunda, da melhoria da execução.</div>
      <div className="method-grid">
        <div className="panel">
          <h3>1. Efeito do espaçamento — Ebbinghaus (1885)</h3>
          <p>A “curva do esquecimento” mostra que memórias novas decaem rápido se não forem revisadas. Revisões distribuídas no tempo geram retenção muito superior a revisões concentradas.</p>
          <p>No app: cada música tem um cartão com um <strong>intervalo</strong> que cresce a cada acerto (1 → 6 → 6 × facilidade dias).</p>
        </div>
        <div className="panel">
          <h3>2. Efeito do teste — Roediger &amp; Karpicke (2006)</h3>
          <p>Recuperar a informação da memória (“testar-se”) é mais eficaz que apenas reler. Cada ensaio é um teste ativo: você canta sem consultar e dá uma nota de 0 a 5.</p>
          <p>No app: a nota alimenta diretamente o agendamento.</p>
        </div>
        <div className="panel">
          <h3>3. Algoritmo SM-2 — Wozniak (SuperMemo)</h3>
          <p>O intervalo é ajustado por um <strong>fator de facilidade</strong> (EF), atualizado pela fórmula:</p>
          <div className="callout">EF′ = EF + [0,1 − (5 − q)(0,08 + (5 − q) · 0,02)]<br /><span className="small">q é a nota de 0 a 5; EF mínimo = 1,3.</span></div>
          <p>Notas ≥ 3 aumentam o intervalo; notas &lt; 3 reiniciam a sequência (lapso) e agendam para amanhã.</p>
        </div>
        <div className="panel">
          <h3>4. Prática deliberada — Ericsson</h3>
          <p>Não basta repetir: é preciso focar nos pontos fracos, trabalhar pouco além da zona de conforto e receber feedback. Dividir a música em trechos e dar nota a cada um mostra o que precisa de atenção.</p>
          <p>No app: trechos por música, nota por trecho e lista de trechos fracos ao final do ensaio.</p>
        </div>
      </div>
      <h2 className="section-title">Exemplo numérico</h2>
      <div className="panel">
        <p>Música nova, EF = 2,5, intervalo = 0:</p>
        <p>1º ensaio (nota 4) → intervalo <strong>1 dia</strong>, EF ≈ 2,50<br />2º ensaio (nota 5) → intervalo <strong>6 dias</strong>, EF ≈ 2,60<br />3º ensaio (nota 4) → intervalo <strong>≈ 16 dias</strong> (6 × 2,60), EF ≈ 2,60<br />4º ensaio (nota 2) → <em>lapso</em>: a sequência zera, intervalo <strong>1 dia</strong>, EF ≈ 2,28</p>
        <p className="muted small">Assim o app revisa o que está sendo esquecido e afasta o que já está consolidado — otimizando o tempo de estudo.</p>
      </div>
      <div className="callout callout-accent"><strong>Por que científico e não aleatório?</strong> Cada decisão (o dia da próxima revisão, o tamanho do intervalo, a penalidade por erro) segue uma regra derivada de modelos empíricos da psicologia cognitiva, usados em softwares como Anki e SuperMemo.</div>
    </div>
  );
}
