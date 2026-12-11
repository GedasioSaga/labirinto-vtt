# client/src/player: a página do jogador

## O que mora aqui
Tudo o que roda no navegador do jogador (`player.html` → `boot.tsx` → `main.tsx`). Na LAN, o servidor Rust da sala serve a página; fora dela, ela chega pelo túnel.
- `playerConnection.ts` ⚠ (`createPlayerConnection`, `:2848`; 8.122 linhas): o WebSocket, a volta de queda e o estado do jogador.
  - `handleMessage` (`:5163`) lê cada mensagem do mestre.
  - `applySnapshot` (`:4716`) aplica a vista cheia.
  - Não importa React nem Pixi.
- `PlayerView.tsx` ⚠ (6.560 linhas): desenha o mapa do jogador com Pixi (`new Application()` em cerca de `:4458`), usando os módulos de `pixi/`.
- `main.tsx` ⚠ (3.597 linhas): monta a tela, liga a conexão (`:3507`) e trata os gestos que viram pedido ao mestre.
- Painéis e cartões: `PlayerPanel.tsx`, `PlayerPinCard.tsx`, `PlayerFicha.tsx`, `PlayerInventory.tsx`, `PlayerChat.tsx`...
- Subpastas: `fechadura/`, `puzzle/` e `visaoDeTeste/` (o lado jogador da Visão de jogador).

## O que NÃO mora aqui
- A decisão. Quem decide é o mestre (`net/hostSession.ts`). O jogador só pede, mostra e prevê (movimento otimista, depois confirmado).
- Regra copiada do mestre. Ela mora em `client/src/regras/`, e daqui só se importa.
- O site do Lobby, que fica em `lobby-site/`. Ele reaproveita `components/batalha/BatalhaDoJogador.tsx`, como este `main.tsx` também faz.

## Imports
- Pode importar:
  - `lib/`, `regras/`, `types/` e `pixi/` (os módulos de desenho);
  - de `net/`, só os protocolos: `protocol.ts`, `protocoloDo*.ts`, `pacoteComprimido`;
  - `components/` (as telas compartilhadas, como a batalha);
  - `minigames/`, `puzzles/`, `documentos/` e `transicoes/`.
- Nunca `net/hostSession.ts` nem `net/hostBridge.ts` (hoje nenhum arquivo importa, e deve continuar assim).
- De `stores/`, quase nada: hoje só `somStore` (`sonsAoVivoDoJogador.ts`, `TableScreen.tsx`). A página do jogador não tem as stores do mestre.

## Plano de corte (Fase 3, item 5)
- `playerConnection.ts`: o leitor de mensagens sai por assunto, seguindo os `protocoloDo*.ts`. A validação passa a ser tolerante (Fase 2, item 2).
- `PlayerView.tsx`: usa as regras de `regras/` (a camada oculta já vem de `regras/camadas.ts`) e passa a usar o desenho do lado do mestre sempre que der.
- `main.tsx`: os gestos e os pedidos saem por assunto.
- O passo a passo de cada pedaço:
  1. Teste de caracterização da área.
  2. Mover sem mudar o comportamento.
  3. Rodar o teste da área, o `tsc` e o teste da campanha.
  4. `git commit -- <caminhos>`.

## Como testar a área
- Grupos de teste por prefixo: `playerConnection.*.test.ts` (87), `PlayerView.*.test.tsx` (42), `main.*.test.tsx` (39), `PlayerPanel.*` (22) e `PlayerPinCard.*` (19).
- Um arquivo: `cd client; npx vitest run src/player/playerConnection.<assunto>.test.ts`.
- O grupo todo: `npx vitest run src/player/playerConnection.` (o filtro é por trecho do caminho).
- e2e com mestre e jogadora: os specs que usam `e2e/helpers/lanDeMentira.ts` (a jogadora é o `player.html` inteiro). Exemplos: `alcance-no-site-ao-andar.spec.ts` e `comigo-mochila-edicao-ao-vivo.spec.ts`.
- Para ver a tela do jogador no app, use a Visão de jogador (`visao-jogador.html`; diagrama `visao-de-jogador`).

## Pegadinhas reais (auditoria de 10/12/2026)
- **Leitor tolerante (Fase 2, 11/12/2026).**
  - No `'snapshot'`/`'delta'` de `playerConnection.ts`, só `rev`, `map` e `vision` são obrigatórios: tortos, recusam aquela tela e mandam `view.rejected`. Os aditivos (`explored`, `hazards`, `andares`, `luz`, `caminhos`...) passam por `leitorTolerante` (`lib/fio/leitorTolerante.ts`): torto sai sozinho com `console.warn` (rota e nome do campo, nunca o valor) e o resto da tela vale, sem `view.rejected`.
  - A caixa de reação (`lerReacao` em `net/protocoloDaBatalha.ts`) segue a mesma regra: opcional torto sai, e a reação chega.
  - Campo novo: ausente vale o padrão; torto, ignorado e registrado. Use `leitorTolerante`, não `return null`.
  - Desde 11/12 a mesma regra vale no recorte inteiro da batalha (`lerEstadoParaJogador`, cartas, registro, golpes, contras) e em `batalha.efeitos`, nos leitores do mestre dos `protocoloDo*.ts` (fogo, documento, objeto, tiro, jogo de mesa, a vista do puzzle por sub-vista e os pedidos da janela da Visão de jogador) e no `applyPatch` do `view.patch`.
  - No `applyPatch`, opcional torto vale como ausente (o de antes). Pedem a tela inteira só `map` e `vision` tortos, os remendos que não encaixam na base (`exploredEdits` sem base, `alto`) e a base errada.
- **Despacho protegido.** `handleMessage` roda cada mensagem por `rodarRotaProtegida` (`lib/fio/rotaProtegida.ts`): rota que lança vira aviso e a próxima é tratada. Sem rollback: o `state` que já mudou fica.
- **Validadores:** `isRecord`, `isFiniteNumber` e `isStringList` vêm de `lib/fio/validar.ts` (por apelido). Não copie de novo.
- **A regra do mestre e daqui mora num lugar só: `client/src/regras/`** (o `CLAUDE.md` de lá diz quem chama cada uma). Importe de lá; escrever a conta à mão aqui faz o app e o site divergirem.
  - alcance até o pino (`alcancaPino`), congelado (`estaCongelada`), ajudante (`quemPodeIrAFrente`, com o `contrato` do recorte) e passageiro (`vaiABordoSemDirigir` sobre a marca `aBordo`);
  - camada oculta (salas, paredes, portas): `planoVisivel` e `paredesVisiveis` (`regras/camadas.ts`), só aqui. O mestre (`pixi/PixiCanvas.tsx`) lê pelo mapa v2 (`contextoDeCamadas`); trocar lá muda o minimapa dele.
- **Componentes compartilhados.** `components/batalha/BatalhaDoJogador.tsx` é usado aqui e no site do Lobby (`lobby-site/telas/treino`). Mudança ali vale para os dois.
- **Arquivos gigantes.** Leia os três maiores com `rg -n` e `offset`/`limit`.
