# client/src/net: a rede do lado do mestre

## O que mora aqui
- `hostSession.ts` ⚠: as regras da sessão (`createHostSession`, um closure só de 13.189 linhas).
  - Recebe cada mensagem já validada e devolve as respostas e a vista de cada jogador. O roteador `routeMessage` fica em cerca de `:10654`.
  - É puro: só importa `lib/`, `types/` e os tipos de `minigames/`, `puzzles/` e `documentos/`. Não importa React, Pixi, store nem Tauri.
- `hostBridge.ts` ⚠ (`createHostBridge`, 5.936 linhas): a costura. Fala com o Rust (`invoke('net_send' | 'net_start_room' | 'net_kick'...)`, `listen('net:message')`), com as stores e com os toasts.
- `protocol.ts` ⚠ (4.278 linhas): os tipos `PlayerMessage` e `HostMessage`, os limites (`PLAYER_MESSAGE_MAX_BYTES`...), `PROTOCOL_VERSION` e `parsePlayerMessage` (`:3906`).
- Um par por assunto: `<assunto>NoHost.ts` (o lado do host) + `protocoloDo<assunto>.ts` (as mensagens). Exemplos: `batalhaNoHost.ts` + `protocoloDaBatalha.ts`, `dancaNoHost.ts` + `protocoloDaDanca.ts`, `puzzleNoHost.ts` + `protocoloDoPuzzle.ts`. **Esse é o molde para tudo que sair do `hostSession.ts`.**
- `viewPatch.ts`: o patch da vista (`view.patch`) contra o último `snapshot`.
- `nuvem/` (o sincronizador com o Lobby) e `visaoDeTeste/` (a ponte da Visão de jogador).

## O que NÃO mora aqui
- Tela React e desenho Pixi. Esses ficam em `components/` e `pixi/`.
- Estado do editor. Ele fica em `stores/`. Hoje leem store `hostBridge.ts`, `playerChanges.ts`, `pinPassageFromRequest.ts` e os avisos (`avisoDeChegada`, `avisosDaPonte`, `chamadoDeFundo`). `hostSession.ts` e os `*NoHost.ts` não leem.
- Regra do jogo que o jogador também calcula (alcance, passageiro, ajudante, congelado). Depois da Fase 2 do plano, ela mora em `client/src/regras/`.

## Imports
- `hostSession.ts` e os `*NoHost.ts`: importam `lib/`, `types/`, `regras/` e os tipos dos jogos. Nunca `stores/`, `pixi/`, `components/`, React nem `@tauri-apps`.
- `hostBridge.ts` pode importar `stores/` e `@tauri-apps`. Além dele, só `nuvem/` importa `@tauri-apps`.
- Quem importa `net/`: o `App.tsx`, as stores (os tipos de `hostSession`) e o `player/` (os protocolos).
- Tela não deve importar rede direto (muro da guarda). Hoje 49 arquivos de `components/` importam `net/`. Essa é a linha de base: não aumente.

## Plano de corte (Fase 3, item 4)
1. Minijogos primeiro.
   - Trechos: `hostSession.ts:9831-10654` (os `handle*` dos jogos) e `:12706-13016` (os `convidarPara*`), cerca de 1.100 linhas.
   - No lugar das 6 cópias do ciclo de convite, entra um ciclo de minijogo comum.
2. Depois, um arquivo por assunto: portas e ferrolho; ficha e mochila; viagem; chat e pistas; assentos; batalha.
3. `hostBridge.ts` e `protocol.ts` ficam para o item 5. Os validadores de mensagem vão para um lugar só (Fase 2).

O passo a passo de cada pedaço:
1. Teste de caracterização da área.
2. Mover sem mudar o comportamento.
3. Rodar o teste da área, o `tsc` e o teste da campanha.
4. `git commit -- <caminhos>`.

## Como testar a área
- Há cerca de 360 arquivos de teste aqui. Os maiores grupos:
  - `hostSession.<assunto>.test.ts` (193);
  - `hostBridge.<assunto>.test.ts` (83);
  - `protocol*.test.ts` (16).
- Um assunto: `cd client; npx vitest run src/net/hostSession.chat.test.ts`.
- O vitest filtra por trecho do caminho: `npx vitest run src/net/hostSession.` roda os 193 arquivos (é pesado, uma suíte por vez na máquina).
- Mestre e jogador juntos (e2e): os 68 specs que usam `e2e/helpers/lanDeMentira.ts`. Exemplos: `comigo-bala-criada-pela-lan.spec.ts` e `alcance-no-site-ao-andar.spec.ts`.
- Rust da sala: `desktop/src-tauri/tests/net_server.rs`.

## Pegadinhas reais (auditoria de 10/12/2026)
- **Regra duplicada com o jogador.** Mude os dois lados ou nenhum:
  - quem é ajudante: `loansFor` (`hostSession.ts:2857`) contra `isHelper` (`lib/pinTravelers.ts:87`);
  - alcance até o pino: a mesma conta copiada em três lugares (hoje dão o mesmo resultado; o risco é mudar um só).
    - `lib/items.ts:105 tokenReachesPin`: é a que este arquivo importa (`hostSession.ts:152`).
    - `lib/doorReach.ts:94 tokenReachesPin`: mesmo nome, conta copiada (`DOOR_REACH_CELLS`). É a que `player/main.tsx:138` importa.
    - `lib/ferrolho.ts:50 tokenAlcancaPino`: usada pelos dois lados.
  - passageiro: `lib/vehicle.ts:119 ridesWithoutDriving` contra `lib/pinTravelers.ts:135 vaiSemDirigir`;
  - congelado: `lib/congelar.ts:20 estaCongelada` contra o `t.congelado !== true` em `lib/pinTravelers.ts:107,124`.
- **`filterMapForPlayer`** (`lib/fogFilter.ts:2724`) é chamada 34 vezes aqui, com até 14 argumentos posicionais opcionais. Cada chamada passa um pedaço diferente: umas sem `loansFor`, outras sem `seenRooms` ou `secretReveals`. Campo novo na vista tem de entrar em todas as chamadas certas, senão a vista muda conforme a mensagem.
- **Validação de tudo ou nada.** `parsePlayerMessage` devolve `null` e descarta a mensagem inteira por um campo ruim.
- **Rota sem proteção.** Uma rota que lança no meio pode deixar a sessão pela metade. A proteção por rota é a Fase 2.
- **`isRecord`** tem cerca de 95 cópias no código. Não crie mais uma; os validadores vão para um lugar só na Fase 2.
- **Leitura**: o `hostSession.ts` não cabe numa leitura. Use `rg -n` e depois leia com `offset`/`limit`.
