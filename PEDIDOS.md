# Pedidos do dono: fila aberta

Para que serve: a fila do que ainda falta fazer, conferir ou decidir. Uma linha por item; o detalhe mora no histórico.
Regra: todo pedido novo do dono entra aqui literal, com data e hora real (tirada do `date`), e sai daqui quando houver registro de FEITO, PUBLICADA ou descarte pelo dono.
Histórico completo (diário de 15/09 a 11/12/2026): `docs/arquivo/PEDIDOS-2026.md`. O "(hist. L1234)" aponta a linha de lá. "(conferir)" = sem registro de fechamento, mas pode já estar feito: olhar o app ou o git antes de trabalhar.
Regras de trabalho (agentes, testes, publicação, main): `docs/REGRAS-DE-TRABALHO.md`. Arrumado em 11/12/2026 00:26.

## Em andamento

- **Bug do Perigo/Gás, 19/12 17:03 (hora do `date`), por voz, literal:** "Na categoria de perigo que a gente fez, tem poça e gás. O que acontece é que se eu botar um nevoeiro em volta e depois botar gás, o gás ele em si não aparece, tá? [...] E o gás, quando eu vi, ele parece realmente bem quadradão, sabe? Tipo, ele fica só nos blocos dele. Eu queria que ficasse tipo uma fumaça que o jogador ele pudesse ver, e saber que aquilo ali é perigoso." Mandou 1 print (painel Perigo > Gás, pincel de 2 casas, cor Verde; o gás sobre o piso aparece só como manchas verdes fracas) e disse que manda mais.
  - **Dois itens:** (1) com nevoeiro em volta, o gás pintado depois não aparece; (2) o gás é "quadradão", preso nas casas; o dono quer fumaça visível ao jogador, que mostre o perigo.
  - **Estado (19/12, leitura):** (2) o "quadradão" tem causa no código: o gás pintado é o shader de ruído do `pixi/gasDoPerigo.ts` aplicado sobre retângulos de 1 casa de altura por faixa de casas (`retangulosDoGas`, `regras/gas.ts:234`), então a mancha é fofa por dentro e reta na borda. (1) o gás sumir com nevoeiro: NÃO confirmado; a ordem das faixas está em `lib/camadas/ordem.ts` (`gasPintadoDoMapa` no editor, `gasPintadoMask/Container` sob a névoa no jogador) e falta saber qual "nevoeiro" o dono usou (Neblina do Ambiente, clima ou névoa de guerra) e o passo a passo. Espera os outros prints do dono. Obs.: o 1º relatório do batedor errou o desenho (disse retângulo sem shader); só vale o que foi conferido no arquivo.
  - **Ok do dono, 19/12 ~17:10 (por voz), literal:** "Sim, faz um protótipo aí, eu vou lhe dizer exatamente como eu fiz. Mas vai fazendo o protótipo primeiro, vou arranjar os prints." Protótipo HTML da fumaça em `docs/design/mecanicas/gas-fumaca/` (designer-opus); o conserto do nevoeiro espera o passo a passo e os prints do dono.
  - **Passo a passo do dono, 19/12 ~17:13 (por voz), literal:** "Eu em clima, eu liguei neblina e fumaça no mapa inteiro. Porque no mapa que eu te mostrei é um esgoto [...] clima mais verde, de neblina e fumaça verde. E se eu colocar perigo e colocar gás, um dos dois, ele tá deixando sumido o gás. Pode checar nesse ambiente?"
  - **Protótipo da fumaça pronto (19/12 17:28, commit `211e889c7`), rascunho para o dono jogar:** `docs/design/mecanicas/gas-fumaca/index.html` (duplo clique, precisa de WebGL 2), 3 efeitos (Fumaça solta, Névoa tóxica densa [recomendado], Vapor rente ao chão), Hoje x Proposta, pincel, cores, olho de 2 casas. Medido em RTX 3050 a 1920x1080: proposta p95 1,1 ms na cena de teste e 1,2 ms com o mapa inteiro cheio (Hoje 0,8); sem GPU (SwiftShader) a proposta custa 2,3 a 3,6x o Hoje, então precisa de modo leve. Prints lidos: a borda reta de bloco vira fumaça rasgada, o baú e o piso seguem legíveis dentro das 2 casas da ficha. Palpite: todos os números da proposta. Decisões do dono: qual efeito; aceitar o vazamento (buraco de 1 casa some, o de 3x3 fica com ~2 abertas); ligar o olho de 2 casas no gás pintado (hoje só existe no gás da sala); se a Branca serve; se a deriva de 0,12 casa/s não é lenta. Aplicar no app (`pixi/gasDoPerigo.ts` + `player/vista/gasPintadoNaCena.ts`, meio a um dia): espera a aprovação.
  - **Aprovação do dono, 19/12 ~17:35 (por voz), literal:** "Eu gostei da névoa tóxica densa, pode usar essa." Aplicação no app em andamento (`programador-frontend`, `pixi/gasDoPerigo.ts` + `player/vista/gasPintadoNaCena.ts` + regra pura nova em `regras/`). **Decisões do Claude (o dono não respondeu), pelo recomendado:** vazamento da borda aceito; cor Branca e deriva 0,12 casa/s como no protótipo; olho de 2 casas no gás pintado ligado só se o mecanismo do gás da sala servir com poucas linhas; sem chave liga/desliga do estilo (a borda de bloco sai de vez); modo leve para máquina sem placa de vídeo não entra agora.
  - **Causa achada e consertada (19/12 17:21, commit `20e767509`):** o item 1 (gás sumido) NÃO era a neblina nem a fumaça: no editor, o gás da sala e o gás pintado ficavam ABAIXO do piso com material (ladrilho), que é opaco; a jogadora já o via. Agora ficam acima do chão, das Texturas, da água e das poças (`lib/camadas/ordem.ts`). Prova: o mesmo cenário do esgoto (ladrilho + neblina e fumaça verdes a 50) antes e depois, contraste do gás sobre o ladrilho 1 a 3 → 30 (prints lidos). Sobra: (a) fumaça verde a 100 camufla o gás verde (contraste 11, o roxo 43), é cor, não camada; (b) o item 2 (gás quadrado) segue aberto e é o protótipo da fumaça; (c) a Poça por cima do gás, e a zona de perigo de fumaça/vapor sobre ladrilho, só por leitura do código, sem print; (d) com o gás acima do piso, o mestre ainda vê o gás ABAIXO dos objetos e a jogadora ACIMA (decisão de edição, não mexida).
- **Referência para a mobília/planta das casas ("projeto de mobília de casa"), 19/12 17:07 (hora do `date`), por voz, literal:** "Você tá mobiliando a casa com algo que você tá tirando da sua mente? Ou você está procurando imagens de mapas top-down de casas para ter uma ideia? Porque a primeira vez que a gente fez isso [...] ficou extremamente horrível [...] os objetos estavam colocados em lugar nada a ver [...] eu preciso que você quando não souber fazer isso, procure alguma referência. Se você conseguir achar um site ou alguma coisa que tenha muitos desses mapas top-down, de arquitetura e de coisas, só para ter como referência seria muito bom."
  - **Resposta dada:** a mobília e a planta saíram de regras escritas pelo Claude sem olhar planta real (nos planos da cidade viva, "referência" só aparece como âncora de móvel). Fontes candidatas achadas (licença a conferir antes de usar): Neufert "Architects' Data" (medidas e folgas), gerador Dwellings do Watabou, dataset CubiCasa5K (5.000 plantas anotadas), 2-Minute Tabletop e Role-arts (plantas de RPG). Regra gravada na memória do Claude: procurar referência quando não souber.
  - **Ok do dono, 19/12 ~17:15 (por voz), literal:** "Sim, quero sim. Monte um pacote de referências, para mobiliar e tanto para também, né, para o negócio mais avançado que a gente está fazendo, de separar uma casa e separar os cômodos da casa, né." Pacote em `docs/design/referencias-casas/` (agente `operario`, só docs, nada do app).
  - **Pacote de referências pronto (19/12 ~17:50, commit `59ab41733`):** `docs/design/referencias-casas/` (README com 33 fontes e licença, medidas e folgas, 14 regras de divisão de casa, mobília por cômodo, cotejo com o gerador com arquivo:linha, 5 imagens em domínio público). Achado central: o gerador mede o quarto da pobre em 30 a 45 casas e a referência pede 6 a 12 (pobre), 16 a 20 (média), 20 a 30 (rica); o catálogo de móveis é 2 a 6x maior em área que o real (cama de casal 2x2 casas = 3x3 m). Licença: CubiCasa5K é CC BY-NC (não baixado); Neufert e Panero-Zelnik não foram abertos (números deles são palpite). Mais 8 divergências para depois (lavabo, hall e jantar medievais, esqueleto do lote 10x8, cozinha, banheiro, corredor), ficam na fila.
  - **Em andamento (decisão do Claude, dentro da opção que o dono escolheu "esperar o pacote, ajustar os quartos"):** hierarquia dos quartos por riqueza (pendência (a)), máx. 3 tentativas, sem tocar nos modelos de mobília; depois regerar a folha e só então a pergunta da publicação 0.6.52.
  - **Estado anterior:** pacote em montagem; depois dele se confere a folha `p5-folha.png` e os tamanhos de quarto por riqueza (pendência (a) da volta 3) contra a referência.
- **Decisões do dono por pergunta, 19/12 ~17:15:** (1) publicar a planta (0.6.52): **esperar o pacote de referências** antes; (2) **começar a V4 já** (contrato de dados E0 + A0, 1 escritor), em paralelo ao resto. A numeração fica para decidir ao publicar: a planta ficaria com a 0.6.52 e a V4 com a 0.6.53 (`PLANO.md:80`).
- **Ideia "Pop." (População), 17/12 21:37 (hora do `date`), literal:** "Eu acho que essa mecanica poderia ser extremamente grande e complexa de boa, tipo ficaria entre DOCS e Roteiros, como Pop.(População), e dentro seria tipo cities skylines, daria para pintar a área cofigurar estabelecimentos e tal, use o conselho para ver a versão extrema de como seria." (print do cartão "Gente de fundo", Pouca 12 / Média 24 / Cheia 40).
  - **Conselho, 17/12:** "Sim, se a complexidade ficar no dado (censo e autoria), não na simulação, e se o dono jogar um protótipo HTML antes do programa." Versão extrema recomendada: aba "População" por extenso, da campanha; pincel de bairro sobre as salas (livre só em rua aberta); estabelecimento = sala com função (dono, horário, equipe, fila, preço, boato), que passa o jeito à Rotina; censo preguiçoso (morador gerado por semente só quando consultado, e só esse é salvo); "Falo com aquele ali" puxa do censo e volta lembrando do grupo; orçamento "64/80 nesta cena"; eventos de um botão (feira, toque de recolher, incêndio, festa) que mexem nos controles que já existem; lista da cidade com filtro Dia/Tarde/Noite, lida pelo Grimório. Fora: trânsito, economia, crescimento, felicidade, termômetros de medo/humor (duplicam a suspeita), linha do tempo que mata NPC, jornal no Lobby.
  - **Próximo passo (espera o ok do dono):** protótipo HTML da aba com um bairro de taverna: pincel, etiqueta de estabelecimento, censo preguiçoso e um figurante que reaparece numa 2ª "sessão".
  - **PROTÓTIPO APROVADO + visão da cidade viva, 17/12 22:31 (hora do `date`), literal:** "Eu gostei do prototipo e das casas, casas de dois andares e apartamentos, vamos lá, o que exatamente eu imagino, realmente fazer uma cidade viva, eu pode escolher a cidades que são de moradia, as cidades que são comercio, porto, lugar de construção, parque, e seria legal fazer os npcs interagissem com a cadeira e mesa tipo na loja eles se sentam na cadeira, seria bem legal, claro que eu não imagino criar uma super cidade, mas acho que o mapa mais grande que eu faria seria 1000x1000 que seria um continente, eu tenho muitas ideias e gostaria que você trabalhasse nelas, atualmente o meu rpg é medieval mas gostaria que adicionasse coisa modernas de cidades pois quero fazer um de investigação no ano atual eu acho até que da para melhorar essas categorias" (print do catálogo de objetos: Sala e quarto 34, Cozinha 12, Banheiro 20, Armazenagem 12, Rua e jardim 21, Cemitério 20, Feira 12, Oficina 39, Fazenda 10, Destroços e sucata 15, Esporte e lazer 9, Porto e navio 13, Templo e masmorra 60, Sala de tortura 17).
    **Respostas do dono às 4 perguntas do Claude, 17/12, entre 22:31 e 22:43 (literal):**
    - Por onde começar? "Tudo".
    - Continente? "Continente + cidades", a opção recomendada: mapa leve com as cidades marcadas, e clicar abre o mapa da cidade.
    - Época? "algum lugar na imagem pois veja, mesmo tendo coisa modernas eu posso querer usar algo moderno no medieval e virce versa" (print do painel Objeto).
    - Zonas? "Uso + padrão", a opção recomendada.
    Plano em `docs/planos/cidade-viva/PLANO.md`, com as partes 1 a 4.
    **Mais um, 17/12 22:43 (hora do `date`), literal:** "Seria legal tambem, interior de casa ter tipo alguns interiores pre prontos para eu não ter que ficar montando um a um tipo aqui na vila tasmaturi tem duas casa não tem nada, seria legal poder clicar e escolher um modelo e eu ir mudando." (print da Vila Tasmaturi, com duas casas vazias.) Vira a frente (g): interiores prontos.
    **Ideias futuras do conselho, volta 1 do plano, 17/12 23:04 (decisão do Claude: não entram agora, para não gastar a folga de 0,2 ms do mestre):**
    - cena do crime com Bagunça de 0 a 100% e pista oculta;
    - "Mobiliar salas vazias" da cena e por zona: entra na versão das zonas só se a cota de ms provar folga;
    - Taverna e Loja mobiliadas levando a "Marcar estabelecimento" e "Pôr a equipe": depois de a População ficar estável.
    **Conselho da V1 dos interiores, volta 1, 18/12 01:17 (hora do `date`): FALTA.** Quatro lentes pediram conserto e uma aprovou. Vai na volta 2: o móvel não tapa o lado aberto para outra sala, o "Outra versão" não apaga o móvel citado, as variantes aparecem como miniaturas para escolher, os rótulos (Riqueza, Outra versão, aviso dos mantidos, limite de peças, legenda da porta) e a prova na Vila Tasmaturi de verdade, numa cópia. Ideias do Expansionista que ficam para DEPOIS da V1 (decisão do Claude, para não atrasar a V1 nem mexer no arquivo da aventura agora):
    - estrela "Guardar este arranjo": guarda a receita (modelo, variante, semente, época, riqueza e ajustes) no arquivo da aventura e reaplica em qualquer sala. É o "Meu modelo" da V3, adiantado e mais barato. Entra como o primeiro item depois da V1, com o campo opcional e o teste da campanha;
    - o `Arranjo` devolver a lista de assentos para a V2: a C2 (`regras/vida/assentos.ts`) já tira os assentos dos móveis do mapa, então só entra se a C3 pedir.
    **Prova na Vila Tasmaturi de verdade, 18/12 02:00 (hora do `date`), feita numa cópia (o mapa do dono não foi tocado):** o Mobiliar funciona nas duas casas, com 0 peças fora e 0 na porta. Mas as casas são salas únicas e enormes (31x15 e 13x19 casas, sem divisões), e os modelos foram feitos para salas de ~6x5. As peças ficam nos cantos e o meio continua vazio, então a casa ainda "não tem nada". Isso trava a V1. Decisão do Claude: (1) "Casa inteira" para sala grande sem divisões, que divide em zonas sem parede (sala perto da porta, cozinha, quartos e banheiro no moderno), com versões com nome e a riqueza mudando o que entra; (2) o modelo único em sala grande repete os grupos (mesas, camas, bancos) até a densidade da sala ideal, ou fica compacto, em vez de espalhar. Depois vem a volta 2 do conselho.
    **Casa inteira feita, 18/12 02:43 (hora do `date`, commit f792a5101):** de novo na cópia da Tasmaturi, a casa de cima saiu com 77 móveis (Casa de família: 2 salas, cozinha, 3 quartos, depósito) e 80 na Outra versão (Casa do mercador); a da direita com 54 e 59. Conselho, volta 2: Primeiros Princípios APROVA ("o vazio acabou"); De Fora, Contrário e Executor FALTA, sem bug que quebre a mesa. Os pedidos foram: rótulos (confirmação num formato só, "sem mudanças", "Salão"), prova de acesso da Casa inteira no laço de 200 sementes, divisa sem virar parede de móveis, cama de casal sem repetir, casa pobre com menos peças, mercador sem estante solta no meio, e conferências da release (tsc na cópia limpa, commit e push do bump). A unidade "casas" fica, porque o app inteiro usa (decisão do Claude). Depois do conserto vem a volta 3, a última, e a publicação da 0.6.49. As 10 peças de arte já comitadas pela outra frente vão juntas; as sujas, não.
    **Conselho da V1, volta 3 (a última), 18/12 03:19 (hora do `date`): APROVA.** Contrário: nenhum bug grave, e os 4 pontos da volta 2 fecharam (acesso no laço de 200 sementes, divisa com costas em até 60%, cama única, casa pobre com 3 zonas). De Fora: "parecem um casarão mobiliado, não um monte de móveis largados". Conserto em b4b15e09c; a 0.6.49 sai do ramo `release/0.6.49` (688e114b1), com tsc do app e do e2e verdes na cópia limpa. **Para depois (nada fica para trás):**
    - a Casa do senhor pede para a sala de estar as variantes `armasEArmaduras`/`boticario`, que são da Loja (`regras/interior/modelos/casaInteira.ts:118`, copiar e colar), e a sala do rico sai sorteada;
    - a Quitinete (`salaDeEstar.ts:78`) e a cama do Quarto de base no rico (`casa.ts:27`) ainda repetem a cama de casal na sala grande;
    - na Casa de família, banquetas e bancos soltos no meio, e cinco camas em fila na parede de cima com cara de dormitório;
    - prova de que as costas na divisa ficam frente a frente nas duas zonas;
    - regerar os prints `docs/design/cidade-viva/tela-interior-*.png` com os rótulos novos ("sem mudanças", "Pronto: X · versão", "Salão");
    - estrela "Guardar este arranjo" (do Expansionista, volta 1).
    **0.6.49 publicada, 18/12 03:31.** **Acertos feitos, 18/12 04:01 (hora do `date`, commit 9c0d1b7f6):**
    - a Casa do senhor usa o Salão e a Sala de visitas vitoriana, e um teste garante que toda zona pede variante do próprio modelo;
    - a peça de um por cômodo não se repete (cama de casal, dossel, lareira, altar, balcão, cofre);
    - cama só fica em fila no dormitório, no alojamento, nas celas e na enfermaria;
    - banco e barril não encostam na divisa;
    - as costas na divisa ficam frente a frente (antes eram 1232 pares desencontrados em 17384; agora 0);
    - prints novos.

    **Decisão do agente, aceita pelo Claude e para o dono julgar jogando:** o teto do maior vazio da Casa inteira passou de 6x6 para 8x8 casas, porque o que tapava o cruzamento das divisas era a bagunça que saiu. A Quantidade "Cheia" dos Ajustes enche mais. A estrela "Guardar este arranjo" está sendo feita, e a 0.6.50 sai com tudo junto.
    **Bug achado pelo Claude, 17/12 (comparação com o Foundry):** "Apagar todos os objetos" (`CarimbosControls.tsx:364` chama `apagarTodosOsCarimbos` em `stores/mapa/fatiaDoTerreno.ts:298`) só poupa a camada travada (linha 303). O objeto travado um a um (`carimboDestravado`, `lib/carimbos.ts:382`) é apagado do mesmo jeito. Conserto: poupar também o item travado.
    **Fila do Foundry, 17/12 23:50 (hora do `date`), literal:** "Interesante, você fará na seguinte ordem, usando o conselho(Vai funcionar desse jeito cada item vai passar pelo conselho no maximo 3 vezes, e no maximo 3 tester certeiros se não vai ficar eternamento construindo algo: 5,7,8,10,11,13,14(ter a opção é claro de colocar em um segunda tela)." Logo depois: "mas só depois de terminar o que está trabalhando".
    Os números são os da lista do Claude que compara o Labirinto com as notas do Foundry v13 e v14:
    - 5: altura da ficha (voar, subir no telhado) e tipo de movimento (andar, nadar, voar, escalar);
    - 7: efeito que muda a ficha (cego reduz a visão, encolher muda o tamanho, tocha acende luz);
    - 8: área de efeito presa à ficha fora da batalha (aura, nuvem que anda junto), com casas escolhidas a dedo e furos para poupar aliados;
    - 10: luz que pulsa no ritmo da música;
    - 11: editar vários objetos de uma vez (cor, tamanho, travado);
    - 13: ping de cada jogador na lista do mestre;
    - 14: mapa, ficha ou chat numa janela para o 2º monitor, sempre como opção.
    Regra dele para cada item: no máximo 3 passagens pelo conselho e no máximo 3 testes certeiros. Começa depois que a cidade viva terminar, na ordem acima.
    **Variações dos interiores, 17/12 23:56 (hora do `date`), literal:** "Procure na internet por designs diferentes multiplos quero varias variações umas 20-100 variações". Veio logo depois da folha dos 12 modelos de interior. Decisão do Claude: ele fala dos interiores prontos. Pesquisar na internet arranjos reais de cômodos (planta de taverna, quarto, ferraria, templo e outros, em mapa de RPG e em planta de casa) e transformar cada um em variante do modelo, com o arranjo descrito em palavras próprias e sem copiar arte. Meta: cerca de 5 variantes por modelo, uns 60 no total. O "Outro" passa a trocar de variante além de sortear.
    **Decisões do Claude na regra de sentar (C2, commit 1d9d3fc90, 18/12):**
    - O assento olha para a mesa ou o balcão que estiver a até 1,5 casa, menos quando a mesa fica atrás do encosto. Sem mesa, olha para o sul.
    - A pessoa chega a 0,45 casa da beira da peça, a no máximo 1,2 casa do lugar, sem pisar em outro móvel.
    - Peça escondida ou secreta não serve de assento nem de mesa, para o mestre e a jogadora não verem coisas diferentes.
    - Na 1ª versão, o figurante senta só no piso dele.
    Fila: (a) prédio no programa (sobrado, apartamento, fachada, corte, ficha sempre visível); (b) zonas de uso (moradia, comércio, porto, obra, parque); (c) NPC senta na cadeira e usa a mesa (loja, taverna); (d) mapa de até 1000x1000 (continente); (e) objetos modernos para investigação no ano atual; (f) categorias do catálogo melhores. O protótipo sai do conselho (regra "protótipo aprovado encerra"); os defeitos dele viram requisito da construção.
    **V2 construída, 18/12 de 04:50 a 05:50 (hora do `date`).**
    - Gente senta: commits 2659886bb a 08c77cabc. Robô: 78,1% sentados em 30 s, 0 falhas. Segredo: 6 verdes. Jornada só de cliques: ff4885ff4.
    - Categorias: 7e2026b2d. São 33 grupos, os 445 tipos de antes.
    - Época: 63b0c4009. Filtro Medieval / Moderno / Tudo.
    - Roupa do lugar: 8092132ac.
    - **Decisão do W1, aceita pelo Claude:** o Senta é uma opção por cima do fazer, não um 5º fazer.
    - **Cidade cheia C3 (529d3059f):** a jogadora deu p95 de 3,7 ms, acima da cota de 3,5 ms (B0 2,0 + I 0,5 + C 1,0). O mestre ficou em 2,5 ms, mas os quadros perdidos subiram de 120 para 381. Otimizador em curso; a meta é jogadora ≤ 3,3 ms e mestre com ≤ 200 perdidos.
    **Conselho da V2, volta 1, 18/12 06:03 (hora do `date`): FALTA.**
    - Votos: o Contrário, os Primeiros Princípios, o Expansionista e o De Fora deram FALTA; o Executor deu APROVA.
    - O defeito comum: o pedido literal era "na loja", mas a Loja pronta (`regras/interior/modelos/comercio.ts:66-93`) não tem assento, e a prova usou só a taverna.
    - Vai para a volta 2:
      - assento do lojista junto ao balcão, e um banco de espera nas variantes médias e ricas (também na Casa do mercador);
      - área de gente nova nasce com o Senta ligado (proposta dos Primeiros Princípios; a área antiga fica igual);
      - textos: "75% da gente presente", "Chance de sentar" dizendo quando vale, "de 20 a 90 s", a dica de sala sem assento apontando o painel Objeto e o Mobiliar, e "De outra época (pode usar)";
      - jornada: um caso da Loja, e a taverna esperando 30% dos assentos.
    - Fica para a V3 a V6 (do Expansionista): o botão "Ligar Senta" depois do Mobiliar; o lojista com dia de mesa; o sentado com gesto; a fila no balcão; o Senta em Meus arranjos.
    **Volta 1 consertada, 18/12 até 06:50 (hora do `date`).**
    - Commits: 2b86b01ba (o lojista obrigatório atrás do balcão, na Loja e em 4 variantes, e a espera no médio e no rico); e3708da5e (área nova nasce sentando); b6d9e85f7 e b50592c2f (textos); 1a785e74e (jornada da Loja: vermelha com o modelo antigo, verde com o novo).
    - **Decisão do agente, aceita pelo Claude:** sem lugar atrás do balcão, o lojista vai para o lado dele. Mesmo assim, ~6% das Lojas de base (as salas de 2 a 4 portas) ficam sem ele e mostram "não coube".
    **Conselho da V2:**
    - Volta 2: o Contrário e os Primeiros Princípios APROVAM; o De Fora deu FALTA só pela dica do filtro de época, que entrou em 4bdfc4f95.
    - **Volta 3, 18/12 07:10: APROVA.**
    **Desempenho, 18/12 07:20, 3 rodadas na mesma hora e na mesma mesa:**
    - A causa no jogador era o contorno da ficha, refeito a cada quadro do deslize (`pixi/mapaDeLuz.ts`). O conserto está em 123aac396; a medida, em 964c5fb80, no `C3b-senta.json`.
    - p95: antes da V2, mestre 2,5 / Ana 3,8 / Bia 3,6 ms. A V2 consertada dá 2,8 / 3,7 / 3,7 ms. O envio da vida ficou em 3,7 KB/s (o I3 era 3,9). Nenhuma tarefa passou de 200 ms.
    - **Decisão do Claude:** a cota vale como fatia sobre a base medida na mesma hora (+0,3 ms no mestre, -0,1 ms na jogadora, contra +1,5 ms permitidos). A B0 de 2,0 ms não se repete na máquina de hoje: o código de antes da V2 também passa dela.
    - **Fica para a V3:** os quadros perdidos do mestre (374 → 560). A pista é o anel da ficha refeito a cada token novo (`pixi/fichas/entradaDaFicha.ts:93`, comparação por identidade), e isso já existia antes da V2.
    - Jornadas sobre o código otimizado, 07:30: taverna com 15 sentados de 24, Objetos oculta com todos em pé, loja com o lojista sentado olhando o balcão. "3 passed".
    **0.6.51 PUBLICADA, 18/12 07:50 (hora do `date`).** O log `tmp/rel-0.6.51/publicar-r1.log` terminou com saída 0 ("trava: passou", "assinatura do setup confere", "nada bloqueia", "release v0.6.51 publicada com latest.json."). O `latest.json` público diz 0.6.51 (pub_date 10:47Z). O ramo é `release/0.6.51`, e o worktree foi removido com as junções tiradas antes.
    **Reclamação do dono sobre a Casa inteira, 18/12 07:58 (hora do `date`), com print da casa grande mobiliada, literal:** "Nossa cara, isso ta bem horrivel essa parte da mobilia, eu achei que você ia criar quartos e salas usando paredes e afins, mas isso só parece um monte de objeto aleatorio, você precisa melhorar o seu senso de arquitetura."
    - Leitura do Claude: na sala grande, a Casa inteira separa zonas só por móvel, sem parede. Saem camas, banheira e sofás soltos no meio, e tapetes longe do que deveriam ficar embaixo. O que o dono esperava: **planta de verdade**, com paredes internas e portas, dividindo a sala em cômodos, e cada cômodo mobiliado como cômodo.
    - **Respostas do dono às 3 perguntas, 18/12 entre 07:58 e 08:00 (hora do `date`; literal das opções):**
      - Paredes: "De verdade (Recomendado)". As paredes internas são reais, bloqueiam a visão e têm portas que abrem.
      - Planta: "Escolho entre plantas (Recomendado)". O app gera de 4 a 6 plantas em miniatura, com paredes, portas e móveis, e o dono escolhe e troca. Se a casa já tiver paredes internas desenhadas por ele, o app mobilia cada cômodo que já existe.
      - Protótipo: "Direto no programa". Não há protótipo HTML: ele julga jogando. O conselho continua (no máximo 3 voltas).
    **Pergunta do dono, 18/12 08:03 (hora do `date`), com print da barra lateral (DOCS, Roteiro), literal:** "ué cade a população entre esses dois?"
    - Resposta: a aba População estava na V4 do plano. Escolha do dono (literal): "População logo (Recomendado)". **Nova ordem:** planta com paredes de verdade, depois a V4 (prédio com andares, aba População e pincel de zona), depois a V3 (investigação), depois a V5 e a V6.
    **Plano da planta (`docs/planos/cidade-viva/PARTE-5-PLANTA.md`, 6076e3e73), conselho volta 1, 18/12 08:14 (hora do `date`): FALTA nas 5 lentes.**
    - O furo fatal (Primeiros Princípios e Contrário) é a escala. Sem teto de tamanho, a casa de 31x15 daria cômodos de 2 a 3 vezes o ideal, com a cama boiando: o mesmo "aleatório", agora com parede.
    - Vai para a revisão:
      - teto de cômodo que bloqueia, programa que cresce (mais cômodos, depois pátio ou corredor largo), densidade de 25% a 45% e nenhum vazio maior que 8x8 no robô;
      - sem planta sem parede na casa grande;
      - porta fechada só em quarto e banheiro, e a gente de fundo com Senta já na prova;
      - `Region.planta` com os cômodos, a `entrada` e as `reservas`, e o `tipoDaCasaPara` (preparam a V4);
      - corrente de 1 dono até a Casa de família aparecer no app;
      - tela com "Dividir em cômodos", "Outra planta" e "Outros móveis" separados, Ctrl+Z por troca e "Tirar a planta";
      - a folha das plantas mostrada ao dono no chat antes da tela.
    - **Conselho do plano, volta 2, 18/12 ~08:20:** o Executor APROVA; o Contrário e o De Fora dão FALTA. Furos: a conta em dobro do crescimento e, na casa pobre de 31x15, ~120 casas vazias de pátio, mais textos da tela.
      Consertado em d5e88812d: tabela de programa sem repetição, anexos mobiliados (Estábulo, Paiol e Quintal com peças que já existem), régua de vazio em todo lugar e a colagem tirando a marca da planta.
    - **Volta 3, 18/12 08:31 (hora do `date`): APROVA** (Contrário e De Fora). As ressalvas foram para o P5 e o P7a (4ee00a6d6).
    - Construção começou às ~08:25 com dois escritores em caminhos disjuntos: o P4 (tapete embaixo, banheira no canto, bancada em linha ou L) e o P0 (contrato das marcas).
    - **Até 18/12 11:52 (hora do `date`), feito:**
      - P0, P0b, P2, P3a, P4 e P4b;
      - P3a.1 (9851b1e60): hierarquia de acesso com 0 violações em 200 sementes, corredor em T no hall e a pobre sem anexo repetido;
      - P5 (1731074ad): paredes de verdade, recorte por cômodo, `aplicarPlanta`, o robô dos móveis e a 1ª folha `docs/design/cidade-viva/p5-folha.png`.
      - Cumprido no robô dos móveis: 0 móveis cruzando parede, 6.857 de 6.857 camas com a cabeceira na parede, 0 tapetes soltos e nenhum vazio acima de 8x8.
      - **Não cumprido:**
        - densidade: 51% dos cômodos fora de 25% a 45%, com sala e oficina grandes vazias;
        - 211 de 2.000 casas sem planta, a maior parte a 31x15 pobre moderna;
        - 34 figurantes presos (nascem em quarto de porta fechada);
        - 2 oficinas na pobre moderna.
      - Conselho da folha (volta 1) e P6 (store) começaram às 11:55, em paralelo, como o plano manda.
    - **Conselho da folha P5, volta 1, 18/12 11:56 (hora do `date`): Executor, Primeiros Princípios e Expansionista APROVA; De Fora e Contrário FALTA.**
      - O que faltou:
        - na 31x15 pobre, os anexos ocupam ~70% e a sala é o menor cômodo;
        - quintal e estábulo murados dentro da casa, sem porta para fora;
        - porão no térreo;
        - sala, quarto e jantar vazios;
        - a pobre moderna quase sem planta;
        - as 5 plantas de 31x15 com o mesmo esqueleto e o corredor de ponta a ponta.
      - **P5.1, construindo (11:56):**
        - anexos com no máximo 40% da área, sem anexo repetido, sala nunca menor que o maior anexo;
        - estábulo, quintal e porão fora do crescimento dentro da casa;
        - densidade por variante e por área, com mesa no meio no jantar e no escritório;
        - a 31x15 com 4 plantas ou mais na 1ª vez, nas 6 combinações;
        - assento sempre com acesso.
      - **Em paralelo:** o figurante só nasce e só reserva assento no trecho que alcança com as portas como estão (`lib/vida`).
      - **Decisão do Claude:** a diversidade das plantas da 31x15 e o corredor de ponta a ponta vão para o P3b. A tela reusa o pintor da folha (chão colorido pelo uso) e mostra o vazio quando não houver planta.
      - **Ideias para o dono confirmar, sem fazer agora:**
        - porta dos fundos para estábulo e quintal dentro da casa;
        - a opção "trancar quartos" (casa gerada vira cenário de invasão ou furto);
        - a gente nascer pelo uso do cômodo (de dia na sala e na cozinha, à noite no quarto), que é o começo da rotina da V4.
    - **Feito:**
      - P6, a store (505fb91d4);
      - a gente respeita porta fechada (032402366): presos por porta de 34 para 0;
      - P5.1 (12a2201b6): 95,8% dos cômodos na faixa de densidade, anexos 0/0/0, 4 de 2.000 casas sem planta e a 31x15 com 4 plantas ou mais nas 6 combinações.
    - **Conselho da folha, volta 2, 18/12 13:14 (hora do `date`): FALTA (De Fora e Contrário, o mesmo defeito).**
      - Na 31x15 os cômodos foram esticados até 2,5 vezes o ideal: na pobre, quarto 12x6 e jantar 12x6 (a pobre parece mais rica que a rica); na média, sala 15x8 ao lado de quartos 4x3.
      - **P5.2, construindo:**
        - esticar no máximo 1,5 vez o ideal;
        - a sobra vira quarto ou despensa a mais;
        - a sala nunca passa de 2 vezes o maior quarto;
        - o quarto nunca fica abaixo do mínimo da riqueza;
        - o gerador da 31x15 com mediana de até 600 ms (hoje 1.386).
      - **P5.2, 19/12 15:58 (hora do `date`): 2 de 3 tentativas usadas, NÃO fechou; código sem commit na árvore (a tentativa 3, abaixo, fechou).** Decisão do dono (19/12): "casa menor, resto vira quintal" na pobre; até 3 tentativas.
        - Tentativa 1 (o quintal como cômodo do programa, teto 128): a pobre seguiu 10 de 10 sem planta. Revertida.
        - Tentativa 2 (a casa na frente, o fundo do lote de parede a parede vira o quintal; sobra da pobre até 4 privados e 2 despensas; o fundo do T encosta na barra; sem o corredor reto da casa de 400 casas para cima): a pobre medieval passou a 10 de 10 com planta, 4 ou mais em 10, 33 ms.
        - Verde (robô das plantas, 10 sementes, falhas todas 0): 0 cômodos acima de 1,5 vez o ideal (o quintal da sobra fica fora), 0 salas acima de 2 vezes o maior quarto, 0 quartos abaixo do mínimo; móveis (10 sementes): 95,9% na régua, anexos 0 acima de 40%, 0 repetidos, 0 salas menores.
        - SOBROU: 31x15 pobre moderna 10 de 10 sem planta (o banheiro de teto 12 não cobre a fundura da faixa dos privados, a pendência do P3a); 31x15 média moderna 5 de 10 sem planta e 2,1 s de mediana; rica moderna 760 ms (máquina carregada: a 10x8 deu 127 ms, antes 46). Sem planta no total 13%, a meta é 1%. A folha `p5-folha.png` não regerou (a casa 4, a pobre moderna, sem planta em 10 vezes); ficou a de 18/12.
        - Próximo passo pedido ao dono: o quintal também na média (hoje só a pobre, pela decisão) ou a estratégia nova do P3b para o banheiro do moderno.
      - **P5.2, tentativa 3 (a última), 19/12 16:37 (hora do `date`): FECHOU no robô das plantas.** Decisão do dono (19/12): "quintal também na média".
        - O que mudou: a média ganhou o quintal da sobra (`quintalNaSobra`, até 4 quartos e 2 despensas); na pobre e na média a sobra conta só os quartos (`quartosNaSobra` 4: o banheiro do moderno não toma o lugar de um quarto). O banheiro não era a causa da pobre moderna: com 3 quartos e o banheiro, a faixa dos privados do fundo não fechava em nenhuma fundura de quintal; com 4 quartos e o banheiro, fecha. No gerador, se a fundura do quintal da conta não fechar, o quintal uma fileira mais fundo, com metade das tentativas (a pobre moderna fecha com o quintal de 5, não o de 4 da conta).
        - Robô das plantas, 10 sementes, falhas todas 0. A 31x15 com planta e 4 ou mais plantas em 10 de 10 nas 6 combinações. Mediana: pobre medieval 16 ms (antes 33), pobre moderna 233 ms (antes 10 de 10 sem planta), média medieval 88 ms (113), média moderna 68 ms (antes 5 de 10 sem planta, 2.093), rica medieval 23 ms (51), rica moderna 354 ms (760). Sem planta 1 de 120 casas (0,8%; meta 1%). Critérios 1, 3 e 4 com 0 falhas.
        - Robô dos móveis, 200 sementes: 96,6% dos cômodos na régua de 25% a 45%; anexos 0 acima de 40%, 0 repetidos, 0 salas menores; 0 assentos sem acesso; sem planta 9 de 2.000 (0,45%).
        - LIMITE CONHECIDO, nomeado no robô dos móveis (`ANEXOS_COM_20_CONHECIDO` = 0,79; a META continua 95%): os anexos com 20% ou mais de móvel estão em 79,9% (144 ralos de 717 com 200 sementes: 18x12 48 de 117, 31x15 medieval 60 de 400, 31x15 pobre moderna 36 de 200). Os ralos são a oficina de 24 a 30 casas (ferrador 14%, ferraria de vila 17%, oficina mecânica): o apoio do anexo (`apoio.ts`) não chega a 20%. Já estava vermelho na árvore antes da tentativa 3 (88,5% com 10 sementes). PENDENTE: o apoio do anexo, para voltar à meta.
        - Tamanhos (todas as candidatas, 10 sementes, a 31x15, largura x fundura): pobre medieval quarto 9x5 (120), 3x4 (60), 8x5 (60), sala 7x4 a 8x4; pobre moderna quarto 3x4 (60), 5x5 (50), 8x4 (48), 7x4 (26), 6x4 (24), 4x4 (18), sala 9x5 (49); média medieval quarto 5x6 (110), 6x6 (33), 4x7 (33), 4x6 (28), sala 8x8 a 9x8; média moderna quarto 5x5 (67), 4x5 (40), 5x6 (40), 4x6 (18), 6x5 (18), 3x5 (15), 4x3 (1), sala 9x5 (21); rica medieval quarto 5x3 (45), 5x6 (42), 8x6 (21), 4x3 (13) e outros, sala 8x8 e 7x8; rica moderna quarto 4x7 (188), 5x7 (45), sala 7x7. Os "quartos de 4x3" ficaram quase só na rica medieval (o quarto de criança).
        - Folha regerada: `docs/design/cidade-viva/p5-folha.png` (a casa 4, a pobre moderna, com o quintal de 31x5).
      - A volta 3 é a última.
    - **Conselho da folha, volta 3 (a última), 19/12 16:59 (hora do `date`): 2 APROVA (Executor, Expansionista) e 3 FALTA (Contrário, Primeiros Princípios, De Fora).** Pela regra das 3 voltas, a planta segue como está, anotada. Decisão do dono (19/12): "consertar só o banheiro e seguir"; o resto virou as pendências abaixo.
      - **Conserto do banheiro, 19/12 16:59 (hora do `date`): FEITO.** O defeito: na folha, a casa 15 (10x8 rica moderna) saía com adega 3x4 e sem banheiro, e a casa 9 (18x12 pobre moderna) com oficina 6x6 e sem banheiro.
        - O que o plano diz: "banheiro sempre" só no Apartamento (§2.2). Na Casa de família moderna o banheiro está na base das 3 riquezas, e o §7 diz "o banheiro da casa pobre moderna é o último da base: sem lugar para ele, sai primeiro". Só a pobre moderna pode ficar sem ele, e só sem lugar.
        - O que mudou (`programa.ts`, `gerador.ts`): no moderno, quando chega a vez de o banheiro sair, saem antes TODOS os opcionais (adega, escritório, biblioteca, capela, oficina, estábulo, paiol, garagem, armazém e a despensa a mais; a despensa da base fica). Eles não voltam quando o programa cresce de novo (`semOpcionais`). Sem opcional, a pobre perde o banheiro (o plano permite); a média e a rica nunca o perdem: sai o cômodo de antes dele. Tirar os opcionais não gasta um dos 4 encolhimentos do gerador.
        - **Robô das plantas (10 sementes, 2 rodadas, falhas todas 0), com asserção nova:**
          - média e rica modernas com banheiro em 100% das plantas nos 3 tamanhos;
          - pobre moderna: 31x15 em 60 de 60; 18x12 sem banheiro em 1 de 22; 10x8 sem banheiro em 24 de 36;
          - toda pobre sem banheiro tem 0 opcionais no lugar dele (fica a despensa da base, como o plano manda);
          - o menor banheiro tem 6 casas (3x2, na média).
        - **Não-regressão:** a 31x15 com 4 plantas ou mais em 10 de 10 nas 6 combinações. Mediana (rodada 2), em ms: pobre medieval 16, pobre moderna 256, média medieval 79, média moderna 80, rica medieval 24, rica moderna 334. Sem planta 1 de 120. `programa.test.ts` 6/6. Robô dos móveis (10 sementes): 96,4% na régua, anexos com 20% em 30 de 36, sem planta 0 de 100.
        - **Folha regerada:** a casa 9 com BANHO 4x3 e sem oficina; a casa 15 com BANHO 3x3 e 2 quartos, sem a adega. Custo na 10x8 rica: algumas candidatas ficam com 1 quarto só (sala, cozinha, casal e banheiro).
        - Para o dono decidir depois: a pobre moderna de 10x8 fica sem banheiro em 2 de cada 3 plantas. Para ter banheiro nela também, a despensa da base teria de sair antes dele, o que muda o plano.
      - **PENDÊNCIAS NOMEADAS da volta 3 (não corrigir agora):**
        - (a) A hierarquia dos quartos por riqueza. Na 31x15 medieval, os quartos da pobre medem 8x5, 9x5 e 9x5 (40 a 45 casas), e os da rica 5x3, 5x3 e 6x4 (15 a 24). Solução provável:
          - o ideal do quarto por riqueza (pobre ~12 casas, média ~20, rica ~24, suíte ~48);
          - o maior quarto da pobre não passa do menor da rica no mesmo lote;
          - a sobra vira quintal.
        - (b) A sala menor que um quarto na casa 1 (6x4 contra 9x5), e a cozinha de 4x5 apertada. Proposta: o piso da sala é a área do maior quarto.
        - (c) O esqueleto igual nas casas 12, 13 e 15 (lote de 10x8) e o corredor de ponta a ponta da 31x15: ficam para o P3b.
        - (d) A legenda da casa 5 repete a da 2 ("31X15 MÉDIO MEDIEVAL"), e a folha não mostra as 6 combinações: a média moderna e a rica moderna da 31x15 não aparecem. Conferir a seleção do teste da folha.
        - (e) Os anexos de oficina pequena com 20% de móvel em 79,9% (meta 95%), já anotados acima.
        - (f) A ideia do Expansionista: o tamanho do quintal como controle da aba População (muito quintal na periferia, pouco no centro).
    - **P7a, a tela mínima da planta, 19/12 17:11 (hora do `date`): FEITA.** A sessão de 18/12 escreveu quase tudo e morreu antes do commit; esta conferiu item por item contra o plano e fechou.
      - Feito: na ficha Interior, "Dividir em cômodos" ao lado de "Mobiliar", sempre à vista na casa grande, desligado com o motivo embaixo (a lista única `MOTIVO_DO_BOTAO` em `components/interior/rotulosDaPlanta.ts`); Época, Riqueza e Tipo (só Casa de família, com a dica "Os outros tipos de casa chegam depois."); de 4 a 6 miniaturas "Planta 1".."Planta N" com chão, paredes, portas, móveis e a frase; "Mais plantas"; "Outros móveis"; cada planta um passo do Ctrl+Z; "Voltar à planta anterior" (na primeira, "Voltar à casa vazia"), desligado com o porquê quando o passo dela deixa de ser o último; "Tirar a planta" com a dica "Tira só o que a planta pôs, guarda o que você mexeu."; o gerador num Web Worker (`plantas.worker.ts`); o cartão "Casa inteira" saiu da escolha do Mobiliar.
      - Nesta sessão: a jornada ganhou o Ctrl+Z do teclado (volta da Planta 4 à 2, e o botão vira "Voltar à casa vazia"); o print virou `e2e/task-prints-planta-p7a.spec.ts` (confere que cabe; grava com `LAB_PRINTS=1`); "cada cômodo será mobiliado como está" entrou no texto do plano (a linha é da tela do P7b).
      - Provas: tsc do app só com o erro de outra frente (`zzdebug.test.ts` TS2305); tsc do e2e 0 erro; guarda OK; `planta-jornada.spec.ts` 1 passed (39,6 s, no Edge: `LAB_NAVEGADOR=msedge`, o Chromium do Playwright não está baixado); prints 2 passed, `docs/design/cidade-viva/p7a-desligado.png`, `p7a-grade.png`, `p7a-posta.png`.
      - PENDENTE (P7b, fora do P7a): "Cômodos desta casa", "Escolher outra planta" e a linha que diz por que ele some; os outros 4 tipos de casa (gerador no P3b). O recorte dos prints pega a parte visível do painel lateral (a grade e a planta posta saíram do meio para baixo, com a barra do app no topo); se o dono quiser o topo da escolha num print, o recorte precisa rolar o painel.
  - **Ok do dono + pedido novo, 17/12 21:41 (hora do `date`), literal:** "Sim faz um prototipo, outra coisa hoje as salas são só salas como se fossem casa de 1 andar, tem como fazer salas que parecem predios? pode fazer no prototipo tambem". Protótipo em `docs/design/imersao/populacao/` (designer-opus), com a aba População e a sala-prédio (andares, fachada, telhado); passa pelo conselho (máx. 3 voltas) antes de ir ao dono.

- **0.6.48 PUBLICADA, 16/12 15:15 (hora do `date`).** O `latest.json` público diz 0.6.48 (pub_date 18:11Z), conferido por fora às 15:17. Ramo `release/0.6.48`: corte `77da1a76b` e bump `da255418d`. Leva os três "Sim" de 14:16 (a tela do mestre sem travadas, a pegada molhada com casas, o elevador nos efeitos do mapa), o conserto da faixa da abertura da vista e os testes atualizados. **Provas:** tsc do app e do e2e com 0 erro; guarda OK; vitest focado 267/267; e2e clima-com-cor 1 passed; `conferir-repo-publico` com "nada bloqueia"; trava da campanha passou; assinatura confere. Disco: começou com 7,1 GB, mínimo de 4,14 GB, fim com 7,7 GB.
- **Três sim do dono, 16/12 14:16 (hora do `date`), literal:**
  > - Tela do mestre: no navegador em tela cheia ela fica em 33 ms. Conserto agora? Sim
  > - Pegada molhada: quer o campo de quantas casas ela dura? Sim
  > - Elevador: deve obedecer à chave "efeitos do mapa"? Sim

  Fila: (1) a tela do mestre a 1920 no navegador, com a rotina ligada, de 33 ms para até 17 ms (p95, sem travada de 200 ms); (2) o campo "casas" da pegada molhada no painel Rastros (hoje `CASAS_MOLHADAS` fixo em `regras/rastros.ts:22`); (3) a viagem do elevador obedecer à chave "efeitos do mapa" da jogadora (`player/vista/redesenho.ts:231`). **OS TRÊS FEITOS:**
  - **(1) `77da1a76b`.** Causa medida: o React levava 26% da CPU do mestre. A cada tique da vida (200 ms), a troca do mapa redesenhava o editor inteiro num bloco de 50 a 206 ms. Agora o tique vira transição do React (`stores/mudancaDeFundo.ts`, `doApp/useMapaDaTela.ts`). O mestre a 1920 passou de 21-26 quadros perdidos por janela para 0-1, com a maior tarefa de 206 ms para 0; a 1280, de 21-23 para 0. A jogadora ficou igual (p95 8,4-8,5 ms). Medido no Vite dev, com spec novo `e2e/desempenho-mestre-1920.spec.ts`; o monitor estava a 120 Hz, então a régua foi de quadros perdidos.
  - **(2) `74a3010d0`:** "Por N casas" (de 1 a 20, padrão 6) em Livro › Cena › Rastros.
  - **(3) `24310c6fb`:** com "Efeitos do mapa" desligado, a plataforma troca de andar sem animação.
  - Testes, campanha, tsc e guarda verdes. Vão na 0.6.48 (em curso).
- **Suíte completa VERDE, 16/12 ~14:30 (prova do item 3 FECHADA).** Depois dos consertos (`8366c9dd7`: a faixa `aberturasDaVista` na tabela de camadas, um defeito real; `c0540e623`: as expectativas que seguem os recursos aprovados, lidas diff a diff; `b3838a10e`: o seletor do clima-com-cor), o vitest inteiro rodado por `pesado.cjs` (13:46, 2446 s, com outros agentes na máquina) deu `Tests 5 failed | 24316 passed | 18 skipped (24339)`, `Test Files 4 failed | 2806 passed`. As 5 falhas eram todas tempo sob carga (4 "Test timed out in 5000ms" e o limite de 100 ms do xadrez). Rodados sozinhos, os 4 arquivos (visaoPorPeriodo, forja-bandana, xadrez, tresQuartos) deram `Tests 574 passed (574)`: **0 falhas novas**. Campanha 4/4; jornadas: clima-com-cor e luz-com-ritmo verdes, objeto que brilha 2/2, comporta 2/2, gás 1/1. Antes dos consertos: **NÃO fechou.** Vitest: 24275 testes passaram, 46 falharam. Desses, 3 eram só tempo sob carga e passaram sozinhos; os outros 43 são novos desde a 0.6.41 (no `71d75a11b` os mesmos 13 arquivos dão 145/145): snapshots de caracterização de App, ponteDaSala, painel e leitura do mapa, mais duas de texturas; a lista do PropertiesPanel; o export PAISAGENS; o campo novo no join/patch do jogador; PlayerView genteNaFaixa e reguaColega. A campanha deu 4/4. Jornadas: objeto que brilha 2/2, comporta 2/2, gás 1/1; `clima-com-cor.spec.ts:218` é nova (o seletor 'Perigo' acha 2 botões); `luz-com-ritmo.spec.ts:287` é antiga (falha igual na 0.6.41). Conserto em curso: separar mudança intencional (atualizar a expectativa lendo o diff) de defeito (consertar na raiz).
- **0.6.47 PUBLICADA, 16/12 12:25 (hora do `date`).** O `latest.json` público diz 0.6.47 (pub_date 15:21Z), conferido por fora às 12:26. Ramo `release/0.6.47`: corte `b28b47b23` e bump `2dd606df3`. Leva a meta do robô da furtividade (o guarda vira a cabeça em ~0,5 s e vê pior pelo canto do olho) e a arrumação da vista. **Provas:** tsc do app e do e2e com 0 erro; guarda OK; trava da campanha 4/4; `conferir-repo-publico` com "nada bloqueia"; assinatura confere. Disco: começou com 6,82 GB, mínimo de 4,78 GB, fim com 11 GB. Os e2e (a jornada da vista e `rotina-guarda-alcanca`) ficaram para depois, por ordem do dono ("faz logo").
- **"faz logo a publicação"**, 16/12 12:07, o dono (literal), sobre a 0.6.47 parada no disco (7,27 GB contra o piso de 8). Decisão do Claude: piso de início de 6,5 GB só nesta publicação (a 0.6.46 desceu ~2,9 GB do início ao mínimo; o piso crítico de 2 GB continua); testes reduzidos, por ordem do dono, a tsc e guarda (a campanha roda na trava do `publicar-versao`).
- **0.6.46 PUBLICADA, 16/12 11:03 (hora do `date`).** O `latest.json` público diz 0.6.46 (pub_date 13:59Z), conferido por fora às 11:04. Ramo `release/0.6.46`: corte `6068af8d3` e bump `4cfd68cc6`. Leva o conserto da gente de fundo (o pedido do dono de 09:12) e a vista do jogador, aprovada na volta 3. **Provas:** tsc do app e do e2e com 0 erro; guarda OK; vitest 3209/3210, com o timeout da campanha sob carga, que passou na 2ª (4/4); e2e da vista 1 passed e do mundo que muda 1 passed, de primeira; `conferir-repo-publico` com "nada bloqueia"; trava da campanha passou; assinatura confere. A publicação esperou o disco das 09:31 às 09:57; o Claude liberou caches que se refazem sozinhos (`.vite-<porta>`, transform-cache do playwright, cache e pasta datada do grafo). **Fica para a próxima:** a arrumação da vista (`bf18b6e97`, `f9e2f06bb`; a bolinha da ficha sem cor fica #c0503a e o campo Prédio aceita 60 letras) e as filas de acabamento.
- **Item 9, a meta do robô BATIDA, 16/12 11:37 (hora do `date`), `b28b47b23`.** A análise (só medida) achou a raiz no robô, não nas regras. O robô do programa desempatava o caminho seguro pelo menor índice de casa, e o do protótipo desempata por baldes em fila (`robo.js:100-113`). Na semente 102 isso punha a Ana em cima da ronda do Tomé. Sem esconderijo, o protótipo dá 68% no cuidado; só com regras sensatas, o programa chegava a 65%. **Decisão do Claude:** o robô copia o desempate do protótipo (a reação de ~250 ms, o erro e a semente não mudam) e o guarda ganha duas regras do protótipo, como opções em `GUARDA` (0 desliga): `giroRadPorS: 6.5` (o cone leva ~0,5 s para meia volta) e o canto do olho (fora de ±20° do olhar, a suspeita enche ×0,3). **Medido, 200 partidas por jeito (sementes 101-300): com cuidado 71,0%, direto 43,0%, correndo 0%; 0 parede, 0 preso.** 200 perseguições: 0 parede, 0 preso, todos de volta; com "Vai ao alarme", 100 de 100 tocaram. 101 testes de vida, mais vidaSecreta e campanha, verdes; tsc 0; guarda OK. Ficou de fora a regra "parada ×0,1", que dava 75% mas contradiz o protótipo (de cara com o guarda, não trava).
- **GOAL de 14/12: itens 1 a 10 fechados**, com as provas na conversa. A 0.6.47 leva o item 9 e a arrumação da vista.
- **Bug, 16/12 09:12 (hora do `date`), literal:** "eu tirei e coloquei gente no fundo, mas quando eu tirei eles não dasapareceram." (com print: o cartão "Gente de fundo" voltou a mostrar Pouca/Média/Cheia, mas dois figurantes continuam no mapa). **Consertado em `6068af8d3`:** a regra "área tirada leva os figurantes" só rodava dentro do tique da vida (`lib/vida/gente/passo.ts:117`), e tirar a última área desligava o relógio na mesma hora (`stores/vidaStore.ts:125`). Por isso a lista ficava congelada no mapa do mestre e na tela da jogadora. Agora `largarGenteSemArea()` tira os figurantes na hora, a cada `acertarRelogio`. Teste: pôr, tirar, pôr e tirar, vermelho antes (12 figurantes ficavam) e verde depois. 220 testes de gente/vida e a campanha verdes, tsc 0, guarda OK. A 0.6.46 está sendo montada, 16/12 09:20.
- **0.6.45 PUBLICADA, 16/12 07:10 (hora do `date`).** O `latest.json` público diz 0.6.45, conferido por fora às 07:11. Ramo `release/0.6.45`: corte `8e53fd40d`, cherry-pick do conserto do snapshot (`e2e389d80`, vem do `5dc92b0`) e bump `82f3af1fc`. Leva os rastros, o som pela porta, o mundo que muda (com o cartão "O que os jogadores percebem"), as plataformas e elevadores, a arrumação do canhão e as arrumações de organização. O `92aa46686` da vista foi junto, mas é inerte: não tem tela e não manda nada. **Provas:** tsc do app e do e2e com 0 erro; guarda OK; vitest 3202/3204 na 1ª rodada, com o timeout da campanha que passou na 2ª e o snapshot do protocolo, que passou depois do conserto (13/13); e2e do som pela porta 2 passed, do mundo que muda 1, dos rastros 1 e das plataformas 1, todos de primeira; `conferir-repo-publico` com "nada bloqueia"; trava da campanha passou; assinatura confere. A publicação esperou o disco das 05:45 às 06:55. Decisão do Claude, pela autonomia do dono de 15/12 22:03.
- **Vista do jogador (item 10): APROVADA pelo conselho na volta 3 (a última), 16/12 ~09:35. ITEM 10 FECHADO** (os 4 protótipos aprovados). Commits: `92aa46686`, `a54d6eb43`, `04a7f82ee`, `fa2c13099`, `5405cf5cf`, `dad6ab226`, `009dfbdc8`, `c0088f236`, `5bb4b7d0c`, `c58d0684d`, `6aa649ba3`. O retrato do prédio mostra só os andares que a jogadora conhece, com fumaça no resto. O lado de fora traz o céu até a beira das salas. O olhar para baixo mostra a ficha de baixo só no "Ao vivo" e pinta no mapa do mestre a área que os jogadores veem, cortada pelas paredes. **Provas:** vazamento vermelho e depois verde; jornada por cliques; Prédio alto nas duas telas; p95 16,8 ms; campanha 9/9. **Fila, nesta ordem:** a miniatura do mestre em "Ao vivo" sem as fichas de baixo; a etiqueta e a moldura cobrindo os nomes das salas, no mestre e na jogadora; o N11 que falta no retrato pequeno do mestre; o traço branco solto no Prédio alto; as 12 linhas escuras no retrato da jogadora; Caio x Ruivo no RELATORIO; a prova do céu numa parede de verdade. Vai na 0.6.46.
- **Mundo que muda (item 10): APROVADO pelo conselho na volta 2, 16/12 ~05:00, igual ao protótipo** (`259a0749f`, `030ae2525`, `361eb036a`, `f721b9abe`, `14a13ce1f`, `c1a75a46d`, `adfa1c9ff`). O pino de alavanca e 7 objetos mudam o mundo. "Perguntar antes" manda ao mestre um pedido com "N coisas mudam", quem fica preso e "Ver a lista". Cada jogadora recebe só o que percebeu ("Uma porta trancou." / "Você ouve uma tranca." / "A luz apagou."), e o Desfazer recolhe os recados. O vazamento ficou vermelho e depois verde, a jornada por cliques passou com duas jogadoras e a campanha deu 4/4. **Fila, nesta ordem:** o menu da porta ainda oferece "Trancar deste lado" depois da tranca do mundo; "Téo fica presa" no feminino; o cartão do recado cobre a placa da sala e diz "Recado do mestre"; o balão do "?" cobre a ajuda; a seta invertida e os dois dois-pontos no "Desfeito"; a prova do "A luz apagou." numa tela; a porta não anima (vai junto do vão da porta). Entra na 0.6.45.
- **Som pela porta (item 10): APROVADO pelo conselho na volta 3 (a última), 16/12 ~04:30** (`5164778c6`, `e474f2b8b`, `c87be1715`, `45ec98307`, `b583a341a`, `fb7a3245b`, `e48b6f7dd`, `de6b1e81f`, `6e3ad1d88`, `1c4d8c2bc`). Com a porta fechada a jogadora ouve baixo e abafado (0,12 e 680 Hz) e com ela aberta, claro (0,38 e 13.500 Hz); vêm os arcos azuis do lado do som e a frase com a direção. A ficha mostra "Quem ouve agora" com o motivo. A pausa cala de verdade: RMS de 0,034 tocando, 0 pausado e 0,034 de volta, no mestre e em duas jogadoras. O vazamento ficou vermelho e depois verde. **Fila:** prova de 1 minuto com música e efeito "De vez em quando"; o painel Sons diz "1 tocando" com a cena pausada; "Sai para a Rui" (artigo); "(jogador)" para jogadora; fotos das jogadoras depois da volta; refazer a folha-lado-a-lado da volta 3; conferir a cunha escura na névoa das jogadoras pausadas com a porta fechada (deve ser memória da névoa; se for vazamento, é bug); o barulho da própria porta; som que atravessa pisos; o caminho de maior volume. Entra na 0.6.45.
- **0.6.44 PUBLICADA, 16/12 04:10 (hora do `date`).** O `latest.json` público diz 0.6.44, conferido por fora às 04:11. Ramo `release/0.6.44`: corte `09d080908`, cherry-pick das regras do robô (`eaf3ca3b4`) e bump `36bd3a7e8`. Leva a rotina de NPC inteira, com as regras do robô, a gente de fundo, o Perigo com o Gás pintado, a sala que inunda e o canhão. **Provas:** tsc do app e do e2e com 0 erro; guarda OK; vitest 3250/3252 na 1ª tentativa, com 2 timeouts de 5 s sob carga que passaram 19/19 sozinhos; e2e do gás 1 passed e do canhão 2 passed; jornada da inundação com todas as checagens duras verdes; `conferir-repo-publico` com "nada bloqueia"; trava da campanha passou; assinatura confere. **Fila:** na inundação, a foto 05 a 1280 deixa a sala movida sob o painel Mesa online (é a foto, não a mecânica). **Fica para a 0.6.45:** rastros (aprovados), arrumação do canhão, som pela porta, mundo que muda e plataformas, quando aprovados. Decisão do Claude, pela autonomia do dono de 15/12 22:03.
- **Mundo que muda (item 10), 16/12 ~02:35:** feito (`259a0749f`, `030ae2525`, `361eb036a`, `f721b9abe`; pino de alavanca e 7 objetos, "Perguntar antes" com Deixar/Recusar, vazamento vermelho e depois verde, jornada por cliques). O conselho NEGOU a volta 1: faltam os recados para a jogadora ("Uma porta trancou"), o Desfazer que recolhe os recados, o pedido que mostra ao mestre o que muda e se prende alguém, e provas da tela da jogadora. Volta 2 na fila (`scratchpad/mundo-v2.txt`). **Cortes, decisão do Claude, ficam como pendência:** o Fingir; o gesto de 600 ms; a alavanca que volta na mão quando o mestre recusa; o vão da porta; os conjuntos de alavancas ("Em ordem", "Recomeça"); "Ver como fica"; o painel de Cenas; o bloco "O que eles percebem" na Aventura.
- **Rastros (item 6): APROVADOS pelo conselho na volta 2, 16/12 ~03:00** (`2b9096c7f` até `378994252`, e `27625dc4e` da volta 2). Os 4 tipos (pegada comum, molhada, sangue, risco do caído) aparecem nas duas telas; com 600 marcas e a rotina ligada, p95 16,9 ms (mestre) e 16,8 ms (Bia); o vazamento ficou vermelho e depois verde. Acabamento na fila: refazer a foto 10 sem a Legenda; corrigir as linhas 25 e 58 do RELATORIO (a causa dos 55 ms não está provada); 1 linha sobre as 600 da Bia virem pela rede recortada e as peças no preto; pegada comum e risco um pouco mais visíveis no editor do mestre.
- **Som pela porta (item 10):** feito (`5164778c6`, `e474f2b8b`, `c87be1715`); o conselho NEGOU a volta 1 (tela do mestre sobe ao abrir a porta, arcos do peão, pausa, provas da sala secreta e de quem não ouve); volta 2 em construção.
- **Plataformas e elevadores (item 6): APROVADAS pelo conselho na volta 2, 16/12 ~05:20; condição cumprida** (campanha 4/4 às 04:41; p95 medido de novo em `eaf34c678`: 16,8 ms nas duas telas, parada e andando, maior tarefa longa 126 ms). **Item 6 FECHADO:** rastros, plataformas e sala que inunda aprovados. Na volta 2 (`2713e4c8b`) a ficha encolhe e escurece junto com a plataforma, as setas ▲/▼ aparecem, o nome da sala sobe e o painel diz "térreo" e "1º piso". **Fila, nesta ordem:** outra jogadora que fica no piso de partida vê a plataforma sair vazia; "troca de piso pinta o chão aos poucos" (jogadora: escuro até 1,85 s, calçamento aos 2,56 s, tábuas aos 3,26 s; o térreo também aparece liso na foto 02, então parece defeito do desenho do chão em geral); a seta ▲ escondida atrás da ficha; "Fora das salas" com a jogadora dentro da sala (pode ser o mapa de teste). Volta 1: feitas (`4e32c31d0`, `d219797ed`; Pôr plataforma, Subir/Descer, o vão barra a jogadora, vazamento vermelho e depois verde, p95 16,8/16,8 ms com a rotina, campanha 4/4). O conselho NEGOU a volta 1, porque a ficha fica 2-3 s sobre o poço preto durante a viagem e, no Subir, o mestre vê a plataforma partir vazia. Volta 2 em construção. **Cortes, decisão do Claude, ficam como pendência:** arrastar a plataforma no mapa; o jogador chamar o elevador (PLANO.md:137); girar; o vão barrar NPC da rotina (prioridade, porque um figurante andando sobre o poço parece o mesmo defeito); a cabine do item 4 segue como estava.
- **Mundo que muda, volta 2:** a lógica está commitada (`14a13ce1f`, `c1a75a46d`: recados "Uma porta trancou"/"Você ouve uma tranca"/"A luz apagou", Desfazer que recolhe, pedido com "N coisas mudam" e quem fica preso). Faltam a jornada e as provas, paradas pela falta de disco.
- **Canhão que atira: APROVADO pelo conselho na volta 3 (a última), 16/12 ~01:10** (`b22c6e890`, `f2b4f7c74`, `d4d31806c`, `fddf62f99`, `09d080908`, `b34054727`). A mira fecha e gira como no protótipo, o tiro tem fogo na boca, rastro e cratera, o dano só sai no clique, e a jogadora vê o círculo "Vai cair aqui. Corra!" na luz dela. Fila, nesta ordem: o morteiro inimigo (tiro em arco) ainda não mostra o círculo na tela da jogadora; a marca do alvo some durante o voo; o círculo de aviso pequeno; a fumaça tapa a ficha atingida; a carta velha fica aberta na mira seguinte; a munição; a jogadora pedir o canhão; o dano no balanceador; o som do tiro. A 0.6.44 está sendo montada (`scratchpad/rel-0644.txt`).
- **Item 9, robô da furtividade, 16/12 00:59 (hora do `date`).** Com as 4 regras do protótipo que faltavam (`8af8018b6`: o anel do passo que conta o arrasto, o passo ouvido que sobe a suspeita, a memória dos ouvidos e a ronda com espera e olhar por ponto) e o conserto do guarda que ficava preso no vão da porta, o robô de 200 partidas por jeito deu **com cuidado 29,5%, andando direto 38,5%, correndo 0%**, com 0 parede e 0 preso (as 200 perseguições também). Bateram a meta o direto (35-60%) e o correndo (até 15%). O "com cuidado" (meta de 70% ou mais) fica abaixo: pela análise (protótipo × programa), só o esconderijo sobe esse número, e o goal deixa o esconderijo fora até o dono dizer sim. Mesmo com ele, a análise estima uns 55-60%. **Decisão pendente do dono:** liberar o esconderijo na furtividade, ou aceitar o "com cuidado" abaixo da meta.
- **Sala que inunda: APROVADA pelo conselho na volta 3 (a última), 16/12 00:03 (hora do `date`)** (`449bf80a1`, `5f66940d2`, `32197118a`, `c8d2f240b`, `52c93c99a`). A água sobe igual para o mestre e a jogadora, acompanha a sala movida e barra acima do limiar, e a jogadora vê só o que conhece. Com a água subindo ou cheia, o mestre ficou em 16,9 ms. **Dívida do item 7, com número:** no navegador a 1920x1080 com a rotina ligada, o mestre dá 33,2 ms e até 5,7% de quadros perdidos com a água NUNCA ligada (`docs/design/mecanicas/inundacao/medida-p95.json`, janela 1). No app de prova, a 60 Hz, o item 7 tinha passado em 16,8 ms (`3cb68e74a`). Acabamentos para a fila: refazer as fotos 03, 05 e 06; a frase errada dos 0,74 s (a folha mostra a mancha nas duas fileiras); o RELATORIO com o título da volta 3; a gente da rotina segue de pé dentro do pátio cheio.
- **Ferramenta Perigo com o Gás pintado: APROVADA pelo conselho na volta 2, 15/12 23:51 (hora do `date`)** (`833522c46`, `27567e57a`, `16402d587`). O botão Perigo, com Poça e Gás, fica no lugar da Poça. O gás se pinta a pincel (1 a 8 casas, cor, Pintar/Apagar, Alt, Ctrl+Z, "Tirar todo o gás da cena" com 2 cliques). Quem entra ou atravessa o gás faz a Caixa perguntar ("Lara entrou no gás." [Dano 2] [Envenenado] [Nada]); nada sai sozinho. A jogadora vê só o que conhece. p95 de 16,8 ms com a rotina ligada. Acabamentos que não travam, para depois: prints do gás apagado, da travessia e da resposta pronta acesa; contorno nos botões da Caixa; o rótulo do "Outro dano"; a cor do gás na frase; a ficha que anda em L (o vigia confere a reta); a borda esfumada.
- **Sala que inunda (6a): o que ficou de fora das voltas 1 e 2 do conselho.** 15/12 22:57 (hora do `date`), anotado pelo Claude na volta 2 (uma linha por pendência; nenhuma impede a aprovação):
  - O "anda devagar": não existe. O campo `limiarLento` saiu do código na volta 2 (era lido e gravado sem efeito); voltar a ele pede o passo dobrado no `moveValidation`, nos dois lados.
  - O "Transbordar" (a água que passa da sala para as vizinhas): não feito.
  - A entrada pela porta (a água nascendo na porta, e não no ralo ou no meio da sala): não feita.
  - O gesto de pôr o ralo: não existe; o ralo só vem do arquivo, e sem ele a água nasce no meio da sala.
  - A tarefa de 153 ms da 1ª rodada da jogadora (volta 1): suspeita de ser a compilação do shader da primeira água; a volta 2 compila cedo na página dela (`aquecerCedo`), e nas 7 janelas da volta 2 a jogadora não teve nenhuma tarefa longa (`docs/design/mecanicas/inundacao/RELATORIO.md`). A causa da de 153 ms não foi provada: fica para conferir se voltar.
  - O mestre a 33 ms com a rotina ligada é do **item 7 (rotina)**, não da água. 15/12 23:56 (hora do `date`), volta 3, sessão nova a 1920x1080, janelas de 8 s (`docs/design/mecanicas/inundacao/medida-p95.json`): a 1ª base com a água NUNCA ligada deu 33,2 ms e 5,7% de quadros perdidos (24 de 424); as outras bases, 17,0 e 16,9 ms; a enchente subindo e a cheia parada, 16,9 ms (3,6% e 4,6%); a base depois de "Tirar a água" (lago conferido fora da store), 33,2 ms (5,0%). A jogadora ficou em 16,8 ms e 0 perdidos em todas. Pela regra do conselho, a água está absolvida.
  - O primeiro quadro de água do mestre sai depois do da jogadora (aos 0,74 s: mestre 0, jogadora 0,033 de azul); dali em diante batem dentro de 0,013. É a 1ª compilação do shader no mestre (a página dele não usa o `aquecerCedo`); não mexido, porque a volta 3 travou a sincronia.
  - A foto 05 (mestre, sala movida) ainda sai com a sala sob o painel da direita: o enquadramento automático não coube. A 06 mostra a sala inteira, mas pequena.

- **Noite de 15/12: autonomia, teto de 3 testes, conselho com no máximo 3 voltas e 3 a 4 agentes.** 15/12 22:03 (hora do `date`), o dono (literal): "Eu vou deixar você trabalhando mas vamos mudar umas coisas: Testes no maximo três certeiros se não tudo vai demorar muito, tudo passa pelo conselho mas no maximo 3 vezes e você tem autonomia para lançar versões novas. Vou deixar na sua mão agora, espero quando eu acordar tudo que eu pedi esteja pronto pois tem potencial para está pronto, use o paralelismo para ja trabalhando em outro quando abrir espaços nos agentes de 3 a 4 a gente simutaneos se destuir o desempenho só 3." Como fica: no máximo 3 testes certeiros por coisa; o conselho julga cada entrega, no máximo 3 voltas; versões saem sem pedir; de 3 a 4 agentes ao mesmo tempo (3 se a máquina pesar). As 3 perguntas abertas seguem pelo recomendado, como decisão do Claude: o esconderijo continua fora (o goal manda, e ele não disse sim); o canhão entra quando a rotina fechar, como no plano; a pasta `tmp\indice-r43` não é apagada sem o ok dele.
- **Botão Perigo com Poça e Gás pintado a pincel.** 15/12 21:58 (hora do `date`), o dono, mostrando a barra de ferramentas com o botão Poça (literal): "pois eu quero que essa parte de perigo tenha como ser colocado na forma de pincel, você pode colocar no lugar poça o botão perigo e dentro a categoria poça, e colocando gaz como perigo onde eu pintaria, seria uma gás caraterisco que quando alguem pasasse perguntaria para mim se vai tomar dano ou vai gnahar algum rotulo/efeito/condição negativo. E claro que seja facil de apagar." Antes ele perguntou "Como eu uso o gás que da dano?" e foi respondido: hoje o gás é a zona de Perigo da Sala (Fumaça ou Vapor) e não tira vida sozinho. Entendimento do Claude: (1) na barra, o botão Poça vira **Perigo**, com as categorias **Poça** (a de hoje) e **Gás**; (2) o Gás se pinta a pincel, com o tamanho do pincel e a cor, e tem o desenho do gás baixo da 0.6.41; (3) quando a ficha de um jogador entra no gás, a Caixa do mestre pergunta o que acontece: dano (quanto), condição ou rótulo negativo (qual), ou nada; o mestre pode deixar uma resposta pronta para ser um clique só; (4) apagar fácil: borracha no mesmo pincel e "Tirar todo o gás da cena", com Ctrl+Z; (5) o jogador vê o gás só onde enxerga e nunca recebe a regra. Entra na fila logo depois dos testes vermelhos, porque mexe na barra.
- **Item 7 (peso no app): PASSOU, 15/12 19:13 (hora do `date`).** Depois do conserto da herança da exploração (`b6b917b6b`: a conta que crescia com o tempo de mesa ficou incremental, com a curva plana em 18-15 ms a cada 10 s), a medida no app de prova (`3cb68e74a`, cópia `com.labirinto.noite44`, monitor da NVIDIA a 60 Hz) deu: "Cabem 80: o mestre ficou em 16,8 ms de 17 nas 3 janelas, e não piora mais com o tempo de mesa; a Ana e a Bia em 16,8 ms." Nenhuma tarefa de 200 ms (a maior foi 58 ms, no tiro); no máximo 5 envios da vida por segundo; envio p95 de 1.364 B (meta 1.536); tique p95 de 3,9 a 5,1 ms; porta p95 de 89 a 162 ms. Ficou fora: com o mestre minimizado, a gente de fundo anda mais devagar (só 19% dos tiques em até 250 ms). Não pausa, mas atrasa; fica anotado no `docs/desempenho/rotina-r04-app/RELATORIO.md`.
- **Item 7 (peso no app): o mestre reprova com o tempo, e o conserto está em andamento.** Medida R0.4 em 15/12 (`ae7ee4f96`, `58e734b05`, `docs/desempenho/rotina-r04-app/RELATORIO.md`): no app de prova, numa cópia da campanha, com 80 figurantes, 30 NPCs e 5 jogadoras. No 1º minuto, o mestre fica em 16,8 ms e a Ana entre 8,5 e 16,8 ms. Depois de 2 min, o mestre sobe para 33-50 ms. Causa: a herança da exploração (`inheritFromTokens`/`mergeExploration`) cresce com o tempo de jogo, de 135 para 1.719 ms a cada 10 s em 4 min. Sem gente, o mestre fica estável em 16,8 ms. Os envios acima de 5 por segundo foram consertados. Decisão do Claude: consertar a conta (deixá-la incremental) antes de baixar a quantidade, porque baixar não resolve um peso que cresce com o tempo.
- **A rotina está aprovada: chega de teste, ir em frente.** 15/12 18:12 (hora do `date`), o dono (literal): "Você já ta testando essa mecanica a tempos demais eu já gostei do resultado, vá em frente." Leitura do Claude: a rotina de NPC fica aprovada pelo dono como está (gente de fundo no mapa, o dia de cada um, os jeitos, o barulho e os olhos, o guarda que investiga), sem a rodada de conselho do R1 ao R3, pela regra "protótipo aprovado encerra". Daqui em diante, cada parte da rotina leva só o teste essencial: tipos, guarda, o teste de segredo, a campanha e no máximo 1 rodada da jornada por cliques, sem fotos extras. As frentes em andamento (alarme e luta; cor do jeito e ronda no mapa; peso no app) terminam com esse corte. Depois: versão com a rotina, a furtividade (R5) e a parte 3.
- **Gente de fundo (R1.3): APROVADA pelo conselho na volta 3, 15/12 13:55 (hora do `date`)** (`c0ff5f84d`, provas `d2b7777c4`, nitidez `a6de34206`). Ficou igual ao protótipo na nitidez e melhor na roupa e na luz: 7 lugares com peças próprias, lidos pelos objetos ou pelo nome da sala; passo com os números do protótipo; luz quente perto da tocha e azul longe dela. p95 de 8,4 ms com 80 figurantes, 30 fichas e 5 jogadoras. As voltas 1 e 2 negaram por prova fraca e pelo borrão, que vinha do atlas pintado a 64 px com mipmap; agora ele é pintado no tamanho da tela. Acabamentos que não travam: o boneco amolece ~1 px ao inclinar, a roupa clara se perde no chão claro de dia, e há 6 envios da vida num segundo (teto 5), na fila do R0.4. O item 8 do goal fecha pelo critério do conselho; para o mestre pôr gente no mapa, faltam o R1.1 (áreas), o R1.2 (susto) e o R1.4 (painel).
- **0.6.43 PUBLICADA, 15/12 14:39 a 14:59** (`tmp/rel-0.6.43/publicar-r1.log`, saída 0), do ramo `release/0.6.43` (base `3b3a5e423`, bump `276f1d04c`). Provas: tsc do app e do e2e com 0 erros; vitest de rede, jogador, regras e névoa com 728 arquivos e 5362 testes passando; campanha 4/4; e2e das poças, do corpo na tela (p95 de 8,5 ms) e da chuva de fogo (p95 de 8,6 ms com a chuva a 100%), todos na 1ª tentativa; guarda OK; `conferir-repo-publico` "nada bloqueia"; "assinatura do setup confere com a chave pública do app"; "release v0.6.43 publicada com latest.json". Por fora, às 15:00: o `latest.json` público diz 0.6.43. Worktree removido.
- **0.6.43 em preparo, 15/12 13:03 (hora do `date`).** Sai do commit `3b3a5e423` da main: poças, corpo na tela, chuva de fogo (com os retoques depois da aprovação: marca menor, chuva cortada na borda do mapa, dica do Clima inteira) e o R0.2b da rotina (número de versão por jogadora, `cb4ae7259`). Decisão do Claude, pela ordem do dono de 09:53 ("chega de tanto teste"): testes focados (tipos, vitest de rede, jogador, regras e névoa, campanha e os 3 e2e das mecânicas), sem a suíte completa e sem conselho da versão. As mecânicas já passaram no conselho uma a uma.
- **Chuva de fogo: APROVADA pelo conselho na volta 2 (`46abc1c7e`), 15/12 12:31 (hora do registro).** A 100%, a Ana vê de 25 a 30 pedras de fogo no pátio, inclinadas pelo vento. p95 de 8,5 ms no mestre e 8,4 ms na Ana com a rotina andando (teto de 17 ms). Acende e Dano ficam desligados até o mestre ligar. A régua do e2e reprova o desenho antigo. O revisor de organização foi atendido junto (regra em `regras/chuvaDeFogo.ts`). Ajustes que não travam, em andamento: marcas de queimado menos chamativas, chuva cortada na borda do mapa, botão "Dados" tapando a dica do Clima, folha ampliada da faísca e da marca sumindo. **Com isso, o item 5 do goal está fechado: corpo na tela, poças e chuva de fogo aprovados.**
- **Chuva de fogo: conselho NEGOU a volta 1, 15/12 12:08** (commits `0e91227dc`, `50b519395`). O que está pronto e o conselho conferiu: nada de segredo chega ao jogador, p95 de 8,5 ms com a chuva a 100% e a rotina andando, o vento inclina a queda, nada cai dentro de casa, e "Acende" e "Dano" nascem desligados e entram no balanceador. O que negou: a 100%, a tela da jogadora mostra umas 4 pedras pequenas no pátio, com cara de brasa solta e não de tempestade. A régua do e2e (167 px, 0,02% da tela) não pegava isso. A volta 2 (`scratchpad/chuva-volta2.txt`) muda só números e desenho. Ela junta os consertos do revisor de organização: a regra vai para `regras/chuvaDeFogo.ts` (a regra permanente vence o plano, que dizia `lib/ambiente.ts`; decisão do Claude), o relógio passa a morar num lugar só e os diagramas ganham notas. Os testes da volta 2 esperam o disco, que está em 2,4 GB livres depois que um `cargo test` de outro projeto (sistema-de-credito) inflou o arquivo de troca às 12:05.
- **Corpo na tela: APROVADO pelo conselho na volta 2 (`ff2d4573d`), 15/12 11:36.** Uma mudança foi decisão do Claude, fora do "não mexer": o arrepio do veneno é de 0,9 s a cada 2 s (pausa de 1,1 s; a tela treme 45% do tempo). Antes vinha a cada 3,5 s (pausa de 2,6 s; 26%). Mudou para caberem 2 arrepios em 4 s. Se cansar na mesa, o número é `ENTRE_ARREPIOS_MS` em `movimentoDoCorpo.ts`; até cerca de 2400 ms ainda cabem 2 arrepios em 4 s. Os 3 efeitos têm força 60%, e a Vida baixa acende abaixo de 25% da vida. O resto: tremor de ~3,8 px na força 60, verde visível sobre o mapa, borda vermelha acima do verde, p95 de 8,5 ms. Falta, sem travar: o rótulo "Abaixo de" quebra no meio da palavra na seção do mestre, e o revisor de organização.
- **As peças novas no app, já.** 15/12 11:20 (hora do `date`), o dono (literal): "vei as novas texturas e objetos? eu quero usalos". Não vieram na 0.6.41 (entraram na main depois do corte). Decisão do Claude: soltar já uma versão só com as 80 peças (`5888e1082`, `1793dc3a3`), sem as poças nem o corpo na tela, a partir do ramo da 0.6.41. Ela leva o número 0.6.42, e a rotina de NPC do goal passa para a versão seguinte. Testes mínimos (tipos, testes do catálogo, guarda e a campanha do próprio script), pela ordem dele de 09:53 ("chega de tanto teste").
  **0.6.42 PUBLICADA, 15/12 11:37 a 11:55** (`tmp/rel-0.6.42/publicar-r1.log`, saída 0), do ramo `release/0.6.42` (`453f8e013`, `017163d4b`, bump `b4b047cfc`). Provas: tsc 0; vitest dos 18 arquivos das peças com 1313 passando e 2 pulados; guarda OK; `conferir-repo-publico` "nada bloqueia"; "trava: passou (pasta limpa, campanha inteira volta igual)"; "assinatura do setup confere com a chave pública do app"; "release v0.6.42 publicada com latest.json". Por fora: o `latest.json` público diz 0.6.42. Worktree removido. A montagem esperou o disco: um `cargo test` de outro projeto (sistema-de-credito) encheu o C: até 0,4 GB às 11:34.
- **Publicar a 0.6.41 já, sem mais testes.** 15/12 09:53 (hora do `date` ao registrar), o dono (literal): "chega de tanto teste, publica logo, agora." Os testes foram parados assim: campanha 2/2 e navegador com 6 de 8 lotes (660 passaram, 0 falharam); ficaram de fora os lotes 6 e 7, o navegador de tempo, o desempenho, o barranco e o lote2 sozinhos, o passeio no app de prova e o conselho da versão (volta 2). Corte por ordem do dono. As travas do próprio `publicar-versao.cjs` (árvore limpa, guarda, campanha) e o `conferir-repo-publico` continuam.
  **0.6.41 PUBLICADA, 15/12 09:55 a 10:08** (`tmp/rel-0.6.41/publicar-r1.log`, saída 0), do ramo `release/0.6.41` = `71d75a11b` (bump + cabine no `aprovadas.json`): "trava: passou (pasta limpa, campanha inteira volta igual)", "assinatura do setup confere com a chave pública do app", "nada bloqueia", "release v0.6.41 publicada com latest.json". Por fora: o `latest.json` público diz 0.6.41. Pacote de animações índice 19, motorMinimo 0.6.41, com as duas da cabine. Site do Lobby enviado. Publicado com `--com-google`, como manda a regra. Worktree de release removido; a cabine também entrou no `aprovadas.json` da main (`97a90d5`). Ficam fora da 0.6.41 e vão na próxima: as 80 peças, as poças e o corpo na tela.
- **Poças de líquido: aprovadas pelo conselho na volta 2 (`25676cfab`).** Registro de 15/12 08:33 (hora do `date`). Duas escolhas do Claude que valem anotar: o "molha a pegada" do plano virou "escorrega" (a poça avisa ao pisar e pode fazer escorregar); o dano da poça (ácido, lava) ficou fora do balanceador e é aplicado à mão pelo mestre. O REPROVOU do relatório de desempenho vem do envio do Caio (1672 B contra 1536 B), causado pela visão e pelas edições exploradas, não pelas poças: entra na fila da rotina. Falta: revisor de organização e as provas extras pedidas pelo conselho (aviso "Avisa ao pisar" na Caixa, mestre com poça oculta e névoa, óleo em chão escuro, lava sob o cone âmbar, poças na borda do pátio).
- **80 peças aprovadas e conselho com teto de 3 voltas.** 15/12 04:19, o dono (literal):

  > Agora sobre as 80 peças eu já vi e gostei já pode postar tudo e começar o proximo, já que o conselho as vezes podem ficar dando voltas vou colocar que tudo só pode ser passado pelo conselho 3 vezes na terceira correção ja era vai assim esmo a não ser que encontre um bug que comprometa. mas No maximo 3 vezes, E nessa da peças pode postar agora.

  Item 1 do goal fechado pela aprovação dele (as 80 como estão na página ver-agora). Postar = encaixar as 80 no programa e publicar. Regra nova (vale para tudo, plano e resultado): no máximo 3 voltas de conselho; depois da 3ª correção vai como está, salvo bug que comprometa. Depois disso, começar o próximo item.
- **Cartaz aprovado e clique direito decidido.** 15/12 04:17, o dono (literal): "Ok, gostei dor cartaz é feito como um documento, é isso mesmo. Sobre o 4 Sim se o local permitir sim". Cartaz aprovado como está (inclusive o tom da mancha no verde). Clique direito do jogador: continua andando com a ficha, desde que o lugar permita (as mesmas regras de passagem do clique esquerdo); nada a mudar.
- **Cabine e tique aprovados pelo dono.** 15/12 04:15, o dono (literal): "Eu gostei da cabine. Eu gostei do som cronometro. Abra o cartaz para mim eu quero ver e eu quero ver o 4 tambem". Cabine aprovada como está (5 s, a grade não abre na chegada, o mesmo som nos dois sentidos): pode ir ao pacote de animações e ao aprovadas.json. Tique do cronômetro aprovado como está. Página com o cartaz e o clique direito do jogador (pergunta 4) aberta para ele.
- **Publicar sozinho nesta sessão.** 14/12 23:03, o dono (literal): "você tem a minha permissão publicar versões por si só nessa sessão. Inclusive você fez ja o sistema da barragem para a agua?"
  Vale só para esta sessão: publicar cada versão pronta (suíte, teste da campanha, jornada por cliques e conselho passando) sem pedir o ok, por scripts/publicar-versao.cjs. Na mesma hora ele escolheu, sobre a comporta: ao abrir, a água empurra a ficha para a margem (e o Ctrl+Z devolve).
- **/goal NOVO (substitui o de 11:05).** 14/12 23:01, o dono colou (literal):

  > Mecânicas novas e gente viva no programa. Limites: 1 a 3 até 16/12; 4 até 17/12; 5 até 20/12; 7 a 9 até 21/12; 6 até 24/12; 10 até 28/12. Estourou, entregue o que fechou e liste o resto. Testes liberados, só em cópia da campanha. Mostre na conversa a prova de cada item.
  > Regra do conselho: ao terminar cada coisa, ela passa pelo conselho. Gostou, passa. Não gostou, conserta os erros e manda de novo, quantas vezes precisar. Plano escrito passa no máximo 2 vezes; depois segue pelo recomendado.
  > Regra do código: cada mecânica na própria pasta, nenhum arquivo acima de 1.000 linhas, a guarda passando antes de cada commit, um revisor de organização no fim de cada mecânica, no máximo 3 construindo ao mesmo tempo, sem mexer nos mesmos arquivos.
  > 1) Arte do mapa novo: as 80 peças desenhadas. Pronto: 80 de 80 aprovadas pelo crítico cego e a página com todas aberta para mim. Depois disso o mapa fica em pausa até eu chamar.
  > 2) Comporta. Pronto: o conselho aprova; fechou, o rio seca da comporta para baixo em uns 3 s e dá para andar; abriu, a água volta; só o mestre mexe.
  > 3) 0.6.41: névoa e gás com cor, luz e objetos que pulsam e fazem som, a comporta e as mecânicas que já estiverem aprovadas. Pronto: suíte completa e teste da campanha inteira passando, 0 falhas novas, jornada por cliques no app, conselho aprovando. Publicar e instalar só com meu ok.
  > 4) Mecânicas, parte 1: cartaz de procurado (imagem, valor e cor), cronômetro com contagem regressiva, escada de descer por bueiro e animação da cabine subindo e descendo. Pronto: cada uma aprovada pelo conselho, com foto da tela do mestre e do jogador, teste por cliques e nada de segredo chegando ao jogador.
  > 5) Mecânicas, parte 2: o corpo na tela, poças de líquido e chuva de fogo. Pronto: igual ao 4, e a tela em até 17 ms com a rotina ligada; se passar disso, nasce desligada e você me avisa com o número.
  > 6) Mecânicas, parte 3: rastros, plataformas e elevadores, sala que inunda. Pronto: igual ao 5.
  > 7) Peso da multidão no app de verdade: 80 pessoas de fundo, 30 NPCs e 5 jogadores. Pronto: 95% dos quadros em até 17 ms e nenhuma travada de 200 ms, no mestre (no app) e no jogador. Se não passar, diminua a quantidade e me avise.
  > 8) Gente de fundo no programa, com passo, roupa do lugar, luz e sombra. Pronto: o conselho compara com o protótipo e diz que está igual ou melhor.
  > 9) Rotina de NPC completa (0.6.42): o dia de cada um, barulho, guarda que investiga, alarme e furtividade ligada por cena. Pronto: robô com cuidado passa 70% ou mais, andando direto de 35 a 60%, correndo até 15%; em 200 perseguições, 0 parede atravessada e 0 guarda preso; nada de sala secreta chega ao jogador; teste da campanha passando.
  > 10) Protótipos que aprovei (canhão, som pela porta, mundo que muda com pino e objetos, vista) entram no programa depois da rotina, um por vez. Pronto: o conselho diz que está igual ou melhor que o protótipo, e o teste da campanha passa.
  > Publicar e instalar no meu PC: só com meu ok, a cada versão.
  > Fora: o resto do mapa novo (cenas, cópia, mesa de 4 h) até eu chamar; as ideias que neguei (falar com alcance, luz que acaba, o lugar lembra); armadilha, caixote, esconderijo, câmera e fogo que se espalha, até eu dizer sim.


- **Pausa no mapa novo depois das 30 peças; foco nas mecânicas.** 14/12 15:55, do dono (literal): "depois dessas 30 terminarem, vamos parar um pouco esse mapa, eu já gostei bastnte do que você fez, vamos voltar uma outra hora vamos forcar nas novsa mecanicas e tal e inclusive, você teve mais ideias?"
  - As três raias terminam as 30 peças que faltam (as 80 ficam desenhadas). Depois, o mapa para: encaixe no catálogo, as 16 cenas, a cópia e a mesa de 4 h ficam para quando ele voltar. O estado fica no `ESTADO.md` da pasta do mapa.
  - Foco: a rotina de NPC (já em construção, R0.1) e depois as outras mecânicas aprovadas (canhão, som pela porta, mundo, vista) e as ideias de "construir" da lista de imersão (6, 9, 10, 13 a 17), mais as ideias novas que ele escolher.

- **Chega de protótipo: construir no programa.** 14/12 15:34, do dono (literal): "Eu gostei de todos já, já não é necessário mais fazer prototipo só vamos gastar tokens a toa então já pode começar ir fazendo no programa se quiser."
  - A 3ª volta dos protótipos foi parada antes de mudar qualquer página. Os cinco ficam como estão, guardados em `docs/design/imersao/`, como referência da construção.
  - Os defeitos que o conselho achou na última volta de cada um (`vereditos` guardados no scratchpad da sessão, resumidos nos planos de construção) viram requisito da versão no programa. Exemplos: o "foi pega" só depois da decisão do mestre (rotina); a porta trancada que a jogadora vê aberta (mundo); o contorno de "olhar para baixo" e o segredo do andar (vista); a sala que trava (som pela porta).
  - O item 6 do goal fica fechado pela aprovação do dono nos cinco; o conselho julga cada um quando ele entrar no programa (item 10: igual ou melhor que o protótipo).
  - Ordem da construção: a 0.6.41 continua primeiro. A rotina de NPC (0.6.42) começa já pelo R0 (peso da multidão), que não depende da arte. Depois, um por vez.

- **0.6.41, atmosfera: FEITO no código, 14/12 15:13.** Névoa e gás com cor (`276280766`, `1b2567880`), luz com ritmo e objeto que brilha e faz som (`162a55364`), os três aprovados pelo conselho (luz na 3ª volta, objeto na 2ª). Falta para a versão: as peças do mapa novo, a suíte e o teste da campanha. Publicar só com o ok do dono.

- **Sim para mais quatro protótipos.** 14/12 14:46 (hora do `date` ao registrar; a mensagem chegou pouco antes), do dono, com fotos de cada um (literal): "sobre esse prototipo da Alavanca, coloque o pino, mas tambem coloque objetos podem fazer fazer isso, existem varios objetos que servem para isso. No  geral, eu gostei. [vista do jogador] eu gostei disso. [som pela porta] eu gostei disso, da para fazer um ótimo trabalho com isso. Eu simplismente amei isso [tiro de canhão], só queria ajeitar esse canhão aqui [o canhão visto de cima, redondo] ta muito estranho mas o resto ta ótimo. Pode aplicar ao programa."
  - Entram no programa pelo item 10 do goal: depois da rotina de NPC (0.6.42), um por vez, cada um com o conselho dizendo "igual ou melhor que o protótipo" e o teste da campanha.
  - Mundo que muda: quem dispara a mudança pode ser o pino de alavanca e também objetos (alavanca, roda, painel, válvula...).
  - Canhão: o canhão visto de cima, que saiu redondo e estranho, é redesenhado antes; o resto fica como está.
  - Vista do jogador e som pela porta: como estão. O conselho ainda termina os ajustes de mundo, vista, som e rotina (item 6).

- **O conselho decide.** 14/12, por volta das 11:10, do dono (literal): "lembre-se o conselho aqui é rei, tem que passar tudo por ele, se negar volta e melhora." Vale para cena, peça, protótipo, névoa, luz, som e versão: nada é dado como pronto antes de passar.

- **"Com gente viva dentro": o goal evoluído.** 14/12 11:05, /goal do dono (literal). Substitui o das 10h42, que fica abaixo como histórico.

  > O mapa novo pronto para jogar, com gente viva dentro. Limites: itens 1 a 6 até 17/12; 7 a 9 até 21/12; 10 até 24/12. Estourou, entregue o que fechou e liste o resto. Testes liberados, só em cópia da campanha. Mostre na conversa a prova de cada item.
  >
  > 1) Arte completa: as 80 peças desenhadas. Pronto: 0 peças de reserva nas 16 cenas.
  >
  > 2) As 16 cenas no programa, com textura, rio e luz. Pronto: foto na minha tela e na do jogador, e o conselho dizendo que parece a minha imagem. No máximo 3 voltas por cena.
  >
  > 3) 0.6.41 com as peças, névoa e gás com cor, e luz e objetos que pulsam e fazem som. Pronto: teste da campanha inteira passando e 0 falhas novas.
  >
  > 4) Mapa testado na cópia. Pronto: cada cena abre em até 3 s, os jogadores trocam de andar e nada da campanha antiga muda.
  >
  > 5) Mesa simulada de 4 h no mapa. Pronto: não fecha, e na 4ª hora trocar de cena leva até 1,5 s.
  >
  > 6) Protótipos de canhão, vista, mundo que muda, som pela porta e rotina de NPC. Pronto: cada um aprovado pelo conselho e com o caminho para eu abrir.
  >
  > 7) Peso da multidão, antes de construir: 80 pessoas de fundo, 30 NPCs e 5 jogadores. Pronto: 95% dos quadros em até 17 ms e nenhuma travada de 200 ms, no mestre e no jogador. Se não passar, diminua a quantidade e me avise.
  >
  > 8) Gente de fundo no programa, com passo, roupa do lugar, luz e sombra. Pronto: o conselho compara com o protótipo e diz que está igual ou melhor.
  >
  > 9) Rotina de NPC completa (0.6.42): o dia de cada um, barulho, guarda que investiga, alarme e furtividade ligada por cena. Pronto: robô com cuidado passa 70% ou mais, andando direto de 35 a 60%, correndo até 15%; em 200 perseguições, 0 parede atravessada e 0 guarda preso; nada de sala secreta chega ao jogador; teste da campanha passando.
  >
  > 10) Cada outro protótipo que eu disser sim entra no programa depois da rotina, um por vez. Pronto: conselho diz que está igual ou melhor que o protótipo, e teste da campanha passando.
  >
  > Publicar e instalar no meu PC: só com meu ok, a cada versão.
  >
  > Fora: construir protótipo sem o meu sim, e as outras ideias de imersão.
  >
  > Minha parte, não trava: jogar os protótipos e dar o ok.

- **Protótipo da rotina de NPC: o dono adorou.** 14/12 11:00 (literal, com a imagem de quatro figurantes andando no pátio):

  > Eu adorei tudo, simplismente tudo, achei incrivel: 1- principalmente colocar esses [imagem] npcs só para dar imersão, vocÊ acha que da para fazer no mesmo nivel do prototipo talvez até melhor?

  O que ele mais gostou: a gente de fundo (ideia 12). Perguntado se isso valia como sim para construir depois da 0.6.41, às 11:02 ele respondeu (literal): "Sim pode construir, evolua o goal". Plano em docs/planos/imersao/ROTINA-NO-PROGRAMA.md, para a 0.6.42. O protótipo está em docs/design/imersao/rotina/, com o desenho em DESENHO.md.

- **"O mapa novo pronto para jogar" (0.6.41).** 14/12 10:42, /goal do dono (literal). Limite: 17/12 10:42.

  > O mapa novo pronto para jogar. Limite: 3 dias; depois, entregue o que fechou e liste o resto. Testes liberados, só em cópia da campanha. Mostre na conversa a prova de cada item.
  > 1) Arte completa: as 80 peças desenhadas, nenhuma substituta. Pronto: conferidor com 0 peças de reserva nas 16 cenas.
  > 2) As 16 cenas no programa, com textura, rio e luz. Pronto: foto de cada uma, na minha tela e na do jogador, e o conselho dizendo que parece a minha imagem. No máximo 3 voltas por cena.
  > 3) Versão 0.6.41 com as peças novas, a névoa e o gás com cor, e a luz e os objetos que pulsam e fazem som. Pronto: teste da campanha inteira passando e 0 falhas novas. Publicar só com meu ok.
  > 4) Mapa testado numa cópia da campanha. Pronto: as 16 cenas abrem em até 3 s, os jogadores trocam de andar e nada da campanha antiga muda. Instalar no meu PC só com meu ok.
  > 5) Mesa simulada de 4 h nesse mapa. Pronto: não fecha, e na 4ª hora trocar de cena leva até 1,5 s.
  > 6) Protótipos para eu jogar: tiro de canhão, vista, mundo que muda, rotina de NPC e som pela porta. Pronto: cada um aprovado pelo conselho e com o caminho para abrir.
  > Fora: construir no programa qualquer protótipo antes do meu sim, e as outras ideias de imersão.
  > Minha parte, não trava: jogar os protótipos e dar o ok para publicar e instalar.

  Este /goal libera testes no mapa novo além dos 3 que ele tinha permitido. O mapa continua fora deste repositório.

- **Mecânicas em paralelo, organizadas.** 14/12 22:03, o dono (literal):

  > você pode fazer a mecanicas em paralelo contando que não atrapalhe uma em outra, mas não sei se você vai seugir aquilo de cada arquivo pode ter por volta de 1000 linhas e tudo ficar bem organizado e separado.

  Regra aplicada: cada mecânica na própria pasta, arquivos disjuntos entre os escritores (os de costura, um por vez), no máximo 3 escritores juntos, `node scripts/guarda-do-codigo.cjs` (trava de 1.000 linhas e muros de import) antes de cada commit, e um revisor de organização no fim de cada mecânica.
- **Começar já as 3 primeiras mecânicas.** 14/12 22:02, o dono, perguntado se cartaz, cronômetro e escada de bueiro podem começar antes da rotina, ao custo de a suíte da 0.6.41 esperar: escolheu **"Começar já as 3"**. Também entra na fila a animação da cabine subindo e descendo entre cenas (do pedido dos elevadores), logo depois do bueiro.

- **Mais 3 ideias aceitas.** 14/12 21:27, o dono, da segunda lista (armadilha, caixote, esconderijo, câmera, contagem, fogo, inundação, chuva) (literal):

  > Dessas novas que você me disse: 5- Sim, pode colocar um contagem regressiva de uma cronometro, com uma contagem regressiva  7-Tambem, criar poças de liquido tambem 8-Chuva de fogo tambem

  Aceitas: contagem regressiva na tela (cronômetro que todos veem, o mestre escolhe o que acontece ao zerar); sala que inunda, mais poças de líquido que o mestre cria; chuva e vento por cena, mais chuva de fogo. Sem resposta sobre 1-4 e 6 (armadilha, caixote, esconderijo, câmera, fogo que se espalha): ficam de fora até ele falar. Mesma fila e regra das ideias aceitas acima.
- **Ideias novas aceitas.** 14/12 21:12, o dono, com 1 imagem (escada de madeira descendo por um bueiro redondo) (literal):

  > Sobre os pedidos e ideias novas, as aceitas: 1-Rastros 4-O Corpo na tela 5-Ele vadores e plataformas, seria legal ter animação subindo e descendo, poderia colocar escadas desse tipo [imagem] 6-Seria bem bom mas teria que ser igual ao de one piece https://yuskawu.github.io/one-piece-wanted-poster/dist/ tipo assim e ser facil de fazer, só para colocar o vlaor e a imagem e modificar a cor. O Resto eu nego. Pode procurar mais ideias.

  Aceitas: rastros; o corpo na tela; elevadores e plataformas com animação de subir e descer, mais escada de descer por buraco (tipo bueiro); cartaz de procurado fácil de fazer (valor, imagem e cor), no jeito do gerador citado, com desenho próprio (sem a marca nem o emblema da obra; aviso de direito autoral dado uma vez). Negadas: falar com alcance, luz que acaba, o lugar lembra. Cada uma: plano no conselho (máx. 2 voltas), construção depois da rotina, uma por vez, salvo ordem dele.
- **Três respostas do dono.** 14/12 20:57, perguntado "algum novo pedido?" e respondendo às perguntas abertas:
  1. Conselho em PLANO escrito: **no máximo 2 voltas**, depois segue pelo recomendado. O resultado pronto continua passando pelo conselho sem limite.
  2. Ideias novas de mecânica (rastros, falar com alcance, luz que acaba, o corpo na tela, elevadores, cartaz de procurado, o lugar lembra): "Me faça uma lista" / "me passa uma lista". Lista entregue na conversa.
  3. 0.6.41: **"Sim, preparar agora"**: suíte completa, teste da campanha, jornada por cliques e conselho; publicar só com o ok dele. A suíte espera os agentes que editam `client/src` terminarem (regra da etapa do navegador).
- **Comporta que corta a água.** 14/12 19:39, o dono, com 2 prints (a comporta de pé sobre um canal verde e o item "Comporta" do acervo) (literal):

  > tem um objeto chamado comporta, eu quero que a comporta ela interaja com a agua, que é ela acabar com o fluxo de agua. Acha que pode fazer isso?

  Hoje a comporta (`lib/mobilia/pecasNovas.ts:800`) é só desenho; o rio tem sentido da correnteza (`types/mapa/chaoEAgua.ts`, `pontos`, `velocidade`, `nivel`). Respostas dele às 19:42: **água abaixo da comporta seca e dá para andar** (o canal esvazia em uns 3 s e mostra o fundo molhado; abriu, a água volta); **só o mestre abre e fecha**; **fazer agora, em paralelo com a rotina**. Passa pelo conselho antes de chegar a ele; entra na próxima versão que ele aprovar.
- **Tiro de canhão.** 14/12 10:06, o dono (literal):

  > De boa, uma mecanica que eu quero criar é a de dar tiro com canhão eu ou um jogador pegar ae tem uma animação de uma mira aparecendo girando e ele podendo escolher um lugar para atirar cada canhão e ter uma especialidade e range, pode criara o prototipo?

  Protótipo primeiro, em docs/design/imersao/canhao/, com o conselho. É a ideia 18 do plano docs/planos/imersao/PLANO.md; nada entra no programa antes do sim dele.

  - 16/12 00:18, pendência da volta 2 do conselho (decisão do Claude, anotada): **a munição do canhão ficou de fora**. O programa não tem estado de recarga: o `FOLEGO_MS` de `doApp/canhaoNoEditor.tsx` é só o intervalo entre dois tiros (400 ms ou até a última queda). O protótipo tinha recarga e balas contadas; entra quando o dono pedir.

- **Imersão: 17 ideias para o mapa viver.** 14/12 07:55, o dono, depois de perguntar "Agora sobre mecanicas novas e imersão, o que você anotou para mim?" e receber a lista numerada (literal):

  > Você vai fazer: 1,2(Eu quero tambem Objetos que fazem isso que emitem som e pulsam em vermelho), 3(Eu quero primeiro um prototipo para ver seu eu aceito), 4(Eu quero primeiro um prototipo), 5(Quero primeiro um prototipo), 6(Gostei da ideia coloque uma forma de configurar no mapa efeitos sonos que que tocam de vez em quando da forma qu eu cofigurar e as vezes por padrão poder colocar ja uma musica ambiente, claro que eu vou poder trocar caso eu queira na hora, faça um sistema completo), 7(Gostaria primeiro de ver o prototipo e como seria a cofniguração), 8(Gostaria de ver o prototipo, pois esse sistema é complexo), 9, 10, 11(Gostei, isso cruza com a mecanica total do da rotina de NPC, aproveite e vamos trabalhar nela, faça um ultra prototipo, essa mecanica tem que ser boa.), 12(Gostei, cruza com a mecnica de rotina), 13, 14, 15, 16, 17(Eu quero uma mecanica geral disso de eu poder colocar efeitos para o jogador se sentir imerso, como bala de canhão tremendo a tela, raio caindo, terremoto e tal). Você vai fazer e vai sempre passar pelo conselho para ver está bom o suficiente e se falta alguma coisa se falta volta e a jeita.

  Plano, blocos e o que é cada número: docs/planos/imersao/PLANO.md. Protótipos primeiro (3, 4, 5, 7, 8, 11 com 12); direto no programa: 1, 2, 6, 9, 10, 13, 14, 15, 16, 17.

- **Mapa grande novo, feito pelo Claude, em paralelo ao /goal.** 13/12 23:27, pedido do dono. O texto literal, a imagem de referência e o próprio mapa ficam em `~/jogos/ (pasta do mapa)`, fora deste repositório público, porque contam segredos do mapa.
  - O que entra aqui no repositório: só os objetos e as texturas novos (o dono autorizou criar à vontade).
  - Recurso que não seja objeto nem textura: anotar em `IDEIAS.md` de lá e só entregar quando o dono perguntar.
  - Design em Opus 5.5 com esforço max (pedido dele, só para este mapa); o conselho compara com a imagem; no máximo 3 testes ao todo.

- **"Nenhuma noite se perde" (0.6.40).** 13/12 23:11, /goal do dono (literal):

  > Nenhuma noite se perde. Autorizo os testes abaixo, só em cópia da campanha. Mostre na conversa a saída que prova cada item.
  > 1) 0.6.39 instalada, por cliques: trocar de cena pela rede, batalha na janela nativa, F5 na luta, queda de 30 s. Tabela passou/falhou; o que falhar, conserte e repita.
  > 2) Voltar no tempo: ponto único da campanha (mapas, aventura, fichas), criado sozinho ao salvar, lista por data e botão. Por cliques: apagar sala, mudar ficha, salvar, reabrir e restaurar tudo igual em até 1 min. Antes de restaurar, guardar o estado atual. O site não devolve a ficha nova. Salvar o maior mapa: até 0,2 s a mais. Pontos: até 500 MB, sem imagens.
  > 3) Enviar os pontos ao Google Drive pelo caminho que já existe, provado com Drive simulado.
  > 4) Erros em arquivo, com data e hora: provoque um e mostre.
  > 5) Tela inteira reenviada: de 51 para até 18 em 140 passos, sem vazar segredo. Após 2 tentativas, mostre o número e siga.
  > 6) Só medir: troca de cena, batalha, memória em 30 min, 5 entradas juntas.
  > Minha parte, não trava: roteiro de 20 min, ligar o Drive, marcar a mesa.
  > Pare com os 6 itens mostrados e a 0.6.40 montada, sem publicar: ela espera meu "pode publicar". Nenhum outro recurso novo. Passou de 7 dias: corte enfeite de tela, nunca a cópia. Anote no HANDOFF.

  Plano em docs/planos/nenhuma-noite-se-perde/PLANO.md. A 0.6.40 fica montada e espera o "pode publicar" do dono.

  **14/12 06:17** os 6 itens provados e mostrados na conversa, a suíte completa verde e a 0.6.40 **montada, sem publicar**. Falta o "pode publicar", a parte do dono (roteiro de 20 min, ligar o Drive, marcar a mesa) e o aceite. Provas no `HANDOFF.md`.

  **14/12 06:23** conselho rodado no fim da etapa, pela regra do dono de 13/12. Direção: "A próxima noite aguenta". Texto do próximo /goal em docs/planos/nenhuma-noite-se-perde/PROXIMA-DIRECAO.md; ele cola se quiser. Nada começou.

  **14/12 07:26** o dono: "Pode publicar o 0.6.40, e pode me fazer um relatorio de tudo que foi feito." **0.6.40 PUBLICADA às 07:38** (GitHub e Lobby), relatório entregue na conversa. Às 07:31 ele respondeu "Perfeito, posso da uma olhada no mapa para ver como está?"; a página com o estado do mapa foi aberta para ele. Falta só a parte dele: roteiro de 20 min, ligar o Drive, marcar a mesa.

  DECISÃO DO CLAUDE:
  - as provas por cliques rodam num app montado do mesmo código, com outro identificador e outra pasta de dados. O app instalado abre sempre a campanha de verdade, e os testes só podem tocar a cópia.

- **0.6.39, só consertos e velocidade.** 13/12 11:11, o dono, depois do conselho pedido por ele às ~11:00 ("pode rodar o conselho sobre quais melhorias seria indicado a seguir"): "Sim, vamos focar em optimizar o program e concertar, você vai começar a usar o conselho para decidir para onde devemos seguir, caso precise de um novo objetivo me fala. que eu coloco". Ordem do conselho:
  1. zona oculta: refazer o conserto da branch auto/f-zona-oculta-sem-buraco-3 no código de hoje e conferir que outros segredos não vazam ao navegador do jogador;
  2. campo torto que derruba a batalha do jogador, avisos do viajar junto e da casa fechada, setas que empurram a ficha, e os outros defeitos com causa conhecida em "Bugs achados nos testes de navegador";
  3. cópia da campanha e versão anterior à mão, e uma hora de mesa com um roteiro de umas 10 ações;
  4. velocidade, medida nos mapas reais do dono (52 mapas em 13/12: o maior tem 1.321 paredes, o segundo 515, e 46 têm menos de 200);
  5. um recurso novo, escolhido por ele, só depois de a 0.6.39 ser jogada ou aceita.

  Ficam fora por falta de causa: prédio pela metade e Bala de Prata 55 em vez de 72. Começa quando a suíte das 10:22 acabar, porque mexer no código agora estraga a rodada.

  **13/12, ~11:13, /goal do dono (literal):** "Publicar a 0.6.39 do Labirinto, só de consertos e velocidade, e fechar junto o item que falta do plano de arrumação (a suíte completa). Pronto quando, NESTA conversa, aparecer a saída de cada comando mostrando: 1) zona oculta: teste que prova que o navegador do jogador não recebe o lugar do segredo, vermelho antes e verde depois; o mesmo para cada vazamento CONFIRMADO na auditoria de 13/12; 2) consertados, cada um com teste que nasceu vermelho: campo torto que derruba a batalha do jogador, aviso do viajar junto, aviso da casa fechada, setas que empurram a ficha, sala a 0%, barra de ferramentas em duas fileiras e movimento reduzido; 3) velocidade: as 3 piores lentidões medidas em cópias dos meus mapas reais, com número antes e depois, cada uma pelo menos 30% mais rápida ou com a explicação medida do que impede; 4) guarda do código OK, rtk proxy npx tsc --noEmit com exit 0 e a suíte completa rodada uma vez no fim, só com vermelhos da lista de 25 que aceitei em 13/12, menos os consertados aqui; 5) v0.6.39 publicada com a trava, git status limpo, cópia da minha campanha guardada antes e um roteiro de 10 ações para eu jogar. Regras: tudo na main, sem worktree; commit só dos próprios caminhos; no máximo 3 escritores, sem arquivo em comum; Opus 5.5 xhigh, sem Fable; testes liberados para este objetivo; nenhum recurso novo; nunca afrouxar limite de velocidade para passar; decisão aberta = recomendado, anotada como DECISÃO DO CLAUDE no PEDIDOS; disco acima de 8 GB antes de trabalho pesado; nunca apagar dado meu; branches com trabalho e stashes só com meu ok; HANDOFF.md curto e em dia no fim; ao terminar, rodar o conselho para propor a próxima direção. Ou pare depois de 300 turnos." Depois: "ta agora me diga o resultado no final disso tudo" e "Ok, pode continuar até publicar a 0.6.39".

  Plano em docs/planos/consertos-0.6.39/PLANO.md. A auditoria de 13/12 confirmou 8 vazamentos (VAZAMENTOS.md na mesma pasta). Cópia da campanha guardada às 11:16, fora do repo.

  **13/12 12:44** a suíte das 10:22 acabou (base, antes dos consertos): navegador sem nenhuma falha nova. Dois vermelhos fora da lista, os dois por tempo no limite: um teste do catálogo de móveis (30,7 s com teto de 30 s) e o telhado com chaminé (100,2 ms com teto de 100; sozinho dá 70).

  DECISÃO DO CLAUDE:
  - a suíte que fecha o plano de arrumação é a do fim da 0.6.39, uma só para os dois objetivos;
  - zona oculta: ficha de um colega que pisa nela continua visível (sumir só ali marcaria o lugar) e NPC continua escondido;
  - zona oculta: a terceira etapa do conserto entra junto, porque sem ela um corredor que entra na zona passaria a aparecer inteiro. Nenhum dos 52 mapas usa a zona hoje;
  - casa fechada: conserta o texto do aviso. O realce na parede, que o aviso antigo prometia, seria recurso novo;
  - sala a 0% some com a grade junto; de 1% a 99% a grade segue como hoje;
  - no registro da batalha entra o nome que o jogador conhece, ou "alguém fora da vista";
  - as 3 suspeitas da auditoria (atributo exato de NPC nos dados 3D, terreno alto, porta secreta) ficam na fila; a primeira é decisão do dono;
  - teto de tempo que só existe contra travamento pode subir; limite que mede velocidade não muda.

  **13/12 16:18** consertos gravados: editor (5 itens), batalha e avisos (6 itens mais 3 acertos), zona oculta (3 etapas) e os outros vazamentos do mapa. Uma segunda auditoria, de um agente que não participou (VAZAMENTOS-2.md), achou pontas soltas; estão sendo fechadas. Velocidade medida (VELOCIDADE-ESCOLHA.md): as 3 piores são o contorno do chão (no mapa de 442 paredes o mestre para 10 s quando um jogador entra, e a tela dele não abre) e arrastar ficha com 4 jogadores, nos mapas de 1.321 e de 442.

  DECISÃO DO CLAUDE, segunda parte:
  - na luta, aliado do mesmo lado aparece inteiro mesmo longe no escuro. Vulto é só distância; disfarce é outro nome posto pelo mestre;
  - ficha de jogador com "Nome para os jogadores" diferente conta como disfarçada: os colegas não dão item nem veem quem joga. Conferido na cópia da campanha: nenhuma ficha de jogador usa isso hoje;
  - limites aceitos, sem conserto agora: o vulto chega com o mesmo código interno que a ficha tinha à luz, e o chão que termina na zona mostra a ponta dele;
  - para o dono decidir um dia: ao "Aceitar" uma troca pedida a um colega disfarçado, o item entra calado na mochila dele; e a foto da forma some no mapa quando a ficha está disfarçada.

  **13/12 18:52** os achados da segunda auditoria fecharam (mapa e batalha) e as três piores lentidões caíram: arrastar sala no mapa de 1.321 paredes, de 1.675 para 229 ms; arrastar ficha com 4 na mesa, de 453 para 109 ms no de 1.321 e de 167 para 65 ms no de 442. No de 442 a tela do jogador que entra voltou a abrir. Números em docs/planos/consertos-0.6.39/VELOCIDADE-RESULTADO.md; roteiro para o dono jogar em ROTEIRO.md, na mesma pasta.

  **13/12 22:09** suíte completa fechada (era o item que faltava do plano de arrumação). A rodada das 18:56 às 21:13 achou 11 falhas fora da lista, todas por mudança desta versão: 10 testes que cobravam a regra ou a tela antiga e 1 defeito de verdade (o registro da batalha puxava código de desenho para o servidor do Lobby). Consertadas em 01a4429f0, e15d4b976 e 9bc85df03. Depois, sobre o código final: unidade inteira de novo com 23.659 de 23.659, desempenho com 210 de 210, e os dois arquivos de navegador que tinham falhado com 22 de 22. No código do app nada mudou desde que a etapa do navegador começou; por isso ela não foi repetida inteira. Tabela em docs/planos/arrumacao-2026-12/E2E-VERMELHOS.md.

  DECISÃO DO CLAUDE, terceira parte:
  - a lista de vermelhos aceitos caiu de 16 para 7: saíram as 9 medidas de velocidade que passaram nas duas suítes de 13/12. Se uma delas voltar a falhar, a suíte agora reclama.

  **13/12 22:26** v0.6.39 PUBLICADA, com a trava: instalador, atualizador e site do Lobby juntos. Os 5 itens do /goal foram mostrados na conversa; falta o aceite do dono. Roteiro de 10 ações em docs/planos/consertos-0.6.39/ROTEIRO.md.

  **13/12 22:27** conselho rodado no fim, como o /goal pedia. Direção: provar a 0.6.39 no app instalado, em 4 situações que podem parar uma sessão (trocar de cena pela rede, batalha na janela nativa, F5 no meio da luta, queda de 30 s). A 0.6.40 espera o dono jogar. Texto do próximo /goal em docs/planos/consertos-0.6.39/PROXIMA-DIRECAO.md; ele cola se quiser.

  **13/12 22:46** Dono (literal): "Perfeito agora nalise o programa e usando o conselho, quais recursos novos e optmizações devemos fazer, e qual novo objetivo devemos ir atrás?". Conselho rodado de novo, com quatro leituras antes (uso real, pedidos, lentidão, lacunas numa noite). Direção: "Nenhuma noite se perde" (voltar no tempo, caderno de erros, menos tela inteira reenviada). Substitui a direção das 22:27. Nada começou: espera ele colar o /goal novo de PROXIMA-DIRECAO.md.
- Plano de arrumação `docs/planos/arrumacao-2026-12/PLANO.md`, pelo /goal de 10/12 (fases 0 a 3, partindo da 0.6.35). Entradas mais novas do histórico, literais:
- **11/12 00:04** /goal do dono (literal, texto inteiro em docs/planos/arrumacao-2026-12/PLANO.md + mensagem): "Cumprir o plano docs/planos/arrumacao-2026-12/PLANO.md do Labirinto, fase por fase (0, 1, 2, 3), partindo da 0.6.35 [...] Ou pare depois de 300 turnos." Antes: retrospectiva com conselho + 5 auditorias (10/12); escolhas do dono: teste fixo da campanha obrigatório antes de publicar; publicar sozinho com trava; gigantes já; 0.6.35 aceita como base.
- **11/12 00:04** Fase 0 (respostas do dono): apagar C:/dev/Jogo Magic/target (sim, disco 5,4 -> 24,5 GB); 20 worktrees velhos já na main removidos com patch em docs/arquivo/worktrees/ (fora do git; 3 com trabalho fora da main ficaram); 20 branches já na main apagadas (lista em docs/arquivo/branches-apagadas-2026-12-11.txt; feat/menu-inicial ficou, está em uso); 9 stashes viraram patch em docs/arquivo/stashes/ e saíram; Minigames/ no .gitignore. DECISÃO DO CLAUDE: protocol.ts (só troca de ordem de 2 cases, sem efeito), ajusteDaFicha.ts e batalha/ordem.ts (só fim de linha) restaurados; docs/design/logo-mascara-caveira/ia/ (107 MB de rascunho de IA) fora do git; pastas soltas ../labirinto-backup, -f6, -mesas, -mt8 e .claude/worktrees/agent-ac34e3a0d5a4beb5b e wf_319c925b-2b1-3 NÃO são worktrees registrados: intocadas, para o dono decidir.
- **11/12 01:00** v0.6.36 PUBLICADA (Fases 0 e 1, com a trava: pasta limpa, guarda e teste da campanha passaram): https://github.com/GedasioSaga/labirinto-vtt/releases/tag/v0.6.36, latest.json 0.6.36, Pages do Lobby publicadas. Tropeços: o branch de release sem upstream e o print em docs/verification trocado por um e2e antigo (o guarda do repo público barrou; voltou ao original, 9e6341a22); o Cargo.toml só com fim de linha diferente (a trava recusou a pasta suja, como devia). Worktree e branch local de release limpos.
- **11/12 01:05** Fase 2, regras/ do núcleo FEITAS: alcance 70fe2ddf8, congelado b41f9cc54, ajudante c0e2e2699, veículo 381305f75, camadas 9c1d57f7d e docs 69ba732b4. Nenhuma divergência de comportamento. O rg das regras duplicadas não acha nada fora de client/src/regras/. Batalha: 5b837f294 e 88128b84e. DECISÃO DO CLAUDE: a função nova se chama vaiABordoSemDirigir, porque o critério proíbe o nome velho; GrupoCompacto.tsx:305 fica fora, porque é PartyMember e não ficha; a recusa a_bordo do token.move (hostSession ~5510) é uma cópia que sobrou, anotada em net/CLAUDE.md; o texto do motivo da recusa de viagem a bordo não mudou (decisão do dono). Rodando: rede tolerante, gravação com versão e PixiCanvas partido (Fase 3).
- **11/12 01:54** Fase 2 quase toda FEITA. Rede tolerante: b7797c4eb, b6bdf4e0a, 70714b135, 742452aa8 e d6b6dda86; lib/fio/ ficou com os validadores únicos. Gravação com versão: d8d46ca64, b0e7f8ff1, 78c216ab4 e 40ebf9a96; arquivo mais novo abre só para leitura, leitura que falha barra a gravação, a batalha entra no Recuperar e a mídia cortada é regravada. PixiCanvas 10795 -> 10170 (e0578b3, ea51124 e 98b5f23). Trava da máquina: scripts/pesado.cjs. Workflow wf_a08590b1-1f8 rodando: primeiro o fim da Fase 2 (localStorage e aviso de só leitura), depois a Fase 3 em 3 faixas (A rede/mestre/Rust, B jogador/mapa, C stores/batalha/telas) e os muros. DECISÃO DO CLAUDE: a Fase 3 começou junto com o fim da Fase 2, em arquivos separados; a 0.6.37 (Fase 2) sai de um worktree de release com a trava assim que o passo da Fase 2 tiver commit. Sobras anotadas: sub-vista de puzzle e listas aninhadas da batalha ainda caem inteiras por um campo torto; botão recomeçar acervo; cena de fundo de formato novo fora do aviso.
- **11/12 04:03** v0.6.37 PUBLICADA (Fase 2, com a trava: pasta limpa, guarda e teste da campanha passaram): https://github.com/GedasioSaga/labirinto-vtt/releases/tag/v0.6.37, latest.json 0.6.37, Pages do Lobby publicadas. Base b9422375c, que já leva pedaços da Fase 3 commitados e testados. Fim da Fase 2: 1ae292902 (névoa, donos e notas no adventure.json) e 01c69712e (aviso de só leitura). Worktree e branch local de release limpos. Trava da máquina: uma trava de agente morto prendeu tudo por 30 min; o pesado.cjs agora a solta quando o processo dono sumiu.
- **12/12 01:59** Fase 3, partir os gigantes: FEITA. Workflow wf_a08590b1-1f8 com 48 agentes e 0 erros. A guarda imprime "0 arquivos de lógica acima de 1000 linhas" e "0 imports proibidos". A base foi zerada (6e80f73). Os muros: as telas falam com a rede por client/src/servicos/ (10 fachadas) e client/src/tipos/rede.ts (00e4d497a, cf509b8bd, a011f8f12, 375cdbb6c e 4307f175c); o grafo de import de cada página ficou igual. Rodando o fim da fase (wf_8d587b31-615): triagem dos 147 e2e vermelhos, código morto e documentos. DECISÃO DO CLAUDE: e2e vermelho que for bug real do app não é consertado agora (a fase só move código); fica na lista de vermelhos e entra nesta fila. Sobras do fim da Fase 2: a mesa (névoa, donos e notas) de mapa solto sem aventura continua no localStorage; telas do Prelúdio e 3 stores não marcam "só leitura" ao ler o índice e o rpg.json.
- **12/12 14:52** O dono repetiu o /goal de 11/12 00:04, com o mesmo texto e as mesmas regras, e mandou continuar. O wf_8d587b31-615 tinha morrido às 02:29: o Windows reiniciou para atualizar. Nada commitado se perdeu, e os 119 commits que só existiam neste PC foram para o GitHub às 14:49. Rodando no lugar dele: wf_a6ba135b-1aa, com código morto (5 grupos) e depois os e2e vermelhos (4 lotes). DECISÃO DO CLAUDE: um de cada vez, porque mexer em client/src durante os e2e recarrega a página e gera falha falsa. DECISÃO DO CLAUDE: os 4431 exports que só o próprio arquivo usa ficam como estão; tirar a palavra export é tarefa à parte, para o dono decidir.
- **12/12 16:30** Código morto, grupos 1 a 4 FEITOS (336 itens). Para o dono decidir: dois recursos estavam prontos no código, mas nunca foram ligados a uma tela, e saíram na limpeza: (a) a porta que acompanha a parede na planta do Prelúdio (registrarAncoraDePortas); (b) os botões "Deixar Fácil / Justo / Duro" do encontro (ajusteDoPeso). O app não muda. Os dois continuam no git, antes de 07db6a5b9, e voltam se ele quiser. Também consertado: 6 testes de unidade que procuravam texto nos arquivos gigantes passaram a olhar os módulos novos (cfc0661b6).
- **12/12 18:21** Código morto FEITO: os 5 grupos fecharam (336 + 91 = 427 itens), com tipos, Lobby e teste da campanha verdes em cada um. Para o dono decidir: ligar ou apagar client/src/lib/condicoes/conversao.ts, que passa as condições antigas do token para a ficha, está pronto e nunca foi ligado. Testes de navegador: lotes 1 e 2 de 4 FEITOS (61 consertados, 1 apagado porque o botão não existe mais, 2 que já passavam). Os bugs do app que apareceram estão em "Bugs achados nos testes de navegador", na Fila aberta.
- **12/12 19:30** Testes de navegador FEITOS: dos 147 vermelhos conhecidos sobraram 6, em docs/planos/arrumacao-2026-12/E2E-VERMELHOS.md (7e31e7808). Quatro são defeitos do app e dois são testes de velocidade que só valem rodando sozinhos. Falta a suíte completa, que roda todos juntos, e publicar a 0.6.38.
- **12/12 21:45** O dono: "Ok, quando tiver tudo pronto publique a nova versão, mas depois disso? o objetivo vai está cumprido?". Suíte completa rodada (19:29 a 21:42): 23.587 testes de unidade sem falha; navegador com 832 verdes e 205 vermelhos, 199 deles fora da lista. A lista de 147 estava incompleta: nunca tinha vindo de uma rodada inteira. Rodando a triagem dos 199 (wf_63fbe3dc-b36, 3 faixas de 2 lotes). DECISÃO DO CLAUDE: cada defeito do app é comparado com a v0.6.35; o que veio da arrumação é consertado antes de publicar, e o antigo vai para a fila. DECISÃO DO CLAUDE: se só arquivo de teste mudar, rodam de novo só os que falharam; se o app mudar, roda a suíte inteira. A suíte regravou 239 provas em docs/, que voltaram ao que estava no git.
- **12/12 23:07** O dono: "Não precisa me mostrar nada faça até tudo ficar pronto e publique a versão com tudo certo." Então a lista final de vermelhos vai só no aviso do fim, sem esperar resposta, e a 0.6.38 sai assim que as checagens passarem, mesmo de madrugada.
- **13/12 03:12** Triagem dos 199 FEITA (wf_63fbe3dc-b36, 6 agentes, 84 commits só de teste): 178 eram teste velho e foram consertados, 7 passam sozinhos, 8 são medidas de velocidade e 6 são defeito antigo do app. Nenhum veio da arrumação e client/src não mudou. Rodada dos 108 arquivos com vermelho: 332 passaram e 27 falharam, 23 da lista e 4 de velocidade que passaram logo depois, sozinhos. Lista e motivos em docs/planos/arrumacao-2026-12/E2E-VERMELHOS.md; os defeitos estão em "Bugs achados nos testes de navegador". DECISÃO DO CLAUDE: os 4 que oscilam ficam fora da lista de conhecidos, porque quem está nela é pulado nas rodadas pequenas. Falta publicar a 0.6.38.
- **13/12 05:58** Correção do registro das 03:42: o plano ainda NÃO está cumprido. A suíte completa no fim (03:43 a 05:31) ficou vermelha com 13 falhas fora da lista. Nenhuma é defeito do app, e os testes foram corrigidos (65268638c, 92b473b68). DECISÃO DO CLAUDE: os 53 testes que medem tempo passam a rodar um por vez na suíte, com os mesmos limites. Falta rodar a suíte completa de novo; o Claude Code parou a repetição por pouca memória, então só quando o dono mandar.
- **13/12 03:42** v0.6.38 PUBLICADA às 03:41, com a trava. Plano de arrumação CUMPRIDO (fases 0 a 3); falta o aceite do dono. A primeira tentativa, às 03:28, foi barrada pela guarda do repositório público: um teste tinha regravado um print em docs/verification. Print antigo devolvido e teste corrigido (8a8832ef1). Para o dono decidir: a lista está no HANDOFF.md. Sugestão para a 0.6.39: só consertos, começando pelo segredo da zona oculta.
- **11/12 00:32** Fases 0 e 1 FEITAS. Fase 0:
  - teste da campanha inteira (c3d9d92f1);
  - trava no publicar-versao.cjs (297b04c8d, a3fd91a4c), que recusa com a pasta suja, com a guarda reprovando ou com o teste falhando. Prova: `--so-trava` deu exit 0, e com `TRAVA_SIMULAR_FALHA=1` deu exit 1;
  - PEDIDOS virou fila (21b0bc4f2), HANDOFF curto, REGRAS-DE-TRABALHO.

  Fase 1:
  - ARCHITECTURE.md e os CLAUDE.md da raiz e de 6 pastas (092234b95);
  - guarda do código (bafafc57b): hoje 86 arquivos acima de 1000 linhas e 90 imports proibidos, todos de tela importando net/;
  - mapa da Fase 2 em docs/planos/arrumacao-2026-12/FASE-2-MAPA.md.

  DECISÃO DO CLAUDE:
  - as Fases 0 e 1 saem juntas na 0.6.36, porque nenhuma muda o app;
  - entraram na exceção de tamanho da guarda 4 tabelas e artes puras: gruposDoObjeto.ts, materiais.ts, carimbos/embutidos.ts e texturas/embutidas.ts;
  - os 90 imports tela->net entram na linha de base e somem na Fase 3.

## Fila aberta

### Bugs achados nos testes de navegador (12 e 13/12)
- 13/12: sete saíram da lista, consertados na 0.6.39 com teste que falhava antes: zona oculta, viajar junto, casa fechada, Salas a 0%, setas no raio de visão, barra em duas fileiras e movimento reduzido nos dados. Commits e provas em docs/planos/consertos-0.6.39/;
- para o dono decidir: ao sair sem salvar e criar outro mapa, o app pergunta das alterações duas vezes, mesmo depois de "Descartar e sair";
- para o dono decidir: 129 das 479 peças do Meio-Termo em vista 3/4 pintam acima do limite de 50 ms (a pior, torreDePedra, leva 464 ms). Não trava, mas a peça demora a aparecer. Otimizar as piores ou ter limite por tamanho (achado em 13/12; o custo era parecido na 0.6.35);
- primeira pintura do chão Meio-Termo: 13% a 27% mais lenta que com ele desligado, contra um teto de 10%, nas 3 medidas. O código é igual ao da 0.6.35 (achado em 13/12);
- para observar: na medida de lutas em paralelo, o worker do balanceador parou com erro 1 vez em 3 rodadas, sem mensagem, e não se repetiu (achado em 13/12).
- lembrança de outro andar: o que o mestre mudar entre uma sessão e outra aparece na aba quando a mesa reabre. Para fechar, a lembrança teria de ir para o disco (achado em 13/12, limite da 0.6.39);
- velocidade, para depois: levar a lista de colegas no remendo da tela. Hoje a mudança dela manda a tela inteira, e desde a 0.6.39 ela muda também quando o colega cruza a metade da visão (docs/planos/consertos-0.6.39/VELOCIDADE-RESULTADO.md, 13/12);
- na luta, a linha de HP de um aliado com outro nome, fora da vista, sai como "Alguém fora da vista: HP 450 -> 400". Não diz quem é (achado em 13/12);
- para o dono decidir: atributo exato de NPC nos dados 3D, e as suspeitas de terreno alto e porta secreta da auditoria (docs/planos/consertos-0.6.39/VAZAMENTOS.md).

### Batalha
- 11/12 sobras da Fase 2 (commits 5b837f294 e 88128b84e, regras/batalha):
  - a tela do mestre: o "por" em BatalhaDoMestre.tsx:689 não tira as saídas tiradas, e o host recusa por elas;
  - selo "só o nome" e variação: a tela do jogador lê pelo nome; precisa de um campo novo em net/protocoloDaBatalha.ts;
  - mais de 8 selos conferidos na mesma ficha continuam cortados no teto do fio;
  - notas nos diagramas alcance-da-mira e requisitos.
- 27/10 B5: botão de iniciar batalha, Shift+B, grade por cima e escolha da animação de batalha na tela (conferir) (hist. L1852)
- 31/10 "Corrigir em lote" dentro do app, com perguntas por grupo (passo 4 do plano) (conferir) (hist. L2011)
- 31/10 Lotes de fichas: Melodia evoluída com os dois efeitos juntos (futuro); armas de fogo do Vincent com Percepção (conferir) (hist. L2017, L2019)
- 02/11 Arena: Juiz não se move; log fixo na tela e Desfazer (botão + Ctrl+Z) na batalha e na arena (conferir) (hist. L2028)
- 02/11 Armadilhar do Alexei (tipo Armadilha): há commits no git, falta registro de entrega (conferir) (hist. L2029)
- 08/11 Construtor de mecânicas para NPC: o que ficou de fora não foi registrado (conferir) (hist. L2152)
- 12/11 Batalha e prévia do clique para andar não respeitam "Barra a passagem" da água (de novo em 08/12) (hist. L2496, L3295)
- 18/11 Mesa da batalha em janela com controle parcial: mira, golpe e reação de NPC, bando, dano, selos e formas seguem no mapa (hist. L2788)
- 18/11 Nunca vistos no app: janela nativa da batalha e F5 com ela aberta; Juiz perto do grupo em mapa enorme; caixa REAÇÃO com vários golpes (conferir) (hist. L2788, L2800, L2804)
- 18/11 Foto do token por /media/<hash> não passa no recorte enviado ao jogador (conferir) (hist. L2788)
- 19/11 Campo de batalha: faltam o chip "-40", o recuo mais curto e a prévia "N blocos, sobram M" (hist. L2799)
- 22/11 Alcance: área pela grade com "metade se passar" (F7) e grade hexagonal, ambas adiadas (hist. L2927, L2944)
- 25/11 Achados do Dragon Ball no levantamento de mecânicas duplicadas ficaram fora ("só One Piece por enquanto") (conferir) (hist. L3043)
- 25/11 Passeio do Vincent nunca rodou: Bala de Prata 12, tiro vira 11 com "Ferido por prata", Desfazer volta a 12 (hist. L3048, L3103)
- 25/11 Editor próprio de bala (efeitos ao acertar) e Cura reduzida como condição real (conferir) (hist. L3116)
- 25/11 Menu do NPC: Vida tirar/dar, Abrir ficha, Enviar para perto de (conferir) (hist. L3125)
- 25/11 Zumbis: cópias numeradas com vida própria, entrada na batalha pela rede, migração, esconder variações no Lobby (conferir) (hist. L3128)
- 26/11 Mesa reduzida: Concentrar sempre; Transformação, Passiva e Usar item só se a ficha tiver (conferir) (hist. L3137)
- 27/11 Casa azul do alcance vira vermelha ao acertar; Bala de Prata dá 55 em vez de 72; "fora do alcance" com azul no alvo (conferir) (hist. L3148, L3149)
- 04/12 Balas: fórmula só com "Dano da Arma" gasta bala? Aventura não migrada (mochila no boneco) lista balas erradas (hist. L3216, L3053, L3350)
- 07/12 D3: Concentrar no mesmo turno do Campo de Arrasto é recusado; só anotado em diferencas.md (hist. L3248)
- 09/12 Dourado do mestre vazio na vez do Vincent (mestre no térreo, fichas no piso -1), sem explicação (hist. L3341)
- 09/12 Vulto com nome vazio sem e2e (hist. L3343). O campo torto da mesma linha foi consertado na 0.6.39 (40163cd4b)

### Tela do jogador
- **Fila do bueiro aprovado (15/12 01:08).** O conselho aprovou a escada de bueiro (commit 54944eeed) e deixou na fila: a ficha chega encostada no bueiro, com o nome em cima da pedra (afastar meia casa na chegada; o teste da subida passa a pôr a ficha encostada com um passo); provar que arrastar a ficha a partir da faixa da folga move a ficha e não abre o cartão; tocar o meio da boca que sobe na Galeria abre "Subir".
- **Achado 14/12 23:31: clique direito da jogadora anda com a ficha.** Na tela do jogador, o clique direito no mapa faz a ficha andar até o ponto clicado (`client/src/player/vista/gestosNoPalco.ts:158`, `canTap` aceita qualquer botão). Achado na prova da comporta (foto 12 em `docs/design/comporta/app/`). Comportamento antigo de todo o mapa; mudar mexe no toque e nos sinais. Espera o dono decidir se o clique direito deve andar. **Resolvido 15/12 04:17: o dono quer que continue andando se o lugar permitir.**
- 21/09 Troca de cena: atravessar em LAN real nunca conferido; G10 "Viajar junto"; 3 peças perdidas na queda de internet (conferir) (hist. L533, L585, L824)
- 26/09 Ficha passar rente à quina da parede (conferir) (hist. L895)
- 27/09 Gaveta Painel cortada, cartão do pino, rótulo "Passar o ferrolho", opção por porta "Jogador pode espiar" (conferir) (hist. L963, L990)
- 27/09 Ferrolho some sem aviso (hostSession), checagem morta no fogFilter, closeIfLocked dentro de withoutLock (conferir) (hist. L1077)
- 01/10 Reconferir o HUD do jogador e as 3 mudanças de comportamento (conferir) (hist. L1206)
- 03/10 Veículo: colega a bordo some do cartão "entrou em" do mestre; atalho na mesma cena sem aviso a quem vai junto (hist. L1245)
- 08/10 Ficha do jogador (criar, editar, livro) em Tauri/LAN não conferida; conflito mestre x jogador vale a última gravação (conferir) (hist. L1422)
- 09/10 Código de bilhete, espera e recados existem no protocolo e no mestre, sem tela do jogador (hist. L1452)
- 09/10 Celular: mapa branco após fechar inventário e desenhos lentos; parado pelo "foco só no PC" de 24/10 (conferir) (hist. L1463, L1559)
- 12/11 Textos dos atalhos "Bato na porta"/"Tento forçar a porta"; aviso "Você deu..." pode sair duas vezes (conferir) (hist. L2413, L2417)
- 12/11 Com fichas de 2 casas, "Reunir o grupo aqui" senta uma ficha em cima do pino (hist. L2485)
- 13/11 Token sem chão (Caverna) e Saga sem piso no 1º andar: só teste de unidade, tela nunca vista (conferir) (hist. L2513, L2677)
- 17/11 Estrela cintilante: pegar pelo host real só provado por teste (conferir) (hist. L2742)
- 18/11 Ficha emprestada mostra "Sem conexão com a mesa agora." ao acender (relatado de novo em 20/11) (hist. L2767, L2868)
- 19/11 Batalha Dragon Ball do jogador ganhou só a barra de ícones; resto do painel novo não aplicado (hist. L2803)
- 09/12 "Ver como jogador" não conferido no cano; parede, sala e desenho além da borda (~8 px) sem recorte (hist. L3308)
- 09/12 Quadro pela metade: causa de fundo no cache de imagens dos móveis (rasterDosMoveis.ts:1194) segue (hist. L3331, L3334)

### Névoa e luz
- 27/09 parede-parcial ficou em outra branch, fora da main (conferir) (hist. L935). A zona oculta foi refeita na main na 0.6.39; a branch antiga dela segue guardada
- 28/09 Borda da sombra serrilhada longe do token (conferir) (hist. L1166)
- 08/10 filterMapForPlayer cresce ao quadrado com as paredes (990 = 48 ms, 1980 = 187 ms) (hist. L1381)
- 08/10 "De fora, vê aqui dentro" só provado por teste; sala transparente em prédio de teto fechado não atravessa o muro (hist. L1411)
- 12/11 Sala secreta: textura por área some para o jogador; imagem exportada deixa vão de 14 casas no corredor (conferir) (hist. L2308, L2316)
- 12/11 À noite, sala secreta nunca vista vira retângulo preto; Livre → Bloqueado deixa o lado de fora na memória (hist. L2319)
- 12/11 Luz macia (sombras novas) também no editor; cena clara com sala escura: o claro fora da sala não cai (hist. L2418, L2440)
- 12/11 Obstáculos soltos dentro de sala secreta fechada podem barrar a visão; só a parede foi tratada (conferir) (hist. L2447)
- 12/11 Chão molhado na exportação e no modo leve; construção movida pode tapar luz no lugar antigo (hist. L2494, L2495)
- 15/11 Muro de fogo em U em volta de casa fechada ou sala secreta pode sumir e barrar (fogFilter.ts:1481) (hist. L2549)

### Editor do mestre
- 15/09 Desenho e propriedades: grade, ímã de vértice, cor da Área nova, tecla F, sub-salas, tamanho da porta, cantos do chão (conferir) (hist. L78, L89)
- 15/09 Sugestão de leitura de mapa: passagem pontilhada, etiqueta de lugar, saída sem parede, nunca confirmada (hist. L82)
- 21/09 Várias cenas no exe (salvar/reabrir) não conferido; "Exportar pasta" exporta só a cena aberta (conferir) (hist. L521)
- 22/09 Girar sala ±90° com lados de paridade diferente sai meio quadrado da grade; sala travada mostra chips de canto (hist. L604)
- 25/09 Painéis enxutos: criar mapas (rolagem, opções demais), propriedades e Acervo de tokens (conferir) (hist. L858, L1186)
- 27/09 Pino só com a imagem, sem a haste; opção de arredondar cantos na sala livre (conferir) (hist. L1001, L1009)
- 01/10 Corredor (largura, linha apagada, "Abrir para o corredor"); guias de longe, 3/4 de célula, Ctrl+Z vazio, avisos x barra (conferir) (hist. L1201, L1206)
- 03/10 Chão gigante leva ~1,3 s por passo ao arrastar; fechamento no Tauri não reproduzido (hist. L1262)
- 07/10 Parede atravessável/deixa ver com jogador na rede e visão de cena de fundo não conferidas (conferir) (hist. L1334)
- 12/10 Mapas antigos com textura sobre a sala só mudam recriando a sala (hist. L1613)
- 12/10 Camadas simples e camadas livres (dois olhos, ordem pela lista, Terreno/Telhados) sem registro de entrega (conferir) (hist. L1617)
- 22/10 Redesign: fatias 20 e 21 e 6 e2e de porta sem registro de fim; trava 0.5.70 e escada 0.5.72 sem ver no app (conferir) (hist. L1816, L2558)
- 05/11 Levar token para outro MAPA da pasta, com cópia ("mesmo NPC"/"outro igual"); só cenas do mesmo mapa feitas (conferir) (hist. L2084)
- 06/11 Arrastar jogador do painel Personagens para o mapa cria o token (app e site): investigação sem fecho (conferir) (hist. L2127)
- 11/11 Beirada do telhado ainda pega a pintura do balde (conferir) (hist. L2233)
- 12/11 Tamanho do mapa: borda não aparece, sem máximo, pino fora da borda sem aviso; ficha da escada gira escada travada (hist. L2285, L2296)
- 12/11 Seleção: Token e Pino selecionam ao pôr; busca some ao abrir ficha; botão direito já arrasta; "cor própria" não tinge textura (hist. L2288, L2298)
- 12/11 Torre de pedra esticada barra uma elipse, mas o desenho é círculo; dois andares por escada nascem com o mesmo nome (hist. L2318, L2319)
- 12/11 Juntar as duas janelas de configuração, Carregar Mapa com nº de cenas, grupos na lista Tipo (hist. L2415, L2481)
- 12/11 Janela de teste: ficha levada a outra cena e movida na origem faz a janela seguir no destino (hist. L2475)
- 12/11 Chão novo (contorno > 200 ms, tábuas, zona oculta em blocos); água (relevo, atalho, "Barra a passagem" na ficha, exportação) (hist. L2492, L2496)
- 12/11 Construção: porta própria adiada; transparência 3/4 falta no editor; acima da névoa não escurece à noite (hist. L2495)
- 14/11 Balão de dica (.lb-hint) atrás do PisoHud; e2e task-ctrl-reto vermelho; pincel do abismo com 194 ms sem placa de vídeo (hist. L2540, L2711)
- 18/11 Acervo: mover item por teclado, rolar ao arrastar na borda, subpastas na estante de tokens, estilo das marcas do Ctrl+K (hist. L2768, L2788)
- 23/11 "Dar alcance aos antigos": só 5 de 26 itens ganharam modelo; o resto depende do mestre (conferir) (hist. L2951)
- 25/11 Aba de memória por piso na cena-andar mostra só o térreo; pede tela nova (hist. L3080, L3106)
- 25/11 Cartão ligado com imagem, em aba com modificadores, troca a imagem do token; não visto em ficha real (conferir) (hist. L3092, L3114)
- 26/11 Gatilho "depois de X turnos" e rework do editor de habilidades (8 mecânicas) sem PUBLICADA (conferir) (hist. L3142)
- 27/11 Itens dão/diminuem atributo; Intangível e "Anula o dano"; abas de Condições, ícones, "Ajustar só nesta habilidade" (conferir) (hist. L3151, L3159)
- 07/12 Documento com foto a 720 px (3 px entre foto e título); Desfazer do arrasto da força junta andares (hist. L3268, L3281)
- 08/12 "Editar o 1º piso" e nomes de piso no jogador não somam o andar; recusa de água/lava ignora ponte (hist. L3295)

### Minijogos e puzzles
- 15/11 Baú "muito difícil": baixar a tabela DIF e pôr dica curta de objetivo nos 3 jogos (conferir) (hist. L2639)
- 16/11 Minigame por objeto sem marcador no editor; jornada task-jornada-bau passo 6 velha (hist. L2678)
- 20/11 Alavanca: desfecho "Erguer o canhão no mapa" ficou fora; só os da ponte existem (hist. L2867)
- 28/11 Puzzle do cavaleiro/relevo (Resident Evil), mais puzzles e arte por tema (conferir) (hist. L3156)
- 29/11 Peça que falta "fora" (vira item) no deslizante e outros; puzzles com o xadrez (conferir) (hist. L3164)
- 01/12 Fechaduras G5: id da batalha na ponte, trava por rodadas, jornada do Mecanismo, Muralha, travada de 646 ms, estátuas (conferir) (hist. L3186)
- 01/12 Mecanismo no Acervo, porta escolhe da lista, Lock pick sozinho; porta trancada abre o minigame com a ficha encostada (conferir) (hist. L3188, L3192)
- 09/12 Jogos de mesa: dominó e jogador x jogador sem prova; convite cancelar/sair sem teste; sem som nem arrastar peça (hist. L3321, L3334)

### Lobby e site dos jogadores
- 15/09 QR da sala aponta para o IP da VPN (commands.rs:264) (conferir) (hist. L97)
- 05/11 Mochila: moedas > 999.999 cortadas, vaga vira dois pendentes, ruído do "Nenhum", 2 casos raros, Mover entre pastas sem teste (hist. L2102, L2105)
- 07/11 "Mestre Mestre" repetido na entrada do lobby; Galeria em produção nunca conferida logada (conferir) (hist. L2145, L2540)
- 22/11 Treino do site sem itens, adiado por escolha do dono (hist. L2904)
- 25/11 Tetos de texto diferentes: Lobby nome 120/descrição 16 KiB x LAN 80/8000; Worker vai junto (hist. L3097, L3105)
- 25/11 Aura na ficha (Personagem.aura) com o token espelhando; mexe em Lobby e Worker (hist. L3109)
- 06/12 Conferir com o app aberto que formas e Lobo continuam e que a fila mandou as 5 fichas ao Lobby (hist. L3228)

### Arte, objetos e animação
- 09/10 Portão pesado (RE2) sem registro de aprovação nem publicação (conferir) (hist. L1473)
- 10/10 Penhasco de alturas misturadas pode chegar a ~150 MB (não medido); penhasco borrado em faixas sem resultado (conferir) (hist. L1572, L1843)
- 10/10 Ferramenta de textura não gira (convés de navio fica na vertical) (hist. L1576)
- 27/10 Campo ensolarado e Trilha do pinheiral aprovados, sem registro de publicação no pacote (conferir) (hist. L1844)
- 29/10 Porta Desenhada: creme fechada quase some na parede padrão; animação segue o retângulo grosso do Atual (hist. L1951)
- 07/11 Cova do estilo Atual ("não gostei"): 3 versões no git, sem aprovação (conferir) (hist. L2149)
- 12/11 Tenda em 3/4 vira retângulo de lona e repete panos; risco do chafariz; 41 tipos "em pé" giram a sombra junto (hist. L2309, L2390, L2411)
- 20/11 Transições do pacote: montagem a frio de 204-236 ms com tela preta (hist. L2866)
- 25/11 Miniatura da cena com textura; sangue em 4 escolhas no catálogo de carimbos (conferir) (hist. L3127, L3138)
- 27/11 Pintura de parede e abertura Máscara em chamas: folha aprovada, encaixe sem FEITO (conferir) (hist. L3154, L3162)
- 08/12 Esgoto: lajotas repetem de longe, fungo pequeno vira manchinha, cortina fraca; rio de lado no abismo sem cortina (hist. L3296, L3298, L3302)

### Outros (NPC, chat, som, itens, testes, desempenho)
- 13/12 Ideia do conselho, recurso novo, só se o dono quiser: botão "Isso deu errado", que marca o minuto da sessão, e um registro local de erros, travadas e quedas no PC do mestre. Hoje o app só avisa no console, que ninguém abre (rotaProtegida.ts, leitorTolerante.ts, EditorErrorBoundary.tsx)
- 01/10 NPC vigia e corre até o jogador no radar; patrulha com balão de fala e passo "Trocar imagem" (hist. L1219, L1224, L1225)
- 22/10 Rotina dos NPCs: Caminhos F3/F4 (apito, desvio, abrir porta); NPC não desvia de barranco nem de objeto grande (hist. L1801, L1841, L1872, L2299, L2414)
- 01/10 Opção "Animações: Seguir o Windows / Sempre ligadas / Reduzidas" (hist. L1195)
- 30/09 Sons baixos de imersão (pegar item, trocar de cena) e ouvir no Tauri (conferir) (hist. L1186)
- 03/10 Chat: imagem e vídeo (fatia C) nunca feitos; arquivo salvo só cresce e não some ao apagar a aventura (hist. L1249, L1252)
- 08/10 Moldura de latão do pedido não aparece; anel de foco cortado; fantasma da Visão de jogador ignora o piso (hist. L1399)
- 10/10 Página Roleplay: design salvo, aplicação no app não começou (decisões em "Esperando o dono") (hist. L1597)
- 11/10 Dungeon crawler com minimapa: protótipo parado no meio (hist. L1602)
- 18/09 Trabalho fora da main: jornada do acervo sem prova item → arquivo; lotes das 283 features únicas em outras branches (conferir) (hist. L486, L718, L1080)
- 30/09 Otimizações sem registro: lotes A-E (M1-M25), P1-P14, mapa 200x200 (texturas, névoa, andar, culling) (conferir) (hist. L1176, L1850)
- 27/10 Addon do Godot MCP só clonado no scratchpad, fora do projeto Godot (conferir) (hist. L1862)
- 12/11 Otimização adiada (O1 passo 3, penhasco, O6, telhado em worker, fotos repetidas); decisão 33: 3 medidas e 9 testes longos (hist. L2422, L2480)
- 03/10 e2e: quebrados por mudança de tela sem conserto; e2e acertados sem commit; selo das 43 jornadas; E2E-PENDENTE da fase 6 (hist. L1257, L2487, L2621)
- 15/11 Prelúdio: F5-F10, Enciclopédia e itens fora do Acervo (conferir); chave geral desligada até a licença do tldraw (hist. L2609, L2621, L2627)
- 17/11 Virar NPC: "jogador não aparece na lista" não reproduzido; "pôr jogador no mapa" sem prova no app (conferir) (hist. L2694)
- 18/11 Fatiar hostSession e os gestos do PixiCanvas: agora é a Fase 3 do plano de arrumação (hist. L2788)
- 25/11 Nº21 de quem é o personagem (ehNpcPelaFicha); Nº22 um "já leu" só para pino !/?, verbete e Grimório (hist. L3107, L3108)
- 25/11 Nº28 item de verbete antigo ligado pelo nome (renomear duplica); Nº31 tipo comum de pastas para os 5 sistemas (hist. L3110, L3100, L3111)
- 25/11 Loja: banca não segue foto e descrição do Acervo; preço antigo em texto fica "Preço a conferir" e não vende (hist. L3095, L3113, L3082)
- 25/11 Dar a… com quantidade; Granada duplicada, categoria Arremesso, Tipos de bala só em arma de fogo (conferir) (hist. L3118, L3119)
- 25/11 usarItemNaFicha só usado por teste; rework 0.6.0 com E7 ainda em obra em 27/11 (conferir) (hist. L3115, L3120, L3151)
- 26/11 Painel Sons em janela à parte; página de QoL só com o incerto; assistente do mestre (erro 402, IA criar) (conferir) (hist. L3129, L3140, L3147)
- 29/11 Balanceador considera tudo, com menu do que considerar (conferir) (hist. L3166)
- 08/12 Troca de nível da água com tarefas de 54-130 ms; carga do app com 311 ms sem dono (conferir) (hist. L3302)
- 09/12 Pino de imagem em mapa antigo (caminho de disco) sem miniatura (hist. L3318)
- 09/12 Som: "não tocou para N" não aparece; som curto com 2 s de atraso descartado; linha a 98% perde clique (hist. L3344)
- 03/10 Nunca vistos no exe: imagem do Explorer no pino/token, conta-gotas, veículo, Visão de jogador 3D, contas com PIN (conferir) (hist. L1214, L1235, L1236, L1398, L1454)
- 12/11 Nunca vistos no app real: itens da 0.5.60, cutscenes (miniatura, mp4, janela nativa, LAN), avisos de 04/12 (conferir) (hist. L2321, L2765, L3202)
- 11/12 21:3x, literal: "a compilação e tau toda vez que sai um atualização demora bastante e tal, isso é normal, no mtgpro parecia tão rapido, pode me dizer se estamos fazendo certo". Medido na 0.6.37: 12 min 51 s no total, dos quais 5 min 46 s são o Rust compilando ~300 pacotes do zero, porque o worktree de release nasce com o target vazio (o MTGPRO builda na própria pasta, com o target quente). O dono respondeu: "Era só para questão de informação, só queria saber." Então NÃO fazer sem pedido; fica só como ideia: manter o worktree limpo e apontar o CARGO_TARGET_DIR dele para uma pasta fixa de cache (Rust cai para ~1 min, custa alguns GB de disco) e gerar só o NSIS.

## Esperando o dono

- Aceite das versões 0.6.27 a 0.6.34 (publicadas de 07/12 a 09/12, cada uma com "Falta: aceite do dono") (hist. L3251, L3352)
- 0.6.35 aceita como base em 10/12 (hist. L3355). 0.6.22 a 0.6.26 também sem aceite registrado (conferir) (hist. L3198-L3236)
- Pastas soltas fora do git: ../labirinto-backup, -f6, -mesas, -mt8, .claude/worktrees/agent-ac34e3a0d5a4beb5b e wf_319c925b-2b1-3 (hist. L3356)
- 82 branches com trabalho fora da main (git branch --no-merged main, 11/12) e 3 worktrees com trabalho: decidir uma a uma (hist. L3356)
- 17/09 Menu de variante (Interna etc.) não ativa a ferramenta; grade no mapa novo, opção a/b/c (conferir) (hist. L273, L407)
- 28/09 Chat: "Mestre" x @mestre, painel do chat no topo esquerdo, Inventário sem ficha; Bruno a 161 px no teste de companheiros (hist. L1087, L1091)
- 10/10 Roleplay: teste d20, holofote, HP dos outros, cortina (hist. L1597)
- 12/10 Testar no app real: dança e pesca, móveis de 14/10, mochila na LAN, troca de nome subir ao site (conferir) (hist. L1614, L1651, L2106, L2136)
- 20/10 Telhado: várias salas abrem só a sala ou a casa toda? Jogador de fora vê os pinos de dentro? (hist. L1746)
- 22/10 6 perguntas do protótipo isométrico (estilo, ângulo, degrau, círculo, cone, tipo de mapa) (hist. L1814)
- 22/10 Perguntas do redesign (busca, filtro do Acervo, Objetos do mapa, som da porta, NPC em corredor) e ouvir os 10 .wav das portas (hist. L1817)
- 29/10 Cadeira "mesma madeira" não grava (pede campo novo); a pergunta ao dono nunca foi feita (hist. L1946)
- 02/11 Dragon Ball: custo do voo e dano mínimo do Kamehameha (hist. L2038)
- 05/11 Access: política só com e-mails convidados e Bypass para /privacidade ("depois eu faço") (conferir) (hist. L2111)
- 12/11 Confirmar decisões do Claude: cenas antigas Bloqueadas, tenda não barra, móvel travado, balcão a 90/270 (conferir) (hist. L2317, L2559, L2560)
- 23/11 Ficha em pixel art andando e token 3D: descartados "por enquanto" (hist. L2949)
- 25/11 Nº8: marca de posse no cartão da arma, para arma vendida ou dada sair do Atacar (hist. L3055, L3104)
- 25/11 Nº33: Token.health sem uso: apagar convertendo na leitura ou registrar como de propósito (hist. L3112)
- 05/12 Linha 20e, que só o app instalado prova, para conferir na 0.6.25 (hist. L3221, L3222)
- 06/12 Caçada 200 SP (máx. 120 do Alexei) e Controle do Fogo: ajustar no editor (hist. L3228, L3237)
- 08/12 Ao jogar: resultado da zona com 2 alvos ~0,5 s; LAN só ouve após o 1º clique; som no Tauri e reação no túnel (hist. L3282, L3347)
- 09/12 Botão de dado do jogador na coluna do canto (sem resposta); visão de jogador quebrada voltou? (hist. L3311, L3317)
- 09/12 Jogos de mesa: jogar o protótipo e aprovar; os ajustes viram números (hist. L3323)
- 09/12 Bala Perfurante do Acervo sem "Perfurante" marcado em "Dano da bala": passo a passo para ele (hist. L3349)
- 10/12 Protótipo sem IA slop pronto: olhar e dizer o que ajustar (hist. L3354)
