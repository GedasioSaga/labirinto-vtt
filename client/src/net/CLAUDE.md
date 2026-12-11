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
- Regra do jogo que o jogador também calcula (alcance, passageiro, ajudante, congelado). Ela mora em `client/src/regras/`.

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
- **Regra que o jogador também calcula: um lugar só, `client/src/regras/`** (o `CLAUDE.md` de lá diz quem chama cada uma). Importe de lá; não copie a conta para cá.
  - alcance até o pino: `alcancaPino` (`regras/alcance.ts`);
  - congelado: `estaCongelada` (`regras/congelado.ts`; `lib/congelar.ts` reexporta);
  - quem vai à frente com ajudante contratado: `quemPodeIrAFrente` (`regras/ajudante.ts`), com os empréstimos de `loansFor` injetados;
  - passageiro que não dirige: `vaiABordoSemDirigir(marcaABordo(map, id))` (`regras/veiculo.ts`). O texto do motivo da recusa segue diferente do cartão do jogador (decisão do dono).
  - Sobra uma cópia do passageiro no pedido de andar: a recusa `a_bordo` do `token.move` em `hostSession.ts` lê `vehicleCarrying` + `driverOf` direto.
- **`filterMapForPlayer`** (`lib/fogFilter.ts:2724`) é chamada 34 vezes aqui, com até 14 argumentos posicionais opcionais. Cada chamada passa um pedaço diferente: umas sem `loansFor`, outras sem `seenRooms` ou `secretReveals`. Campo novo na vista tem de entrar em todas as chamadas certas, senão a vista muda conforme a mensagem.
- **Validação de tudo ou nada (só no pedido do jogador).** `parsePlayerMessage` devolve `null` e descarta o pedido inteiro por um campo ruim. O leitor do jogador já é tolerante (ver `player/CLAUDE.md`).
- **Rota protegida (Fase 2, 11/12/2026).** `createHostSession().handleMessage` roda `routeMessage`, a mochila, a troca e o `joinWithAccount` por `rodarRotaProtegida` (`lib/fio/rotaProtegida.ts`): rota que lança vira `console.warn` e a resposta vazia. Sem rollback: o que a rota já mudou antes de lançar fica mudado.
- **Validadores do fio num lugar só: `lib/fio/validar.ts`** (`isRecord`, `ehNumeroFinito`, `ehTextoAte`, `ehListaDeTextos`, `lerObjetoDoFio`). `net/` não tem mais cópia; `protocol.ts` e os `protocoloDaBatalha*.ts` importam por apelido (`isFiniteNumber`, `isBoundedString`, `textoAte`). Não crie outra cópia. Fora de `net/` e `player/` sobram 68 (Fase 2, depois).
- **Campo opcional novo no que o jogador lê:** use `leitorTolerante` (`lib/fio/leitorTolerante.ts`): torto sai sozinho com aviso, o resto do pacote vale.
  - Já seguem a regra (11/12): o recorte e os efeitos da batalha (`protocoloDaBatalha.ts`) e os leitores do mestre de `protocoloDoFogo`, `Documento`, `Objeto`, `Tiro`, `JogoDeMesa`, `Puzzle` (por sub-vista; o campo torto dentro de uma sub-vista ainda tira a sub-vista inteira) e `visaoDeTeste/protocoloDoCanal` (pedidos). Os `parse*PlayerMessage` seguem tudo ou nada.
- **Leitura**: o `hostSession.ts` não cabe numa leitura. Use `rg -n` e depois leia com `offset`/`limit`.
