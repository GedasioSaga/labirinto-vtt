# Bases no céu: a lista do que entra

Plataformas de ferro que flutuam sobre as nuvens, ligadas por pontes, com cúpulas de cobre, torres e água que cai no vazio. É o par das máquinas a vapor
(`docs/planos/steampunk/LISTA.md`) e dos dirigíveis (`docs/planos/dirigiveis/LISTA.md`): as peças dos três se misturam no mesmo mapa.

## Regras do lote

- A plataforma é **Chão**, não objeto: soma com o Chão que existe, recebe qualquer material e abre buraco com "Apagar". O que ela tem a mais é a moldura
  (`FloorPiece.flutua`): a beira, a lateral pendurada, a sombra solta na nuvem e a beirada que segura quem joga.
- A beirada usa a regra do Abismo, sem dado novo: deixa ver, o mestre atravessa, quem voa passa, e quem caiu volta para cima. Encostou em outro Chão, abre.
- Traço Meio-Termo: ferro quase preto, latão e cobre velho contidos, a luz de cima à esquerda, nada miúdo demais no zoom de 100%.
- Tudo o que se mexe tem liga/desliga, força e, quando faz sentido, velocidade. Quem pede menos movimento vê parado.
- Toda peça tem três versões ou mais. Tudo é achado pelo nome no painel.

## A lista

### A plataforma e o que nasce dela (peça de Chão)

| # | Cara | Medida real | Na mesa (casas de 1,5 m) | O que muda | O que já existe parecido |
|---|---|---|---|---|---|
| 1 | Ferro | convés de 6 a 40 m | qualquer forma | três metais na beira; canos, tanques, ganchos ou nada embaixo | nada |
| 2 | Pedra clara | laje de praça | qualquer forma | meio-fio com filete de metal; fundo quebrado | nada |
| 3 | Ilha de rocha | pedaço de morro | qualquer forma | lascas, raízes e musgo; afina para os lados | nada |
| 4 | Ponte em arco | arco de treliça, 3 a 6 m de largo | traço livre, 1 a 6 de largura | treliça vazada, funda nas pontas e fina no meio; parapeito | `ponte`, `ponteSobrePilares` (objetos: também levam por cima do vazio) |
| 5 | Passarela | grade de 1,2 a 2 m | traço livre | piso de grade vazada, deixa ver a nuvem | `passarelaDeTabuas` |

As formas novas da ferramenta Chão, com ou sem a moldura: **Em L**, **Em anel** e **Livre** (ponto a ponto).

### Estruturas (objetos)

| # | Peça (`id`) | Medida real | Na mesa (casas) | Versões | O que já existe parecido |
|---|---|---|---|---|---|
| 6 | Cúpula de cobre (`cupulaDeCobre`) | 4,5 a 13 m | 5 x 5 (3 e 9) | média, pequena, grande, gasta | `cupulaDeVidro` |
| 7 | Prédio redondo (`predioRedondo`) | 10 m | 7 x 7 | baixo, com torre, gasto | `torreRedonda` |
| 8 | Campanário (`campanario`) | 4,5 m | 3 x 3 | com o sino à mostra, coberto, gasto | `sinoGrande` |
| 9 | Cascata do céu (`cascataDoCeu`) | 3 m de largo | 2 x 6, estica nos dois rumos | cortina, em fios, com calha de latão | a Cachoeira do mapa (só na beira de água pintada) |
| 10 | Nuvem solta (`nuvemSolta`) | 9 m | 6 x 3 | branca, da noite, carregada, rente | o fundo "Nuvens" |
| 11 | Pássaros longe (`passarosLonge`) | bando | 4 x 3 | gaivotas, escuros, revoada | nada |
| 12 | Balão de sustentação (`balaoDeSustentacao`) | 18 m | 12 x 8 | com rede, listrado, remendado | os dirigíveis |
| 13 | Turbina de sustentação (`turbinaDeSustentacao`) | 4,5 m | 3 x 3 | aberta, com grade, avariada | `heliceDeAeronave` |
| 14 | Escada em caracol (`escadaEmCaracol`) | 3 m | 2 x 2 | de ferro, com corrimão, gasta | nada |
| 15 | Jardim suspenso (`jardimSuspenso`) | 6 m | 4 x 2 | florido, verde, seco | `canteiroDeFlores` |

A nuvem também é **carimbo** (Nuvem solta, comprida, rala e da noite), que passa por cima dos objetos e dos telhados.

O telhado **Cúpula** entra nos modelos de telhado da Sala, em seis cores: ele abre quando alguém entra, como os outros.

### Já existem: só entram no grupo e na busca

Chão `ferro-rebitado`, `ferro-rebitado-latao`, `piso-de-latao`, `piso-de-latao-losangos`. Parede `ferro-com-canos` (o "muro com canos"), `ferro-com-friso`,
`vitral-de-engrenagem`. Objeto `guindasteDeCorrente`, `elevadorDeGrade`, `holofoteGiratorio`, `paraRaios`, `torreDeHastes`, `bandeiraComprida`,
`ancoraDeCeu`, `heliceDeAeronave`, `farol`, `posteComRelogio`, `caixaDAguaElevada`, `estatua`. Fundo da cena "Nuvens" e "Estrelas".

### Chão e parede novos

| Onde | Id | O que é |
|---|---|---|
| Chão | `mosaico-do-ceu` | mosaico de latão e pedra em raios, duas formas |
| Chão | `pedra-do-ceu` | laje clara e gasta, duas formas |
| Chão | `grade-sobre-a-nuvem` | grade de ferro; na peça que flutua ela é vazada de verdade |
| Parede | `ferro-com-vitral-ambar` | ferro com a fresta de vidro âmbar aceso |
| Parede | `parapeito-de-latao` | corrimão de latão com balaústres |

## A cena pronta

**Base no céu**, de dia ou de noite, em dois botões na ferramenta Chão (`regras/ceu/cenaPronta.ts`): sete chãos e sete pontes tortas, os prédios, as árvores
da ilha, o dirigível atracado, quatro cascatas e seis nuvens. Entra por cima do que existe, e um Ctrl+Z tira tudo.

## Referências

O que cada uma ensinou. Da Wikipédia em inglês (texto CC BY-SA 4.0, lida em 30/12/2026).

| Peça | O que a referência ensinou | Verbete |
|---|---|---|
| Cúpula | o lanternim é a torrinha com janelas no alto da cúpula, que deixa a luz entrar | Roof lantern |
| Cobre velho | a camada verde é a pátina do cobre exposto ao tempo, e cobre o metal por igual | Verdigris |
| Ponte | o arco de treliça tem o banzo de cima, o de baixo e as diagonais entre os dois | Truss arch bridge |
| Passarela | a grade é de barras chatas em pé, presas por travessas, e a luz passa | Grating |
| Campanário | o sino fica no alto, atrás de vãos abertos | Bell tower |
| Cascata | a água que cai de muito alto se desfaz em névoa antes de chegar embaixo | Waterfall |
| Nuvem | a base é plana e escura, e o alto, em bolas claras | Cumulus cloud |

Tudo é desenho nosso, por código: nenhuma imagem foi copiada, decalcada nem guardada no repositório.

## O que ficou para outro item

Versões de latão do farol, do poste com relógio e da caixa d'água. As plataformas do andar de baixo, vistas pelo buraco do andar de cima.
