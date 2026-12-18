# Cidade viva, parte 5: a planta da casa (paredes de verdade)

Pedido do dono em 18/12/2026, às 07:58 (PEDIDOS.md, literal): "Nossa cara, isso ta bem horrivel essa parte da mobilia, eu achei que você ia criar quartos e salas usando paredes e afins, mas isso só parece um monte de objeto aleatorio, você precisa melhorar o seu senso de arquitetura."
As respostas dele, entre 07:58 e 08:00: as paredes internas são **de verdade** (barram a visão e o passo e têm portas que abrem); ele **escolhe entre 4 a 6 plantas** em miniatura e pode trocar; a casa que já tem paredes internas desenhadas por ele tem **cada cômodo mobiliado**; vai **direto no programa**, sem protótipo HTML, com o conselho (no máximo 3 voltas).
Ordem nova (08:03): esta parte primeiro, depois a V4 (prédio, População, zona), depois a V3. Plano escrito em 18/12/2026, a partir das 08:06; volta 1 do conselho consertada no mesmo dia. Vale por cima da "Casa inteira" da parte 4 onde as duas falarem do mesmo assunto.

## Consertos da volta 1 do conselho (18/12, FALTA nas 5 lentes)
| Item | O conserto | Onde entrou |
|---|---|---|
| A. Escala | `maximoDoComodo` (1,5 vez o ideal) **bloqueia**; o programa **cresce** quando sobra área (mais cômodos, depois corredor largo, pátio ou depósito vazio) e, se ainda sobrar, o status sugere a Casa do senhor; dentro do cômodo vale o caminho comum do `arranjar`, sem sala grande nem compacto; metas novas do robô (densidade de 25% a 45%, nenhum vazio maior que 8x8, a 31x15 da Vila Tasmaturi obrigatória) | 2.1, 2.2, 2.5, 3, 7 |
| B. Sem planta sem parede acima de 40 casas | nenhuma miniatura sem parede; a cozinha aberta só onde sala e cozinha juntas cabem no teto; a casa de um cômodo sem parede nenhuma é o modelo comum da casa pequena, não uma planta | 2.2, 2.3 |
| C. Portas | fechada só no nível privado (quarto, banheiro), aberta no resto, por opção; a gente de fundo com o Senta ligado entra na prova do P5 | 2.1, 2.4, 7, 8 |
| D. Preparar a V4 | `Region.planta` (tipo, estratégia, vez, cômodos com âncora e uso); o gerador recebe `entrada` e `reservas`; `tipoDaCasaPara(uso, padrao, epoca)` | 2.2, 2.3, 5, P0 e P2 |
| E. Ordem e escritores | o P2 não toca `modelos.ts` (só o P4 toca); o P5 não espera o P4; uma corrente com 1 dono até o dono ver parede (P0 → P2 → P3a → P5 → P6 → P7a), depois P3b, P1 e P7b; o P4 e o P0b são o 2º escritor, em caminho disjunto; o W1 separado acabou | 8 |
| F. Tela | botão "Dividir em cômodos" visível na ficha Interior; Época e Riqueza acima do Tipo; "Outra planta" e "Outros móveis"; cada troca de planta é um passo do Ctrl+Z; "Desfazer" diz que tira as paredes; "Tirar a planta" em qualquer dia; a linha que explica "Cômodos desta casa"; rótulos em frase ou "Planta 1…6"; o cômodo acende ao passar o mouse; legenda com "parede"; o "ficou de fora" com saída; a recusa diz a ferramenta | O que o mestre faz, 5, 6 |
| G. O olho do dono | a folha (as plantas mais a 31x15 obrigatória) vai ao conselho e ao dono no chat, como imagem, antes de ele jogar: a primeira logo depois da tela mínima, a completa depois do P3b | 7, 8 |

## O que o mestre faz
1. Clica na casa vazia (a sala de 31x15 da Vila Tasmaturi). Na ficha **Interior** da sala, ao lado de "Mobiliar", aparece o botão **Dividir em cômodos** (só na sala grande o bastante e sem sub-salas). Ele abre a escolha já na **Planta da casa**.
2. No topo, **Época** e **Riqueza** (decidem quais tipos aparecem). Embaixo, **Tipo de casa** (Casa de família, Casa de um cômodo só, Casa do mercador, Casa do senhor, Apartamento; só os que servem), com o sugerido marcado. Depois, de 4 a 6 miniaturas, "Planta 1" a "Planta 6", cada uma com paredes, portas e móveis já postos para ESTA casa e uma frase embaixo ("Um corredor leva aos quartos").
3. Clica numa: a casa ganha as paredes internas, as portas (abertas entre sala, cozinha, hall e corredor; fechadas nos quartos e no banheiro) e os móveis de cada cômodo. Clicar noutra miniatura, ou em **Outra planta**, troca as paredes; **Outros móveis** mantém as paredes e troca só os móveis.
4. Cada troca de planta é um passo do Ctrl+Z: ele volta à planta anterior. O botão **Desfazer** da tela diz "Desfazer a última planta (tira as paredes junto)". **Tirar a planta** tira só o que a planta pôs, em qualquer dia, num passo.
5. Casa em que ele já desenhou (ou mexeu) paredes internas: aparece **Cômodos desta casa**, com a linha "Você mexeu numa parede: agora mobilio cada cômodo como está". Uma linha por cômodo ("Cômodo 2 · 4x3 · Quarto"), o modelo trocável num clique, o cômodo aceso na miniatura ao passar o mouse, e o botão **Mobiliar os 4 cômodos**. Um passo do Ctrl+Z.

## 1. O mapa do que existe (com arquivo:linha)

### A Sala, a parede e a porta
- **A ferramenta Sala** monta a região e uma parede por aresta em `lib/drawingFactory.ts:146` (`buildRoomFromDraft`) com `buildRoomEdgeWalls` (`:116`): cada parede tem `blocksLight` e `blocksMove` ligados, `door: null`, `regionId` e `regionEdgeIndex`. A store põe tudo num passo em `stores/mapa/fatiaDasParedesESalas.ts:136-137` (`addRoom`, por `lib/fabricaDoMapa/salas.ts:38`).
- **O vínculo com a sala** (`types/mapa/paredes.ts`, `Wall.regionId`): `removeRegion` apaga as paredes vinculadas (`salas.ts:28-35`); `moveRegion` as leva (`salas.ts:314`, com `translateLinkedWalls` em `lib/roomLink.ts:293`); o arrasto de vértice só reposiciona a parede que tem `regionEdgeIndex` (`roomLink.ts:75`); a parede vinculada sem aresta "gira inteira" (comentário de `rotateRegion`, `salas.ts:325-367`). Clicar e arrastar uma parede vinculada move a SALA inteira (`lib/fabricaDoMapa/paredes.ts:23` e `:36`; `stores/mapa/selecao.ts:163-172`).
- **A porta mora na parede**: `addDoorOnWall` (`lib/fabricaDoMapa/portas.ts:494`) parte a parede em até 3 pedaços colineares (`splitWallAround`), e o do meio ganha `door: { open: false, locked: false, kind }`. O comprimento vem da store: `DOOR_LENGTH_BY_KIND` (`stores/mapa/textos.ts:26`: normal 32 px, dupla 64, grade 96), usado em `stores/mapa/fatiaDasPortasEEscadas.ts:27` e `:70`. Abrir e fechar: o mestre por `setWallDoor` (`fatiaDasPortasEEscadas.ts:19`); a jogadora pede `door.toggle` e o host decide (`net/sessao/portasEPinosNaSessao.ts:136-258`: trancada, longe, lado errado).
- **Camada**: parede sem porta é da camada Paredes, com porta é da Portas (`lib/layers.ts:40-42`).

### A visão, o passo e a névoa
- **Passo**: `isDoorPassable` (`lib/collision.ts:36`): só a porta aberta, destrancada e não secreta deixa passar.
- **Visão**: `wallLetsSightThrough` (`lib/visibility.ts:213`) e `visionSegments` (`:227`) dão os segmentos que cortam o olhar; `computeVisibility` (`:71`) acrescenta 6 raios por segmento perto e testa cada segmento só contra os raios do arco dele.
- **Teto**: a sala com `room.roof` esconde o interior até a ficha entrar (`lib/nevoa/faseDasParedesTetosEVisao.ts:157-166`); dentro, vale a linha de visão contra as paredes. Então a parede interna já basta para "fora do quarto não vê dentro", sem regra nova.
- **O que a jogadora recebe da parede**: `wallForPlayer` (`lib/nevoa/pecasParaJogador.ts:196`) tira `desenhoId`, `locked` e `hidden`; `doorForPlayer` (`:84`) é lista do que vai; a montagem é `lib/nevoa/faseDoPacote.ts:387`. Ela só recebe as paredes que já viu (a memória da planta).
- **Custo de +20 a 40 paredes por casa**: a visão ganha até 240 raios por olho perto da casa (6 por segmento), ao lado dos raios de base do círculo; a névoa amostra cada parede conhecida (`wallSamples`). Dez casas com planta somam de 200 a 400 paredes no mapa: isso se mede na cidade cheia (seção 7), não se supõe.
- **A gente de fundo**: porta fechada é barreira para o caminho do figurante (`lib/vida/sala.ts:40`), e o assento só conta se alcançável da porta do contorno (`regras/vida/assentos.ts`). Ver riscos.

### A grade da sala lê paredes e portas de dentro
- `gradeDaSala` (`regras/interior/gradeDaSala.ts:724-756`) põe a sala em casas no quadro da parede mais longa (a sala girada também). As sub-salas saem do chão (`:738-741`).
- `marcarParedes` (`:368-394`): parede que barra o passo entre duas casas de dentro vira `barra` e `encosto` **dos dois lados**. Uma parede interna já é encosto de móvel hoje.
- `barraOPasso` (`:252`): a porta não barra; `fechaAPassagem` (`:258`): a porta tapa a aresta.
- As passagens: as paredes com porta (`:749`), os vãos entre paredes numa aresta do contorno (`vaosEntreAsParedes`, `:473`; o pedido falava em `vaosDaSala`, que não existe: são `vaosEntreAsParedes` e `passagensSemPorta`, `:523`) e os lados abertos para outra região (`ladosAbertos`, `:498`, com `regiaoDeAndar`, `:550`: a menor região do mesmo piso, meia casa para lá).
- `portasDaSala` (`:655-673`): aceita a porta com o meio na borda **ou dentro** do polígono (`:661`), então a porta de uma parede interna já entra como porta da sala, com frente dos dois lados (`:665`). Falta só dizer de que lado fica cada casa, isto é, separar a casa em cômodos. É o que esta parte acrescenta.

### Aplicar e desfazer em 1 passo
- `mobiliarSala` (`regras/interior/aplicar.ts:77`): tira os do clique anterior pelo filtro do Trocar (`tirarOsSoltos`, `citados.ts:160`), no Trocar tira os soltos da sala (`trocarOsMoveis`, `citados.ts:136`; os da sala são `objetosDoComodo`, `:122`), arranja na vez e põe os móveis (`movelDaPeca`, `aplicar.ts:65`). Só mexe em `props`.
- `fatiaDoInterior.ts:53-57`: um `withHistory` com a `typingKey` da escolha (`interior:<sala>:<n>`); `mapStore.ts:225-233` emenda o clique seguinte com a mesma chave no mesmo passo. `mobiliarComodos` (`:74-81`) faz um `withHistory` por cômodo, todos com a mesma chave. A camada Objetos travada ou oculta recusa (`:39-50`).
- **Como `tirarAntes` sabe o que é seu**: não há marca no mapa. A tela guarda os ids dos móveis do último clique (`EscolhaDoInterior.tsx:139`, `aplicado.postos`) e os passa no pedido seguinte. Isso só vale enquanto a escolha está aberta. Para a parede da planta não basta (a escolha fecha, o dono volta outro dia e quer outra planta): daí a marca da seção 5.

### A tela das versões
- `EscolhaDoInterior.tsx`: a chave da escolha (`:84`), o cartão da Casa inteira só com `casaInteiraServe` (`:118-125`; limite `CASAS_PARA_A_CASA_INTEIRA = 96` em `casaInteira.ts:24`), as versões do modelo aberto (`:146-149`), a fila das miniaturas (`:157-173`) e o clique (`:195-206`).
- `versoesDaSala.ts:24-38`: as variantes que servem, na grade do clique. `useMiniaturas.ts:51-92`: uma miniatura por quadro ocioso, pelo `mobiliarSala` simulado. `desenhoDaMiniatura.ts:119-142` (`plantaDaSala`): o chão, as sub-salas e **só as portas da borda** (`:134`); `:210-236`: os móveis e as zonas tracejadas. `MiniaturaDoArranjo.tsx:26`: desenha as zonas.
- A ficha Interior é `components/interior/InteriorDaSala.tsx` (21 linhas: a dica e o botão "Mobiliar"); o `RoomControls.tsx` só a monta. O "Desfazer" da escolha só vale enquanto o passo dela é o último (`EscolhaDoInterior.tsx:97`, `:262`, `:388`); a legenda da miniatura tem porta, secreta e passagem (`MiniaturaDoArranjo.tsx:52-80`).

### A Casa inteira de hoje (o que o dono achou horrível)
`casaInteira.ts:68-98` divide a sala em faixas e zonas por `dividirEmZonas` (`zonas.ts:322`), sem parede, e arranja cada zona num recorte (`recorteDaGrade`, `zonas.ts:557-633`). O recorte já sabe fazer de um pedaço da casa uma `GradeDaSala` de verdade; a planta reaproveita a ideia, com a divisa trocada por parede.

## 2. O senso de arquitetura, como regra pura (`client/src/regras/interior/planta/`)
Tudo puro: entra a grade da casa e as opções, saem as paredes, as portas e os cômodos. Sem React, Pixi, rede nem store; importa só `types/`, `lib/` puro e os vizinhos de `regras/interior/`. Nenhum arquivo passa de 1.000 linhas (alvo: até 350 cada). **Esta pasta não edita `regras/interior/modelos.ts`** (é do P4): o que falta de dado mora nela.

| Arquivo | O que faz |
|---|---|
| `limitesDaPlanta.ts` | as faixas (`Faixa` de `regras/faixa.ts`) e o padrão de cada número; leve, sem dependência |
| `programa.ts` | o tipo de casa vira a lista de cômodos (mínimo, ideal, teto, nível); o crescimento; `TAMANHO_DO_QUARTO` |
| `tipoDaCasa.ts` | `tipoDaCasaPara(uso, padrao, epoca)` e os tipos que servem |
| `treemap.ts` | o treemap quadriculado em casas inteiras |
| `estrategias.ts` | corredor reto e hall central (P3a); em L, cozinha aberta, loja na frente, alcova e despensa fechada (P3b) |
| `corredor.ts` | o grafo de vizinhança e a inserção do corredor |
| `portas.ts` | as portas tiradas do grafo, com as regras de lugar e o aberto ou fechado por nível |
| `gerador.ts` | candidatas, validação, nota e a escolha das 4 a 6 diferentes |
| `paredes.ts` | os cômodos viram `Wall[]` no mundo, com a porta em 3 pedaços, a marca e a assinatura |
| `recorteDoComodo.ts` | um cômodo (as casas dele) vira uma `GradeDaSala` de verdade |
| `aplicarPlanta.ts` | o mapa com a planta posta e mobiliada; `tirarAPlanta` |
| `comodos.ts`, `sugestao.ts` | achar os cômodos de uma grade com paredes do dono e sugerir o modelo de cada um (P1) |

### 2.1 Os números (opções, nunca embutidos; 1 casa ≈ 1,5 m)
`OpcoesDaPlanta`, com o padrão em `limitesDaPlanta.ts`. O painel "Ajustes" ganha os que fizerem sentido para o dono; os outros ficam como opção da regra.
- `minimoDoComodo` (casas, em qualquer sentido): banheiro 2x2; quarto de solteiro 3x3; quarto de casal 3x4; cozinha 3x3; sala 4x4; loja 4x4; escritório 3x3; depósito 2x2; hall 2x2.
- `maximoDoComodo` 1,5 vez a área ideal do cômodo (faixa 1,2 a 2,5). **Bloqueia**: cômodo acima disso tira a candidata, não perde nota. O ideal é o da variante de preferência do cômodo (o Salão, 8x6 = 48; a Cozinha de fazenda, 6x5 = 30); o corredor, o hall de passagem, o pátio e o depósito vazio não têm teto.
- `proporcaoMaxima` 2,0 (faixa 1,5 a 3,0): lado maior sobre o menor. O corredor fica fora.
- `larguraDoCorredor` 1 (faixa 1 a 2; o crescimento pode levar a 2); `corredorMaximo` 15% da área (faixa 5 a 25%).
- `larguraDaPorta` 1 casa (faixa 1 a 2; a casa inteira, não os 32 px da ferramenta Porta); `portaLongeDoCanto` 1 casa (faixa 0 a 2).
- `portasAbertas`: ligado, com o valor `ate-o-nivel` = 1 (faixa 0 a 2): a porta entre dois cômodos de nível até 1 (sala, hall, cozinha, jantar, corredor) nasce aberta; a que dá para um quarto ou banheiro (nível 2) nasce fechada. Desligado, todas nascem fechadas.
- `banheiroNaoAbreNaCozinha` ligado; `quartoNaoVistoDaRua` ligado.
- `casasParaAPlanta` 40 (faixa 24 a 120) e `menorLadoDaPlanta` 5: abaixo disso a casa não se divide. `casasDoUmComodo` 80 (faixa 40 a 160): acima disso o tipo "um cômodo só" não aparece.
- `sobraQueAvisa` 10% (faixa 0 a 30%): a área que nem o crescimento usa e faz o status sugerir outro tipo.
- `plantasNaTela` 6 (faixa 4 a 6); `diferencaMinima` 30% das arestas de parede (faixa 10 a 60%).
- `estiloDaParede`: `da casa` (copia material, feitio, cor, espessura e ponta da parede mais comum da própria sala) ou `padrao`.
- Só na casa com paredes do dono: `vaoQueFechaComodo` 2 casas (faixa 0 a 3) e `menorComodoAchado` 4 casas.

### 2.2 O gradiente público → privado e o programa de cômodos
Cada cômodo tem um nível: **0 entrada** (sala, hall, loja), **1 social e serviço** (cozinha, jantar, escritório, depósito, corredor), **2 privado** (quartos e banheiro). A planta põe o nível 0 colado à entrada, o 1 depois e o 2 no fundo, com o corredor entre o 1 e o 2. O `ZonaDoPlano.onde` de hoje vira o nível (`entrada` 0, `frente` 1, `fundo` 2), e as 5 listas de `modelos/casaInteira.ts` viram os programas, sem reescrever os dados. O tamanho do quarto (casal ou solteiro) fica numa tabela da pasta, `TAMANHO_DO_QUARTO` em `programa.ts`, pela variante de preferência (`casal*` e `camaraDoNobre` = casal; `quartoDeCrianca`, `dormitorio` e `base` = solteiro), sem campo novo em `modelos.ts`.

`programaDaCasa(versao, epoca, padrao, casasLivres, opcoes, trocas?)`:
1. **Encolhe**: as zonas da versão que valem na época e na riqueza (o filtro de hoje, `casaInteira.ts:43-50`), na ordem da prioridade, enquanto a soma dos mínimos vezes 1,25 (a circulação e as paredes) couber. O que não coube sai do fim para o começo, e o status diz o que ficou de fora, com saída (seção 6).
2. **Cresce**: se a soma dos tetos (`maximoDoComodo` de cada um) mais a circulação não cobre a casa, entram cômodos da lista de crescimento do tipo, um por vez, até cobrir: na Casa de família, o 2º quarto, o 3º quarto, a sala de jantar, o escritório, a despensa, o hall de entrada e o quarto de hóspedes. Ainda sobrando: o corredor vai a 2 casas, depois entra um **pátio interno** (cômodo sem teto e sem móvel, no meio da casa, com porta aberta) ou um **depósito vazio** no fundo. Ainda sobrando mais que `sobraQueAvisa`: o status diz "Casa grande demais para Casa de família: experimente a Casa do senhor" (ou o tipo maior que servir), e a planta sai mesmo assim, com o que coube.
3. `trocas` (a saída do "ficou de fora"): `[{ sai: 'quarto', entra: 'escritorio' }]` troca o último quarto de solteiro pelo escritório antes de encolher.

A conta da Vila Tasmaturi (31x15 = 465 casas, Casa de família, médio): o programa base soma uns 200 de ideal e uns 300 de teto; o crescimento põe o 2º e o 3º quarto, o jantar, o escritório, a despensa e o hall (cerca de 140 de teto a mais); com o corredor, a casa fecha sem pátio, e nenhum cômodo passa de 1,5 vez o ideal. É o caso obrigatório do robô.

Por tipo:
- **Casa de um cômodo só** (pobre, medieval; até `casasDoUmComodo`): as plantas são a **alcova** (uma meia parede separa a dormida, com vão de 2 casas, sem porta) e a **despensa fechada** (um cubículo de 2x3 com porta, a comida dentro), cada uma com o espelho. A casa de um cômodo sem parede nenhuma não é planta: é o modelo comum de hoje (Sala de estar, variante S5), na casa pequena, abaixo de `casasParaAPlanta`. Acima disso, nenhuma miniatura sai sem parede.
- **Casa de família**: sala (0), cozinha (1), quarto de casal (2), banheiro (2; no moderno, ou no rico), quarto das crianças (2), despensa (1; rica e média), e o crescimento acima.
- **Casa do mercador** (medieval, rica e média): a **loja** é o cômodo da entrada, na largura inteira da frente, com fundura de 4 a 6 casas, virada para a rua (e com teto: o resto da largura vira depósito ou escritório); o **depósito** encosta na loja, com porta para ela; uma porta da loja leva à casa de trás, uma Casa de família menor, com as mesmas estratégias.
- **Casa do senhor** (rica): hall de entrada obrigatório (2x2 a 3x3), sala grande, e o banheiro pode abrir para o quarto do casal (a suíte, única exceção a "banheiro abre para corredor ou hall"); cresce com mais quartos, o escritório, a biblioteca (Escritório) e o salão de jantar.
- **Apartamento** (moderno): a entrada é a porta do prédio; a cozinha aberta para a sala é a estratégia preferida (quando cabe no teto); banheiro sempre.

`tipoDaCasaPara(uso, padrao, epoca)` (`tipoDaCasa.ts`): o sugerido da tela hoje e o da zona na V4. `uso` é texto opcional até o tipo de uso da V4 existir (ele troca o texto quando nascer). Sem uso: moderno → Apartamento; rico → Casa do senhor; pobre medieval → Casa de um cômodo só (se couber), senão Casa de família; senão Casa de família. Com uso `comercio` (ou o nome da sala dizendo loja) no medieval → Casa do mercador.

**Sala pequena demais para dividir** (menos de `casasParaAPlanta` casas livres, menor lado abaixo de `menorLadoDaPlanta`, ou o programa encolheu a um cômodo só): o botão "Dividir em cômodos" não aparece, e "Mobiliar" segue como hoje. Sem entrada (`portaPrincipal`, `zonas.ts:76`, não acha): "Ponha a porta da rua com a ferramenta Porta." Casa que não é retângulo no quadro (o L, a redonda): "Dividir em cômodos" fica apagado, com a dica "Só em casa retangular, por enquanto."

### 2.3 A planta por treemap quadriculado (Marson & Musse, 2010)
O artigo "Automatic Real-Time Generation of Floor Plans Based on Squarified Treemaps" divide a casa em áreas de privacidade e cada área nos cômodos dela por treemap quadriculado; depois liga por um corredor os cômodos que não encostam no espaço social e tira as portas do grafo de vizinhança. Aqui, na grade da casa, com a parede sempre na aresta entre duas casas.

A entrada do gerador (preparada para a V4): `gerarPlantas(grade, { entrada, reservas, programa, tipo, opcoes, vez })`. `entrada` é `{ casa, lado }`: a casa colada à porta por onde se chega e o lado dela. Na casa térrea é a porta da rua (`portaPrincipal`); no andar de cima do sobrado da V4 será a chegada da escada. `reservas` é a máscara de casas fixas: nenhuma parede as corta, nenhum cômodo com móvel as cobre, e o corredor ou o hall pode passar por elas (a escada e o vão do andar, na V4; o objeto citado que ficou, já agora).

```
plantaCandidata(grade, entrada, reservas, programa, estrategia, espelho, sorte):
  1. Gira o quadro para a entrada ficar no "sul" (a frente) e espelha se pedido.
  2. A estratégia corta o retângulo em faixas por nível (abaixo); as reservas viram
     casas de circulação já postas.
  3. Em cada faixa, o treemap quadriculado: cômodos da maior área para a menor, linhas
     montadas pelo lado curto da faixa, áreas arredondadas para casas inteiras (o resto
     vai ao último da linha); confere mínimo, teto e proporção. Faixa grande demais para
     os tetos: o programa cresce (2.2) e o treemap recomeça. Falhou: tenta o outro eixo.
     Falhou de novo: tira o último cômodo do programa e recomeça (no máximo 3 vezes).
  4. Corredor: o grafo de vizinhança (dois cômodos são vizinhos se dividem um trecho de
     parede de 3 casas ou mais, o que cabe a porta longe dos cantos). Todo cômodo de
     nível 2 precisa ser vizinho do hall, da sala ou do corredor; o que não é ganha
     corredor: uma faixa de 1 a 2 casas tirada dos cômodos no caminho mais curto até o
     espaço social, ao longo das divisas entre eles. Corredor acima do máximo: fora.
  5. Portas (2.4). 6. Validação e nota (2.5).
```

As estratégias (é delas que vêm plantas diferentes de verdade, não só da semente):
- **Corredor reto** (P3a): a faixa da frente (níveis 0 e 1) com a fundura que a área social pede; um corredor de 1 a 2 casas sai dela e vai até a parede do fundo, numa coluna sorteada entre 1/3 e 2/3 da largura; os privados ficam dos dois lados.
- **Hall central** (P3a): um hall de 2x2 a 3x3 colado na entrada; a sala de um lado e a cozinha do outro; os privados na faixa do fundo; corredor paralelo à frente só se algum privado não encosta no hall.
- **Em L** (P3b): a sala e a cozinha ocupam a frente e um dos lados, em L; os privados ficam no retângulo do canto do fundo; corredor na quina de dentro, se preciso.
- **Cozinha aberta** (P3b): a do corredor reto ou a do hall, com a sala e a cozinha num cômodo só, sem parede entre elas, mobiliado pelas zonas de hoje (2 zonas, `dividirEmZonas` e `recorteDaGrade`). **Só vale se o cômodo junto não passa do teto somado** (`maximoDoComodo` da sala mais o da cozinha); senão, a estratégia não entra nas miniaturas.
- **Loja na frente** (P3b, só a Casa do mercador), **alcova** e **despensa fechada** (P3b, só a Casa de um cômodo só), descritas em 2.2.
Cada estratégia, o espelho (privados à esquerda ou à direita) e até 3 sementes dão no máximo 24 candidatas por casa. Nenhuma estratégia produz casa acima de `casasParaAPlanta` sem parede interna.

### 2.4 As portas (do grafo de vizinhança)
- Árvore de ligação a partir do cômodo da entrada, nesta ordem: público com público, social com hall ou sala, privado com corredor ou hall, banheiro com corredor ou hall (na Casa do senhor, também com o quarto do casal). Cada cômodo ganha uma porta; a segunda só se encurtar o caminho de algum cômodo em 4 casas ou mais.
- Cada porta tem `larguraDaPorta` (1 casa) e fica num trecho de parede comum com pelo menos `portaLongeDoCanto` casas livres de cada lado (com o padrão, trecho de 3 casas ou mais). A casa da porta é a do meio do trecho, puxada pela semente para o lado de onde se chega.
- Aberta ou fechada, por `portasAbertas` (2.1): aberta entre sala, hall, cozinha, jantar e corredor; fechada no quarto e no banheiro. A porta aberta continua porta (o jogador a fecha); para a visão e o passo, é como hoje (`lib/collision.ts:36`, `lib/visibility.ts:213`).
- Proibido: porta do banheiro abrindo para a cozinha; quarto **visto da entrada** (a reta do meio da porta da rua ao meio da porta do quarto não cruza parede nenhuma, com as portas internas abertas); duas portas encostadas no mesmo canto.
- A planta nunca mexe na porta da rua nem nas paredes de fora: só põe paredes **dentro**.

### 2.5 Validação, nota e as 4 a 6 diferentes (`gerador.ts`)
- **Bloqueia** (candidata fora): cômodo abaixo do mínimo ou **acima do teto**; proporção acima do máximo (fora o corredor); casa da planta que não se alcança da entrada (busca em largura nas casas: parede barra, porta passa); porta perto do canto; porta proibida; parede que corta uma casa reservada.
- **Nota** (ordena as que passam): área de cada cômodo perto da ideal; corredor pequeno; quartos no fundo; poucas portas; proporções perto de 1,5; pouca sobra.
- **Escolha diversa**: a de melhor nota entra; depois, enquanto houver vaga (até `plantasNaTela`), entra a candidata cuja **menor** diferença para as já escolhidas é a maior, desde que passe de `diferencaMinima`; estratégia ainda não usada vence o empate. A diferença é a das arestas, `|A Δ B| / |A ∪ B|`, sobre o conjunto de arestas de casa com parede (a porta conta como aresta marcada). O espelho só entra depois de cada estratégia que serve ter uma planta.
- **Semente fixa**: a vez da escolha (`saidaDaVez`) dá a semente; mesma casa e mesma vez, mesmas plantas. "Outra planta" passa à próxima do conjunto e, no fim dele, à vez seguinte.

## 3. Mobiliar cada cômodo
Cada cômodo vira uma `GradeDaSala` de verdade por `recorteDoComodo(gradeDaCasa, casasDoComodo)` (`recorteDoComodo.ts`, no P5), no molde de `recorteDaGrade` (`zonas.ts:557`), mas sem divisa: as paredes internas já vêm da grade da casa como `barra` e `encosto` (`gradeDaSala.ts:368`), e a cama encosta nelas como numa parede de fora. As portas do recorte são as arestas de porta e de vão que dão para fora do cômodo, com a frente para dentro (1 a 3 casas).

**Qual caminho do `arranjar` vale**: o comum (`arranjo.ts:770`), o mesmo de uma sala do tamanho certo. Com o teto, o cômodo nunca passa de 1,5 vez o ideal, abaixo do "a partir de" da sala grande (`SALA_GRANDE`, 2 a 6; `fatorDaSalaGrande`, `salaGrande.ts:30`). Mesmo assim, a planta passa `salaGrande: { ligada: false }` a todo cômodo, para não depender do ajuste: nunca entram o `arranjoRepetido` (`arranjo.ts:716`) nem o `arranjoCompacto` (`:670`). Cada cômodo leva o modelo e a variante de preferência do programa e uma semente própria (o molde de `casaInteira.ts:84-96`). O corredor, o hall de passagem, o pátio e o depósito vazio não recebem móvel. A cozinha aberta (só quando cabe no teto somado) é o único cômodo arranjado em 2 zonas.

O que já existe em `arranjo.ts` e nos modelos, e o que falta:

| Regra de "encostado" | Hoje | Falta (P4) |
|---|---|---|
| Cama com a cabeceira na parede | a cama é peça `parede` (costas no norte do desenho) e, numa zona, vai ao meio da parede (`camaSozinha`, `arranjo.ts:532`) | nada novo; a prova mede (seção 7) |
| Criados dos dois lados | `junto` com `cadaLado` (4 usos em `modelos/variantes/quarto.ts`) | nada |
| Tapete embaixo da cama ou do jogo de sofá | **não existe**: o de chão e o móvel nunca dividem casa (`colocacao.ts:129-135`, `cabe`); o tapete vai ao `meio` (`variantes/quarto.ts:21`, `:56`, `:67`, `:80`; `casa.ts:73` e `:124`) ou `junto` do sofá (`variantes/salaDeEstar.ts:45`) | um `onde` novo, `{ em: 'sob', de: <peça>, cobre?: 0 a 1 }`: o tapete centrado na peça de referência (o pé da cama, o meio do jogo de sofá com a mesinha), podendo dividir casa só com ela e com o que é `junto` ou `defronte` dela; posto depois delas; sem a referência, não entra (nunca solto). Troca nos quartos e salas que hoje põem o tapete no `meio` |
| Mesa com cadeiras em volta | `mesaComCadeiras` e `conjunto.ts` | nada |
| Bancada da cozinha numa parede, em linha | as bancadas são peças `parede` soltas (`variantes/cozinha.ts:17` e `:42`) | a segunda bancada `junto` da primeira (ou do fogão), ao longo da mesma parede |
| Bancada em L | **pendente** desde 18/12 ("a perna do L de verdade", parte 4) | fica para depois; em linha atende à prova |
| Banheiro: peças na parede | vaso e pias `PAREDE` (`variantes/banheiro.ts:33-35` e `:47-49`) | nada |
| Banheira no canto | a tina e a banheira da suíte estão no `MEIO` (`variantes/banheiro.ts:13` e `:46`) | `canto` nas duas (o tapete de banheiro continua `junto` dela) |

O P5 não espera o P4: parede, porta e móvel já saem com o arranjo de hoje; as metas do tapete, da banheira e da bancada são só do P4.

## 4. A casa que já tem paredes internas (P1)
`comodosDaGrade(gradeDaCasa, opcoes)` (`comodos.ts`):
1. Para cada par de casas vizinhas de dentro, marca a aresta como **parede** (já é `barra`), **porta** (o segmento de centro a centro cruza uma parede com porta, a secreta inclusive) ou **vão que fecha** (a aresta fica numa linha de parede interna, num buraco de até `vaoQueFechaComodo` casas com parede dos dois lados).
2. Enche as casas pelas arestas livres (busca em largura): cada pedaço é um cômodo. Pedaço menor que `menorComodoAchado` se junta ao vizinho com quem divide mais aresta. Um pedaço só: a casa não tem divisão, e a tela mostra as plantas.
3. Cada cômodo leva as casas, o retângulo que o contém, as portas (a da rua, se for dele), a profundidade (quantas portas da entrada até ele) e a âncora (a menor casa: o id estável enquanto as paredes não mudam).

`sugestao.ts` (`modeloDoComodo`), nesta ordem: o cômodo da entrada é a Sala de estar (a Loja, se o nome da sala diz loja ou o tipo é o mercador); o comprido e estreito (menor lado até 2, proporção acima de 2,5) é corredor, sem móvel; o pequeno (até 6 casas, de 2x2 para cima) com uma porta é o Banheiro; o vizinho da sala com 9 a 20 casas é a Cozinha (uma só); o de 9 casas ou mais, com uma porta e profundidade 2 ou mais, é Quarto; o resto grande é Sala de estar (o jantar). O dono troca qualquer um num clique. Cada cômodo é mobiliado pelo `recorteDoComodo` e o `arranjar` da seção 3, todos num passo do Ctrl+Z. Cômodo achado maior que o teto do modelo dele é mobiliado assim mesmo (as paredes são do dono), com a sala grande de fábrica (aqui o repetir e o compacto valem), e a linha avisa "grande para um quarto".

A mesma `comodosDaGrade` confere a planta gerada: aplicada a planta, ela tem de reencontrar exatamente os cômodos que o gerador fez (a prova cruzada do P1).

## 5. O contrato
Três campos novos, todos opcionais (P0):

```
Wall.planta?:   { casa: string; assinatura: string }   // types/mapa/paredes.ts
Prop.planta?:   { casa: string }                       // types/mapa/objetos.ts:164
Region.planta?: { tipo: string; estrategia: string; vez: number;
                  comodos: { ancora: number; uso: string }[] }   // types/mapa/regioesEAreas.ts
```
- **`Wall.planta`**: `casa` é o id da sala; `assinatura` é um resumo (FNV-1a, em `planta/paredes.ts`) do que a planta pôs: as pontas, a porta (presente e `kind`), `locked`, `secret`, `abreCom`, `porEstado`, `opensFrom`, `semEspiar`, `hidden`, `janela`, `blocksLight` e `blocksMove`. **Não entram** `door.open` (a porta aberta no jogo continua da planta) nem o estilo (material, feitio, cor, espessura, ponta: repintar não tira a parede da planta). O que tira a planta tira **só** as paredes com `planta.casa` igual à sala e assinatura que confere. A que o dono mudou (moveu, trancou, pôs chave, fez secreta) é dele: fica, e o aviso diz "A porta entre a sala e o quarto mudou e ficou".
- **`Prop.planta`**: o móvel que a planta pôs. É o que deixa o "Tirar a planta" de outro dia tirar só os móveis dela, pelo filtro do Trocar seguro (`tirarOsSoltos`: o citado e o que guarda algo ficam e entram no aviso). O móvel que o dono pôs à mão nunca tem a marca.
- **`Region.planta`**: o que a casa é, para a População e a rotina da V4 saberem onde fica o quarto e a cozinha: o tipo, a estratégia, a vez e, por cômodo, a âncora (a casa de menor índice dele na grade da casa) e o uso (`quarto`, `cozinha`, `banheiro`, `salaDeEstar`, `corredor`, `hall`, `patio`...). Teto de 40 cômodos. Só a planta grava; "Mobiliar os cômodos" grava os usos achados (P1). Sai junto no "Tirar a planta".
- A planta **não** usa `regionId`: vinculada, arrastar a parede moveria a casa inteira, e o dono não conseguiria ajustar uma divisória (`paredes.ts:23` e `:36`). Em troca (P0b), `removeRegion`, `moveRegion` e `rotateRegion` (`lib/fabricaDoMapa/salas.ts`) passam a levar também as paredes **e os móveis** com `planta.casa` da subárvore, inteiros, como a parede vinculada sem aresta. O móvel posto à mão continua ficando onde está (o comportamento de hoje).
- As paredes da planta: `wallKind: 'interior'`, `blocksLight` e `blocksMove` ligados, o piso da casa, a camada padrão, o estilo da casa (opção) e a porta (`kind: 'normal'`, aberta ou fechada por nível, destrancada) em 3 pedaços colineares, como `addDoorOnWall`. O id vem de fora (`novoId`), como no `mobiliarSala`.
- **Arquivo**: o leitor tolerante das 3 marcas mora num arquivo novo, `lib/doMapFile/marcasDaPlanta.ts`, ligado por uma chamada em cada cadeia de `lib/mapFile.ts` (paredes `:535`, regiões `:543`, objetos `:597`; o `mapFile.ts` tem 941 linhas e recebe só essas 3). Torto sai campo a campo: textos de até 200 letras, `vez` inteiro, `ancora` inteiro de 0 a 14.400 (`MAX_CASAS_DE_LADO`²), `uso` texto de até 40 letras, cômodo torto sai. O mapa antigo, sem os campos, abre igual.
- **Jogadora**: `wallForPlayer` (`lib/nevoa/pecasParaJogador.ts:196`), `propForPlayer` (`:236`) e `regionForPlayer` (`:172`) tiram `planta`, como já tiram `desenhoId`. A parede chega a ela pelo caminho de sempre: só a que ela já viu, a porta secreta como parede. Nada novo na rede, no protocolo nem na aventura.
- **O Ctrl+Z**: cada planta aplicada é **um passo próprio** (a chave da escolha muda a cada planta: `planta:<sala>:<n>`); o Ctrl+Z volta à planta anterior, e o primeiro passo volta à casa vazia. "Outros móveis" emenda no passo da planta em que está (a mesma chave). "Tirar a planta" é um passo. "Mobiliar os cômodos" é um passo.
- **A regra é uma só**: o mestre aplica, e a jogadora recebe paredes comuns; a visão, o passo e a névoa são os de `lib/` que os dois lados já usam. Nada desta parte roda no jogador.

Os testes do contrato (molde do PLANO): `lib/mapFile.legacy.test.ts` (mapa antigo igual), `lib/mapFile.persistencia.test.ts` (as 3 marcas vão e voltam; as tortas saem), `lib/campanhaInteira.idaEVolta.test.ts` (uma casa com planta na campanha), mais o caso das 3 marcas fora do recorte em `lib/fogFilter.plantaNaVisao.test.ts`, o `tsc` e a guarda.

## 6. A tela
- **Ponto de entrada**: na ficha Interior (`components/interior/InteriorDaSala.tsx`), ao lado de "Mobiliar", o botão **Dividir em cômodos**, visível só na sala que serve (retangular, sem sub-salas, com `casasParaAPlanta` casas livres). Na casa que já tem planta ou paredes do dono, o mesmo botão diz **Planta da casa** e abre o estado certo. O `RoomControls.tsx` não muda.
- **Onde mora**: `components/interior/PlantaDaCasa.tsx` (a escolha da planta) e `ComodosDaCasa.tsx` (os cômodos achados), abertos pela ficha; a cola pura (a lista de plantas da casa, como `versoesDaSala.ts`) em `plantasDaCasa.ts`; os textos em `rotulosDaPlanta.ts`. O `EscolhaDoInterior.tsx` (468 linhas) não ganha a planta: o cartão "Casa inteira" (zonas sem parede) só sai da lista de modelos dele.
- **A ordem na tela**: Época e Riqueza no topo (decidem os tipos); Tipo de casa (segmentado, só os que servem, o de `tipoDaCasaPara` marcado como sugerido; o "Casa de um cômodo só" leva a dica "sem divisão em quartos: só uma meia parede ou uma despensa"); a grade de miniaturas "Planta 1" a "Planta 6", com uma frase embaixo de cada:
  - corredor reto: "Um corredor leva aos quartos";
  - hall central: "Uma entrada pequena no meio, com os quartos atrás";
  - em L: "Sala e cozinha em volta da frente, quartos num canto";
  - cozinha aberta: "Sala e cozinha juntas, sem parede";
  - loja na frente: "A loja dá para a rua, a casa fica atrás";
  - alcova: "Um cômodo só, a cama atrás de meia parede";
  - despensa fechada: "Um cômodo só, com uma despensa de porta".
- **Ações, um clique cada**: clicar numa miniatura aplica; outra miniatura, ou **Outra planta**, troca as paredes; **Outros móveis** mantém as paredes e troca só os móveis; **Desfazer a última planta (tira as paredes junto)**, enquanto o passo dela for o último do Ctrl+Z; **Tirar a planta**, sempre visível na casa com planta, tira só o que ela pôs (paredes com assinatura que confere, móveis soltos marcados, a marca da sala), num passo, e o aviso diz o que ficou.
- **Cômodos desta casa** (casa com paredes do dono, ou planta mexida): a linha "Você mexeu numa parede: agora mobilio cada cômodo como está" (na casa que nunca teve planta: "Esta casa já tem paredes: mobilio cada cômodo como está"); uma linha por cômodo ("Cômodo 2 · 4x3 · Quarto"), o modelo num seletor de um clique; passar o mouse ou o foco do teclado na linha acende o cômodo na miniatura; o botão **Mobiliar os N cômodos**; e, se ainda há paredes marcadas, **Tirar a planta** (as que mudaram ficam, e o aviso as lista).
- **Miniatura**: `desenhoDaMiniatura.ts` ganha as paredes internas e as portas do resultado simulado (hoje `plantaDaSala` só desenha as portas da borda, `:134`), e `MiniaturaDoArranjo.tsx` as desenha como linhas, por cima do chão e por baixo dos móveis. A legenda (`LegendaDaMiniatura`, `:52`) ganha "parede". Continua uma miniatura por quadro ocioso (`useMiniaturas.ts`).
- **Status**: "Pronto: Casa de família · Planta 2 (sala, cozinha, 3 quartos, banheiro)". O que o programa cortou vem com a saída num botão: "Ficou sem escritório (casa pequena). Trocar um quarto por escritório?" (refaz com `trocas`). A sobra: "Casa grande demais para Casa de família: experimente a Casa do senhor", com o tipo num botão.
- **Recusas com o porquê e a ferramenta**: "Ponha a porta da rua com a ferramenta Porta."; camada Paredes, Portas ou Objetos travada ou oculta (o aviso com o botão que libera, como hoje); "Só em casa retangular, por enquanto."
- Só português simples: nada de "treemap", "grafo", "estratégia", "Em L" ou "Hall no meio" soltos na tela.

## 7. Provas, com o número escrito antes de codar
No máximo 3 testes certeiros por item (regra do dono). As camadas da regra global de teste valem: robô, gráfico e folha primeiro; print só de layout; o dono joga por último e decide.

**Robô das plantas** (`regras/interior/planta/planta.robo.test.ts`, no projeto `lento`; 50 sementes no dia a dia pela variável `PLANTA_SEMENTES`, 200 no portão). No P3a e no P5, só a Casa de família; do P3b em diante, os 5 tipos. 200 sementes × tipos × 3 tamanhos (pequena 10x8, média 18x12, grande 31x15), com a entrada sorteada num dos 4 lados, as 2 épocas e as 3 riquezas em rodízio, mais o **caso obrigatório**: a 31x15 da Vila Tasmaturi (porta embaixo, como em `casaInteira.test.ts`) com a Casa de família, nas 3 riquezas, em toda semente. Todas as plantas do conjunto são conferidas nas paredes; a primeira é aplicada com os móveis. Metas:
- 100% das casas de cada planta alcançáveis a partir da entrada;
- 0 cômodos abaixo do mínimo; **0 acima do teto** (1,5 vez o ideal); 0 acima da proporção (fora o corredor);
- 0 plantas sem parede interna numa casa acima de 40 casas;
- 0 portas a menos de 1 casa do canto; 0 portas de banheiro para a cozinha; 0 quartos vistos da entrada; com o padrão, 100% das portas de quarto e banheiro fechadas e 100% das outras abertas;
- 0 móveis cruzando parede (a pegada girada, encolhida 0,05 casa, contra todos os segmentos de parede e de porta);
- **densidade** de cada quarto e sala (casas com móvel que barra ÷ casas do cômodo; o tapete não conta) entre 25% e 45%;
- **nenhum vazio maior que 8x8** (o maior quadrado de casas livres dentro de um cômodo com móvel), a mesma régua de `casaInteira.test.ts` de hoje;
- pelo menos 90% das camas (fora o berço) com a cabeceira encostada em parede de verdade;
- de 4 a 6 plantas por sala nas médias e grandes e pelo menos 3 nas pequenas (a de 10x8 não comporta mais estratégias de verdade; no P3a, com 2 estratégias, a meta é 4 na média e na grande, contando o espelho), e todo par com pelo menos 30% das arestas de parede diferentes;
- tempo: mediana do conjunto de plantas (só paredes) até 15 ms na grande; uma planta mobiliada até 40 ms; nenhuma acima de 150 ms.

**A gente com o Senta, no P5** (`lib/vida/gente/plantaComGente.robo.test.ts`, arquivo novo que só lê `lib/vida/`): 20 sementes, a 18x12 e a 31x15 com a Casa de família aplicada, uma área de gente na casa com o Senta ligado e 8 figurantes, 120 s simulados no passo da gente (400 ms). Metas: 0 figurantes presos (todo figurante tem caminho até a entrada no fim); alguém sentado em pelo menos 95% das sementes.

**A visão, no P5** (`lib/fogFilter.plantaNaVisao.test.ts`): casa de 18x12 com teto e a planta da semente 1; a ficha da jogadora na sala e a porta do quarto fechada: nenhuma casa do quarto no polígono de visão e nenhum móvel do quarto no recorte dela; com a porta aberta, parte do quarto aparece; nenhuma parede, objeto ou sala do recorte leva o campo `planta`.

**O "encostado", no P4** (`regras/interior/arranjo.test.ts`, teste 1, nos 12 modelos e nas salas de prova): 0 tapetes (`tapete`, `esteiraDePalha`; o `tapeteDeBanheiro` fica de fora: ele é "na frente da banheira") sem móvel em cima (pelo menos 25% da pegada de um móvel sobre o tapete); 100% das banheiras e tinas encostadas em 2 paredes; pelo menos 90% das camas com a cabeceira na parede.

**A store, no P6** (`stores/mapStore.planta.test.ts`): planta 2, planta 4, Ctrl+Z volta à 2 (as mesmas paredes), Ctrl+Z volta à casa vazia; "Outros móveis" não abre passo novo; "Tirar a planta" num outro dia (escolha nova) tira as paredes e os móveis marcados e deixa a parede mudada e o móvel posto à mão; camada Paredes travada recusa.

**Jornada só de cliques, no P7a** (`client/e2e/planta-jornada.spec.ts`, com `e2e/helpers/mestreDeMentira.ts`; vermelha antes de codar a tela): casa vazia de 31x15 com porta → Interior › **Dividir em cômodos** → Planta 2 → o status diz "Pronto" e a casa tem paredes internas → Planta 4 → Ctrl+Z (volta à Planta 2) → **Tirar a planta** → nenhuma parede com `planta` e nenhum móvel na casa. No P7b, a mesma jornada ganha a casa com paredes desenhadas: "Mobiliar os 3 cômodos" → Ctrl+Z.

**A medida**: a cidade cheia (`client/desempenho/rotina-no-app/cidadeCheia.ts`) com 10 casas de 18x12 com planta deve ficar na fatia I do PLANO (0,5 ms de trabalho do quadro p95 sobre a base do dia), sem nenhuma tarefa de 200 ms ou mais. Quem mexe no `cidadeCheia.ts` é o dono da trilha de desempenho; aqui só se pede a medida.

**A folha para o olho (G)** (molde de `folhaDosInteriores.test.ts`, pulada sem `FOLHA_DAS_PLANTAS=1`; grava `docs/design/cidade-viva/plantas.png`, com o nome de cada cômodo): vai ao conselho **e** ao dono no chat, como imagem, antes de ele jogar.
- 1ª folha, logo depois do P7a: a Casa de família nos 3 tamanhos e a 31x15 obrigatória, médio e rico, 2 plantas cada.
- 2ª folha, depois do P3b: os 5 tipos × 3 tamanhos (15 plantas) mais a 31x15 obrigatória.

## 8. Etapas e donos
Cada etapa: o teste da linha e um commit só dos próprios caminhos (`git commit -- <caminhos>`), na main, sem worktree. **No máximo 2 escritores ao mesmo tempo**: a corrente A (um dono por vez, em sequência, porque o gerador, as paredes, a aplicação, a store e a tela dependem um do outro) e o escritor B, em caminhos que não se cruzam com os dela. Não há mais um W1 separado. Leitores (`testador`, `verificador-realidade`): até 2.

**Corrente A, o caminho mais curto até o dono ver parede:**

| # | Etapa | Caminhos | Agente | Prova |
|---|---|---|---|---|
| 1 | **P0**, o contrato: os 3 campos, o leitor tolerante e a jogadora sem eles | `types/mapa/paredes.ts`, `types/mapa/objetos.ts`, `types/mapa/regioesEAreas.ts`, `lib/doMapFile/marcasDaPlanta.ts` (novo), 3 linhas em `lib/mapFile.ts`, `lib/nevoa/pecasParaJogador.ts` | `programador` | os 3 do contrato |
| 2 | **P2**, o programa: os números, encolher, crescer, `trocas`, `TAMANHO_DO_QUARTO`, `tipoDaCasaPara` | `planta/limitesDaPlanta.ts`, `programa.ts`, `tipoDaCasa.ts` (não toca `modelos.ts` nem `casaInteira.ts`: só lê) | `programador` | `programa.test.ts`: 5 tipos × 3 tamanhos e a 31x15; nenhum mínimo estourado; a soma dos tetos cobre a casa ou o aviso sai |
| 3 | **P3a**, o gerador só da Casa de família, com corredor reto e hall central, `entrada` e `reservas` | `planta/treemap.ts`, `estrategias.ts`, `corredor.ts`, `portas.ts`, `gerador.ts` | `programador` | o robô, só paredes, Casa de família |
| 4 | **P5**, as paredes no mundo, o recorte do cômodo, a planta aplicada e mobiliada, `tirarAPlanta` | `planta/paredes.ts`, `recorteDoComodo.ts`, `aplicarPlanta.ts`, os 2 testes novos | `programador` | o robô completo da Casa de família; a gente com o Senta; a visão |
| 5 | **P6**, a store: `porPlanta(pedido, chave)`, `outrosMoveis`, `tirarAPlanta`, a recusa pelas camadas Paredes, Portas e Objetos | `stores/mapa/fatiaDoInterior.ts` e a assinatura no `MapStoreState` | `programador` | `stores/mapStore.planta.test.ts` |
| 6 | **P7a**, a tela mínima: o botão na ficha, Época e Riqueza, Tipo (só Família por enquanto), Planta 1 a N, Outra planta, Outros móveis, Desfazer, Tirar a planta, a legenda, as recusas | `components/interior/InteriorDaSala.tsx`, `PlantaDaCasa.tsx`, `plantasDaCasa.ts`, `rotulosDaPlanta.ts`, `desenhoDaMiniatura.ts`, `MiniaturaDoArranjo.tsx`, `interior.css`, e a saída do cartão "Casa inteira" em `EscolhaDoInterior.tsx` | `programador-frontend`, com as skills de design do Emil | a jornada só de cliques; **a 1ª folha vai ao conselho e ao dono** |
| 7 | **P3b**, as outras estratégias (em L, cozinha aberta com o teto, loja na frente, alcova, despensa fechada), os 4 outros tipos, o crescimento deles, a diversidade de 4 a 6 | `planta/estrategias.ts`, `gerador.ts`, `programa.ts` | `programador` | o robô com os 5 tipos; **a 2ª folha vai ao conselho e ao dono** |
| 8 | **P1**, a casa com paredes do dono: `comodosDaGrade`, `modeloDoComodo`, a mobília dos cômodos achados, `mobiliarOsComodos` na store | `planta/comodos.ts`, `sugestao.ts`, `aplicarPlanta.ts`, `stores/mapa/fatiaDoInterior.ts` | `programador` | `comodos.test.ts` (casa de 18x12 com paredes desenhadas: 4 cômodos, uma porta e um vão; a casa sem divisão dá 1) e a prova cruzada sobre as plantas do robô |
| 9 | **P7b**, o resto da tela: Cômodos desta casa, o cômodo aceso, os 5 tipos, as frases, o "ficou de fora" com saída, a sobra com o tipo maior | `components/interior/ComodosDaCasa.tsx`, `PlantaDaCasa.tsx`, `rotulosDaPlanta.ts` | `programador-frontend` | a jornada com a casa de paredes desenhadas |

**Escritor B, em paralelo desde já, em caminhos que a corrente A não toca:**

| Etapa | Caminhos | Agente | Prova |
|---|---|---|---|
| **P4**, o "encostado": `sob` (o tapete), a banheira no canto, a bancada em linha | `regras/interior/modelos.ts` (o tipo `OndeFica`, `:48`; ninguém mais mexe neste arquivo nesta parte), `colocacao.ts`, `arranjo.ts`, `modelos/casa.ts`, `modelos/variantes/quarto.ts`, `salaDeEstar.ts`, `banheiro.ts`, `cozinha.ts` | `programador` | `arranjo.test.ts`, teste 1, com as metas do P4 |
| **P0b**, depois do commit do P0: mover, girar e apagar a casa levam as paredes e os móveis marcados | `lib/fabricaDoMapa/salas.ts` | `programador` | `lib/fabricaDoMapa/salas.planta.test.ts`: mover, girar 90° e apagar levam as marcadas e deixam o móvel posto à mão |

O P5 não espera o P4 (só importa o `arranjar`); quando o P4 entra, o robô do P5 roda de novo uma vez, antes da 1ª folha.

**Depois da corrente**: P8 (leitores) — a medida da cidade cheia, pedida ao dono da trilha de desempenho, e a jornada do Senta (`e2e/prova-cidade-viva-senta.spec.ts`) numa casa com planta; o conselho (no máximo 3 voltas, contando esta). P9 (o integrador) — os `CLAUDE.md` (`regras`, seção `interior/planta/`; `stores`), o diagrama `docs/diagrams/planta-da-casa.html` com a linha no `INDEX.md`, a guarda (`node scripts/guarda-do-codigo.cjs`), a auditoria item por item contra o literal do PEDIDOS (`verificador-realidade`) e a publicação. Rust: nenhum.

**Contenção com o resto da cidade viva**: nenhuma etapa toca `genteDeFundo.ts`, `GenteDaSala.tsx`, `stores/vidaStore.ts`, as categorias de `lib/mobilia/` (`tipos.ts`, `pecasNovas.ts`, `doGrupoDoObjeto/`, `usoDoObjeto.ts`) nem `RoomControls.tsx`; em `lib/vida/` só entra um arquivo de teste novo, que lê. Os pontos com um dono por vez: `types/mapa/*` e `lib/mapFile.ts` (o contrato: a planta vem antes da V4, então o P0 é o contrato desta onda, e a A0 da V4 entra depois do commit dele; o `Region.planta` já é o gancho da V4); `lib/fabricaDoMapa/salas.ts` (o P0b vai antes da trilha do prédio); `lib/nevoa/pecasParaJogador.ts` (3 linhas). `client/desempenho/rotina-no-app/janela.ts` e os outros arquivos sujos de outra sessão ficam intocados.

## 9. Riscos e o que fica para depois
**Riscos** (e como aparecem cedo):
1. **A escala não fecha**: com o teto, a soma dos cômodos pode não cobrir a casa (sobra) ou o treemap não achar arrumação com todos abaixo do teto. Mitigação: o crescimento, o corredor de 2, o pátio e o depósito vazio, e o aviso que sugere o tipo maior; o robô conta desde o P3a, com a 31x15 obrigatória. Se a 31x15 da Casa de família sair com pátio ou aviso, o conselho vê na 1ª folha.
2. **Senso de arquitetura é olho, não só número**: o robô garante as regras, mas a planta pode passar e ainda parecer estranha (o corredor comprido, o quarto de 3x6). Mitigação: as duas folhas vão ao conselho e ao dono antes de ele jogar; o dono ajusta só os números.
3. **A densidade de 25% a 45%** pode brigar com o quarto mínimo (3x3 com cama de casal passa de 45%) e com o quarto no teto (pode ficar abaixo de 25%). Se o robô do P5 mostrar isso, a faixa ou os mínimos voltam ao conselho antes da tela, nunca em silêncio.
4. **A gente com portas**: com o padrão, os quartos e o banheiro ficam fechados, e a gente usa sala, cozinha e corredor (é o realista). O teste da gente no P5 pega quem ficar preso; se alguém ficar, a faixa `ate-o-nivel` sobe para 2 nas casas com gente, por decisão anotada.
5. **Custo das paredes na cidade cheia** (até 400 paredes a mais em 10 casas): a medida decide. Se passar da fatia, a primeira alavanca é juntar os pedaços colineares de parede sem porta (menos segmentos).
6. **A parede mexida muda o modo** da tela para "Cômodos desta casa": a linha que explica e o "Tirar a planta" sempre à vista evitam o susto.
7. **O Ctrl+Z por planta** gasta um passo do histórico por troca (o desfazer guarda o mapa inteiro, com teto `HISTORY_CAP`): 10 trocas são 10 passos. Aceito; "Tirar a planta" é o atalho para a casa vazia.
8. **A porta de 1 casa** é maior que a da ferramenta Porta (32 px): o desenho da porta normal esticada é conferido nos prints de layout (até 3).

**Fica para depois** (vai ao PEDIDOS como ideia, para o dono confirmar):
- Casa em L, redonda ou com sub-salas: nesta parte a planta só vale no retângulo.
- O nome de cada cômodo no mapa (virar sub-sala com nome, `parentId`): hoje o cômodo é paredes mais o `Region.planta`.
- Janelas nas paredes de fora de cada cômodo; a escada interna e o segundo andar (a trilha do prédio, V4, usa `entrada` e `reservas`).
- A bancada em L de verdade, a peça "em cima de" (a TV na cômoda) e os dois sofás em U (as pendências de 18/12 da parte 4).
- "Meus arranjos" guardando uma planta.
- A planta pela zona da cidade (`tipoDaCasaPara` com o uso da V4) no "Mobiliar salas vazias da cena".
