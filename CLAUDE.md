# Labirinto: instruções do repositório

Mesa virtual (VTT) de RPG.
- O mestre roda o app desktop: Tauri 2 + React 19 + Pixi.
- Os jogadores entram pelo navegador, pela LAN ou pelo túnel, e pelo site do Lobby.
- O mestre é a fonte da verdade e manda a vista de cada jogador.
- Projeto pessoal e livre. O dono pede recurso novo sempre, então o código tem de continuar fácil de ler e de mudar sem quebrar outra parte.

## Onde olhar primeiro

- `ARCHITECTURE.md`: o mapa. O que mora em cada pasta e os assuntos que cruzam pastas.
- `docs/REGRAS-DE-TRABALHO.md`: as regras de trabalho num lugar só (agentes, testes, publicação, main). Ela vence memória antiga.
- `PEDIDOS.md`: a fila de pedidos do dono. Todo pedido novo entra aqui, literal.
- `HANDOFF.md`: o estado atual do trabalho.
- `docs/diagrams/INDEX.md`: os diagramas, com uma linha por diagrama e as fontes.
- `docs/planos/arrumacao-2026-12/PLANO.md`: o plano de arrumação, cumprido em 13/12/2026: fases 0 a 3 publicadas e a suíte completa do fim fechada na 0.6.39. A Fase 4 é a regra permanente no fim deste arquivo.
- As pastas grandes têm `CLAUDE.md` próprio: `client/src/net`, `player`, `pixi`, `stores`, `regras`, `servicos`, `lib/batalha`, `lib/nevoa` e `components/batalha`. Leia o da pasta antes de mexer nela.
- Antes de explorar o código, consulte o grafo:
  `graphify query "<pergunta>" --graph C:\dev\labirinto\graphify-out\graph.json --budget 1200`

## Comandos certos

Rode todos de PowerShell. Os caminhos partem da raiz do repo.

- **Tipos** (sem o limite de memória, o `tsc` estoura):
  ```
  cd client; $env:NODE_OPTIONS='--max-old-space-size=12288'; rtk proxy npx tsc --noEmit
  ```
  Em bash: `cd client && NODE_OPTIONS=--max-old-space-size=12288 rtk proxy npx tsc --noEmit`. Use sempre `rtk proxy`, porque o filtro do rtk já mentiu "No errors found".
- **Vitest de um arquivo**:
  ```
  cd client; npx vitest run src/net/hostBridge.chat.test.ts
  ```
  Os projetos `rapido`, `lento` e `desempenho` estão em `client/vitest.projetos.json`. Teste novo cai no `rapido` sozinho.
- **E2E de um spec** (Playwright, `client/playwright.config.ts`):
  ```
  cd client; npx playwright test e2e/<nome>.spec.ts
  ```
  - O próprio config sobe o `npm run dev` na porta da árvore (`client/porta.js`, 1420 na principal). Ele roda 2 workers e guarda as provas em `%TEMP%\portao-labirinto\artefatos`.
  - `--config playwright.conhecidas.config.ts` pula os vermelhos já conhecidos (`client/e2e/vermelhas-conhecidas.json`).
  - Helpers de mesa sem Tauri de verdade: `e2e/helpers/lanDeMentira.ts` (mestre e jogadora pela LAN falsa) e `e2e/helpers/mestreDeMentira.ts`.
- **Testes em níveis**: `node scripts/teste-rapido.cjs --nivel 0|1|2`. Ele escolhe o que rodar pelo que mudou. Antes de rodar teste, veja quando ele é permitido em `docs/REGRAS-DE-TRABALHO.md`.
- **Guarda do código**: `node scripts/guarda-do-codigo.cjs`. Ela confere a catraca de 1.000 linhas e os muros de import, e roda antes de publicar.
- **Publicar**: só por `node scripts/publicar-versao.cjs`. Nunca `tauri build` nem `gh release` na mão. O atualizador lê o `latest.json` assinado. As flags estão no cabeçalho do script.
- **Rust** (`desktop/src-tauri`): 1 escritor por vez. Os testes da sala ficam em `desktop/src-tauri/tests/`.

## Pegadinhas conhecidas

- **git log**: o shell reescreve `git log` e corta a saída. Use `rtk proxy git log ...`.
- **Commit**: só dos próprios caminhos, com `git commit -- <caminhos>`. Nunca `git add .` nem `commit -a`.
- **Main**: protegida desde 27/12/2026 (ordem do dono). Só entra por pull request com o teste curto do GitHub verde (`.github/workflows/curto.yml`, até 10 min). Cada item tem o seu ramo `flecha/<nome>` e a sua worktree; ninguém edita a main direto. O jeito de abrir, mandar e fechar está em `docs/REGRAS-DE-TRABALHO.md`.
- **Worktree**: antes de `git worktree remove`, remova as junções `node_modules`. Senão ele apaga o `node_modules` compartilhado.
- **Hora**: nos registros (PEDIDOS, HANDOFF), a hora real sai do `date`. Nunca estime.
- **Disco**: piso de 8 GB livres no C:. Confira antes de build, suíte ou workflow longo.
- **Arquivos grandes**: nenhum arquivo de lógica passa de 1.000 linhas (a guarda trava). Os antigos gigantes viraram fachada: o arquivo ficou, reexporta tudo, e o código mora na pasta ao lado. Importe da fachada; código novo vai no módulo da pasta.
  - `net/hostSession.ts` → `net/sessao/`; `net/hostBridge.ts` → `net/ponte/`; `net/protocol.ts` → `net/protocolo/`;
  - `pixi/PixiCanvas.tsx` → `pixi/canvas/`; `lib/fogFilter.ts` → `lib/nevoa/`;
  - `player/playerConnection.ts` → `player/conexao/`; `player/PlayerView.tsx` → `player/vista/`; `player/main.tsx` → `player/pagina/`;
  - `App.tsx` → `doApp/`; `stores/mapStore.ts` → `stores/mapa/`; `stores/adventureStore.ts` → `stores/aventura/`; `types/map.ts` → `types/mapa/`.
  - A lista inteira está no `ARCHITECTURE.md`. Fora da catraca (tabela e estilo) e ainda grandes: `main.css` (7,3 mil linhas), `lib/mobilia/pecasNovas.ts` (5,3 mil) e `components/icons.tsx` (4,6 mil). Leia esses com `offset`/`limit`.

  O histórico dos pedidos (`docs/arquivo/PEDIDOS-2026.md`, cerca de 880 KB) também: use `rg` nele, não leitura inteira.
- **A mesma regra existe no mestre e no jogador.** Mexer num lado e não no outro faz o app e o site divergirem. A Fase 2 juntou as cópias conhecidas em `client/src/regras/` (o `CLAUDE.md` de lá diz quem chama cada uma); a que sobrou está anotada no `CLAUDE.md` de `client/src/net`.
- **Tela sem rede**: `components/` e `screens/` não importam `net/` (muro `tela-sem-rede` da guarda). O valor vem da fachada do assunto em `client/src/servicos/`, e o tipo, de `client/src/tipos/rede.ts`.
- **Sala não é só região.** O dono faz casas e cômodos só com paredes, às vezes com textura por área (nos mapas dele, tijolo marca cômodo e lajota marca chão ou corredor). Ao listar ou nomear salas de um mapa dele, conte também os espaços fechados por paredes e não trate toda textura de área como corredor. Dúvida: mostre um print e pergunte (decisão do dono, 21/12/2026).
- **Código compartilhado**: `components/batalha/` e `lib/batalha/` também entram no site do Lobby (`lobby-site/telas/treino`, `telas/luta`). Mudança ali muda o site.
- **Animação**: pergunte a `client/src/lib/movimento.ts`, nunca ao `matchMedia` (a guarda reprova). Página nova importa `lib/ligarAnimacoes` no alto da entrada; sem isso o CSS dela ignora a escolha da pessoa.
- **Janelas extras** (batalha, sons, prelúdio, visão de jogador): só mostram o espelho. Ação aplicada fora da `main` não vale.

## Regra permanente para recurso novo (Fase 4 do plano)

- Recurso novo nasce na pasta do assunto, não dentro de um gigante. A regra do jogo vai para `client/src/regras/`: pura, igual para o mestre e o jogador, sem React, Pixi, rede nem store.
- Arquivo novo de lógica tem até 1.000 linhas. Arquivo acima disso só pode diminuir.
- O `CLAUDE.md` da pasta é atualizado na mesma tarefa, e `node scripts/guarda-do-codigo.cjs` tem de passar.
- Recurso que toca dado do grupo entra no teste da campanha inteira. Ele trava a publicação.
- Mecânica nova de batalha entra no balanceador. Efeito novo vira opção liga/desliga com valor, nada embutido.
- Fonte editada que tem diagrama: atualize o diagrama e a linha dele em `docs/diagrams/INDEX.md`.
- A cada 3 meses, revise os `CLAUDE.md`, as regras e a guarda.
