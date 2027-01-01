# Arquitetura do Labirinto

Mapa do país, não atlas: diz onde mora cada coisa e o que cada pasta faz. O detalhe de uma pasta grande fica no `CLAUDE.md` dela. Os diagramas ficam em `docs/diagrams/` (lista em `docs/diagrams/INDEX.md`). Conferido em 12/12/2026, no fim da Fase 3 do plano de arrumação (os gigantes partidos).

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
- `App.tsx` (823 linhas): casca do editor. Liga stores, ponte de rede, telas e atalhos. As partes moram em `doApp/`.
- `main.tsx`: entrada do editor.
- `main.css` (7.297 linhas): estilos do editor.
- `theme.ts`: cores e tokens.

| Pasta | O que mora aqui |
|---|---|
| `animacoes/` | Fontes do pacote de animações: `transicao`, `porta`, `cenario`, `textura`, `carimbo`, `golpe`, `logo`, `batalha`. São compiladas e assinadas por `scripts/pacote-animacoes.cjs` e vão para a release `animacoes`, sem instalador novo. Regras em `animacoes/README.md`. |
| `assets/` | Imagens importadas pelo código (hoje só `judge/`). |
| `batalhaJanela/` | Segunda janela da Mesa da Batalha. `MesaDaBatalha.tsx` mostra o espelho (`espelhoOP.ts`) e devolve pedidos por `protocolo.ts`. O `ping` diz se a janela está minimizada (`escondida`): aí o Edge acorda o relógio dela só uma vez por minuto, e a principal espera 3 minutos em vez de 6 s. Depois que a janela fecha, só uma nova (`ola`) ou o pedido de abrir a traz de volta: a página que morre ainda manda `ping`. |
| `carimbos/` | Catálogo da ferramenta Carimbos: os vistos de lado (`embutidos.ts`, `novos/`), os vistos de cima (`pintados/`: um arquivo por família, a ficha de todos em `tabela.ts` e a pintura num worker) e os que chegam pelo pacote (`catalogo.ts`). |
| `cenario/` | O que um pino revela em tela cheia: a moldura do "!" (estilos do pacote, prévia, `catalogo.ts`) e as catorze animações de lugar em `lugares/` (dado, motor, estilos, pintura, som e telas), que só baixam na hora de tocar. Detalhe em `cenario/CLAUDE.md`. |
| `components/` | Telas e painéis React do editor do mestre: 260 arquivos de código no topo e 26 subpastas (`batalha`, `arena`, `dbt`, `grimorio`, `livro`, `puzzles`, `secaoDasCenas`, `painelDaSala`...). `icons.tsx` (4.562 linhas) é tabela. Falam com a rede só por `servicos/` e `tipos/rede.ts`. |
| `conjuntos/` | Os conjuntos de objetos e carimbos que o mestre salva para pôr de novo: `conjuntosSalvos.ts` lê e grava `conjuntos/conjuntos.json`, na pasta de dados do app (não na da campanha). A store é `stores/conjuntosStore.ts`. |
| `doApp/` | As partes do `App.tsx` (Fase 3): os hooks do editor (`use*NoEditor`, `useDiscoDoEditor`...), as props de cada seção do painel de propriedades (`props*.ts`), a tela do editor (`telaDoEditor.tsx`), as telas fora dele, a sala aberta e o Lobby (`salaDoEditor.tsx`, `ponteDaSalaDoApp.ts`, `salaNoLobbyDoApp.ts`). Fora da pasta, só o `App.tsx` importa daqui (fora os testes). |
| `documentos/` | Documentos que o jogador lê no mapa: `tipos.ts` (o contrato, com os nomes dos papéis), `leitor.ts` (com as peças de `leituraBasica.ts`), `resolver.ts`, `Papel.tsx`, `desenhoDoPapel.ts` (o tom da cor em `tomDaCor.ts`). `cartaz/` é o cartaz de procurado: a regra pura (`regrasDoCartaz.ts`), o leitor (`lerCartaz.ts`), o desenho (`Cartaz.tsx`, `desenhoDoCartaz.ts`, `cartaz.css`) e `vitrine/`, só de desenvolvimento e provas (fora do build). O editor do mestre fica em `components/documentos/`. |
| `fechaduras/` | Minijogos de fechadura (`arrombar`, `cofre`, `lockpick`, `mecanismo`, `runas`, `senha`) e `registro.ts`. A regra fica em `lib/fechaduras/`. |
| `lib/` | Lógica sem tela: 349 arquivos de código no topo e 37 subpastas. Alguns: `fogFilter.ts`, `exploration.ts`, `mapFile.ts`, `mapFileIO.ts`, `adventure.ts`, `items.ts`, `recoveryCopy.ts` e `motores.ts` (escolhe o sistema: One Piece ou Dragon Ball). `dbt/dados/` e `mobilia/pecasNovas.ts` são tabelas. As partes dos arquivos partidos na Fase 3 moram numa pasta ao lado, e o arquivo reexporta: `nevoa/` (do `fogFilter.ts`, com `CLAUDE.md`), `fabricaDoMapa/` (do `mapFactory.ts`), `daExploracao/`, `doMapFile/`, `doMapFileIO/`, `doTokenLibrary/`, `doPersonagem/`, `doRelevo/`, `doBarranco/`, `doMobilia/`... Pastas puras (sem React, Pixi, store nem rede): `vida/` (muro `vida-pura`) e `agua/` (a água: forma, regra do passo, recorte do jogador, comporta e a sala que inunda; índice e quem chama em `agua/CLAUDE.md`). |
| `lobby-site/` | O site do Lobby. Os dados (`lobbyStore.ts`, a fila no IndexedDB, os fios de chat, mural, duelo e luta) ficam em `dados/`; as telas, em `telas/`. O servidor fica em `lobby/nuvem` (Worker) e `lobby/site/functions`. |
| `loja/` | A vitrine da loja, a mesma no mestre e na jogadora: o palco e os sons (`palco/`), a pintura por código (`arte/`), a tela dela (`jogadora/`) e as lojas guardadas (`modelos/`). Baixa só ao abrir uma loja. A tela do mestre fica em `components/loja/`, a conta em `regras/loja/` e a sessão em `net/sessao/lojaNaSessao.ts`. |
| `minigames/` | Um jogo por pasta: `abrir`, `alavanca`, `alquimia`, `armadilha`, `barril`, `bau`, `bolha`, `caixa`, `danca`, `fogo`, `mesa`, `pesca`, `tiro`. `registro.ts` é o registro único dos jogos. |
| `net/` | Rede do lado do mestre: `hostSession.ts` (regras da sessão; as partes em `sessao/`), `hostBridge.ts` (liga a sessão às stores e ao Rust; as partes em `ponte/`), `protocol.ts` (as mensagens; só reexporta `protocolo/`) e um par `<assunto>NoHost.ts` + `protocoloDo<assunto>.ts` por assunto (as mensagens da batalha em `batalha/`). Também `nuvem/` (o sincronizador com o Lobby) e `visaoDeTeste/`. Detalhe em `net/CLAUDE.md`. |
| `pixi/` | Desenho Pixi. `PixiCanvas.tsx` é o editor; a montagem, o gesto e a limpeza dele moram em `canvas/` (`canvas/ponteiro/` e `canvas/desenho/`). As partes das fichas, da água, do ambiente e dos móveis, em `fichas/`, `agua/`, `ambiente/` e `moveis/`. Os módulos `draw*`, `*Renderer`, `*Gesture` e `*NoEditor` também servem à página do jogador. Detalhe em `pixi/CLAUDE.md`. |
| `player/` | A página do jogador. `playerConnection.ts` cuida da rede e do estado (as partes em `conexao/`), `PlayerView.tsx` desenha o mapa (em `vista/`) e `main.tsx` monta a tela (em `pagina/`). O painel e o cartão do pino têm `painel/` e `cartaoDoPino/`. Detalhe em `player/CLAUDE.md`. |
| `portas/` | Animação e som da porta no mapa. |
| `preludio/` | Janela do Prelúdio (preparação da sessão). Os dados ficam em `lib/preparo/`. |
| `puzzles/` | Puzzles. `motor.ts` é puro: recebe o progresso, a mochila e a ação e devolve o progresso novo e os efeitos. Também moram aqui `tipos.ts` e `leitor.ts`; as partes deles ficam em `doMotor/` e `doTipos/`. `maquinas/` são os visuais de máquina (as imagens vêm do estúdio, `maquinas.ts` e `segundoLote.ts` dizem o que se mexe ao resolver, `sugestao.ts` escolhe o visual pelo lugar, `somDasMaquinas.ts` toca cada um no mesmo nível). O lado do host fica em `net/puzzleNoHost.ts`. |
| `regras/` | A regra do jogo que o mestre e o jogador calculam igual (alcance até o pino, congelado, ajudante, veículo, camada oculta), e `batalha/` (alcance dos selos, selos da carta, caixa REAÇÃO). Funções puras: a guarda proíbe React, Pixi, Tauri, rede, store e tela (muro `regras-puras`). Detalhe em `regras/CLAUDE.md`. |
| `screens/` | Menus: `MainMenu`, `LoadMapScreen`, `NewDungeonMap`, `LivrosScreen`, `OptionsScreen`, `RoleplayScreen`. |
| `servicos/` | Fachadas finas da rede para as telas, uma por assunto (`sessao`, `visaoDeTeste`, `minijogos`, `fechaduras`, `batalha`, `cutscene`, `sons`, `nuvem`, `membrosDoLobby`, `mochila`): só reexportam de `net/` os valores que `components/` e `screens/` usam. Detalhe em `servicos/CLAUDE.md`. |
| `sonsJanela/` | Janela destacada dos Sons. Mostra o espelho da `main` (`protocolo.ts`, `controleDaJanela.ts`). O `ping` com `escondida` e a volta depois de fechar seguem a regra da `batalhaJanela/`. |
| `stores/` | Estado zustand do mestre: `mapStore.ts` (as fatias em `mapa/`), `adventureStore.ts` (as fatias em `aventura/`), a batalha (`batalhaFabrica.ts`, `batalha/`) e dezenas de stores pequenas. Detalhe em `stores/CLAUDE.md`. |
| `texturas/` | Texturas de chão, parede e telhado desenhadas por código (`embutidas.ts`, `catalogo.ts`). |
| `transicoes/` | Transições de viagem em 3D (three), abertura de batalha e cutscene de vídeo (`motor.ts`, `catalogo.ts`). |
| `tipos/` | `rede.ts`: os tipos de `net/` que as telas usam, só `export type` (some no build). Os valores ficam em `servicos/`. Não confundir com `types/`. |
| `types/` | Tipos do arquivo do mapa. `map.ts` (566 linhas) tem `MapData` e reexporta as peças de `mapa/`, um arquivo por assunto (`fichas.ts` com `Token`, `paredes.ts` com `Wall`, `pinos.ts` com `Pin`, `portas.ts` com `DoorState`...). Importe de `types/map`. `tools.ts` tem as ferramentas. |

Subpastas com `CLAUDE.md` próprio, além das da tabela: `lib/batalha/` (regras da batalha One Piece), `components/batalha/` (telas da batalha do mestre e do jogador), `lib/nevoa/` (o recorte do jogador), `lib/importarMapa/` (o mapa pronto `.dd2vtt` e `.uvtt`), `lib/vida/` (a cabeça da rotina de NPC e da gente de fundo, pura; o relógio é `stores/vidaStore.ts`), `regras/batalha/` e algumas pastas pequenas de partes (`puzzles/doMotor/`, `lib/doRelevo/`...).

## Mapa de `desktop/src-tauri/src` (Rust)

| Arquivo ou pasta | O que mora aqui |
|---|---|
| `main.rs`, `lib.rs` | Entrada. Registra os módulos e os comandos IPC. |
| `net/` | A sala. `server.rs` (HTTP + WebSocket: serve `player.html`, recebe as mensagens com limite de tamanho e de taxa por conexão), `commands.rs` (comandos `net_*` e eventos `net:message`/`net:peer`), `conexao.rs` (prazos e tetos), `tunnel.rs` (sala pública via `cloudflared`), `media.rs` (mídia por URL), `sons.rs` (áudio liberado por conexão), `animacoes.rs` e `minigames.rs` (baixam os pacotes do GitHub e os servem), `protocolo_minigame.rs` (`minigame://` para as janelas do app). Na Fase 3, o `server.rs` ganhou os submódulos de `net/server/` (`origem.rs`: Origin, Host e o IP que conta; `arquivos.rs`: as rotas de arquivo, mídia, sons e pacotes; `dev.rs`: a página do jogador e o proxy do Vite em `tauri dev`), e os testes de `server.rs`, `commands.rs` e `sons.rs` foram para o `tests.rs` da pasta de mesmo nome. |
| `nuvem.rs` | Ponte do app com o Lobby. O Service Token fica no Credential Manager do Windows. As partes moram em `nuvem/` (`credencial.rs`, `http.rs`, `rotas.rs`, `midia.rs`, `video.rs`; os testes em `testes.rs`). |
| `ia.rs` | Assistente do mestre (Gemini). A chave fica no Credential Manager. |
| `preludio/` | Cópia de segurança no Google Drive: `google.rs` (OAuth com PKCE), `drive.rs`, `copia.rs`, `plano.rs` e o disco da janela (`disco_da_janela.rs`). Só nos testes, `drive_de_mentira.rs` faz o papel do Google. |
| `pontos/` | Os pontos da campanha (voltar no tempo): `armazem.rs` (guardar, listar, ler), `poda.rs` (limpeza até 500 MB), `lixeira.rs`, `volta.rs` (a troca dos arquivos na abertura), `no_drive.rs` (envio e volta pelo Drive), `comandos.rs` (`pontos_*`). O que entra num ponto está em `escopo.json`, que o teste da campanha também lê. |
| `registro_de_quedas.rs` | Queda do Rust e erro da sala, gravados em `erros/quedas.log` antes de o app fechar. |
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
- O disco passa por `lib/mapFileIO.ts`. A gravação é atômica: o app escreve um rascunho e depois troca o nome (`writeTextFileSafely`, em `lib/doMapFileIO/gravacaoSegura.ts`).
- **Recuperar**: enquanto houver trabalho não salvo, `stores/recoveryAutosave.ts` guarda uma cópia de recuperação. A cópia fica numa pasta própria em `%APPDATA%`, fora de `maps/` (`lib/recoveryCopy.ts`), e o `MainMenu` oferece abri-la.
- A Arena tem o seu próprio recuperar (`lib/arena/recuperar.ts`).
- A batalha salva vive em `stores/batalhaSalvaNaMesa.ts` e `lib/batalha/batalhaSalva*.ts`. O arquivo dela fica no último ponto salvo; a cópia do Recuperar leva a batalha da memória, junto das fichas não salvas.
- **Versão do arquivo** (`lib/formatoDosArquivos.ts`): aventura, mapa, `rpg.json`, índice das pastas e índice do acervo de formato mais novo abrem e não gravam por cima; leitura que falhou barra a gravação seguinte. O estado para a tela avisar mora em `stores/soLeituraStore.ts`.
- **A mesa da sala** (névoa explorada, donos das fichas, notas) vai no `adventure.json`, chave `mesa` (`lib/mesaNoArquivo.ts`, Fase 2). A mesa viva fica em `stores/mesaDaSala.ts`. Mapa solto sem aventura segue no localStorage.
- **O visual novo** (goal de 22/12/2026) grava no formato 8 do mapa, e só a cena que usa um campo novo sobe para ele. Quem lê e reconhece os campos é `lib/doMapFile/camposDoFormato8.ts` e `formato8.ts`. Na aventura entram `baralhos` (`lib/cartas/`), `barra` (`lib/barraDoMestre/`), `nevoaDoGrupo`, o calendário da `agenda` (`regras/calendario/`) e as cartas da mesa (`mesa.cartas`). O som do YouTube numa sala ou num objeto grava o formato 9 (`formato9.ts`).
- **O teste da campanha inteira** (`lib/campanhaInteira.idaEVolta.test.ts`) trava a publicação: grava pelo app, fecha, reabre e compara campo a campo. O mapa que usa tudo do visual novo fica em `lib/__fixtures__/campanhaDoVisualNovo.ts`, com a versão torta de cada campo; campo novo do mapa ou da aventura entra lá, com valor fora do padrão.

### Animações ligadas ou reduzidas
- A pessoa escolhe seguir o sistema, sempre ligadas ou reduzidas. A escolha é deste navegador: não vai para o mapa, a aventura nem a rede. O link público da mesa muda de endereço a cada abertura e não guarda nada: quem entra pelo Lobby leva a escolha de lá no fim do `#entrar=` (`animacoesNoLink` e `receberAnimacoesDoLink`).
- **Quem pergunta** usa `client/src/lib/movimento.ts` (`movimentoReduzido`, `ouvirMovimento`), no React, no Pixi e nos minigames. A guarda do código reprova `prefers-reduced-motion` escrito em qualquer outro `.ts`.
- **O CSS não muda**: as folhas continuam com `@media (prefers-reduced-motion: reduce)`, e `lib/movimentoNoCss.ts` troca a condição das regras já carregadas. Liga com `lib/ligarAnimacoes.ts`, importado no alto de cada entrada (`main.tsx`, janelas extras, `player/boot.tsx`, `lobby-site/main.tsx`).
- **A tela** mora em `components/animacoes/`: a opção (Configurações do mapa, Painel do jogador, menu da conta do Lobby) e o aviso de uma vez só, para quem está com as animações do sistema desligadas e nunca escolheu.

### Voltar no tempo (pontos da campanha)
- Um **ponto** é um retrato dos arquivos da campanha (mapas, aventura, fichas), sem imagem: `pontos/objetos/` guarda cada conteúdo uma vez, pelo hash, e `pontos/manifestos/`, a lista de cada ponto. Diagrama: `voltar-no-tempo`.
- **Nasce sozinho**: quem grava a campanha chama `pedirPonto` (`lib/pontos/pedirPonto.ts`) depois que o arquivo já está no disco. O Salvar não espera nem falha pelo ponto.
- **A ponte** com o Rust é `lib/pontos/ponteDosPontos.ts`. A ordem da volta mora em `doApp/voltarNoTempoDoApp.ts`: parar o Lobby, guardar o estado de agora, marcar a volta e reiniciar.
- **A troca acontece na abertura**, num plugin do Tauri, antes de qualquer janela ler o disco (`desktop/src-tauri/src/pontos/volta.rs`). Com o app vivo, as stores em memória gravariam o estado novo por cima.
- **O Lobby não desfaz a volta**: `net/nuvem/` manda as fichas restauradas como mudança do mestre antes de acertar com o site.
- Arquivo novo que a campanha passe a gravar precisa de regra em `pontos/escopo.json`; sem ela, o teste da campanha reprova.
- Apagar mapa, foto de ficha ou vídeo leva à lixeira dos pontos (`porNaLixeira`), para a volta trazer as imagens junto.

### Erros em arquivo
- `lib/registroDeErros.ts`, ligado por `lib/ligarRegistroDeErros.ts` na primeira linha de cada entrada do app, grava erro solto, promessa sem dono, `console.error` e `console.warn` em `erros/erros.log`, na pasta de dados. As janelas extras mandam o erro à `main`, a única com acesso ao disco.
- A mensagem sai sem caminho do Windows, IP, e-mail, código de sala nem texto de ficha. A página do jogador e o site do Lobby ficam de fora.

### Protocolo mestre-jogador
- Transporte: o Rust `net/server.rs` é o WebSocket. Ele entrega `net:message` ao TS do mestre e recebe `net_send`.
- No mestre, o caminho é este:
  - `net/hostBridge.ts` (`createHostBridge`) liga o transporte; o `onMessage` mora em `net/ponte/mensagensNaPonte.ts`;
  - `parsePlayerMessage` (`net/protocolo/leitorDoJogador.ts`, reexportado por `net/protocol.ts`) valida;
  - `createHostSession` (`net/hostSession.ts`) decide;
  - o roteador `routeMessage` mora em `net/sessao/rotaNaSessao.ts`, e cada tratador, no `net/sessao/<assunto>NaSessao.ts` dele.
- Tipos: `PlayerMessage` (`net/protocolo/mensagensDoJogador.ts`) e `HostMessage` (`net/protocolo/todasAsMensagensDoMestre.ts`), reexportados por `net/protocol.ts`; `PROTOCOL_VERSION = 1` em `net/protocolo/versaoDoProtocolo.ts`. Mais um `protocoloDo<assunto>.ts` por assunto.
- A vista vai como `snapshot` (tela cheia) ou `delta`/`view.patch` (`net/viewPatch.ts`). A lista do grupo também viaja no remendo, para quem avisou que entende (`grupo: true`); página antiga recebe a tela cheia quando o grupo muda.
- O que lê o fio nos dois lados mora em `lib/fio/`: `validar.ts` (os validadores básicos), `leitorTolerante.ts` (campo opcional torto sai sozinho com aviso; o pacote vale) e `rotaProtegida.ts` (cada mensagem roda isolada: erro vira aviso, sem rollback).
- No jogador, `player/playerConnection.ts` (`createPlayerConnection`, `handleMessage`) lê e valida; o leitor de cada mensagem mora em `player/conexao/despacho*.ts`, e a vista é aplicada em `player/conexao/telaDoMestre.ts` (`applySnapshot`).

### Névoa e vista do jogador
- `lib/fogFilter.ts` (765 linhas) é a porta: `filterMapForPlayer` (`:118`) monta o recorte de cada jogador. As fases (visão, salas secretas, portas vistas, telhado, ajudantes) moram em `lib/nevoa/` (`fase*.ts`; o `CLAUDE.md` de lá lista cada módulo).
- `lib/exploration.ts` guarda a memória do que já foi explorado.
- O desenho fica nos dois lados: `pixi/PixiCanvas.tsx` desenha o editor (montagem em `pixi/canvas/`) e `player/PlayerView.tsx` desenha o jogador (módulos em `player/vista/`). A pilha de camadas comum é `lib/camadas/ordem.ts` (diagrama `pilha-de-camadas`).
- A vista do jogador (item 10: retrato do prédio, vistas do alto, olhar para baixo): a regra em `regras/vistaDoPredio.ts` e `regras/olharParaBaixo.ts`; o corte de cada jogadora em `net/vistaDoPredioNoHost.ts`; o painel do mestre e a miniatura do andar de baixo no mapa dele em `components/vista/`; a arte pronta, o compositor do retrato e as cores do andar de baixo em `lib/vista/` (`arteDaVista.ts`, `comporRetrato.ts`, `coresDaVista.ts`); o desenho dela em `player/vista/` (`VistaDoPredioNaTela.tsx`, `aberturasNaCena.ts`, `desenhoDaAbertura.ts`).
- O fundo da cena (26/12/2026: mar, campo, túnel, nuvens e mais onze, atrás do mapa): o dado é `MapData.ladoDeFora` (formato 13, `lib/doMapFile/formato13.ts`); a regra em `regras/fundoDaCena.ts`; os desenhos, em ladrilho que repete sem emenda, em `lib/vista/fundos/`; o palco dos dois lados em `pixi/fundoDaCena.ts`; o painel em `components/fundo/`.

### Batalha
- **One Piece** (o padrão):
  - regra pura em `lib/batalha/`;
  - estado em `stores/batalhaFabrica.ts` + `stores/batalha/` (`golpe.ts` com as partes em `doGolpe/`, `nucleo.ts`, `vez.ts`...);
  - rede em `net/batalhaNoHost.ts` + `net/protocoloDaBatalha.ts` (só reexporta; as mensagens e os leitores moram em `net/batalha/`);
  - telas em `components/batalha/`;
  - segunda janela em `batalhaJanela/`.
- **Dragon Ball Tales**: `stores/batalhaDBTStore.ts`, `net/batalhaDBTNoHost.ts`, `net/protocoloDaBatalhaDBT.ts` e `lib/dbt/`. `lib/motores.ts` escolhe o sistema.
- O balanceador e o laboratório (`lib/treino/`, `lib/laboratorio/`) rodam lutas automáticas.
- O site do Lobby reaproveita `lib/batalha/` e `components/batalha/BatalhaDoJogador.tsx` (treino e luta).

### Minijogos, puzzles e fechaduras
- O pino de minigame (`Pin.minigame`, uma união por `jogo`) fica em `types/mapa/pinos.ts` (importe por `types/map`). O registro único é `minigames/registro.ts`.
- O PINO NOVO (31/12/2026) é o `Pin` com `estilo`: a regra em `regras/pinos/`, a camada em `pixi/pinos/`, a tela do mestre em `components/pinos/` (ligada em `doApp/pinosNoEditor.tsx`), o recorte em `lib/nevoa/pinoNovoParaJogador.ts`, a sala em `net/sessao/pinosNaSessao.ts` e o cartão dela em `player/pinos/`. Sem `estilo`, é o pino de antes. Diagrama: `docs/diagrams/pinos-no-programa.html`.
- Cada jogo tem um par `net/<jogo>NoHost.ts` + `net/protocoloDo<jogo>.ts`: dança, pesca, tiro, fogo, bolha, alavanca, alquimia, jogo de mesa, puzzle, fechadura...
- A vida do convite (chamada, pronta, jogando, terminou, recusou, saiu) é uma regra só, `regras/convite/`: o mestre a segue por `net/conviteDoMinijogo.ts` e a página por `player/conexao/conviteNaTela.ts`. Minijogo novo com convite entra lá. O pedido, as jogadas e os `metodosDosConvites` do mestre ficam em `net/sessao/minijogosNaSessao.ts`, e os painéis dele, em `net/ponte/minijogosNaPonte.ts`.
- `regras/alquimia/`: a mesa de alquimia (ingredientes, receitas, a qualidade do frasco e a conta que gasta e entrega). Receita nova é uma linha de `tabela.ts`. O jogo é `minigames/alquimia/`, e a conta que vale é a de `net/alquimiaNoHost.ts`. A mistura livre mora em `regras/alquimia/livre/`, que só o mestre importa; o caderno do grupo é `Adventure.alquimia` (`stores/alquimiaDoGrupoStore.ts`), e a tela do mestre é `components/alquimia/`.
- Os jogos Godot vêm num pacote baixado do GitHub (Rust `net/minigames.rs`, `scripts/pacote-minigames.cjs`).

### Cronômetro
- **A regra** (pura, dos dois lados) mora em `regras/cronometro.ts`: o restante num instante (`restanteEm` no mestre; `restanteDesde` na página, que conta da chegada da lista), o zero, as ações devidas (o "Segurar" cancela), quem vê (`vistoPorTodas`, `jogadorVeOCronometro`), o mm:ss e a forma guardada na mesa (sempre pausada).
- **O estado** é da sessão, fora do desfazer: `stores/cronometroStore.ts`, gravado no `adventure.json` (chave `mesa.cronometros`, por `stores/mesaDaSalaNoApp.ts`).
- **O mestre**: o painel do topo da sala (`components/painelDaSala/Cronometro.tsx`, lido de `regras/` e `stores/`) e o atalho com as pastilhas (`doApp/cronometroDoMestre.tsx`); o vigia do zero (mesmo arquivo) marca o zero e dispara as ações do mestre (tremer, pausar a cena, trocar o estado do mundo).
- **O fio**: `net/cronometroNoHost.ts` (lista branca: nunca a cena, as ações nem o "Segurar"; a frase só depois do zero) + `net/protocoloDoCronometro.ts` (a mensagem, o reenvio de 10 s e o prazo sem notícia da página). A ponte `net/ponte/cronometroNaPonte.ts` assina a store e manda a cada jogador em jogo a lista que ele vê.
- **O jogador**: `player/conexao/despachoDoCronometro.ts` guarda a lista e o instante da chegada; `player/pagina/Cronometro.tsx` (montado em `recadosERespostas.tsx`, fora do mapa) conta sozinho, toca o tique dos últimos 10 s (`somDoTique.ts`) e some sem notícia.
- Prova por cliques: `client/e2e/cronometro-jornada.spec.ts` (provas em `docs/design/mecanicas/cronometro/`).

### Barra de atalhos do mestre
- **O dado**: `Adventure.barra`, no `adventure.json`. Os tipos, o leitor, o alvo de cada casa, o acionar e o pacote do arrasto são puros e moram em `lib/barraDoMestre/`; as casas mudam por `stores/aventura/fatiaDaBarra.ts`. Ligada, travada e página são do computador (`lib/barraDoMestre/preferencia.ts`, `stores/barraDoMestreStore.ts`).
- **A tela** é `components/barraDoMestre/`, no pé do mapa, com a ficha "Barra de atalhos" na página Mesa. Shift+1 a Shift+0 usam as casas; 1 a 9 puras seguem dos Sons.
- **Para algo virar arrastável até ela**: `levarNoArrasto` (arrasto do navegador: som, alavanca, rolagem) ou `useSoltarNaBarra` (arrasto de ponteiro: cena em `ScenesSection.tsx`, personagem em `useArrastoDaLinha.tsx`), os dois em `components/barraDoMestre/levar.ts`. A linha de "Objetos do mapa" já entra pelo pacote dela.
- **O que a casa faz** passa pelos caminhos que já existiam (`components/barraDoMestre/meiosDoApp.ts`). O som toca pela `PaginaSons`, dona do motor e da ponte, que registra o `tocador` na store.
- **Nada da barra vai ao fio**: a mesa recebe só o efeito (o som, a porta que abre, a rolagem à vista). O formulário de dados é o mesmo da jogadora, e por isso o puxador "Levar à barra" entra por fora (`depoisDoRolar`, só no `DiceDock`).
- Prova por cliques: `client/e2e/goal-2212-barra.spec.ts`.

### O visual novo e o editor (goal de 22/12/2026)
- `regras/sombra/`: o sol da cena, a altura de cada peça e a sombra dela no chão. Quem pinta é `pixi/sombra/`, no editor, na jogadora e na imagem exportada.
- `regras/bordas/`: o capim, a pedra e a folha que nascem sozinhos na beira de trilha e água. Quem pinta é `pixi/bordas/`; o recorte dela é `lib/nevoa/bordasParaJogador.ts`.
- `regras/copas.ts`: a copa da árvore que cobre o chão, abre em volta da ficha e, se o mestre ligar, esconde quem está embaixo. Quem pinta é `pixi/copas/`.
- `regras/caverna/`: a rocha em que o mestre cava com o mouse, a linha da beira dela e o que ela segura (passo, olhar, luz e som). Quem pinta é `texturas/caverna/`, pelos azulejos de `pixi/caverna/`, no editor, na jogadora e na imagem exportada; o cartão é `components/caverna/`; o recorte dela é `lib/nevoa/cavernaParaJogador.ts`. A água, a lava e as luzes que a ferramenta põe são `Agua` e `Prop` comuns, marcadas com `daCaverna` (só do mestre); o escuro da caverna é só desenho. O nível de cada célula (alto, fundo, abismo) e as pontes dela entram na malha de `regras/relevo/`, que segue a única regra de altura. `regras/caverna/pronta/` faz a caverna inteira de um botão, num worker chamado por `stores/cavernaPronta.ts`.
- `regras/cidade/`: a cidade de casas leves (bairro, rua, muralha, quem mora). A cidade inteira pelo botão está em `regras/cidade/pronta/`, e a costeira e o arquipélago em `regras/cidade/mar/`: o mar é uma água comum com a terra em anéis (`Agua.ilhas`), e a rua que o cruza guarda onde é ponte, píer ou balsa (`FloorPiece.obra`). O estilo "Branca e azul" e os moinhos (`cidade.estilo`, `cidade.moinhos`) valem para qualquer tipo: a conta em `regras/cidade/estilo.ts`, a pintura em `texturas/cidade/branca/`. A capital com monumentos em que se entra está em `regras/cidade/imperio/` (pintura em `texturas/cidade/imperio/`), e o chão em volta de qualquer cidade (grama, deserto, areia de ferro) em `regras/cidade/emVolta/` (pintura em `texturas/cidade/terreno/`, tempestade em `pixi/ambiente/tempestadeDeFerro.ts`). A conta roda num worker (`stores/cidade/`), quem pinta é `texturas/cidade/` e `pixi/cidade/`, o cartão é `components/cidade/`, e o recorte da jogadora sai de `lib/nevoa/cidadeParaJogador.ts`, `ruaEmTrechos.ts` e `marEscondido.ts`.
- `regras/construtor/`: o Construtor de cidade, a conta do que vai tomar o lugar de Bairro, Zona e População: forma do bairro, rua, casa, água, muro e gente num modelo só, com ida e volta para a cidade do mapa, guardado só no arquivo do mestre (`cidade.construtor`, formato 82). O que o mapa não sabia guardar (praça, plantação, planta, telhado de forma e cor livres) é pintado em `texturas/cidade/construtor/`. A conta roda no worker da cidade, chamada por `stores/construtor/`. A tela é `components/construtor/`: a barra e as gavetas, a ficha na página da esquerda e, por cima do mapa, as alças, o rascunho e a barrinha. O nome que o mestre conta à jogadora é `regras/construtor/nomes.ts`, com o recorte em `lib/nevoa/nomesParaJogador.ts` (plano em `docs/planos/construtor/PLANO.md`).
- `regras/paredeCurva/`: a parede curva (arco, S e à mão), guardada como um grupo de paredes retas com a curva anotada. O passo, o olhar, a luz e a névoa leem os pedaços como paredes comuns. A alça é `pixi/paredeCurvaGesture.ts`, o traçado é `pixi/canvas/ponteiro/tracoCurvo.ts` e o painel, `components/livro/CurvaDaParede.tsx`.
- `regras/relevo/`: o chão com altura, de -5 a +20 (montanha, penhasco, pincel, escada, rampa e ponte), e o que ele segura: passo, olhar, luz e empurrão. É a única regra de altura do chão. Quem pinta é `texturas/relevo/`, pelos azulejos de `pixi/relevo/`, no editor, na jogadora e na imagem exportada; o cartão é `components/relevo/`; o recorte dela é `lib/nevoa/relevoParaJogador.ts` (diagrama `relevo-com-altura`).
- A água no relevo: o rio e o lago são `Agua` comuns, e `regras/relevo/` abre a garganta e o leito deles. As quedas são de `lib/agua/cachoeiraNoRelevo.ts` e a cortina de `pixi/cachoeiraDoMapa.ts`. A escada e a ponte no caminho num clique só: `lib/caminhamento/passagens.ts`, usada pela ficha que anda sozinha e pelo clique da jogadora (`lib/knownPath.ts`).
- O vulcão: a montanha do Relevo com boca (`regras/relevo/vulcao.ts`), com a lava como `Agua` comum. A erupção é `regras/erupcao.ts` (regra, pelo relógio), `lib/nevoa/erupcaoParaJogador.ts` (o que a jogadora vê ou sente) e `pixi/erupcao/` (o desenho, igual nos dois lados); o cartão é `components/relevo/CartaoDoVulcao.tsx`.
- A água viva e a lava que fere: a cara nova mora em `lib/agua/viva.ts` e `pixi/agua/aguaViva.ts`, as quedas de relevo e caverna em `lib/agua/quedasDaCena.ts`, e o dano em `regras/lavaQueFere.ts` (na mesa ele só propõe, por `doApp/vigiaDaLava.tsx`).
- A atmosfera (o clima inteiro num clique): `types/mapa/atmosfera.ts` (a escolha guardada), `regras/atmosfera/` (as doze prontas, qual vale agora, os raios pelo relógio, o que muda no jogo), `pixi/atmosfera/` (céu, véu, névoa baixa e raio, no editor e na jogadora), `lib/sons/somDaAtmosfera.ts`, `net/sessao/atmosferaNaSessao.ts` e `raiosNaSessao.ts` (cada jogadora recebe só os números, e o lugar do raio só se o vê) e `components/atmosfera/` (o cartão com as miniaturas vivas). Diagrama: `docs/diagrams/atmosfera.html`.
- O mapa do mundo (continente ou planeta numa folha): `types/mapa/mundo.ts` (a receita guardada na cena, formato 76), `regras/mundo/` (a conta, o que o grupo conhece e a folha da jogadora), `mundo/` (os trabalhadores e o pintor, os mesmos dos dois lados), `components/mundo/` (o mapa, a barra, o painel e os cartões do mestre), `stores/mundo/` (o que está na tela e o tempo da viagem), `doApp/lugarDoMundo.ts` (a cena de cada lugar), `net/ponte/mundoNaPonte.ts` (a folha cortada) e `player/mundo/` (a tela dela). Diagrama: `docs/diagrams/mapa-do-mundo.html`.
- Os lugares e as cenas prontas: `regras/lugares/` (a planta, o que o mestre mexeu, e `terrenoDaSombra.ts`, que diz se cabe onde ele aponta) e `regras/cenaPronta/` (as quatro cenas); `stores/mapa/fatiaDosLugares.ts` põe, muda, leva e tira num passo só. O lugar, a base ou a megaestrutura na mão é `stores/sombraDoLugarStore.ts`, e a sombra no mapa é `components/lugares/SombraDoLugarNoMapa.tsx`. Nada disso vai à jogadora.
- As bases da Marinha: `regras/marinha/` faz a planta por semente (num worker, `conta.worker.ts`) e a levanta no mapa como paredes, portas, chãos, objetos e gente comuns; `stores/mapa/fatiaDaMarinha.ts` põe, refaz e tira num passo só do desfazer; o painel é `components/marinha/`. A muralha em que se anda é `regras/muralha/`: relevo no mesmo piso, com a altura vinda da peça.
- As megaestruturas (torre-fábrica no buraco, muralha-barragem): `regras/megaestruturas/` faz a planta por semente (num worker, `conta.worker.ts`) e a levanta com peças comuns do mapa; `stores/mapa/fatiaDasMegas.ts` põe, refaz e tira num passo só; o painel é `components/megaestruturas/`. A lista delas mora em `MapData.megaestruturas` e nunca vai à jogadora.
- `regras/calendario/`: a data, as luas, as estações e a hora solar da campanha. A tela é `components/calendario/`, e a data vai à jogadora por `net/campanha/dataNoHost.ts`.
- `regras/interior/regua/`: a régua que diz se uma sala mobiliada faz sentido (a lista de faltas). Só os testes e a medição a usam.
- `lib/edicaoEmMassa/`: mudar vários de uma vez (cor, material, tamanho, cadeado) e quem sai no Delete. A tela é `components/edicaoEmMassa/`.
- `lib/fundo/`: a imagem de fundo cortada para a jogadora, só no que ela já conhece, com o segredo coberto pelo chão ou pela parede do lado. Quem manda é `net/sessao/fundoNaSessao.ts` e `net/ponte/fundoNaPonte.ts`.

### Publicação
- Só por `node scripts/publicar-versao.cjs`.
- O script builda o app e o site, roda a guarda do repo público e publica o Worker, o Pages e a release no GitHub com `latest.json` assinado. O app instalado lê esse arquivo para se atualizar.
- O número da versão sai do `tauri.conf.json`. O `package.json` da raiz não é a versão do app.
- Animações e minijogos saem pelos pacotes próprios, sem instalador novo.

## Onde foi parar cada gigante (Fase 3)

A guarda (`node scripts/guarda-do-codigo.cjs`) imprime 0 arquivos de lógica acima de 1.000 linhas e trava arquivo novo acima disso. Cada gigante virou fachada: o arquivo ficou no mesmo lugar, reexporta tudo o que exportava, e o código mora na pasta ao lado. Importe da fachada, como sempre; código novo vai no módulo da pasta.

| Arquivo | Linhas antes | Linhas hoje | As partes |
|---|---|---|---|
| `net/hostSession.ts` | 13.189 | 770 | `net/sessao/` |
| `pixi/PixiCanvas.tsx` | 10.795 | 651 | `pixi/canvas/` (`ponteiro/`, `desenho/`) |
| `player/playerConnection.ts` | 8.122 | 781 | `player/conexao/` |
| `lib/fogFilter.ts` | 6.899 | 765 | `lib/nevoa/` |
| `player/PlayerView.tsx` | 6.560 | 782 | `player/vista/` |
| `net/hostBridge.ts` | 5.936 | 876 | `net/ponte/` |
| `App.tsx` | 5.344 | 823 | `doApp/` |
| `stores/mapStore.ts` | 4.929 | 510 | `stores/mapa/` |
| `net/protocol.ts` | 4.278 | 29 | `net/protocolo/` |
| `types/map.ts` | 3.855 | 566 | `types/mapa/` |
| `player/main.tsx` | 3.597 | 462 | `player/pagina/` |
| `stores/adventureStore.ts` | 3.065 | 885 | `stores/aventura/` |
| `lib/mapFactory.ts` | 3.042 | 906 | `lib/fabricaDoMapa/` |
| `lib/batalha/golpe.ts` | 2.261 | 696 | `lib/batalha/doGolpe/` |
| `stores/batalha/golpe.ts` | 2.128 | 511 | `stores/batalha/doGolpe/` |

Os outros que passavam de 1.000 linhas seguiram o mesmo molde, com a pasta `do<arquivo>/` ou `da<arquivo>/` ao lado (por exemplo `lib/batalha/doCombate/`, `player/painel/`, `components/batalha/doMenu/`); o `CLAUDE.md` da pasta conta o detalhe. Fora da catraca ficam as tabelas e o estilo listados em `scripts/guarda-do-codigo.config.json` (`components/icons.tsx`, `lib/mobilia/pecasNovas.ts`, `lib/dbt/dados/`, `animacoes/`...) e o `main.css`.
