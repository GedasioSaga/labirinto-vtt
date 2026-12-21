# Fechaduras: minigames para abrir portas trancadas

## O pedido (30/11/2026, ~20h, literal)

> "Eu quero fazer algo na porta eu quero adicionar um minigame para abrir portas trancadas 1-lock pick porta simples de madeira, para fazer o minigame tem que ter o item lock pick ae você adiciona 2-É tipo um maquinario que tem que colocar na forma certa para abrir tudo certinho e tambem pode ter ou não um peça faltando, isso é para porta de ferro. 3-Eu quero um para porta tecnologia que tem que colocar uma senha e queria pelo menos mais 3 tipos você decide"

Os 3 a mais são decisão do Claude: Cofre de disco, Selo rúnico e Arrombar.

## Os 6 tipos

Cada porta trancada pode ter uma fechadura. Toda fechadura tem **dificuldade** (Fácil, Normal, Difícil; padrão Normal) e as opções do tipo, todas com padrão. "Tentar de novo" é sempre possível, salvo o que a opção do tipo diz.

| # | Tipo | Porta sugerida | O que o jogador faz | Ao falhar | Opções da porta (padrão) |
|---|------|----------------|---------------------|-----------|--------------------------|
| 1 | **Lock pick** | madeira simples | Gira a tensão e acha o ponto de cada pino antes de o tempo acabar (tensão demais quebra). **Exige um "Lock pick" na mochila** (o host recusa sem ele). | O lock pick pode quebrar e sair da mochila: Fácil 10%, Normal 25%, Difícil 40%. | "O lock pick pode quebrar" (ligado) |
| 2 | **Mecanismo** | ferro | Engrenagens e alavancas a pôr na forma certa até tudo encaixar. Pode faltar uma peça: o encaixe vazio aparece e só fecha com o item na mochila (gasta a peça). | Nada quebra; tenta de novo. | "Falta uma peça" (desligado), o nome da peça (item) e "onde ela está" (nota só do mestre) |
| 3 | **Senha** | tecnologia | Teclado: digita a senha e confere. A senha **nunca** viaja ao jogador: o host confere. | Senha errada. Pode travar depois de N erros (aí só o mestre destrava). | Senha ("1234"), dica (vazia), "Trava depois de N erros" (0 = nunca) |
| 4 | **Cofre de disco** | cofre | Gira o disco e sente/ouve o clique de cada número (a combinação sai da semente da porta). | Nada quebra; tenta de novo. | Só a dificuldade (quantos números e o tamanho da janela do clique) |
| 5 | **Selo rúnico** | pedra antiga | Anéis que giram juntos (girar um arrasta o vizinho) até alinhar os símbolos. | Nada quebra; tenta de novo. | Só a dificuldade (número de anéis e acoplamento) |
| 6 | **Arrombar** | qualquer porta | Sem ferramenta: barra de força com tempo; a Força da ficha alarga a janela boa. | Faz barulho: o mestre lê no aviso. Pode cansar: a ficha espera N s para tentar de novo. | "Faz barulho" (ligado), "Cansa" (desligado; 10 s quando ligado) |

Há um 7º tipo, **De mentira**, só para as provas do núcleo (não aparece no editor; abre num clique).

## Modelo de dados

- A fechadura mora **na porta**: `DoorState.fechadura?: Fechadura` (`client/src/lib/fechaduras/tipos.ts`). Campo opcional: porta sem fechadura é igual a hoje, e mapa salvo antes abre igual (sem linha de migração).
- Do disco só volta fechadura bem formada (`fechaduraLida`, `lib/fechaduras/fechadura.ts`); torta some, e a porta volta a ser só do mestre.
- Só vale com a porta **trancada**: destrancada, a porta abre com o toque de sempre.
- A senha errada conta em `fechadura.erros` (gravado pelo host no mapa do mestre); "Destravar" no editor zera.
- O jogador recebe a fechadura **só enquanto a porta está trancada** e **sem o segredo** (senha, erros, trava, onde está a peça): `fechaduraParaOJogador`, em `lib/fogFilter.ts:withoutLock`. Isto diz ao jogador que a porta está trancada; é de propósito (o cadeado, o teclado e o disco se veem).

## Quem joga

- **Jogador:** com a ficha dele encostada numa porta trancada que tem fechadura, a coluna das ações do lugar ganha **"Tentar abrir"** (mesma pílula do "Espiar"). Abre a moldura do minigame na tela dele.
- **Mestre:** no editor da porta, ficha **"Fechadura"** (tipo, dificuldade, opções) e **"Testar a fechadura"**: joga ali mesmo, sem rede, sem consequência (nada quebra, nada trava, a porta não muda).
- **Mestre pela ficha encostada (decisão do dono, 01/12/2026, "Minigame com a ficha"):** no mapa do mestre, a porta trancada com fechadura não abre direto pelo gesto do mapa. Dois cliques na porta (ferramenta Selecionar, também com "Ver como jogador" ligado), "Tentar abrir com a ficha" no botão direito, ou o "Tentar abrir" do aviso da ficha arrastada contra a porta abrem a MESMA moldura da jogadora, jogada pela ficha encostada (com mais de uma, vale a selecionada; sem seleção, a mais perto), com o atributo e a mochila dela. A tentativa é de verdade, pela regra do host (`net/fechaduraDoMestre.ts` chama `agirNaFechadura`; o resultado entra pelo `hostPlayerChanges.applyPuzzle`, fora do Ctrl+Z, como as jogadas da LAN): acertou, destranca e abre; o Lock pick quebra na mochila; o barulho e o fôlego valem; a linha entra em "Tentativas nas fechaduras" com o jogador "Mestre". Sem ficha encostada, o aviso diz "Encoste uma ficha na porta para tentar abrir." O "Abrir" e o "Destrancar" diretos ficam no botão direito e na ficha da porta (autoridade do mestre). Porta sem fechadura e porta destrancada: como antes.

## Via de rede (uma coisa, um lugar; sem tocar em `net/protocol.ts`)

Reaproveita as mensagens do puzzle (`net/protocoloDoPuzzle.ts`) com o selo `fechadura:<wallId>` no `desafioId`:

- jogador → host: `puzzle.entrar` (abriu o minigame; o host confere e recusa cedo se faltar o lock pick, a porta travou, ficha longe ou cansada), `puzzle.acao` com a ação `{ tipo: 'fechadura', jogada }` (`venceu`, `falhou` ou `senha` com a tentativa) e `puzzle.sair`;
- host → jogador: `puzzle.recusado` (motivos novos em `TEXTO_DA_RECUSA`), `puzzle.castigo` (erro `fechadura`: falhou, quebrou, senha errada, travou) e `puzzle.resolvido` com `abriuPorta`.
- O host (`net/fechaduraNoHost.ts`, chamado de `hostSession.handlePuzzle`) é a autoridade: alcance, porta trancada, item, trava, cansaço, a senha e os sorteios (quebrar). O resultado vira `AppliedPuzzle` (`net/puzzleNoHost.ts`): destranca e abre a porta (`abrirPorta`), tira o lock pick quebrado ou a peça gasta da mochila, grava os erros da senha, e o aviso vai ao mestre.
- **Confiança:** nos jogos de destreza o host não re-simula a partida; confia no "venceu" do jogador (LAN entre amigos). A senha é a exceção: nunca sai do host.

## Arquivos (recorte para os agentes)

Núcleo (F0, este plano):

- `client/src/lib/fechaduras/` — `tipos.ts` (modelo, nomes, tetos), `fechadura.ts` (leitura, padrão, recorte do jogador, senha, selo), `lockPick.ts` (o item), `roboDeGente.ts` (o robô que joga como gente, metas).
- `client/src/net/fechaduraNoHost.ts` — regra do host, pura.
- `client/src/fechaduras/` — `registro.ts` (os 7 tipos), `tipos.ts` (contrato da tela e do robô), `MolduraDaFechadura.tsx` + `moldura.css` (abrir, fechar, desistir, venceu, falhou), `TelaProvisoria.tsx` (o tipo de mentira e o lugar de cada tela ainda não feita).
- `client/src/components/fechaduras/CampoDaFechadura.tsx` (editor do mestre + Testar) e `client/src/player/fechadura/FechaduraDoJogador.tsx` ("Tentar abrir").

Cada tipo tem a **sua pasta**, já criada com o lugar de cada coisa — `client/src/fechaduras/<tipo>/logica.ts` (regra pura, determinística por semente, e as metas), `robo.ts` (o robô do tipo; `null` = ainda não feito), `Tela.tsx` (a tela; hoje a provisória) e `<tipo>.css`. Quem constrói um tipo edita **só a pasta dele** (e põe provas em `docs/design/fechaduras/<tipo>/`); mudança no núcleo vai como pendência para este plano.

- **2 agentes em paralelo:** A (destreza) = `lockpick`, `cofre`, `arrombar`; B (quebra-cabeça) = `mecanismo`, `senha`, `runas`.
- **3 agentes:** G1 = `lockpick` + `arrombar`; G2 = `cofre` + `runas`; G3 = `mecanismo` + `senha`.

## Contrato de cada tipo

- A tela recebe `PropsDaTela` (`fechaduras/tipos.ts`): a fechadura (sem segredo no jogador), a semente, o movimento reduzido, `aoTerminar({ tipo: 'venceu' | 'falhou' })`, `aoTentarSenha(tentativa)` (só a Senha) e o último aviso do host.
- O robô é `RoboDaFechadura(fechadura, robo: RoboDeGente) => PartidaDoRobo` e joga a `logica.ts` do tipo, sem tela.
- Quando o robô do tipo fica pronto, o `registro.test.ts` passa a cobrar as metas dele.

## Metas do teste de jogos (regra global `~/.claude/rules/teste-de-jogos.md`)

1. **Robô que joga como gente** (`criarRoboDeGente`: reação ~250 ms + variação, nunca abaixo de 150 ms, erro aleatório, semente fixa). Com relógio (Lock pick, Cofre, Runas, Arrombar), 200 partidas por dificuldade:
   - Fácil: abre **>= 90%** em até **45 s**;
   - Normal: **60% a 80%** em até **60 s**;
   - Difícil: **25% a 45%** em até **90 s**.
   - Senha e Mecanismo, sem relógio: medir passos e erros; a Senha certa sempre abre e a errada nunca.
2. **Gráfico do estado** a cada 0,1 s sem render; as propriedades viram teste.
3. **Folha de contato** 12-16 quadros numa imagem, com o tempo embaixo.
4. **Som medido** em render offline: LUFS integrado entre -24 e -16, pico <= -1 dBFS, sem clique nem corte; entregar o `.wav` (medir não é ouvir).
5. **Travada:** p95 do quadro <= 20 ms e nenhuma tarefa longa >= 200 ms durante a jogada.
6. **Print só para layout**, 3 a 5, a 1280x800.
7. **O dono joga por último**: entregue como rascunho para jogar.

## Decisões do Claude (o dono não responde perguntas)

1. Fechadura opcional na porta, só vale trancada; mapa antigo igual.
2. Rede pelo selo `fechadura:<wallId>` sobre as mensagens do puzzle (sem `net/protocol.ts`).
3. O jogador vê a fechadura enquanto trancada, sem segredo (revela "trancada" nessas portas; o cadeado se vê).
4. Lock pick: item de nome "Lock pick" (comparado como o "Abre com": sem caixa, aparado), id fixo `item_lock_pick`, categoria Ferramenta; o editor oferece "Pôr o Lock pick no Acervo".
5. Chance de quebrar o lock pick ao falhar: 10% / 25% / 40%; sorteio no host.
6. Senha: até 12 letras ou números, sem diferença de maiúscula; trava opcional depois de N erros.
7. Arrombar "cansa" = a ficha espera N s (10 s) antes da próxima tentativa nesta porta; o cansaço mora na sessão do host.
8. "Testar a fechadura" do mestre é local, sem consequência.
9. Tipo "De mentira" para as provas do núcleo, fora do editor.
10. A linha "no registro" do mestre é o aviso do puzzle (toast); sem "Ver" para a fechadura. Substituída na G1: o aviso ganhou "Ver" e a tentativa fica na página Jogos.

## FORA DO ARTEFATO: sobreposição com a "fechadura com segredo" do pino (achada na F0)

Já existe (commits `637cdfd71` e `4ce790042`, 24/09/2026) a **fechadura com segredo no PINO**: o pino `exclamacao` com `Pin.segredo = { resposta, forma: 'teclado' | 'volantes', abrePorta? }`; o jogador digita (teclado) ou gira (volantes) no cartão do pino, o host confere sem mandar a resposta e destranca a porta ligada ou a passagem. Endereços: `client/src/lib/pinLock.ts` (`lockAccepts`, `normalizeLockAnswer`, `publicLockOf`), `client/src/player/PlayerLockPad.tsx`, `client/src/components/PinLockControls.tsx`, `client/src/net/hostSession.ts` (a parte "fechadura com segredo"), `client/src/lib/fogFilter.fechadura.test.ts`.

A **Senha** (tipo 3) e o **Cofre de disco** (tipo 4, parecido com os volantes) desta fechadura de porta se sobrepõem a ela. Não decidido na F0 (a fechadura da porta mora na porta; a do pino continua igual). Recomendação do Claude para o orquestrador: a tela da Senha da porta **reaproveita** o teclado do pino (`PlayerLockPad`) e a conferência (`normalizeLockAnswer`), em vez de um segundo teclado; e o editor do pino passa a sugerir "ponha a fechadura na própria porta" quando o `abrePorta` aponta uma porta. Até a decisão, `senhaConfere` (`lib/fechaduras/fechadura.ts`) é uma segunda conferência de senha: pendência abaixo.

## Pendências (nada fica para trás)

- [x] Decidir a sobreposição com a fechadura com segredo do pino (seção acima) antes de o G3 construir a Senha. Respondida na seção da Senha (F3): não juntou; a conferência da porta fica num lugar só (`senhaConfere`). A junção com o teclado do pino continua FORA DO ARTEFATO (ver "Junção", F7).
- [ ] `DoorState.fechadura` e `Pin.fechadura` (a forma pública do pino no recorte) têm o mesmo nome em objetos diferentes; renomear um deles se confundir.

- [x] Telas, lógica e robôs dos 6 tipos (G1, G2, G3), com as 7 camadas do teste de jogos. Feitas nas F1 a F6 e juntadas na F7 (seção "Junção"); a camada 7 (o dono joga) segue aberta.
- [x] Arrombar: a Força da ficha alarga a janela. Feito na G1 (`7538d8b97`), com a Agilidade no Lock pick e a Percepção no Cofre; ver "G1".
- [x] Mecanismo: mostrar ao jogador se a ficha tem a peça antes de jogar. Feito na G1 (`7538d8b97`).
- [x] Registro das tentativas na página Jogos. Feito na G1 (`1395178be`), na memória da sessão do app (gravar em disco ficou aberto, ver "G1").
- [x] Desenho da fechadura no mapa (cadeado, teclado, disco) em `pixi/drawDoors.ts`. **Feito na G2** (`ceff8a63a`, `bf5714182`): o selo da fechadura na porta.

## Estado

- F0 (núcleo): pronta. Modelo, disco, recorte, host, item Lock pick, editor com "Testar a fechadura", "Tentar abrir" e a moldura, o registro com os 7 tipos e as 6 pastas reservadas (tela provisória: "Abrir"/"Falhar"; na Senha, campo e "Conferir"). Provas: `lib/mapFile.fechadura.test.ts`, `lib/fogFilter.fechaduraDaPorta.test.ts`, `net/fechaduraNoHost.test.ts`, `lib/fechaduras/roboDeGente.test.ts`, `fechaduras/registro.test.ts` e a jornada só de cliques `client/e2e/fechadura-nucleo-tentar-abrir.spec.ts` (tipo De mentira).
- A jornada usa o tipo De mentira de propósito: continua valendo quando as telas de verdade entrarem.

## Tipo 2: Mecanismo (F2, feito em 30/11/2026)

**FEITO** (commits `128e5ba63` lógica, robô, giro e sons; `2e56de40e` tela, provas e jornada; o commit desta seção traz a 2ª jornada, a da peça que falta).

- **O jogo** (`client/src/fechaduras/mecanismo/logica.ts`): uma placa de ferro com uma grade pequena de eixos. À esquerda a manivela (gira no horário quando se puxa a alavanca), à direita a trava (a seta diz para onde ela solta). O jogador põe engrenagens da bandeja nos eixos. A física é de verdade: duas engrenagens engrenam quando a soma dos raios é a distância dos eixos (raios 1/4, 1/2, 3/4: lado a lado engrenam pequena com grande e média com média), batem quando passa (não entra, conta erro) e ficam soltas quando falta; cada uma inverte o sentido. Puxar a alavanca diz até onde a força chegou: abriu, girou solto, falta a peça, ou a trava girou ao contrário. Nada quebra; errar só conta.
- **Dificuldade** (padrão Normal): Fácil 5x2 (6 eixos, caminho de 3 a 4, 1 engrenagem a mais na bandeja); Normal 6x3 (11 eixos, 1 buraco, caminho de 4 a 6, 2 a mais); Difícil 7x3 (13 eixos, 2 buracos, caminho de 6 a 8, 4 a mais). Mesma semente, mesma placa.
- **Falta uma peça** (opção da porta, já no editor da F0): a engrenagem colada na trava não vem na bandeja; o encaixe fica tracejado com "falta: <nome>" e não aceita outra. Sem ela o mecanismo monta mas não gira ("Montou, mas não gira: falta <nome>."). "Encaixar <nome> (da mochila)" põe a peça; ao abrir, o host confere a mochila (sem ela: "Falta uma peça no mecanismo. Ache-a e tente de novo."; com ela, a peça fica no mecanismo).
- **Tela** (`Tela.tsx`, `Placa.tsx`, `mecanismo.css`, na moldura comum): arrastar da bandeja para o eixo (fantasma segue o ponteiro, o eixo sob ele acende, o original fica apagado, soltar fora devolve) ou tocar a engrenagem e depois o eixo (teclado: Enter e Enter; Esc solta a peça antes de fechar a moldura); tocar uma engrenagem posta a devolve; Ctrl+Z e "Desfazer"; a batida treme o eixo e marca a vizinha de vermelho. Meio-Termo: ferro quente, bronze, aço, contorno no tom escuro da própria cor, sombra suave. Movimento reduzido: sem giro nem tremor, o resultado aparece parado.
- **Giro** (`giro.ts`): função pura do tempo. Abriu: 1 volta da manivela em 1,2 s (ease-in-out) e o ferrolho sai do batente de 0,85 a 1,3 s (ease-out); solto: meia volta que perde força em 1,1 s; travou: anda 40 graus em 0,3 s e para no tranco (morre em 0,5 s). Depois de falhar, tudo volta ao repouso em 280 ms. A tela desenha exatamente este giro.
- **Sons** (`sons.ts`, receitas do `lib/sons`, respeitam mudo e volume): encaixe, bate, abriu (catraca nos mesmos instantes do giro + ferrolho), solto e travou.

**Medidas** (regra de teste de jogos):

| Camada | Medida |
|---|---|
| 1. Robô de gente (reação ~250 ms, nunca abaixo de 150 ms, erro, semente 3011, 200 partidas) | Fácil: abriu 100%, 4,8 passos, 0,17 erro, 11,1 s (meta >= 98% em 45 s, 4 a 10 passos, 0 a 1,5 erro). Normal: 100%, 7,3 passos, 0,71 erro, 23,0 s (meta >= 95% em 60 s, 6 a 16, 0,2 a 3). Difícil: 99%, 11,8 passos, 1,96 erro, 50,4 s (meta >= 90% em 90 s, 9 a 26, 0,5 a 5). Sem relógio no jogo: os segundos são o ritmo de gente. |
| 2. Gráfico a cada 0,1 s | `provas/grafico-abriu.csv` e `grafico-travou.csv`; 9 propriedades em `giro.test.ts` (mesmo arco na borda de quem engrena, parado o que não está ligado, ferrolho só ao abrir e sem voltar, fim em <= 1,6 s, arranque suave, tranco <= 4 graus que assenta, movimento reduzido parado, 1 tique por dente) |
| 3. Folha de contato | `provas/folha-de-contato.png` (16 quadros, 0 a 1,5 s, a mesma Placa da tela) |
| 4. Som (render offline, `gerar-provas.mts`) | jogada: LUFS integrado -22,8, pico verdadeiro -1,6 dBTP, 0 corte, 0 clique. `.wav` em `docs/design/fechaduras/provas/mecanismo-jogada.wav`. Medir não é ouvir. |
| 5. Travada (Edge, jornada inteira) | p95 do quadro 16,9 ms, 0 tarefa longa |
| 6. Layout 1280x800 | `provas/tela-1-placa-vazia.png`, `tela-2-engrenagem-na-mao.png`, `tela-3-a-porta-abriu.png` |
| 7. O dono joga | pendente: rascunho para jogar |

Testes: `logica.test.ts` (10; visto vermelho antes, 10 de 10), `giro.test.ts` (9; escrito depois do `giro.ts`, não visto vermelho) e a jornada só de cliques `client/e2e/fechadura-mecanismo-abrir.spec.ts` (2 casos, 2 passed: abrir pela LAN; e a peça que falta, recusada pelo host. O 1º caso foi visto vermelho com a tela provisória; o 2º foi escrito com a tela pronta).

**Decisões do Claude (Mecanismo):**

1. A peça que falta é sempre a engrenagem colada na trava (o único eixo que toca a trava): assim não dá para contornar o encaixe.
2. A tela não sabe o que tem na mochila (o contrato da tela não passa a ficha): "Encaixar <nome> (da mochila)" sempre aparece, e quem decide é o host no fim. Escrito no botão e na mensagem.
3. O jogo não tem relógio nem "falhou": puxar a alavanca errada conta erro e a jogada segue; desistir é o "Desistir" da moldura.
4. Os segundos do robô são o ritmo de gente (procurar a peça na bandeja + arrastar + reação), não um limite do jogo. O robô conhece a montagem e erra como gente: mede a execução, não a descoberta. Quem decide se o quebra-cabeça é bom é o dono jogando.
5. Depois de girar solto ou travar, a alavanca volta e tudo retorna ao repouso (280 ms), para o dente da engrenagem nova não aparecer encavalado.
6. A medida de travada da jornada usa 1 evaluate só para pôr e ler um contador de quadro e de tarefa longa; a tela é dirigida só por clique.

**O que ficou (pendências do Mecanismo):**

- [ ] O dono joga (camada 7): 3 rodadas em cada dificuldade; foi justo ou deu raiva? algo lento, rápido ou estranho? algum som cansou? Ajustar só números (`QUADRO_POR_DIFICULDADE`, tempos do `giro.ts`, `GANHO` do som).
- [x] Mostrar antes de jogar se a ficha tem a peça (já na lista do núcleo): precisa de um campo novo no contrato da tela (`PropsDaTela`) e do `FechaduraDoJogador`, arquivos do núcleo. **Feito na G1** (`7538d8b97`).
- [ ] O "Testar a fechadura" do mestre com o Mecanismo não foi passado no navegador (só o lado do jogador está na jornada).
- [ ] O caso "com a peça na mochila" abre e gasta a peça: provado só no `net/fechaduraNoHost.test.ts` da F0, não na jornada.
- [ ] O render offline não passa pelo abafador de 4 kHz da saída do app (`lib/sons/contexto.ts`); o som real sai um pouco mais escuro que o `.wav`.
- [ ] O som "solto" sozinho é baixo (-38 LUFS): só a catraca perdendo força, de propósito; ouvir.
- [ ] Teclado: a ordem de Tab é placa, bandeja, ações; pegar na bandeja e voltar à placa pede Shift+Tab. Levar o foco ao primeiro eixo ao pegar a peça seria melhor.
- [ ] Gráfico como imagem: as provas têm o CSV e as propriedades em teste, sem um desenho do gráfico.

## Tipo 1: Lock pick (F1, feito em 30/11/2026)

**O jogo.** Os pinos sobem um por vez enquanto o jogador SEGURA (mouse, dedo ou Espaço; Enter com o foco no botão). Cada pino tem um ponto escondido: ao chegar lá ele estala (som), brilha e o botão diz "Solte!". Soltar no ponto trava o pino; soltar antes devolve o pino sem castigo; passar do ponto derruba o pino e gasta uma folga do lock pick. Sem folga, a tentativa falha (o host sorteia a quebra, núcleo). O relógio começa no primeiro toque.

| | Fácil | Normal | Difícil |
|---|---|---|---|
| Pinos | 3 | 4 | 5 |
| Tempo no ponto (a janela) | 440 ms | 288 ms | 259 ms |
| Folgas | 4 | 3 | 4 |
| Relógio | 45 s | 60 s | 90 s |
| Velocidade do pino (curso/s, ±12% por pino) | 0,5 | 0,6 | 0,7 |

O ponto de cada pino sai da semente, entre 40% e 74% do curso. Arquivos: `client/src/fechaduras/lockpick/` (`logica.ts`, `robo.ts`, `Tela.tsx`, `lockpick.css`, `som.ts`, `logica.test.ts`), `client/e2e/fechadura-lockpick.spec.ts`, `docs/design/fechaduras/lockpick/gerar-provas.mts` e `provas/`.

**Provas (as 7 camadas do teste de jogos):**

1. **Robô de gente** (200 partidas por dificuldade, semente 3011; reação ~250 ms, desvio 50, piso 150, e hesitação de 150 a 400 ms em 12% das solturas): Fácil **100%** (média 6,0 s, 3,3 toques), Normal **72,5%** (8,7 s, 5,1 toques), Difícil **34,5%** (11,4 s, 6,7 toques). Metas: >= 90%, 60-80%, 25-45%. Cobrado em `logica.test.ts` e no `registro.test.ts`. Teste visto vermelho antes: `Tests 17 failed | 1 passed (18)`.
2. **Gráfico a cada 0,1 s** sem tela: `provas/grafico-{facil,normal,dificil}.svg` (e `.png`) e `provas/estado-normal.json`. Em teste, 30 partidas por dificuldade: amostra de 0,1 em 0,1 s; subindo, o pino nunca passa do fim do ponto; altura entre 0 e 1; folgas nunca passam do máximo nem voltam; pino travado não destrava; subindo, a altura só cresce; falhou por folga = gastou todas; abriu = todos travados; relógio nunca passa do limite.
3. **Folha de contato**: `provas/folha-de-contato.png`, 16 quadros com o tempo embaixo (relógio da página parado com `page.clock`, quadro a quadro).
4. **Som** (render offline, `provas/som-do-lock-pick.wav`, 8,2 s, 48 kHz; `provas/som.json`): LUFS integrado **-22,6**, pico verdadeiro **-2,8 dBTP**, **0 cliques**, **0 cortes**. Medir não é ouvir.
5. **Travada** (tempo real, Edge, 3 toques na Normal; `provas/travada.json`): tarefa longa máxima **0 ms**, p95 do quadro **16,8 ms**, INP 24 a 32 ms.
6. **Prints a 1280x800**: `provas/layout-1-inicio-1280.png`, `layout-2-no-ponto-1280.png`, `layout-3-passou-do-ponto-1280.png`.
7. **Jornada só de gestos** (verde): a Bia, com o Lock pick na mochila, numa porta Fácil, segura e solta no "Solte!" até a porta abrir; o host confere e o mestre lê "Bia abriu a porta. Lock pick, Fácil.". Vista VERMELHA antes da tela de verdade: `Error: a tela do lock pick deveria ter o botão de segurar` (`element(s) not found`, spec:109). **O dono joga por último**: é rascunho.

**Decisões do Claude (F1):**

1. O ponto é escondido e se SENTE (estalo, brilho, "Solte!"): jogo de reação, não de mira. A janela é em tempo (ms no ponto), igual em todo pino da dificuldade.
2. Soltar cedo não custa folga; só passar do ponto custa.
3. Segurar depois de o pino cair não ergue de novo: solte e aperte (evita subir sem querer).
4. O relógio começa no primeiro toque (dá tempo de ler a dica).
5. O aviso do ponto entra sem transição (um fade atrasaria o sinal de um jogo de reação); só a saída é suave. Tremor de 1,5 px no estalo e de 3 px no escorregão, desligados com movimento reduzido.
6. O estalo fica abaixo do abafador de 4 kHz do app (`lib/sons/contexto.ts`).
7. A tela avisa a moldura 0,7 s depois do último pino ou da última folga, para ver o trinco recolher e ouvir o fim.

**Ficou (nada fica para trás):**

- [x] Agilidade da ficha: a lógica já alarga a janela (`alargar`, até +25%, testado), mas o núcleo não passa a ficha à tela e a porta não tem a opção "A Agilidade ajuda". Pede o núcleo: campo na `Fechadura`, editor e a ficha em `PropsDaTela` (o mesmo caminho da Força do Arrombar). **Feito na G1** (`7538d8b97`).
- [ ] "Testar a fechadura" do mestre com a tela de verdade não foi passado no navegador; só o lado do jogador está na jornada.
- [x] Sem Lock pick (recusa "Você precisa de um Lock pick na mochila."): é do núcleo e está só em `net/fechaduraNoHost.test.ts`, não na jornada do tipo. **Feito na G1** (`a1117fed1`).
- [x] A quebra do lock pick ao falhar (sorteio do host) não está na jornada: a porta da prova tem `quebra: false`. **Feito na G1** (`a1117fed1`).
- [ ] O relógio quase nunca pesa: o robô leva de 6 a 11 s em média contra 45/60/90 s (as metas do plano). Para pressão de tempo, baixar o `limiteMs` (só número).
- [ ] O Playwright em tempo real não acerta a janela da Normal (na medida, 3 toques deram 3 folgas); a jornada usa a Fácil (440 ms). A Normal pede reação de gente atenta: o dono joga e diz.
- [ ] O render offline não passa pelo abafador de 4 kHz: o som do app sai um pouco mais escuro que o `.wav`.
- [ ] Leitor de tela: o aviso falado (`aria-live`) chega tarde para reagir ao estalo; sem alternativa por enquanto.
- [ ] O dono joga (camada 7): 3 rodadas em cada dificuldade e as 3 perguntas (foi justo ou deu raiva, e em que momento; algo lento, rápido ou estranho; algum som cansou). Ajustar só números (janela, velocidade, folgas, relógio).

Commits: `a0f829d55` (jogo, robô, gráfico, som, jornada), `b1f147f92` (travada, folha de contato, prints, estalo sem atraso) e o deste registro.

## Tipo 3: Senha (F3, feito em 30/11/2026)

**O jogo.** Um painel de aço na porta de tecnologia: a dica do mestre em cima (se houver), o visor de vidro que mostra só pontos, a troca 123/ABC e as teclas. O teclado do computador também digita (letras e números; Backspace apaga, Delete limpa, Enter confirma; o Esc continua sendo da moldura: desiste). OK manda a senha ao host, que confere (a senha nunca sai dele). Errada: o visor diz NEGADO por 0,9 s, o LED fica vermelho, o painel treme 300 ms e zumbe, e a moldura diz "Senha errada. Restam N tentativas.". Certa: a moldura diz "A porta abriu", com dois tons que sobem e o ferrolho. Sem relógio. Na trava, o visor diz TRAVADO e o host recusa a próxima.

| | Fácil | Normal | Difícil |
|---|---|---|---|
| Visor | cada tecla aparece 0,8 s e vira ponto | só pontos | só pontos |
| Apagar | ⌫ apaga um | ⌫ apaga um | só "Limpar" (apaga tudo) |
| Parado | nada | nada | 4 s sem tecla e o painel apaga (uma barra encolhe no visor) |

Opções por porta (do núcleo, já no editor, com padrão): senha (padrão `1234`; letras e números, até 12, sem diferença de maiúscula), dica (vazia), trava depois de N erros (padrão: nunca; "Destravar" zera os erros) e a dificuldade (padrão Normal). Arquivos: `client/src/fechaduras/senha/` (`logica.ts`, `robo.ts`, `Tela.tsx`, `senha.css`, `som.ts`, `logica.test.ts`), `client/e2e/fechadura-senha.spec.ts`, `docs/design/fechaduras/senha/gerar-provas.mts` e `provas/`, e o `.wav` em `docs/design/fechaduras/provas/senha-jogada.wav`.

**Provas (as 7 camadas do teste de jogos):**

1. **Robô de gente** (200 partidas por dificuldade, semente 3011, senha `1234`; reação ~250 ms, desvio 50, piso 150, mais achar a tecla: 120 ms no 123 e 260 ms no ABC; erra ~3,6% dos números e ~5,4% das letras, entre tecla vizinha e tecla dobrada; para de 1,5 a 6 s em ~3% das teclas; percebe o erro como o visor deixa). Fácil **100%** (0 erro, 5,27 toques, 3,1 s), Normal **100%** (0,12 erro, 5,73 toques, 3,3 s), Difícil **100%** (0,12 erro, 5,92 toques, 3,5 s). Metas escritas antes do código (`METAS_DA_SENHA`): abre 100%; erros médios <= 0,08 / 0,04 a 0,30 / 0,04 a 0,40; toques médios <= 6,5 / 7,5 / 10; o Difícil gasta mais toques que o Normal. Com a trava de 3 erros: **100%** nas três (metas >= 99%, 97%, 95%). A senha errada (`9999`) **nunca** abre (0 de 600); com a trava, trava no 3º erro em 100%. Senha com letras (`PORTA7`, Normal): 100%, 11,95 toques (meta <= 12). Visto vermelho antes: o arquivo de teste falhou ao carregar contra o placeholder (`Test Files 1 failed`, `Tests no tests`, o robô ainda não existia).
2. **Gráfico a cada 0,1 s** sem tela: `provas/grafico-{facil,normal,dificil}.svg` (e `.png`; cada um é a 1ª partida desde a semente 3011 com um NEGADO) e `provas/estado-normal.json`. Em teste, 30 partidas por dificuldade: amostra de 0,1 em 0,1 s; o visor nunca passa de 12; erro e toque contados não voltam; a porta aberta não fecha; NEGADO e conferindo esvaziam o visor; só o Fácil mostra a tecla, e só por menos de 0,8 s; o Difícil nunca fica com a entrada depois de 4 s parado; o fim do gráfico bate com o resultado.
3. **Folha de contato**: `provas/folha-de-contato.png`, 15 quadros com o tempo embaixo (relógio da página parado). O tremor do NEGADO foi MEDIDO (`provas/tremor-do-negado.json`): 0, -3, -6, +5, -3 e 0 px em 0, 30, 60, 120, 180 e 300 ms.
4. **Som** (render offline, `docs/design/fechaduras/provas/senha-jogada.wav`, 9,8 s, 48 kHz: errar, apagar, NEGADO, acertar, aceito, limpar; `provas/som.json`): LUFS integrado **-21,9**, pico verdadeiro **-5,8 dBTP**, **0 cliques**, **0 cortes**. Cinco sons, todos abaixo de 4 kHz: tecla, apagar, limpou, negado, aceito. Medir não é ouvir.
5. **Travada** (tempo real, Edge, 4 teclas e o Enter no teclado do computador até o NEGADO do host; `provas/travada.json`): tarefa longa máxima **0 ms**, p95 do quadro **16,9 ms**, INP 48 a 64 ms nas rodadas.
6. **Prints a 1280x800**: `provas/layout-1-inicio-1280.png`, `layout-2-teclado-abc-1280.png`, `layout-3-negado-1280.png`.
7. **Jornada só de cliques** (verde): a Bia, pela LAN, encostada na porta (senha `4271`, dica, trava de 3), clica 1-2-3-4 e OK: o host confere, o visor diz NEGADO, a moldura "Senha errada. Restam 2 tentativas." e o mestre lê "Bia errou a senha"; clica 4-2-7, ⌫, 7-1 e OK: "A porta abriu", o mestre lê "Bia abriu a porta. Senha, Normal." e o "Tentar abrir" some. Vista VERMELHA antes, com a tela provisória: `Error: a tela da senha deveria ter o painel com as teclas` (`element(s) not found`, spec:116). **O dono joga por último**: é rascunho.

**Decisões do Claude (F3):**

1. **A sobreposição com a fechadura com segredo do pino** (pendência comum acima): não unifiquei. O `PlayerLockPad` do pino é um campo de texto dentro do cartão do pino, preso ao `PinLockPublic`; a Senha da porta é um painel de jogo (visor, NEGADO, dificuldade, som). A conferência da porta é uma só (`senhaConfere`, `comMaisUmErro`, `senhaTravada` em `lib/fechaduras/fechadura.ts`): a tela não confere nada e o robô simula o host com essas mesmas três funções. O pino ficou igual. Recomendação mantida: um dia o teclado do pino pode usar este painel.
2. **"Travar por N rodadas"** virou a trava do núcleo: depois de N erros a porta trava até o mestre destravar (padrão: nunca). Rodada só existe na batalha (outro workflow) e trava por tempo pede campo novo no núcleo: ficou nas pendências.
3. **Até 12 caracteres, não 8**: o núcleo e o editor já aceitam 12 (`SENHA_MAX`); um painel de 8 deixaria sem abrir a senha de 9 a 12 que o mestre já pode gravar.
4. **A dificuldade é o painel**, porque a senha é do mestre (tabela acima).
5. **O som do aceito** toca quando a moldura comum passa a "venceu": a tela lê o `data-fase` da moldura ao desmontar, sem mudar o núcleo.
6. **NEGADO ou TRAVADO** sai do aviso do host: "travou" no texto vira TRAVADO. Isso depende do texto de `net/fechaduraNoHost.ts`; se ele mudar, a tela cai em NEGADO e o host recusa a próxima, sem quebrar.
7. **As teclas não pegam o foco no clique do mouse**, para o Enter do teclado do computador confirmar em vez de repetir a última tecla. O Tab continua andando por elas.
8. **O teclado do computador** é ouvido em captura na janela só enquanto a tela está aberta, e a tecla tratada não vaza para os atalhos do mapa por trás.
9. **Movimento**: tecla sem transição (é tocada dezenas de vezes; afunda e volta seca). O tremor do NEGADO tem 300 ms, com curva de seno em cada vai e volta; um ease-out na animação inteira espremia os 6 px nos primeiros 30 ms (medido e consertado). Com movimento reduzido, nada treme; o vermelho continua.
10. **`puzzles/combinacao.ts` e `ControlesDaCombinacao.tsx`**: li os dois e não há teclado lá (rodas, relógio, sequência de botões, piano). Reaproveitei a conferência da porta e o `lib/sons` (receitas, sintetizador, saída comum, mudo e volume da mesa). O puzzle de combinação não foi tocado.

**Ficou (nada fica para trás):**

- [x] Trava por tempo ou por rodadas ("travar por N rodadas depois de X erros"): pede um campo novo na `Fechadura` (núcleo), o host e, para rodadas, a batalha. **Por tempo, feito na G2** (`94f289987`, `5abbd2be9`); por rodadas está na tabela da G2.
- [ ] "Testar a fechadura" do mestre com o painel de verdade não foi passado no navegador; só o lado do jogador está na jornada.
- [x] TRAVADO e a recusa seguinte não estão na jornada: só em `logica.test.ts` e `net/fechaduraNoHost.test.ts`. **Feito na G1** (`a1117fed1`).
- [ ] A dificuldade pesa pouco numa senha de 4 dígitos (5,3 / 5,7 / 5,9 toques). Quem faz a porta difícil é a senha e a dica. Para pesar mais, só números: `CONFIG_DA_SENHA` (`revelaMs`, `esqueceMs`).
- [ ] A meta das letras passou justa (11,95 de no máximo 12 toques).
- [ ] O render offline não passa pelo abafador de 4 kHz: o som do app sai um pouco mais escuro que o `.wav`.
- [ ] Leitor de tela: o visor é uma imagem com rótulo ("Visor: 3 caracteres"), e NEGADO, TRAVADO, cheio e "o painel apagou" são falados. Não foi passado com um leitor de verdade.
- [x] Unificar com a fechadura do pino (FORA DO ARTEFATO, decisão 1). **Feito na G2** (`94f289987`, `5abbd2be9`): uma conferência só (`combinacaoConfere`) e o `PlayerLockPad` na tela da Senha.
- [x] Observação para o Lock pick (não é arquivo desta etapa): o tremor de `lockpick/Tela.tsx` usa o ease-out forte na animação inteira, o mesmo defeito que a medida achou aqui. Vale medir igual. **Feito na G2** (`5abbd2be9`): `fechaduras/tremor.ts`, medido em `tremor.test.ts`.
- [ ] O dono joga (camada 7): 3 rodadas em cada dificuldade e as 3 perguntas (foi justo ou deu raiva, e em que momento; algo lento, rápido ou estranho; algum som cansou). Ajustar só números (`revelaMs`, `esqueceMs`, `NEGADO_MS`, o `GANHO` de `som.ts`).

Commits: `9c997a5e7` (lógica, robô, gráfico, som), `f5d641f29` (tela, jornada, folha de contato, travada, prints) e o deste registro.

## Tipo 4: Cofre de disco (F4, feito em 30/11/2026)

**FEITO** (commits `c607a0624` lógica, robô e testes; `e6f5effb6` tela, sons, provas e jornada; o commit desta seção traz o conserto do tremor).

- **O jogo** (`client/src/fechaduras/cofre/logica.ts`): a porta de cofre tem um disco de 40 números (0 a 39). A combinação tem 3 números (4 no Difícil) e sai da semente da tentativa. Os números se giram **alternando o lado**, como num cofre de verdade: o 1º para a direita (horário), o 2º para a esquerda, o 3º para a direita. Enquanto o jogador **segura** (botão, seta ou a mão arrastando o disco), o disco gira só para o lado da vez. A catraca não deixa o outro lado: nada gira, o relógio não começa e o botão diz "Outro lado". Depois de **meia volta** sem soltar, a roda de dentro pega (o anel em volta do disco enche e acende). Daí em diante, ao passar pelo número da vez, o disco **clica**: treme de leve, a luz da marca acende, o botão diz "Solte!" e se ouve o clique. Soltar dentro da janela **encaixa** o número, e o disco assenta nele (volta o que andou depois do clique). Soltar antes do clique não gasta nada, mas a roda solta e pede meia volta de novo; é isso que impede achar o número a toquinhos. Segurar além da janela deixa o número **escapar** e gasta uma folga; quem continua segurando ouve o clique de novo na volta seguinte (2,5 s). Sem folga, ou sem tempo, a tentativa falha. O relógio começa no primeiro giro. Nada quebra.
- **Dificuldade** (padrão Normal; a janela é em tempo, igual em qualquer velocidade do disco):

| | Números | Janela do clique | Folgas | Relógio |
|---|---|---|---|---|
| Fácil | 3 | 440 ms | 3 | 45 s |
| Normal | 3 | 275 ms | 2 | 60 s |
| Difícil | 4 | 225 ms | 3 | 90 s |

  Com o motor (botões e setas), o disco gira a 16 números por segundo (uma volta em 2,5 s), e a roda pega em meia volta. Os números moram em `CONFIG_DO_COFRE`, `VELOCIDADE` e `EMBALO`.
- **Opções da porta:** só a dificuldade, como a tabela dos 6 tipos já dizia. O editor da F0 já a oferece; não há campo novo.
- **Tela** (`Tela.tsx`, `cofre.css`, na moldura comum): à esquerda fica a porta verde de cofre, com rebites e os dois ferrolhos. No meio dela, o disco de aço (marcas e números de 5 em 5, pegador serrilhado). No alto, a marca de latão com a luz do clique e o anel do embalo, que enche no sentido do giro. Embaixo do disco, uma linha diz o estado da roda: "Segure para girar", "Pegando a roda…", "Escute o clique…" ou "Solte!". À direita ficam as casas da combinação, uma por número e cada uma com a seta do seu lado; a casa da vez tem borda de latão, e a encaixada fica verde, com o número. Abaixo vêm "Gire para a direita ↻" e os dois botões de segurar, "↺ Esquerda" e "Direita ↻", de 56 px de altura; o da vez tem borda de latão. Teclado: ← e → seguram; Espaço ou Enter também, com o foco num dos botões. Arrastar o disco em círculo também gira para o lado da vez, com catraca: voltar não gira, e voltar mais de 20 graus avisa a contramão uma vez. Meio-Termo: verde fosco de cofre, aço escovado e latão, contorno no tom escuro da própria cor, tudo em variáveis `--cf-*` sobre as `--fch-*` da moldura.
- **Movimento** (revisto com o review-animations): o disco gira por quadro, sem transição, porque é o estado do jogo. O tremor do clique dura 140 ms e mexe 1,5 px; o da escapada e o da contramão, 2,5 px. Cada trecho do tremor tem curva de seno, porque um ease-out na animação inteira espremia o tremor nos primeiros 20 ms (o mesmo defeito que a Senha mediu). A luz e o "Solte!" entram na hora e só saem suave (160 ms). O disco assenta no número do encaixe em 180 ms (ease-out forte). O número novo entra na casa com `@starting-style`, crescendo de 0,9 para 1 em 160 ms, e os ferrolhos recolhem em 260 ms. Com movimento reduzido não há tremor, deslize nem escala; ficam a cor e a opacidade.
- **Sons** (`som.ts`, receitas do `lib/sons`, respeitam mudo e volume): pegou, clique, encaixou, escapou, contramão, abriu e falhou. O disco girando não faz tique a cada número, de propósito: o único som agudo da jogada é o clique.

**Medidas** (regra de teste de jogos):

| Camada | Medida |
|---|---|
| 1. Robô de gente (semente 3011, 200 partidas). Reage em ~250 ms (desvio 50, piso 150) e hesita +150 a 400 ms em 12% das solturas. Aperta o lado errado em 6% dos giros. Depois de ver o número escapar, antecipa a soltura: mira 45% da janela, com erro de 60 ms; soltar cedo demais custa meia volta. | Fácil: abriu 100%, 9,4 s, 3,5 giros, 0,57 erro (meta >= 90% em 45 s). Normal: 69%, 10,4 s, 3,9 giros (meta 60% a 80% em 60 s). Difícil: 35%, 16,3 s, 5,9 giros, 0,81 erro (meta 25% a 45% em 90 s). Cobrado em `cofre/logica.test.ts` e no `registro.test.ts`. |
| 2. Gráfico a cada 0,1 s | `cofre/provas/grafico-{facil,normal,dificil}.svg` e `.png` (o número sob a marca, o número da vez, clique, encaixe, escapada) e `estado-normal.json`. Oito propriedades em 30 partidas por dificuldade, em `logica.test.ts`. O tempo anda de 0,1 em 0,1 s sem passar do relógio. O disco fica entre 0 e 40. A janela nunca dura mais que a da dificuldade e só abre com a roda pega. Folga gasta não volta. Número encaixado não desencaixa. O disco só gira para o lado da vez, nunca mais rápido que o motor. Sem segurar, o disco fica parado. O fim bate com o placar. |
| 3. Folha de contato | `cofre/provas/folha-de-contato.png`: 15 quadros, de 0 a 12,4 s, com o relógio da página parado. Mostra o anel enchendo, o clique, o encaixe, a contramão, a escapada, a volta seguinte, os ferrolhos e o fim. Olhei. |
| 4. Som (render offline, `cofre/gerar-provas.mts`) | Jogada de 13,2 s: LUFS integrado -22,6, pico verdadeiro -2,2 dBTP, 0 corte, 0 clique. `.wav` em `docs/design/fechaduras/provas/cofre-jogada.wav`. Medir não é ouvir. |
| 5. Travada (Edge, 2 números em tempo real) | p95 do quadro 16,8 ms, 0 tarefa longa, INP de 32 a 48 ms (`cofre/provas/travada.json`) |
| 6. Layout 1280x800 | `cofre/provas/layout-1-inicio-1280.png`, `layout-2-no-clique-1280.png` e `layout-3-escapou-1280.png`. Olhei o do clique. |
| 7. O dono joga | pendente: rascunho para jogar |

- **Jornada só de cliques** (`client/e2e/fechadura-cofre.spec.ts`, passou em 31 s). A Bia, pela LAN, toca "Tentar abrir" e aperta o lado errado: lê "Outro lado" e "Este número gira para a direita". Depois lê na tela o lado da vez, segura o botão certo e solta no "Solte!", número a número, até o host conferir. A moldura diz "A porta abriu", o mestre lê "Bia abriu a porta. Cofre de disco, Fácil." e o "Tentar abrir" some. Vista vermelha antes, com a tela provisória: "Error: a tela do cofre deveria pedir o 1º número para a direita ... element(s) not found" (spec:128). O 2º teste do arquivo (`LAB_FOLHA=1`) grava a travada, a folha e os prints.

**Decisões do Claude (F4):**

1. O número é escondido e se sente pelo clique (som, tremor, luz e "Solte!"): é jogo de reação, como o Lock pick. A janela é em tempo, então girar devagar não ajuda.
2. A roda só pega com meia volta, e soltar cedo custa essa meia volta. Sem isso, toquinhos curtos achavam qualquer número sem reflexo (a conta foi feita antes de codar).
3. Na contramão a catraca trava, sem castigo além do tempo. O lado alternado é a cara do cofre, mas embaralhar a combinação por um toque errado seria castigo demais.
4. O encaixe assenta o disco no número: o número escrito na casa é o que fica sob a marca.
5. O robô antecipa na passada seguinte ao número que escapou, porque os números estão no disco e gente lê onde clicou. As metas foram batidas com essa antecipação.
6. A combinação sai da semente de cada tentativa, e não da porta: o núcleo sorteia uma nova a cada "Tentar abrir" e "Tentar de novo", então quem falhou não leva o segredo para a próxima. Onde a tabela dos 6 tipos diz "sai da semente da porta", vale isto.
7. A "fechadura com segredo" do pino com volantes (o FORA DO ARTEFATO da F0) não é o mesmo jogo. Lá o jogador já sabe ou deduz a resposta e só a digita girando; aqui a combinação é escondida e se acha pelo reflexo. Por isso não reaproveitei o `PlayerLockPad`.
8. O disco não faz tique a cada número, para o clique nunca se perder.
9. O `.wav` foi para `docs/design/fechaduras/provas/`, como a etapa pediu; as outras provas estão em `docs/design/fechaduras/cofre/provas/`.
10. O Vite 1471 rodou sem HMR e sem vigiar arquivos, por uma config temporária em `tmp/`, já apagada.

**Pendências do Cofre (nada fica para trás):**

- [ ] O dono joga (camada 7): 3 rodadas em cada dificuldade e as 3 perguntas (foi justo ou deu raiva, e em que momento; algo lento, rápido ou estranho; algum som cansou). Depois, ajustar só os números: `CONFIG_DO_COFRE` (janela, folgas, relógio), `VELOCIDADE`, `EMBALO` e o `GANHO` de `som.ts`.
- [ ] O relógio quase nunca pesa: as partidas do robô duram de 9 a 16 s em média, contra 45, 60 e 90 s, como no Lock pick. Para ter pressão de tempo, basta baixar o `limiteMs`.
- [ ] Nem a jornada nem o robô usam a mão arrastando o disco ou as setas do teclado: os dois giram pelo motor, com os botões. A regra da mão (`girar`) está nos testes de unidade.
- [ ] O "Testar a fechadura" do mestre com o Cofre não foi passado no navegador; a jornada cobre só o lado do jogador.

### Cofre: quantos números e o clique opcional (21/12/2026)

Pedido do dono (voz, literal): "aqui na fechadura eu gostaria pode escolher se quero uma combinação de 2 ou 3, além disso gostaria de pode escolher dar a dica de o som a contecer ou ele simplismente ter que escolher as cegas só com a dica que eu mesmo der". Plano em `docs/planos/fechadura-cofre-cego/PLANO.md`.

- **Quantos números** (`Fechadura.numerosDoCofre`, 2 ou 3; ausente = pela dificuldade): o seletor "Quantos números" (Pela dificuldade | 2 | 3) só aparece com a combinação vazia. Com a combinação escrita, vale o tamanho dela (2 a 6), e a nota diz "Tem N números: os da sua combinação". O sorteio tira os números da dificuldade e corta: o disco começa no mesmo lugar de antes.
- **O clique opcional** (`Fechadura.clique: false`; ausente = clica, o jogo de sempre): interruptor "O disco dá o clique (som, tremor e luz)". Desligado, nada avisa o número: o jogador para o disco no número da dica e solta. Perto o bastante (`tolerancia`), encaixa e assenta; longe, "Não era esse número", gasta uma folga e a roda solta. Soltar antes de a roda pegar continua sem custo. Não há escapar segurando. A tela mostra "Na marca: NN" (a face só escreve de 5 em 5), e a casa enche a cada número certo.
- **Sem o clique a combinação do mestre é obrigatória** (a sorteada muda a cada tentativa). Desligar com a combinação vazia sorteia uma e escreve no campo ("Sorteei 38-1 para você poder dar a dica. Troque se quiser."). Apagar com o clique desligado deixa a anterior, e a nota diz qual. O leitor do arquivo tira o `clique: false` sem combinação: a porta volta a clicar.
- **A ficha atenta** alarga a tolerância sem o clique (a nota diz "margem no número"), no mesmo `alargar` que o host confere.
- **Números** (`CONFIG_DO_COFRE`): tolerância Fácil 1,5, Normal 0,5, Difícil 0,5 (0,5 = exatamente o número do mostrador); motor sem clique Fácil 8, Normal 6, Difícil 10 números por segundo. O plano chutou 8 nos três; com 8 o robô dava Normal 50% e Difícil 56,5%, fora da meta.
- **Formato do arquivo**: não sobe (nenhum campo da fechadura subiu). O app antigo perde os dois campos ao gravar, e a porta volta ao jogo de hoje.
- **Segurança, igual a antes**: a combinação já chega à página do jogador (`fechaduraParaOJogador` a deixa passar, porque o disco joga lá). Sem o clique, quem abrir as ferramentas do navegador acha a resposta. O conserto (o host julgar o giro) fica para outra tarefa.

| Medida (robô de gente, 200 partidas, semente 3011) | Fácil | Normal | Difícil |
|---|---|---|---|
| Sem clique, com a dica (meta 90-100 / 60-80 / 25-45%) | 99,5% · 17,4 s | 70,0% · 23,4 s | 37,5% · 22,3 s |
| Sem clique, às cegas (teto 2%) | 0,5% | 0% | 0% |
| Com o clique (o de sempre) | 100% · 9,4 s | 68,5% · 10,4 s | 34,5% · 16,3 s |

Provas: `cofre/logica.test.ts` (a regra sem clique e os 2 números; o robô com e sem dica), `lib/mapFile.fechadura.test.ts` (leitor tolerante). Layout: `cofre/provas/layout-sem-clique-1280.png` (a tela do "Testar" segurando, roda pega) e `cofre/provas/ficha-do-mestre-sem-clique.png`, gravados por um harness descartável no vite, já apagado. O movimento do disco não mudou: sem folha de contato nem gráfico novo. O número errado reusa o som `escapou` e o tremor de 2,5 px.

- [ ] O dono joga sem o clique, com a dica (3 rodadas em cada dificuldade) e diz se foi justo. Depois, ajustar só `tolerancia` e `velocidadeSemClique`.
- [x] Núcleo, se o dono quiser: a opção "Combinação do mestre", em que o mestre escreve os números e um bilhete no mapa pode dar a combinação. Precisa de campo novo na `Fechadura` e no editor, e de decidir onde fica o segredo, porque hoje a tela do jogador gera a própria combinação e o host confia no "venceu". **Feito na G2** (`94f289987`, `5abbd2be9`).
- [x] Núcleo, se o dono quiser: "A Percepção ajuda" (a ficha alarga a janela), pelo mesmo caminho pendente da Força do Arrombar e da Agilidade do Lock pick. **Feito na G1** (`7538d8b97`).
- [ ] Leitor de tela: o aviso falado (aria-live) chega tarde demais para reagir ao clique, como no Lock pick. Ainda não há alternativa.
- [ ] O render offline não passa pelo abafador de 4 kHz da saída do app: no app, o som sai um pouco mais escuro que o `.wav`.
- [ ] Fora do recorte, segue aberto: o TS2589 antigo em `e2e/task-guias-desenho.spec.ts:40` (projeto e2e).

## Tipo 6: Arrombar (F6, feito em 30/11/2026)

**FEITO** (commits `3dd0d30b7` lógica, robô, testes e sons; `774eaf80f` tela, provas e jornada; o commit desta seção fecha a etapa).

- **O jogo** (`client/src/fechaduras/arrombar/logica.ts`): qualquer porta, sem ferramenta (a mochila pode estar vazia). Um marcador vai e volta numa **barra de força**. Na barra há uma **zona clara**, o ponto fraco da porta. Empurrar com o marcador dentro da zona é um **golpe certo**, e os golpes certos precisam vir **seguidos**: 3 (4 no Difícil). Cada golpe certo acelera o marcador (x1,1) e muda a zona de lugar. Empurrar fora da zona gasta um **fôlego**, zera os golpes seguidos e devolve o marcador à velocidade de antes. Depois de cada empurrão há um **recuo** de 380 ms em que empurrar não faz nada. Sem fôlego ou sem tempo, a tentativa falha. O marcador anda desde o começo, para dar para ler o ritmo, mas o relógio só começa no primeiro empurrão. Ao contrário do Lock pick e do Cofre, aqui o alvo é **visível**: o jogo é de acertar o tempo antecipando o marcador, não de reflexo.
- **Dificuldade** (padrão Normal). O "instante na zona" é a largura da zona dividida pela velocidade, antes de acelerar:

| | Golpes seguidos | Zona | Velocidade | Instante na zona | Fôlego | Relógio |
|---|---|---|---|---|---|---|
| Fácil | 3 | 16% da barra | 0,8 barra/s | 200 ms | 3 | 45 s |
| Normal | 3 | 11,5% | 1,0 barra/s | 115 ms | 2 | 60 s |
| Difícil | 4 | 11,5% | 1,2 barra/s | 96 ms | 3 | 90 s |

  Os números ficam em `CONFIG_DO_ARROMBAR`, `ACELERA_POR_GOLPE` e `RECUO_MS`. A lógica já sabe alargar a zona pela Força da ficha (`alargar`, até +25%, testado), mas a Força ainda não chega à tela (pendência do núcleo, abaixo).
- **Tela** (`Tela.tsx`, `arrombar.css`, na moldura comum). Em cima ficam os golpes seguidos (bolinhas de latão), o fôlego (bolinhas verdes) e o relógio. No meio, a porta de tábuas com cintas de ferro e espelho de latão, num batente de pedra. Cada golpe certo abre uma **fresta de luz** do lado da fechadura (a porta gira 3% na dobradiça); ao errar, ela volta. Embaixo ficam a barra de força e o botão grande (56 px). O botão diz "Empurrar" e vira **"Agora!"** (fundo de latão, a zona acende) enquanto o marcador está na zona. O empurrão sai ao **apertar** (pointerdown), porque esperar o clique inteiro chegaria tarde para a zona. Também empurram o Espaço (em qualquer lugar da moldura, fora de outro controle), o Enter (com o foco no botão) e o clique do leitor de tela (detail 0). Durante o recuo o botão fica um pouco apagado. A dica explica o que as opções da porta fazem: "Arrombar faz barulho: o mestre fica sabendo." e, com "Cansa" ligado, "Se a porta aguentar, a ficha descansa N s.". O visual segue o Meio-Termo: pedra, tábuas e ferro com contorno no tom escuro da própria cor, e as cores em variáveis `--ar-*` sobre as `--fch-*` da moldura.
- **Movimento** (revisto com o review-animations): o marcador anda quadro a quadro, sem transição, porque é o estado do jogo. O golpe certo, o fôlego gasto e o "Agora!" entram na hora; só a saída é suave (120 a 200 ms). A fresta abre em 200 ms (ease-out forte) e fecha em 260 ms. O tremor (WAAPI, 170 ms: 2 px na porta no golpe certo, 3 px na barra no erro) tem uma curva de seno em cada trecho, a lição da Senha e do Cofre. A zona desliza para o lugar novo em 180 ms, dentro dos 380 ms do recuo, então a zona na tela nunca fica atrás da regra. A porta abre em 520 ms com o ease-in-out forte, porque é o momento raro. Com movimento reduzido não há tremor nem deslize, e a porta aberta some por opacidade (200 ms) em vez de girar; esse foi o único achado da revisão.
- **Sons** (`som.ts`, receitas do `lib/sons`, respeitam o mudo e o volume). Golpe: baque cheio e a madeira estala. Baque (fora da zona): surdo. Abriu: a madeira racha, o ferrolho salta e a porta bate. Falhou: o último baque. Todos ficam abaixo de 4 kHz. Não há som quando o marcador entra na zona, para não virar um tique sem fim; esse aviso é só visual.
- **Opções da porta** (as da F0, sem campo novo): dificuldade, "Faz barulho" (ligado) e "Cansa" (desligado; 10 s quando ligado).

**Medidas** (regra de teste de jogos):

| Camada | Medida |
|---|---|
| 1. Robô de gente (semente 3011, 200 partidas). Antes do 1º empurrão, olha uma ida do marcador. Depois de cada empurrão, só mira de novo após o recuo **e** uma reação de ~250 ms (desvio 50, piso 150), mais 160 ms para acompanhar a passada. Mira o centro da zona com 40 ms de desvio no tempo; em 12% dos empurrões, o triplo (apressou ou atrasou). | Fácil abriu **100%** (meta >= 90%; 2,7 s, 3,5 empurrões); Normal **70%** (meta 60-80%; 2,3 s, 3,7); Difícil **36%** (meta 25-45%; 3,9 s, 6,4). Está em `arrombar/provas/robo.json` e é cobrado em `arrombar/logica.test.ts` e no `registro.test.ts`. |
| 2. Gráfico a cada 0,1 s | `arrombar/provas/grafico-{facil,normal,dificil}.svg` e `.png` mostram o marcador, a zona da vez e cada empurrão no instante exato (verde = certo, × = fora); as amostras estão em `estado-normal.json`. Propriedades testadas em 30 partidas por dificuldade: o marcador nunca sai da barra; a zona nunca encosta na ponta; a velocidade é a da dificuldade acelerada pelos golpes seguidos, e nada mais; golpes e fôlego ficam dentro do teto; o fôlego gasto não volta; os golpes só zeram junto com um fôlego gasto; o marcador anda sem saltos; o relógio não passa do limite; o fim bate com o resultado. |
| 3. Folha de contato | `arrombar/provas/folha-de-contato.png`: 15 quadros, de 0 a 3,84 s de jogo, com o relógio da página parado. Mostra o marcador correndo, o "Agora!", o golpe com a fresta abrindo, a zona mudando de lugar, o erro (fôlego gasto, a porta volta), os golpes seguidos e a porta girando. Os 4 quadros do giro saem em tempo real (+88 a +374 ms), porque a transição de CSS não anda no relógio parado. Olhei. |
| 4. Som (render offline, `arrombar/gerar-provas.mts`) | Jogada de 8,4 s: LUFS integrado **-21,4**, pico verdadeiro **-1,8 dBTP**, 0 corte, 0 clique. Cada som sozinho: golpe -20,5 LUFS, baque -23,6, abriu -21,8, falhou -21,2. O `GANHO` desceu de 1,5 para 1,35 porque o pico tinha dado -0,9 dBTP. O `.wav` está em `docs/design/fechaduras/provas/arrombar-jogada.wav`. Medir não é ouvir. |
| 5. Travada (Edge, 4 empurrões em tempo real, Normal) | p95 do quadro **16,8 ms**, tarefa longa máxima **0 ms**, INP 64 ms (`arrombar/provas/travada.json`) |
| 6. Layout 1280x800 | `arrombar/provas/layout-1-inicio-1280.png`, `layout-2-na-zona-1280.png` e `layout-3-cedeu-1280.png`. Olhei o da zona: a tela cabe na moldura. |
| 7. O dono joga | Pendente: é um rascunho para jogar. |

- **Jornada só de cliques** (`client/e2e/fechadura-arrombar.spec.ts`): passou em 24,9 s e de novo junto com as provas. A Bia, pela LAN e **sem item nenhum**, toca "Tentar abrir" e lê "Arrombar · Fácil", "O relógio começa no primeiro empurrão." e "Arrombar faz barulho". Na 1ª tentativa, empurra 3 vezes com o botão dizendo "Empurrar" (fora da zona), vê o fôlego cair de 3 para 0 e o botão dizer "Sem fôlego". O host responde "A porta aguentou." e o **mestre lê "Barulho: Bia tentou arrombar uma porta"**. Na 2ª ("Tentar de novo"), empurra 3 vezes com o botão dizendo "Agora!" e vê "Golpes seguidos: 1 de 3", "2 de 3" e "Cedeu!". O host confere, a moldura diz "A porta abriu", o mestre lê "Bia abriu a porta. Arrombar, Fácil." e o "Tentar abrir" some. O relógio da página da Bia fica parado e anda de 16 em 16 ms (`page.clock`), e ela lê o botão antes de apertar: isso tira a sorte da latência do Playwright sem tocar no estado. **Vista vermelha** antes da tela, com a provisória do HEAD no lugar: "Error: a tela de Arrombar deveria ter o botão de empurrar ... element(s) not found". Os testes de unidade também foram vistos vermelhos: 19 de 20 falhando contra o placeholder.
- **tsc**: o do client está limpo (0 erro). O projeto e2e tem erros só em `e2e/fechadura-runas.spec.ts` (do agente das Runas, que trabalha agora) e o TS2589 antigo em `e2e/task-guias-desenho.spec.ts:40`. A spec do Arrombar não tem erro.

**Decisões do Claude (F6):**

1. A zona é visível, e o "Agora!" acende quando o marcador está nela. Quem reage ao "Agora!" chega tarde (~250 ms de reação, contra 96 a 200 ms de zona), então o jogo é de antecipar o marcador. O aviso confirma a jogada e ajuda o leitor de tela e quem não distingue bem a cor. O robô foi feito do mesmo jeito: antecipa, não reage.
2. Cada golpe certo acelera o marcador e muda a zona de lugar. Sem isso, o ritmo do 1º golpe servia para os outros dois, e "seguidos" não pesaria.
3. O recuo de 380 ms ignora o empurrão, sem castigo. Assim, apertar sem parar não vira estratégia, e a zona tem tempo de deslizar.
4. O fôlego da tentativa (as bolinhas) tem o mesmo nome do "Cansa" do núcleo ("Recupere o fôlego por N s"): sem fôlego na tentativa, a porta aguenta e, se a porta cansa, a ficha descansa.
5. "Perde SP", do pedido da etapa, ficou como o "Cansa" que o núcleo já tinha: a ficha espera N s naquela porta. Tirar SP da ficha exige o host gravar a ficha (núcleo). Está nas pendências.
6. "Em porta de ferro e de tecnologia, o Arrombar não vem liberado": hoje a porta tem **um** tipo de fechadura, escolhido pelo mestre. Numa porta de Mecanismo ou de Senha não há Arrombar, então o padrão pedido já vale por construção. Oferecer o Arrombar como alternativa numa porta de outro tipo exige um campo novo na `Fechadura`, o editor e dois botões no jogador (núcleo). Está nas pendências.
7. "Cada tentativa escreve uma linha no registro do mestre": a falha escreve "Barulho: Fulano tentou arrombar uma porta" (com "Faz barulho" ligado) e o sucesso escreve "Fulano abriu a porta. Arrombar, <dificuldade>.". Um aviso a cada empurrão exigiria mensagem nova no fio (núcleo) e encheria o registro; não fiz.
8. O empurrão sai no pointerdown, e o clique só conta quando vem sem ponteiro (detail 0). Assim o leitor de tela não fica de fora, e o mouse não empurra duas vezes.
9. A jornada anda o relógio parado da página (`page.clock`) e lê o botão. Não é setState nem evaluate: os cliques são de verdade, e o host confere de verdade. A reação de gente em tempo real é a camada 1 (o robô).
10. O Vite 1473 rodou sem HMR e sem vigiar arquivos, por uma config temporária em `tmp/` (apagada no fim), porque outros agentes escreviam na main ao mesmo tempo.

**Pendências do Arrombar (nada fica para trás):**

- [ ] O dono joga (camada 7): é um rascunho para jogar, 3 rodadas em cada dificuldade. Perguntas: foi justo ou deu raiva (em que momento)? Algo ficou lento, rápido ou estranho? Algum som cansou? Depois, ajustar só números: `CONFIG_DO_ARROMBAR` (zona, velocidade, fôlego, relógio), `ACELERA_POR_GOLPE`, `RECUO_MS` e o `GANHO` de `som.ts`.
- [x] Núcleo: fazer a Força da ficha alargar a zona. A lógica já aceita `alargar`; faltam a opção "A Força ajuda" na `Fechadura` e no editor e a ficha em `PropsDaTela` (o mesmo caminho da Agilidade do Lock pick e da Percepção do Cofre). **Feito na G1** (`7538d8b97`).
- [ ] Núcleo, se o dono quiser: "Arrombar também" numa porta de outro tipo (desligado por padrão em porta de ferro e de tecnologia), como alternativa ao minigame da porta.
- [ ] Núcleo, se o dono quiser: o "Cansa" tirar SP da ficha, além de esperar N s ou no lugar disso.
- [ ] O relógio quase nunca pesa: a tentativa dura de 2 a 4 s, contra 45, 60 e 90 s, como nos outros tipos com relógio. Quem limita é o fôlego. Para ter pressão de tempo, basta baixar o `limiteMs`.
- [ ] O "Testar a fechadura" do mestre com o Arrombar não foi passado no navegador; a jornada cobre só o lado do jogador. O "Cansa" ligado (a recusa "sem fôlego" do host) só está provado em `net/fechaduraNoHost.test.ts`.
- [ ] No gráfico, é o 1º empurrão que liga o relógio, então a zona dele não aparece na faixa (a 1ª amostra já vem depois dele), e o ponto verde em t = 0 fica fora da faixa desenhada.
- [ ] O render offline não passa pelo abafador de 4 kHz do app: no app, o som sai um pouco mais escuro que o `.wav`.
- [ ] Leitor de tela: o "Agora!" é falado como nome do botão, mas chega tarde para a zona (como o clique do Cofre e o estalo do Lock pick). Ainda não há alternativa.

## Tipo 5: Selo rúnico (F5, feito em 30/11/2026)

**FEITO** (commits `c60886f42` lógica, robô e testes; `d17743cf2` tela, sons, provas e jornada; o commit desta seção traz só este texto).

- **O jogo** (`client/src/fechaduras/runas/logica.ts`): a porta de pedra antiga tem um selo com anéis de pedra concêntricos, cada um com 8 runas entalhadas. Em cada anel há uma **runa do selo** (ᛟ, em ouro velho). O selo abre quando a ᛟ de **todos** os anéis fica sob a marca de cima, formando a coluna. Cada giro anda um passo (1/8 de volta) para um lado. A regra que o jogador **descobre girando**: os anéis estão presos uns aos outros, e girar um arrasta o vizinho. A tela não explica a regra: o vizinho anda 40 ms depois e pisca, e o aviso diz quem andou junto. Nada quebra: só o relógio faz falhar, e ele começa no primeiro giro.
- **Sempre há solução:** o embaralhamento sai da própria solução. Uma busca em largura a partir do selo aberto (`tabelaDeDistancias`, no máximo 8^5 = 32.768 estados, feita uma vez por dificuldade) mede quantos giros cada estado está do aberto, e a semente escolhe um estado dentro da faixa de giros da dificuldade, sem nenhuma ᛟ na marca. `acharSolucao` desce essa tabela e dá um caminho mais curto (a jornada usa).
- **Dificuldade** (padrão Normal):

| | Anéis | Girar um anel arrasta | Solução mais curta | Relógio |
|---|---|---|---|---|
| Fácil | 3 | o de fora, junto | 4 a 6 giros | 45 s |
| Normal | 4 | o de fora junto e o de dentro ao contrário | 3 a 4 giros | 60 s |
| Difícil | 5 | o mesmo, e o da borda arrasta também o do centro (a pedra fecha o círculo) | 4 a 6 giros | 90 s |

  Os números moram em `CONFIG_DAS_RUNAS` (`arrastaFora`, `arrastaDentro`, `fecha`, `distanciaMin`, `distanciaMax`, `limiteMs`). No Normal e no Difícil a solução é curta, mas o arrasto ao contrário faz o giro que parece certo desalinhar o vizinho: é aí que a pessoa empaca.
- **Opções da porta:** só a dificuldade, como a tabela dos 6 tipos já dizia. O editor da F0 já a oferece; não há campo novo.
- **Tela** (`Tela.tsx`, `runas.css`, na moldura comum): à esquerda, a laje de pedra com os anéis (cinza-quente alternado), as runas entalhadas escuras, a ᛟ de cada anel em ouro velho, a faixa da coluna no alto e a marca de latão; no centro, um miolo com a ᛟ. À direita, uma linha por anel, da borda para o centro: "↺", o nome ("Anel 4 · borda" … "Anel 1 · centro") com uma bolinha que acende quando a ᛟ daquele anel está na marca, e "↻". Botões de 40 px. Em cima, a contagem "na marca" com uma bolinha por anel e o relógio (parado até o primeiro giro; vermelho nos últimos 10 s). Embaixo, a dica ("Gire os anéis até a runa do selo de cada um ficar sob a marca de cima. A pedra é antiga: repare no que se mexe junto.") e o aviso falado de cada giro ("Anel 2 para a direita. Andou também: anel 1 (ao contrário), anel 3 (junto). Runas do selo na marca: 2 de 4."). Teclado: ↑ ↓ escolhem o anel, ← → giram o escolhido (em captura: a seta não chega ao mapa por trás). Mouse e dedo: arrastar o próprio anel em círculo gira um passo a cada 45° (com 30° de folga); tocar o anel o escolhe. Meio-Termo: pedra com contorno no tom escuro da própria cor, ouro velho, verde-água contido no brilho; tudo em variáveis `--rn-*` sobre as `--fch-*` da moldura. A ᛟ no texto é desenhada (a da fonte sai miúda).
- **Movimento** (revisto com o review-animations): o anel gira em 180 ms (ease-out forte, transição que se refaz no meio, então giros seguidos não engasgam). O giro fica mesmo pelo teclado porque é a informação do jogo: sem ele, o anel "teleporta" e não se vê quem andou nem para que lado. O vizinho arrastado começa 40 ms depois e pisca (opacidade 0,35 → 0 em 320 ms) para ensinar a regra. A ᛟ na marca acende na hora, sem transição (é o sinal; a revisão tirou os 160 ms que havia, e baixou o piscar de 0,85 e 420 ms, que lavava o anel inteiro na folha). Ao abrir, a coluna acende e o miolo afunda (escala 0,92 em 420 ms, evento raro); a moldura confere 1 s depois. Ao falhar, o selo apaga para 55% em 400 ms. Com movimento reduzido os anéis trocam de lugar sem girar e o miolo não afunda; o piscar do vizinho (opacidade) e as cores ficam.
- **Sons** (`som.ts`, receitas do `lib/sons`, respeitam mudo e volume, tudo abaixo de 4 kHz): giro (raspar de pedra e um toque grave), arrasto (um segundo raspar mais grave, 40 ms depois: é o som que ensina a regra), alinhou (sino de pedra baixo, Lá 3), abriu (dois sinos, a laje desliza e assenta) e falhou (um tom que desce).

**Medidas** (regra de teste de jogos):

| Camada | Medida |
|---|---|
| 1. Robô de gente (semente 3011, 200 partidas). Não sabe a regra: acha que cada anel gira sozinho até girá-lo uma vez e ver quem andou. Escolhe pelo que vê (ᛟ na marca e distância das outras): primeiro um giro que melhora; se nenhum, pensa dois giros à frente; se nem assim, mexe para ver. Lembra os últimos 10 estados. Por giro: reação ~250 ms (desvio 50, piso 150) + pensar 450 ms (dois giros: 1,4 s; mexer para ver: 0,7 s) + 180 ms vendo o giro. Gira para o lado errado em ~3,6% dos giros. | Fácil: abriu 98%, 6,5 s, 8,0 giros, 0,28 erro (meta >= 90% em 45 s). Normal: 74%, 9,4 s, 20,9 giros, 0,77 erro (meta 60% a 80% em 60 s). Difícil: 39%, 13,5 s, 54,2 giros, 2,06 erros (meta 25% a 45% em 90 s). Com as sementes 7000 e 12345: 99%/98%, 70%/70%, 36%/33%, todas dentro. Cobrado em `runas/logica.test.ts` e no `registro.test.ts`. |
| 2. Gráfico a cada 0,1 s | `runas/provas/grafico-{facil,normal,dificil}.svg` e `.png` (um painel por anel com a distância da ᛟ à marca, de -4 a +4, e a contagem na marca) e `estado-normal.json`. Propriedades em 30 partidas por dificuldade, em `logica.test.ts`: uma amostra a cada 0,1 s sem buraco; o relógio não passa do limite; a contagem é a das ᛟ na marca; aberto = todas na marca; giros não voltam; cada giro anda cada anel no máximo um passo; depois do fim nada muda; a última amostra é o fim e bate com o resultado; falhar só no limite. |
| 3. Folha de contato | `runas/provas/folha-de-contato.png`: 15 quadros, de 0 a 3,8 s, com o relógio da página parado e as transições do CSS paradas no instante (`document.getAnimations`). Mostra o anel girando, o vizinho indo 40 ms depois e piscando, as ᛟ acendendo, a coluna fechando, o miolo afundando e "A porta abriu". Olhei. |
| 4. Som (render offline, `runas/gerar-provas.mts`) | Jogada de 10,6 s: LUFS integrado -23,0, pico verdadeiro -1,27 dBTP, 0 corte, 0 clique. `.wav` em `docs/design/fechaduras/provas/runas-jogada.wav`. Medir não é ouvir. |
| 5. Travada (Edge, 12 giros em tempo real) | p95 do quadro 16,8 ms, tarefa longa máxima 0 ms, INP de 24 a 48 ms em 3 rodadas (`runas/provas/travada.json`) |
| 6. Layout 1280x800 | `runas/provas/layout-1-inicio-1280.png`, `layout-2-arrastou-1280.png` e `layout-3-aberta-1280.png`. Olhei o 1 e o 2: cabe na moldura. |
| 7. O dono joga | pendente: rascunho para jogar |

- **Jornada só de cliques** (`client/e2e/fechadura-runas.spec.ts`, as 2 passaram em 33 s). A Bia, pela LAN, toca "Tentar abrir" na porta de pedra (Fácil), gira o anel do centro para a direita e vê o anel 2 ir junto ("Andou também: anel 2 (junto)"); com ↑ e → no teclado gira o anel 2, que arrasta o 3. Depois gira pelo que a tela mostra (o `data-posicao` de cada linha, o mesmo número que o desenho gira, resolvido pelo `acharSolucao`) até a coluna fechar. O host confere, a moldura diz "A porta abriu", o mestre lê "Bia abriu a porta. Selo rúnico, Fácil." e o "Tentar abrir" some. Vista vermelha antes, com a tela provisória: "Error: a tela do selo deveria mostrar os 3 anéis de pedra com os botões de girar" (spec:125, 0 elementos). O 2º teste do arquivo (`LAB_FOLHA=1`) grava a travada, a folha, os prints e os gráficos em PNG.

**Decisões do Claude (F5):**

1. A regra do arrasto muda por dificuldade (junto; junto e ao contrário; e o círculo fechado) e o número de anéis é 3, 4 e 5, como a etapa pediu. As combinações foram escolhidas medindo o robô: com 5 anéis, o arrasto "nos dois vizinhos" sem o círculo fechado deixa só 4.096 estados alcançáveis, e o robô abria 100%; com o círculo fechado são 32.768 e ele empaca como gente.
2. A ᛟ é a mesma runa em todos os anéis, em ouro velho, para o jogador saber o que alinhar sem ler texto; as outras 7 runas mudam de ordem em cada anel.
3. O selo começa sem nenhuma ᛟ na marca: a coluna é o que o jogador monta.
4. O embaralhamento sai da semente de cada tentativa (o núcleo sorteia uma nova a cada "Tentar abrir"), como no Cofre: quem falhou não leva o mesmo selo.
5. Sem botão de desfazer: girar para o outro lado é o desfazer, e cada giro já é reversível.
6. O giro anima mesmo pelo teclado (exceção à regra de não animar ação de teclado), porque mostra quem andou e para que lado; com movimento reduzido vira troca instantânea e o piscar do vizinho continua.
7. O aviso falado diz quem andou junto e quem andou ao contrário. Isso revela a regra a quem usa leitor de tela, como o desenho revela a quem vê.
8. O robô "pensa" em 1 ou 2 giros e lembra 10 estados: é a forma de jogar de quem não resolve por método. Os tempos de pensar ficaram fixos; o que se ajustou para bater as metas foram as faixas de giros e o arrasto de cada dificuldade.
9. O `.wav` foi para `docs/design/fechaduras/provas/`, como a etapa pediu; as outras provas estão em `docs/design/fechaduras/runas/provas/`.
10. O Vite 1472 rodou sem HMR e sem vigiar arquivos, por uma config temporária em `tmp/`, já apagada.

**Pendências do Selo rúnico (nada fica para trás):**

- [ ] O dono joga (camada 7): 3 rodadas em cada dificuldade e as 3 perguntas (foi justo ou deu raiva, e em que momento; algo lento, rápido ou estranho; algum som cansou). Depois, ajustar só os números: `CONFIG_DAS_RUNAS` (faixa de giros, arrasto, relógio), os 180 ms do giro (`--rn-giro` e `ANIMACAO_DO_GIRO_MS`) e o `GANHO` de `som.ts`.
- [ ] O robô é bimodal no Normal e no Difícil: ou abre em 10 a 15 s, ou empaca até o relógio acabar. A taxa bate a meta, mas quem empaca espera o tempo todo. Se o dono achar ruim, dá para baixar o `limiteMs` ou pôr um "Recomeçar o selo" (volta ao embaralho inicial sem gastar a tentativa).
- [ ] O relógio quase nunca pesa para quem acha o caminho (média de 6 a 14 s), como nos outros tipos com relógio.
- [ ] O arrasto do anel com o mouse e o dedo não foi passado no navegador; a jornada usa os botões e o teclado. A conta do ângulo está no `Tela.tsx`, sem teste de unidade.
- [ ] O "Testar a fechadura" do mestre com o Selo rúnico não foi passado no navegador; a jornada cobre só o lado do jogador.
- [ ] A propriedade "a última amostra é o fim" foi escrita depois do conserto (achado olhando o gráfico do Difícil, que terminava antes do giro que abriu); não foi vista vermelha.
- [ ] Leitor de tela: não testei com um leitor de verdade; o desenho é uma imagem com rótulo e o aviso é falado (aria-live).
- [ ] O render offline não passa pelo abafador de 4 kHz do app: no app, o som sai um pouco mais escuro que o `.wav`. O pico do "abriu" (-1,27 dBTP) está perto do teto de -1.
- [ ] Fora do recorte, segue aberto: o projeto e2e (`tsconfig.e2e.json`) tem TS2589 em `e2e/task-meio-termo-mesas.spec.ts:69`; a minha spec não tem erro.

## Junção (F7, feita em 30/11/2026)

**Resumo.** Os 6 tipos estão prontos e juntos: cada porta trancada pode ter uma fechadura (Lock pick, Mecanismo, Senha, Cofre de disco, Selo rúnico ou Arrombar), com dificuldade e as opções do tipo, todas com padrão. O mestre põe e testa na ficha da porta; o jogador da LAN toca "Tentar abrir" e joga na tela dele; o host confere e abre a porta. Nada de versão publicada (a etapa não pede).

**FEITO** (commits `6e1983556` o teste do registro e do disco; o commit desta seção traz a jornada e este texto).

- **Registro comum com os 6 tipos** (`client/src/fechaduras/registro.ts`): cada tipo tem tela de verdade e robô. Teste novo em `client/src/fechaduras/registro.test.ts`: "os 6 tipos do editor têm tela de verdade e robô" (visto vermelho antes, com o robô do Cofre trocado por `null` por um instante: `AssertionError: cofre: o robô ainda é null: expected null not to be null`) e "a porta com cada um dos 6 tipos e as suas opções vai ao disco e volta igual" (este não foi visto vermelho: guarda o que a F0 já fazia).
- **Editor da porta com os 6**: a ficha "Fechadura" oferece os 6 (o De mentira fica fora). Na jornada o mestre troca o tipo 6 vezes, escolhe Fácil, desliga a quebra do lock pick e escreve a senha dele.
- **Mestre testando**: o "Testar a fechadura" foi passado no navegador com os 6 tipos (a tela de cada um abre no editor; a Senha foi jogada até "Senha certa. No teste, nada muda no mapa.").
- **Mochila com o Lock pick**: a ficha da jogadora leva o Lock pick (`item_lock_pick`) e abre a porta de lock pick; o mestre toca "Pôr o Lock pick no Acervo" e lê "O Lock pick já está no Acervo".
- **Porta salva e lida**: o teste do disco acima, com as opções de cada tipo.
- **Tela do jogador da LAN**: a jornada abaixo.
- **Site** (`client/src/lobby-site` e o Worker `lobby/nuvem`): **não mostra mapa nem porta** (nenhum dos dois lê `walls` nem `door`). Não há o que juntar lá; anotado. O Worker não foi tocado, por isso o `tsc` dele não rodou.
- **Jornada só de cliques que passa pelos 6** (`client/e2e/fechadura-integracao-6-tipos.spec.ts`, **1 passed em 1,5 min**, Edge, Vite 1470 sem HMR). Uma porta trancada sem fechadura: a jogadora só espia. O mestre escolhe a porta em "Neste mapa", abre "Fechadura" e, para cada tipo, fecha e tranca, escolhe o tipo e Fácil, mexe na opção do tipo e abre o "Testar a fechadura"; a Bia, pela LAN, toca "Tentar abrir" e abre pela solução conhecida (Lock pick: segura e solta no estalo, com o item na mochila; Mecanismo: monta lendo a placa e puxa a alavanca; Senha: a do mestre, 4271; Cofre: segura o lado pedido e solta no clique; Selo: o caminho mais curto pelo que a tela mostra; Arrombar: 3 "Agora!" com o relógio da página parado). Em cada um o host confere, a moldura diz "A porta abriu", o mestre lê "Bia abriu a porta. <tipo>, Fácil." e o "Tentar abrir" some. Vista vermelha antes, com o Lock pick ligado à tela provisória no registro por um instante: `Error: o "Testar a fechadura" do mestre deveria abrir a tela de Lock pick` (spec:115, elemento não encontrado). Travada medida na jornada, durante cada jogada em tempo real: tarefa longa máxima 0 ms e p95 do quadro 16,8 ms nos 5 tipos (INP: Lock pick 48, Mecanismo 32, Senha 48, Cofre 56, Selo 32 ms); o Arrombar mede no spec dele.

**Metas medidas de cada tipo.** % do robô que joga como gente (200 partidas por dificuldade, semente 3011, reação de ~250 ms, nunca abaixo de 150) e o tempo **mediano** de quem abriu, medidos de novo nesta etapa a partir do `registro.ts`; p95 do quadro e som (render offline) medidos por cada tipo na sua etapa. Metas: Fácil >= 90% em até 45 s; Normal 60% a 80% em até 60 s; Difícil 25% a 45% em até 90 s; Senha e Mecanismo sem relógio (passos e erros).

| Tipo | Fácil | Normal | Difícil | p95 do quadro | Som: LUFS integrado (pico verdadeiro) |
|------|-------|--------|---------|---------------|----------------------------------------|
| Lock pick | 100% · 5,5 s | 72,5% · 8,6 s | 34,5% · 11,5 s | 16,8 ms | -22,6 (-2,8 dBTP) |
| Mecanismo (sem relógio) | 100% · 10,3 s · 5 passos · 0 erro | 100% · 21,5 s · 7 passos · 0 erro | 100% · 48,5 s · 11 passos · 2 erros | 16,9 ms | -22,8 (-1,6 dBTP) |
| Senha (sem relógio) | 100% · 2,8 s · 5 toques | 100% · 2,8 s · 5 toques | 100% · 2,8 s · 5 toques | 16,9 ms | -21,9 (-5,8 dBTP) |
| Cofre de disco | 100% · 9,2 s | 68,5% · 10,5 s | 34,5% · 16,4 s | 16,8 ms | -22,6 (-2,2 dBTP) |
| Selo rúnico | 98% · 4,5 s | 74% · 5,6 s | 39% · 9,6 s | 16,8 ms | -23,0 (-1,27 dBTP) |
| Arrombar | 99,5% · 2,2 s | 69,5% · 1,8 s | 36% · 3,2 s | 16,8 ms | -21,4 (-1,8 dBTP) |

A Senha errada nunca abriu (0 de 600, F3). Os números de % mudam um pouco das seções de cada tipo (ex.: Cofre Normal 69% → 68,5%) porque aqui o tempo é a mediana e a conta foi refeita do zero; todos dentro das metas. Medir não é ouvir: os `.wav` estão em `docs/design/fechaduras/provas/`.

**Como jogar (para o dono testar, só cliques).**

1. Abra uma aventura no app. No livro da esquerda (Ficha), com nada selecionado, clique a porta na lista "Neste mapa" (ou clique na porta no mapa com a ferramenta Selecionar).
2. Na ficha da porta: Estado "Fechada", ligue "Trancada", abra a parte "Fechadura" e escolha o tipo e a dificuldade. As opções do tipo aparecem embaixo (quebra do lock pick, senha, dica e trava, com o tempo da trava, combinação do mestre no Cofre, peça que falta, barulho e cansaço). A porta trancada com fechadura mostra no mapa o selo do tipo (G2).
3. "Testar a fechadura" joga ali mesmo, sem mudar nada no mapa.
3b. Para jogar de verdade como mestre (01/12/2026): encoste uma ficha na porta trancada (arraste-a até a porta) e dê dois cliques na porta com a ferramenta Selecionar, ou clique a porta com o botão direito e escolha "Tentar abrir com a ficha". O minigame abre com o nome da ficha no título; acertou, a porta destranca e abre. Arrastar a ficha contra a porta mostra o aviso com "Tentar abrir". Atenção: com "Trancada" desligada a fechadura não vale, e a porta abre no toque de sempre (o editor avisa na parte "Fechadura").
4. Para jogar como jogador: aba Grupo, "Abrir mesa online"; no navegador ou celular, entre com o código; atribua a ficha; encoste a ficha na porta e toque "Tentar abrir". Para o Lock pick, a ficha precisa do Lock pick na mochila. Na tela da jogadora o selo da fechadura fica inteiro por cima da névoa e da ficha encostada (G3b); debaixo de um telhado que ela vê, só o da porta.
4b. Um pino com "Fechadura com segredo" que destranca uma porta ("Destranca também") sugere pôr o minigame na própria porta: "Selecionar a porta" abre a ficha dela, onde mora "Fechadura" (G3b).
5. Como cada um se joga: **Lock pick**, segure o botão (ou Espaço) e solte quando estalar ("Solte!"). **Mecanismo**, toque uma engrenagem e depois um eixo (ou arraste), monte o caminho da manivela até a trava e puxe a alavanca. **Senha**, digite e toque OK (ou abra "Digitar num campo de texto" e escreva, com traço ou espaço se quiser). **Cofre**, segure o lado que a tela pede e solte no clique, número a número. **Selo rúnico**, gire os anéis (↺ ↻ ou as setas) até as ᛟ formarem a coluna; girar um anel arrasta o vizinho. **Arrombar**, toque "Empurrar" quando ele virar "Agora!", 3 vezes seguidas (4 no Difícil); de olhos fechados, ouça a madeira ranger duas vezes ("um, dois") e empurre no tempo seguinte (G3b).
6. É rascunho para jogar (camada 7): 3 rodadas em cada dificuldade de cada tipo, e as 3 perguntas: foi justo ou deu raiva (em que momento)? algo lento, rápido ou estranho? algum som cansou? Depois disso ajusto só os números de cada tipo (estão listados nas seções de cada um).

**Decisões do Claude (F7):**

1. A jornada da junção escolhe a porta pela lista "Neste mapa" do livro do mestre, e não por um clique no mapa: o editor enquadra a cena no espaço livre entre os livros, e a conta da câmera ou a busca da porta pela cor erraram (pegaram a peça de chão e a ficha). A lista é um gesto real do mestre e não depende da câmera.
2. A jornada joga tudo na Fácil, numa porta só: o mestre fecha, tranca e troca o tipo a cada rodada, o que prova também que a mesma porta aceita trocar de fechadura no meio da mesa. Normal e Difícil ficam com o robô.
3. O Arrombar vai por último porque é o único que para o relógio da página da jogadora (`page.clock`); a travada dele fica no spec dele.
4. Na jornada o mestre desliga "O lock pick pode quebrar", para uma falha de tempo do Playwright não tirar o item no meio da prova (a quebra está provada em `net/fechaduraNoHost.test.ts`).
5. As linhas comuns das pendências ("Decidir a sobreposição" e "Telas, lógica e robôs dos 6 tipos") foram marcadas por esta etapa, com a referência.

**Pendências com dono (nada fica para trás; juntadas das F0 a F6):**

- [ ] **O dono joga (camada 7)**, os 6 tipos: é o teste que decide. Os números a ajustar estão nas seções de cada tipo.
- [x] (G1, `7538d8b97`) Núcleo: o atributo da ficha não chega à tela (`PropsDaTela`). A lógica já aceita: a Força alarga a zona do Arrombar, a Agilidade a janela do Lock pick, a Percepção a do Cofre. Faltam a opção "O atributo ajuda" na Fechadura e no editor e a ficha em `PropsDaTela`/`FechaduraDoJogador`.
- [x] (G1, `7538d8b97`) Núcleo: Mecanismo mostrar antes de jogar se a ficha tem a peça (hoje o host recusa no "venceu").
- [x] (G1, `1395178be`) Núcleo: registro das tentativas na página Jogos (hoje é o aviso).
- [x] Desenho da fechadura no mapa (cadeado, teclado, disco, selo) em `pixi/drawDoors.ts`. **Feito na G2** (`ceff8a63a`, `bf5714182`).
- [x] Senha: travar por tempo ou por rodadas (campo novo, host e batalha). **Por tempo, feito na G2** (`94f289987`, `5abbd2be9`); por rodadas está na tabela da G2.
- [x] Cofre: "Combinação do mestre" (o mestre escreve os números; um bilhete no mapa pode dá-la); pede decidir onde mora o segredo. **Feito na G2** (`94f289987`, `5abbd2be9`).
- [ ] Arrombar: "Arrombar também" numa porta de outro tipo, e o "Cansa" tirar SP.
- [x] FORA DO ARTEFATO: juntar com a fechadura com segredo do pino (`client/src/player/PlayerLockPad.tsx`, `client/src/lib/pinLock.ts`); o teclado do pino pode usar o painel da Senha. Decide o dono. **Feito na G2** (`94f289987`, `5abbd2be9`): a Senha usa o campo e a conferência do pino; a sugestão no editor do pino está na tabela da G2.
- [x] `DoorState.fechadura` e `Pin.fechadura` tinham o mesmo nome em objetos diferentes: **feito na G3b** (`c81f2a99b`, `Pin.fechadura` virou `Pin.segredoPublico`).
- [x] Leitor de tela: o aviso falado chega tarde nos jogos de reação (Lock pick, Cofre, Arrombar); nenhum tipo foi testado com leitor de verdade. **Rótulos e a dica do som feitos na G2** (`5abbd2be9`); o leitor de verdade e o som da zona do Arrombar estão na tabela da G2.
- [ ] O render offline do som não passa pelo abafador de 4 kHz do app (no app sai um pouco mais escuro que o `.wav`).
- [x] (G1, `a1117fed1`) Passados no navegador: a quebra do Lock pick e o caso sem Lock pick, o TRAVADO da Senha e o "Cansa".
- [ ] Não passados no navegador: o arrasto do disco (Cofre) e do anel (Selo) com mouse e dedo (sobrou da G1, ver lá). **Mouse feito na G3a** (`f13f1f08c`); o dedo continua na tabela.
- [ ] Mecanismo: o foco do teclado poderia ir ao primeiro eixo quando a peça é pega.
- [x] Lock pick: o tremor usa um ease-out na animação inteira (o defeito que a Senha mediu e consertou); vale medir igual. **Feito na G2** (`5abbd2be9`).
- [ ] O relógio quase nunca pesa nos tipos com relógio (medianas de 2 a 16 s contra 45, 60 e 90 s): se o dono quiser pressão de tempo, basta baixar o `limiteMs`.
- [ ] Fora do recorte: o projeto e2e (`tsconfig.e2e.json`) tem o TS2589 em `e2e/task-meio-termo-mesas.spec.ts:69`, de outra área.

## G1: pendências do núcleo (30/11/2026)

Feito, item por item do auditor:

1. **O portão do Mecanismo sujava as provas.** `client/e2e/fechadura-mecanismo-abrir.spec.ts` grava os 3 prints só com `LAB_FOLHA=1`, como os outros 5 specs. Os 3 png reescritos às 21:03 (semente sorteada; o `tela-2` mostrava a manivela grande passando da borda) voltaram aos da F2, que já estavam no git (decisão do Claude: reverter; o defeito do print virou o item 5). Commit `b1321608f`.
2. **O atributo da ficha chega à tela.** A porta guarda qual atributo ajuda (`Fechadura.atributo`: ausente = o do tipo, Agilidade no Lock pick, Percepção no Cofre, Força no Arrombar; `false` = nenhum; um nome = outro atributo). No editor, "O atributo da ficha ajuda" e "Qual atributo". A tela do jogador acha o valor na ficha dele (nome ou sigla no sistema da mesa, sem acento, base + modificador: `lib/fechaduras/atributo.ts`), a moldura diz "Força 30: zona 25% maior." e cada tela passa `alargarDoAtributo` à lógica. O Cofre passou a aceitar o alargar (`criarPartida(..., { alargar })`). Teste `lib/fechaduras/atributo.test.ts`, visto vermelho: `AssertionError: expected 275 to be close to 330` (o Cofre ignorava o alargar) e `expected { tipo: 'arrombar', …(1) } to deeply equal { tipo: 'arrombar', …(2) }` (o disco perdia o atributo). Commit `7538d8b97`.
3. **O registro das tentativas.** Toda tentativa que o host confere (abriu, não abriu, quebrou o lock pick, senha errada, travou, barulho) vira uma linha em "Tentativas nas fechaduras", na página Jogos (lista, embaixo das abas), a mais nova em cima, com quem, o tipo, a cena e o que aconteceu; o aviso da fechadura ganhou "Ver", que abre essa página. Teste `net/fechaduraNoHost.test.ts` ("toda tentativa conferida vira uma linha do registro"), visto vermelho: `AssertionError: expected undefined to deeply equal { resultado: 'abriu', …(2) }`. Commit `1395178be`.
4. **O Mecanismo mostra a peça antes de jogar.** Com peça que falta, a tela diz "<peça> está na sua mochila." ou "<peça> não está na sua mochila: sem ela a porta não abre.", e o "Encaixar" fica desligado sem ela. A conta é a mesma do host (`mochilaQueConta` + `vagaDoItem`). Teste `player/fechadura/fichaNaFechadura.test.ts`, visto vermelho com a conta trocada por `null` por um instante: `AssertionError: expected null to be true`. Commit `7538d8b97`.
5. **A placa do Mecanismo cabe tudo.** As margens crescem com o que gira perto delas (manivela grande com o braço, trava grande com a seta, a maior engrenagem da bandeja). Teste de propriedade `fechaduras/mecanismo/placa.test.ts` (300 sementes por dificuldade, com e sem peça), visto vermelho: `AssertionError: 6375 coisas passam da borda`. Commit `5d8ed6b8c`.
6. **Jornadas só de cliques** (Edge, Vite 1470 sem reaproveitar): a quebra do Lock pick (Difícil, falha de propósito segurando além do estalo até o host sortear a quebra; depois "Você precisa de um Lock pick na mochila."), o TRAVADO da Senha (3 erros, a porta recusa com "A fechadura travou. Só o mestre destrava.") e o "Cansa" do Arrombar (recusa "Você ainda está sem fôlego", volta depois dos 5 s do mestre; "Força 30: zona 25% maior."). Nas 3 o mestre abre a página Jogos pelo "Ver" do aviso e lê a linha. **3 passed (1,9 min)** e de novo **3 passed (1,3 min)**. Vistas vermelhas com o registro desmontado por um instante: `3 failed` (`Error: element(s) not found` em arrombar.spec:226, lockpick.spec:178, senha.spec:174). Commit `a1117fed1`.

**Decisões do Claude (G1):**

1. Escala do atributo: 1 ponto = 1% a mais, até 25% (o teto que as lógicas já tinham). Simples e igual para todo sistema.
2. O registro mora na memória da sessão do app (como o aviso), com 200 linhas no máximo e "Limpar a lista"; não vai ao disco.
3. O atributo padrão vem ligado (a Força do Arrombar era parte do pedido); o mestre desliga por porta.
4. A peça que falta não impede jogar: só avisa e desliga o "Encaixar" (montar sem a peça continua valendo para treinar).

**Ficou da G1 (nada fica para trás):**

- [x] **Feito na G3a** (`f13f1f08c`), ver a seção. O arrasto do disco (Cofre) e do anel (Selo) com mouse no navegador: não coube nos passos desta etapa (o limite de 200). Próximo passo: uma jornada em `fechadura-cofre.spec.ts` e outra em `fechadura-runas.spec.ts` com `mouse.down`/`move`/`up` sobre o disco e o anel.
- [x] **Feito na G3a** (`a65fad185`). A escala do atributo não sabe o tamanho do sistema: no One Piece a Força vai a milhares (os ranks começam em 40), então quase toda ficha chega ao teto de 25%. Alternativa pronta para decidir: usar o rank do atributo (`AtributoDoSistema.rank`, 2,5% por rank) quando o sistema tem tabela.
- [x] **Feito na G3a** (`a65fad185`; o valor já estava em `atributos`, faltava o nome, ver a seção). A ficha DBT guarda os atributos em `Personagem.dbt`, não em `atributos`: nela o atributo não ajuda.
- [x] **Feito na G3a** (`a65fad185`). O registro das tentativas não vai ao disco: fechar o app apaga a lista.
- [x] **Feito na G3a** (`f13f1f08c`). Sem jornada própria no navegador: o texto da peça do Mecanismo ("não está na sua mochila") e a opção "O atributo da ficha ajuda" no editor (o efeito do atributo passou na jornada do "Cansa").
- [x] Da seção "Junção", continuam sem dono nesta etapa: o desenho da fechadura no mapa (`pixi/drawDoors.ts`), a trava da Senha por tempo, a "Combinação do mestre" no Cofre, o leitor de tela, o tremor do Lock pick e a junção da Senha com o teclado do pino (`PlayerLockPad` e `normalizeLockAnswer`; recomendação: a Senha da porta reaproveita os dois). **Todos com dono na G2** (ver a seção e a tabela).


**Regressão da G1** (as 8 specs das fechaduras, Edge, Vite 1470): 11 passed, 5 skipped (as provas com `LAB_FOLHA=1`), 1 failed: a jornada antiga "falta uma peça" do Mecanismo clicava o "Encaixar" sem a peça (`TimeoutError` em `fechadura-mecanismo-abrir.spec.ts:226`), o que a G1 mudou de propósito. A jornada passou a conferir o aviso antes de jogar e o botão desligado (`1fc55186a`): **2 passed (44 s)**. `tsc --noEmit` do client: limpo; o do e2e só tem o TS2589 de `task-meio-termo-mesas.spec.ts:69`, de outra área.

## G2: o selo no mapa, a Senha com o campo do pino e a junção (30/11/2026)

Feito, item por item do auditor (parte 6):

1. **O selo da fechadura na porta do mapa** (`pixi/drawDoors.ts`). Um disco creme de 13 px de tela, com o contorno escuro da porta e o desenho do tipo em tinta escura: buraco de fechadura (Lock pick), engrenagem (Mecanismo), teclado 3x3 (Senha), disco com a marca (Cofre), a runa ᛟ (Selo rúnico) e a rachadura (Arrombar). Tamanho fixo na tela, chapado e opaco como o cadeado. O mestre vê na porta fechada com fechadura (vermelha se trancada, creme se não); a jogadora vê na porta trancada que ela vê (ela nunca recebe "trancada", só a fechadura enquanto trancada). Na porta de cor própria, o selo fica no lugar do cadeado e o contorno vermelho continua. Teste `pixi/drawDoors.fechadura.test.ts`, visto vermelho: `4 failed` (`expected undefined to be close to 150`) e, depois, a regra da jogadora: `expected [] to have a length of 1 but got +0`. Prints a 1280x800: `docs/design/fechaduras/g2/layout-1-selos-no-mapa-do-mestre-1280.png` e `layout-2-selo-no-mapa-da-jogadora-1280.png`. Commits `ceff8a63a`, `bf5714182`.
2. **A Senha reaproveita o `PlayerLockPad` e o `normalizeLockAnswer`** (uma coisa, um lugar). A conferência é uma só: `combinacaoConfere` em `lib/pinLock.ts`, chamada pelo `lockAccepts` do pino e pelo `senhaConfere` da porta (traço, espaço, ponto e caixa não contam nas duas). A tela da Senha ganhou "Digitar num campo de texto ▾", que abre o `PlayerLockPad` do pino com o rótulo "Senha" (o pino continua "Combinação"); o texto passa pelo painel (`senha/logica.ts:enviarDoCampo`) e o NEGADO e o TRAVADO seguem iguais. O fio aceita a tentativa até 64, o teto do campo do pino. Testes: `lib/fechaduras/juncaoG2.test.ts` (visto vermelho: `AssertionError: expected false to be true` e `TypeError: enviarDoCampo is not a function`) e a guarda `player/PlayerLockPad.test.tsx` (pino com "Combinação" e volantes, Senha com "Senha"; guarda, não vista vermelha). Commits `94f289987`, `5abbd2be9`, `8ea4930b2`.
3. **A trava da Senha por tempo.** `Fechadura.travaS` (só do mestre): a trava dura N s e depois as tentativas voltam cheias; ausente = até o mestre destravar, como antes. O host grava `travadaAte`, recusa com "A fechadura travou por um tempo. Espere e tente de novo." e diz "Senha errada. A fechadura travou por 30 s."; o mestre lê "A fechadura travou por 30 s (ou destrave no editor da porta).". No editor: "Trava por quanto tempo" (até você destravar, 30 s, 1, 5, 10 ou 30 min). "Destravar" zera também o tempo. Commits `94f289987`, `5abbd2be9`.
4. **A combinação do mestre no Cofre.** `Fechadura.combinacao` (2 a 6 números de 0 a 39) vale no lugar da semente, no tamanho dela. No editor: "Combinação do mestre", com a nota que diz se vale ("O disco abre em 5-17-30, alternando o lado a cada número."). Vazia = sorteada. Commits `94f289987`, `5abbd2be9`.
5. **Leitor de tela.** `fechaduras/leitorDeTela.test.tsx` monta as 6 telas e confere: todo botão tem nome, todo campo tem rótulo, há um lugar que fala (status ou aria-live) e o desenho tem nome ou fica escondido. As 6 já passavam nisso. O que faltava: os jogos de reação não diziam que o sinal é um som. A dica do Lock pick e a do Cofre agora dizem "Sem olhar, ouça o estalo/o clique: é ele o sinal." Visto vermelho: `expected 'Pino 1 de 4Folga1:00…' to match /ouça o estalo/i`. O botão do campo da Senha mantém o nome e mostra o estado por `aria-expanded`. Commit `5abbd2be9`.
6. **O tremor do Lock pick.** O tremor das fechaduras ficou num lugar só (`fechaduras/tremor.ts`): cada vai e volta com a curva do pêndulo e a mesma fatia do tempo, linear no todo. A Senha e o Lock pick (estalo 1,5 px e escorregão 3 px, 140 ms) usam o mesmo. Medido no modelo do WAAPI (`fechaduras/tremor.test.ts`, a cada 1 ms, sem navegador): o de antes chegava a 95% do 1º extremo em **11 ms** de 140 (o 1º trecho tem 46,7 ms); o de agora chega entre 60% e 100% do trecho. Visto vermelho: `TypeError: Cannot read properties of undefined (reading 'deslocamentos')`. Commit `5abbd2be9`.
7. **Jornadas só de cliques** (`client/e2e/fechadura-g2.spec.ts`, Edge, Vite 1471): (a) a Bia abre o campo de texto da Senha, erra uma vez, a porta trava por 30 s e recusa; passado o tempo (o relógio de verdade do host), ela abre com "42-71"; (b) o mestre troca o tempo da trava e escreve a combinação do Cofre na mesma porta. **2 passed (1.1m)**. Vistas vermelhas com o botão do campo e a escolha do tempo escondidos por um instante: `2 failed` (`element(s) not found` em `fechadura-g2.spec.ts:108` e `:147`). Print do campo aberto: `docs/design/fechaduras/g2/layout-3-campo-de-texto-da-senha-1280.png`. Commit `bf5714182`.

**Regressão da G2:** as jornadas da Senha, do Lock pick, do Cofre, da integração dos 6 tipos e a da G2: **8 passed, 3 skipped** (as provas com `LAB_FOLHA=1`) em 1,7 min. Unidade: 28 arquivos, **251 passed** (fechaduras, porta no mapa, pino, recorte, host). `tsc --noEmit` do client: limpo; o do e2e só tem o TS2589 de `task-meio-termo-mesas.spec.ts:69`, de outra área. O Worker (`lobby/nuvem`) não foi tocado.

**Decisões do Claude (G2):**

1. A conferência é a do pino (`normalizeLockAnswer`): a Senha passou a aceitar "42-71" e "42 71" para 4271. A senha gravada continua só letras e números.
2. O painel de teclas continua sendo o jogo da Senha; o `PlayerLockPad` entra ao lado dele como "campo de texto" (bom para colar o bilhete e para o leitor de tela), e não no lugar. O pino não mudou.
3. Depois da trava por tempo, as tentativas voltam cheias (e não "mais uma"). A trava por rodadas não foi feita: rodada só existe na batalha (outro workflow).
4. A combinação do mestre vai à tela da jogadora, como a semente já ia: o disco dela precisa dos números para clicar. O que ela não vê é o número escrito.
5. O selo cobre o ponto de "por atravessar" enquanto a porta está trancada; o ponto volta quando ela destranca.
6. O mestre vê o selo também na porta fechada e destrancada que tem fechadura (o creme diz que não tranca); na aberta, nunca.
7. Medir o tremor no modelo do WAAPI, e não no navegador: dá a mesma conta a cada 1 ms sem regravar as provas do Lock pick. A medida no navegador ficou na tabela abaixo.

**Pendências abertas, com dono e lugar (nada fica para trás; nenhuma ficou só com "Núcleo" ou "decide o dono").** "G3" é a próxima etapa das fechaduras (agente Designer, sem worktree, na main).

| Pendência (linhas deste plano) | Dono | Lugar |
|---|---|---|
| O dono joga, camada 7 (151, 204, 254, 306, 365, 424, 481) | o dono, com o rascunho | seção "Como jogar" da Junção; depois só números nos `CONFIG_*` de cada `logica.ts` |
| O relógio quase nunca pesa (200, 307, 369, 426, 497) | o dono diz depois de jogar; o G3 ajusta | `limiteMs` em `fechaduras/<tipo>/logica.ts` |
| ~~O selo do lado de lá some na névoa da jogadora (só a metade do lado dela aparece; ver `layout-2`)~~ **Feito na G3b** (`7b03d9d8c`, `fa07332c3`): faixa `selosDasPortas` acima da névoa e das fichas | G3 | `pixi/drawDoors.ts:drawSelosDasPortas`, `lib/camadas/ordem.ts`, `player/PlayerView.tsx` |
| ~~Trava da Senha por rodadas (resto de 245 e 486)~~ **Feito na G4** (`ded494268`, jornada do editor em `fechadura-g4.spec.ts`); o host lê a rodada pela ponte da batalha, sem tocar `stores/batalha` | G4 | `lib/fechaduras/fechadura.ts`, `net/fechaduraNoHost.ts`, `net/hostSession.ts:rodadaDaBatalha`, `components/fechaduras/CampoDaFechadura.tsx` |
| ~~O editor do pino sugerir "ponha a fechadura na própria porta" quando o `abrePorta` aponta uma porta (resto de 489)~~ **Feito na G3b** (`c81f2a99b`, jornada `fa07332c3`) | G3 | `components/PinLockControls.tsx` |
| ~~`DoorState.fechadura` e `Pin.fechadura` com o mesmo nome (102, 490)~~ **Feito na G3b** (`c81f2a99b`); sobra o comentário de `net/protocol.ts:331`, que ainda diz `Pin.fechadura` (arquivo de outra sessão, não tocado) | G3; o comentário, quem pegar `net/protocol.ts` depois da outra sessão | `types/map.ts`, `lib/fogFilter.ts`, `player/playerConnection.ts`; `net/protocol.ts:331` |
| "Arrombar também" numa porta de outro tipo, e o "Cansa" tirar SP (367, 368, 488). **G5: não entram, decisão do Claude** (o dono aprovou as fechaduras como estão: "eu gostei de tudo", 01/12; ver "Decisões do Claude (G5)"); só voltam se ele pedir. **G4: não feitos.** Os dois estão marcados "se o dono quiser" (367, 368) e mudam o jogo que o dono está jogando agora: a 2ª ação na tela do jogador (onde fica o botão, o que o selo mostra) e quanto SP o fôlego tira (e o que é SP no Dragon Ball) são decisões dele | o dono decide se quer; se sim, G5: Designer (2ª ação na tela) e programador (campo, fio e host) | `lib/fechaduras/tipos.ts` (campo), `player/fechadura/FechaduraDoJogador.tsx` (2ª ação), `net/fechaduraNoHost.ts` (SP pelo `AppliedPuzzle.personagens`) |
| Leitor de tela de verdade (NVDA) nas 6 telas (203, 251, 312, 373, 430, resto de 491). **Roteiro feito na G3a:** `docs/design/fechaduras/g2/roteiro-nvda.md` (`f13f1f08c`) | o dono (é quem tem NVDA na máquina) com o roteiro | roteiro em `docs/design/fechaduras/g2/`; os rótulos já passam em `leitorDeTela.test.tsx` |
| ~~O Arrombar não tem sinal sonoro da zona (quem não vê não joga)~~ **Feito na G3b** (`de0195a2b`): a contagem do rangido; falta o dono ouvir e jogar de olhos fechados | G3; o dono ouve | `fechaduras/arrombar/som.ts`, `logica.ts`, `robo.ts` e `Tela.tsx` |
| O render offline não passa pelo abafador de 4 kHz (155, 202, 250, 313, 372, 431, 492) | G3 | os `gerar-provas.mts` de cada tipo, com o mesmo filtro de `lib/sons/contexto.ts` |
| ~~O arrasto do disco (Cofre) e do anel (Selo) com mouse e dedo (308, 427, 494, 520)~~ **Mouse feito na G3a** (`f13f1f08c`); **dedo feito na G4** (ver a seção G4: o Cofre não arrastava no tablet) | G4 | `client/e2e/fechadura-cofre.spec.ts` e `fechadura-runas.spec.ts`, com o dedo de `e2e/helpers/dedoNaTela.ts` |
| ~~A medida do tremor do Lock pick no navegador (folha de contato com o estalo)~~ **Feito na G3b** (`fa07332c3`); **vista vermelha** depois (`4383ca3fb`): com o tremor de antes da G2 de volta em `fechaduras/tremor.ts` por uma rodada, `Expected: < 0.85, Received: 1.5762711864406782` (spec:371); arquivo de volta com `git checkout`, 1 passed | G3 | `client/e2e/fechadura-lockpick.spec.ts` (provas com `LAB_FOLHA=1`), `provas/tremor-do-estalo.json` e `provas/folha-do-tremor.png` |
| "Testar a fechadura" do mestre com a tela de verdade, por tipo (153, 197, 246, 309, 370, 428) | G3 | uma jornada por tipo no spec dele (a integração já abre o Testar dos 6, sem jogar até o fim) |
| ~~Jornadas que faltam: a peça na mochila abre e gasta (154), o texto "não está na sua mochila" e o toggle do atributo (524), o "Cansa" do Testar (370)~~ **G3a fez a peça, o "está na sua mochila" e o toggle** (`f13f1f08c`); **o "Cansa" do Testar, na G4** (o Testar não dizia o fôlego; ver a seção G4) | G4 | `fechadura-g4.spec.ts` |
| ~~Escala do atributo sem o tamanho do sistema (521)~~ **Feito na G3a** (`a65fad185`) | G3 | `lib/fechaduras/atributo.ts` (`alargarDoAtributo`), com `AtributoDoSistema.rank` |
| ~~A ficha DBT não ajuda (522)~~ **Feito na G3a** (`a65fad185`) | G3 | `lib/fechaduras/atributo.ts:valorNaFicha`, lendo `atributos` (`lib/dbt/modelo.ts:11`; o valor não mora em `Personagem.dbt`) |
| ~~O registro das tentativas não vai ao disco (523)~~ **Feito na G3a** (`a65fad185`); a última tentativa antes de fechar a janela não se perde mais (`6aea78ba9`, ver "Ficou da G3a") | G3 | `stores/tentativasNasFechadurasStore.ts` e a pasta da aventura |
| ~~Mecanismo: foco no primeiro eixo ao pegar a peça (157, 495)~~ **Feito na G4** (ver a seção G4) | G4 | `fechaduras/mecanismo/Tela.tsx` |
| Mecanismo: o gráfico como imagem (158) e o som "solto" baixo, -38 LUFS (156, ouvir) | G3 (gráfico); o dono ouve | `docs/design/fechaduras/mecanismo/gerar-provas.mts` |
| Lock pick: a Normal em tempo real no Playwright (201) | o dono (reação de gente) | jogar a Normal; o robô já mede 72,5% |
| Senha: a dificuldade pesa pouco (248) e a meta das letras passou justa (249) | o dono diz depois de jogar; o G3 ajusta | `CONFIG_DA_SENHA` e `META_DAS_LETRAS` em `senha/logica.ts` |
| Arrombar: a zona do 1º empurrão fora do gráfico (371) | G3 | `docs/design/fechaduras/arrombar/gerar-provas.mts` |
| Selo rúnico: o robô bimodal (425) e a propriedade escrita depois do conserto (429) | G3 | `fechaduras/runas/robo.ts` e `logica.test.ts` |
| TS2589 no projeto e2e (314, 432, 498) | quem mantém essas specs (outro workflow) | `e2e/task-meio-termo-mesas.spec.ts:69` e `e2e/task-guias-desenho.spec.ts:40` |
| Os diagramas que os hooks pediram (`arquitetura-render-editor`, `desenhado-integracao`): o selo não muda a estrutura, não atualizei | G3, se o desenho da porta ganhar camada nova | `docs/diagrams/` e `INDEX.md` |

## G3a: núcleo e host (01/12/2026)

Recorte desta etapa: itens 1, 2, 3, 4, 5, 9, 11 e 12 da lista da G3. Os itens 6 (selo acima da névoa), 7 (som da zona do
Arrombar), 8 (tremor do Lock pick no navegador) e 10 (sugestão do editor do pino e o renome de `Pin.fechadura`) são da
outra etapa da G3 e continuam na tabela acima.

Feito:

1. **O arrasto com mouse** (item 1). `fechadura-cofre.spec.ts`: a Bia segura o aro do disco (`.cf-pega-mao`) e arrasta em arcos de 3° para o lado da vez até "Solte!", e solta; os 3 números e a porta abrem só arrastando. `fechadura-runas.spec.ts`: ela aperta no meio de um anel e arrasta um arco de 50° (um passo); o anel de fora vai e volta, e o caminho do `acharSolucao` inteiro, só arrastando, abre a porta. Vistas vermelhas com o `onPointerDown` do disco e do selo tirados por um instante: `fechadura-cofre.spec.ts:317` (`element(s) not found`, nenhum número encaixado) e `fechadura-runas.spec.ts:299` (`toHaveAttribute(expected) failed`). Commit `f13f1f08c`.
2. **A escala pelo rank** (item 2). `lib/fechaduras/atributo.ts:ajudaDaFicha`: com tabela de rank no sistema, 2,5% por rank (o R10 chega ao teto de 25%); sem tabela, 1% por ponto, como antes. No One Piece, Força 30 é R1 (2,5%), 160 é R4 (10%), 3000 é R10 (25%). A moldura diz "Força 160 (R4): zona 10% maior." (com vírgula quando há decimal: "2,5%"). Teste `lib/fechaduras/atributoG3.test.ts`, visto vermelho: `TypeError: ajudaDaFicha is not a function`. Commit `a65fad185`.
3. **A ficha Dragon Ball ajuda** (item 3). O valor já morava em `Personagem.atributos` (`lib/dbt/modelo.ts`: "Os 7 atributos ficam nos campos GENÉRICOS"); o que faltava era o nome: o Dragon Ball Tales não tem Agilidade nem Percepção. Na porta com o atributo padrão, a Destreza faz o papel da Agilidade (Lock pick) e a Sabedoria o da Percepção (Cofre) (`PARENTES_DO_PADRAO`); a Força é a mesma. Mesmo teste, mesma linha vermelha. Commit `a65fad185`.
4. **O registro por aventura** (item 4). `tentativas-nas-fechaduras.json` na pasta da aventura (`lib/fechaduras/tentativasNoDisco.ts`, escrita segura), ligado no App só no Tauri (`seguirAPastaDasTentativas`) pela `ligarTentativasAoDisco` da loja: abrir a aventura lê a lista dela; cada tentativa (e o "Limpar a lista") grava em até 1 s; trocar de aventura grava a de antes e troca a lista. Teste `stores/tentativasNasFechadurasStore.test.ts`, visto vermelho: `TypeError: ligarTentativasAoDisco is not a function` e `TypeError: textoDasTentativas is not a function`. Commit `a65fad185`.
5. **O host confere o atributo** (item 5). A tela tira a ajuda ao abrir a tentativa (e no "Tentar de novo"), joga com ela e manda o `alargar` no "venceu" (`JogadaNaFechadura`); o host refaz a conta com a ficha dele (`ajudaDaFicha`, os atributos do sistema da aventura) e recusa o que passar dela com `atributo_nao_confere`: "O atributo da sua ficha mudou durante a tentativa. Feche e tente de novo.". Vistos vermelhos: `AssertionError: expected { ok: true, tipo: 'abriu', …(4) } to deeply equal { ok: false, …(1) }` e `AssertionError: expected { resultado: 'venceu' } to deeply equal { resultado: 'venceu', alargar: 0.1 }`. Commit `a65fad185`.
6. **As jornadas que faltavam** (item 9), só de gestos: (a) `fechadura-g2.spec.ts`: o mestre troca a porta para o Cofre, Fácil, escreve "5 17 30"; a Bia vê "Percepção 20 (R1): janela 2,5% maior."; o mestre desliga "O atributo da ficha ajuda" e a linha some; ela joga e o disco para no 5 e no 17, e o 30 abre. (b) `fechadura-mecanismo-abrir.spec.ts`: a Lara com a Engrenagem de bronze na mochila, porta Difícil: "Engrenagem de bronze está na sua mochila.", o "Encaixar" ligado, a porta abre e o mestre lê "Engrenagem de bronze ficou no mecanismo". Vistas vermelhas com o toggle e o texto escondidos por um instante: `fechadura-g2.spec.ts:202` (`element(s) not found`) e `fechadura-mecanismo-abrir.spec.ts:253` (`toContainText(expected) failed`). Print a 1280x800 com `LAB_FOLHA=1`: `docs/design/fechaduras/g3/layout-mecanismo-dificil-1280.png` (cabe tudo). Commit `f13f1f08c`.
7. **Defeito achado pela jornada (b):** a tela da jogadora procurava a peça na mochila da ficha, mas a ficha chega pela LAN SEM a mochila (`paraOFio` tira); quem a mostra é o boneco (espelho da ficha, `lib/mochila/espelho.ts`). Com ficha ligada, o "não está na sua mochila" aparecia sempre e o "Encaixar" ficava desligado. Agora, sem a mochila na ficha, conta o boneco (`fichaNaFechadura`). O host já estava certo (lê a ficha do mapa do mestre). Teste em `player/fechadura/fichaNaFechadura.test.ts`, visto vermelho: `AssertionError: expected false to be true`. Commit `f13f1f08c`.
8. **O roteiro do NVDA** (item 12): `docs/design/fechaduras/g2/roteiro-nvda.md` (antes, as 3 perguntas por porta, a tabela dos 6 tipos com as teclas e as falas que as telas têm de verdade). Commit `f13f1f08c`.
9. **A trava da Senha por rodadas** (item 11): não feita. Em 01/12 o bloco 8 da fila das mecânicas ainda rodava (`stores/batalha/ordem.ts`, `lib/batalha/condicoes.ts` e `lib/treino/*` com mudança de outro sem commit). Continua na tabela.

**Regressão da G3a** (Edge, Vite 1470): as 9 specs das fechaduras, **16 passed, 5 skipped** (provas `LAB_FOLHA`), 2 failed: `fechadura-lockpick.spec.ts:117` (a Agilidade 30 da Lara virou R1, 2,5%, e a jornada de gestos foi escrita com a janela 25% maior) e um tropeço do `jogadoraEntra` em `fechadura-g2.spec.ts:178`. Consertos (`bbdda3ecb`): a Lara do Lock pick com Agilidade 950 (R10, a mesma janela de antes) e a jornada da combinação no Fácil (no Normal ela travou o cofre 2 vezes em 4 rodadas: a latência dos gestos deixava escapar 2 números). Depois: Lock pick + G2, **4 passed, 1 skipped**; a da combinação **1 passed** duas vezes seguidas. Unidade: fechaduras, host, puzzles, loja: **38 arquivos, 247 passed** e `fichaNaFechadura` 3 passed. `tsc --noEmit` do client: limpo; o do e2e só tem o TS2589 de outra área (agora em `task-meio-termo-pecas-lote2.spec.ts:212`). O Worker (`lobby/nuvem`) não lê nada do que mudou.

**Decisões do Claude (G3a):**

1. Rank: 2,5% por rank, o R0 não ajuda e o R10 é o teto. Sem tabela, 1% por ponto (o Dragon Ball Tales não tem tabela: Força 18 = 18%).
2. Os parentes do padrão (Destreza, Sabedoria) só valem quando a porta usa o atributo padrão; o nome que o mestre escreveu vale só ele.
3. O host aceita o alargar menor ou igual ao da ficha (a ficha pode ter crescido depois de a tela tirar a ajuda) e recusa só o maior. O boneco sem ficha não tem atributo.
4. O registro mora por aventura; o mapa solto e o navegador ficam na memória, como antes. A aventura que ganha a pasta (o primeiro Salvar) leva a lista da memória. O arquivo ilegível não é lido nem regravado por cima: avisa uma vez.
5. A jornada da Força do Arrombar passou a esperar "Força 30 (R1): zona 2,5% maior." (a mudança de propósito da escala).

**Ficou da G3a (nada fica para trás):**

- [x] A trava da Senha por rodadas (item 11): **feita na G4** (`ded494268`).
- [x] O arrasto com o dedo (toque) no Cofre e no Selo: **feito na G4** (seção G4).
- [x] O "Cansa" do "Testar a fechadura" do mestre: **feito na G4** (seção G4).
- [ ] O conserto da mochila pela LAN (item 7 acima) tem o vermelho da unidade; o vermelho no navegador foi o do texto escondido, não o da conta antiga.
- [ ] O diagrama `sistema-dragon-ball` lista `App.tsx` nas fontes: o App ganhou só a ligação do arquivo das tentativas, sem mudar o Dragon Ball; não atualizei.
- [x] **Achado do auditor da 3ª leva: a última tentativa podia se perder ao fechar.** A gravação esperava 1 s e fechar a janela não roda a limpeza do efeito do App. Agora `gravarTentativasAgora` (`stores/tentativasNasFechadurasStore.ts`) grava na hora o que a espera segurava e espera a gravação em curso (no máximo 2 s: disco preso não segura a janela); o App chama no X (no caminho sem pergunta e no "Fechar mesmo assim", antes de a janela sumir, como o Prelúdio e o Lobby) e no "Voltar ao início". A aventura que sai (sem pasta) grava a de antes na hora, como a troca já fazia; as gravações vão em fila, uma por vez no mesmo arquivo, e a lista que já está no disco não é gravada de novo. Teste `stores/tentativasNasFechadurasStore.test.ts`, visto vermelho com o `gravarTentativasAgora` vazio (o fechar de antes, que não gravava nada): `AssertionError: expected [] to deeply equal [ 2 ]` nas linhas 85 (fechar a janela) e 108 (fechar a aventura); depois 5 passed. `tsc --noEmit` depois do último conserto: client e e2e **exit 0**. Os diagramas que listam `App.tsx` não mudam (só a chamada no fechar). Commit `6aea78ba9`.
- [ ] **A prova no app de verdade** (o conserto acima), com o dono, porque pede uma jogadora pela LAN e não dá para fechar o app dele: abrir uma aventura salva e a sala; a jogadora toca "Tentar abrir" numa porta com fechadura e joga até o fim; logo em seguida (menos de 1 s) o mestre fecha a janela no X e responde "Fechar mesmo assim" (com jogador na sala o app sempre pergunta). Reabrir o Labirinto e a mesma aventura: na página Jogos, "Tentativas nas fechaduras" tem essa tentativa no topo, e `tentativas-nas-fechaduras.json` na pasta da aventura tem a linha dela.
- [x] **Lido no código, não visto no app:** depois de uma aventura com pasta, a aberta sem pasta (o mapa novo nunca salvo) continua com a lista e a pasta da de antes; uma tentativa nela iria ao arquivo da aventura anterior e, no primeiro Salvar, sairia da lista. **Consertado na G4** (`f60d77128`, seção G4).

## G3b: o selo acima da névoa, o rangido do Arrombar, o tremor no navegador e o pino (01/12/2026)

Recorte desta etapa: itens 6, 7, 8 e 10 da lista da G3 (os outros são da G3a, acima). Designer, na main, Vite 1471 sem HMR.

Feito:

1. **O selo acima da névoa e da ficha** (item 6). Na tela da jogadora o selo ganhou uma faixa própria, `selosDasPortas`, logo acima das fichas e abaixo do Judge (`lib/camadas/ordem.ts`). O desenho é o MESMO selo no MESMO ponto do da porta (`pixi/drawDoors.ts:drawSelosDasPortas`, com a regra do selo num lugar só, `fechaduraDoSelo`, e o mesmo alinhamento ao pixel); a porta continua com o selo de baixo. A camada de cima não fura telhado: a porta com o meio dentro ou na borda de um telhado à vista fica só com o de baixo, menos a porta de fora, que já sobe acima dele (`lib/telhado/portasDeFora.ts:portasSemTelhadoPorCima`). O `PlayerView` repinta a faixa junto com as portas de cima (`redrawPortasNoTelhado`, que já sabe os telhados à vista) e conta os selos em `data-selos-das-portas`. O `pixi/animadorDePortas.ts` não precisou mudar: o selo só aparece na porta trancada, que não anda. Testes `pixi/drawDoors.fechadura.test.ts`, `lib/telhado/portasDeFora.test.ts` e `lib/camadas/ordem.test.ts`, vistos vermelhos: `TypeError: drawSelosDasPortas is not a function`, `TypeError: portasSemTelhadoPorCima is not a function` e `expected [ 'construcoes', 'farLights', …(13) ] to deeply equal [ …(14) ]`. Jornada só de cliques (`e2e/fechadura-g3b.spec.ts:97`): a Bia com a Lara encostada na porta trancada tem o selo na camada de cima; vista vermelha com a contagem desligada por um instante: `Error: o selo da porta deveria sair na camada acima da névoa e das fichas` (`expect(locator).toHaveAttribute(expected) failed`, spec:107). Print a 1280x800: `docs/design/fechaduras/g3/layout-selo-acima-da-nevoa-e-da-ficha-1280.png` (o selo inteiro, metade sobre a Lara e metade sobre o escuro do lado de lá). Commits `7b03d9d8c`, `fa07332c3`.
2. **O rangido do Arrombar** (item 7). Reagir a um som chega tarde (a zona dura 96 a 200 ms e a reação de gente é ~250 ms com desvio de 50: o robô que só reagia a um rangido abria 46% no Normal e 18% no Difícil, abaixo da meta). Então a madeira conta o tempo: range (`aviso`, som `zona`) 2 passos de 250 ms antes de o marcador passar no meio da zona, range mais agudo (`quase`, som `quase`) 1 passo antes, e o empurrão vai no tempo seguinte, que não soa ("um, dois, JÁ"). Range em toda passada, também antes do primeiro empurrão, e não range quando o recuo não terá acabado no meio da zona (`fechaduras/arrombar/logica.ts:PASSO_DO_RANGIDO_MS`). A dica da tela diz "Sem olhar, ouça o rangido: a madeira range duas vezes, e o tempo seguinte é a hora de empurrar." O leitor de tela não fala o rangido (falar a cada passada calaria o resto). **Robô de ouvido** (`robo.ts:jogarArrombarDeOuvido`, não olha a barra; ouve uma contagem antes de começar; empurra um passo depois do 2º rangido com o erro de tempo de 40 ms, o triplo em 12%), 200 partidas, semente 3011: **Fácil 97% (meta 90-100%), Normal 61% (60-80%), Difícil 38% (25-45%)**; o robô que vê segue em 100%, 70% e 36%. A barra do robô de ouvido é a mesma faixa das metas: nem abaixo (quem não vê joga) nem acima (o som não vira atalho de quem vê). **Som medido** (render offline, `gerar-provas.mts`): a jogada de 8,4 s com os rangidos antes de cada empurrão, **-23,4 LUFS integrado, pico verdadeiro -2,23 dBTP, 0 cliques, 0 cortes**; o rangido sozinho -30,7 LUFS (pico -8,0) e o "quase" -30,5 (pico -7,6), uns 6 dB abaixo dos golpes. O `.wav`: `docs/design/fechaduras/provas/arrombar-jogada.wav`. **Medir não é ouvir**: o dono ouve e diz se o rangido cansa ou some. Testes `fechaduras/arrombar/logica.test.ts` e `fechaduras/leitorDeTela.test.tsx`, vistos vermelhos: `expected 4 to be greater than or equal to 7` (a conta de passadas do teste estava errada, consertada), `de ouvido: normal: abriu 46% em até 60 s (meta 60% a 80%)`, `de ouvido: dificil: abriu 18% em até 90 s (meta 25% a 45%)` e `expected 'GolpesFôlego1:00EmpurrarEmpurre (cliq…' to match /ouça o rangido/i`. Commit `de0195a2b`.
3. **O tremor do Lock pick no navegador** (item 8). Nova prova com `LAB_FOLHA=1` em `e2e/fechadura-lockpick.spec.ts`: as animações novas nascem pausadas e cada instante é posto à mão; mede-se o lado da caixa do corpo (estalo) e da haste da gazua (escorregão). Estalo: pico **1,61 px**, em 23 ms está em 0,79 px (49% do 1º extremo, que chega aos 47 ms), volta a 0 aos 140 ms; escorregão: pico **3,23 px**, 49% aos 23 ms, volta a 0. A prova confere: mexe pelo menos metade do nominal, volta a 0 e, na metade do 1º trecho, fica entre 25% e 85% do 1º extremo (o defeito antigo chegava a 95% aos 11 ms). `docs/design/fechaduras/lockpick/provas/tremor-do-estalo.json` e a folha de 16 quadros `folha-do-tremor.png`. **Não vista vermelha**: mede um comportamento já consertado na G2 (o vermelho daquela vez foi o do modelo, `tremor.test.ts`). Commit `fa07332c3`.
4. **O pino sugere a fechadura na própria porta, e o renome** (item 10). Com "Destranca também" apontando uma porta, o editor do pino diz "A própria porta pode ter a fechadura: Lock pick, Mecanismo, Senha, Cofre, Selo rúnico ou Arrombar, na ficha "Fechadura" dela." e oferece "Selecionar a porta", que seleciona a porta no mapa (a ficha dela abre com "Fechadura"). `Pin.fechadura` (a forma pública do segredo do pino, só no recorte do jogador) virou `Pin.segredoPublico` em `types/map.ts`, `lib/fogFilter.ts`, `lib/mapFile.ts`, `player/PlayerPinCard.tsx` e `player/playerConnection.ts`. Testes: `components/PinLockControls.test.tsx` (vermelho: `expected 'Fechadura com segredoCombinaçãoComo o…' to contain 'A própria porta pode ter a fechadura'`) e os de recorte do pino (vermelho: `expected undefined to deeply equal { forma: 'volantes', casas: 4 }`). Jornada só de cliques (`e2e/fechadura-g3b.spec.ts:84`): o mestre abre o pino em "Neste mapa", lê a dica, toca "Selecionar a porta" e a ficha "Fechadura" da porta abre; vista vermelha com o botão desligado por um instante: `TimeoutError: locator.click: Timeout 15000ms exceeded` (spec:91). Commits `c81f2a99b`, `fa07332c3`.

**De passagem:** o teste da F0 `lib/mapFile.fechadura.test.ts` ainda esperava que "ab-12" NÃO abrisse a Senha "Ab12", contra a decisão 1 da G2 (traço e espaço não contam); falhava desde a G2. Passou a esperar que abra (`c81f2a99b`).

**Regressão da G3b:** unidade, 43 arquivos e **488 passed** (fechaduras, `lib/fechaduras`, recorte e cartão do pino, `PinLockControls`, desenho da porta, camadas, telhado, pilha do jogador, `mapFile`, `pinLock`, host). As jornadas da G3b e a prova do tremor (Edge, Vite 1471, `LAB_FOLHA=1`): **3 passed (48,9 s)**. `tsc --noEmit` depois do último conserto: client **exit 0** e e2e (`-p tsconfig.e2e.json`) **exit 0** (numa rodada do meio, o único erro era `src/lib/batalha/guarda.test.ts(114,12): TS2532`, de outra sessão, já consertado por ela). O Worker (`lobby/nuvem`) não lê nada do que mudou.

**Decisões do Claude (G3b):**

1. O selo de cima fica ACIMA das fichas (e abaixo do Judge): o pedido era a ficha encostada não cobrir o selo. Ele é pequeno (13 px de tela) e só existe na porta trancada, onde a ficha não passa.
2. A camada de cima não fura telhado: debaixo de um telhado à vista, só o selo de baixo (o de sempre); a porta de fora do telhado leva o de cima, como a cópia da porta.
3. O Arrombar de ouvido é uma contagem de dois rangidos, e não um som ao entrar na zona: reagir a um som chega tarde para a janela de 96 a 200 ms. O passo é 250 ms (a reação média de gente), e o empurrão vai no tempo seguinte.
4. O robô de ouvido não aprende o ritmo das passadas: é o pior caso de quem só ouve. Ele usa o mesmo erro de tempo do robô que vê (40 ms), porque acompanhar um ritmo é antecipar, como acompanhar o marcador.
5. Quando a zona fica perto da ponta, as duas passadas ficam a menos de 2 passos uma da outra e a segunda só tem o "quase": o "aviso" cairia antes da primeira passar. O robô ignora o "quase" sozinho e espera a próxima.
6. Os rangidos ficam uns 6 dB abaixo dos golpes: precisam ser ouvidos, mas tocam a cada passada.
7. O tremor no navegador é prova com `LAB_FOLHA=1` (não jornada): o WAAPI corre no relógio de verdade, então a prova põe os instantes à mão, como a do NEGADO da Senha. Na folha, o botão "Passou do ponto" também aparece esmaecendo: a prova põe TODAS as animações no instante, inclusive a transição do botão.
8. O renome ficou `Pin.segredoPublico` (o nome que a tabela pedia); o arquivo do jogador mais antigo, que mandava `fechadura`, não existe: a tela do jogador é servida pelo próprio app do mestre, na mesma versão.

**Ficou da G3b (nada fica para trás):**

- [ ] O dono ouve o rangido do Arrombar e joga de olhos fechados (camada 7): só a medida diz que ele soa; medir não é ouvir. `docs/design/fechaduras/provas/arrombar-jogada.wav`.
- [ ] O comentário de `net/protocol.ts:331` ainda diz `Pin.fechadura`: o arquivo é de outra sessão (mudança sem commit), não toquei. Dono: quem pegar o `protocol.ts` depois dela.
- [x] A prova do tremor não foi vista vermelha (mede o conserto da G2; ver item 3). **Vista vermelha** (`4383ca3fb`): o tremor de antes da G2 (ease-out forte na animação inteira, sem a curva por trecho) posto de volta em `fechaduras/tremor.ts` por uma rodada, com o json e a folha desviados para fora do repositório (`LAB_PROVAS`, novo na prova): `Error: estalo: [{"ms":0,"dx":0},{"ms":12,"dx":1.48},{"ms":23,"dx":-0.93},{"ms":35,"dx":-1.09},{"ms":47,"dx":-0.59},…]`, `expect(received).toBeLessThan(expected) Expected: < 0.85 Received: 1.5762711864406782` (spec:371). O arquivo voltou com `git checkout -- client/src/fechaduras/tremor.ts` (sem mudança de ninguém antes) e a prova passou: **1 passed (16,1 s)**, com os mesmos números das provas (estalo 1,61 px, 0,79 px aos 23 ms). Edge, Vite 1470 sem HMR e sem vigiar arquivos (iniciado e derrubado de novo entre as duas rodadas; `.vite-1470` apagado).
- [x] Os diagramas que os hooks pediram (`telhado` e `camadas-livres`, por `lib/fogFilter.ts` e `player/PlayerView.tsx`): o `telhado` ganhou a nota do selo de cima e a linha do `INDEX.md` também; o `camadas-livres` não lista as faixas fixas de cima da névoa, então não muda; o renome de `Pin.fechadura` não muda a estrutura de nenhum.
- [x] Continuam da G3a e da tabela: a trava da Senha por rodadas (depois do bloco 8), o arrasto com o dedo no Cofre e no Selo, o "Cansa" do "Testar a fechadura" e o resto da tabela "Pendências abertas". **Os três feitos na G4**; o resto da tabela segue lá, cada linha com dono (o que a G4 não pegou está em "Ficou da G4").

## G4: o mapa novo, a trava por rodadas, o dedo, o "Cansa" do Testar e o foco do Mecanismo (01/12/2026)

Recorte: o bug achado no `6aea78ba9`, a trava da Senha por rodadas, o arrasto com o dedo, o "Cansa" do Testar e o resto da tabela que coubesse. Os `CONFIG_*` de cada `logica.ts` não foram tocados (o dono está jogando). Programador frontend, na main; Edge, Vite 1470 sem HMR e sem vigiar arquivos (config temporária em `tmp/`, apagada; o Vite foi reiniciado a cada troca de código e derrubado no fim).

Feito:

1. **O mapa novo não grava mais no arquivo da aventura de antes** (`f60d77128`). Quando o lugar some (a aventura fechou, ou a aberta não tem pasta), `ligarTentativasAoDisco` grava na hora o que a espera segurava na pasta de antes e solta a pasta (`soltarAPasta`); a lista lida daquela pasta sai da memória (já está a caminho do disco), e a do mapa novo vai à pasta dele no primeiro Salvar. A leitura de uma pasta nova espera as gravações em fila (reabrir a mesma aventura logo depois de fechar). Teste `stores/tentativasNasFechadurasStore.test.ts`, vermelho: `AssertionError: expected [ 3, 2, 1 ] to deeply equal [ 2, 1 ]` (a tentativa do mapa novo no arquivo da aventura); depois 6 passed.
2. **A trava da Senha por rodadas** (`ded494268`). `Fechadura.travaRodadas` e `travadaNaRodada` (só do mestre, fora do recorte do jogador). O erro que trava na batalha grava a rodada; o host recusa com `fechadura_travada_por_rodadas` ("A fechadura travou por algumas rodadas. Espere a batalha andar e tente de novo.") até passarem N rodadas, e as tentativas voltam cheias. O host lê a rodada da cena pela ponte da batalha (`hostSession.ts:rodadaDaBatalha`: `turnos.rodada` no One Piece, `ordem.rodada` no Dragon Ball), sem tocar `stores/batalha` nem `net/protocol.ts`. No editor, "Trava por quanto tempo" ganhou "Por 1/2/3/5 rodadas da batalha" (não anda junto com a por tempo) e a nota "Conta as rodadas da batalha desta cena. Fora da batalha não passam rodadas: lá a trava fica até você destravar.". Testes `lib/fechaduras/juncaoG4.test.ts` (vermelho: `expected 'Senha errada. A fechadura travou.' to be 'Senha errada. A fechadura travou por …'` e o deep-equal da leitura do disco) e `net/hostSession.fechaduraRodadas.test.ts` (a sessão de verdade; vermelho com a costura desligada por um instante: `expected undefined to be 3`). Jornada (a) de `e2e/fechadura-g4.spec.ts` (`4d84075cb`), vista vermelha com as opções de rodadas tiradas por um instante: `TimeoutError: locator.selectOption: Timeout 15000ms exceeded` (spec:94).
3. **Defeito achado pela jornada: o Cofre não arrastava com o dedo** (`f4bfac2e9`). No tablet, o Edge cancelava o ponteiro no 1º movimento (registrado: `pointerdown`, um `pointermove`, `pointercancel`), porque o `touch-action: none` estava no `<circle>` de dentro do SVG (`.cf-pega-mao`), que o navegador não lê. Agora o `<svg>` do desenho tem `touch-action: none` (`cofre/cofre.css`); o Selo já tinha no `<svg>` dele. Jornadas novas com o dedo de verdade (`e2e/helpers/dedoNaTela.ts`, toque pelo CDP do Edge; `jogadoraEntra` com `toque: true`): `fechadura-cofre.spec.ts` "G4: no tablet…" (vermelho antes do conserto: `element(s) not found`, spec:343, nenhum número encaixado) e `fechadura-runas.spec.ts` "G4: no tablet…" (vermelho com o `touch-action` do selo em `auto` por uma rodada: `Expected: "4" Received: "3"`, spec:323).
4. **O "Cansa" no "Testar a fechadura"** (`4d84075cb`). O Testar do Arrombar com "Cansa" só dizia "No jogo, faria barulho: você leria o aviso.". Agora: "No jogo, faria barulho (você leria o aviso) e a ficha ficaria sem fôlego nesta porta por 10 s: antes disso, o jogador leria "Você ainda está sem fôlego. Espere um pouco."" (o texto da recusa do host). Jornada (b) de `e2e/fechadura-g4.spec.ts`: o mestre liga "Cansa", testa e empurra fora da zona, com o relógio da página parado, até o fôlego acabar; vermelha antes do conserto: `Received string: "…Não abriuNo jogo, faria barulho: você leria o aviso.Tentar de novoFechar"` (spec:129).
5. **Mecanismo: o foco vai ao primeiro eixo livre ao pegar a peça** (linhas 157 e 495; `922a71de3`). Teste em `fechaduras/leitorDeTela.test.tsx`, vermelho: `o foco deveria ir ao primeiro eixo livre: expected <body>… to be <button …>`.

**Regressão da G4** (Edge, Vite 1470): `fechadura-g4` **2 passed**; `fechadura-cofre` **3 passed, 1 skipped** (a prova `LAB_FOLHA`); `fechadura-runas` **3 passed, 1 skipped**; `fechadura-g2` + `fechadura-arrombar` **5 passed, 1 skipped**. Unidade: fechaduras (lib, host, sessão das rodadas, loja das tentativas, leitor de tela, `mapFile`, `playerChanges`) **56 passed**; recorte (`fogFilter` das fechaduras) e registro **24 passed**; leitor de tela + Mecanismo **28 passed**. `tsc --noEmit`: client **exit 0** (depois do último conserto) e e2e (`-p tsconfig.e2e.json`) **exit 0**.

**Decisões do Claude (G4):**

1. Fora da batalha a trava por rodadas fica até o mestre destravar (não há rodada para contar). A batalha que acaba leva a trava junto, e uma rodada menor que a da trava é outra batalha (começou do 1).
2. Um arquivo com tempo e rodadas (à mão) fica com o tempo; o editor só deixa escolher um.
3. Fechar a aventura (ou abrir o mapa sem pasta) tira da memória a lista lida da pasta; a que ainda não foi lida fica (é só da memória).
4. O Testar diz o fôlego e a recusa, mas não faz esperar: continua sem consequência, como o erro da Senha que "não conta".
5. O foco vai ao eixo também no clique e no toque; o anel do foco só aparece no teclado (`:focus-visible`).

**Ficou da G4 (nada fica para trás):**

- [x] "Arrombar também" numa porta de outro tipo e o "Cansa" tirar SP: **não entram (G5, decisão do Claude)**. O dono aprovou as fechaduras como estão ("Pronto trabalhe no 2 e no 3, respondendo as perguntas, eu gostei de tudo.", 01/12); voltam só se ele pedir (tabela).
- [x] A trava por rodadas não foi jogada numa batalha de verdade no navegador. **Feito na G5** (`6873d7faf`, `e2e/fechadura-g5.spec.ts`).
- [x] Borda: a batalha acaba, outra começa e chega à rodada da trava antes de alguém tentar a porta; a trava segue até a conta dela. **Feito na G5** (`55f928104`): o id da batalha, dado pelo host.
- [ ] O dedo foi provado pelo toque do CDP no Edge, não num tablet de verdade (memória "foco só no PC"). Dono: o dono, quando voltar aos aparelhos.
- [x] A jornada do Mecanismo (`fechadura-mecanismo-abrir.spec.ts`) não rodou depois do foco novo: ela só clica e não usa Tab. **Rodou na G5**: verde (com `fechadura-g4` e `fechadura-senha`, 7 passed, 1 skipped).
- [ ] Os diagramas: nenhum lista `stores/tentativasNasFechadurasStore.ts`, `net/fechaduraNoHost.ts` ou as telas das fechaduras como fonte de estrutura que mudou (a G4 não criou camada nem fluxo novo); não atualizei.

## G5: o id da batalha na trava por rodadas, a trava numa batalha de verdade e o alcance da Muralha na tela (01/12/2026) — FEITA

Recorte: a "Ficou da G4" (o id da batalha, a jornada da Senha por rodadas numa batalha de verdade, a regressão do Mecanismo depois do foco novo) e, do laboratório de mecânicas, o alcance de andar que conta a Muralha (L7b, item (h), `c2f6acee1`), que nunca tinha sido visto na tela. Programador frontend, trilha Sobras, na main; Edge, Vite 1470 sem HMR e sem vigiar arquivos (config temporária em `tmp/`, apagada com o log; o Vite reiniciado a cada troca de código e derrubado no fim; `node_modules/.vite-1470` apagado). Os `CONFIG_*` de dificuldade não foram tocados. Commits: `55f928104`, `e546efceb`, `6873d7faf`.

Feito:

1. **A trava por rodadas é da batalha em que pegou** (`55f928104`). O host dá um id a cada batalha que vê ligar numa cena (`net/hostSession.ts:batalhaDaCena`, pelo `randomId` da sessão); vista desligada, o id some, e a próxima batalha ganha outro. O envio (`broadcast`) olha toda cena (`verAsBatalhasDe`), e ele sai na hora em que uma cena entra ou sai da batalha (`notifyBatalhaChanged` → `broadcastNow`), então a batalha que acaba entre duas tentativas não passa o id à próxima. O erro que trava grava `Fechadura.travadaNaBatalha` ao lado de `travadaNaRodada` (só do mestre: fora do recorte do jogador; volta do disco só junto da rodada; sai no Destravar e na troca da trava no editor). Outra batalha não herda a trava, mesmo chegando à rodada dela; a trava gravada antes da G5 (sem o id) segue só a conta da rodada. Sem tocar `stores/batalha*`, `lib/batalha/ponte.ts` nem `net/protocol.ts`. Testes `lib/fechaduras/juncaoG5.test.ts` (vermelhos: `AssertionError: expected undefined to be 'batalha-1'` e `AssertionError: expected { tipo: 'senha', …(6) } to deeply equal { tipo: 'senha', …(7) }`) e o 2º caso de `net/hostSession.fechaduraRodadas.test.ts`, na sessão de verdade: erra na rodada 3, o envio vê a batalha acabar, outra começa e chega à rodada 3, e a porta aceita (vermelho: `AssertionError: expected [ { clientId: 'c1', msg: { …(3) } } ] to deeply equal []`).
2. **A Senha por rodadas numa batalha de verdade** (`6873d7faf`), jornada só de cliques `client/e2e/fechadura-g5.spec.ts` (LAN de mentira): o mestre inicia a batalha com a Lara ("Iniciar com 1"); a Bia erra a senha e lê "Senha errada. A fechadura travou por 1 rodada." (o mestre lê "A fechadura travou por 1 rodada"); na mesma rodada, "Não dá agora" e "A fechadura travou por algumas rodadas. Espere a batalha andar e tente de novo."; o mestre toca "Passar a vez" (Rodada 2) e a senha certa abre ("Bia abriu a porta. Senha, Normal."). **Vermelha** com a costura da rodada desligada por um instante em `hostSession.ts` (o host sem a rodada da batalha): `Expected substring: "Senha errada. A fechadura travou por 1 rodada."`, `Received string: "…Painel travado.Senha errada. A fechadura travou.Desistir"` (spec:115); a linha voltou (diff zero) e a jornada passou: **1 passed (16,6 s)**.
3. **A jornada do Mecanismo depois do foco novo** (`922a71de3`): `fechadura-mecanismo-abrir.spec.ts` rodou com `fechadura-g4` e `fechadura-senha`: **7 passed, 1 skipped** (a prova `LAB_FOLHA` da Senha).
4. **O alcance de andar que conta a Muralha, visto na tela** (`e546efceb`). As duas telas escrevem no canvas as casas do alcance desenhado, `data-alcance-de-andar` ("col,row" separadas por espaço; vazio = nenhum): `pixi/PixiCanvas.tsx:redesenharAlcance` (mestre) e `player/PlayerView.tsx:desenharChaoDaBatalha` (jogadora). A jornada `client/e2e/lab-l7-muralha-no-mapa-da-aventura.spec.ts` confere, na vez da Iris, que o alcance da jogadora e o do mestre chegam à casa do outro lado dela e deixam a casa de pedra de fora, e que a casa volta ao alcance quando a Muralha acaba. A Iris passou da 4,4 para a 5,4, encostada na Muralha: o alcance dela é de 1 bloco (1ª rodada, na 4,4: `Received string: "4,4 5,4 3,4 4,5 4,3 5,5 5,3 3,5 3,3"`), e a duas casas a pedra nunca cairia no alcance, com ou sem o conserto. **Vermelha** com o conserto `c2f6acee1` desligado: jogadora, `Error: a casa de pedra 6,4 deveria ficar fora do alcance da jogadora`, `Received string: "5,4 6,4 4,4 5,5 5,3 6,5 6,3 4,5 4,3"` (spec:134); mestre, com só o conserto do mestre desligado, `Error: a casa de pedra 6,4 deveria ficar fora do alcance do mestre`, a mesma lista (spec:135); com o conserto de volta (diff só do atributo), **1 passed (29,3 s)**. Prints a 1280x800 (layout): `docs/qualidade-de-vida/depois/muralha-03-alcance-da-jogadora-sem-a-pedra-1280.png` e `muralha-04-alcance-do-mestre-sem-a-pedra-1280.png` (o contorno do alcance para na pedra); `muralha-01` e `muralha-02` refeitos pela mesma jornada, com a Iris na 5,4. Marcado no PLANO do laboratório, L7b (h).

**Regressão da G5:** unidade das fechaduras (`lib/fechaduras`, `components/fechaduras`, `fechaduras`, `player/fechadura`, `hostSession.fechadura*`, `mapFile.fechadura`): **21 arquivos, 196 passed**. Jornadas (Edge, Vite 1470): `fechadura-g5` 1 passed; `fechadura-mecanismo-abrir` + `fechadura-g4` + `fechadura-senha` 7 passed, 1 skipped; `lab-l7-muralha-no-mapa-da-aventura` 1 passed. `tsc --noEmit` depois do último conserto: client **exit 0** e e2e (`-p tsconfig.e2e.json`) **exit 0** (numa rodada do meio, o único erro do client era `src/lib/batalha/vistaDoJogador.queda.test.ts(33,3): TS2353`, de outra sessão, já consertado por ela). O Worker (`lobby/nuvem`) não lê nada do que mudou.

**Decisões do Claude (G5):**

1. O id da batalha é dado pelo host (a sessão), e não pela store da batalha: a ponte (`lib/batalha/ponte.ts`) e as stores são da trilha das mecânicas, e o host já vê a batalha ligar e desligar a cada envio. Mora na sessão: reabrir a sala no meio de uma batalha dá outro id, e a trava daquela batalha solta (a favor do jogador). Se o dono quiser o id na store, é a batalha ganhar um id no "Iniciar" (`BatalhaEmTurnos` e `EstadoDBT`) e `batalhaDaCena` lê-lo de lá.
2. A rodada que volta (o Desfazer de uma troca de rodada) não é outra batalha: só a batalha vista desligada troca o id.
3. A trava gravada antes da G5, sem o id, segue a regra da G4 (só a rodada).
4. **"Arrombar também" e o "Cansa" tirar SP não entram**: o dono aprovou as fechaduras como estão ("Pronto trabalhe no 2 e no 3, respondendo as perguntas, eu gostei de tudo.", 01/12). Ficam na tabela como "só se ele pedir".
5. O atributo do alcance escreve a lista de casas, e não a conta: a jornada confere a casa exata. Os prints esperam a faixa da troca de vez sair (2 s; ela dura 1,7 s em `components/batalha/EfeitosDaBatalha.tsx`).
6. Os diagramas não mudam: nenhum cobre as fechaduras (ver "Ficou da G4"), e o `combate-tres-entradas` já tem a nota 8 do alcance com a Muralha; o atributo e o id da batalha não criam camada nem fluxo novo.

**Ficou da G5 (nada fica para trás):**

- [ ] A batalha que acaba e outra que começa SEM envio no meio (sala fechada): o host não vê o fim, o id segue, e a trava volta à conta da rodada. Com a sala aberta o envio sai na hora em que a cena sai da batalha. Dono: quem puser o id da batalha na store (trilha das mecânicas), se o dono pedir (decisão 1).
- [ ] Reabrir a sala no meio de uma batalha solta a trava por rodadas daquela batalha (outro id). Dono: o mesmo (decisão 1).
- [ ] A borda das duas batalhas (acabar, começar outra e chegar à rodada da trava) está provada na sessão de unidade, não no navegador; a jornada da G5 cobre a trava e o destravar numa batalha só. Dono: a próxima regressão das fechaduras, se o dono quiser a jornada.
- [ ] **Achado de passagem, fora das fechaduras:** `client/src/lib/fogFilter.test.ts` tem 2 vermelhos ("SEGURANÇA: item secret (token, sala, objeto, escada, desenho) não sai…", `expected '{"id":"m",…' not to contain 'sala-secreta-comum'`, :382; e "a borda do chão da sala secreta não desenha o formato dela no anel de visão", :592) e `fogFilter.camadas.test.ts` 40 ("itens, oculta: nenhuma" e seguintes). Não usam fechadura; não investigado (fora da trilha). Dono: quem mexe no recorte (`lib/fogFilter.ts`, salas secretas e visão), na próxima regressão.

## Itens das portas prontos no Acervo (01/12/2026) — FEITA

Pedido do dono (fim do PEDIDOS.md, 01/12): "os itens que as portas pedem devem existir prontos no Acervo, que nem no puzzle". Respostas dele: (1) Lock pick "Sozinho + desenho"; (2) a peça que falta do Mecanismo: "Que nem no puzzle você cria um acervo de itens pré-prontos". Designer (Opus), na main, Edge, Vite 1470. Os `CONFIG_*` de dificuldade não foram tocados; `net/protocol.ts` também não. Commit: `203cd0d67`.

Feito:

1. **O Lock pick entra sozinho no Acervo, com desenho.** Escolher o tipo Lock pick numa porta (ou abrir no editor uma porta que já é Lock pick) grava o item: o desenho por código (`puzzles/arte/ferramentas.ts`, a gazua de gancho com o cabo de couro e a chave de tensão em L, no traço das peças de puzzle) vira PNG de 256 px pelo MESMO rasterizador das peças (`puzzles/arte/rasterizar.ts:guardarArteNaMidia`, que o `guardarPecaDesenhada` também usa) e vai à mídia da mesa. A regra pura é `lib/fechaduras/lockPick.ts:lockPickNoAcervo`: não duplica (id fixo `item_lock_pick` ou o mesmo nome, aparado e sem maiúscula); o que já está lá SEM imagem só ganha a imagem (nome, descrição, preço e pasta que o mestre mexeu ficam); o novo mora na pasta "Ferramentas" (a de cima com esse nome ou "Ferramenta", senão uma nova com o id fixo `pasta_ferramentas`). A gravação é uma só mesmo com o efeito rodando duas vezes (`components/fechaduras/lockPickNoAcervo.ts`). O botão "Pôr o Lock pick no Acervo" saiu: fica a nota "O Lock pick está no Acervo: dê ao jogador como qualquer item." (enquanto grava, "Pondo o Lock pick no Acervo…"; se falhar, a frase do erro e "Tentar de novo"; sem o Acervo gravável, o aviso do Acervo).
2. **Oito peças do mecanismo desenhadas** (`puzzles/arte/pecasDeMecanismo.ts`, tipo novo `mecanismo` da biblioteca, rótulo "Mecanismo", categoria "Peça de puzzle": servem na porta E nos puzzles): Engrenagem grande de aço (16 dentes, 4 furos entre os raios), Pinhão de latão (7 dentes, furo quadrado), Engrenagem dupla de bronze, Roda catraca (ferro negro, dentes de serra e lingueta de latão), Manivela de latão (punho de osso), Mola de aço, Eixo dentado e Polia de cobre. Os furos são furos de verdade (`evenodd`): no PNG o fundo aparece por eles. As engrenagens e a manivela de antes (`engr-*`, `manivela`) continuam em "Para encaixar".
3. **"Falta uma peça" escolhe a peça numa lista visual** (`components/fechaduras/EscolhaDaPeca.tsx` + `escolhaDaPeca.css`), da mesma biblioteca do editor de puzzles (`usePecasDoEditor`, `garantirNoAcervo`, `srcDaPeca`: nenhum segundo acervo, nenhuma segunda rasterização): "Prontas do mecanismo" (as 8; a que ainda não está no Acervo tem o filete tracejado e entra nele ao escolher, pasta Peça de puzzle) e "No seu Acervo" (as outras peças da categoria que o mestre já tem). Miniatura em cada cartão (44 px no mínimo), a escolhida em latão, setas/Home/End andam pela grade e Enter/Espaço escolhem; embaixo, a peça por extenso (desenho, nome, descrição e "Está no Acervo: dê ao jogador como qualquer item."). Ligar "Falta uma peça" já escolhe a primeira pronta (a Engrenagem grande de aço). "Onde ela está (só você vê)" ficou. A porta guarda `peca` (o nome), `pecaItemId` (o id do item) e `pecaImagem` (a `midia:` do item); a escolha é um passo de Ctrl+Z só (a imagem que chega depois de o item entrar no Acervo vai na mesma `chave`).
4. **O host e a tela conferem pelo itemId** (`lib/fechaduras/lockPick.ts:vagaDaPeca`, usado em `net/fechaduraNoHost.ts` e em `player/fechadura/FechaduraDoJogador.tsx`): com `pecaItemId`, vale a vaga com esse item (o nome não importa: o mestre pode renomear no Acervo); sem ele (a porta de antes da lista), pelo nome, como antes. A peça que entra no mecanismo sai UMA da pilha (`mochilaSemUmDaVaga`). O leitor (`fechadura.ts:fechaduraLida`) só aceita `pecaItemId` e `pecaImagem` junto do nome, e a imagem só como `midia:<id>`; os dois vão ao jogador (`fechaduraParaOJogador` continua tirando só o "onde está").
5. **A tela do jogador mostra a miniatura da peça no encaixe tracejado** (`fechaduras/mecanismo/Tela.tsx`, `.fch-mec__falta-miniatura`, a 72% de opacidade dentro do anel, pelo `useImagemDaMesa`) e no botão "Encaixar … (da mochila)". A porta de antes (sem imagem) fica como era.

Provas:

- Unidade, vistas vermelhas com o código de antes (`git show HEAD:` nos 4 arquivos, depois de volta): `lib/fechaduras/pecaDoMecanismo.test.ts` (4 casos; vermelhos `TypeError: lockPickNoAcervo is not a function` nos 2 do Lock pick e `AssertionError: expected { tipo: 'mecanismo', …(3) } to deeply equal { tipo: 'mecanismo', …(5) }` no do leitor; o da porta só com nome é a guarda de "nada quebra", verde antes e depois) e `net/fechaduraNoHost.test.ts` ("Mecanismo com a peça da lista…", vermelho `AssertionError: expected { ok: true, tipo: 'abriu', …(4) } to deeply equal { ok: false, motivo: 'sem_a_peca' }`). O caso antigo "Mecanismo com peça faltando" (só o nome) continua verde. Verde: 18 arquivos focados (fechaduras, host, jogador, Acervo, peças de puzzle), **104 passed**.
- Jornada só de cliques `client/e2e/fechadura-itens-prontos.spec.ts` (LAN de mentira, Edge, `LAB_PORTA=1470`, `--workers=1`): o mestre põe Lock pick e lê a nota (sem botão); troca para Mecanismo, liga "Falta uma peça", escolhe a Mola de aço; no Acervo vê o Lock pick (pasta Ferramentas) e a mola com o desenho CARREGADO; dá a mola à Lara; a Bia vê a miniatura carregada no encaixe tracejado e "Mola de aço está na sua mochila.", monta, encaixa, puxa: "A porta abriu" e o mestre lê "Mola de aço ficou no mecanismo". **Vermelha** com o editor de antes: `Error: o Lock pick deveria entrar sozinho no Acervo` (spec:151, `element(s) not found`); com o editor novo **1 passed (34,4 s)**. A LAN de mentira não guardava bytes nem servia `/media`: a spec traz a "mídia de mentira" (o PNG gravado em `<appData>/midia` vai ao lado do teste e as duas telas o recebem por URL, como o `asset:` do Tauri e a rota `/media/{id}` do host).
- Prints de layout a 1280x800: `docs/qualidade-de-vida/depois/fechadura-01-editor-pecas-prontas-1280.png` (o editor com a lista), `fechadura-02-acervo-lockpick-e-pecas-1280.png` (o Acervo: Ferramentas e Peça de puzzle), `fechadura-03-jogadora-miniatura-no-encaixe-1280.png` (a tela da jogadora).
- `tsc --noEmit`: client **exit 0**, e2e (`-p tsconfig.e2e.json`) **exit 0**.

Decisões do Claude (o dono não decidiu estas):

- Quantas e quais peças: 8, as do item 2. Ficaram num tipo próprio da biblioteca ("Mecanismo"), e não em "Para encaixar", para a lista da porta mostrar só as dela; nos puzzles elas aparecem com o filtro novo "Mecanismo".
- A lista da porta mostra as prontas do mecanismo e as peças que JÁ estão no Acervo; as outras ~77 desenhadas dos puzzles que ainda não estão lá ficam fora (lista curta). Quem quiser outra põe pelo editor de puzzles ou pelo "+ Peça" do Acervo, e ela aparece em "No seu Acervo".
- Ligar "Falta uma peça" escolhe a Engrenagem grande de aço na hora (e ela entra no Acervo), como antes o nome padrão "Peça do mecanismo". O campo de texto do nome saiu (uma coisa, um lugar: o nome é o do item).
- Com `pecaItemId`, a conferência é só pelo item, como o encaixe do puzzle: um item com o mesmo nome escrito à mão não abre.

Ficou:

- [ ] **`client/e2e/fechadura-integracao-6-tipos.spec.ts:302-303` vai falhar**: clica em "Pôr o Lock pick no Acervo" (o botão saiu) e espera "O Lock pick já está no Acervo…" (a nota agora é "O Lock pick está no Acervo…"). Não editei a jornada (regra do designer: jornada não se edita); a troca é tirar o clique e esperar a nota nova. Dono: o orquestrador.
- [ ] A porta guarda o nome e a imagem da peça do momento da escolha: se o mestre renomear ou trocar a imagem do item no Acervo depois, a porta (a frase "falta: …" e a miniatura) continua com os de antes até escolher de novo. A conferência pelo item não muda.
- [ ] Os 8 desenhos e o Lock pick foram vistos numa folha de contato (Edge) e nas 3 telas da jornada; o dono ainda não olhou.

## O mestre joga pela ficha encostada (01/12/2026, ~20h) — FEITA

Relato do dono (app 0.6.21, com print): "não consigo testar o puzzle na porta: quando eu aperto a porta abre e dá para ver através dela". Pergunta ao dono: o que o gesto do mestre faz na porta trancada com fechadura? Resposta: onde abriu foi "App do mestre, só que na parte onde eu tava testando"; **decisão: "Minigame com a ficha"**.

Diagnóstico (Edge, LAN de mentira, Vite 1475 sem HMR, porta trancada com Lock pick e a ficha encostada):

| Caminho | Abre? | Minigame? | O que a tela diz |
|---|---|---|---|
| Mestre, clique / dois cliques na porta (Selecionar, com e sem "Ver como jogador") | não | não (antes) | seleciona a porta, abre a ficha dela |
| Mestre, botão direito "Abrir" | **sim, destranca e abre** | não | (autoridade do mestre, fica) |
| Mestre, ficha da porta Estado "Aberta" | **sim, destranca e abre** | não | (autoridade do mestre, fica) |
| Mestre, arrastar a ficha contra a porta trancada | não | não (antes) | "…Desligue \"Trancada\" no painel para liberar." (levava a abrir direto) |
| Mestre, arrastar com "Trancada" desligada | **sim** | não | "A porta estava fechada e abriu na passagem." |
| Jogadora LAN, "Tentar abrir" | só ganhando | sim | moldura "Porta trancada" |
| Jogadora LAN, porta destrancada com fechadura | abre no toque | não ("Tentar abrir" some) | o editor avisa: "Só vale com a porta trancada…" |

A visão NÃO atravessa a porta fechada (trancada ou não): no recorte da jogadora, a ficha do outro lado some com a porta fechada e aparece com ela aberta. O Portão (grade) deixa ver por desenho (`lib/visibility.ts:wallLetsSightThrough`). O "dá para ver através" do relato é a porta que abriu.

Feito:

1. `net/fechaduraDoMestre.ts` (puro): quem tenta (`quemTentaNaPorta`: a selecionada entre as encostadas, senão a mais perto; sem nenhuma, "Encoste uma ficha na porta para tentar abrir.") e a tentativa (`tentarComAFicha`, que chama `agirNaFechadura`, sem duplicar regra, e devolve a linha das tentativas com o jogador "Mestre").
2. `components/fechaduras/FechaduraDoMestre.tsx` (montado no App): a MESMA moldura, com o atributo e a mochila da ficha; o resultado entra por `hostPlayerChanges.applyPuzzle` (fora do Ctrl+Z, como as jogadas da LAN) e no registro das tentativas; fôlego do Arrombar por ficha e porta.
3. Os gestos (`stores/fechaduraDoMestreStore.ts`): dois cliques na porta (`pixi/PixiCanvas.tsx`, antes do nome da Sala), "Tentar abrir com a ficha" no botão direito (`components/DoorContextMenu.tsx`, primeiro item; "Abrir" e "Destrancar" seguem) e o aviso da ficha arrastada contra a porta com fechadura, com "Tentar abrir" (`stores/mapStore.ts`, no lugar do "Desligue Trancada").

Provas:

- Unidade, vistas vermelhas: `net/fechaduraDoMestre.test.ts` (5 casos; vermelho `Error: Failed to resolve import "./fechaduraDoMestre"`) e `stores/mapStore.fechaduraDoMestre.test.ts` (2 casos; com o `mapStore.ts` de HEAD: `AssertionError: expected 'A porta do caminho está trancada: com…' not to contain 'Desligue'`). Verdes depois, com `DoorContextMenu`, `moveValidation`, `mapStore`, `mapStore.portaSecreta` e `fechaduraNoHost` (197 testes).
- Jornada só de cliques `client/e2e/fechadura-mestre-pela-ficha.spec.ts` (Edge, Vite 1475 sem HMR, `--workers=1`): sem ficha encostada os dois cliques dizem o que fazer; o mestre arrasta o Vincent até a porta, dá dois cliques, a moldura "Porta trancada · Vincent G." abre (Lock pick · Fácil, Agilidade 30), ele joga, "A porta abriu", e a ficha da porta mostra Aberta e Trancada desligada. Vista vermelha com `App.tsx` e `PixiCanvas.tsx` de HEAD: `Error: sem ficha encostada, a tela deveria dizer o que fazer` (spec:160). Verde: **1 passed (21,1 s)**.
- `tsc --noEmit`: client **exit 0**, e2e **exit 0**.

Decisões do Claude (o dono decidiu só "Minigame com a ficha"):

- O gesto é DOIS cliques, e não um: o clique simples continua selecionando a porta para editar (sem isso, todo clique de edição abriria o minigame). A ficha "selecionada" é a da última seleção com ficha, porque o primeiro clique troca a seleção para a porta.
- O mestre não ganha toast próprio do resultado (a moldura já diz); a linha entra no registro com o jogador "Mestre".
- A trava por rodadas da Senha conta fora da batalha no teste do mestre (a rodada não é lida aqui).

Ficou:

- [ ] Porta de um piso de cima (`doPisoEmEdicao`): o minigame lê as paredes do mapa da cena; se a porta só existir no piso, os dois cliques dizem que ela não está trancada com fechadura. Não testado.
- [ ] A "Visão de jogador" (janela de teste) não foi passada nesta etapa; ela é o cliente da jogadora e já tem "Tentar abrir".

## O aviso velho da fechadura do mestre (FEITO em 02/12/2026, trilha Tela)

`cdf398496`. Defeito: com o minigame do mestre aberto, o aviso "Encoste uma ficha na porta para tentar abrir." (dos dois cliques sem ficha encostada) ficava por cima da moldura até o prazo de 4 s.

Conserto (`components/fechaduras/FechaduraDoMestre.tsx`): abrir a moldura tira da fila os avisos que levam à fechadura, o "Encoste uma ficha na porta" e o da ficha barrada pela porta ("A porta está trancada e tem fechadura...", com o "Tentar abrir"). Como saem da fila, fechar a moldura não os traz de volta.

Decisão do Claude: o aviso da ficha barrada sai junto, porque é o mesmo defeito (o "Tentar abrir" dele abre a moldura e ele ficava por cima).

Provas:

- Unidade `components/fechaduras/FechaduraDoMestre.aviso.test.tsx`, vista vermelha antes: `AssertionError: expected 1 to be +0` (linha 69, a moldura aberta com o aviso ainda na fila); verde depois, junto com `net/fechaduraDoMestre.test.ts` e `stores/mapStore.fechaduraDoMestre.test.ts` (8 testes).
- Jornada só de cliques `client/e2e/fechadura-mestre-pela-ficha.spec.ts` (Edge, Vite 1482 sem HMR, `--workers=1`): ao abrir a moldura e depois de fechá-la, lê UMA vez o aviso ainda na tela (a torrada dispensada fica uns ms saindo com `.gr-sai`; esperar pelo aviso esconderia o defeito, porque ele some sozinho em 4 s). Vista vermelha sem o conserto: `Error: com o minigame aberto, o aviso de encostar a ficha deveria sair ... Expected: 0 Received: 1` (`:175`); verde com ele (1 passed).

