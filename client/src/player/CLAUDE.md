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
- Regra copiada do mestre. Hoje existem cópias (veja as pegadinhas); depois da Fase 2 elas moram em `client/src/regras/`, e daqui só se importa.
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
- `PlayerView.tsx`: passa a usar as regras de `regras/` e o desenho do lado do mestre sempre que der. Sai a camada oculta escrita à mão.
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
- **O leitor recusa o pacote inteiro por um campo ruim.**
  - Em `playerConnection.ts:6178`, o caso `'snapshot'`/`'delta'` chama `recusarTela(<campo>)` para qualquer campo aditivo presente e malformado. Exemplos: `explored`, `hazards`, `andares`, `luz`, `caminhos`.
  - Um campo novo que o host mande torto apaga a tela inteira daquele jogador.
  - Campo novo: ausente deve valer como padrão, e torto deve ser ignorado e registrado (é a regra da Fase 2).
- **A mesma regra existe no mestre e aqui.** Mexer num lado e não no outro faz o app e o site divergirem:
  - alcance até o pino: `main.tsx:138` importa `tokenReachesPin` de `lib/doorReach.ts:94`, e o host usa a de `lib/items.ts:105`. Mesmo nome e, hoje, a mesma conta copiada (constantes `ITEM_REACH_CELLS` e `DOOR_REACH_CELLS`, ambas 1): mudar uma e não a outra faz divergir. A terceira cópia é `lib/ferrolho.ts:50 tokenAlcancaPino`;
  - passageiro: `lib/pinTravelers.ts:135 vaiSemDirigir` (aqui, via `pinTravelChoices`, `main.tsx:152`) contra `lib/vehicle.ts:119 ridesWithoutDriving` (no host);
  - ajudante: `lib/pinTravelers.ts:87 isHelper` contra `loansFor` (`net/hostSession.ts:2857`);
  - congelado: `t.congelado !== true` em `lib/pinTravelers.ts:107,124` contra `lib/congelar.ts:20 estaCongelada`;
  - camada oculta (salas, paredes, portas): escrita à mão 11 vezes entre `PlayerView.tsx` e `pixi/PixiCanvas.tsx`.
- **Componentes compartilhados.** `components/batalha/BatalhaDoJogador.tsx` é usado aqui e no site do Lobby (`lobby-site/telas/treino`). Mudança ali vale para os dois.
- **Arquivos gigantes.** Leia os três maiores com `rg -n` e `offset`/`limit`.
