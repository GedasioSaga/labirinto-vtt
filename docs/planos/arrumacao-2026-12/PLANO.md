# Plano de arrumação do Labirinto (10/12/2026)

Base: versão 0.6.35, aceita pelo dono em 10/12. O dono vai continuar pedindo recurso novo para sempre, então o objetivo é que o Claude consiga ler e mudar qualquer parte do programa sem quebrar outra. Nada muda para quem joga: é arrumação, não feature.

Fontes: conselho de 10/12 (retrospectiva), 5 auditorias de 10/12 (consertos que voltaram, reclamações do dono, saúde do código, risco de dado, processo) e pesquisa (Shopify/Packwerk, VS Code, matklad ARCHITECTURE.md, docs oficiais do Claude Code para codebase grande, testes de caracterização, motor de regras puro em jogo multiplayer).

## Regras de trabalho durante o plano

- Tudo direto na main, sem worktree (regra do dono). Commit só dos próprios caminhos: `git commit -- <caminhos>`.
- No máximo 3 escritores ao mesmo tempo, cada um num gigante diferente, sem arquivo em comum. Rust: 1 por vez. Opus 5.5 xhigh; Fable só se o dono pedir.
- Exceção de teste autorizada pelo dono neste plano: o teste da campanha inteira (fixo) e os testes da área que está sendo partida (antes e depois de cada pedaço). Suíte inteira só no fim de cada fase.
- Partir arquivo não muda comportamento. Se precisar mudar comportamento, vira item separado no PEDIDOS.
- Decisão aberta: escolher pelo recomendado e anotar como DECISÃO DO CLAUDE no PEDIDOS.
- Disco: conferir antes de trabalho pesado; piso de 8 GB livres.
- Publicar ao fim de cada fase, só com o teste da campanha passando e a pasta limpa.

## Fase 0: rede de segurança e limpeza

1. **Disco acima de 8 GB** (hoje 4,0 GB): apagar sobras de release `tmp/rel-*`, `cargo clean` dos targets, worktrees limpos (tirar as junções `node_modules` ANTES de `git worktree remove`). Nunca apagar dado do dono.
2. **Teste da campanha inteira**: monta uma campanha completa (fichas, vida, mochila, névoa explorada, donos, notas, mapas, cenas, cutscenes, batalha em andamento), salva, fecha, reabre e compara campo a campo. Entra no `scripts/publicar-versao.cjs` como trava: vermelho = não publica.
3. **Pasta principal limpa**: os 3 arquivos de código modificados (`protocol.ts` com 4 linhas reais; `ajusteDaFicha.ts` e `batalha/ordem.ts` só fim de linha) são conferidos e commitados ou descartados; pastas de design vão para o commit de docs; `Minigames/` vai para o estúdio ou entra no `.gitignore`.
4. **Sobras de git**: branches já na main e worktrees sem mudança são removidos; branches com trabalho e os 9 stashes viram uma lista para o dono decidir (não apagar sem ok).
5. **PEDIDOS.md e HANDOFF.md legíveis**: o histórico vai para `docs/arquivo/PEDIDOS-2026.md` e `docs/arquivo/HANDOFF-2026.md`. O PEDIDOS.md fica só com a fila aberta (menos de 200 linhas, uma linha por item). O HANDOFF.md fica só com o estado atual (menos de 100 linhas).
6. **Regras de trabalho num lugar só**: `docs/REGRAS-DE-TRABALHO.md`, uma página (agentes, testes, publicação, modelo, main). As memórias que se contradizem passam a apontar para ela.

## Fase 1: mapa e muros

1. **`ARCHITECTURE.md`** na raiz: uma linha por pasta respondendo "onde mora X?" e "o que faz esta pasta?". Mapa do país, não atlas.
2. **`CLAUDE.md` do repositório** (menos de 200 linhas: ponteiros, pegadinhas, comandos) e um `CLAUDE.md` curto em cada pasta grande (`net/`, `player/`, `pixi/`, `stores/`, `lib/batalha/`, `components/batalha/`, `regras/`): o que mora ali, o que não pode, o teste da área. O Claude carrega o da pasta só quando entra nela.
3. **Guarda do código** (`scripts/guarda-do-codigo.cjs`, script próprio, sem instalar nada):
   - catraca de tamanho: arquivo de lógica acima de 1.000 linhas só pode diminuir; arquivo novo até 1.000. Tabelas de dados (`lib/dbt/dados/`, `lib/mobilia/pecasNovas.ts`, `components/icons.tsx`) e `animacoes/` ficam numa lista de exceção;
   - muros de import: `regras/` não importa React, Pixi, rede nem store; tela não importa rede direto;
   - começa gravando as violações de hoje (linha de base) e só reprova as novas, como fez a Shopify;
   - imprime uma linha final com os totais. Roda antes de publicar.

## Fase 2: regra num lugar só (acaba com a diferença entre app e site)

1. **Pasta `client/src/regras/`**: funções puras, usadas igual pelo mestre e pelo jogador. Primeiro as cópias já achadas:
   - alcance até o pino em 3 fórmulas: `lib/items.ts:105 tokenReachesPin`, `lib/doorReach.ts:94 tokenReachesPin` (mesmo nome, outra fórmula), `lib/ferrolho.ts:50 tokenAlcancaPino`;
   - passageira sem dirigir: `lib/vehicle.ts:119` (mestre) contra `lib/pinTravelers.ts:135` (jogador);
   - quem é ajudante: `hostSession.ts:2857 loansFor` contra `lib/pinTravelers.ts:87 isHelper`;
   - congelado: `lib/congelar.ts:20` contra o `t.congelado !== true` repetido em `lib/pinTravelers.ts:107,124`;
   - camada oculta (salas, paredes, portas) escrita à mão 11 vezes em `player/PlayerView.tsx` e `pixi/PixiCanvas.tsx`;
   - batalha: alcance, mira, esquiva e reação, para que o site do jogador e o app usem a mesma conta.
   Cada regra ganha um teste "mestre e jogador dão o mesmo resultado".
2. **Rede tolerante**: o leitor do jogador ignora e registra um campo ruim, em vez de jogar fora o pacote inteiro; cada rota do mestre roda protegida (erro vira aviso, a sessão não fica pela metade). Validadores de mensagem num lugar só (hoje são 16 guards no jogador e 13 no `protocol.ts`; 95 cópias de `isRecord`).
3. **Dado salvo com versão de verdade**: o app lê a versão do arquivo; arquivo de versão mais nova abre sem deixar gravar por cima. Névoa explorada, donos e notas saem do localStorage e vão para o arquivo da aventura. A batalha entra no Recuperar. Leitura que falha barra a gravação (índice de tokens, índice de pastas, `rpg.json` fora de forma). Mídia cortada é regravada.

## Fase 3: partir os gigantes

Ordem pela dor (consertos nos últimos 60 dias), não pelo tamanho:

1. `pixi/PixiCanvas.tsx` (10.795 linhas, 58 consertos): primeiro o teclado (`:10106-10490`), depois o ponteiro por ferramenta (o `pointerdown` tem 1.449 linhas), depois camadas e desenho.
2. `lib/fogFilter.ts` (6.627, 55 consertos): sala secreta e visão separadas do desenho.
3. `lib/batalha/golpe.ts` (40 consertos) e `stores/batalhaFabrica.ts` (32).
4. `net/hostSession.ts` (13.189, 37 consertos): primeiro os minijogos (`:9831-10654` e `:12706-13016`, cerca de 1.100 linhas, com um ciclo de minijogo comum no lugar das 6 cópias), depois um arquivo por assunto (portas e ferrolho, ficha e mochila, viagem, chat e pistas, assentos, batalha).
5. `App.tsx`, `player/main.tsx`, `player/PlayerView.tsx` (passa a usar as regras e o desenho do lado do mestre sempre que der), `stores/mapStore.ts`, `player/playerConnection.ts`, `net/hostBridge.ts`, `net/protocol.ts`, `types/map.ts` e o resto da lista da guarda, até zerar.

Cada pedaço segue o mesmo passo a passo:
1. Teste de caracterização da área (grava o que o app faz hoje).
2. Mover o pedaço sem mudar o comportamento.
3. Rodar o teste da área, o `tsc` e o teste da campanha.
4. Commit só dos caminhos.

Nada de reescrever tudo de uma vez.

No fim da fase: os 147 testes de navegador marcados como vermelhos conhecidos (`client/e2e/vermelhas-conhecidas.json`) são consertados ou apagados (lista para o dono); 177 exports sem uso e arquivos sem import são removidos.

## Fase 4: regra permanente para recurso novo

- Recurso novo nasce na pasta do assunto, com a regra em `regras/`, arquivo até 1.000 linhas, `CLAUDE.md` da pasta atualizado e a guarda passando.
- Recurso que toca dado do grupo entra no teste da campanha.
- A cada 3 meses, revisar `CLAUDE.md`, regras e guarda (regra velha vira peso).

## Critério de pronto do plano (verificável)

1. `node scripts/guarda-do-codigo.cjs` imprime `0 arquivos de lógica acima de 1000 linhas` e `0 imports proibidos`.
2. O teste da campanha inteira passa e roda dentro do `publicar-versao.cjs`.
3. As cópias de regra listadas na Fase 2 não existem mais (`rg` das funções antigas sem resultado fora de `regras/`).
4. `rtk proxy npx tsc --noEmit` exit 0 e a suíte passa, salvo os vermelhos conhecidos já listados para o dono.
5. `git status` limpo e versão publicada com a trava.
