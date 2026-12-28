# Veículos com mapa dentro, e ferrovia (26/12/2026)

**Decidido pelo dono em 26/12/2026 (01:49):** a ficha de quem pilota vai para fora, no leme, e volta para dentro quando larga (V2). As outras duas: o tamanho do trem de carga ele escolhe jogando o P1 (começa em 3 por 8 casas); depois do volante vêm bote e carro, pelo recomendado (decisão do Claude).

O pedido literal está em `PEDIDOS.md`, "VEÍCULOS COM MAPA DENTRO, E FERROVIA (26/12/2026 01:32)". Plano feito lendo o código em 26/12/2026, sem rodar nada. Os caminhos partem de `client/src/`. O que é escolha do Claude está marcado **DECISÃO DO CLAUDE**; o que não foi conferido no app está marcado **A CONFERIR**.

## 0. O achado que muda o plano

Metade do "mapa dentro do veículo" já existe, escondida: o pino de viagem tem o campo **"Preso à ficha"** (`lib/pinAttach.ts:4`, "navio, carroça, elevador"). O pino preso anda junto com a ficha, e a ligação entre pinos vale nos dois sentidos (`types/mapa/pinos.ts:22`). Um navio com um pino preso que leva a outra cena já deixa entrar, e quem sai pelo par sai **onde o navio está agora**, sem conta nova. Faltam três coisas para isso ser o que o dono pediu:

1. **O pino não atravessa de cena com o veículo.** A travessia leva a ficha, quem vai a bordo e as tochas (`lib/travessiaDaFicha.ts:197`), nunca o pino. O navio que passa a outro mapa perde a porta.
2. **Quem anda sozinho larga gente e pino para trás.** A patrulha (`lib/patrulhaAndando.ts:274`), a rotina (`lib/rotinaDoNpc.ts:82`) e a vida de NPC (`lib/vida/fichas.ts:189`) trocam só o x e o y da ficha, sem passar por `setTokenPosition` (`lib/mapFactory.ts:257`), que é quem leva passageiros, tocha e pino.
3. **Ninguém descobre.** Não há botão "Criar mapa de dentro"; são quatro passos à mão em dois painéis.

Por isso a primeira fatia é o mapa de dentro, e não o trem: é a parte que ele chamou de "mais legal" e a que mais aproveita o que existe.

## 1. O pedido, frase por frase

| O que ele pediu | Hoje | Onde | Falta |
|---|---|---|---|
| Tokens podem ser veículos | **Tem** | `lib/vehicle.ts`, `components/TokenVehicleControls.tsx:34`, na ficha do livro (`components/livro/FichaDoToken.tsx:239`) | nada |
| Objetos podem ser veículos | **Não tem** | o bote, a carroça, os carros e o carrinho de mina são só desenho (`lib/mobilia/pecasNovas.ts:184`, `:421`, `:699`, `:814`, `:845`). É também a ideia 7 de `ideias-de-imersao-2026-12-24.md` | V3 |
| De 1 a 20 pessoas | **Metade**: de 1 a 12 | `lib/vehicle.ts:22` | V1 |
| Os jogadores escolhem quem dirige | **Metade**: dirige quem subiu primeiro, sem escolha | `driverOf`, `lib/vehicle.ts:107`; o passo dele leva todos, `net/sessao/movimentoNaSessao.ts:314` | V2 |
| NPC dirige e o mestre controla | **Metade**: o mestre arrasta o veículo e todos vão; a patrulha automática perde os passageiros | `lib/vehicle.ts:270`; ponto 2 acima | V1 (não perder ninguém) e V2 |
| Tomar o lugar do NPC pedindo ao mestre | **Não tem** | há o molde dos pedidos na Caixa: `net/sessao/pedidosAbertos.ts`, `net/ponte/chamadasEAcoesNaPonte.ts` | V2 |
| Dentro há um mapa para andar enquanto ele anda | **Metade** (o achado) | `lib/pinAttach.ts`, `createSceneForPin` (`stores/aventura/estado.ts:224`) | V1 |
| Eu crio o mapa | **Tem**: é uma cena comum da aventura | `lib/adventure.ts:43` | só o botão |
| Veículo sem mapa, como o carro | **Tem** | o de hoje: todos por fora, andando junto | nada |
| Alguém pilota por fora | **Tem**: a ficha de quem dirige está na cena de fora e vê a rua com a névoa dela | `net/sessao/vistaECadernoNaSessao.ts:91` (cada jogador vê a cena onde a ficha dele está) | ir do leme para dentro e voltar, V2 |
| Parecer que o mapa de dentro anda | **Metade**: há paisagem em volta do andar, parada, com paralaxe e um leve vento | `regras/vistaDoPredio.ts:214`, `player/vista/VistaDoPredioNaTela.tsx:75`; paisagens Céu alto, Telhados e Mar | V4 |
| Dentro, ir a outro mapa que é sair do veículo | **Metade** (o achado) | o par do pino preso | V1 |
| Ou outro mapa mais para dentro | **Tem**: pino de viagem comum entre cenas | `lib/pinTravel.ts:413` | nada |
| Trilhos | **Quase nada**: uma peça de trilho de mina de 1 x 1, reta | `lib/mobilia/pecasNovas.ts:815` | F1 e F3 |
| Desenhar o trilho no mapa | **Metade**: há objeto traçado por pontos (muro de fogo e fios), com encaixe nos postes | `lib/mobilia/fio.ts:20`, `types/mapa/objetos.ts:386`, `stores/mobiliaNoPonto.ts:97`; curva suave em `lib/curveMath.ts:36` | F1 |
| Trens, metrôs, carga bem gorda | **Não tem** | há carrinho de mina e vagonete tombado, só desenho | F2, F5 e F6 |
| Andando com animação | **Metade**: há relógio de NPC a 200 ms e a ficha que desliza na tela da jogadora | `stores/vidaStore.ts`, `lib/vida/tipos.ts:30`, `player/tokenGlide.ts` | F2 |
| Mapa dentro do trem | **Não tem**, mas vem de graça se o vagão for um veículo | V1 | F6 |

Outras peças que existem e servem: plataforma e elevador na mesma cena (`regras/plataforma.ts`), grupo e caravana (`lib/gatherParty.ts`, `lib/caravan.ts`), diário e aviso de chegada (`lib/travelLog.ts`), melhorias do barco (`puzzles/barco/noMapa.ts`), bote que nada (`mapaComOJeitoDoVeiculo`, `regras/movimento/jeito.ts:68`), som preso ao objeto (`lib/sons/sonsDosObjetos/`), câmera que balança e para com movimento reduzido (`player/efeitosDaTela/movimentoDoCorpo.ts:96`), automação dos acionáveis (`regras/automacao/`) e o dano proposto na carta, do canhão (`regras/canhao.ts:432`).

**Buraco achado:** o veículo com gente a bordo não está no teste da campanha inteira (nenhuma linha com `veiculo` nele nem em `lib/__fixtures__`). Entra na V1.

## 2. O modelo

### O que é um veículo
- **Um tipo só: a ficha com `veiculo`.** O objeto que "vira veículo" passa a ser uma ficha com o desenho do objeto (V3), com volta. Rejeitado: dar `veiculo` também ao objeto, porque dirigir, subir, névoa, pedido, viagem e cópia seriam escritos duas vezes. **DECISÃO DO CLAUDE.**
- Vagão de trem também é essa ficha. Um modelo, um lugar.

### O dado (tudo opcional; mapa de hoje abre e grava igual)
```
TokenVehicle  lugares 1..20, passageiros?, melhorias?      (hoje; o teto sobe de 12)
              motorista?      id de quem dirige; ausente = o primeiro a bordo, como hoje
              entrada?        id do pino PRESO que é a porta para o mapa de dentro
              viagem?         { modo: auto | parado | devagar | rapido, efeitos com força }   (V4)
Token         corpo?          { desenho do objeto, comprimento, largura }                     (V3)
Prop          comando?        true = daqui se pilota (timão, painel)                          (V2)
              trilho?         { tipo, desvio?, tuneis?, sinal? } sobre o `tracado` que já existe  (F1, F3)
MapData       trens?          { id, nome, vagoes[], onde, sentido, velocidade, rotina }       (F2)
```
- O formato do mapa sobe para **11** só em quem usa campo novo ou mais de 12 lugares (`lib/formatoDosArquivos.ts:33`, `lib/versaoDoFormato.ts`). Sem isso, a versão antiga leria "20 lugares" como lixo e apagaria o veículo ao salvar (`readTokenVehicle`).
- O mapa de dentro é cena comum. Quem é "a cena do veículo" se descobre pelo pino da `entrada` e o par dele, e nunca se grava uma segunda vez.

### Lugares
- Lotação = quem vai por fora + as fichas **de jogador** nas cenas alcançadas da entrada sem sair do veículo. É conta, não lista: não sobra nome de quem saiu. A tripulação NPC que o mestre pôs dentro não conta; uma chave "Contar a tripulação" muda isso. **DECISÃO DO CLAUDE.**
- Cheio: "Veículo cheio", como hoje. O mestre sempre pode pôr mais.

### Quem dirige
- Lugar vago: quem está a bordo toca em **Dirigir** e assume na hora.
- Jogador dirigindo: ele tem **Passar o volante para…**; o colega tem **Pedir o volante**, e quem dirige responde Passar ou Agora não. Sem resposta em 30 s, o pedido cai. O mestre troca quando quiser, na ficha.
- NPC dirigindo: **Pedir o lugar** vai para a Caixa do mestre: "Bia quer o lugar do Tomé no Navio", Deixar ou Recusar. Deixar põe Bia no leme, e o NPC vira passageiro (ou vai para dentro).
- O mestre dirige arrastando, ou manda o veículo pela patrulha que já existe.
- Quem dirige sai, cai ou é expulso: sem motorista marcado, volta a regra do primeiro a bordo; com mapa de dentro, o leme fica vago.
- Segredo: a lista de "Passar para…" só traz colegas que ela já vê. NPC secreto a bordo nunca aparece; ela lê só "alguém dirige".

### O que cada um vê
| Quem | Cena da ficha | O que recebe |
|---|---|---|
| Quem pilota | a de fora, no veículo | o recorte de fora de sempre, com a névoa dela |
| Quem está dentro | a de dentro | só o recorte de dentro, mais "andando devagar" ou "rápido", o rumo em 8 direções e a paisagem. **Nunca** o nome da cena de fora, o lugar, a rota nem o que há na frente |
| Quem vai por fora (carro) | a de fora | como hoje |
| Quem ficou na rua | a de fora | vê o veículo. Nunca a lista, a lotação nem que existe um mapa dentro; o cartão da entrada diz "Entrar" |
| Mestre | a que ele abrir | tudo, com "Ir para dentro" e "Ir lá fora", e a lista de quem está onde |

Quem pilota aparece para os de dentro só como um nome no leme ("Bia no leme"), se eles a conheciam. É a decisão 1 do dono, no fim.

### Entrar, sair e o que acontece quando…
- **Entrar:** encostar no veículo e tocar na entrada, com todos os modos do pino que já existem (livre, pede, chave, trancada). Nasce livre.
- **Sair:** o par de dentro leva para o lado do veículo, onde ele estiver na hora do toque. Se em volta só há água funda, abismo ou parede: "Não dá para sair aqui agora". O mestre pode mandar assim mesmo. Hoje a chegada confere chão e parede; a água que barra é **A CONFERIR** (`arrivalSpot`, `lib/pinTravel.ts:758`).
- **Muda de cena:** a porta e as tochas vão junto, e o par de dentro passa a apontar para a cena nova, em todos os passos do desfazer das duas cenas, como a travessia já faz com as fichas (`chegadaDaTravessia`, `lib/travessiaDaFicha.ts:235`). Quem está dentro não se mexe.
- **Apagado com gente dentro:** o app pergunta: "3 pessoas estão dentro do Navio: Tirar todos aqui, ou Cancelar". Apagado sem ninguém dentro: a porta fica solta no mapa, como hoje, e o aviso diz.
- **A cena de dentro apagada:** já é recusada se há ficha de jogador nela (`stores/aventura/fatiaDasCenas.ts:121`); a entrada vira porta sem destino, e o aviso diz.
- **Copiado:** a cópia nasce vazia, sem passageiros (já é assim, `lib/entityClone.ts:247`) e sem o mapa de dentro. "Copiar com o mapa de dentro" é uma opção à parte, que duplica a cena; os vagões precisam dela (F6).
- **Ctrl+Z com gente dentro:** desfazer o arrasto devolve o veículo e a porta; quem está dentro não se mexe e sai no lugar novo. "Criar mapa de dentro" fica fora do Ctrl+Z, como criar cena, e entra em todos os passos do mapa de fora: nenhum Ctrl+Z deixa alguém sem saída.
- **Salvar, fechar e abrir:** nada da viagem vive só na memória, menos o "está andando agora".
- **Duas pessoas, um volante:** quem decide é o mestre, na ordem de chegada. O segundo recebe "Já tem alguém dirigindo".

## 3. O movimento sentido por dentro

| | O que se vê | Custo | Risco |
|---|---|---|---|
| A | **Paisagem correndo** em volta do mapa de dentro (mar, campo, trilhos, nuvens, cidade, túnel) | médio: a camada de fora já existe, mas é uma imagem parada desenhada num quadro à parte 10 vezes por segundo; precisa repetir sem emenda e correr no Pixi | só aparece onde não há chão: o mapa precisa de borda livre ou janela. Medir o p95 |
| B | **Só nas janelas** (faixa de luz e vulto passando) | médio: ligar às janelas da parede | janela pequena quase não se vê de cima |
| C | **Balanço leve** da câmera, 1 a 3 px | baixo: o motor do bêbado já faz e já para no movimento reduzido | enjoa se for forte; nunca vale para quem edita o mapa |
| D | **Sombra e luz passando** pelo chão (postes, túnel) | médio | briga com a luz do mapa; piscar é proibido (no máximo 2 claros por segundo, a regra das luzes) |
| E | **Som** do motor, do mar, da roda no trilho | baixo: sons por código já existem; faltam 5 | cansa: volume baixo e entrada suave |

**Recomendado: A + E ligados, C ligado em 30%, D desligado, B depois.** A dá a ideia de viagem, E confirma, C dá corpo. Cada um tem liga/desliga e força, no painel do veículo, e a jogadora desliga os dela em "Efeitos".

- **Quando está andando:** automático (o veículo andou há menos de 6 s; velocidade pelas casas por minuto) ou na mão (Parado, Devagar, Rápido), para a viagem longa em que ninguém arrasta nada. Entra e sai em 1,5 s, sem tranco. Troca de estado no máximo 1 vez a cada 2 s, senão cada passo do piloto ligaria e desligaria tudo.
- **Movimento reduzido:** a paisagem fica parada e troca por esmaecer, sem balanço nem sombra; o som e a frase "O navio está andando" ficam.
- **Porão:** a cena mais para dentro recebe o som e o balanço, sem paisagem, salvo escolha do mestre.
- **Precisa de protótipo antes** (P1): é gosto e enjoo, nenhum teste decide.

## 4. A ferrovia

### O trilho
- É um **objeto traçado**, como o fio e o muro de fogo: seleção, cópia, camadas, piso, cadeado e desfazer vêm prontos. Rejeitado: uma lista de trilhos à parte no mapa, que refaria tudo isso. **DECISÃO DO CLAUDE.**
- Clique a clique ou à mão. A curva é suavizada, com raio mínimo de 4 casas (3 no metrô); mais fechada, o trecho fica vermelho e diz por quê. **CORRIGIDO pelo P1 (26/12/2026):** o raio mínimo depende do vagão que passa ali, não é um número só. Medido no protótipo: vagão de 3 por 8 casas pede raio de cerca de 11, e de 4 por 10 pede 20; abaixo disso os cantos encostam. O trecho fica vermelho conforme o maior vagão do trem.
- **A malha é conta, não dado:** pontas a até 0,3 casa se ligam (o encaixe que o fio já faz nos postes); ponta no meio de outro trilho é um **desvio**; dois que se cruzam sem ponta são **cruzamento**. Mora em `regras/ferrovia/malha.ts`.
- **Desvio:** guarda para onde aponta. Vira pelo clique do mestre, pela alavanca de chão (a lista "Ao acionar" ganha o efeito "Virar o desvio") e pelo jogador, se o mestre deixar.
- **Túnel:** um trecho marcado; o trem some na boca e volta na outra. **Ponte:** um trecho marcado; passa por cima da água e do abismo, com sombra. **Metrô:** trilho com placa de concreto e terceiro trilho, no piso de baixo ou em cena própria.
- **A jogadora nunca recebe o trilho inteiro.** Hoje o objeto traçado vai com o traço completo (`lib/doMobilia/mudancasDoMovel.ts:605`), o que contaria a rota na névoa. O trilho ganha corte próprio: só os pedaços que ela conhece, como o rio já faz (`lib/agua/recorte.ts`), sem dizer se continua, sem desvio, túnel nem sinal escondidos.

- **FEITO em 28/12/2026 (flecha dos trilhos), e o que mudou do plano. DECISÕES DO CLAUDE:**
  - **Lista própria (`MapData.trilhos`) em vez de objeto traçado.** O objeto traçado repete uma peça por cima do traço, vai com o traço inteiro para a jogadora, cobra a conta dos móveis a cada edição e tem teto de pontos menor que uma linha de 200 casas. Seleção, cópia, piso, cadeado, desfazer e "Oculto para jogadores" vieram pela tabela dos tipos do editor.
  - **A bitola é da linha, de 0,5 a 2 casas**; de fábrica, 1,4 na carga, 1,1 no metrô e 0,6 na mina. O raio pedido sai da bitola (`raioPedido`); com um trem na linha, sai do maior vagão dele (`raioPedidoNaLinha`: 13,5 casas para a locomotiva de 10).
  - **Ponte e túnel são trechos da linha**, medidos nos pontos dela. A ponte nasce sozinha sobre a água e o abismo que os jogadores podem conhecer.
  - **O que o trem lê:** `linhaDoTrilho` (o lugar e o rumo a cada distância), `malhaDosTrilhos` (emenda, desvio, cruzamento) e `jeitoNaPos` (chão, ponte ou túnel), tudo em `client/src/regras/ferrovia/`.
  - **Falta:** para onde o desvio aponta, sinal e cancela. Só fazem sentido com o trem.

### O trem
- Uma lista de vagões, e cada vagão é uma ficha-veículo com corpo. O trem guarda só **onde está a frente, medida em casas ao longo do trilho**; o lugar e o giro de cada vagão são conta (dois pontos no trilho, um por truque, e o vagão é a reta entre eles). Por isso a composição segue a curva sozinha e nunca se parte.
- Quem vai em cima de um vagão gira com ele. Hoje o passageiro só anda junto, sem girar (`lib/vehicle.ts:270`).
- **Relógio:** o mesmo desenho do relógio dos NPCs, 200 ms, fora do Ctrl+Z, dentro de `emFundo` (`stores/mudancaDeFundo.ts`), parado pela pausa dos NPCs. Cena sem ninguém olhando não anda a cada tique: a posição sai da conta do tempo quando alguém chega.
- **Rotina:** volta sem fim, vai e volta, ou horário; para nas estações pelo tempo de cada uma. O horário segue o relógio e o calendário da campanha ("às 8 e às 18") ou segundos de verdade.
- **Quem conduz:** o mestre, um NPC ou um jogador, com a mesma regra do volante. No trem, dirigir é acelerar, frear, inverter e apitar, não escolher a casa.
- **Sinal:** vermelho segura o trem antes dele; automático se há outro trem no trecho. **Cancela:** fecha quando o trem está a 8 casas e barra a passagem fechada.
- **Dois trens** no mesmo trilho: o de trás para a 2 casas. Não há batida automática.

### Quem está no trilho
O mestre escolhe, por trem, o que acontece quando o vagão vai pegar alguém:
1. **Parar e me perguntar** (de fábrica; confirmado em 28/12/2026): o trem freia encostado e abre uma carta: Empurrar para o lado, Dano (o número proposto), Deixou passar.
2. **Frear sozinho.** 3. **Empurrar** para a casa livre do lado. 4. **Seguir** e propor o dano na carta.

O dano nunca sai sozinho: é a carta do canhão. A jogadora no trilho recebe o apito e o tremor 2 s antes, mesmo sem ver o trem, só como som e lado.

### Animação
Rodas e braço da locomotiva giram pela distância andada (parado = parado). Fumaça só com motor ligado, com teto de 40 partículas por trem. Vagão balança 1 px. Portas do metrô abrem na estação. Luz do farol é luz de verdade. Movimento reduzido: rodas paradas, sem balanço, fumaça como mancha fixa. Tudo com liga/desliga e força.

### Objetos a desenhar
Escala do jogo: 1 casa = 1,5 m (o exemplo de `types/mapa/gradeEMedida.ts`, `MapScale`). Comprimento real não cabe numa mesa, então ele encolhe; a largura do trem de carga **engorda** de propósito.

| Peça | Medida real | No jogo (casas) | Fonte |
|---|---|---|---|
| Trilho reto e curvo | bitola 1,435 m; dormente de 2,59 x 0,25 m, a cada 0,6 a 0,8 m | faixa de 2, bitola 1, dormente a cada 0,5 | [1] [2] |
| Curva mínima | 125 m na carga, 30 m em bonde | raio 4; metrô 3 | [3] |
| Desvio, cruzamento, para-choque de fim de linha | | feitos por conta sobre o traço; o para-choque é 1 x 2 | |
| Locomotiva a diesel | 22,05 m de comprimento | 10 x 3 | [4] |
| Locomotiva a vapor e tênder | A CONFERIR com o estúdio | 9 x 3 e 4 x 3 | |
| Vagão fechado gordo | largura máxima 3,25 m (2,2 casas) | **8 x 3** | [5] |
| Vagão de minério aberto (cheio e vazio) | mesma largura | 7 x 3 | [5] |
| Vagão-tanque | até 29,87 m | 8 x 3 | [6] |
| Plataforma com contêiner | contêiner de 12,2 x 2,4 m | 9 x 3 | [7] |
| Vagão de carga viva, vagão de serviço (caboose) | mesma largura | 7 x 3 e 5 x 3 | [5] |
| Carro de passageiros | gabarito europeu, 3,15 m de largura | 9 x 2 | [5] |
| Metrô: carro da ponta e do meio | 18,44 x 3,05 m; o menor, 15,54 x 2,67 m | 8 x 2 | [8] |
| Plataforma de estação, beira com faixa amarela | 1,25 m acima do trilho | traçado de 2 de largura | [9] |
| Boca de túnel, trecho de ponte de ferro | | 3 x 1 e traçado | |
| Sinal, cancela, placa da estação, relógio | | 1 x 1; cancela 4 x 1 | |
| Trole de mão, pilha de dormentes, caixa-d'água, bomba de carvão | | 2 x 1, 2 x 1, 2 x 2, 2 x 2 | |

Fontes, todas da Wikipedia em inglês, texto CC BY-SA, lidas em 26/12/2026 só pelos números: [1] Track gauge; [2] Railroad tie; [3] Minimum railway curve radius; [4] EMD SD70 series; [5] Loading gauge (AAR Plates B e C; UIC); [6] Tank car; [7] Intermodal container; [8] New York City Subway rolling stock; [9] Railway platform height. Antes de desenhar, o estúdio vê fotos de cima de cada peça e anota autor e licença, como na Marinha. Arte própria, traço Meio-Termo, com a **cor à escolha** da Marinha (`lib/mobilia/pinturaDoObjeto.ts`) em toda locomotiva e vagão. Grupo novo no catálogo: **Ferrovia**. Vagão tem versões vazio e cheio.

## 5. As fatias, em ordem

Vale para todas: p95 do quadro até **33,4 ms** no mestre e na jogadora (1920 x 1080, build de produção, mapa de 200 x 200, 4 jogadores), **nenhuma tarefa de 200 ms**, mapa antigo grava os mesmos bytes, a guarda passa, o campo novo entra no teste da campanha, e uma jornada só por cliques, vista vermelha antes. Rust não é tocado em nenhuma.

### V1. O mapa de dentro (a primeira, jogável)
- **O dono joga:** marca o navio dele como veículo de 20 lugares, clica em **Criar mapa de dentro**, desenha o convés, dois jogadores entram, um terceiro pilota até outro mapa, e os dois saem no porto novo.
- **Faz:** teto de 20; o botão (cena nova mais os dois pinos ligados e o de fora preso ao veículo) e **Usar uma cena que já existe**; a travessia leva os pinos presos e acerta o par; patrulha, rotina e vida passam a levar passageiros, tochas e pinos; lotação que conta quem está dentro; a pergunta ao apagar; **a porta do próprio veículo é exceção nas duas regras de hoje**: quem dirige e toca nela entra só com a ficha (hoje o pino levaria o veículo inteiro para dentro dele mesmo, `net/sessao/chegadasNaSessao.ts:184`), e quem vai de passageiro por fora pode entrar sem descer (hoje lê "A bordo: desça para viajar"); na ficha, quem está por fora e quem está dentro, com "Ir para dentro".
- **Toca:** `lib/vehicle.ts`, `lib/travessiaDaFicha.ts`, `stores/aventura/fatiaDaTravessia.ts`, `stores/aventura/fatiaDasCenas.ts`, `lib/patrulhaAndando.ts`, `lib/rotinaDoNpc.ts`, `lib/vida/fichas.ts`, `components/TokenVehicleControls.tsx`, `lib/versaoDoFormato.ts`, `net/sessao/viagensNaSessao.ts`, `net/sessao/chegadasNaSessao.ts`, a Visão de jogador (`net/visaoDeTeste/escritoresDeTeste.ts`). Novo: `regras/veiculo/lotacao.ts`, `lib/veiculo/mapaDeDentro.ts`.
- **Pronto quando:** em 200 sequências sorteadas de andar, atravessar, desfazer, refazer, salvar e reabrir, **0** pessoas sem saída e **0** pinos longe do veículo; a 21ª pessoa é recusada; o veículo nunca entra no próprio mapa de dentro, em 100 de 100 toques de quem dirige; nenhuma mensagem a quem está dentro traz nome, id ou posição da cena de fora, e nenhuma a quem está na rua traz lotação (isca em cada campo).
- **Risco: médio.** Acertar o par em todos os passos do desfazer das duas cenas. Aparece cedo no teste sorteado, que se escreve primeiro.

### V2. O volante
- **O dono joga:** NPC no leme; Bia pede; ele deixa; Bia pilota, passa para Caio e volta ao convés.
- **Faz:** `motorista`; Dirigir, Passar, Pedir, Largar; o pedido na Caixa; "daqui se pilota" num objeto de dentro (timão, painel): pilotar leva a ficha para fora, no leme, e **Voltar para dentro** a devolve ao lado dele; "Bia no leme" para quem está dentro.
- **Toca:** `regras/veiculo.ts` (fica como fachada da pasta `regras/veiculo/`), `net/sessao/pedidosAbertos.ts`, `net/sessao/rotaNaSessao.ts`, `net/protocolo/leitorDoJogador.ts`, `lib/nevoa/faseDasFichasELuzes.ts`, `player/PlayerVeiculo.tsx`. Novo: `net/protocoloDoVolante.ts`, `net/sessao/volanteNaSessao.ts`, `net/ponte/volanteNaPonte.ts`.
- **Pronto quando:** dois pedidos no mesmo instante dão **1** motorista em 100 de 100; queda de quem dirige libera o leme em até 1 s; pedido sem resposta cai em 30 s; NPC secreto no leme não aparece em nenhuma mensagem; página antiga continua subindo e descendo.
- **Risco: baixo.** `mensagensDoJogador.ts` tem 876 linhas: a mensagem nova nasce em arquivo próprio.

### P1. Protótipo jogável (corre junto com V1 e V2, no HTML)
- Uma página só, em `docs/design/mecanicas/veiculos/`: (a) o convés do navio e o vagão com A, C, D e E, cada um com liga e força; (b) um trem de carga gordo de 6 vagões numa volta com curva, desvio e túnel, que ele acelera, freia e apita, com alguém no trilho.
- **Pronto quando:** p95 até 33,4 ms com 6 vagões e fumaça; folha de 12 quadros da curva; som medido e entregue em `.wav`; **ele joga e escolhe as forças**. V4 e F2 não começam antes.

### V3. O objeto vira veículo
- **O dono joga:** clica no bote ou no carro que já está no mapa, **Virar veículo**, e os jogadores sobem e saem dirigindo; o desenho vira para onde anda.
- **Faz:** `Token.corpo` com o desenho do objeto e comprimento x largura; a volta **Virar objeto de novo**; clique, subir, colisão, sombra e névoa pelo retângulo girado, e não pelo disco; bote já nasce nadando.
- **Toca:** `types/mapa/fichas.ts`, `lib/vehicle.ts:191`, `lib/moveValidation.ts`, `lib/gatherParty.ts`, `lib/nevoa/fichasParaJogador.ts`, `player/vista/fichas.ts`, `components/livro/FichaDoObjeto.tsx`. `pixi/tokensRenderer.ts` tem 971 linhas: o corpo nasce em `pixi/fichas/corpoDoVeiculo.ts`. Novo: `regras/veiculo/corpo.ts`.
- **Pronto quando:** ida e volta objeto → veículo → objeto devolve os mesmos campos; em 200 giros sorteados, **0** corpos dentro de parede; ficha sem corpo se comporta igual (os testes de movimento de hoje passam sem mudar); a jogadora só recebe o veículo se vê algum pedaço do corpo.
- **Risco: o maior da parte 1.** "A ficha é um disco" está em muitos lugares. Limite da primeira volta: na batalha, o veículo continua disco. Baú, canhão e alarme ligados no objeto são recusados na conversão, com o motivo.

### V4. O movimento sentido (depois do P1)
- **Faz:** o que ele escolheu no protótipo; paisagens novas: Campo, Mata, Cidade, Trilhos, Túnel, Nuvens; 5 sons por código (casco no mar, motor, avião, roda no trilho, metrô).
- **Os fundos (proposta de 26/12/2026 15:02; o dono gostou dos do P1, falta ele confirmar a lista):** 1ª leva: Mar, Campo, Mata, Cidade, Trilhos, Túnel, Nuvens. 2ª leva: Rio, Mar de tempestade, Fundo do mar, Deserto, Neve, Ponte sobre o abismo, Estrelas. Por cima de qualquer um: dia, tarde e noite, chuva e neve caindo. O mestre troca no meio da viagem, com passagem suave. Cada fundo repete sem emenda e respeita o movimento reduzido. **Aceito pelo dono às 15:06, com três pedidos a mais:** (1) **Túnel congelado** (gelo nas paredes, na 1ª leva, junto do Túnel): são 15 fundos; (2) **cor à escolha** ("mudar a cor do mapar": o mar ou o mapa inteiro, perguntado a ele); a cor do fundo entra em todos os fundos de qualquer jeito; (3) **fundo parado em qualquer cena**, sem veículo: a mesma lista de fundos, na página Cena.
- **Fundo parado na Cena:** já existe um começo em Cena, `components/vista/VistaDoJogadorDaCena.tsx` ("Mostrar a paisagem além da beira do prédio", campo `ladoDeFora`), com Céu alto, Telhados e Mar. Fazer: um lugar só para o fundo, com a lista inteira, a cor e a hora do dia, que sirva à cena com ou sem prédio e ao veículo. **DECISÃO DO CLAUDE:** vem antes da paisagem correndo, porque a arte é a mesma e parado não depende do veículo. Lido no código em 26/12/2026: hoje já vale em qualquer cena, com ou sem prédio, mas só a jogadora vê; o mapa do mestre não mostra o fundo, e tem de passar a mostrar.
- **Toca:** `player/vista/VistaDoPredioNaTela.tsx`, `lib/vista/arteDaVista.ts`, `player/efeitosDaTela/corpoNaCamera.ts`, `lib/sons/sonsDosObjetos/`. Novo: `regras/veiculo/viagem.ts`, `net/viagemNoHost.ts`, `net/protocoloDaViagem.ts`, `components/veiculo/`.
- **Pronto quando:** com tudo ligado, o p95 sobe no máximo **3 ms**; no fio, no máximo 1 mensagem a cada 2 s e 200 bytes; o balanço fica em até 3 px; movimento reduzido = 0 px de movimento.
- **Risco: médio.** A camada de fora é um quadro 2D com desfoque; correr assim a tela toda pode estourar. Se passar dos 3 ms, vira textura repetida no Pixi.

### F1. O trilho
- **O dono joga:** desenha uma volta de trilho com curva, metrô e trilho de mina, e vê na jogadora só o pedaço que ela conhece.
- **Novo:** `regras/ferrovia/malha.ts`, `regras/ferrovia/curva.ts`, `lib/nevoa/trilhosParaJogador.ts`, `texturas/moveisDeImagem/planejarTrilho.ts`. **Toca:** `lib/mobilia/fio.ts` (o que é traçado), `pixi/rasterDosMoveis.ts`, `lib/mobilia/doGrupoDoObjeto/`.
- **Pronto quando:** 1.000 casas de trilho com p95 até 33,4 ms; 200 traços sorteados sem quebra maior que 2 px nem ponta solta entre ligados; a isca (o ponto do trilho na névoa) aparece em **0** mensagens.
- **Risco: médio**, no corte da névoa.

### F2. O trem anda (depois do P1 e da V3)
- **O dono joga:** locomotiva a diesel, 3 vagões gordos e um tanque dando a volta, com rodas, fumaça e apito; alguém sobe num vagão e vai junto; ele acelera, freia e inverte.
- **Novo:** `regras/ferrovia/trem.ts`, `lib/doMapFile/trensDoArquivo.ts`, `stores/trensStore.ts`, `stores/mapa/fatiaDosTrens.ts`, `pixi/ferrovia/`, `components/ferrovia/`.
- **Pronto quando:** 3 trens e 24 vagões andando com p95 até 33,4 ms e a conta do tique em até 4 ms; em 200 voltas sorteadas, distância entre engates com erro de até 0,05 casa, **0** passageiros perdidos e **0** saltos maiores que o passo; no fio, até 40 bytes por vagão à vista por tique e nada de vagão fora da vista, nem quantos são.
- **Risco: o maior da parte 2.** Mudar o mapa 5 vezes por segundo refaz o recorte de cada jogador. A vida de NPC já faz isso e foi medida, mas com passos menores. **Medir no primeiro dia**, com vagões sem arte. Se não couber, os vagões vão por um canal à parte, como a gente de fundo (`net/vidaNoHost.ts`), e o mapa só é gravado quando o trem para.
- **FEITO em 28/12/2026 (item M07). O que mudou do plano:** a medida do primeiro dia reprovou o mapa mudando cinco vezes por segundo (p95 de 66 ms só com trens e 86 ms com alguém a bordo; pelo canal à parte, 2,4 ms), então os vagões vão por mensagem própria e o mapa é gravado quando o trem para, ou a cada 400 ms com gente a bordo. O vagão mora em `MapData.trens`, não é ficha. Ficaram para a F6: o mapa dentro do vagão, o desvio que vira e o trem que enxerga outro numa linha diferente que cruza a dele.

### F3. Desvio, cruzamento, túnel e ponte
- **Pronto quando:** em 200 malhas sorteadas o trem nunca sai do trilho nem pula de um para outro; o desvio não vira com vagão em cima; a boca do túnel não conta à jogadora que há trem lá dentro. **Risco: médio.** Toca `regras/automacao/efeitos/` (o efeito novo) e `regras/ferrovia/malha.ts`.

### F4. Estação, horário, sinal e cancela
- **Pronto quando:** para com erro de até 0,1 casa; em 24 horas simuladas do calendário, 0 paradas perdidas; pausa e retomada não fazem o trem saltar; cancela sempre fechada com o trem a menos de 8 casas. **Risco: baixo.** Novo: `regras/ferrovia/horario.ts` e `sinais.ts`.

### F5. Quem está no trilho, e a segunda leva de vagões
- **Pronto quando:** as 4 escolhas funcionam; 0 dano sem o Aplicar do mestre em 200 atropelos sorteados; a opção entra no balanceador, desligada; o aviso chega 2 s antes. **Risco: baixo.** Aproveita `doApp/cartasDoCanhao.ts`.

### F6. Metrô, e mapa dentro dos vagões
- **O dono joga:** o metrô para, a porta abre, entram, andam de vagão em vagão por dentro e descem na estação seguinte.
- **Pronto quando:** cada vagão com o seu mapa (V1) e "Copiar com o mapa de dentro" numa composição de 6 em até 1 s; a paisagem de Trilhos e de Túnel troca sozinha; sair com o trem andando é recusado, ou liberado pelo mestre. **Risco: médio**, em memória: 6 cenas abertas a mais.

### F7. O resto da arte e a conferência
- Vapor, carga viva, serviço, trole e as peças de estação. Conferência item por item contra o texto do pedido.

**Quem faz:** regra, dado e rede com o `programador`; tela com o `designer-opus` e o `programador-frontend`; arte com o estúdio; conferência com outro agente. V1 → V2 são o mesmo dono, em sequência (mexem nos mesmos arquivos). P1 e a arte da F2 correm ao lado.

**Se precisar parar no meio:** V1 + V2 já são "navio, avião e cruzeiro com mapa dentro". V3 fecha a parte 1 junto com V4. F1 + F2 já são "um trem de carga gordo andando".

### Fora, de propósito
Batida entre trens, combustível, veículo dentro de veículo (a carroça no navio), trem que passa de uma cena a outra pelo trilho (o túnel faz de conta), editor de horário em gráfico, trem no site do Lobby. Entram só se ele pedir.

## 6. O que é mesmo do dono

1. **Onde fica quem pilota?** (a) **A ficha vai para fora, no leme**, vê o mapa de fora e volta para dentro quando larga; (b) a ficha fica dentro, no timão, e abre uma janela com a vista de fora. **Recomendado: (a).** Usa a névoa e a tela que já existem; a (b) mostraria dois mapas ao mesmo tempo para a mesma pessoa, com o dobro do custo e uma porta nova para vazar segredo.
2. **Quão gordo é o trem de carga?** De verdade ele ocupa 2 casas de largura. **Recomendado: 3 casas de largura por 8 de comprimento**, com o carro de passageiros e o metrô em 2: a carga parece pesada ao lado, e gente cabe andando em cima.
3. **O que vem primeiro depois do volante: o bote e o carro que já estão no mapa (V3), ou o trem?** **Recomendado: V3 antes.** O vagão é um veículo com corpo comprido; feito antes, o trem sai em cima dele em vez de ganhar um jeito próprio.

As forças do balanço, da paisagem e do som não são pergunta: ele escolhe jogando o P1.

## 7. Decisões do Claude (o dono muda se quiser)
- Um tipo só de veículo, a ficha; a porta é o pino preso que já existe.
- Tripulação NPC não ocupa lugar. Pedido de volante cai em 30 s.
- "Criar mapa de dentro" fica fora do Ctrl+Z. A cópia do veículo nasce sem o mapa.
- Trilho é objeto traçado; a malha é conta. Trem anda a 200 ms, com teto de 3 trens andando e 24 vagões por cena.
- Atropelo de fábrica: parar e perguntar. Curva mínima de 4 casas.
- Tudo com liga/desliga e força. Só PC.

## Próximo passo
`programador`, fatia **V1**, com as seções 0, 2 e 5 deste arquivo. Primeira coisa a escrever: o teste sorteado de andar, atravessar, desfazer e reabrir com gente dentro, que tem de nascer vermelho por causa do pino que não atravessa. Em paralelo, `designer-opus` no **P1**.
