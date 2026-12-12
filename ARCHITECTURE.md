# Arquitetura do Labirinto

Mapa do país, não atlas: diz onde mora cada coisa e o que cada pasta faz. O detalhe de uma pasta grande fica no `CLAUDE.md` dela. Os diagramas ficam em `docs/diagrams/` (lista em `docs/diagrams/INDEX.md`). Conferido em 11/12/2026, versão 0.6.35.

## Visão geral

- O Labirinto é um VTT (mesa virtual) de RPG. O **mestre** roda o app desktop: Tauri 2 (Rust em `desktop/src-tauri`) com React 19 e Pixi (TypeScript em `client/src`).
- O app do mestre é a **fonte da verdade**: o mapa, as fichas, a névoa, a batalha e o disco moram nele.
- Os **jogadores** abrem a página `player.html` no navegador. Na LAN, o servidor Rust da sala serve essa página. Fora dela, um túnel Cloudflare publica a sala.
- O **site do Lobby** (Cloudflare Pages + Worker, em `lobby/` e `client/src/lobby-site`) guarda ficha, mochila, chat, mural e duelos entre sessões. O botão "Entrar na mesa agora" leva à sala aberta.
- O mestre decide tudo. Para cada jogador, o host monta a **vista** só com o que ele pode ver (`filterMapForPlayer`, em `lib/fogFilter.ts`) e manda essa vista pela rede. O jogador pede, e o mestre aceita ou recusa.
- As janelas extras do mestre (Mesa da Batalha, Sons, Prelúdio, Visão de jogador) só mostram um espelho. Elas falam com a janela `main` por BroadcastChannel, e só a `main` aplica uma ação.

## Entradas (páginas do vite, `client/*.html`)

| Página | Entrada | Quem usa |
|---|---|---|
| `index.html` | `src/main.tsx` → `src/App.tsx` | editor do mestre (janela `main`) |
| `player.html` | `src/player/boot.tsx` → `src/player/main.tsx` | jogador no navegador |
| `batalha.html` | `src/batalhaJanela/` | segunda janela da Mesa da Batalha |
| `sons.html` | `src/sonsJanela/` | segunda janela dos Sons |
| `preludio.html` | `src/preludio/` | segunda janela do Prelúdio |
| `visao-jogador.html` | `src/net/visaoDeTeste/`, `src/player/visaoDeTeste/` | Visão de jogador (o mestre testa a tela do jogador) |
| site do Lobby | `src/lobby-site/main.tsx` (`vite.lobby.config.ts`) | jogadores fora da sessão |

## Mapa de `client/src`

Arquivos soltos na raiz:
- `App.tsx` ⚠ (5.344 linhas): casca do editor. Liga stores, ponte de rede, telas e atalhos.
- `main.tsx`: entrada do editor.
- `main.css` (7.297 linhas): estilos do editor.
- `theme.ts`: cores e tokens.

| Pasta | O que mora aqui |
|---|---|
| `animacoes/` | Fontes do pacote de animações: `transicao`, `porta`, `cenario`, `textura`, `carimbo`, `golpe`, `logo`, `batalha`. São compiladas e assinadas por `scripts/pacote-animacoes.cjs` e vão para a release `animacoes`, sem instalador novo. Regras em `animacoes/README.md`. |
| `assets/` | Imagens importadas pelo código (hoje só `judge/`). |
| `batalhaJanela/` | Segunda janela da Mesa da Batalha. `MesaDaBatalha.tsx` mostra o espelho (`espelhoOP.ts`) e devolve pedidos por `protocolo.ts`. |
| `carimbos/` | Catálogo da ferramenta Carimbos: `embutidos.ts`, `novos/` e os carimbos que chegam pelo pacote (`catalogo.ts`). |
| `cenario/` | Imagem animada do pino "!": estilos, seção do editor, prévia e `catalogo.ts`. |
| `components/` | Telas e painéis React do editor do mestre: 259 arquivos de código no topo e 17 subpastas (`batalha`, `arena`, `dbt`, `grimorio`, `livro`, `puzzles`...). `icons.tsx` (4.562 linhas) é tabela. |
| `documentos/` | Documentos que o jogador lê no mapa: `tipos.ts` (o contrato), `leitor.ts`, `Papel.tsx`. |
| `fechaduras/` | Minijogos de fechadura (`arrombar`, `cofre`, `lockpick`, `mecanismo`, `runas`, `senha`) e `registro.ts`. A regra fica em `lib/fechaduras/`. |
| `lib/` | Lógica sem tela: 346 arquivos de código no topo e 25 subpastas. Alguns: `fogFilter.ts`, `exploration.ts`, `mapFile.ts`, `mapFileIO.ts`, `adventure.ts`, `items.ts`, `recoveryCopy.ts` e `motores.ts` (escolhe o sistema: One Piece ou Dragon Ball). `dbt/dados/` e `mobilia/pecasNovas.ts` são tabelas. |
| `lobby-site/` | O site do Lobby. Os dados (`lobbyStore.ts`, a fila no IndexedDB, os fios de chat, mural, duelo e luta) ficam em `dados/`; as telas, em `telas/`. O servidor fica em `lobby/nuvem` (Worker) e `lobby/site/functions`. |
| `minigames/` | Um jogo por pasta: `abrir`, `alavanca`, `armadilha`, `barril`, `bau`, `bolha`, `caixa`, `danca`, `fogo`, `mesa`, `pesca`, `tiro`. `registro.ts` é o registro único dos jogos. |
| `net/` | Rede do lado do mestre: `hostSession.ts` (regras da sessão), `hostBridge.ts` (liga a sessão às stores e ao Rust), `protocol.ts` (as mensagens) e um par `<assunto>NoHost.ts` + `protocoloDo<assunto>.ts` por assunto. Detalhe em `net/CLAUDE.md`. |
| `pixi/` | Desenho Pixi. `PixiCanvas.tsx` é o editor. Os módulos `draw*`, `*Renderer`, `*Gesture` e `*NoEditor` também servem à página do jogador. Detalhe em `pixi/CLAUDE.md`. |
| `player/` | A página do jogador. `playerConnection.ts` cuida da rede e do estado, `PlayerView.tsx` desenha o mapa e `main.tsx` monta a tela. Detalhe em `player/CLAUDE.md`. |
| `portas/` | Animação e som da porta no mapa. |
| `preludio/` | Janela do Prelúdio (preparação da sessão). Os dados ficam em `lib/preparo/`. |
| `puzzles/` | Puzzles. `motor.ts` é puro: recebe o progresso, a mochila e a ação e devolve o progresso novo e os efeitos. Também moram aqui `tipos.ts` e `leitor.ts`. O lado do host fica em `net/puzzleNoHost.ts`. |
| `screens/` | Menus: `MainMenu`, `LoadMapScreen`, `NewDungeonMap`, `LivrosScreen`, `OptionsScreen`, `RoleplayScreen`. |
| `servicos/` | Fachadas finas da rede para as telas, uma por assunto (`sessao`, `visaoDeTeste`, `minijogos`, `fechaduras`, `batalha`, `cutscene`, `sons`, `nuvem`, `membrosDoLobby`, `mochila`): só reexportam de `net/` os valores que `components/` e `screens/` usam. Detalhe em `servicos/CLAUDE.md`. |
| `sonsJanela/` | Janela destacada dos Sons. Mostra o espelho da `main` (`protocolo.ts`, `controleDaJanela.ts`). |
| `stores/` | Estado zustand do mestre: `mapStore.ts`, `adventureStore.ts`, a batalha (`batalhaFabrica.ts`, `batalha/`) e dezenas de stores pequenas. Detalhe em `stores/CLAUDE.md`. |
| `texturas/` | Texturas de chão, parede e telhado desenhadas por código (`embutidas.ts`, `catalogo.ts`). |
| `transicoes/` | Transições de viagem em 3D (three), abertura de batalha e cutscene de vídeo (`motor.ts`, `catalogo.ts`). |
| `tipos/` | `rede.ts`: os tipos de `net/` que as telas usam, só `export type` (some no build). Os valores ficam em `servicos/`. Não confundir com `types/`. |
| `types/` | Tipos do arquivo do mapa. `map.ts` ⚠ (3.855 linhas) tem `MapData`, `Token`, `Wall`, `Pin` e `DoorState`. `tools.ts` tem as ferramentas. |

Subpastas com `CLAUDE.md` próprio: `lib/batalha/` (regras da batalha One Piece) e `components/batalha/` (telas da batalha do mestre e do jogador).

## Mapa de `desktop/src-tauri/src` (Rust)

| Arquivo ou pasta | O que mora aqui |
|---|---|
| `main.rs`, `lib.rs` | Entrada. Registra os módulos e os comandos IPC. |
| `net/` | A sala. `server.rs` (HTTP + WebSocket: serve `player.html`, recebe as mensagens com limite de tamanho e de taxa por conexão), `commands.rs` (comandos `net_*` e eventos `net:message`/`net:peer`), `conexao.rs` (prazos e tetos), `tunnel.rs` (sala pública via `cloudflared`), `media.rs` (mídia por URL), `sons.rs` (áudio liberado por conexão), `animacoes.rs` e `minigames.rs` (baixam os pacotes do GitHub e os servem), `protocolo_minigame.rs` (`minigame://` para as janelas do app). |
| `nuvem.rs` | Ponte do app com o Lobby. O Service Token fica no Credential Manager do Windows. |
| `ia.rs` | Assistente do mestre (Gemini). A chave fica no Credential Manager. |
| `preludio/` | Cópia de segurança no Google Drive: `google.rs` (OAuth com PKCE), `drive.rs`, `copia.rs`, `plano.rs` e o disco da janela (`disco_da_janela.rs`). |
| `janela_batalha.rs`, `janela_sons.rs`, `janela_preludio.rs`, `visao_jogador.rs` | Abrem as segundas janelas. Só a `main` pode chamar esses comandos. |

Os testes ficam em `desktop/src-tauri/tests/`: `net_server.rs`, `net_sons.rs`, `net_conexoes.rs` e `net_dev_proxy.rs`.

## Fora de `client/` e `desktop/`

- `lobby/`: `nuvem/` (Worker Cloudflare: campanha, chat, duelo, luta, sala) e `site/functions/`.
- `scripts/`:
  - `publicar-versao.cjs`: a única forma de publicar;
  - `pacote-animacoes.cjs` e `pacote-minigames.cjs`;
  - `teste-rapido.cjs`: testes em níveis;
  - `portao.cjs`;
  - `guarda-do-codigo.cjs`: a guarda do código.
- `godot/`: projeto Godot usado como ferramenta de arte (`desenhado/`).
- `docs/`: planos, diagramas, `REGRAS-DE-TRABALHO.md` e `arquivo/` (histórico).

## Assuntos que cruzam pastas

### Gravação e Recuperar
- Uma **cena** é um `map.json`. `lib/mapFile.ts` lê e grava o formato (`serializeMap`, `deserializeMap`).
- A **aventura** junta várias cenas numa pasta. `adventure.json` guarda caminhos relativos (`lib/adventure.ts`). A store é `stores/adventureStore.ts`, e a gravação fica em `stores/persistenciaDaAventura.ts`.
- O disco passa por `lib/mapFileIO.ts`. A gravação é atômica: o app escreve um rascunho e depois troca o nome (`writeTextFileSafely`).
- **Recuperar**: enquanto houver trabalho não salvo, `stores/recoveryAutosave.ts` guarda uma cópia de recuperação. A cópia fica numa pasta própria em `%APPDATA%`, fora de `maps/` (`lib/recoveryCopy.ts`), e o `MainMenu` oferece abri-la.
- A Arena tem o seu próprio recuperar (`lib/arena/recuperar.ts`).
- A batalha salva vive em `stores/batalhaSalvaNaMesa.ts` e `lib/batalha/batalhaSalva*.ts`. O arquivo dela fica no último ponto salvo; a cópia do Recuperar leva a batalha da memória, junto das fichas não salvas.
- **Versão do arquivo** (`lib/formatoDosArquivos.ts`): aventura, mapa, `rpg.json`, índice das pastas e índice do acervo de formato mais novo abrem e não gravam por cima; leitura que falhou barra a gravação seguinte. O estado para a tela avisar mora em `stores/soLeituraStore.ts`.
- A névoa explorada, os donos e as notas ainda ficam no localStorage (Fase 2 do plano).

### Protocolo mestre-jogador
- Transporte: o Rust `net/server.rs` é o WebSocket. Ele entrega `net:message` ao TS do mestre e recebe `net_send`.
- No mestre, o caminho é este:
  - `net/hostBridge.ts` (`createHostBridge`) liga o transporte;
  - `parsePlayerMessage` (`net/protocol.ts`) valida;
  - `createHostSession` (`net/hostSession.ts`) decide;
  - o roteador `routeMessage` fica perto de `hostSession.ts:10654`.
- Tipos: `PlayerMessage` e `HostMessage` em `net/protocol.ts` (`PROTOCOL_VERSION = 1`), mais um `protocoloDo<assunto>.ts` por assunto.
- A vista vai como `snapshot` (tela cheia) ou `delta`/`view.patch` (`net/viewPatch.ts`).
- O que lê o fio nos dois lados mora em `lib/fio/`: `validar.ts` (os validadores básicos), `leitorTolerante.ts` (campo opcional torto sai sozinho com aviso; o pacote vale) e `rotaProtegida.ts` (cada mensagem roda isolada: erro vira aviso, sem rollback).
- No jogador, `player/playerConnection.ts` (`createPlayerConnection`, `handleMessage`) lê, valida e aplica a vista (`applySnapshot`).

### Névoa e vista do jogador
- `lib/fogFilter.ts` ⚠ (6.899 linhas) monta o recorte de cada jogador com `filterMapForPlayer` (`:2724`): visão, salas secretas, portas vistas, telhado e ajudantes.
- `lib/exploration.ts` guarda a memória do que já foi explorado.
- O desenho fica nos dois lados: `pixi/PixiCanvas.tsx` desenha o editor e `player/PlayerView.tsx` desenha o jogador. A pilha de camadas comum é `lib/camadas/ordem.ts` (diagrama `pilha-de-camadas`).

### Batalha
- **One Piece** (o padrão):
  - regra pura em `lib/batalha/`;
  - estado em `stores/batalhaFabrica.ts` + `stores/batalha/` (`golpe.ts`, `nucleo.ts`, `vez.ts`...);
  - rede em `net/batalhaNoHost.ts` + `net/protocoloDaBatalha.ts`;
  - telas em `components/batalha/`;
  - segunda janela em `batalhaJanela/`.
- **Dragon Ball Tales**: `stores/batalhaDBTStore.ts`, `net/batalhaDBTNoHost.ts`, `net/protocoloDaBatalhaDBT.ts` e `lib/dbt/`. `lib/motores.ts` escolhe o sistema.
- O balanceador e o laboratório (`lib/treino/`, `lib/laboratorio/`) rodam lutas automáticas.
- O site do Lobby reaproveita `lib/batalha/` e `components/batalha/BatalhaDoJogador.tsx` (treino e luta).

### Minijogos, puzzles e fechaduras
- O pino de minigame (`Pin.minigame`, uma união por `jogo`) fica em `types/map.ts`. O registro único é `minigames/registro.ts`.
- Cada jogo tem um par `net/<jogo>NoHost.ts` + `net/protocoloDo<jogo>.ts`: dança, pesca, tiro, fogo, bolha, alavanca, jogo de mesa, puzzle, fechadura...
- O ciclo do convite ainda está copiado dentro de `hostSession.ts` (`:9831-10654` e `:12706-13016`).
- Os jogos Godot vêm num pacote baixado do GitHub (Rust `net/minigames.rs`, `scripts/pacote-minigames.cjs`).

### Publicação
- Só por `node scripts/publicar-versao.cjs`.
- O script builda o app e o site, roda a guarda do repo público e publica o Worker, o Pages e a release no GitHub com `latest.json` assinado. O app instalado lê esse arquivo para se atualizar.
- O número da versão sai do `tauri.conf.json`. O `package.json` da raiz não é a versão do app.
- Animações e minijogos saem pelos pacotes próprios, sem instalador novo.

## Arquivos gigantes que o plano vai partir

Os números são linhas de hoje. A ordem está na Fase 3 de `docs/planos/arrumacao-2026-12/PLANO.md`.

| Arquivo | Linhas |
|---|---|
| `net/hostSession.ts` | 13.189 |
| `pixi/PixiCanvas.tsx` | 10.795 |
| `player/playerConnection.ts` | 8.122 |
| `lib/fogFilter.ts` | 6.899 |
| `player/PlayerView.tsx` | 6.560 |
| `net/hostBridge.ts` | 5.936 |
| `App.tsx` | 5.344 |
| `stores/mapStore.ts` | 4.929 |
| `net/protocol.ts` | 4.278 |
| `types/map.ts` | 3.855 |
| `player/main.tsx` | 3.597 |
| `stores/adventureStore.ts` | 3.065 |
| `lib/mapFactory.ts` | 3.042 |
| `lib/batalha/golpe.ts` | 2.261 |
| `stores/batalha/golpe.ts` | 2.128 |

Há mais arquivos acima de 1.000 linhas. A lista completa é a da guarda (`node scripts/guarda-do-codigo.cjs`).
