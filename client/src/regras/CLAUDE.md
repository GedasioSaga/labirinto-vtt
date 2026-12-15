# client/src/regras: a regra do jogo, uma vez só

## O que mora aqui
A regra que o mestre (`net/hostSession.ts` e os módulos de `net/sessao/`, que decidem) e o jogador (`player/` e `lib/pinTravelers.ts`, que só pede e mostra) calculam igual. Um arquivo por assunto, e cada um tem o seu `<assunto>.test.ts`.

## A regra de pureza
- Só funções puras: entra dado, sai resposta. Sem React, Pixi, Tauri, rede, store nem tela.
- Pode importar `types/` e `lib/` puro. Nunca `net/`, `stores/`, `components/`, `pixi/`, `player/` nem `screens/`.
- O muro `regras-puras` de `scripts/guarda-do-codigo.config.json` confere isso: rode `node scripts/guarda-do-codigo.cjs`.
- Mudou a regra aqui: muda no app e no site juntos. Não copie a conta para fora; importe daqui.

## As funções e quem chama
- `alcance.ts` (antes: `tokenReachesPin` em `lib/items.ts` e `lib/doorReach.ts`, `tokenAlcancaPino` em `lib/ferrolho.ts`):
  - `alcancaPino(ficha, ponto, grid, pelosObjetos?)`: `net/sessao/` (chegadas, minijogos, movimento, portas e pinos, puzzles, viagens), `player/pagina/usarDocumentos.ts` e `usarPinoAbertoEPuzzle.ts`, `lib/pinTravelers.ts`, `lib/nevoa/pinosParaJogador.ts`, `lib/itemNoMapa.ts` e `lib/doorReach.ts`;
  - `ALCANCE_DE_TOQUE_CASAS` e `raioDaFicha`: `lib/doorReach.ts` (`DOOR_REACH_CELLS`, `tokenRadiusOf`) e `lib/items.ts` (`ITEM_REACH_CELLS`).
- `congelado.ts` (antes: o `congelado === true` escrito à mão):
  - `estaCongelada(ficha)`: `lib/congelar.ts` (reexporta; `net/sessao/` e `doApp/telaDoEditor.tsx` leem por lá), `lib/moveValidation.ts`, `lib/pinTravelers.ts`, `lib/nevoa/fichasParaJogador.ts`, `components/livro/FichaDoToken.tsx`, `player/vista/fichas.ts`, `player/PlayerEscada.tsx`, `player/conexao/movimento.ts`, `player/congeladoNotice.ts`.
  - Não vale para o `member.congelado` de `lib/grupoPorCena.ts` e `components/GrupoCompacto.tsx`: é o `PartyMember`, outro tipo.
- `ajudante.ts` (antes: `isHelper` no jogador e o "próprias, senão todas" à mão):
  - `quemPodeIrAFrente(minhas, ehAjudante)`: `net/sessao/viagensNaSessao.ts` (`travelCandidates`, injeta os empréstimos) e `lib/pinTravelers.ts` (injeta o `contrato` do recorte).
- `veiculo.ts` (antes: `ridesWithoutDriving` no mestre, `vaiSemDirigir(token)` no jogador e `aboardOf` no recorte):
  - `marcaABordo(map, tokenId)`: `lib/nevoa/faseDasFichasELuzes.ts` (a marca `aBordo` do recorte) e `net/sessao/viagensNaSessao.ts`;
  - `vaiABordoSemDirigir(marca)`: `net/sessao/viagensNaSessao.ts` (`validTravel`) e `lib/pinTravelers.ts`.
  - O texto do motivo da recusa (`congelado`, `far`, "A bordo") continua diferente entre o mestre e o cartão: é decisão do dono.
- `camadas.ts` (antes: os `hidden.includes('salas' | 'paredes' | 'portas')` à mão):
  - `planoVisivel(hidden)` e `paredesVisiveis(walls, hidden)`: só `player/vista/` (`camadasDoMapa.ts`, `chaoDoMapa.ts`, `chaoNaCena.ts`, `nevoaNaCena.ts`, `redesenho.ts`).
  - O mestre lê pelo mapa v2 (`contextoDeCamadas`); `pixi/` não usa isto, senão muda o minimapa dele.
- `cronometro.ts` (CRONÔMETRO, 14/12/2026; veio de `lib/` na volta 1 do conselho): o restante num instante, o zero, as ações devidas (Segurar cancela), a forma guardada na mesa (sempre pausada) e a leitura tolerante dela.
  - Quem chama: `stores/cronometroStore.ts`, `stores/mesaDaSalaNoApp.ts`, `lib/mesaNoArquivo.ts`, `doApp/cronometroDoMestre.tsx` (o vigia do zero), `components/painelDaSala/Cronometro.tsx` (tela do mestre, direto daqui), `net/cronometroNoHost.ts` e `net/protocoloDoCronometro.ts` (o fio) e `player/pagina/Cronometro.tsx` (`formatarTempo` e `restanteDesde`: o mesmo mm:ss e a mesma conta do restante dos dois lados).
  - `vistoPorTodas` (Todos ou mapa solto): `jogadorVeOCronometro`, o abalo do vigia e o "Todos veem" do cartão do mestre.
- `pocas.ts` (POÇAS DE LÍQUIDO, 15/12/2026): os líquidos numa tabela só (`LIQUIDOS_DA_POCA`: nome, cor, brilho, contorno fino, corpo e miolo, que o desenho lê), os limites do raio e dos efeitos (`FaixaDoEfeito`), o teto de poças do mapa (`TETO_DE_POCAS`), os efeitos como vão ao mapa e ao arquivo (`efeitosLimpos`), a poça num ponto, a poça PISADA (entrou numa com efeito ligado; ficar dentro não conta) e a frase do aviso.
  - Quem chama: `components/PocaControls.tsx`, `stores/mapa/fatiaDasPocas.ts`, `stores/ferramentaDaPoca.ts`, `pixi/pocaNoEditor.ts`, `pixi/pocasDoMapa.ts`, `lib/doMapFile/pocasDoArquivo.ts` e `doApp/vigiaDasPocas.tsx` (o aviso na Caixa do mestre). Os efeitos só avisam; quem aplica é o mestre.
- `corpoNaTela.ts` (O CORPO NA TELA, 15/12/2026): os 3 efeitos que o mestre liga na aventura (vida baixa com limiar, veneno, bêbado; cada um com força), a leitura tolerante (`lerCorpoNaTela`, e `limiarLido` para o limiar sozinho), o que vai ao fio (`corpoParaOFio`, só os ligados) e o efeito de uma ficha (`efeitosDoCorpo`: vida abaixo do limiar, `envenenado` e a condição com `efeitoNaTela`) e da jogadora (`efeitosDaJogadora`, só as fichas DELA, o maior de cada).
  - Quem chama: `lib/adventure.ts` (o campo `corpoNaTela`), `lib/condicoesProprias.ts` (`ehEfeitoNaTela`), `lib/condicoes/fabrica.ts` (`EFEITO_DO_ENVENENADO`: o Envenenado de fábrica mostra o mesmo efeito que a regra acende), `net/sessao/recorteNaSessao.ts` (o snapshot e a chave da sessão), `player/conexao/despachoDaTela.ts` (a leitura), `player/main.tsx` (o efeito da tela dela), `player/efeitosDaTela/corpoNaCamera.ts` (`SEM_EFEITOS_DO_CORPO`: com movimento reduzido, a câmera para) e `components/CorpoNaTelaSection.tsx` (Grupo › O corpo na tela, com `limiarLido` no campo do limiar).
- `chuvaDeFogo.ts` (CHUVA DE FOGO, mecânica 7, 15/12/2026; veio de `lib/` na volta 2 do conselho): o movimento das pedras pelo relógio de parede (`pedrasNoInstante`, com `AJUSTE_DA_CHUVA_DE_FOGO`), o abrigo (`criarTesteDoAbrigo`, `abrigoDoMestreNoPiso`), o dano a céu aberto (`danoDaChuvaDeFogo`, `danoDoCeuNaFicha`), a Sala que acende (`salaQueAcende`) e a volta do relógio do Ambiente (`VOLTA_DO_RELOGIO_DO_AMBIENTE_S`). A leitura do dado e os padrões ficam em `lib/ambiente.ts`.
  - Quem chama: `pixi/ambiente/chuvaDeFogo.ts` (o desenho, no editor e no jogador), `pixi/drawAmbiente.ts` (a volta do relógio), `doApp/useVigiaDaChuvaDeFogo.ts` (o "Pôr fogo" na Caixa), `stores/mesaDaAventura.ts` (`mesa.danoDoCeu`), `components/livros/BalanceadorDaLuta.tsx` (o dano da cena aberta no balanceador), `regras/chuvaDeFogo.test.ts` e `e2e/prova-chuva-de-fogo.spec.ts`.
- `vida/diaNoArquivo.ts` (ROTINA DE NPC, R2.1, 15/12/2026): a leitura tolerante do jeito e do dia do `Token.vida` (`lerJeito`, `lerDia`; uma hora torta tira o dia inteiro, e a vida fica). Quem chama: `lib/doMapFile/vidaDoArquivo.ts`. Teste: `vida/diaNoArquivo.test.ts` (ida e volta pelo `serializeMap`).
- `vida/jeitos.ts` (ROTINA DE NPC, R2.2): os 5 jeitos de fábrica (`JEITOS`: o que faz de Dia, Tarde e Noite e a velocidade), os números do palpite (`PALPITE_CASAS` 20, `RONDA_DE_FABRICA`, `PERTO_DO_BICHO_CASAS`), `linhaDoPeriodo` (com "Sempre igual") e `mudaNaHora`. Decisão pelo recomendado (15/12): o Guarda fica de vigia à Noite (no protótipo rondava as três horas). Quem chama: `lib/vida/jeitos/palpite.ts`, `lib/vida/dia.ts` e `components/vida/`.
- `vida/onda.ts` (ROTINA DE NPC, R3.1, 15/12/2026; veio de `lib/vida/ouvir.ts`, que agora só reexporta): a ONDA DO BARULHO casa por casa (casa livre 1, diagonal 1,4, porta fechada ou trancada mais 4, parede e porta secreta mais 8, porta aberta 0; os custos são opção, `CustosDoSom`), `quemOuviu` (claro até a metade do alcance), a SALA SECRETA que segura o som (`ondaDoBarulhoNaCena`: a mancha para na parede até "Deixar ouvirem"; quem está dentro ouve), `suspeitaPeloBarulho` (barulho só chama: no máximo 99) e `reacaoAoBarulho` (vai, olha ou, no terceiro no mesmo lugar, arisco por 120 s). Quem chama: `lib/vida/ouvir.ts`, `lib/vida/barulho.ts`, `lib/nevoa/vidaParaJogador.ts` e o ruído da sessão (R3.3). Teste: `vida/onda.test.ts` (a tabela do `DESENHO.md` §3).
- `vida/passo.ts` (R3.1): o ANEL DO PASSO (`alcanceDoPasso`: parado 0; até 3 casas em 3 s, 1; até 8, 3; mais, 7). Ainda sem quem chame: entra com a Furtividade (R5). Teste: em `vida/onda.test.ts`.
- `batalha/`: as regras da batalha (alcance dos selos, selos da carta, caixa REAÇÃO). Leia o `CLAUDE.md` de lá.

## Como testar
- Um assunto: `cd client; npx vitest run src/regras/alcance.test.ts`.
- Tudo daqui: `npx vitest run src/regras/`.
