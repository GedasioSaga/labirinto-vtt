# Cidade viva, parte 5: a planta da casa (paredes de verdade)

Pedido do dono em 18/12/2026, às 07:58 (PEDIDOS.md, literal): "Nossa cara, isso ta bem horrivel essa parte da mobilia, eu achei que você ia criar quartos e salas usando paredes e afins, mas isso só parece um monte de objeto aleatorio, você precisa melhorar o seu senso de arquitetura."
As respostas dele, entre 07:58 e 08:00: as paredes internas são **de verdade** (barram a visão e o passo e têm portas que abrem); ele **escolhe entre 4 a 6 plantas** em miniatura e pode trocar; a casa que já tem paredes internas desenhadas por ele tem **cada cômodo mobiliado**; vai **direto no programa**, sem protótipo HTML, com o conselho (no máximo 3 voltas).
Ordem nova (08:03): esta parte primeiro, depois a V4 (prédio, População, zona), depois a V3. Plano escrito em 18/12/2026, a partir das 08:06; voltas 1 e 2 do conselho consertadas no mesmo dia. Vale por cima da "Casa inteira" da parte 4 onde as duas falarem do mesmo assunto.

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

## Consertos da volta 2 do conselho (18/12; o Executor aprovou, o Contrário e o De Fora deram FALTA)
| # | O conserto | Onde entrou |
|---|---|---|
| 1. Conta em dobro | o programa da planta é uma tabela própria (`programa.ts`), por tipo e riqueza, com a base e o crescimento separados: o crescimento só tem o que não está na base. A conta da 31x15 nas 3 riquezas está escrita | 2.2 |
| 2. Pobre na casa grande | a casa grande cresce com **anexos de trabalho mobiliados** (estábulo, paiol, ferrador, oficina, adega, armazém, escritório), e o pátio vira **quintal mobiliado** (poço, horta, varal, banco); nada fica vazio. Os anexos que não têm modelo hoje (estábulo, paiol, quintal) nascem como dado no P4b, com peças do catálogo. O aviso de sobra sugere um tipo da mesma riqueza ou "dividir em duas casas", nunca a Casa do senhor ao pobre | 2.2, 3, 8 (P4b) |
| 3. O vazio medido em todo lugar | "nenhum vazio maior que 8x8" vale em todo cômodo (pátio, hall, anexo e depósito também); só o corredor de até 2 casas fica fora; a casa inteira tem teto de área sem móvel (78%); o hall tem teto de área (9 casas) | 2.1, 7 |
| 4. Densidade | a saída escolhida é o **teto calibrado**: o teto de cada cômodo é o menor entre 1,5 vez o ideal e a maior área em que a variante dele ainda passa de 25% de casas com móvel (nunca abaixo do ideal). Nada de repetir peça | 2.1, 3 |
| 5. Colagem | copiar, colar e duplicar tiram as marcas da planta (`cloneWall`, `cloneProp`, `cloneRegion` em `lib/entityClone.ts`); a cópia da cena inteira (`cloneSceneMap`) troca a `casa` pelo id novo da sala | 5, 8 (P0b) |
| 6. Botão sempre à vista | "Dividir em cômodos" aparece em toda sala grande; quando não serve, desligado e com o motivo ao lado | O que o mestre faz, 6 |
| 7. O Desfazer que não mente | "Voltar à planta anterior"; na 1ª planta, "Voltar à casa vazia"; "Tirar a planta" continua tirando tudo | O que o mestre faz, 6 |
| 8. "Outra planta" ambíguo | virou **Mais plantas** (gera outro conjunto de 4 a 6); trocar é clicar noutra miniatura | O que o mestre faz, 2.5, 6 |
| 9. Voltar às miniaturas | em "Cômodos desta casa" (planta mexida), **Escolher outra planta (refaz as paredes)** | O que o mestre faz, 6 |
| 10. Robô dos móveis | o robô dos móveis do P5 só roda depois do commit do P4 (e do P4b, para o caso pobre), ou com o escritor B parado | 7, 8 |
| 11. A 1ª folha mais cedo | sai logo depois do P5 (teste puro) e vai ao conselho e ao dono enquanto o P6 e o P7a andam | 7, 8 |

## Volta 3 do conselho (18/12): APROVA. Ressalvas para a construção

O Contrário e o De Fora aprovaram. O plano está fechado e as ressalvas abaixo viram tarefa da etapa indicada:

- **P5, pobre moderno na 31x15:** sem estábulo e paiol, o crescimento repete a oficina mecânica e o depósito. O robô confere a 31x15 também no moderno, e a folha mostra esse caso ao dono.
- **P5, antes de calibrar:** listar as variantes que já ficam abaixo de 25% de densidade na área ideal. Elas não podem reprovar sem saída; conserto na variante ou exceção anotada.
- **P5, `sobraQueAvisa`:** escrever o número no código e no plano antes da 1ª folha. Ponto de partida: avisar quando a sobra passa de 15% da área.
- **P7a, tela:**
  - alinhar os motivos do botão desligado (linha 34, 3 motivos, contra "as 4 frases do fim de 2.2"); feito no P7a (18/12): a lista única são as 4 frases do fim de 2.2, iguais aqui, em "O que o mestre faz" e em `components/interior/rotulosDaPlanta.ts` (`MOTIVO_DO_BOTAO`);
  - "Voltar à planta anterior" fica desligado, com o motivo, quando o passo dela deixa de ser o último do Ctrl+Z;
  - dica curta ao lado de "Tirar a planta": "tira só o que a planta pôs, guarda o que você mexeu";
  - quando a parede do dono esconde "Escolher outra planta", uma linha diz por quê;
  - em vez de "mobilio cada cômodo", escrever "cada cômodo será mobiliado como está"; feito no texto do plano (19/12): as duas linhas de "Cômodos desta casa" já dizem assim, e a tela delas é do P7b.

## O que o mestre faz
1. Clica na casa vazia (a sala de 31x15 da Vila Tasmaturi). Na ficha **Interior** da sala, ao lado de "Mobiliar", fica o botão **Dividir em cômodos**, sempre à vista na sala grande (40 casas ou mais). Quando não serve, ele aparece desligado e com o motivo ao lado, um dos 4 do fim de 2.2: "A casa já tem sub-salas: use Mobiliar a casa", "Só em casa retangular, por enquanto", "Ponha a porta da rua com a ferramenta Porta", "Casa pequena demais para dividir". Só no P7a há um quinto, "A casa já tem paredes por dentro: por enquanto, use Mobiliar" (a casa com paredes do dono é do P7b, que o tira).
2. Na escolha, no topo, **Época** e **Riqueza** (decidem quais tipos aparecem). Embaixo, **Tipo de casa** (Casa de família, Casa de um cômodo só, Casa do mercador, Casa do senhor, Apartamento; só os que servem), com o sugerido marcado. Depois, de 4 a 6 miniaturas, "Planta 1" a "Planta 6", cada uma com paredes, portas e móveis já postos para ESTA casa e uma frase embaixo ("Um corredor entre os cômodos, da frente ao fundo").
3. Clica numa: a casa ganha as paredes internas, as portas (abertas entre sala, cozinha, hall e corredor; fechadas nos quartos e no banheiro) e os móveis de cada cômodo, anexos e quintal inclusive. Clicar noutra miniatura troca as paredes. **Mais plantas** gera outro conjunto de 4 a 6. **Outros móveis** mantém as paredes e troca só os móveis.
4. Cada planta aplicada é um passo do Ctrl+Z. O botão da tela diz o que faz: **Voltar à planta anterior** e, na primeira planta, **Voltar à casa vazia**. **Tirar a planta** tira só o que a planta pôs, em qualquer dia, num passo.
5. Casa em que ele já desenhou (ou mexeu) paredes internas: aparece **Cômodos desta casa**, com a linha "Você mexeu numa parede: cada cômodo será mobiliado como está" (texto da volta 3 do conselho, alinhado no P7a em 19/12; a linha mora no P7b). Uma linha por cômodo ("Cômodo 2 · 4x3 · Quarto"), o modelo trocável num clique, o cômodo aceso na miniatura ao passar o mouse, e o botão **Mobiliar os 4 cômodos**. Se todas as paredes de dentro vieram de uma planta, aparece também **Escolher outra planta (refaz as paredes)**, que tira as paredes da planta (também as que ele mudou) e volta às miniaturas, num passo do Ctrl+Z.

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
| `programa.ts` | a tabela por tipo e riqueza: a base e o crescimento, sem uso repetido (uso, nível, variante por época); encolher e crescer; `TAMANHO_DO_QUARTO` |
| `tetosCalibrados.ts` | dado gerado pelo `tetosCalibrados.robo.test.ts` (P5): a maior área em que cada variante passa de 25% de densidade |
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
- `minimoDoComodo` (casas, em qualquer sentido): banheiro 2x2; quarto de solteiro 3x3; quarto de casal 3x4; cozinha 3x3; sala 4x4; loja 4x4; escritório 3x3; depósito 2x2; hall 2x2; anexo de trabalho 4x4; quintal 4x4.
- `tetoDoComodo`, **o teto calibrado** (volta 2, item 4). O teto de cada cômodo é o **menor** entre 1,5 vez a área ideal da variante dele (`tetoPeloIdeal` 1,5, faixa 1,2 a 2,5) e a maior área em que essa variante ainda passa de 25% de casas com móvel; nunca abaixo do ideal. **Bloqueia**: cômodo acima do teto tira a candidata, não perde nota. A segunda parte é uma tabela de dados, `planta/tetosCalibrados.ts`, gerada e conferida por `tetosCalibrados.robo.test.ts` (ele falha se a tabela envelheceu): para cada variante que o programa usa, o `arranjar` roda em salas do ideal até 1,5 vez o ideal (proporção até 2, 10 sementes), e entra a maior área em que a mediana da densidade passa de 25%. Escolhido o teto, **não** se acrescenta peça repetida para encher: a densidade vem do tamanho certo. Até a tabela existir (no P5, depois do P4 e do P4b), vale 1,5 vez o ideal.
- `hallMaximo` 9 casas (faixa 4 a 12): o hall é passagem, sem móvel, e nunca passa de 3x3. O corredor é o único cômodo sem teto (ele tem o `corredorMaximo`).
- `proporcaoMaxima` 2,0 (faixa 1,5 a 3,0): lado maior sobre o menor. O corredor fica fora.
- `larguraDoCorredor` 1 (faixa 1 a 2); `corredorMaximo` 15% da área (faixa 5 a 25%).
- `larguraDaPorta` 1 casa (faixa 1 a 2; a casa inteira, não os 32 px da ferramenta Porta); `portaLongeDoCanto` 1 casa (faixa 0 a 2).
- `portasAbertas`: ligado, com o valor `ate-o-nivel` = 1 (faixa 0 a 2): a porta entre dois cômodos de nível até 1 (sala, hall, cozinha, jantar, corredor, anexo, quintal) nasce aberta; a que dá para um quarto ou banheiro (nível 2) nasce fechada. Desligado, todas nascem fechadas.
- `banheiroNaoAbreNaCozinha` ligado; `quartoNaoVistoDaRua` ligado.
- `casasParaAPlanta` 40 (faixa 24 a 120) e `menorLadoDaPlanta` 5: abaixo disso a casa não se divide. `casasDoUmComodo` 80 (faixa 40 a 160): acima disso o tipo "um cômodo só" não aparece.
- `sobraQueAvisa` 10% (faixa 0 a 30%): quando a lista de crescimento acaba e os anexos começam a se repetir (2.2), a área dos repetidos acima disso faz o status avisar.
- `plantasNaTela` 6 (faixa 4 a 6); `diferencaMinima` 30% das arestas de parede (faixa 10 a 60%).
- `estiloDaParede`: `da casa` (copia material, feitio, cor, espessura e ponta da parede mais comum da própria sala) ou `padrao`.
- Só na casa com paredes do dono: `vaoQueFechaComodo` 2 casas (faixa 0 a 3) e `menorComodoAchado` 4 casas.

### 2.2 O gradiente público → privado e o programa de cômodos
Cada cômodo tem um nível: **0 entrada** (sala, hall, loja), **1 social e serviço** (cozinha, jantar, escritório, depósito, corredor, anexo de trabalho, quintal), **2 privado** (quartos e banheiro). A planta põe o nível 0 colado à entrada, o 1 depois e o 2 no fundo, com o corredor entre o 1 e o 2. Os anexos e o quintal vão para o fundo do nível 1, do lado oposto aos quartos quando dá, com porta para o corredor, a cozinha ou o quintal.

**O programa é uma tabela própria** (`programa.ts`; volta 2, item 1), por tipo de casa e por riqueza, com duas listas que não se repetem: a **base** e o **crescimento**. O crescimento só tem o que não está na base. Cada linha diz o uso, o nível e a variante de preferência por época (a mesma escolha de `varianteDaZona`, `casaInteira.ts:53`; a tabela pode forçar uma variante pelo id, como a folha das variantes). O `casaInteira.ts` e o `modelos.ts` não mudam: a tabela só lê os modelos. O tamanho do quarto (casal ou solteiro) sai da variante (`casal*` e `camaraDoNobre` = casal; o resto = solteiro).

**Casa de família, medieval** (ideal × teto de cada cômodo, pelo teto de 1,5 vez; o calibrado só pode ser menor):

| Riqueza | Base | Crescimento, nesta ordem |
|---|---|---|
| Pobre (5) | sala (Sala de base, 6x5: 30 × 45); cozinha de chão (C2: 16 × 24); quarto de catre (Q3: 9 × 13); quarto das crianças (Quarto de base: 30 × 45); porão de raízes (D3: 12 × 18). Sem jantar | **estábulo** (novo, P4b: 48 × 72); **oficina do ferrador** (Ferraria, F3: 63 × 94); **paiol** (novo, P4b: 36 × 54); **depósito de caixas e barris** (Depósito de base: 30 × 45); **quintal** (novo, P4b: 48 × 72) |
| Médio (7) | Salão (S1: 48 × 72); cozinha de fazenda (C6: 30 × 45); casal com lareira (Q1: 30 × 45); quarto de criança (Q5: 20 × 30); despensa (D2: 12 × 18); 3º quarto (Q5: 20 × 30); sala de jantar (S1: 48 × 72) | **hall de entrada** (4 × 9, sem móvel); **escritório** (Casa de contas, E1: 48 × 72); **adega** (D1: 35 × 52); **oficina** (Ferraria de vila, F1: 56 × 84); **quintal** (48 × 72) |
| Rico (9) | Salão (S1: 48 × 72); cozinha de castelo (C1: 56 × 84); casal com lareira (Q1: 30 × 45); quarto de criança (Q5: 20 × 30); adega (D1: 35 × 52); 3º quarto (Q5: 20 × 30); banho de tina (B1: 25 × 37); câmara do nobre (Q4: 42 × 63); sala de jantar (S1: 48 × 72) | **escritório** (E1: 48 × 72); **biblioteca** (Escritório, Scriptorium E2 forçado: 70 × 105); **capela** (Templo, Capela de vila sem bancos R2 forçada: 60 × 90); **armazém** (Depósito, D4: 49 × 73); **jardim** (o quintal, com canteiro e banco: 48 × 72). Sala de música: não há modelo; fica para depois |

No moderno, as mesmas listas trocam as variantes medievais pelas modernas que existem (sala da TV, cozinha em U, casal moderno, banheiro em linha ou suíte, garagem D5, oficina mecânica F6, detetive E5 como escritório); estábulo, paiol, capela e biblioteca não entram. O robô confere as duas épocas.

Os 3 modelos novos (P4b, só dado, em `regras/interior/modelos/anexos.ts`, com peças que já estão no catálogo): **Estábulo** (`baiaDeCavalo`, `cocho`, `feno`, `carroca`), **Paiol** (`feno`, `carroca`, `barril`, `caixa`, `galinheiro` no pobre) e **Quintal** (`poco`, `horta`, `varalDeRoupa`, `bancoDePraca`, `canteiroDeFlores`, `fornoDePao` no medieval). Eles também passam a aparecer no Mobiliar comum, como os outros modelos.

`programaDaCasa(versao, epoca, padrao, casasLivres, opcoes, trocas?)`:
1. **Encolhe**: a base, na ordem da tabela, enquanto a soma dos mínimos vezes 1,25 (a circulação) couber. O que não coube sai do fim para o começo, e o status diz o que ficou de fora, com saída (seção 6).
2. **Cresce**: enquanto a soma dos tetos mais o corredor não cobre a casa, entra o próximo do crescimento. Acabou a lista e ainda falta: a lista dos anexos (o que não é hall nem quintal) recomeça, um 2º paiol, uma 2ª oficina, todos mobiliados. **Nunca entra cômodo vazio**: o pátio e o depósito vazio da volta 1 saíram. Se os repetidos passarem de `sobraQueAvisa`, o status sugere um tipo **da mesma riqueza** (médio: a Casa do mercador; rico: a Casa do senhor) ou, sem tipo maior (o pobre), "Casa grande para uma família só: desenhe duas casas com a ferramenta Sala". Nunca a Casa do senhor para o pobre.
3. `trocas` (a saída do "ficou de fora"): `[{ sai: 'quarto', entra: 'escritorio' }]` troca o último quarto de solteiro pelo escritório antes de encolher.

**A conta da 31x15 da Vila Tasmaturi** (465 casas, Casa de família, medieval, porta embaixo; corredor de 1 casa com cerca de 35 casas, 7,5%; a cobrir: 430). Fecha quando a soma dos ideais fica abaixo de 430 e a soma dos tetos acima:

| Riqueza | Cômodos | Ideal somado | Teto somado | Sobra | O que ocupa a sobra |
|---|---|---|---|---|---|
| Pobre | 10 e o corredor | 97 + 225 = 322 | 145 + 337 = 482 | 0 (a base cobre 145; faltam 285) | estábulo, oficina do ferrador, paiol, depósito de caixas e barris e o quintal, todos mobiliados; os cômodos ficam a cerca de 2/3 do caminho do ideal ao teto |
| Médio | 10 e o corredor | 208 + 87 = 295 | 312 + 133 = 445 | 0 (a base cobre 312; faltam 118) | hall (9), escritório e adega; os cômodos ficam a cerca de 90% do caminho, então, se a calibragem baixar um teto, entra a oficina, nunca vazio |
| Rico | 9 e o corredor | 324 | 485 | 0 (a base sozinha passa de 430) | nada cresce; os cômodos ficam a cerca de 2/3 do caminho do ideal ao teto |

Os números de ideal e teto são os da tabela de variantes de hoje (`modelos/variantes/*.ts`) e dos 3 modelos novos como propostos; o `programa.test.ts` do P2 escreve esta conta e a confere, e o robô do P5 a refaz com os tetos calibrados. É o caso obrigatório do robô.

Por tipo:
- **Casa de um cômodo só** (pobre, medieval; até `casasDoUmComodo`): as plantas são a **alcova** (uma meia parede separa a dormida, com vão de 2 casas, sem porta) e a **despensa fechada** (um cubículo de 2x3 com porta, a comida dentro), cada uma com o espelho. Não cresce. A casa de um cômodo sem parede nenhuma não é planta: é o modelo comum de hoje (Sala de estar, variante S5), na casa pequena, abaixo de `casasParaAPlanta`. Acima disso, nenhuma miniatura sai sem parede.
- **Casa de família**: a tabela acima.
- **Casa do mercador** (medieval, rica e média): a **loja** é o cômodo da entrada, na largura inteira da frente, com fundura de 4 a 6 casas, virada para a rua; o **depósito** encosta na loja, com porta para ela; uma porta da loja leva à casa de trás, uma Casa de família menor, com as mesmas estratégias. Cresce com o armazém, o escritório, o estábulo e o quintal.
- **Casa do senhor** (rica): hall de entrada obrigatório (2x2 a 3x3), sala grande, e o banheiro pode abrir para o quarto do casal (a suíte, única exceção a "banheiro abre para corredor ou hall"); cresce com mais quartos, o escritório, a biblioteca, a capela, o salão de jantar, o armazém e o jardim.
- **Apartamento** (moderno): a entrada é a porta do prédio; a cozinha aberta para a sala é a estratégia preferida (quando cabe no teto); banheiro sempre; cresce com o escritório, um 2º banheiro e a garagem como depósito.

`tipoDaCasaPara(uso, padrao, epoca)` (`tipoDaCasa.ts`): o sugerido da tela hoje e o da zona na V4. `uso` é texto opcional até o tipo de uso da V4 existir (ele troca o texto quando nascer). Sem uso: moderno → Apartamento; rico → Casa do senhor; pobre medieval → Casa de um cômodo só (se couber), senão Casa de família; senão Casa de família. Com uso `comercio` (ou o nome da sala dizendo loja) no medieval → Casa do mercador.

**Quando não divide** (volta 2, item 6: o botão aparece em toda sala grande, desligado com o motivo ao lado): sala com menos de `casasParaAPlanta` casas livres ou menor lado abaixo de `menorLadoDaPlanta` não é sala grande, e o botão não aparece ("Mobiliar" segue como hoje). Na sala grande: programa que encolheu a um cômodo só, "Casa pequena demais para dividir"; sem entrada (`portaPrincipal`, `zonas.ts:76`, não acha), "Ponha a porta da rua com a ferramenta Porta"; casa que não é retângulo no quadro (o L, a redonda), "Só em casa retangular, por enquanto"; casa com sub-salas, "A casa já tem sub-salas: use Mobiliar a casa". Esta é a lista única dos motivos (a mesma de "O que o mestre faz" e de `MOTIVO_DO_BOTAO` em `components/interior/rotulosDaPlanta.ts`); quando mais de um vale, aparece o primeiro na ordem: sub-salas, não retangular, sem porta da rua, pequena. Até o P7b, a casa com paredes por dentro (as do dono) mostra "A casa já tem paredes por dentro: por enquanto, use Mobiliar".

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
- **Cozinha aberta** (P3b): a do corredor reto ou a do hall, com a sala e a cozinha num cômodo só, sem parede entre elas, mobiliado pelas zonas de hoje (2 zonas, `dividirEmZonas` e `recorteDaGrade`). **Só vale se o cômodo junto não passa do teto somado** (`tetoDoComodo` da sala mais o da cozinha); senão, a estratégia não entra nas miniaturas.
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
- **Semente fixa**: a vez da escolha (`saidaDaVez`) dá a semente; mesma casa e mesma vez, mesmas plantas. **Mais plantas** (volta 2, item 8) passa à vez seguinte e gera outro conjunto de 4 a 6; trocar de planta dentro do conjunto é clicar noutra miniatura.

## 3. Mobiliar cada cômodo
Cada cômodo vira uma `GradeDaSala` de verdade por `recorteDoComodo(gradeDaCasa, casasDoComodo)` (`recorteDoComodo.ts`, no P5), no molde de `recorteDaGrade` (`zonas.ts:557`), mas sem divisa: as paredes internas já vêm da grade da casa como `barra` e `encosto` (`gradeDaSala.ts:368`), e a cama encosta nelas como numa parede de fora. As portas do recorte são as arestas de porta e de vão que dão para fora do cômodo, com a frente para dentro (1 a 3 casas).

**Qual caminho do `arranjar` vale**: o comum (`arranjo.ts:770`), o mesmo de uma sala do tamanho certo. Com o teto calibrado (2.1), o cômodo nunca passa de 1,5 vez o ideal nem da área em que o modelo dele cai abaixo de 25% de densidade; fica, portanto, abaixo do "a partir de" da sala grande (`SALA_GRANDE`, 2 a 6; `fatorDaSalaGrande`, `salaGrande.ts:30`). Mesmo assim, a planta passa `salaGrande: { ligada: false }` a todo cômodo, para não depender do ajuste: nunca entram o `arranjoRepetido` (`arranjo.ts:716`) nem o `arranjoCompacto` (`:670`). Cada cômodo leva o modelo e a variante de preferência do programa e uma semente própria (o molde de `casaInteira.ts:84-96`). Só o corredor e o hall (até 9 casas) ficam sem móvel; os anexos de trabalho e o quintal são arrumados pelos modelos deles (P4b), com a mesma régua de densidade e de vazio (volta 2, itens 2 e 3). A cozinha aberta (só quando cabe no teto somado) é o único cômodo arranjado em 2 zonas.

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

O P5 escreve as paredes, o recorte e a aplicação sem esperar o P4, mas o **robô dos móveis** do P5 (e a calibragem dos tetos) só roda depois do commit do P4 e do P4b, ou com o escritor B parado (volta 2, item 10): medir os móveis com o arranjo mudando no meio dá número que não vale. As metas do tapete, da banheira e da bancada são do P4.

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
- **Mudou em 22/12/2026 (bug 9):** a parede e o móvel copiados sozinhos continuam saindo sem marca, mas a casa copiada inteira (recortar, colar, duplicar, Alt+arrastar) leva a planta com ela, com a marca na casa nova (`comODentroDaSala`, `stores/mapa/copias.ts`). Antes, o Ctrl+X e Ctrl+V devolviam a casa vazia.
- **Copiar, colar e duplicar tiram a marca** (volta 2, item 5; vale só para a peça sozinha, ver a linha de cima). Hoje a marca iria junto, porque as cópias espalham o objeto inteiro: `cloneWall` (`lib/entityClone.ts:85`, que já tira o `desenhoId`), `cloneProp` (`:250`) e `cloneRegion` (`:143`). As três passam a tirar `planta` também. Todo copiar e colar e todo duplicar passam por elas (`cloneEntity`, `:390`, chamado por `cloneSelectedEntity` e `cloneSelectionInto`, `stores/mapa/copias.ts:34` e `:274`), inclusive a sala duplicada com as paredes de dentro: a cópia vira uma casa com paredes do dono, que o P1 sabe mobiliar. Só a cópia da cena inteira (`cloneSceneMap`, `:452`) põe a marca de volta, com `planta.casa` trocado pelo id novo da sala, no molde do `regionId` (`:475-477`). Por garantia, mover, girar e apagar a casa (P0b) só levam o marcado que está dentro do contorno dela: um móvel marcado fora da casa nunca é puxado.
- **Arquivo**: o leitor tolerante das 3 marcas mora num arquivo novo, `lib/doMapFile/marcasDaPlanta.ts`, ligado por uma chamada em cada cadeia de `lib/mapFile.ts` (paredes `:535`, regiões `:543`, objetos `:597`; o `mapFile.ts` tem 941 linhas e recebe só essas 3). Torto sai campo a campo: textos de até 200 letras, `vez` inteiro, `ancora` inteiro de 0 a 14.400 (`MAX_CASAS_DE_LADO`²), `uso` texto de até 40 letras, cômodo torto sai. O mapa antigo, sem os campos, abre igual.
- **Jogadora**: `wallForPlayer` (`lib/nevoa/pecasParaJogador.ts:196`), `propForPlayer` (`:236`) e `regionForPlayer` (`:172`) tiram `planta`, como já tiram `desenhoId`. A parede chega a ela pelo caminho de sempre: só a que ela já viu, a porta secreta como parede. Nada novo na rede, no protocolo nem na aventura.
- **O Ctrl+Z**: cada planta aplicada é **um passo próprio** (a chave da escolha muda a cada planta: `planta:<sala>:<n>`); o Ctrl+Z volta à planta anterior, e o primeiro passo volta à casa vazia; os botões da tela dizem o mesmo (**Voltar à planta anterior**, **Voltar à casa vazia**). "Outros móveis" emenda no passo da planta em que está (a mesma chave). "Tirar a planta" é um passo. "Mobiliar os cômodos" é um passo.
- **A regra é uma só**: o mestre aplica, e a jogadora recebe paredes comuns; a visão, o passo e a névoa são os de `lib/` que os dois lados já usam. Nada desta parte roda no jogador.

Os testes do contrato (molde do PLANO): `lib/mapFile.legacy.test.ts` (mapa antigo igual), `lib/mapFile.persistencia.test.ts` (as 3 marcas vão e voltam; as tortas saem), `lib/campanhaInteira.idaEVolta.test.ts` (uma casa com planta na campanha), mais o caso das 3 marcas fora do recorte em `lib/fogFilter.plantaNaVisao.test.ts`, o `tsc` e a guarda.

## 6. A tela
- **Ponto de entrada**: na ficha Interior (`components/interior/InteriorDaSala.tsx`), ao lado de "Mobiliar", o botão **Dividir em cômodos**, sempre visível na sala grande (`casasParaAPlanta` casas livres ou mais); quando não serve, desligado e com o motivo ao lado, na mesma linha (as 4 frases do fim de 2.2; volta 2, item 6). Na casa que já tem planta ou paredes do dono, o mesmo botão diz **Planta da casa** e abre o estado certo. O `RoomControls.tsx` não muda.
- **Onde mora**: `components/interior/PlantaDaCasa.tsx` (a escolha da planta) e `ComodosDaCasa.tsx` (os cômodos achados), abertos pela ficha; a cola pura (a lista de plantas da casa, como `versoesDaSala.ts`) em `plantasDaCasa.ts`; os textos em `rotulosDaPlanta.ts`. O `EscolhaDoInterior.tsx` (468 linhas) não ganha a planta: o cartão "Casa inteira" (zonas sem parede) só sai da lista de modelos dele.
- **A ordem na tela**: Época e Riqueza no topo (decidem os tipos); Tipo de casa (segmentado, só os que servem, o de `tipoDaCasaPara` marcado como sugerido; o "Casa de um cômodo só" leva a dica "sem divisão em quartos: só uma meia parede ou uma despensa"); a grade de miniaturas "Planta 1" a "Planta 6", com uma frase embaixo de cada:
  - corredor reto: "Um corredor entre os cômodos, da frente ao fundo";
  - hall central: "A sala e a cozinha na frente, os quartos atrás do corredor";
  - em L: "Sala e cozinha em volta da frente, quartos num canto";
  - cozinha aberta: "Sala e cozinha juntas, sem parede";
  - loja na frente: "A loja dá para a rua, a casa fica atrás";
  - alcova: "Um cômodo só, a cama atrás de meia parede";
  - despensa fechada: "Um cômodo só, com uma despensa de porta".
- **Ações, um clique cada**: clicar numa miniatura aplica; clicar noutra troca as paredes; **Mais plantas** gera outro conjunto de 4 a 6 miniaturas (volta 2, item 8); **Outros móveis** mantém as paredes e troca só os móveis; **Voltar à planta anterior** (na primeira planta, **Voltar à casa vazia**), enquanto o passo dela for o último do Ctrl+Z (volta 2, item 7); **Tirar a planta**, sempre visível na casa com planta, tira só o que ela pôs (paredes com assinatura que confere, móveis soltos marcados, a marca da sala), num passo, e o aviso diz o que ficou.
- **Cômodos desta casa** (casa com paredes do dono, ou planta mexida): a linha "Você mexeu numa parede: cada cômodo será mobiliado como está" (na casa que nunca teve planta: "Esta casa já tem paredes: cada cômodo será mobiliado como está"); uma linha por cômodo ("Cômodo 2 · 4x3 · Quarto"), o modelo num seletor de um clique; passar o mouse ou o foco do teclado na linha acende o cômodo na miniatura; o botão **Mobiliar os N cômodos**; se todas as paredes de dentro têm a marca da planta (mudadas ou não), **Escolher outra planta (refaz as paredes)**, que as tira todas e volta às miniaturas num passo do Ctrl+Z (volta 2, item 9); e, se ainda há paredes marcadas, **Tirar a planta** (as que mudaram ficam, e o aviso as lista).
- **Miniatura**: `desenhoDaMiniatura.ts` ganha as paredes internas e as portas do resultado simulado (hoje `plantaDaSala` só desenha as portas da borda, `:134`), e `MiniaturaDoArranjo.tsx` as desenha como linhas, por cima do chão e por baixo dos móveis. A legenda (`LegendaDaMiniatura`, `:52`) ganha "parede". Continua uma miniatura por quadro ocioso (`useMiniaturas.ts`).
- **Status**: "Pronto: Casa de família · Planta 2 (sala, cozinha, 3 quartos, banheiro)". O que o programa cortou vem com a saída num botão: "Ficou sem escritório (casa pequena). Trocar um quarto por escritório?" (refaz com `trocas`). A sobra, só quando os anexos se repetem além de `sobraQueAvisa`: "Casa grande para Casa de família: experimente a Casa do mercador", com o tipo da mesma riqueza num botão; no pobre, que não tem tipo maior, "Casa grande para uma família só: desenhe duas casas com a ferramenta Sala". Nunca a Casa do senhor para o pobre.
- **Recusas com o porquê e a ferramenta**: "Ponha a porta da rua com a ferramenta Porta."; camada Paredes, Portas ou Objetos travada ou oculta (o aviso com o botão que libera, como hoje); "Só em casa retangular, por enquanto."
- Só português simples: nada de "treemap", "grafo", "estratégia", "Em L" ou "Hall no meio" soltos na tela.

## 7. Provas, com o número escrito antes de codar
No máximo 3 testes certeiros por item (regra do dono). As camadas da regra global de teste valem: robô, gráfico e folha primeiro; print só de layout; o dono joga por último e decide.

**Robô das plantas** (`regras/interior/planta/planta.robo.test.ts`, no projeto `lento`; 50 sementes no dia a dia pela variável `PLANTA_SEMENTES`, 200 no portão). No P3a e no P5, só a Casa de família; do P3b em diante, os 5 tipos. 200 sementes × tipos × 3 tamanhos (pequena 10x8, média 18x12, grande 31x15), com a entrada sorteada num dos 4 lados, as 2 épocas e as 3 riquezas em rodízio, mais o **caso obrigatório**: a 31x15 da Vila Tasmaturi (porta embaixo, como em `casaInteira.test.ts`) com a Casa de família, nas 3 riquezas, em toda semente. Todas as plantas do conjunto são conferidas nas paredes; a primeira é aplicada com os móveis. Metas:
- 100% das casas de cada planta alcançáveis a partir da entrada;
- 0 cômodos abaixo do mínimo; **0 acima do teto** (o calibrado, 2.1); 0 halls acima de 9 casas; 0 acima da proporção (fora o corredor);
- 0 plantas sem parede interna numa casa acima de 40 casas;
- 0 portas a menos de 1 casa do canto; 0 portas de banheiro para a cozinha; 0 quartos vistos da entrada; com o padrão, 100% das portas de quarto e banheiro fechadas e 100% das outras abertas;
- 0 móveis cruzando parede (a pegada girada, encolhida 0,05 casa, contra todos os segmentos de parede e de porta);
- **densidade** de cada cômodo com móvel (quartos, salas, cozinha, anexos e quintal; casas com móvel que barra ÷ casas do cômodo; o tapete não conta) entre 25% e 45%;
- **nenhum vazio maior que 8x8 em lugar nenhum** (o maior quadrado de casas livres dentro de cada cômodo, a régua de `casaInteira.test.ts` de hoje): quarto, sala, hall, anexo, depósito e quintal entram; só o corredor de até 2 casas de largura fica fora (volta 2, item 3);
- **a casa inteira** com no máximo 78% das casas sem móvel que barra, corredor e hall incluídos (com 25% em cada cômodo e o corredor perto de 8%, a conta dá 77%); 0 cômodos sem móvel, fora o corredor e o hall;
- a 31x15 obrigatória fecha como a conta de 2.2 nas 3 riquezas (10, 10 e 9 cômodos e o corredor), sem anexo repetido e sem aviso de sobra;
- pelo menos 90% das camas (fora o berço) com a cabeceira encostada em parede de verdade;
- de 4 a 6 plantas por sala nas médias e grandes e pelo menos 3 nas pequenas (a de 10x8 não comporta mais estratégias de verdade; no P3a, com 2 estratégias, a meta é 4 na média e na grande, contando o espelho), e todo par com pelo menos 30% das arestas de parede diferentes;
- tempo: mediana do conjunto de plantas (só paredes) até 15 ms na grande; uma planta mobiliada até 40 ms; nenhuma acima de 150 ms.

**A régua do P5.1 (18/12, a 1ª folha e a volta 1 do conselho; ela vence as linhas acima onde elas divergem)**, conferida pelos dois robôs, que trocaram as catracas por estas metas:
- **anexos de trabalho** (oficina, estábulo, paiol, depósito, armazém, quintal) somados até 40% da área útil (a casa sem o corredor e o hall; opção `anexosAte`, 10 a 60): 0 casas acima; **0 anexos repetidos** (no máximo 1 oficina); **0 salas menores que o maior anexo** (o gerador recusa a planta, e o programa põe o ideal do anexo em até 80% do da sala e o teto no dela);
- **o crescimento**, depois da base: os quartos a mais (até 4 quartos na família, 3 no pobre), o resto da lista (o jantar, o hall, o escritório), o teto da sala, da cozinha e do jantar ao **teto esticado** (`tetoEsticado`, 2,5 vezes o ideal, faixa 1,5 a 3), UM anexo e, por fim, o teto dos outros ao esticado; o que ainda falta é a área descoberta, que avisa acima de `sobraQueAvisa`, nunca anexo repetido. O quintal e o estábulo saíram do crescimento (a planta não abre porta na parede de fora; os modelos continuam) e o porão virou a despensa (sem escada até a V4); a adega fica. Esta é a saída do teto calibrado: a casa grande ganha cômodos maiores, e a densidade vem da variante escolhida pela área e das peças de apoio, não de uma tabela (`tetosCalibrados.ts` não foi feito);
- **densidade** (casas com móvel que barra ÷ casas livres do cômodo; o de chão não conta): sala, quarto, cozinha e jantar **entre 25% e 45% em pelo menos 95%** dos cômodos; o cômodo de até 12 casas não tem teto de cima; os anexos com **20% ou mais em pelo menos 95%**. Como se chega lá (`mobiliaDoComodo.ts`): a variante do programa primeiro e, na sala, no quarto e na cozinha, até 3 que servem; acima de 30 casas a variante de base sai quando outra serve; abaixo de 25%, a mesma variante com as **peças de apoio** encostadas (`apoio.ts`: aparador, baú, estante, armário, barril, sacos e caixas, na parede ou no canto, nunca em fileira no meio) até 32%; acima de 45%, a quantidade pouca e, depois, só as obrigatórias; vale a mais perto da régua. O jantar, o escritório e a biblioteca levam a mesa principal no meio e o resto encostado. As 4 variantes que ficavam abaixo de 25% na área ideal ganharam apoio do catálogo: a sala de base, a sala da TV e o quarto de base (17%) e o ferrador (22%);
- **assentos**: um assento só fica se tem casa livre de chegada alcançável da porta do cômodo (`semAssentoCercado`); 0 assentos sem acesso no robô dos móveis (medido com as portas da planta abertas, por `assentosDaSala`);
- **casas sem planta**: até 1% (eram 211 de 2.000); a 31x15 com a porta embaixo, nas 3 riquezas e 2 épocas, com **pelo menos 4 plantas na 1ª chamada do gerador em toda semente**; as tentativas por candidata subiram a 8, e o gerador, ao tirar um cômodo, cresce o programa de novo até a folga (o banheiro da casa pobre moderna é o último da base: sem lugar para ele, sai primeiro, com "ficou de fora").
- **Medido no P5.1** (200 sementes, antes → depois): robô dos móveis, cômodos fora de 25% a 45% 3.403 de 8.939 (38%) → 467 de 11.145 (4,2%); anexos ralos 266 de 1.776 → 9 de 423; anexos acima de 40% 397 → 0; anexo repetido 72 → 0; sala menor que anexo 615 → 0; assentos sem acesso 0 de 19.878 → 0 de 24.945; sem planta 211 de 2.000 → 4 de 2.000; variantes abaixo de 25% na ideal 4 de 33 → 0 de 28. Robô das plantas: sem planta na 10x8 26 → 0 de 600, na 18x12 42 → 5 de 600, na 31x15 pobre moderna 128 → 0 de 200; 4 plantas ou mais na 1ª chamada da 31x15 em 200 de 200 nas 6 combinações (a pobre moderna era 0 de 200); falhas na grade 0. O custo: o robô das plantas foi de 661 s a 920 s (a 31x15 média moderna, 340 → 1.386 ms de mediana; a pobre caiu de 359 para 183 ms).
- **Medido em 20/12** (200 sementes, depois das arrumações das referências de 20/12; antes → depois do conserto): o robô dos móveis voltou ao verde. Tapetes soltos 62 de 3.921 (a esteira da sala `fogoPobre` medieval pobre nos cômodos de 4 de fundo, que só encostava no banco) → 0 de 3.771; cômodos fora de 25% a 45% 894 de 11.567 (92,3%; as arrumações não leem o apoio nem a quantidade Pouca) → 314 (97,3%; as tentativas fora da régua vão peça a peça); anexos ralos 0 de 703 (a meta de 95% batida; o `ANEXOS_COM_20_CONHECIDO` 0,79 do teste ficou como estava); camas com a cabeceira na parede 8.521 de 8.521; 0 vazios acima de 8x8; a casa de 61% a 71% sem móvel; 0 cruzando, 0 tapando, 0 assentos sem acesso de 25.046; sem planta 9 de 2.000. Provas: `arrumacaoSala.test.ts` (4º `it`) e `planta/mobiliaDoComodo.test.ts`.

**A gente com o Senta, no P5** (`lib/vida/gente/plantaComGente.robo.test.ts`, arquivo novo que só lê `lib/vida/`): 20 sementes, a 18x12 e a 31x15 com a Casa de família aplicada, uma área de gente na casa com o Senta ligado e 8 figurantes, 120 s simulados no passo da gente (400 ms). Metas: 0 figurantes presos (todo figurante tem caminho até a entrada no fim); alguém sentado em pelo menos 95% das sementes.

**A visão, no P5** (`lib/fogFilter.plantaNaVisao.test.ts`): casa de 18x12 com teto e a planta da semente 1; a ficha da jogadora na sala e a porta do quarto fechada: nenhuma casa do quarto no polígono de visão e nenhum móvel do quarto no recorte dela; com a porta aberta, parte do quarto aparece; nenhuma parede, objeto ou sala do recorte leva o campo `planta`.

**O "encostado", no P4** (`regras/interior/arranjo.test.ts`, teste 1, nos 12 modelos e nas salas de prova): 0 tapetes (`tapete`, `esteiraDePalha`; o `tapeteDeBanheiro` fica de fora: ele é "na frente da banheira") sem móvel em cima (pelo menos 25% da pegada de um móvel sobre o tapete); 100% das banheiras e tinas encostadas em 2 paredes; pelo menos 90% das camas com a cabeceira na parede.

**A store, no P6** (`stores/mapStore.planta.test.ts`): planta 2, planta 4, Voltar à planta anterior volta à 2 (as mesmas paredes), Voltar à casa vazia (o Ctrl+Z, igual) volta à casa vazia; Escolher outra planta tira todas as paredes marcadas num passo; "Outros móveis" não abre passo novo; "Tirar a planta" num outro dia (escolha nova) tira as paredes e os móveis marcados e deixa a parede mudada e o móvel posto à mão; camada Paredes travada recusa.

**Jornada só de cliques, no P7a** (`client/e2e/planta-jornada.spec.ts`, com `e2e/helpers/mestreDeMentira.ts`; vermelha antes de codar a tela): casa vazia de 31x15 com porta → Interior › **Dividir em cômodos** → Planta 2 → o status diz "Pronto" e a casa tem paredes internas → Planta 4 → **Voltar à planta anterior** (volta à Planta 2) → **Mais plantas** (as miniaturas mudam) → **Tirar a planta** → nenhuma parede com `planta` e nenhum móvel na casa. No P7b, a mesma jornada ganha a casa com paredes desenhadas: "Mobiliar os 3 cômodos" → Ctrl+Z.

**A medida**: a cidade cheia (`client/desempenho/rotina-no-app/cidadeCheia.ts`) com 10 casas de 18x12 com planta deve ficar na fatia I do PLANO (0,5 ms de trabalho do quadro p95 sobre a base do dia), sem nenhuma tarefa de 200 ms ou mais. Quem mexe no `cidadeCheia.ts` é o dono da trilha de desempenho; aqui só se pede a medida.

**A folha para o olho (G)** (molde de `folhaDosInteriores.test.ts`, pulada sem `FOLHA_DAS_PLANTAS=1`; grava `docs/design/cidade-viva/plantas.png`, com o nome de cada cômodo): vai ao conselho **e** ao dono no chat, como imagem, antes de ele jogar.
- 1ª folha, logo depois do P5 (é teste puro e não precisa da tela; volta 2, item 11): a Casa de família nos 3 tamanhos e a 31x15 obrigatória nas 3 riquezas, 2 plantas cada, com os anexos e o quintal. Vai ao conselho e ao dono enquanto o P6 e o P7a andam.
- 2ª folha, depois do P3b: os 5 tipos × 3 tamanhos (15 plantas) mais a 31x15 obrigatória.

## 8. Etapas e donos
Cada etapa: o teste da linha e um commit só dos próprios caminhos (`git commit -- <caminhos>`), na main, sem worktree. **No máximo 2 escritores ao mesmo tempo**: a corrente A (um dono por vez, em sequência, porque o gerador, as paredes, a aplicação, a store e a tela dependem um do outro) e o escritor B, em caminhos que não se cruzam com os dela. Não há mais um W1 separado. Leitores (`testador`, `verificador-realidade`): até 2.

**Corrente A, o caminho mais curto até o dono ver parede:**

| # | Etapa | Caminhos | Agente | Prova |
|---|---|---|---|---|
| 1 | **P0**, o contrato: os 3 campos, o leitor tolerante e a jogadora sem eles | `types/mapa/paredes.ts`, `types/mapa/objetos.ts`, `types/mapa/regioesEAreas.ts`, `lib/doMapFile/marcasDaPlanta.ts` (novo), 3 linhas em `lib/mapFile.ts`, `lib/nevoa/pecasParaJogador.ts`, `lib/entityClone.ts` | `programador` | os 3 do contrato e `lib/entityClone.planta.test.ts` (copiar, colar e duplicar saem sem marca; a cópia da cena troca a casa) |
| 2 | **P2**, o programa: os números, encolher, crescer, `trocas`, `TAMANHO_DO_QUARTO`, `tipoDaCasaPara` | `planta/limitesDaPlanta.ts`, `programa.ts`, `tipoDaCasa.ts` (não toca `modelos.ts` nem `casaInteira.ts`: só lê) | `programador` | `programa.test.ts`: 5 tipos × 3 tamanhos; a conta da 31x15 de 2.2 nas 3 riquezas, número por número; base e crescimento sem uso repetido; nenhum cômodo vazio fora o corredor e o hall |
| 3 | **P3a**, o gerador só da Casa de família, com corredor reto e hall central, `entrada` e `reservas` | `planta/treemap.ts`, `estrategias.ts`, `corredor.ts`, `portas.ts`, `gerador.ts` | `programador` | o robô, só paredes, Casa de família |
| 4 | **P5**, as paredes no mundo, o recorte do cômodo, a planta aplicada e mobiliada, `tirarAPlanta` | `planta/paredes.ts`, `recorteDoComodo.ts`, `aplicarPlanta.ts`, `tetosCalibrados.ts` (dado gerado), os testes novos | `programador` | o robô completo da Casa de família (o dos móveis só depois do commit do P4 e do P4b), com os tetos calibrados; a gente com o Senta; a visão; **a 1ª folha vai ao conselho e ao dono** |
| 5 | **P6**, a store: `porPlanta(pedido, chave)`, `outrosMoveis`, `tirarAPlanta`, a recusa pelas camadas Paredes, Portas e Objetos | `stores/mapa/fatiaDoInterior.ts` e a assinatura no `MapStoreState` | `programador` | `stores/mapStore.planta.test.ts` |
| 6 | **P7a**, a tela mínima: o botão na ficha, Época e Riqueza, Tipo (só Família por enquanto), Planta 1 a N, Mais plantas, Outros móveis, Voltar à planta anterior ou à casa vazia, Tirar a planta, o botão sempre à vista com o motivo, a legenda, as recusas | `components/interior/InteriorDaSala.tsx`, `PlantaDaCasa.tsx`, `plantasDaCasa.ts`, `rotulosDaPlanta.ts`, `desenhoDaMiniatura.ts`, `MiniaturaDoArranjo.tsx`, `interior.css`, e a saída do cartão "Casa inteira" em `EscolhaDoInterior.tsx` | `programador-frontend`, com as skills de design do Emil | a jornada só de cliques (a 1ª folha já foi, no P5) |
| 7 | **P3b**, as outras estratégias (em L, cozinha aberta com o teto, loja na frente, alcova, despensa fechada), os 4 outros tipos, o crescimento deles, a diversidade de 4 a 6 | `planta/estrategias.ts`, `gerador.ts`, `programa.ts` | `programador` | o robô com os 5 tipos; **a 2ª folha vai ao conselho e ao dono** |
| 8 | **P1**, a casa com paredes do dono: `comodosDaGrade`, `modeloDoComodo`, a mobília dos cômodos achados, `mobiliarOsComodos` na store | `planta/comodos.ts`, `sugestao.ts`, `aplicarPlanta.ts`, `stores/mapa/fatiaDoInterior.ts` | `programador` | `comodos.test.ts` (casa de 18x12 com paredes desenhadas: 4 cômodos, uma porta e um vão; a casa sem divisão dá 1) e a prova cruzada sobre as plantas do robô |
| 9 | **P7b**, o resto da tela: Cômodos desta casa com Escolher outra planta (refaz as paredes), o cômodo aceso, os 5 tipos, as frases, o "ficou de fora" com saída, a sobra com o tipo da mesma riqueza | `components/interior/ComodosDaCasa.tsx`, `PlantaDaCasa.tsx`, `rotulosDaPlanta.ts` | `programador-frontend` | a jornada com a casa de paredes desenhadas |

**Escritor B, em paralelo desde já, em caminhos que a corrente A não toca:**

| Etapa | Caminhos | Agente | Prova |
|---|---|---|---|
| **P4**, o "encostado": `sob` (o tapete), a banheira no canto, a bancada em linha | `regras/interior/modelos.ts` (o tipo `OndeFica`, `:48`; ninguém mais mexe neste arquivo nesta parte), `colocacao.ts`, `arranjo.ts`, `modelos/casa.ts`, `modelos/variantes/quarto.ts`, `salaDeEstar.ts`, `banheiro.ts`, `cozinha.ts` | `programador` | `arranjo.test.ts`, teste 1, com as metas do P4 |
| **P4b**, depois do commit do P4: os 3 modelos novos de anexo (Estábulo, Paiol, Quintal), só dado, e o registro em `MODELOS_DE_INTERIOR` (`modelos.ts:211`) | `regras/interior/modelos/anexos.ts` (novo), `modelos.ts` | `programador` | a folha das variantes (`folhaDosInteriores.test.ts`) ganha as 3 linhas; cada um passa de 25% de densidade e não tem vazio de 8x8 no ideal |
| **P0b**, depois do commit do P0: mover, girar e apagar a casa levam as paredes e os móveis marcados | `lib/fabricaDoMapa/salas.ts` | `programador` | `lib/fabricaDoMapa/salas.planta.test.ts`: mover, girar 90° e apagar levam as marcadas e deixam o móvel posto à mão |

O P5 escreve sem esperar o P4 (só importa o `arranjar`), mas o robô dos móveis, a calibragem dos tetos e a 1ª folha só rodam depois do commit do P4 e do P4b, ou com o escritor B parado (volta 2, item 10). A ordem do escritor B é P4, P4b e P0b. Enquanto o P6 e o P7a andam, a 1ª folha já está com o conselho e o dono (item 11).

**Depois da corrente**: P8 (leitores) — a medida da cidade cheia, pedida ao dono da trilha de desempenho, e a jornada do Senta (`e2e/prova-cidade-viva-senta.spec.ts`) numa casa com planta; o conselho (no máximo 3 voltas, contando esta). P9 (o integrador) — os `CLAUDE.md` (`regras`, seção `interior/planta/`; `stores`), o diagrama `docs/diagrams/planta-da-casa.html` com a linha no `INDEX.md`, a guarda (`node scripts/guarda-do-codigo.cjs`), a auditoria item por item contra o literal do PEDIDOS (`verificador-realidade`) e a publicação. Rust: nenhum.

**Contenção com o resto da cidade viva**: nenhuma etapa toca `genteDeFundo.ts`, `GenteDaSala.tsx`, `stores/vidaStore.ts`, as categorias de `lib/mobilia/` (`tipos.ts`, `pecasNovas.ts`, `doGrupoDoObjeto/`, `usoDoObjeto.ts`) nem `RoomControls.tsx`; em `lib/vida/` só entra um arquivo de teste novo, que lê. Os pontos com um dono por vez: `types/mapa/*` e `lib/mapFile.ts` (o contrato: a planta vem antes da V4, então o P0 é o contrato desta onda, e a A0 da V4 entra depois do commit dele; o `Region.planta` já é o gancho da V4); `lib/fabricaDoMapa/salas.ts` (o P0b vai antes da trilha do prédio); `lib/nevoa/pecasParaJogador.ts` (3 linhas). `client/desempenho/rotina-no-app/janela.ts` e os outros arquivos sujos de outra sessão ficam intocados.

## 9. Riscos e o que fica para depois
**Riscos** (e como aparecem cedo):
1. **A escala não fecha**: com o teto, a soma dos cômodos pode não cobrir a casa (sobra) ou o treemap não achar arrumação com todos abaixo do teto. Mitigação: o crescimento por riqueza com anexos e quintal mobiliados, a repetição dos anexos e o aviso com tipo da mesma riqueza; nenhum cômodo vazio. A conta da 31x15 está escrita (2.2), o `programa.test.ts` a confere no P2 e o robô conta desde o P3a. Se a 31x15 sair com anexo repetido ou aviso, o conselho vê na 1ª folha, logo depois do P5.
2. **Senso de arquitetura é olho, não só número**: o robô garante as regras, mas a planta pode passar e ainda parecer estranha (o corredor comprido, o quarto de 3x6). Mitigação: as duas folhas vão ao conselho e ao dono antes de ele jogar; o dono ajusta só os números.
3. **A densidade de 25% a 45%** pode brigar com o quarto mínimo (3x3 com cama de casal passa de 45%) (o lado de cima, o cômodo grande abaixo de 25%, o teto calibrado já cobre). Se o robô do P5 mostrar isso, a faixa ou os mínimos voltam ao conselho antes da tela, nunca em silêncio.
4. **A gente com portas**: com o padrão, os quartos e o banheiro ficam fechados, e a gente usa sala, cozinha e corredor (é o realista). O teste da gente no P5 pega quem ficar preso; se alguém ficar, a faixa `ate-o-nivel` sobe para 2 nas casas com gente, por decisão anotada.
5. **Custo das paredes na cidade cheia** (até 400 paredes a mais em 10 casas): a medida decide. Se passar da fatia, a primeira alavanca é juntar os pedaços colineares de parede sem porta (menos segmentos).
6. **A parede mexida muda o modo** da tela para "Cômodos desta casa": a linha que explica e o "Tirar a planta" sempre à vista evitam o susto.
7. **O Ctrl+Z por planta** gasta um passo do histórico por troca (o desfazer guarda o mapa inteiro, com teto `HISTORY_CAP`): 10 trocas são 10 passos. Aceito; "Tirar a planta" é o atalho para a casa vazia.
8. **A porta de 1 casa** é maior que a da ferramenta Porta (32 px): o desenho da porta normal esticada é conferido nos prints de layout (até 3).
9. **Os 3 modelos novos** (Estábulo, Paiol, Quintal) são arranjo novo: se a folha do P4b mostrar um deles feio ou vazio, ele sai do crescimento (entra o próximo da lista) até ficar bom, por decisão anotada.

**Fica para depois** (vai ao PEDIDOS como ideia, para o dono confirmar):
- Casa em L, redonda ou com sub-salas: nesta parte a planta só vale no retângulo.
- A sala de música da casa rica (não há modelo hoje) e um botão que divide uma casa grande em duas.
- O nome de cada cômodo no mapa (virar sub-sala com nome, `parentId`): hoje o cômodo é paredes mais o `Region.planta`.
- Janelas nas paredes de fora de cada cômodo; a escada interna e o segundo andar (a trilha do prédio, V4, usa `entrada` e `reservas`).
- A bancada em L de verdade, a peça "em cima de" (a TV na cômoda) e os dois sofás em U (as pendências de 18/12 da parte 4).
- "Meus arranjos" guardando uma planta.
- A planta pela zona da cidade (`tipoDaCasaPara` com o uso da V4) no "Mobiliar salas vazias da cena".
