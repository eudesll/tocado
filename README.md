# Tocadô

App web **local-first, sem dependências nem build** para organizar repertório, ensaiar com
repetição espaçada e montar setlists. Dados no `localStorage`, PWA offline e temas claro/escuro.

**Publicado:** <https://eudesll.github.io/tocado/>

## Rodar

Abra `index.html` em um navegador moderno. Para instalar como app e usar o service worker:

```bash
python3 -m http.server 8080   # http://localhost:8080
npm test                      # Node >= 20, sem dependências
```

## Recursos

- **Repertório** — cantores e músicas com preenchimento automático (foto, gênero, tom,
  letra e vídeos) em capas no estilo "discoteca": fileira de cantores para filtrar,
  pílulas de revisão e gênero, busca e ordenação. Os cadastros abrem
  em tela cheia, "no holofote": você escreve o nome como ele vai aparecer e vê os dados
  chegarem.
- **Ficha da música** — trechos marcados A/B/C, letra, mini player de vídeos, círculo das
  quintas com o tom e o relativo, atividade e ações rápidas.
- **Ensaios** — revisões SM-2, avaliação `0`–`5` por trecho (também por teclado),
  progresso da sessão, círculo das quintas e letra consultável.
- **Setlists** — cada show é um ingresso; a ordem do show usa as músicas do repertório:
  escolha já no cadastro, toque em "Pôr no show" ou arraste para reordenar.
- **Geral** — paleta `Ctrl/⌘ + K`, drawers, ícones SVG próprios, backup/importação JSON
  e importação de CSV (`música,cantor`) em Ajustes, dados de teste, sincronização entre
  abas e acessibilidade por teclado.

## Estrutura

```
index.html            SPA, sprite de ícones, drawer, paleta e toast
css/styles.css        Tokens visuais, temas e layout responsivo
js/storage.js         Persistência, sanitização e migração
js/csv.js             Leitura do CSV "música,cantor"
js/spaced-repetition.js  SM-2, agendamento e domínio
js/app.js             Telas e interações
js/*.js               HTTP, fotos, tom, letra e YouTube
fonts/                Instrument Serif e Instrument Sans (woff2, OFL)
icons/                Ícone do app (clave de sol) e PNGs do PWA
sw.js                 Cache do app shell
tests/                Testes com node:test
```

## Identidade

Direção visual "Palco": sala escura com holofote quente no topo e uma música por vez em destaque.
O tema claro ("matinê") usa a mesma estrutura sobre papel quente. Títulos em Instrument
Serif (itálico no holofote), interface em Instrument Sans — fontes locais em `fonts/`
(licença OFL), cacheadas pelo service worker. Navegação em pílula de vidro com destaque
que desliza até a aba ativa.

Movimento segue [emilkowalski/skills](https://github.com/emilkowalski/skills): toque responde
com `scale(.97)`, curvas `ease-out` fortes, UI abaixo de 300 ms; a entrada coreografada do
holofote roda só na primeira visita da sessão; paleta e atalhos de teclado não animam.
Tudo em `transform`/`opacity` e respeitando `prefers-reduced-motion`.

## Método

Repetição espaçada (Ebbinghaus), efeito do teste (Roediger & Karpicke) e prática
deliberada (Ericsson). Cada música tem um cartão SM-2: a nota ajusta o fator de
facilidade e o intervalo da próxima revisão; trechos com nota baixa viram foco da
sessão seguinte. O domínio é um indicador derivado, não uma medida absoluta.

## Testes

```bash
npm test
```

Suíte com `node:test` cobrindo sanitização, migração, HTTP, datas e SM-2. O CI roda a
suíte a cada push/PR.

## Próximos passos

- Agendamento independente por trecho e lembretes de revisão.
- Sincronização entre dispositivos.
- Cifras/partituras.
- Estatísticas preditivas e treino de ouvido.
