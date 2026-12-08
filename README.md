# Tocadô

App web **local-first** para organizar repertório, ensaiar com repetição espaçada e montar
setlists. Os dados ficam no próprio aparelho (IndexedDB), o app funciona offline (PWA) e tem
temas escuro ("palco") e claro ("matinê").

**Publicado:** <https://eudesll.github.io/tocado/>

## Rodar

Requer Node.js 20 ou mais novo.

```bash
npm install
npm run dev       # desenvolvimento em http://localhost:5173
npm test          # testes unitários, de interface e auditoria axe (Vitest)
npm run build     # gera o site em dist/
npm run preview   # serve o build, com o service worker, em http://localhost:4173
```

## Qualidade

```bash
npm run check       # tudo abaixo, menos o Playwright
npm run lint        # ESLint: JS recomendado, React, hooks e acessibilidade (jsx-a11y)
npm run format      # Prettier (JS, JSX, TS e JSON; CSS e Markdown mantêm o estilo compacto)
npm run typecheck   # TypeScript estrito no núcleo de dados (src/lib/*.ts)
npm run test:e2e    # Playwright no Chromium, desktop e celular, contra o build de produção
```

- **Acessibilidade**: o axe-core roda em cada tela nos testes de interface e, no Playwright,
  no navegador real com contraste de cores nos dois temas. As capas usam OKLCH para manter
  o mesmo contraste em todos os tons.
- **Ponta a ponta**: cadastro sem internet, "Onde entra" e arrasto no setlist, ensaio pelo
  teclado, dicionário de acordes, primeira visita sem recarregar e gravação ao fechar a página.
  Os serviços externos ficam bloqueados nesses testes.
- **TypeScript**: migração gradual — `types.ts`, `srs.ts`, `sanitize.ts` e `storage.ts` já são
  tipados; as telas seguem em JSX.
- **Diagnóstico**: erros (inclusive de serviços externos e de telas que quebram) ficam anotados
  só no aparelho, em Ajustes → Diagnóstico, de onde dá para copiá-los num relato.

## Recursos

- **Hoje** — a música mais frágil no holofote, a fila do dia, números do repertório e a onda
  de atividade dos últimos dias.
- **Repertório** — capas no estilo discoteca com a foto do cantor, fileira de cantores para
  filtrar, pílulas de ensaio pendente e gênero, busca (inclusive na letra) e ordenação; aba Cantores.
- **Cadastros no holofote** — música, cantor e setlist em tela cheia: o nome é escrito como vai
  aparecer e a busca automática preenche tom, duração, gênero, letra, foto e biografia. O tom
  estimado mostra a origem e a confiança (alta, média ou baixa), com atalho para corrigir.
- **Setlists** — cada show é um ingresso; toque nas músicas para pô-las na ordem e reordene
  arrastando pela alça (toque ou mouse) ou com ↑ e ↓ no teclado.
- **Ensaios** — agendamento com FSRS-6, nota de 1 a 4 por trecho (não saiu, com tropeços,
  saiu bem, fluente; também pelo teclado), círculo das quintas com o tom e a relativa, letra verso a verso para acompanhar e
  resultado com os trechos que precisam de atenção.
- **Idiomas** — português, inglês e espanhol (Ajustes → Idioma; padrão: o do navegador). O texto
  em português é a própria chave (`t('Nova música')`), os outros idiomas ficam em
  `src/i18n/en.ts` e `es.ts` e só são baixados quando escolhidos; um teste garante que toda
  chave usada no código tem tradução. Nomes de notas seguem o idioma (Dó/Do/C).
- **Primeiros passos** — em Hoje, três etapas (música, trechos, primeiro ensaio) que se marcam
  sozinhas; "Já sei usar" esconde.
- **Repertórios grandes** — acima de 200 músicas, a grade desenha só as capas visíveis.
- **Utilitários** — afinador pelo microfone com Lá de referência (440/220 Hz, ajustável) e
  dicionário de acordes: tônica e tipo ou cifra digitada (F#m7, Bb7M, Am7(b5)…), notas e
  intervalos, posições no violão geradas pelo app (formas abertas e com pestana), teclado e
  som do acorde.
- **Trechos** — cada trecho tem o próprio agendamento FSRS. A fila "Trechos para reforçar"
  põe os mais fracos primeiro, mesmo com a música em dia, e dá para ensaiar um trecho só
  (`#/ensaios/MÚSICA/TRECHO`) sem mudar a data da música inteira.
- **Ficha da música** — capa, trechos com nível de confiança, letra, vídeos do YouTube e agenda.
- **Geral** — paleta de comandos (`Ctrl/⌘ + K`), endereços próprios por tela (o botão Voltar
  funciona), "Desfazer" depois de excluir, aviso de versão nova com botão "Atualizar", backup e
  importação JSON, importação de CSV (`música,cantor`) e sincronização entre abas.

## Estrutura

```
index.html                Entrada do Vite (tema aplicado antes da primeira pintura)
src/main.jsx              Monta o app
src/App.jsx               Casca: rotas, cabeçalho, paleta, atalhos e janelas
src/views/                Telas (Hoje, Repertório, Setlists, Ensaios, Ficha, Método, Ajustes)
src/forms/                Cadastros no holofote (música, cantor, setlist) e vídeos
src/components/           Peças compartilhadas (ícones, capas, lista reordenável, modais…)
src/state/                Estado (store), ações por assunto (actions/), avisos, rotas, tema e atualização
src/lib/                  Domínio sem React: FSRS, validação, IndexedDB (TS), HTTP com cache, acordes, buscas
src/styles/               CSS em uma camada só: tokens, base, casca, telas e cadastros
src/assets/fonts/         Instrument Serif e Instrument Sans (woff2, OFL)
src/sw-template.js        Modelo do service worker (o build gera dist/sw.js)
scripts/precache-plugin.js  Lista os arquivos do build para o cache offline
public/                   Ícones (aba e app instalado) e manifesto do PWA
tests/                    Testes de domínio, de interface e auditoria axe (Vitest)
e2e/                      Testes ponta a ponta (Playwright)
```

## Publicação

Cada push na `main` roda lint, formatação, tipos, testes e Playwright; só se tudo passar o
site é gerado e publicado no GitHub Pages pelo workflow `.github/workflows/ci.yml`. No
repositório, **Settings → Pages → Source** precisa estar em **GitHub Actions**. Pull requests
rodam as verificações sem publicar.

O service worker é gerado a cada build com a lista de arquivos e uma versão própria; quando há
uma publicação nova, o app mostra "Nova versão disponível" em vez de trocar o código sozinho.

## Dados

Os dados ficam no **IndexedDB** do navegador (espaço bem maior que o antigo localStorage, que
enchia com as fotos). Na primeira abertura desta versão, os dados salvos pela versão anterior
são migrados automaticamente. Exporte um backup em **Ajustes** para levar o repertório a outro
aparelho.

## Identidade

Direção visual "Palco": sala escura com holofote quente e uma música por vez em destaque;
"discoteca" no repertório, com capas e a foto de cada cantor. Títulos em Instrument Serif
(itálico no holofote), interface em Instrument Sans. Ícones próprios: nas abas, uma parte "de
luz" em laranja acende na aba ativa (holofote, vinil, ingresso e metrônomo); o ícone do app é a
clave de sol sob o holofote.

Movimento segue [emilkowalski/skills](https://github.com/emilkowalski/skills): toque responde
com `scale(.97)`, curvas `ease-out` fortes e interface abaixo de 300 ms; a entrada do holofote
roda só na primeira visita da sessão; paleta e atalhos de teclado não animam; hover só com
ponteiro fino; tudo em `transform`/`opacity`, respeitando `prefers-reduced-motion`.

## Método

Prática distribuída e prática deliberada (Ericsson), agendadas com o FSRS-6. Cada música tem
estabilidade (dias até a chance de sair bem cair a 90%) e dificuldade (1–10); a nota do ensaio
e o tempo desde o último ajustam os dois e marcam o próximo ensaio. Cartões antigos do SM-2
são convertidos refazendo o histórico, sem adiar ensaios já marcados. Trechos com nota baixa
viram foco do ensaio seguinte. O domínio é um indicador derivado, não uma medida absoluta. Detalhes na tela **Como funciona**.
