# lib/nevoa: as peças do recorte do jogador

O recorte do jogador (`lib/fogFilter.ts`) decide o que de um mapa pode ir pela
rede para cada jogador. Esta pasta guarda as peças que saíram dele na Fase 3 do
plano (`docs/planos/arrumacao-2026-12/PLANO.md`), sem mudar comportamento.

## Regras

- `lib/fogFilter.ts` continua sendo a porta de entrada: ele reexporta tudo o
  que exportava. Chamador de fora importa de `lib/fogFilter`, não daqui.
- Nada aqui importa `lib/fogFilter.ts` (sem ciclo). O que depende de
  `filterMapForPlayer` (`planOfWholeMap`, `espiadaPeloPino`) fica no mesmo
  módulo dele: os testes de `net/hostSession.soACena` e `soOQueMudou` contam as
  chamadas de `filterMapForPlayer` pelo `vi.mock` do módulo, e uma chamada que
  passasse a vir de outro módulo mudaria a conta.
- **A zona oculta é chão para o jogador (0.6.39).** Nada que vai na rede pode dizer onde ela fica: nem `concealed`
  (sai sempre vazio, só pelo formato antigo), nem o explorado (sem veto nem buraco), nem forma cortada na borda, nem id
  com sufixo. A prova é `net/hostSession.zonaOculta.test.ts`: a mesa com a zona e o recheio manda as mesmas mensagens
  que a mesa sem nada ali. Campo novo no recorte tem de passar nela. A exceção é o que o mestre mostra com o pincel de
  revelar, e a ficha de colega, que continua à vista lá dentro com quem vai com ela (o veículo e todos a bordo, quem ela
  leva junto, o veículo que ela largou ali, `Token.largadaNaZona`, e o item que ela soltou, `Prop.largadaNaZona`, 28/12/2026: uma régua só, `largadoNaZona.ts`). O passo segue a mesma régua: o que está
  na tela dela segura lá dentro como em volta. Prova: `net/hostSession.veiculoNaZona.test.ts`.
- **Quem voa não está na sala embaixo dele (30/12/2026).** `fichasNoAr` (`regras/veiculo/noAr.ts`) diz quem está no ar. De cima a visão passa por cima das paredes, com o mesmo
  raio (na cena com relevo e "vê mais longe" ligado, a altura do veículo soma, contada sem a sala secreta fechada), mostra a pedra maciça da caverna como a quem olha do andar de cima, e telhado, sala secreta e zona oculta continuam fechados; a passagem por cima não revela, não acha sala secreta e não abre telhado, nem para ela nem para a TV
  (`salasSecretasPara`). O veículo no ar se vê de fora pela visão de sempre. Pergunta nova do tipo "em que sala esta ficha está" exclui `fichasNoAr`. O pouso e a descida
  no ar, e o que ela solta do guindaste, seguem o que a tela de quem pilota mostra (`pousoDela.ts`, uma resposta só para os três), nunca o mapa cru; o mestre lê à parte o que há ali (`lib/veiculo/avisoDoPouso.ts`). Prova: `net/hostSession.dirigivel.test.ts`.
- **O mapa acaba na borda para todos (29/12/2026).** O corte é UM, no começo de `recorteDoGrupo` (`mapaAteABorda.ts`), no molde da zona oculta: dali para baixo nenhuma fase sabe
  que existe algo do lado de fora. A pergunta "está dentro do mapa?" é só `dentroDaBorda` (`regras/bordaDoMapa.ts`); campo novo que vai na rede com lugar no mapa entra no corte. A ficha
  DELA segue no recorte dela onde estiver, com quem vai junto (`quemVaiJunto.ts`). Prova: `net/hostSession.bordaDoMapa.test.ts` (família nova ganha uma linha em `ISCAS`).
  A curva cortada vira o traçado já aberto (`flattenCurve`) e o círculo, um polígono a até 0,25 px do redondo: do lado de dentro o desenho não muda de forma (`pecasNaBorda.test.ts`).
- **A lembrança do piso de baixo, vista de cima (29/12/2026).** `vistaDeOutroPiso` recebe a `LembrancaDeOutroPiso` (`tiposDaVista.ts`): o que ela já viu dali de cima vai como no piso dela, apagado, sem fichas e sem o que
  mudou depois. Só entra a casa inteira que o chão dela não cobria (`marcarSoCasas` em `lib/exploration.ts`). Quem guarda é `net/sessao/lembrancaDeCima.ts`; as situações juntas estão em `net/hostSession.lembrancaDeCima.test.ts`.
- **O móvel fica na lembrança, nos dois pisos (30/12/2026).** `moveisLembrados.ts` diz o que fica (tudo menos o item no chão, o fogo e o que passa no céu) e `faseDosObjetosEPinos.ts` guarda na mesma memória das construções (`recallItems`), congelado como ela o viu.
  Sai em `MapData.moveisLembrados`, à parte de `props`: só aparência, em ordem de id. O que virou secreto, oculto, de zona ou de camada escondida sai da lembrança; o de dentro de teto fechado volta quando o teto abre.
  O explorado que cresce sem ela ver traz a planta de agora, e estes seguem como ela os viu (`PlayerOnlyView.moveisDeAntes`). A mesa guardada leva o id e a cara de cada um (`moveisDaMesa`); ao reabrir volta o que está igual.
- **A vista de cima segue a mesma conta do chão de cada piso (29/12/2026).** Uma pergunta só, `cobertoDeCima` (`faseDosComodos.ts`, vinda da `coberturaDoPiso` de `lib/tetoDoPiso.ts`), vale para toda família do
  recorte de outro piso: `isVisible`, `conhecidoForaDoEscondido`, o pincel de revelar e o cone da luz. À vista é o que o chão de quem olha não cobre; o que já é lembrança continua. Família
  nova ou fase nova pergunta por ali e ganha uma linha em `FAMILIAS` de `net/hostSession.vistaDeCima.test.ts`. A pergunta é ponto a ponto: `coberturaDoPiso` lê só as peças do bloco (`porBloco`), e nada mais pesado entra nela.
- Teste da área: `npx vitest run src/lib/fogFilter src/lib/juntarMundo.fogFilter src/lib/espiar.recorte`.
- AVISO DE QUE DÁ PARA USAR (23/12/2026): `avisoNaTela` entra em `faseDosObjetosEPinos.ts` (objeto) e em `faseDoPacote.ts` (alavanca), só na peça vista AGORA e com o MEIO à vista (o objeto preso na parede, por um lado dela): a que chega só por uma ponta na luz não avisa, porque o aviso se desenha por cima do escuro; `avisosDeUso`, `avisoDeUso` e `avisoUsado` nunca saem. Teste: `lib/fogFilter.avisoDeUso.test.ts`.

## Módulos

- `raio.ts`: o raio de visão (número ou por ficha) e as marcas que viajam nele (noite, período, cegas e, desde 22/12, o limite da visão por condição, `comLimiteDaVisao`, que corta depois da Sala com raio próprio).
- `tiposDaVista.ts`: os tipos do que o recorte recebe e devolve (`PlayerMapView`, `PlayerOnlyView`, `GroupViewer`...).
- `caixas.ts`: caixa envolvente de anel, sala e zona; o índice por bloco de mundo (o das zonas e o `porBloco`, dos tetos);
  amostras dentro de anéis. Ponto dentro de anel, sala ou teto é por `lib/faixasDoPoligono.ts` (0.6.39): a mesma resposta
  de `pointInRing`, `pointInPolygonInclusive` e `pointOnPolygonBorder`, lendo só as arestas na altura do ponto. A faixa é
  guardada pela lista de pontos: só pergunte por ela de lista imutável. Nova pergunta por ponto neste recorte usa essas.
- `salaSecreta.ts`: zona oculta ativa, sala secreta, teto; os anéis que o jogador não vê nem lembra (a zona oculta não entra neles); Salas que podem ser dadas; `zonaAbertaA` (27/12/2026): se o "Revelar para…" abriu aquela zona a ela. Toda pergunta `reveladoAEla` nasce daqui.
- `curvaDaPortaSecreta.ts` (31/12/2026): a parede curva com porta secreta, e o contorno da Sala dela, refeitos como a jogadora os conhece. Roda em `mapaAteABorda.ts`, antes da primeira conta, e nas duas memórias da planta. Prova: `paredeCurva.jogadora.test.ts`, que tem todas as situações da parede curva.
- `raioDaSala.ts`: o raio de visão que a Sala impõe a quem está dentro.
- `amostras.ts`: os pontos testados em parede, porta, desenho, objeto, escada, chão e borda da ficha.
- `vislumbres.ts`: o que se vê de dentro do prédio fechado pela porta ou janela aberta.
- `paredesDaPortaSecreta.ts`: a porta secreta como parede comum, emendada, e a borda disfarçada da sala secreta. Quem
  chama usa `paredesComoElaConhece` (a conta inteira). O disfarce copia TODOS os campos da vizinha que ela já recebe
  (`comACaraDe`), nunca uma lista: em 23/12/2026 o `material` tinha nascido depois da lista, e a porta secreta aparecia
  como um vão no tijolo. A memória da planta pergunta por `paredesQueSairam` (a emendada leva o id de um pedaço só).
  Prova: `paredesDaPortaSecreta.test.ts`, que lê os campos do tipo `Wall`; campo novo da parede o faz falhar.
  `comOVaoQueSaiu` (24/12/2026): na memória da planta, a parede que a porta de outra sala parte (`regras/vaoDaPorta.ts`)
  fica como saiu no pacote, inteira ou partida.
  `esbarradas` (27/12/2026): o lado da sala secreta fechada em que ela esbarrou vai como parede inteira, lisa e sem porta;
  os outros lados seguem fora. Antes do esbarrão, a tela é a do campo vazio. Vale também para a sala feita só de paredes.
- `soltaNaSecreta.ts` (27/12/2026): a parede de dentro da sala secreta fechada sem o `regionId` dela, a mesma régua no recorte e
  em `escondidoDela.ts`. A porta solta segue a parede em que está, nos quatro lados da sala, e a que ela já viu segue porta, como ela a viu
  (`portasVistas`). Prova: `net/hostSession.portasPorAtravessar.test.ts`.
  A parede de Sala faz o que o contorno da Sala dela fez (31/12/2026): contorno inteiro, parede inteira; contorno cortado, parede até o
  corte e uma parede lisa fechando (`fecham`, `ehFecho`), que segura a vista e o passo de quem está fora da Sala e não entra na lembrança.
  A parede curva que o mestre refez ou apagou segue lembrada inteira (`curvasLembradas`).
- `casasNoLugar.ts` (31/12/2026): a mesma regra para o que se guarda por casas (gás, pincelada, tinta e lago do relevo, área alta do barranco, abismo por pincel): a casa do lugar fechado é a que chega dos dois lados dela, ou a do canto entre dois lados de fora. O que ela já lembra passa como está (`lembrado`). Quem chama: `formaNoLugar.ts`, `gasParaJogador.ts` e `relevoEscondido.ts`.
- `trechosDaEspiada.ts` (31/12/2026): os trechos de parede que o olho da espiada alcança, tirados de `lib/fogFilter.ts`.
- `formaNoLugar.ts` (30/12/2026; a zona segue a mesma regra desde 31/12/2026, e o juiz do passo pergunta à mesma função): para ela, o lugar fechado é chão aberto, e só o lado de fora decide. O desenho, a linha, o pintado, o penhasco e o abismo contornado que atravessam a sala vão inteiros; o que acaba lá para na entrada (corte reto); o que mora lá não vai (a maior parte dentro e nada a mais de meia casa do lado de fora, a régua do Chão). O corte é só do que sai, e a lembrança guarda a peça inteira. Quem chama: `lib/fogFilter.ts`, `faseDaMemoria.ts` e `faseDoPacote.ts`. Tipo novo de peça entra aqui e na tabela.
- A TABELA (30/12/2026): `net/hostSession.oQueElaViu.test.ts` junta cada tipo de peça com cada situação, e quarenta mesas sorteadas. A regra é uma só: a mensagem depende só do que ela viu, e o que ela viu fica como ela viu até ela voltar. Tipo novo de peça entra em `TIPOS`, na `oQueElaViu.fixture.ts`; situação nova, em `emVolta` ou nas linhas do teste. Pela tela da mesa passam as que não mexem em memória.
- `esbarraoNaSecreta.ts` (27/12/2026): `aQueSegurou`, qual parede de sala secreta fechada segurou o passo, e
  `esbarradasNoLugar`, as que ela já conhece e que o mestre não arrastou. Quem chama: `net/sessao/movimentoNaSessao.ts`, que
  refaz o passo sem as paredes da sala e só então guarda a que o segurou, na memória dela (`paredesReveladas`). Prova:
  `net/hostSession.abismoNaZona.test.ts`.
- `chegadaDela.ts` (28/12/2026): `chaoDaChegada`, o mapa em que se procura a casa de uma ficha, só com as paredes da tela da
  dona naquele andar, e onde ela não pode ser posta: `cortada` (de um ponto a outro), `naSecreta` e `presa` (`espacoFechado.ts`). A casa cortada é pulada na
  procura (o `serve` de `gatherSpots`), nunca trocada depois; `casasJuntoDe` cuida de quem fica junto de outra ficha. Quem ocupa casa é quem está na
  tela dela (`seenOnArrival` no host, `chaoNaTelaDela` nas stores; `HostSession.chaoDaDona` só tem essas, sem escolha). Cada passageira de um veículo é procurada na tela da dona dela. Passar por
  um pino (também a bordo), Mandar para, Enviar para perto de, Desfazer, Trazer, Reunir, Viajar junto, desembarcar, descer do veículo e a saída do cômodo sem porta usam
  esta conta; ação nova que põe ficha em algum lugar também. Provas:
  `net/hostSession.mestreNaTelaDela.test.ts` e `net/hostSession.ajudanteViagem.test.ts`.
- `escondidoDosJogadores.ts`: ficha, objeto, carimbo, abismo e água que camada apagada, zona oculta ou sala secreta escondem. `aneisQueNaoPassam` (27/12/2026): onde sinal, laser, régua e marca não passam de uma jogadora a outra (o teto que quem recebe tem na tela, e a sala secreta aberta para quem aponta e fechada para quem recebe). `comAsSalasDela`: o mapa com as Salas da tela dela (fora as que moram na zona oculta, a menos que a zona esteja aberta a ela). A regra: com e sem o segredo, a tela é igual. Prova: `net/hostSession.apontarNoSegredo.test.ts`.
- `escondidoDela.ts` (22/12/2026): o objeto ou a porta que o recorte de UMA jogadora não entrega (camada, piso, zona oculta com o pincel, sala secreta fechada), para as mensagens que correm ao lado do recorte. Quem chama: `andarVistoDeCima.ts`, `net/sessao/canhaoNaSessao.ts`, `net/sessao/oQueElaSabe.ts` e `net/sessao/recadosDoMundoNaSessao.ts`. `comoElaConhece` (27/12/2026) é o mapa inteiro com o mesmo corte (paredes, chão, objetos e carimbos): é nele que a bala DELA voa. `paredesComASecretaFechada`: só as paredes, com a sala secreta fechada como na tela dela. `lugarEscondidoDela` (29/12/2026): só o lugar (zona oculta e sala secreta), para a abertura no mapa de cima (`net/vistaDoPredioNoHost.ts`). `salasFechadasPara` serve também a imagem exportada (`lib/imagemDosJogadores.ts` e `lib/fundo/fundoDaImagem.ts`, 23/12/2026), que usa ainda `mapaSemOQueMoraNaZona` e `paredesComoElaConhece`: mudou o que o recorte esconde, a imagem muda junto. Mensagem nova que aponte peça ou lugar pergunta aqui, e não só à luz e ao teto: `memory.covered` não tem a zona oculta desde a 0.6.39. Desde 22/12 (sobras) responde também pela luz (`luz`): a escondida, a de outra camada ou piso, a da zona ou da sala secreta, e a tocha de ficha escondida.
- `penduradoNaSecreta.ts` (24/12/2026): o espelho, o cabide e o que mais pende da parede são da sala para onde a FRENTE olha (`ladoDaFrenteNaParede`, em `lib/faixasDaParede.ts`), e não da do centro: na Muita o espelho da sala secreta tinha o centro do lado de fora e chegava à jogadora. Quem chama: a fase dos objetos (`faseDasParedesTetosEVisao.ts`), `escondidoDela.ts`, `regras/salaSecretaApagada.ts` e a imagem exportada (`lib/mapImageExport.ts`). O que pende do lado de fora da mesma parede segue visível. Sem giro a frente é o sul de fábrica, e não uma escolha: esse só é da sala com o centro dentro dela, senão o espelho que o mestre arrasta para fora da parede norte sumia. Prova: `penduradoNaSecreta.test.ts`.
- `andarVistoDeCima.ts` (22/12/2026): o andar de baixo pela abertura (salas, paredes e fichas do térreo) com o corte do recorte, e a parede que a imagem de um mapa pronto pinta conta como parede comum (`comParedesDaImagem`); a névoa e o teto não entram. As paredes disfarçadas ficam guardadas por referência (roda a cada tela de cada jogadora). `lembrancaDoAndarDeCima` (29/12/2026) passa pelo mesmo corte o que ela lembra dali, com o que está aberto a ela agora. Quem chama: `net/vistaDoPredioNoHost.ts` e a miniatura do mestre (`components/vista/ContornoDaAberturaNoMapa.tsx`). Prova: `net/hostSession.vistaDoPredio.test.ts`.
- `salaNaZonaOculta.ts` (22/12/2026): a sala que mora na zona oculta ativa (a régua `mora` do `zonaComoChao.ts`). Quem chama: `regras/somPelaPorta.ts` e `components/SomDaSalaControls.tsx`. `fichasDeJogadorNaZona` (27/12/2026): os nomes de quem está em cima da zona, só para o painel do mestre (`components/ConcealZoneControls.tsx`, com `fichasDeJogadorNoMapa`: conta também a ficha com dono na sala).
- `pincelNoChao.ts`: chão, parede e desenho cortados nas células do pincel de revelar; o chão sem o nome do mestre.
- `chaoSobOTeto.ts` (30/12/2026): o Chão e o teto fechado, para quem está do lado de fora. Some a peça que está toda debaixo do teto; a que passa para fora continua, e a que tem a borda dentro da casa vai cortada na linha da parede (`deFora`), com o corte contado igual para o mesmo lado de fora. `faseDasParedesTetosEVisao.ts` usa na visão enviada (`lista`) e `faseDaMemoria.ts` na lista de Chão, em que cada pedaço responde por si. Teste: a tabela de todas as situações em `net/hostSession.chaoSobOTeto.test.ts`; situação nova entra ali.
- `fichasParaJogador.ts`: a ficha como o jogador a recebe, as que ele pode pegar e as ondas dos olhos cegos.
- `passagemPorAchar.ts` (24/12/2026): a passagem que a alavanca abriu (`regras/passagemQueAbre.ts`) e que ela, longe dali, ainda
  não viu. Enquanto a porta não aparece na visão dela, `recorteDoGrupo` se refaz com a porta secreta e a sala ligada oculta
  de novo, e a tela dela não muda em nada. Viu a porta uma vez, ou pisou na sala, vale o mapa de agora. A porta por achar é a
  que a memória da planta tem como secreta ou, quando a parede é da própria sala secreta (a sala desenhada por último), a que
  liga uma sala com a marca `secret: false` que ela não conhece: a memória nunca teve essa porta, e as paredes de fora da sala
  chegavam a quem só passava por ali. Só refaz se a sala está no recorte ou encosta no explorado. Prova:
  `net/hostSession.alavancaDaPassagem.test.ts` (a porta nas duas paredes; quem está dentro, fora, longe e quem entra depois).
- `memoriaDaPlanta.ts`: a memória da planta (`emptyPlanMemory`) e como o lembrado volta no recorte.
- `memoriaDaCasaDividida.ts` (24/12/2026): apaga, uma vez, o explorado da casa que a planta dividiu depois de ele a lembrar inteira (`esquecerACasaInteira`; quem chama é a memória da sessão, na leitura, e a névoa do grupo, na entrega).
- `pecasParaJogador.ts`: porta, luz, desenho, região, parede, escada e objeto como o jogador os recebe (lista do que vai). A região perde `data`, `tag`, `locked` e o `som` da sala (o som pela porta chega pronto por `net/somPelaPortaNoHost.ts`). A PLANTA DA CASA (Cidade viva, parte 5, P0, 18/12/2026): a região perde o `planta` (tipo, estratégia, cômodos) e a parede também (`wallForPlayer`: o id da sala e a assinatura; a parede de dentro e a porta chegam como qualquer parede); o objeto é lista branca e já não leva o `planta`. Prova: `net/hostSession.marcasDaPlanta.test.ts`.
- `pinosParaJogador.ts`: o pino como o jogador o recebe, quem pode ler, pista, carta, cabine e trancas da cena.
  - O PINO LIGADO AO PRELÚDIO (24/12/2026): `faseDoPacote.ts` passa cada pino por `pinoComoElaLe` (`regras/reveladoNoPino.ts`) antes de `pinosParaJogador.ts`. Sem o verbete revelado a ela, o pino fica no mapa sem nome, texto nem imagem. O leitor vem de `quemVe.preludio` (`tiposDaVista.ts`); ausente = nada do Prelúdio sai.
- `pocasParaJogador.ts` (15/12/2026): a poça como o jogador a recebe. A oculta não vai; vai inteira (nunca cortada na borda), só o desenho (x, y, raio, líquido, cor, piso), com id opaco `poca-N` e sem os efeitos. Quem filtra: `faseDoPacote.ts` (centro conhecido, fora de lugar escondido, Chão visível), `zonaComoChao.ts` (zona oculta) e `lib/pisos.ts` (piso). Teste: `lib/fogFilter.pocas.test.ts`.
- `gasParaJogador.ts` (15/12/2026): o gás pintado como o jogador o recebe: só o andar do grupo, só as casas cujo meio ele conhece (fora de lugar escondido), sem o gás oculto nem o desligado (`GasPintado.desligado`, efeito 8 da automação dos acionáveis, 19/12/2026), com id opaco `gas-N`, sem a resposta pronta e sem a marca de segredo. Quem filtra: `faseDoPacote.ts` (Chão visível) e `zonaComoChao.ts` (zona oculta). Teste: `lib/fogFilter.gas.test.ts`. Desde 21/12/2026 o `faseDoPacote.ts` passa antes o `gasSugado` (`regras/ralo.ts`, o RALO QUE SUGA O GÁS), com os objetos e as salas do `mapaInteiro`: o ralo na zona oculta ou secreto também suga para ela, e a casa sugada vai sem gás. A casa da sala secreta fechada tem gás quando o de fora chega dos dois lados, na linha ou na coluna (`SalaFechada`, 30/12/2026). O campo `ralo` da peça não está na lista branca do objeto.
- `tetosAbertos.ts` (22/12/2026, item 20): a Sala com telhado em que ela está recebe `tetoAberto` (com modelo, cor e chaminé), só com o contorno já conhecido e com o telhado das coberturas ligado. Quem está fora recebe o telhado fechado de sempre. Teste: `fogFilter.tetoAberto.test.ts`.
- `RoomMeta.telhado` (FORMA DO TELHADO, 30/12/2026) segue o modelo, a cor e a `chamine` em `faseDoPacote.ts`: vai com o telhado fechado ou com `tetoAberto`, nunca sozinho. Teste: `net/hostSession.formaDoTelhado.test.ts`.
- `espiarDaSalaAoLado.ts` (22/12/2026, item 20): com `coberturas.telhado.ligado`, quem está DENTRO de uma casa vê pela porta aberta o telhado do vizinho abrir no cone da visão, sem encostar na porta (`tetosVistosDeDentro`), de porta em porta; a ficha vira espiadora na mesma máquina do `peek` (`faseDasParedesTetosEVisao.ts`). Da rua continua o alcance da porta. Teste: `fogFilter.tetoAberto.test.ts`.
- `areasParaJogador.ts` (G) nasceu vazio em 22/12/2026 e já é chamado; `bordasVistasDoJogador`, de `bordasParaJogador.ts`, está pronto (item 6). O que devolvem (e o que `tetosAbertos.ts` devolve) é a única fonte de `tetoAberto`, `areasVistas` e `bordasVistas`: o que vier no mapa do mestre é jogado fora. Prova do que não vaza: `fogFilter.goal2212.test.ts` e, com o mapa que usa tudo, o último caso de `lib/campanhaInteira.idaEVolta.test.ts` (as listas `doMestre`, `daJogadora` e `aindaNeutro`). Quem encher uma delas tira a linha dela de `aindaNeutro` e confere o que passou a ir. O vaso `emCima` de uma mesa que ela não recebe (escondida, de outra camada, com a ponta em sala secreta, teto fechado ou zona) sai com ela: `emCimaDeEscondido` (`regras/interior/oQueEstaEmCima.ts`). A luz dele também (`luzesDeObjeto`, em `faseDasParedesTetosEVisao.ts`): sem isso o claro abria a visão em volta da mesa secreta. Filtro novo de objeto faz a mesma pergunta; a imagem exportada (`lib/mapImageExport.ts`) já faz.
- `bordasParaJogador.ts` (22/12/2026; conta só os blocos perto do que ela conhece, `pecasDosBlocos`, nunca o mapa inteiro): das bordas vivas vão só o encontro dos chãos e a margem da água; o ajuste por textura (`encontro.texturas`) só das que estão nas pinceladas do recorte. Quem chama: `lib/fogFilter.ts`, depois das texturas dele (no `faseDoPacote.ts` o campo é sempre ausente). Do formato 8, o resto que o jogador não recebe (estado da sala, custo de andar sob teto fechado, efeitos do mestre, áreas, golpes, moldura escolhida) sai nas listas de `pecasParaJogador.ts` e de `faseDoPacote.ts`; prova em `fogFilter.formato8.test.ts`. `bordasVistasDoJogador` (item 6): conta as peças do mapa SEM o segredo (`regras/bordas/mesa.ts`) e corta uma a uma pelo que ela conhece. O rio secreto não aparece nem pelo capim que falta. O filtro é o `conhecidoSemASalaSecreta`: a sala secreta fechada e a zona oculta são chão para ela, e o vão sem mato as desenharia. Desde 23/12 a peça só vai com a beira que a chamou (`beirasDoBloco`, de `regras/bordas/pecas.ts`): ela tem de conhecer as duas, e a trilha tem de ir no recorte (`vaiODesenho` e `vaiASala`, que o `faseDoPacote.ts` responde pelas listas `desenhosDele` e `salasDele`, montadas antes do objeto `filtered`). Teste: `fogFilter.bordas.test.ts`.
- `estacoesParaJogador.ts` (28/12/2026): a estação em pedaços de plataforma, só os que ela conhece, sem dizer de que linha nem de que estação são; o nome só vai com a placa à vista. A oculta, a de linha oculta, a de túnel, a de zona oculta e a de sala secreta não mudam nada no fio. A lista do mestre (`estacoes`) é `fica` em `CHAVES_DO_RECORTE`. Teste: `net/hostSession.metro.test.ts`.
- `trilhosParaJogador.ts` (28/12/2026): os trilhos em dois passos. `trilhosSemOSegredo` tira das LINHAS a secreta e a ponta que termina na zona oculta ou na sala secreta, ANTES da conta do desvio e do cruzamento (o dormente que falta contaria a linha escondida); `trilhosParaJogador` manda os blocos prontos (`trilhosVistos`), só com o que ela conhece e sem dizer que dois pedaços são da mesma linha. A lista do mestre (`trilhos`) é `fica` em `CHAVES_DO_RECORTE`. Quem chama: `zonaComoChao.ts` (a zona), `faseDoPacote.ts` (a sala secreta e o corte) e `lib/imagemDosJogadores.ts`. A régua do que fica à vista de uma linha é uma só (`pedacoAVista`): `trilhosSemASalaApagada` a usa quando o mestre apaga a sala secreta (`regras/salaSecretaApagada.ts`) e parte a linha na entrada. Teste: `net/hostSession.trilhos.test.ts`.
- A CIDADE (29/12/2026): `cidadeEscondida.ts` tira as casas e o quintal de camada oculta, zona oculta e sala secreta fechada ANTES da visão e do passo (a mesma regra nos dois; a roça, o bosque e a fila de árvores de fora do bairro NÃO são cortados pela zona oculta, porque o corte reto entregava onde ela está; a sala secreta fechada continua tirando tudo); `cidadeParaJogador.ts` manda as casas que ela conhece, como ela viu (`casasVistas`, `quintalVisto`), com a lembrança na planta (`PlanMemory.casas` e `quintal`); `ruaEmTrechos.ts` manda o chão em trechos na cena com bairro. A lista do mestre (`cidade`) é `fica` em `CHAVES_DO_RECORTE`. Quem chama: `lib/fogFilter.ts`, `faseDaMemoria.ts`, `zonaComoChao.ts` e `escondidoDosJogadores.ts`. Teste: `net/hostSession.cidade.test.ts`. A casa que o mestre abriu chega aqui já fechada em telhado (`mapaDaMesa`, em `net/sessao/mundoDaSessao.ts`): nada nesta pasta sabe que existe casa aberta. A casa lembrada que não existe mais e tem uma ficha dela dentro sai da lembrança na hora: de dentro, com a porta fechada, ela não vê o contorno. A lembrada que não existe mais também sai quando a casa nova que ela VÊ ocupa o lugar dela (sobra de mais de 0,4 casa; P45). O escuro do telhado lembrado é conta da tela dela (`player/vista/veuDosTelhados.ts`): nada a mais vai na rede. A MURALHA (P32) vai pela mesma lista, peça por peça (`casasVistas` com `m`): só a que ela já viu, sem número, sem a linha do mestre e sem dizer quantas faltam. Muralha que mora na zona oculta sai inteira com os portões; a que só passa por ela fica, e o muro é refeito sem o portão de lá. O portão é parede de verdade e segue a regra das portas; o marcado como secreto sai antes de tudo (`semPortoesSecretos`, no recorte, no passo, na sacada e na imagem dos jogadores), e o muro também é refeito, na vista e na lembrança. Bairro, praça e zona dos moradores são da `cidade`, que nunca vai. Teste: `net/hostSession.muralha.test.ts`.
- O IMPÉRIO (P57, 30/12/2026): cada parte de monumento vai como uma peça de `casasVistas`, só depois de vista, sem dizer de que monumento é; o nome vai na parte principal, e o que o mestre esconde sai também da lembrança (`semONome`). `tetosDosMonumentos.ts` fecha o que está debaixo de cada prédio, como o teto de uma sala, até um olho dela estar lá dentro: porta aberta não mostra quem está dentro. O monumento que mora na zona oculta ou na sala secreta sai do recorte com as portas, o nome e o jardim (`obrasForaDeLa` e `lotesQueSairam`, em `cidadeEscondida.ts`): com mais da metade na zona ele sai inteiro, e o aqueduto que só passa fica inteiro, como a muralha. `estiloParaJogador.ts` manda o terreno só depois da primeira areia à vista. A prova das vinte situações, numa tabela só, é `net/hostSession.imperio.test.ts`: a mesa com a capital inteira manda o mesmo texto que a mesa que só tem o que a ficha alcança. Situação nova de cidade entra nela.
- A LUZ VISTA DE LONGE e as casas (P35, 29/12/2026): as casas entram na conta de quem vê a luz de longe por `authoritySegmentsDeLonge` (`faseDasParedesTetosEVisao.ts`), até onde o olho dela chega. Teste: `lib/fogFilter.luzDeLonge.test.ts`.
- CIDADE GRANDE (P35, 29/12/2026): o recorte só pergunta pelas casas, fundos e ruas de perto do que ela conhece. `ondeConhece.ts` responde por quadras de 16 casas ("não" é certeza, "sim" manda perguntar ponto a ponto), `ruaEmTrechos.ts` deixa a rua longe fora da conta e a visão só junta as casas ao alcance das fichas (`cidade.indice.perto`); à noite e no escuro, todas. O atalho sai com `cacheDoRecorte.ligado = false`: `net/hostSession.cidadePronta.test.ts` compara as mensagens com e sem ele.
- A CIDADE COM MAR (P46, 30/12/2026): `marEscondido.ts` corta o mar pela mesma conta na vista (`zonaComoChao.ts`) e no passo (`mapaDoPasso`). A ilha que mora na zona oculta sai do anel com a areia que a beira, mesmo a que fica fora da zona (`marEscondido.test.ts`), e o mar segue liso, para ela e para o bote; a ponte que entra e acaba na zona é cortada, e a que só passa vai inteira, como toda rua. A recusa por causa da água só diz que é água onde ela conhece o mar (`aguaAVista`).
- `aguaLembrada.ts` (P58; toda água desde 30/12/2026): o lago, o rio, a lava e o mar ficam como cada jogadora os viu. `PlanMemory.aguas` guarda as últimas águas, a ordem delas e, só nas que mudaram longe dela, a de antes e o que ela já viu depois, casa por casa. O recorte (`lib/agua/recorte.ts`, `comoElaLembra`) junta num corpo só as versões de mesma cara, sem dizer onde uma acaba. A comporta que o mestre fecha também é a água mudar (`comOCorte`, em `lib/agua/comporta.ts`): o rio corre como ela o viu até ela voltar. A água secreta some na hora. A zona de hoje corta a lembrança por `cortarAgua` (`zonaComoChao.ts`). A tela da mesa e a mesa retomada usam a água de agora.
  - `ruasLembradas.ts` (30/12/2026): a rua da cidade fica como cada jogadora a viu, pedaço por pedaço (`PlanMemory.ruas`), pelo mesmo corte da zona de hoje. A rua que o mestre refez igual não conta como mexida (`mesmaRua`). Prova: a tabela inteira de gestos em `net/hostSession.cidadeLembrada.test.ts`.
  - `ruaEmTrechos.ts` manda cada pedaço de obra com o tipo dele só e as lanternas dele no lugar em que o mestre as vê (`ObraDaRua.lanternas`, só no fio). Nunca vão: a travessia escolhida, os trechos de balsa, barco e nada, `cidade.mar`, a semente, as escolhas e quantas ilhas há. Teste: `net/hostSession.cidadeDoMar.test.ts`, com a lista das situações no topo.
- `terrenoLembrado.ts` (30/12/2026): a textura, a neblina, o ambiente, o penhasco, o carimbo, a poça, o abismo contornado, o barranco (risco e rampa), o trilho ficam como cada jogadora os viu, peça por peça, e o gás, a área alta do barranco e o abismo por pincel, casa por casa (`PlanMemory.terreno`). Só trabalha quando o mestre muda algo; o que virou secreto, oculto ou coberto some na hora. Quem chama: `lib/fogFilter.ts`.
- `telhadoLembrado.ts` (30/12/2026): o telhado fechado como ela o viu, com os contornos que vão em `PlayerMapView.roofs`; a camada Telhados escondida dos jogadores vence a lembrança. O telhado em que a visão dela encosta conta sempre, mesmo que ela só veja um pedaço da casa: é por ele que a gente, o trem e o sinal debaixo de telhado não vão (`net/hostSession.tremDeBaixo.test.ts`). A casa que mora na sala secreta fechada não apaga nada do explorado.
- `soNoHost.ts` (31/12/2026): a lembrança do terreno e a da água guardam listas do mestre, e por isso não se escrevem em texto nenhum. Lembrança nova que guarde peça do mestre passa por ela. Prova: `lib/campanhaInteira.idaEVolta.test.ts`.
- `tetosQueElaConhece.ts` (31/12/2026): o teto fechado só cobre a memória e o pacote se ela conhece a casa: a que ela nunca viu não tira da tela o que ela já viu. A visão pergunta por todos os tetos. Do prédio de monumento quem responde é `tetosDosMonumentos.ts`: `tetosQueElaNaoViu` e, para o que mudou longe dela, `tetosQueElaLembra`. Quem chama: `lib/fogFilter.ts`.
- `chaoAteOndeConhece.ts` (31/12/2026): a peça de chão com mais de 24 casas num lado vai até 8 casas além do que ela conhece dela (`caixaDoConhecido`, em `ondeConhece.ts`), e cresce conforme ela anda. Quem chama: `faseDoPacote.ts`, por último: as contas do recorte usam a peça inteira.
- O ESTILO DA CIDADE (P46, 30/12/2026): cada parte é como ela viu da última vez (`PlanMemory.estilo` e `estiloComoElaViu`, 31/12/2026): o desenho da areia troca quando ela vê uma peça de areia; as cores, as luzes e o império, quando ela vê uma casa, um fundo ou uma rua; o vento, quando vê um moinho. A lembrança guarda também a grade da cidade (`gradeDaCidade`), para as casas lembradas seguirem no lugar quando a cidade sai do mapa. O prédio de um monumento é um só (`predioInteiro.ts`): as partes dele chegam juntas quando ela vê uma e saem juntas quando ela vê o lugar vazio; o aqueduto e a muralha seguem peça por peça. `estiloParaJogador.ts` manda `estiloDasCasas` com as duas cores e o píer, e o vento só quando há moinho
  no que o jogador conhece. A força das luzes (P58) e a da cor da hora (`corDaHora`, P74) só vão a quem já conhece uma casa ou uma rua dela: antes disso, contariam que há cidade.
  As outras escolhas do mestre ficam com ele.
- A CAVERNA (29/12/2026): `cavernaEscondida.ts` tira o que está em zona oculta, em sala secreta fechada, na camada escondida ou além da borda ANTES da visão e do passo, a mesma conta nos dois (`mapaDoPasso` a chama; `pisoComoElaConhece` e `faseDasSalasSecretas.ts` também). O túnel em que uma ficha dela pisa segue aberto no desenho e no passo de todas as dela (`QuemVe.dela`). `cavernaParaJogador.ts` manda as células que ela conhece (`cavernaVista` e `caraDaCaverna`), lembradas como ela as viu (`PlanMemory.caverna`); o resto do bloco vai marcado como desconhecido. De cima (`deCima`), ela vê também a pedra maciça, e não só a que encosta no salão. Na soma de duas lembranças, `cavernaSemAsSalas` segue a régua da sala secreta. As situações da névoa estão todas numa prova só, `net/hostSession.caverna.test.ts`: situação nova entra na lista do topo dela. A ÁGUA e a LUZ que a Caverna põe são `Agua` e `Prop` comuns e seguem as regras deles; a marca `daCaverna` é só do mestre e nunca vai. As situações delas: `net/hostSession.cavernaAguaELuz.test.ts`. OS NÍVEIS, O ABISMO E AS PONTES (30/12/2026) vão como o código de cada célula vista e a parte vista de cada ligação, com número próprio (`trechosDoRelevo.ts`); o valor do degrau só vai a quem conhece um nível, o jeito da beira do abismo só a quem conhece um, e a altura escrita e o `pronta` nunca vão. Em zona oculta o nível vira o que o cerca (`cavernaEscondida.ts`). As situações andam juntas em `net/hostSession.cavernaNiveis.test.ts`: mexer em uma pede rodar todas.
- O RELEVO COM ALTURA (29/12/2026): `relevoEscondido.ts` refaz o relevo do andar sem as formas e os patamares que MORAM em zona oculta ou em sala secreta fechada, antes da visão e do passo, a mesma conta nos dois; o que só passa por elas fica inteiro. `relevoParaJogador.ts` manda as células que ela conhece (`alturasVistas` e `caraDasAlturas`): a que ela vê e, da pedra e da escada, a beira de cima e as encostadas. O bloco sem relevo conhecido nem no vizinho não vai. `trechosDoRelevo.ts` manda a escada e a ponte em pedaços vistos, com número próprio, e `comAPonteQueConhece` traduz `Token.naPonte` para ele. As receitas (`alturas`), a altura escrita e a da neve nunca saem. `pisoComoElaConhece` (`escondidoDela.ts`) tira do relevo o mesmo que o recorte tira: é por ele que o registro da batalha não conta a queda nem a parede que ela não conhece. A célula lembrada só muda quando ela a vê de novo; a borda corta a lembrança a cada recorte. **As situações andam juntas:** `net/hostSession.relevo.test.ts` tem as 17 numa prova só, e mexer em uma pede rodar todas. Forma nova que segure o olhar entra em `lugaresDe`, senão a zona oculta não a tira.
- A ÁGUA DO RELEVO (30/12/2026): a água escondida leva junto a garganta que ela abre, antes da visão e do passo. A jogadora recebe a queda e o som dela só depois de ver o meio da queda, e a célula de fundo de rio que ela lembra é um bit do byte da altura. O id do vídeo do YouTube no som só vai enquanto ela o ouve (`somDaCachoeira.ts`), a régua do objeto. As 16 situações andam juntas em `net/hostSession.relevoAgua.test.ts`. `mapaDoPasso` barra a água como antes, menos para quem está numa ponte por cima dela.
- A ERUPÇÃO (30/12/2026): `erupcaoParaJogador.ts` refaz a cada recorte o campo `erupcaoNaTela`, só com o que ela vê ou sente agora: a boca e a fumaça enquanto vê a boca, as pedras só nos blocos à vista, e a cinza, o tremor e o clarão em quatro graus, sem lugar nem direção. O vulcão em zona oculta, em sala secreta ou com o lago secreto não manda nada. Nada disso vira lembrança, e o dano, os rios e a semente nunca vão.
- O SOM DA QUEDA (31/12/2026): `somDaCachoeira.ts` só deixa soar a queda que sai do recorte DELA (`AlturasDela`: as alturas vistas e a caverna vista), com o volume pela distância. Queda que ela não vê não soa: o som contaria onde fica. O dano da lava, a alavanca do vulcão e a cara nova da água não mudam o que atravessa o fio enquanto ela está longe. Prova: `net/hostSession.relevoAgua2.test.ts`.
- DEBAIXO DA PONTE (31/12/2026): `genteParaJogador.ts` tira do pacote a gente que está embaixo do piso de uma ponte que ela conhece (`ponteQueConhece`, em `relevoParaJogador.ts`, sobre as alturas do recorte dela). As pontes do mapa do mestre não servem para isso. Prova: `regras/relevo/ponteParaTodos.robo.test.ts`.
- A ATMOSFERA (31/12/2026): `MapData.atmosfera` não sai daqui. A sessão resolve a que vale e põe `atmosferaNaTela` (só números, sem nome, dano, lugar dos raios nem as outras horas do dia) no mapa que o recorte recebe.
- `plataformasParaJogador.ts` (16/12/2026, mecânica 3b): a plataforma do piso do grupo ou o vão dela (`vistaNoPiso`, `regras/plataforma.ts`), com o meio conhecido, fora de lugar escondido e de zona oculta; nunca a secreta, o piso em que ela está, a sala nem o id do mestre (vai `plataforma-N`); as paradas só em `chama`, para quem o mestre deixa usar e está encostado nela. Sai em `plataformasVistas`; a lista do mestre (`plataformas`) é `fica` em `CHAVES_DO_RECORTE`. Quem filtra: `faseDoPacote.ts` (Chão visível). Teste: `lib/fogFilter.plataformas.test.ts`.
- `avisosParaJogador.ts`: alarme, nome da cena, dado rolado, seta do abalo, fichas esperando e ruído.
- `pacoteDoRecorte.ts`: as chaves do mapa que vão (`soChavesDoRecorte`), camadas ocultas e livres, céu e carimbos do pacote. O carimbo travado vai sem o `locked` (`carimbosParaJogador`, `lib/carimbos.ts`): o cadeado é da edição do mestre. As chaves da vista do jogador (`retrato`, `ladoDeFora`, `aberturas`) são `fica`: ficam no mestre, e a jogadora recebe a vista pronta e cortada por `net/vistaDoPredioNoHost.ts` (mensagem `vista.predio`). `predios` (os efeitos dos prédios) vai recortado, abaixo.
  - `predioParaJogador.ts` (PRÉDIO POR FORA, 28/12/2026): lista do que vai. O `RoomMeta.predio` segue o telhado, como a `chamine` (fechado, ou `tetoAberto`), sem a chave da `placa`; o nome vai em `nomeDaPlaca` só depois de ela ver a frente (`pontosDaFrente`), nunca com "Jogadores veem o nome" desligado. `MapData.predios` só com um prédio no recorte, e sem o que é do mestre. Teste: `lib/fogFilter.predio.test.ts`.
  - A ÉPOCA (`MapData.epoca`, 28/12/2026) só vai com um prédio que ela recebe (`temPredioDela`): sozinha, contaria do que a cena é. A roupa de
    hoje vai no número da aparência do figurante (`genteParaJogador.ts`), sem campo novo. Teste: `lib/fogFilter.epoca.test.ts`.
- `olhos.ts`: as fichas que enxergam, o piso do grupo, as luzes acesas no período e a ficha própria vista em outro lugar.

- `mapaAteABorda.ts` (29/12/2026): o mapa e a memória da planta até a borda, cada lista guardada pela referência; nada do lado de fora = o MESMO mapa. `pecasNaBorda.ts` diz como cada tipo é cortado: ficha,
  pino, luz, papel e selo pelo centro; parede, sala, desenho e linha no lugar exato; objeto e Chão inteiros se encostam no mapa (a tela dela corta). O que sai ponto a ponto do que ela conhece
  (água, gás, penhasco…) tem o lado de fora como lugar escondido, em `faseDosComodos.ts`; os trilhos, `trilhosAteABorda` (`trilhosParaJogador.ts`).
  Além da borda seguem com a ficha dela quem vai no carro, pela mão e no mesmo vagão (`comQuemVaiAlemDaBorda`, `quemVaiJunto.ts`). O passo de volta anda no `mapaDoPasso`, sem nada do que está do lado de fora.
  De `lib/foraDoMapa/` ele só importa `casasNaBorda.ts` (puro): o recorte vai no pacote do Worker do Lobby, e `fora.ts` puxa o editor, com React junto (`lib/nuvem/pureza.test.ts`).
- `clarosDeFora.ts` (29/12/2026): a luz parada do lado de fora só abre visão no escuro; a fonte não vai. Entra só a que ela receberia, com a sombra das paredes que ela conhece (`pisoComoElaConhece`); quem mede é `lib/darkness.ts` (`DarkLight.deFora`).
- `zonaComoChao.ts`: o mapa do recorte sem o que mora na zona oculta (parede, chão, Sala, desenho, terreno, objeto, ficha
  do mestre) e a memória da planta com o mesmo corte. Roda uma vez, antes das fases, e só com zona ativa.
- `moraNaZona.ts` (27/12/2026): a régua do que MORA na zona (`reguaDaZona`), a mesma para o recorte (`zonaComoChao.ts`) e
  para a água que segura o passo (`aguaMoraNaZona`, em `escondidoDosJogadores.ts`). A do abismo é `abismoMoraEm`
  (`lib/abismo.ts`), também uma só para o recorte e o passo; a do barranco, `oQueMoraNoBarranco` (`lib/barranco.ts`). O passo, o
  veículo e quem vai junto andam no `mapaDoPasso` (`escondidoDosJogadores.ts`), sem o barranco, o vão da plataforma e as
  paredes que o recorte nunca entrega. A sala secreta que já abriu para ele é sala comum (`comAsSecretasAbertas`),
  com tudo o que há dentro segurando o passo: `salasAbertas` (`TokenMoveOptions`) leva as descobertas, e a ficha dentro dela a abre. A água que só passa pela zona é uma só:
  nunca pergunte por ponto se ela está escondida.
- `paredesForaDaZona.ts` (27/12/2026): segura o passo a parede que está na tela dela, do jeito que está lá. A conta é uma só
  (`paredesSemAZona`), para o recorte (`zonaComoChao.ts`) e para o juiz do passo (`mapaDoPasso`): regra nova de parede na zona
  entra aqui, nunca num dos dois. O canto do contorno cortado sai só das arestas do lado de fora (`cantoDeFora`, `recorteNaZona.ts`). A parede da camada escondida sai antes (`semParedesDaCamadaEscondida`), só nos mapas em que a
  vista dela também passa por ali. A zona aberta só a uma jogadora sai antes, por `semAsZonasAbertasA` (`salaSecreta.ts`). A
  pergunta do mestre que não é um passo (soltar o item, a mão no canhão, na colheita, na grade e no timão, descer, chegar) usa
  o `mapa` de `chaoDaChegada` (`chegadaDela.ts`), que tira também a da sala secreta fechada: "tem uma parede" onde ela vê chão
  conta a sala. A ficha com o centro bem em cima da linha sai dela para os dois lados (`semAParedeSobEla`). Provas:
  `net/hostSession.abismoNaZona.test.ts` e `net/hostSession.casaEMaoNaTelaDela.test.ts`.
- `comodoNaBeira.ts` (27/12/2026): a parede em cima da BEIRA da zona, de Sala ou solta, trecho por trecho. A que só fecha o
  escondido sai; a que também é parede de um lugar que ela vê fica, com a cara da vizinha se era da Sala que saiu. Pergunta aos
  espaços que as paredes fecham, porque o dono faz cômodos sem Sala. `pointInRing` conta só o norte e o oeste como dentro: não
  decida a beira por ele. A conta é cara (o mapa inteiro) e fica guardada por lista de paredes: não a chame fora de `reguaDasParedes`.
- `salasForaDaZona.ts`, `cortesDaZona.ts` e `paredeParaJogador.ts` (27/12/2026): as Salas sem a zona, os cortes guardados por
  lista e a parede no fio; módulos à parte porque o juiz do passo também os usa, e pelo `zonaComoChao.ts` fecharia um ciclo.
- `chaoConhecido.ts` (27/12/2026): a peça de chão que ela nunca viu não vai, nem lisa. Vai a que a borda da visão, ou da
  lembrança, raspou por dentro. O buraco (`subtract`) de cena bloqueada segura o olhar na beira dele: encostar nela já conta,
  menos onde há uma parede entre os dois. O céu das nuvens dela é o retângulo do mapa (`ceuDasNuvensDoRecorte`, 31/12/2026): não depende do chão.
- `recorteNaZona.ts`: a forma que só ENTRA na zona oculta (o corredor, o nicho) cortada na borda dela; quem chama é o
  `zonaComoChao.ts` e o mapa de papel (`roomOutlineOutsideZones`).
- `espacoFechado.ts` (28/12/2026): `espacosFechados`, a coluna ou o cômodo murado de onde não se sai: nem porta, nem pino de viagem,
  nem escada para outro piso. Só `chaoDaChegada` a chama, para ninguém ser posta dentro de um que a zona oculta esconde.
- `idOpaco.ts`: o id sem origem que o jogador recebe quando o de verdade contaria um segredo (ilha do chão cortado, luz de item).
  O da luz sem dona (`idDaLuzSemDona`) ainda é o mesmo a sessão toda: a porta de saída (`net/apelidosDoVulto.ts`) o troca.
- `listasVazias.ts`: as listas vazias que o recorte usa no lugar das do mapa.
- `genteParaJogador.ts` (R0.2a da rotina de NPC): a gente de fundo que a jogadora vê agora, como a lista compacta
  `[n, x, y, ang, aparência]` (posição em 1/16 de casa, ângulo em 1/64 de volta), sempre inteira e já filtrada. Pura,
  fora do `filterMapForPlayer`: recebe a gente da cena, o mapa do piso dela e a vista já recortada (`vision`, `roofs`,
  `closedSecretRooms`). Nunca vai figurante em sala secreta fechada, sob teto, em zona oculta ativa não revelada a
  ela (a célula do pincel de revelar vale), em sala de camada apagada, fora da visão ou de outra cena; nem o id
  verdadeiro, nem o total. O `n` é sorteado por aparição e por jogadora: quem sai da vista perde o número, e o
  número morto não volta logo (`aposentados`). Quem chama é `net/vidaNoHost.ts`; a prova é
  `net/hostSession.vidaSecreta.test.ts` (no molde do `zonaOculta.test.ts`). Desde a Cidade viva (C4, 18/12/2026) devolve
  também `sentados`: os números, em ordem, dos figurantes À VISTA dela sentados (`sentadoEm.fase === 'sentado'`); o
  assento nunca sai daqui.
- `vidaParaJogador.ts` (R0.3): o resto da `vida` que vai à jogadora, com o mesmo ponto à vista do
- `furtividadeParaJogador.ts` (23/12/2026): a furtividade da ficha dela sem o guarda que ela não vê (ficha secreta, zona oculta, raio, teto), pela mesma régua dos cones: medidor, "Te viram", borda e "te alcançou". Presa, ela lê só que foi presa. Quem chama é o `net/vidaNoHost.ts`, em toda tela.
  `genteParaJogador` (`pontoAVistaDela`: visão, menos teto, sala secreta fechada e zona oculta não revelada).
  - **A geometria dela (auditoria de 14/12):** o cone e a onda são REFEITOS sobre o mapa do recorte dela
    (`vista.map`: as paredes que ela conhece, sem o que mora na zona oculta, porta secreta como parede) e cortados só
    pela visão e pelo teto (`noChaoQueElaVe`). Nunca use o cone ou a onda do mestre nem corte na borda da zona ou da
    sala secreta: os dois desenhariam a forma delas (a zona oculta é chão, 0.6.39).
  - Cone: só da ficha que está no recorte dela, no piso dela e com o olho à vista; o arco sai do `watchConePolygon`
    com o ângulo do mestre (`ConeDaFicha.ang`), e cada raio para no primeiro ponto (a cada meia casa) que ela não vê.
    Em 1/16 de casa, em ordem de posição.
  - Marca "?"/"!": só sobre a ficha que ela vê.
  - R3.3, a causa da marca (`MarcaDaVida.causa`, `causaQueElaVe`): a do barulho só vai a quem ouviu (`ouviram`, os playerIds; `EntradaDaVidaParaJogador.jogador` vem de `net/vidaNoHost.ts`); a da ficha (o guarda estranhou), só a quem vê essa ficha; a do mestre, a ninguém; sem causa (o tiro do R0.3), como antes. A onda presa na sala secreta (`presaEm`) é refeita presa nela, e com os custos do som da Cena (`vidaDaCena.som`). Prova: o bloco R3 do `net/hostSession.vidaSecreta.test.ts`.
  - Onda do barulho: só do piso dela, nunca a que nasce em sala secreta fechada ou em zona oculta não revelada
    (`lugarEscondidoDela`), nem a que nasce debaixo de copa que esconde e está fechada para ela (`sobCopaQueEsconde`,
    item 20); esta volta a ser tentada enquanto está no ar, se a copa abre.
    Só as casas que ela vê, numa caixa cortada nelas, com o custo contado da primeira casa
    que ela vê (a menor fica 0) e, no lugar do alcance, o maior custo mais 1. Cada onda vai uma vez
    (`ondaJaMandada`; quem lembra é `net/vidaNoHost.ts`). A página anima sozinha.
  - Prova: os casos do cone e da marca em `net/hostSession.vidaSecreta.test.ts` e o bloco "depois da auditoria do
    R0.3" (a mesa com a tenda e a mesma sem ela dão a ela o mesmo cone e a mesma onda; piso; origem escondida;
    custo relativo).

- `rastrosParaJogador.ts` (RASTROS, 16/12/2026): as marcas no chão que a jogadora vê agora, pelo mesmo `pontoAVistaDela` da vida (visão, menos teto, sala secreta fechada e zona oculta não revelada a ela), em cima do mapa do piso dela. Quem chama é `net/rastrosNoHost.ts`; a prova é `net/hostSession.rastrosSecretos.test.ts`. Com "A copa esconde quem está embaixo" (item 20), a marca debaixo de copa fechada para ela também não vai, de quem quer que seja (a marca não diz de quem é); prova: `net/hostSession.copaQueEsconde.test.ts`.

- `visaoNoFio.ts` (R0.3, envio menor): a `vision` da tela inteira e do `patch` sai em pixel inteiro do mundo, sem
  o ponto repetido (`comAVisaoNoFio`). Só no fio: quem chama é `net/ponte/saidaNaPonte.ts`, depois do espelho das
  janelas; a sessão, o recorte e os patches seguem com a visão exata, e a visão vai sempre inteira, sem erro somado.

## As fases de `recorteDoGrupo`

`recorteDoGrupo` (no fogFilter.ts) chama as fases em ordem. Cada fase é uma
`export function faseX(ctx: { ... })`: o `ctx` traz só o que ela usa, tipado
por `ReturnType<typeof faseAnterior>['nome']`, e ela devolve o que as próximas
usam. O corpo é o código de antes, sem mudança.

- `faseDasCamadasEDosOlhos.ts`: camada de cada item, raio por ficha, cegas, noite, fichas que são olhos. Quem vai no
  túnel do trem não é olho do chão: a volta dela sai à parte (`PlayerMapView.noTunel`), quem vai com ela chega inteira
  (`comigoNoTunel`) e a tela da mesa não a mostra.
- `faseDasZonasOcultas.ts`: zonas ativas para este jogador. Com alguma, o `recorteDoGrupo` troca o mapa pelo de
  `mapaSemOQueMoraNaZona`, e as fases seguintes não perguntam mais pela zona: só sobra o pincel de revelar (na fase das
  paredes) e o abismo e o barranco (no pacote).
- `faseDasSalasSecretas.ts`: salas secretas abertas e fechadas, sub-salas, raio de cada ficha.
- `faseDasParedesTetosEVisao.ts`: paredes conhecidas, tetos, vislumbres, pincel, escuridão, visão,
  espiar pela porta e as paredes que saem. Uma fase só porque `inRoomHiddenFromPlayer` (no começo)
  chama `roofHides` (no fim): partir ali poria as duas em escopos diferentes.
- `faseDosComodos.ts`: o que está à vista agora, cômodos conhecidos e lembrados, conhecido fora do escondido. A casa dividida (`Region.planta`) nunca é cômodo lembrado, com a chave ligada ou não (`regiaoSaiInteira`, `lib/roomOps.ts`): ela é uma sala só, e inteira levava o quarto trancado. Prova: `net/hostSession.comodoDaPlanta.test.ts`.
  - O conhecido que vai para a água e os traços de pincel é um `Conhecido` (`lib/conhecidoPorCaixa.ts`, 0.6.39): leva a
    recusa por caixa (`talvezNaCaixa`), e o pedaço longe de tudo sai sem pergunta ponto a ponto. **Fonte nova de
    conhecido em `conhecidoForaDoEscondido` entra também em `talvezNaCaixa`**, senão o jogador perde água e traço que vê.
- `faseDaMemoria.ts`: marcadores, linhas, escadas, desenhos, Salas, paredes, portas e chão (vistos ou lembrados).
- `faseDasFichasELuzes.ts`: fichas que saem (vistas, sombras, ondas dos cegos, marcas do guarda), escadas e luzes.
  - A COPA QUE ESCONDE (item 20, `coberturas.copa.esconde`): a ficha do mestre com o corpo inteiro debaixo de copa
    fechada PARA ELA não sai, nem a tocha presa nela. No escuro, essa tocha também não clareia
    (`faseDasParedesTetosEVisao.ts`): a roda de luz diria o lugar. Nunca vale para ficha de jogador nem para a TV da mesa
    (sem `playerId`). A regra é `copaFechadaPara` (`regras/copas.ts`); o toque e o selo da página usam a
    `folhagemFechadaPara`, que vale com a copa ligada mesmo sem esconder fichas. Teste: `fogFilter.copaQueEsconde.test.ts`.
  - A luz com CONE (`luzAVista`, item 11, 22/12/2026): no escuro o centro dela é a ponta do claro, em cima da borda da
    visão. Ela vai no pacote pelo centro, como sempre, ou por um ponto 8 px à frente, só se o lugar dela não é escondido
    e nenhuma parede de verdade separa os dois. Prova: `coneNoEscuro.test.ts` (quem está atrás do cone e o farolete
    atrás da parede não saem no fio).
- `faseDosObjetosEPinos.ts`: objetos, construções, papéis e pinos que saem; o que o mestre guarda.
- `faseDoPacote.ts`: o objeto `filtered`, o mapa que vai para o jogador.
  - A água recebe os objetos do `mapaInteiro` (14/12): as comportas fechadas secam o rio (`RecorteDaAgua.seco`, `lib/agua/comporta.ts`), inclusive a secreta e a da zona oculta (o rio seco é o mundo). A comporta escondida nunca sai, e o `cortaAgua` não está na lista branca do objeto (`pecasParaJogador.ts`).

Antes de cortar uma fase nova, procure referência adiante (um fecho que chama
um nome declarado mais abaixo): as duas pontas têm de ficar na mesma fase.

## O que ainda mora no fogFilter.ts

`filterMapForPlayer`, `filterMapForGroup`, `filterWorldMapForGroup`,
`vistaDeOutroPiso`, `filterFloorMemory`, `planOfWholeMap`, `espiadaPeloPino`,
`filterMapForHost` e `recorteDoGrupo`, que agora chama as fases acima e faz o
fim do recorte (perigos, texturas, neblina, camadas, visão enviada, plano).
Os contextos das fases são largos (até ~70 nomes): uma melhora possível é
agrupar o que cada fase devolve num objeto com nome, em vez de nomes soltos.
- O MORADOR no recorte (26/12/2026, `genteParaJogador.ts`): ele não tem área (vai de casa em casa), então vale o piso da jogadora e a Sala onde o ponto cai (a que a camada esconde o esconde); visão, teto, sala secreta e zona são os de todos. A lista para em `GENTE_A_VISTA_MAX` (200), o teto do leitor da página. `deitados`: os números de quem dorme, só entre os da lista. `MapData.moradia` é `fica`.
- A GENTE DA RUA no recorte (B5, 28/12/2026, `genteParaJogador.ts`): a área com `mancha` não tem Sala, então vale o piso da pintura; visão, teto, sala secreta e zona são os de todos. A pintura nunca sai do mestre (`MapData.gente` é `fica`). Prova: `genteDaRuaParaJogador.test.ts`.
- O PINO NOVO no recorte (31/12/2026, `pinoNovoParaJogador.ts`): a lista do que vai é escrita campo a campo. Vão a cara e `naMesa` (como ELA está com ele); a intenção sai trocada por "algo", e a regra, quem vê e o andamento das outras ficam no mestre. O texto e a foto só vão depois que uma ficha dela abriu. Até lá também não vai a marca de loja nem se pega o item (`fechadoPara`, em `regras/pinos/quemVe.ts`; o que se soma ao pino depois do recorte passa por `semALojaDosFechados`). Quem não recebe o pino (`chegaAsFichas`) recebe a mesma mensagem que receberia sem ele. `fiosVistos` só liga pinos que ela abriu e que estão neste recorte.
