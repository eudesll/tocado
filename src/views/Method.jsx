/* Method.jsx — Como funciona: o método por trás dos ensaios (prática espaçada com FSRS). */
import { t, tx } from '../i18n/index.ts';

const b = (text, key) => <strong key={key}>{text}</strong>;
const em = (text, key) => <em key={key}>{text}</em>;

/** Uma linha do exemplo numérico: "1º ensaio, saiu bem → …". */
function Step({ text, vars }) {
  return (
    <>
      {tx(text, vars)}
      <br />
    </>
  );
}

export function Method() {
  return (
    <div className="prose">
      <a className="back-link" href="#/ensaios">
        ← {t('Voltar aos ensaios')}
      </a>
      <div className="panel">
        <p>
          {tx(
            'Escolha uma música, toque e cante trecho a trecho e diga como cada um saiu: {1} não saiu, {2} com tropeços, {3} saiu bem, {4} fluente. O app usa o algoritmo {fsrs} para marcar o próximo ensaio no dia em que a chance de a música sair bem cai para 90%.',
            { 1: b('1', 1), 2: b('2', 2), 3: b('3', 3), 4: b('4', 4), fsrs: b('FSRS', 'f') }
          )}
        </p>
        <p className="muted small">{t('Ensaios pendentes aparecem com o selo “ensaiar” no repertório e no contador da aba Ensaios.')}</p>
      </div>
      <div className="callout">
        {tx(
          '{sintese} o app combina {espacada} (quando ensaiar) com {deliberada} (o que ensaiar dentro do ensaio). A primeira mantém a música pronta com o menor número de ensaios; a segunda melhora a execução.',
          { sintese: b(t('Síntese:'), 's'), espacada: em(t('prática espaçada'), 'e'), deliberada: em(t('prática deliberada'), 'd') }
        )}
      </div>
      <h2 className="sr-only">{t('Fundamentos do método')}</h2>
      <div className="method-grid">
        <div className="panel">
          <h3>{t('1. Prática distribuída')}</h3>
          <p>
            {t(
              'Habilidades motoras, como tocar e cantar uma música, se firmam melhor com ensaios espalhados no tempo do que com o mesmo tempo concentrado num dia só. Entre um ensaio e outro, o cérebro consolida o que foi praticado.'
            )}
          </p>
          <p>{t('No app: cada música ganha um intervalo que cresce enquanto ela sai bem e encurta quando ela tropeça.')}</p>
        </div>
        <div className="panel">
          <h3>{t('2. Prática deliberada — Ericsson')}</h3>
          <p>
            {t(
              'Repetir não basta: o progresso vem de focar nos pontos fracos, trabalhar um pouco além da zona de conforto e ter um retorno claro sobre cada tentativa.'
            )}
          </p>
          <p>{t('No app: trechos por música, nota por trecho e a lista do que precisa de atenção ao fim do ensaio.')}</p>
        </div>
        <div className="panel">
          <h3>{t('3. FSRS — estabilidade e dificuldade')}</h3>
          <p>
            {tx(
              'Cada música tem uma {estabilidade} (quantos dias ela aguenta sem ensaio e ainda tem 90% de chance de sair bem) e uma {dificuldade} de 1 a 10. A cada ensaio, a nota e o tempo desde o último ajustam os dois.',
              { estabilidade: b(t('estabilidade'), 'e'), dificuldade: b(t('dificuldade'), 'd') }
            )}
          </p>
          <div className="callout">
            {t('chance de sair bem = (1 + f · dias ÷ estabilidade)')}
            <sup>−d</sup>
            <br />
            <span className="small">{t('f e d são constantes do FSRS-6; com dias = estabilidade, a chance é 90%.')}</span>
          </div>
          <p>{t('Ensaiar quando a música já estava escapando rende mais estabilidade do que ensaiar quando ela estava fresca.')}</p>
        </div>
        <div className="panel">
          <h3>{t('4. A nota é sobre a execução')}</h3>
          <p>
            {t(
              'A pergunta é “como saiu?”: afinação, andamento, passagens, segurança. Um trecho que não saiu limita a música a “com tropeços” — ela volta mais cedo, sem perder o que já estava firme.'
            )}
          </p>
          <p>
            {t(
              'No app: a letra fica à mão no ensaio e o afinador, em Utilitários, para você trabalhar o trecho — não para testar a memória.'
            )}
          </p>
        </div>
      </div>
      <h2 className="section-title">{t('Exemplo com números')}</h2>
      <div className="panel">
        <p>{t('Uma música nova, ensaiada sempre no dia marcado:')}</p>
        <p>
          <Step text="1º ensaio, saiu bem → estabilidade {e}, próximo em {p}" vars={{ e: b(t('2,3 dias'), 'e'), p: b(t('2 dias'), 'p') }} />
          <Step text="2º ensaio, saiu bem → estabilidade {e}, próximo em {p}" vars={{ e: b(t('11 dias'), 'e'), p: b(t('11 dias'), 'p') }} />
          <Step
            text="3º ensaio, com tropeços → estabilidade {e}, mas a dificuldade sobe de 2,1 para 4,8"
            vars={{ e: b(t('32 dias'), 'e') }}
          />
          <Step
            text="4º ensaio, não saiu → estabilidade cai para {e}, próximo {p}"
            vars={{ e: b(t('2,4 dias'), 'e'), p: b(t('amanhã'), 'p') }}
          />
          <Step text="5º ensaio, saiu bem → próximo em {p}" vars={{ p: b(t('4 dias'), 'p') }} />
          <Step text="6º ensaio, fluente → próximo em {p}" vars={{ p: b(t('13 dias'), 'p') }} />
        </p>
        <p className="muted small">
          {t(
            'Assim o app traz de volta o que está escapando e afasta o que já está firme — e você ensaia menos vezes para manter o repertório pronto.'
          )}
        </p>
      </div>
      <div className="callout callout-accent">
        {tx(
          '{titulo} O SM-2 usa regras fixas (1 dia, 6 dias, depois multiplica por um fator) e ignora se você ensaiou atrasado. O FSRS estima a chance de a música sair bem a partir do histórico e leva o atraso em conta; seus parâmetros foram ajustados em cerca de 350 milhões de revisões de 10 mil pessoas.',
          { titulo: b(t('Por que FSRS e não SM-2?'), 't') }
        )}
      </div>
    </div>
  );
}
