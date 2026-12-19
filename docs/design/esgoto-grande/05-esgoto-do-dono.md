# 05. O esgoto do dono (Castelo, subsolo 1): referência

Levantamento só de leitura, 19/12/2026. Nada da campanha foi alterado nem copiado para o repo; os números abaixo saem do JSON do mapa e o desenho, do print que o dono mandou (vista do mestre, mapa inteiro). O documento fala só do mapa.

## 1. Onde está

- Pasta de dados do app (Tauri `app_data_dir`): `%APPDATA%\com.labirinto.app\`.
- Aventura **Tasmaturi Village**: `%APPDATA%\com.labirinto.app\maps\map_1acb843c-0d7a-4e0c-8d61-0b2d891093b5\adventure.json` (19 cenas).
- **O esgoto**: cena `Castelo: Dentro – subsolo 1`, arquivo
  `...\map_1acb843c-...\scenes\scene_1e25da3c-6d6a-411f-a5a4-918ab27584f0\map.json`
  (92 KB, gravado em 19/12/2026 às 17:52, o mapa mais recente do disco). Na aventura é filha de `Castelo: Dentro` (`scene_d583f0fc...`).
- **Cópia velha, não é esta**: `scenes\scene_83b9f4ad...\map.json` tem o mesmo nome, mas só 4 KB, de 08/12. É um rascunho que ficou fora da lista de cenas da aventura: 1 sala, ladrilho azulado, 1 escada.
- **O "esgoto verde de teste" de hoje não está no disco como mapa à parte.** Procurei nos `maps\` de `com.labirinto.app`, `noite41`, `noite44`, `noitecv` e `p1prova` todo `map.json` gravado desde 18/12 e toda neblina com a cor `#6fa452`. Só aparece este subsolo. Os pontos de restauração mais novos são de 16/12. Ou o teste foi feito neste mesmo mapa, ou num que não foi gravado.

## 2. O que há (do JSON, conferido no print)

Escala: grade de 64 px, **1 casa = 1,5 m**, medida em xadrez, visão de 6 casas. O mapa tem 200 x 200 casas, mas o esgoto usa só a região `x 0-123, y 30-94`: **123 x 64 casas, uns 185 x 96 m**. No print, 1 casa dá uns 9,5 px.

| Camada | O que tem |
|---|---|
| Salas (regiões) | 2. **Esgoto**: retângulo 123x64, sem nome, travado, piso `lajotas-do-esgoto` (um balde `pedra-musgo` por baixo). **Sobra**: retângulo escuro de 89x72 em `x 82-171, y 1-73`, no piso -1, com as mesmas coordenadas do rascunho velho. Parece resto do modelo. |
| Paredes | 128 no total: 9 de borda de região e **119 soltas**, todas `pedra-musgo` média. 80 tapam a luz (uns 510 casas de comprimento) e **39 não tapam** (uns 457 casas, as muretas das margens). São as linhas cinza finas do print. |
| Portas | 3, todas normais e fechadas. (11, 60-61) dá na sala das válvulas. (22-23, 34), na oficina, sem espiar. (1-2, 52), no nicho das alavancas, **trancada** e sem espiar. |
| Água | 19 peças, todas cor pântano `#5d6b45`, velocidade 45. **14 rios de largura 2 (3 m)** e **5 lagos**, mais 5 lagos minúsculos de 1-3 casas: as poças ovais do canal de cima. |
| Nível | Só o **canal de cima** está em **Alta** (a água cobre ponte e degrau). Os outros estão em Baixa. Só o **canal do meio** tem **"Barra a passagem"** (a ficha não entra). Nenhum lago usa `enchente` (a sala que inunda). |
| Comportas | 3, "três quartos". (88,76), no canal de baixo, **corta a água em 3 s**: rio abaixo, o leito aparece seco e marrom no print. (104,43), saída diagonal da piscina redonda, **corta a água em 3 s**: também seca no print. (79,77), no canal curvo para a piscina oval, versão **aberta**, sem corte. |
| Pontes | **7**, todas `ponte` forma pedra (no print parecem tábuas com corrimão), de 3,3 a 4,1 casas. Canal de cima: (24,39) e (30,36), esta no ramal de x30. Ramal vertical x4: (4,50). Canal do meio: (10,57) e (42,52). Canal de baixo: (71,76). Queda para o cano de baixo: (52,86). Confere com o print. |
| Canos | **6 grandes** (6,4 x 5,8 casas) nas bordas: em cima, em x 30, 47 e 87; à esquerda, em y 57 e 75; embaixo, em x 52. Mais **1 de 7,8 casas dentro do canal de baixo** (x 20-27) e **4 pequenos** soltos na oficina. Confere com o print. |
| Mecanismos | 2 `manivelaDeValvula`: (2,31) e (12,59). A de (12,59) tem **alarme** de alcance 40 e **brilho vermelho pulsante**, os dois desligados. 2 `painelDeValvulas`: (9,33) e (16,61). 1 `painelDeAlavancas`: (2,54), no nicho trancado. |
| Móveis | Oficina: 2 baús, bancada de ferramentas, caldeira a vapor. Corredor: 2 barris e 1 barril quebrado. Sala das válvulas: 1 mesa. **Total: 34 objetos.** |
| Escada e pino | 1 escada reta de pedra para cima, com transição `escada-enferrujada`, em (2-6, 60). O pino de viagem fica nela, pede passagem e leva a `Castelo: Dentro`, em (133,54). A volta existe e é simétrica. |
| Abismo | **Pintado por casas** (`abismoPintado`, 627 casas): **484 na borda direita** (x 105-122, y 42-77), a mancha grande; **143 no centro-baixo** (x 46-58, y 68-80), o poço da câmara octogonal. Mais 1 contorno pequeno (`abismos`) dentro do poço. **Não é névoa** (a névoa de exploração está desligada) nem sala escura: é buraco fundo, que segura a ficha e não a visão. |
| Cascata | **Nenhum elemento de cachoeira no JSON.** Os rios só terminam na beira do abismo. Se o app desenha "água escorrendo" ali, é a borda que ele mesmo pinta, não um dado do dono (não conferi no código). |
| Piso e texturas | 19 traços: lajota de esgoto no salão; `tijolo-de-esgoto` em balde na oficina, na sala das válvulas e no quarto de (11-17, 58-64); `tijolo-de-cela` no quarto de cima à esquerda; 11 pinceladas de tijolo no nicho. Há 1 traço `sala` que aponta para uma região que não existe mais (órfão). |
| Clima | **Neblina ligada**, verde `#6fa452`, intensidade 15, densidade 100. **Fumaça ligada**, verde, 35. Chuva, brasas, folhas e chuva de fogo desligadas. 1 pincelada de neblina branca fora do mapa (x -9), perdida. |
| Luz | 0 luzes. O piso 0 tem o tema **tocha** (0,65, laranja `#a45923`). O salão não é sala escura. |
| Névoa de exploração | Desligada (`mode: none`): o jogador vê o que a visão de 6 casas alcança. |
| Fichas | 2, **as duas NPC**. **Tri** (no arquivo, `Tree`) em **(7,80)**, com ficha de personagem e mochila (espada enferrujada). **Nav** em (7,59), na sala da escada, sem ficha ligada. |
| Gatilhos | **Nenhum.** O mapa não tem área de gatilho, desafio, marcador nem desenho. |

**A linha pontilhada do print** sai da ficha de Nav (7,59) e vai até uma mira em (39,37). Ela não está no JSON (`lines`, `drawings` e `markers` estão vazios). Então é coisa da tela na hora do print: régua, mira ou caminho em curso. Não é dado do mapa.

### Para onde a água vai hoje

- **Canal de cima** (Alta), `y 39-40`, `x 3-94`. Recebe os 3 canos de cima pelos ramais de x30, x47 e x87 e o ramal vertical de x4. Deságua na **piscina redonda** (lago, `x 94-103, y 36-45`). Dali sai pela diagonal até o **abismo da direita**, mas a comporta (104,43) corta, e o trecho está seco.
- **Canal do meio** (barra a passagem), `y 52-57`, `x 0-110`. Nasce no cano da esquerda (0,57), sobe em curva por x 28-41 e corre reto até **cair no abismo da direita** em x 110. Não tem comporta.
- **Canal de baixo**, `y 75-76`. Nasce no cano da esquerda (0,75) e passa pelo cano deitado de x 20-27. Entra no **anel** (rio em anel, sem nascente nem foz) em volta do **poço** octogonal. Do anel saem três braços:
  1. para baixo, até o cano de (52,91);
  2. para a direita, até a comporta (88,76), que corta; depois dela o leito está seco até o abismo, em x 113;
  3. pelo canal curvo com a comporta aberta, até a **piscina oval** (`x 59-74, y 79-91`).

O poço do meio não recebe rio de propósito. O anel só o contorna.

### Croqui (1 coluna = 2,5 casas, 1 linha = 3 casas)

```
     0   10  20  30  40  50  60  70  80  90  100 110 12
 29  v+++b+bb-b+--------...............................
 32  ++++b++++Db.~O....~O..............................
 35  .----++++-..P.....~...............~.Oooooo........
 38  .≈≈≈≈≈≈≈≈≈P≈≈≈≈≈≈≈≈≈≈≈o≈≈oooooo≈≈≈~≈≈ooooo........
 41  .~--------------------oo-oooooo------oooo~C-#.##..
 44  .~--................................-ooooo~######.
 47  .~-------.................................#######.
 50  +~P----......-~~~P~~~~~~~~~~~~~~~~~~~~~~--#######.
 53  -L---------~~~~-+----------------------~~~~######.
 56  ~~~~P~~~~~~~-...+...........................#####.
 59  EON+vb+V........++++++....................#######.
 62  ....+++..............+....................#######.
 65  ..................+~~~~+++................#######.
 68  .................+#####~++.................######.
 71  .................+######++.................######.
 74  .~~~~~~~~~~~~~~~~~######~~~~~P~~~~~~C~~~~~~~#####.
 77  .OT.......O......+######oooooo+~C+++++++++++..##..
 80  +++++++++++++++++++###~ooooooo~~++................
 83  ...............+.+..~++ooooo~~~.++................
 86  ...............+++++~P+ooooooo..+.................
 89  ....................++.ooooooo+++.................
 92  ....................++O...........................
```

Legenda:

| Símbolo | O que é |
|---|---|
| `≈` | rio em Alta |
| `~` | rio em Baixa |
| `o` | lago |
| `#` | abismo pintado |
| `+` | parede |
| `-` | mureta (não tapa a luz) |
| `D` | porta |
| `P` | ponte |
| `O` | cano grande |
| `C` | comporta |
| `v` | manivela |
| `V` | painel de válvulas |
| `L` | painel de alavancas |
| `b` | móvel |
| `E` | escada |
| `N` | Nav |
| `T` | Tri |

Na redução, um símbolo pode cobrir outro. A posição exata está na tabela.

## 3. Por zona: onde ele já caprichou e onde está vazio

| Zona | Estado | O que estudar ou o que falta |
|---|---|---|
| **Canto esquerdo, salas** (x 0-26, y 29-36 e 58-64) | **Feito, o melhor do mapa.** | Sala das válvulas com manivela e painel. Oficina com caldeira, bancada, baús e canos soltos "jogados". Corredor de barris. Sala da escada. Tijolo por sala, contra a lajota do salão. Portas de espiar desligado. |
| **Rede de canais** (o salão todo) | **Feito no traçado.** | 3 canais leste-oeste paralelos, ligados por 1 ramal vertical (x4) e alimentados por canos na borda. Muretas dos dois lados, a 1-3 casas da água, formando calçadas. As pontes ficam onde a calçada cruza o canal. |
| **Câmara octogonal** (x 44-61, y 66-82) | **Feito.** | Parede de 8 lados, poço de abismo no centro, rio em anel em volta e três saídas. É a peça "de cena" do mapa. |
| **Piscinas** (redonda em cima à direita, oval embaixo à direita) | **Feito o desenho.** | São lagos com comporta na saída: o começo da mecânica de drenar. |
| **Borda direita** (x 105-122) | **Esboço.** | Abismo como "fim do mundo" do esgoto. O dono disse que pensa em trocar por outra coisa (reservatório?) e deu liberdade ao Claude. |
| **Bolsão de Tri** (x 5-44, y 77-82) | **Posicionado, sem regra.** | Faixa de 5 casas entre o canal de baixo (norte), a parede y 82 (sul), a parede x 5 (oeste) e a x 44 (leste). Não tem ponte para chegar lá: a do canal de baixo fica em x 71. O "prestes a inundar" ainda não existe no mapa: sem `enchente`, sem gatilho, sem nível que suba. |
| **Miolo do salão** (x 10-100, y 43-50 e 58-74) e **faixa de baixo** (x 0-44, y 83-94; x 82-123, y 78-94) | **Vazio.** | Só lajota, neblina e muretas. Nenhum objeto, sala, luz ou perigo. |
| **Faixa de cima** (x 30-123, y 29-37) | **Vazio**, fora os canos e a piscina. | |
| **Mecânicas** | **Pela metade.** | Manivela, painéis e alavancas estão soltos, sem ligação a comporta ou água. O alarme e o brilho da manivela estão desligados. Não há luz, gatilho, enchente nem desafio. A Alta só existe no canal de cima. |

## 4. O que o esgoto dele ensina sobre como ele monta

- **Escala dos canais.** Rio de largura 2 (3 m) em todos. Canais longos e retos, de 90-110 casas, com uma curva suave só onde muda de faixa. Calçada de 1-3 casas entre a água e a mureta. Câmara redonda de uns 17 casas de diâmetro. Piscinas de 10-15 casas.
- **Densidade.** Salão grande e vazio (uns 7.900 casas com 34 objetos), com tudo concentrado nas salas pequenas do canto e nos pontos de mecânica. Os objetos grandes (canos) ficam só na borda, onde a água nasce. Ele não espalha entulho pelo salão: a "sujeira" vem da neblina e da fumaça verdes.
- **Parede e piso.** Uma família de material só (pedra com musgo, espessura média) para tudo. Mureta que não tapa a luz na margem e parede cheia na sala. Lajota marrom no salão, tijolo nas salas, tijolo de cela num quarto (prisão?).
- **Clima como identidade.** O verde (`#6fa452`) é o mesmo na neblina e na fumaça, e a água tem cor pântano. A luz vem do tema tocha do piso, sem lâmpada posta.
- **Mecânicas que ele já liga:**
  - nível Alta num canal;
  - "barra a passagem" no outro, para obrigar o uso das pontes;
  - comporta que corta a água em 3 s, deixando o leito seco: é a "drenagem" que ele descreveu;
  - rio em anel;
  - abismo pintado;
  - pino de viagem com escada e transição;
  - NPC com ficha e mochila posto como objetivo.
- **O que ele ainda NÃO usa:**
  - a sala que inunda (`enchente`);
  - gatilhos;
  - alarme e brilho (estão desligados);
  - luzes;
  - névoa de exploração;
  - ligação de manivela ou painel com a comporta.

## 5. O que o Claude não sabe sem o dono (perguntas)

1. **O caminho até Tri.** Ele está num bolsão sem ponte. Ele deve chegar drenando o canal de baixo (fechar o cano de x 0 ou a comporta) ou por uma ponte que aparece? Qual manivela, painel ou alavanca abre o quê?
2. **A inundação.** O que enche o bolsão de Tri: o canal de baixo subindo para Alta, ou a sala que inunda (`enchente`) com tempo? Em quanto tempo, em turnos ou minutos?
3. **O nicho trancado das alavancas** (1-2, 52). O que as alavancas fazem e onde está a chave?
4. **O destino da água**, já que o abismo pode sair. Um reservatório na borda direita (de que tamanho e se dá para descer nele) ou outro lugar (o piso de baixo, o mar)?
5. **A região escura de sobra** no piso -1 (x 82-171, y 1-73). É resto do modelo para apagar, ou um subsolo 2 planejado?
6. **O miolo vazio.** Ele quer perigos ali (criatura, gás, piso que cede) ou o vazio é de propósito, para a neblina e a distância pesarem?
