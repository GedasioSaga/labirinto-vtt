# Cidade viva, parte 5: a planta da casa (paredes de verdade)

Pedido do dono em 18/12/2026, às 07:58 (PEDIDOS.md, literal): "Nossa cara, isso ta bem horrivel essa parte da mobilia, eu achei que você ia criar quartos e salas usando paredes e afins, mas isso só parece um monte de objeto aleatorio, você precisa melhorar o seu senso de arquitetura."
As respostas dele, entre 07:58 e 08:00: as paredes internas são **de verdade** (barram a visão e o passo e têm portas que abrem); ele **escolhe entre 4 a 6 plantas** em miniatura e pode trocar; a casa que já tem paredes internas desenhadas por ele tem **cada cômodo mobiliado**; vai **direto no programa**, sem protótipo HTML, com o conselho (no máximo 3 voltas).
Ordem nova (08:03): esta parte primeiro, depois a V4 (prédio, População, zona), depois a V3. Plano escrito em 18/12/2026, a partir das 08:06. Vale por cima da "Casa inteira" da parte 4 onde as duas falarem do mesmo assunto.

## O que o mestre faz
1. Clica na casa vazia (a sala de 31x15 da Vila Tasmaturi) e em Mobiliar. No topo da escolha aparece **Planta da casa**, no lugar do cartão "Casa inteira".
2. Escolhe o **Tipo de casa** (Família, Um cômodo, Mercador, Senhor, Apartamento; só os que servem à época e à riqueza) e vê de 4 a 6 miniaturas, cada uma com paredes, portas e móveis já postos para ESTA casa e um nome curto embaixo ("Corredor reto · 3 quartos").
3. Clica numa: a casa ganha as paredes internas, as portas (fechadas) e os móveis de cada cômodo. Clicar noutra miniatura troca a planta inteira. "Outras plantas" mostra um conjunto novo. "Outra versão" troca só os móveis e deixa as paredes.
4. Ctrl+Z, uma vez, volta à casa vazia, por mais trocas que tenha feito na mesma escolha.
5. Casa em que ele já desenhou paredes internas: no lugar das plantas aparece **Cômodos desta casa**, uma linha por cômodo achado ("Cômodo 1 · 6x5 · com a porta da rua: Sala de estar"), cada uma com o modelo sugerido e trocável num clique, e o botão **Mobiliar os 4 cômodos**. Um passo do Ctrl+Z.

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

### A Casa inteira de hoje (o que o dono achou horrível)
`casaInteira.ts:68-98` divide a sala em faixas e zonas por `dividirEmZonas` (`zonas.ts:322`), sem parede, e arranja cada zona num recorte (`recorteDaGrade`, `zonas.ts:557-633`). O recorte já sabe fazer de um pedaço da casa uma `GradeDaSala` de verdade; a planta reaproveita a ideia, com a divisa trocada por parede.

## 2. O senso de arquitetura, como regra pura (`client/src/regras/interior/planta/`)
Tudo puro: entra a grade da casa e as opções, saem as paredes, as portas e os cômodos. Sem React, Pixi, rede nem store; importa só `types/`, `lib/` puro e os vizinhos de `regras/interior/`. Nenhum arquivo passa de 1.000 linhas (alvo: até 350 cada).

| Arquivo | O que faz |
|---|---|
| `limitesDaPlanta.ts` | as faixas (`Faixa` de `regras/faixa.ts`) e o padrão de cada número; leve, sem dependência |
| `programa.ts` | o tipo de casa vira a lista de cômodos com mínimo, ideal e privacidade |
| `treemap.ts` | o treemap quadriculado em casas inteiras |
| `estrategias.ts` | corredor reto, hall central, em L, cozinha aberta, loja na frente, alcova, despensa fechada |
| `corredor.ts` | o grafo de vizinhança e a inserção do corredor |
| `portas.ts` | as portas tiradas do grafo, com as regras de lugar |
| `gerador.ts` | candidatas, validação, nota e a escolha das 4 a 6 diferentes |
| `paredes.ts` | os cômodos viram `Wall[]` no mundo, com a porta em 3 pedaços e a marca |
| `comodos.ts` | achar os cômodos de uma grade com paredes (`comodosDaGrade`) e fazer de cada um uma grade (`recorteDoComodo`) |
| `sugestao.ts` | o modelo sugerido para um cômodo achado |
| `aplicarPlanta.ts` | o mapa com a planta posta e mobiliada; o mapa com os cômodos achados mobiliados |

### 2.1 Os números (opções, nunca embutidos; 1 casa ≈ 1,5 m)
`OpcoesDaPlanta`, com o padrão em `limitesDaPlanta.ts`. O painel "Ajustes" da escolha ganha os que fizerem sentido para o dono; os outros ficam como opção da regra.
- `minimoDoComodo` (casas, em qualquer sentido): banheiro 2x2; quarto de solteiro 3x3; quarto de casal 3x4; cozinha 3x3; sala 4x4; loja 4x4; escritório 3x3; depósito 2x2; hall 2x2.
- `proporcaoMaxima` 2,0 (faixa 1,5 a 3,0): lado maior sobre o menor. O corredor fica fora.
- `larguraDoCorredor` 1 (faixa 1 a 2); `corredorMaximo` 15% da área (faixa 5 a 25%).
- `larguraDaPorta` 1 casa (faixa 1 a 2; a casa inteira, não os 32 px da ferramenta Porta); `portaLongeDoCanto` 1 casa (faixa 0 a 2).
- `banheiroNaoAbreNaCozinha` ligado; `quartoNaoVistoDaRua` ligado; `portasNascemAbertas` desligado.
- `casasParaAPlanta` 40 (faixa 24 a 120) e `menorLadoDaPlanta` 5: abaixo disso a casa não se divide.
- `plantasNaTela` 6 (faixa 4 a 6); `diferencaMinima` 30% das arestas de parede (faixa 10 a 60%).
- `estiloDaParede`: `da casa` (copia material, feitio, cor, espessura e ponta da parede mais comum da própria sala) ou `padrao`.
- Só na casa com paredes do dono: `vaoQueFechaComodo` 2 casas (faixa 0 a 3) e `menorComodoAchado` 4 casas.

### 2.2 O gradiente público → privado e o programa de cômodos
Cada cômodo tem um nível: **0 entrada** (sala, hall, loja), **1 social e serviço** (cozinha, jantar, escritório, depósito), **2 privado** (quartos e banheiro). A planta põe o nível 0 colado à porta da rua, o 1 depois e o 2 no fundo, com o corredor entre o 1 e o 2. O `ZonaDoPlano.onde` de hoje vira o nível (`entrada` 0, `frente` 1, `fundo` 2), e as 5 listas de `modelos/casaInteira.ts` viram os programas, sem reescrever os dados. O que falta no dado é o tamanho do quarto (casal ou solteiro): um campo novo e opcional, `ZonaDoPlano.tamanho`, preenchido pela variante de preferência (`casal*` e `camaraDoNobre` = casal; `quartoDeCrianca`, `dormitorio` e `base` = solteiro).

`programaDaCasa(versao, epoca, padrao, casasLivres, opcoes)` pega as zonas da versão que valem na época e na riqueza (o filtro de hoje, `casaInteira.ts:43-50`), na ordem da prioridade, enquanto a soma dos mínimos vezes 1,25 (a circulação e as paredes) couber nas casas livres. O que não couber sai, do fim para o começo, e o status diz o que ficou de fora ("Ficou sem o escritório: a casa é pequena"). Por tipo:
- **Casa de vila de um cômodo** (pobre, medieval): não divide em quartos. As plantas são: sem parede (as 3 zonas de hoje, por `dividirEmZonas`); **alcova** (uma parede de meia largura separa a dormida, com vão de 2 casas, sem porta); **despensa fechada** (um cubículo de 2x3 com porta, a comida dentro); e o espelho de cada uma. Dá 4 a 6.
- **Casa de família**: sala (0), cozinha (1), quarto de casal (2), banheiro (2; no moderno, ou no rico), quarto das crianças (2), despensa (1; rica e média), e os extras da casa grande.
- **Casa do mercador** (medieval, rica e média): a **loja** é o cômodo da porta da rua, na largura inteira da frente e com fundura de 4 a 6 casas, virada para a rua; o **depósito** encosta na loja, com porta para ela; uma porta da loja leva à casa de trás (hall ou sala), que é uma Casa de família menor, com as mesmas estratégias.
- **Casa do senhor** (rica): hall de entrada obrigatório (2x2 a 3x3), sala grande, e o banheiro pode abrir para o quarto do casal (suíte; é a única exceção a "banheiro abre para corredor ou hall").
- **Apartamento** (moderno): a porta da rua é a do prédio; a cozinha aberta para a sala é a estratégia preferida; banheiro sempre.

**Sala pequena demais para dividir** (menos de `casasParaAPlanta` casas livres, menor lado abaixo de `menorLadoDaPlanta`, ou o programa encolheu a um cômodo só): não há plantas. A escolha mostra os modelos comuns de hoje e a frase "Casa pequena para dividir em cômodos: escolha um modelo." Sem porta da rua (`portaPrincipal`, `zonas.ts:76`, não acha): "Ponha a porta da rua antes de escolher a planta." Casa que não é retângulo no quadro (o L, a redonda) fica de fora nesta parte (ver "Depois"), com a frase das pequenas.

### 2.3 A planta por treemap quadriculado (Marson & Musse, 2010)
O artigo "Automatic Real-Time Generation of Floor Plans Based on Squarified Treemaps" divide a casa em áreas de privacidade e cada área nos cômodos dela por treemap quadriculado; depois liga por um corredor os cômodos que não encostam no espaço social e tira as portas do grafo de vizinhança. Aqui, na grade da casa, com a parede sempre na aresta entre duas casas:

```
plantaCandidata(casa, porta, programa, estrategia, espelho, sorte):
  1. Gira o quadro para a porta da rua ficar no "sul" (a frente) e espelha se pedido.
  2. A estratégia corta o retângulo em faixas por nível (abaixo).
  3. Em cada faixa, o treemap quadriculado: cômodos da maior área para a menor, linhas
     montadas pelo lado curto da faixa, áreas arredondadas para casas inteiras (o resto
     vai ao último da linha); confere mínimo e proporção. Falhou: tenta o outro eixo.
     Falhou de novo: tira o último cômodo do programa e recomeça (no máximo 3 vezes).
  4. Corredor: o grafo de vizinhança (dois cômodos são vizinhos se dividem um trecho de
     parede de 3 casas ou mais, o que cabe a porta longe dos cantos). Todo cômodo de
     nível 2 precisa ser vizinho do hall, da sala ou do corredor; o que não é ganha
     corredor: uma faixa de 1 a 2 casas tirada dos cômodos no caminho mais curto até o
     espaço social, ao longo das divisas entre eles. Corredor acima do máximo: fora.
  5. Portas (2.4). 6. Validação e nota (2.5).
```

As estratégias (é delas que vêm plantas diferentes de verdade, não só da semente):
- **Corredor reto**: a faixa da frente (níveis 0 e 1) com a fundura que a área social pede; um corredor de 1 a 2 casas sai dela e vai até a parede do fundo, numa coluna sorteada entre 1/3 e 2/3 da largura; os privados ficam dos dois lados.
- **Hall central**: um hall de 2x2 a 3x3 colado na porta da rua; a sala de um lado e a cozinha do outro; os privados na faixa do fundo; corredor paralelo à frente só se algum privado não encosta no hall.
- **Em L**: a sala e a cozinha ocupam a frente e um dos lados, em L; os privados ficam no retângulo do canto do fundo; corredor na quina de dentro, se preciso.
- **Cozinha aberta**: a do corredor reto ou a do hall, com a sala e a cozinha num cômodo só, sem parede entre elas. Esse cômodo é mobiliado pelas zonas de hoje (2 zonas, `dividirEmZonas` e `recorteDaGrade`): é o único lugar em que a zona sem parede continua.
- **Loja na frente** (só a Casa do mercador), **alcova** e **despensa fechada** (só a casa de um cômodo), descritas em 2.2.
Cada estratégia, o espelho (privados à esquerda ou à direita) e até 3 sementes dão no máximo 24 candidatas por casa.

### 2.4 As portas (do grafo de vizinhança)
- Árvore de ligação a partir do cômodo da porta da rua, nesta ordem: público com público, social com hall ou sala, privado com corredor ou hall, banheiro com corredor ou hall (na Casa do senhor, também com o quarto do casal). Cada cômodo ganha uma porta; a segunda só se encurtar o caminho de algum cômodo em 4 casas ou mais.
- Cada porta tem `larguraDaPorta` (1 casa) e fica num trecho de parede comum com pelo menos `portaLongeDoCanto` casas livres de cada lado (com o padrão, trecho de 3 casas ou mais). A casa da porta é a do meio do trecho, puxada pela semente para o lado de onde se chega.
- Proibido: porta do banheiro abrindo para a cozinha; quarto **visto da porta da rua** (a reta do meio da porta da rua ao meio da porta do quarto não cruza parede nenhuma, com as portas internas abertas); duas portas encostadas no mesmo canto.
- A planta nunca mexe na porta da rua nem nas paredes de fora: só põe paredes **dentro**.

### 2.5 Validação, nota e as 4 a 6 diferentes (`gerador.ts`)
- **Bloqueia** (candidata fora): cômodo abaixo do mínimo; proporção acima do máximo (fora o corredor); casa da planta que não se alcança da porta da rua (busca em largura nas casas: parede barra, porta passa); porta perto do canto; porta proibida; parede que corta uma casa ocupada por um objeto que ficou (o citado do Trocar seguro).
- **Nota** (ordena as que passam): área de cada cômodo perto da ideal do modelo dele; corredor pequeno; quartos no fundo; poucas portas; proporções perto de 1,5.
- **Escolha diversa**: a de melhor nota entra; depois, enquanto houver vaga (até `plantasNaTela`), entra a candidata cuja **menor** diferença para as já escolhidas é a maior, desde que passe de `diferencaMinima`; estratégia ainda não usada vence o empate. A diferença é a das arestas, `|A Δ B| / |A ∪ B|`, sobre o conjunto de arestas de casa com parede (a porta conta como aresta marcada). O espelho só entra depois de cada estratégia que serve ter uma planta.
- **Semente fixa**: a vez da escolha (`saidaDaVez`) dá a semente; mesma casa e mesma vez, mesmas plantas. "Outras plantas" passa à vez seguinte.

## 3. Mobiliar cada cômodo
Cada cômodo vira uma `GradeDaSala` de verdade por `recorteDoComodo(gradeDaCasa, casasDoComodo)` (`comodos.ts`), no molde de `recorteDaGrade` (`zonas.ts:557`), mas sem divisa: as paredes internas já vêm da grade da casa como `barra` e `encosto` (`gradeDaSala.ts:368`), e a cama encosta nelas como numa parede de fora. As portas do recorte são as arestas de porta e de vão que dão para fora do cômodo, com a frente para dentro (1 a 3 casas). Cada cômodo é arranjado pelo `arranjar` de hoje (`arranjo.ts:770`), com o modelo e a variante de preferência da zona do programa e semente própria (o molde de `casaInteira.ts:84-96`). Os modelos de cômodo já funcionam em sala com parede (é o caso da V1). O corredor e o hall não recebem móvel.

O que já existe em `arranjo.ts` e nos modelos, e o que falta:

| Regra de "encostado" | Hoje | Falta |
|---|---|---|
| Cama com a cabeceira na parede | a cama é peça `parede` (costas no norte do desenho) e, numa zona, vai ao meio da parede (`camaSozinha`, `arranjo.ts:532`) | nada novo; a prova mede (seção 7) |
| Criados dos dois lados | `junto` com `cadaLado` (4 usos em `modelos/variantes/quarto.ts`) | nada |
| Tapete embaixo da cama ou do jogo de sofá | **não existe**: o de chão e o móvel nunca dividem casa (`colocacao.ts:129-135`, `cabe`); o tapete vai ao `meio` (`variantes/quarto.ts:21`, `:56`, `:67`, `:80`; `casa.ts:73` e `:124`) ou `junto` do sofá (`variantes/salaDeEstar.ts:45`) | um `onde` novo, `{ em: 'sob', de: <peça>, cobre?: 0 a 1 }`: o tapete centrado na peça de referência (o pé da cama, o meio do jogo de sofá com a mesinha), podendo dividir casa só com ela e com o que é `junto` ou `defronte` dela; posto depois delas; sem a referência, não entra (nunca solto). Troca nos quartos e salas que hoje põem o tapete no `meio` |
| Mesa com cadeiras em volta | `mesaComCadeiras` e `conjunto.ts` | nada |
| Bancada da cozinha numa parede, em linha | as bancadas são peças `parede` soltas (`variantes/cozinha.ts:17` e `:42`) | a segunda bancada `junto` da primeira (ou do fogão), ao longo da mesma parede (o `junto` ao longo da parede já fica rente e na mesma parede) |
| Bancada em L | **pendente** desde 18/12 ("a perna do L de verdade", parte 4) | fica para depois; em linha atende à prova |
| Banheiro: peças na parede | vaso e pias `PAREDE` (`variantes/banheiro.ts:33-35` e `:47-49`) | nada |
| Banheira no canto | a tina e a banheira da suíte estão no `MEIO` (`variantes/banheiro.ts:13` e `:46`) | `canto` nas duas (o tapete de banheiro continua `junto` dela) |

A cozinha aberta e a casa de um cômodo continuam pelas zonas (`casaInteira.ts`), com o que existe.

## 4. A casa que já tem paredes internas
`comodosDaGrade(gradeDaCasa, opcoes)` (`comodos.ts`):
1. Para cada par de casas vizinhas de dentro, marca a aresta como **parede** (já é `barra`), **porta** (o segmento de centro a centro cruza uma parede com porta, a secreta inclusive) ou **vão que fecha** (a aresta fica numa linha de parede interna, num buraco de até `vaoQueFechaComodo` casas com parede dos dois lados).
2. Enche as casas pelas arestas livres (busca em largura): cada pedaço é um cômodo. Pedaço menor que `menorComodoAchado` se junta ao vizinho com quem divide mais aresta. Um pedaço só: a casa não tem divisão, e a tela mostra as plantas.
3. Cada cômodo leva as casas, o retângulo que o contém, as portas (a da rua, se for dele), a profundidade (quantas portas da rua até ele) e a âncora (a menor casa: o id estável enquanto as paredes não mudam).

`sugestao.ts` (`modeloDoComodo`), nesta ordem: o cômodo da porta da rua é a Sala de estar (a Loja, se o nome da sala diz loja ou o tipo escolhido é o mercador); o comprido e estreito (menor lado até 2, proporção acima de 2,5) é corredor, sem móvel; o pequeno (até 6 casas, de 2x2 para cima) com uma porta é o Banheiro; o vizinho da sala com 9 a 20 casas é a Cozinha (uma só); o de 9 casas ou mais, com uma porta e profundidade 2 ou mais, é Quarto; o resto grande é Sala de estar (o jantar). O dono troca qualquer um num clique. A mobília é a da seção 3, cômodo por cômodo, num passo do Ctrl+Z.

A mesma `comodosDaGrade` confere a planta gerada: aplicada a planta, ela tem de reencontrar exatamente os cômodos que o gerador fez (a prova cruzada da seção 7).

## 5. O contrato
Um campo novo e opcional na parede (`types/mapa/paredes.ts`):

```
Wall.planta?: { casa: string; assinatura: string }
```
- `casa` é o id da sala. `assinatura` é um resumo (FNV-1a, em `regras/interior/planta/paredes.ts`) do que a planta pôs: as pontas, a porta (presente e `kind`), `locked`, `secret`, `abreCom`, `porEstado`, `opensFrom`, `semEspiar`, `hidden`, `janela`, `blocksLight` e `blocksMove`. **Não entram** `door.open` (a porta aberta no jogo continua da planta) nem o estilo (material, feitio, cor, espessura, ponta: repintar as paredes não as tira da planta).
- "Trocar planta", "Outras plantas" e o Ctrl+Z tiram **só** as paredes com `planta.casa` igual à sala e assinatura que ainda confere. A que o dono mudou (moveu, trancou, pôs chave, fez secreta) ficou dele: fica, e o aviso diz "A porta entre a sala e o quarto mudou e ficou". Com alguma parede do dono dentro da casa, a escolha passa a "Cômodos desta casa", e o botão "Tirar também as que mudaram" tira as marcadas restantes, num clique.
- A planta **não** usa `regionId`: vinculada, arrastar a parede moveria a casa inteira, e o dono não conseguiria ajustar uma divisória (`paredes.ts:23` e `:36`). Em troca, `removeRegion`, `moveRegion` e `rotateRegion` (`lib/fabricaDoMapa/salas.ts`) passam a levar também as paredes com `planta.casa` da subárvore, inteiras, como a parede vinculada sem aresta. Os móveis continuam onde estão quando a casa anda (o comportamento de hoje para objeto).
- As paredes da planta: `wallKind: 'interior'`, `blocksLight` e `blocksMove` ligados, o piso da casa, a camada padrão, o estilo da casa (opção) e a porta `{ open: false, locked: false, kind: 'normal' }` em 3 pedaços colineares, como `addDoorOnWall`. O id vem de fora (`novoId`), como no `mobiliarSala`.
- **Arquivo**: o leitor tolerante mora num arquivo novo, `lib/doMapFile/plantaDaParede.ts`, ligado por uma chamada na cadeia de `lib/mapFile.ts:535` (o `mapFile.ts` tem 941 linhas e só recebe essa linha). Torto sai: `casa` e `assinatura` têm de ser texto de até 200 letras. O mapa antigo, sem o campo, abre igual.
- **Jogadora**: `wallForPlayer` (`lib/nevoa/pecasParaJogador.ts:196`) tira `planta`, como já tira `desenhoId`. A parede chega a ela pelo caminho de sempre: só a que ela já viu, a porta secreta como parede. Nada novo na rede, no protocolo nem na aventura.
- **Um passo do Ctrl+Z**: a planta inteira (paredes, portas e móveis) é um `withHistory` só, com a chave da escolha; trocar de planta na mesma escolha emenda no mesmo passo. "Mobiliar os cômodos" também.
- **A regra é uma só**: o mestre aplica, e a jogadora recebe paredes comuns; a visão, o passo e a névoa são os de `lib/` que os dois lados já usam. Nada desta parte roda no jogador.

Os testes do contrato (molde do PLANO): `lib/mapFile.legacy.test.ts` (mapa antigo igual), `lib/mapFile.persistencia.test.ts` (a parede com `planta` vai e volta; a torta sai), `lib/campanhaInteira.idaEVolta.test.ts` (uma casa com planta na campanha), mais `tsc` e a guarda.

## 6. A tela
- **Onde**: dois componentes novos em `components/interior/`, `PlantaDaCasa.tsx` e `ComodosDaCasa.tsx`, montados no topo de `EscolhaDoInterior.tsx` (468 linhas; recebe só as linhas de montar). A cola pura (a lista de plantas da casa, como `versoesDaSala.ts`) fica em `plantasDaCasa.ts`; os textos, em `rotulosDaPlanta.ts`.
- **Planta da casa** (casa sem paredes do dono e grande o bastante): a linha "Tipo de casa" (segmentado, só os tipos que servem à época e à riqueza; o sugerido pelo nome da sala vem marcado); a grade de 4 a 6 miniaturas, cada uma com o nome embaixo ("Corredor reto · 3 quartos", "Hall no meio · 2 quartos", "Em L", "Cozinha aberta", "Loja na frente"); um clique aplica, um clique noutra troca. Embaixo: **Outras plantas** (conjunto novo) e **Outra versão** (só os móveis). O cartão "Casa inteira" (zonas sem parede) sai da lista de modelos.
- **Cômodos desta casa** (casa com paredes do dono): uma linha por cômodo ("Cômodo 2 · 4x3 · Quarto"), o modelo num seletor de um clique, e o botão **Mobiliar os N cômodos**. Passar o mouse numa linha acende o cômodo na miniatura.
- **Miniatura**: `desenhoDaMiniatura.ts` ganha as paredes internas e as portas do resultado simulado (hoje `plantaDaSala` só desenha as portas da borda, `:134`), e `MiniaturaDoArranjo.tsx` as desenha como linhas, por cima do chão e por baixo dos móveis. Continua uma miniatura por quadro ocioso (`useMiniaturas.ts`).
- **Status**: "Pronto: Casa de família · Corredor reto (sala, cozinha, 2 quartos, banheiro)". O que o programa cortou: "Ficou sem o escritório: a casa é pequena." O que ficou: o aviso do Trocar seguro, com as paredes mudadas.
- **Recusas com o porquê**: camada Paredes, Portas ou Objetos travada ou oculta (o aviso com o botão que libera, como hoje); "Casa pequena para dividir em cômodos: escolha um modelo."; "Ponha a porta da rua antes de escolher a planta."
- Só português simples: nada de "treemap", "grafo" ou "estratégia" na tela.

## 7. Provas, com o número escrito antes de codar
No máximo 3 testes certeiros por item (regra do dono). As camadas da regra global de teste valem: robô, gráfico e folha primeiro; print só de layout; o dono joga por último e decide.

**Robô das plantas** (`regras/interior/planta/planta.robo.test.ts`, no projeto `lento`; 50 sementes no dia a dia pela variável `PLANTA_SEMENTES`, 200 no portão): 200 sementes × 5 tipos de casa × 3 tamanhos (pequena 10x8, média 18x12, grande 31x15), com a porta da rua sorteada num dos 4 lados e as 2 épocas e as 3 riquezas em rodízio. Em cada caso, todas as plantas do conjunto são conferidas nas paredes, e a primeira é aplicada com os móveis. Metas:
- 100% das casas de cada planta alcançáveis a partir da porta da rua;
- 0 cômodos abaixo do mínimo; 0 acima da proporção (fora o corredor);
- 0 portas a menos de 1 casa do canto; 0 portas de banheiro para a cozinha; 0 quartos vistos da porta da rua;
- 0 móveis cruzando parede (a pegada girada, encolhida 0,05 casa, contra todos os segmentos de parede e de porta);
- pelo menos 90% das camas (fora o berço) com a cabeceira encostada em parede de verdade;
- 0 tapetes (`tapete`, `esteiraDePalha`; o `tapeteDeBanheiro` fica de fora: ele é "na frente da banheira") sem móvel em cima (pelo menos 25% da pegada de um móvel sobre o tapete);
- de 4 a 6 plantas por sala nas médias e grandes e pelo menos 3 nas pequenas (a de 10x8 não comporta mais estratégias de verdade; a casa de um cômodo conta as suas 4), e todo par com pelo menos 30% das arestas de parede diferentes;
- a prova cruzada: `comodosDaGrade` reencontra 100% dos cômodos da planta aplicada;
- tempo: mediana do conjunto de plantas (só paredes) até 15 ms na grande; uma planta mobiliada até 40 ms; nenhuma acima de 150 ms.

**Jornada só de cliques** (`client/e2e/planta-jornada.spec.ts`, com `e2e/helpers/mestreDeMentira.ts`; vermelha antes de codar a tela): casa vazia de 31x15 com porta → clique na casa → Mobiliar → Planta da casa → miniatura 2 → o status diz "Pronto" e a casa tem paredes internas → miniatura 4 (trocar) → Ctrl+Z → nenhuma parede com `planta` e nenhum móvel na casa.

**A visão** (`lib/fogFilter.plantaNaVisao.test.ts`): casa de 18x12 com teto e a planta da semente 1; a ficha da jogadora na sala e a porta do quarto fechada: nenhuma casa do quarto no polígono de visão e nenhum móvel do quarto no recorte dela; com a porta aberta, parte do quarto aparece; nenhuma parede do recorte leva o campo `planta`.

**A medida**: a cidade cheia (`client/desempenho/rotina-no-app/cidadeCheia.ts`) com 10 casas de 18x12 com planta deve ficar na fatia I do PLANO (0,5 ms de trabalho do quadro p95 sobre a base do dia), sem nenhuma tarefa de 200 ms ou mais. Quem mexe no `cidadeCheia.ts` é o dono da trilha de desempenho; aqui só se pede a medida.

**A folha de contato** (para o conselho e para o dono, não como teste): `docs/design/cidade-viva/plantas.png`, os 5 tipos × 3 tamanhos, a primeira planta de cada, com o nome dos cômodos (molde de `folhaDosInteriores.test.ts`; pulada sem a variável `FOLHA_DAS_PLANTAS=1`).

## 8. Etapas e donos
Cada etapa tem um teste (o da linha) e um commit só dos próprios caminhos (`git commit -- <caminhos>`), na main, sem worktree. Até 3 escritores, em caminhos que não se cruzam. A regra da planta é uma corrente só (o gerador, as paredes e a aplicação dependem um do outro), então tem um dono só (W2), em sequência.

| Etapa | O quê | Caminhos | Dono | Prova |
|---|---|---|---|---|
| P0 | O contrato: `Wall.planta`, o leitor, a jogadora sem o campo, a casa que anda e some leva as paredes da planta | `types/mapa/paredes.ts`, `lib/doMapFile/plantaDaParede.ts` (novo), 1 linha em `lib/mapFile.ts`, `lib/nevoa/pecasParaJogador.ts`, `lib/fabricaDoMapa/salas.ts` | W1 `programador` | os 3 do contrato |
| P1 | Os cômodos de uma grade: `recorteDoComodo`, `comodosDaGrade`, `modeloDoComodo` | `regras/interior/planta/comodos.ts`, `sugestao.ts` | W2 `programador` | `comodos.test.ts`: casa de 18x12 com paredes desenhadas (4 cômodos, uma porta e um vão), e a casa sem divisão dá 1 |
| P2 | O programa e os números | `planta/limitesDaPlanta.ts`, `programa.ts`, o campo `ZonaDoPlano.tamanho` em `regras/interior/modelos.ts` e nas listas de `modelos/casaInteira.ts` | W2 | `programa.test.ts`: 5 tipos × 3 tamanhos, nenhum mínimo estourado |
| P3 | O gerador: treemap, estratégias, corredor, portas, validação, diversidade | `planta/treemap.ts`, `estrategias.ts`, `corredor.ts`, `portas.ts`, `gerador.ts` | W2 | o robô, só a parte das paredes |
| P4 | O "encostado" que falta: `sob` (o tapete), a banheira no canto, a bancada em linha | `regras/interior/modelos.ts` (o tipo `OndeFica`), `colocacao.ts`, `arranjo.ts`, `modelos/casa.ts`, `modelos/variantes/quarto.ts`, `salaDeEstar.ts`, `banheiro.ts`, `cozinha.ts` | W3 `programador`, em paralelo com P1 a P3 | `arranjo.test.ts`, teste 1, com as metas da cama e do tapete |
| P5 | As paredes no mundo e a planta aplicada e mobiliada; os cômodos achados mobiliados | `planta/paredes.ts`, `aplicarPlanta.ts` | W2, depois de P3 e do commit de P4 | o robô completo |
| P6 | A store: `porPlanta(pedido, chave)` e `mobiliarOsComodos(pedido, chave)`, com a recusa pelas camadas Paredes, Portas e Objetos | `stores/mapa/fatiaDoInterior.ts` e a assinatura no `MapStoreState` | W1, depois de P0 e P5 | `stores/mapStore.planta.test.ts`: trocar duas vezes e um Ctrl+Z volta ao vazio; a parede mudada fica; camada travada recusa |
| P7 | A tela | `components/interior/PlantaDaCasa.tsx`, `ComodosDaCasa.tsx`, `plantasDaCasa.ts`, `rotulosDaPlanta.ts`, `desenhoDaMiniatura.ts`, `MiniaturaDoArranjo.tsx`, as linhas de montar em `EscolhaDoInterior.tsx`, `interior.css` | `programador-frontend` (W3, depois de P4), com as skills de design do Emil | a jornada só de cliques |
| P8 | A visão, a folha e o conselho | `lib/fogFilter.plantaNaVisao.test.ts`, a folha | `testador` (leitor); o conselho, no máximo 3 voltas, sobre a folha | o teste da visão; a medida da cidade cheia, pedida ao dono da trilha |
| P9 | Os `CLAUDE.md` (`regras`, seção `interior/planta/`; `stores`), o diagrama `docs/diagrams/planta-da-casa.html` com a linha no `INDEX.md`, a guarda, a auditoria contra o literal do PEDIDOS e a publicação | docs | o integrador da onda | `node scripts/guarda-do-codigo.cjs`; `verificador-realidade` item por item |

**Em paralelo**: W1 (P0, depois P6), W2 (P1 → P2 → P3 → P5) e W3 (P4, depois P7). P0, P1 a P3 e P4 não se cruzam em arquivo. P5 espera o commit de P4 (usa o `arranjar` com o `sob`). P6 espera P0 e P5. P7 espera P5 e P6. A folha do P8 sai logo depois do P5, antes da tela, para o conselho julgar a arquitetura cedo. Os leitores (`testador`, `verificador-realidade`) entram em P8 e P9. Rust: nenhum.

**Contenção com o resto da cidade viva**: nenhuma etapa toca `genteDeFundo.ts`, `GenteDaSala.tsx`, `stores/vidaStore.ts`, as categorias de `lib/mobilia/` (`tipos.ts`, `pecasNovas.ts`, `doGrupoDoObjeto/`, `usoDoObjeto.ts`) nem `RoomControls.tsx`. Os pontos com um dono por vez: `types/mapa/*` e `lib/mapFile.ts` (o contrato: pela ordem nova a planta vem antes da V4, então o P0 é o contrato desta onda, e a A0 da V4 entra depois do commit dele); `lib/fabricaDoMapa/salas.ts` (a trilha do prédio pode mexer em sala com andares: o P0 vai antes); `lib/nevoa/pecasParaJogador.ts` (uma linha). `client/desempenho/rotina-no-app/janela.ts` e os outros arquivos sujos de outra sessão ficam intocados.

## 9. Riscos e o que fica para depois
**Riscos** (e como aparecem cedo):
1. **O treemap não fecha em casa apertada** (a Casa do senhor em 10x8; a fundura da faixa da frente que não deixa o mínimo do fundo). Mitigação: o programa encolhe por prioridade e o status diz o que saiu; o robô conta as falhas desde o P3, e a meta é 0. Se a pequena não der 3 plantas diferentes, o número da pequena é revisto com o conselho antes do P5, nunca em silêncio.
2. **Senso de arquitetura é olho, não só número**: o robô garante as regras, mas a planta pode passar e ainda parecer estranha (o corredor comprido demais, o quarto de 3x6). Mitigação: a nota e a proporção são opções; a folha das 15 plantas vai ao conselho logo depois do P5, antes da tela; o dono joga por último e ajusta só os números.
3. **A gente de fundo e o Senta com portas internas fechadas**: porta fechada barra o figurante (`lib/vida/sala.ts:40`), e o assento só conta se alcançável da porta do contorno; a gente pode ficar presa num cômodo ou só usar a sala. Mitigação: a jornada do Senta (`e2e/prova-cidade-viva-senta.spec.ts`) roda numa casa com planta no P8; se a gente ficar presa, a opção `portasNascemAbertas` vira o padrão nas casas com gente, por decisão anotada.
4. **Custo das paredes na cidade cheia** (até 400 paredes a mais em 10 casas): a medida da seção 7 decide. Se passar da fatia, a primeira alavanca é juntar os pedaços colineares de parede sem porta (menos segmentos).
5. **A parede da planta que o dono mexe**: a assinatura separa "da planta" de "do dono". Repintar tudo não muda nada (o estilo não entra); mover uma parede a faz dele, e a casa passa a "Cômodos desta casa". O aviso diz isso na hora.
6. **A casa que anda leva as paredes, mas não os móveis** (comportamento de hoje para objeto). Vai ao PEDIDOS como ideia ("mover a casa leva os móveis junto"); não entra aqui.
7. **A porta de 1 casa** é maior que a da ferramenta Porta (32 px): o desenho da porta normal esticada é conferido nos prints de layout (até 3).

**Fica para depois** (vai ao PEDIDOS como ideia, para o dono confirmar):
- Casa em L, redonda ou com sub-salas: nesta parte a planta só vale no retângulo.
- O nome de cada cômodo no mapa (virar sub-sala com nome, `parentId`): hoje o cômodo é só paredes.
- Janelas nas paredes de fora de cada cômodo; a escada interna e o segundo andar (da trilha do prédio, V4).
- A bancada em L de verdade, a peça "em cima de" (a TV na cômoda) e os dois sofás em U (as pendências de 18/12 da parte 4).
- "Meus arranjos" guardando uma planta.
- A planta pela zona da cidade (rica, média, pobre) no "Mobiliar salas vazias da cena".
