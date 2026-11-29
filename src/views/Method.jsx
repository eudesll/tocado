/* Method.jsx — Como funciona: o método por trás dos ensaios (prática espaçada com FSRS). */
export function Method() {
  return (
    <div className="prose">
      <a className="back-link" href="#/ensaios">
        ← Voltar aos ensaios
      </a>
      <div className="panel">
        <p>
          Escolha uma música, toque e cante trecho a trecho e diga como cada um saiu: <strong>1</strong> não saiu, <strong>2</strong> com
          tropeços, <strong>3</strong> saiu bem, <strong>4</strong> fluente. O app usa o algoritmo <strong>FSRS</strong> para marcar o
          próximo ensaio no dia em que a chance de a música sair bem cai para 90%.
        </p>
        <p className="muted small">Ensaios pendentes aparecem com o selo “ensaiar” no repertório e no contador da aba Ensaios.</p>
      </div>
      <div className="callout">
        <strong>Síntese:</strong> o app combina <em>prática espaçada</em> (quando ensaiar) com <em>prática deliberada</em> (o que ensaiar
        dentro do ensaio). A primeira mantém a música pronta com o menor número de ensaios; a segunda melhora a execução.
      </div>
      <h2 className="sr-only">Fundamentos do método</h2>
      <div className="method-grid">
        <div className="panel">
          <h3>1. Prática distribuída</h3>
          <p>
            Habilidades motoras, como tocar e cantar uma música, se firmam melhor com ensaios espalhados no tempo do que com o mesmo tempo
            concentrado num dia só. Entre um ensaio e outro, o cérebro consolida o que foi praticado.
          </p>
          <p>No app: cada música ganha um intervalo que cresce enquanto ela sai bem e encurta quando ela tropeça.</p>
        </div>
        <div className="panel">
          <h3>2. Prática deliberada — Ericsson</h3>
          <p>
            Repetir não basta: o progresso vem de focar nos pontos fracos, trabalhar um pouco além da zona de conforto e ter um retorno
            claro sobre cada tentativa.
          </p>
          <p>No app: trechos por música, nota por trecho e a lista do que precisa de atenção ao fim do ensaio.</p>
        </div>
        <div className="panel">
          <h3>3. FSRS — estabilidade e dificuldade</h3>
          <p>
            Cada música tem uma <strong>estabilidade</strong> (quantos dias ela aguenta sem ensaio e ainda tem 90% de chance de sair bem) e
            uma <strong>dificuldade</strong> de 1 a 10. A cada ensaio, a nota e o tempo desde o último ajustam os dois.
          </p>
          <div className="callout">
            chance de sair bem = (1 + f · dias ÷ estabilidade)<sup>−d</sup>
            <br />
            <span className="small">f e d são constantes do FSRS-6; com dias = estabilidade, a chance é 90%.</span>
          </div>
          <p>Ensaiar quando a música já estava escapando rende mais estabilidade do que ensaiar quando ela estava fresca.</p>
        </div>
        <div className="panel">
          <h3>4. A nota é sobre a execução</h3>
          <p>
            A pergunta é “como saiu?”: afinação, andamento, passagens, segurança. Um trecho que não saiu limita a música a “com tropeços” —
            ela volta mais cedo, sem perder o que já estava firme.
          </p>
          <p>No app: o afinador e a letra ficam à mão no ensaio para você trabalhar o trecho, não para testar a memória.</p>
        </div>
      </div>
      <h2 className="section-title">Exemplo com números</h2>
      <div className="panel">
        <p>Uma música nova, ensaiada sempre no dia marcado:</p>
        <p>
          1º ensaio, saiu bem → estabilidade <strong>2,3 dias</strong>, próximo em <strong>2 dias</strong>
          <br />
          2º ensaio, saiu bem → estabilidade <strong>11 dias</strong>, próximo em <strong>11 dias</strong>
          <br />
          3º ensaio, com tropeços → estabilidade <strong>32 dias</strong>, mas a dificuldade sobe de 2,1 para 4,8
          <br />
          4º ensaio, não saiu → estabilidade cai para <strong>2,4 dias</strong>, próximo <strong>amanhã</strong>
          <br />
          5º ensaio, saiu bem → próximo em <strong>4 dias</strong>
          <br />
          6º ensaio, fluente → próximo em <strong>13 dias</strong>
        </p>
        <p className="muted small">
          Assim o app traz de volta o que está escapando e afasta o que já está firme — e você ensaia menos vezes para manter o repertório
          pronto.
        </p>
      </div>
      <div className="callout callout-accent">
        <strong>Por que FSRS e não SM-2?</strong> O SM-2 usa regras fixas (1 dia, 6 dias, depois multiplica por um fator) e ignora se você
        ensaiou atrasado. O FSRS estima a chance de a música sair bem a partir do histórico e leva o atraso em conta; seus parâmetros foram
        ajustados em cerca de 350 milhões de revisões de 10 mil pessoas.
      </div>
    </div>
  );
}
