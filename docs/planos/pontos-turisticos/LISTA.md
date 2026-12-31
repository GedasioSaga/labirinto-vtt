# Pontos turísticos: a lista do que entra

Lugares de passeio inteiros, que o mestre põe com um clique, e as peças soltas que os montam. Cada lugar é feito de coisas que o mapa já entende: Chão, Sala, parede,
porta, telhado, objeto, árvore, água e gente. Depois de posto, tudo se mexe à mão.

## Regras do lote

- O lugar nasce no espaço livre mais perto do meio da tela. Nada do mestre sai, muda ou fica embaixo dele. Sem espaço, o mapa cresce e o aviso diz.
- Um Ctrl+Z tira o lugar inteiro. A mesma semente, com as mesmas escolhas, dá o mesmo lugar.
- Tamanho não estica: o pequeno tira peças, o grande soma peças.
- Três versões ou mais por peça, e duas cores do mestre em cada uma: o pano e a estrutura.
- O que se mexe tem liga e desliga e velocidade. Quem pede menos movimento vê parado, desenhado no mesmo lugar.
- Traço Meio-Termo: contorno no tom escuro da própria cor, cores de feira sem gritar, luz de cima à esquerda, nada miúdo no zoom de 100%.
- Tudo é desenho nosso, por código. As referências servem só para medida e para saber o que o lugar precisa ter.

## Peças novas (1 casa = 1,5 m)

| # | Peça (`id`) | Medida real | Na mesa (casas) | Versões | O que já existe parecido |
|---|---|---|---|---|---|
| 1 | Montanha-russa (`montanhaRussa`) | 18 x 10 m, a de criança | 12 x 7 | de madeira, de ferro, gasta | nada |
| 2 | Barco que balança (`barcoQueBalanca`) | casco de 9 m | 7 x 3,5 | dragão, listrado, gasto | nada |
| 3 | Carrinho de doces (`carrinhoDeDoces`) | 1,8 x 1,2 m | 1,5 x 1 | algodão-doce, pipoca, sorvete | `barracaDeEspetinho`, `quiosque` |
| 4 | Bilheteria (`bilheteria`) | 3 x 3 m | 2 x 2 | listrada, de madeira, de pedra | `quiosqueDePraca` |
| 5 | Portal do passeio (`portalDoPasseio`) | vão de 7 m | 6 x 1,5 | com luzes, com bandeiras, de madeira | `portalTorii` |
| 6 | Picadeiro (`picadeiro`) | anel de 12 a 13 m | 8 x 8 | serragem, estrela, areia | nada |
| 7 | Arquibancada em arco (`arquibancadaEmArco`) | degraus de 45 cm | 8 x 8, um quarto do anel | madeira pintada, pedra clara, com almofadas | `arquibancadaDePedra`, `arquibancadaDeTorneio` (retas) |
| 8 | Jaula de circo (`jaulaDoCirco`) | carroção de 4,5 m | 3 x 1,6 | leão, urso, vazia | `jaulaDeChao` |
| 9 | Fonte dançante (`fonteDancante`) | bacia de 7 m | 5 x 5 | redonda, em estrela, seca | `chafariz` |
| 10 | Palco de teatro (`palcoDeTeatro`) | boca de cena de 9 a 12 m | 8 x 4,5 | cortina aberta, cortina fechada, concha | `palcoDeBardo` |
| 11 | Poltronas de teatro (`poltronasDeTeatro`) | 50 cm por lugar, com braço | 3 x 1, três lugares | veludo, madeira, gastas | `bancoDePraca` |

## Versões novas de peça que já existe

A primeira versão de cada uma fica igual.

| Peça (`id`) | Medida real | Na mesa (casas) | Versões que entram |
|---|---|---|---|
| Roda gigante (`rodaGigante`) | 13 m, a de feira | 9 x 9 | de ferro, colorida, enferrujada (parada) |
| Carrossel (`carrossel`) | 9 a 12 m | 6 x 6 | grande, de dois andares, enferrujado |
| Coreto (`coreto`) | 7 m | 5 x 5 | grande, de ferro |
| Barraca de jogos (`barracaDeJogosDaFeira`) | 4,5 x 3 m | 3 x 2 | tiro ao alvo, argolas, pescaria |

## Já existem, e os lugares usam

`tendaDeCirco`, `palcoDeBardo`, `barracaDeEspetinho`, `quiosque`, `quiosqueDePraca`, `chafariz`, as estátuas, `pergolaComTrepadeira`, `arquibancadaDePedra`,
`arquibancadaDeTorneio`, `fossoDeArena`, `jaulaDeChao`, `varalDeLanternas`, `farol`, `moinho`, `rodaDaFortuna`, a parede de sebe. A arena e o circo do Império são só do
protótipo da cidade imperial: aqui eles nascem no programa.

## Telhado novo

"Lona de circo": gomos listrados do mastro à beira, com a sanefa e a flâmula. É o telhado de sempre da Sala: fecha para quem está fora e some com a ficha dentro.

## Os lugares

| Lugar | Tamanho médio (casas) | O que não pode faltar |
|---|---|---|
| Parque de diversões | 30 x 22 | roda-gigante, montanha-russa, carrossel, barco, barracas, portal com nome |
| Circo | 26 x 24 | lona redonda em que se entra, picadeiro, arquibancada em volta, jaulas |
| Jardim público | 28 x 22 | lago com ponte, coreto, fonte, labirinto de sebe em que se anda |
| Teatro ao ar livre | 22 x 20 | concha, degraus de pedra em arco, corredor no meio |
| Teatro fechado | 18 x 24 | saguão, plateia e coxia com porta, palco com cortina |
| Arena | 33 x 34 | muro redondo, três portões e a tribuna no lugar do quarto, arquibancada em anel |

## Referências

Só para medida e para saber o que o lugar tem. Wikipédia em inglês, texto sob CC BY-SA 4.0, lida em 30/12/2026: *Ferris wheel*, *Carousel*, *Side friction roller coaster*,
*Pirate ship (ride)*, *Circus* (o anel de 42 pés, 13 m), *Bandstand*, *Hedge maze*, *Roman amphitheatre*, *Proscenium*. Nenhuma imagem foi copiada.

# A 2ª parte: mais oito lugares (31/12/2026)

Entram no mesmo jeito dos seis: um clique, um Ctrl+Z, três tamanhos, cor, entrada, gente, nome e semente.

## Os lugares da 2ª parte

| Lugar | Pequeno, médio e grande (casas) | O que não pode faltar | O que se mexe ou muda |
|---|---|---|---|
| Mirante com torre do relógio | 14 x 13, 25 x 22, 33 x 29 | plataforma alta com mureta, escada, torre com mostrador, lunetas na beira | os ponteiros vão até a hora da cena; a bandeira tremula |
| Termas | 21 x 18, 30 x 24, 39 x 31 | salão redondo com cúpula, piscina de mosaico, vestiário, piscina de pedra ao ar livre | vapor na água; a cúpula some com a ficha dentro |
| Praia de lazer | 18 x 13, 33 x 22, 45 x 27 | beira do mar, guarda-sóis, quiosque, trampolim, quadra, píer, bote | fica sempre na beira do mar, virada para a água |
| Zoológico | 25 x 21, 38 x 30, 50 x 38 | recintos de forma e chão diferentes, abrigo em cada um, praça com fonte | os bichos andam devagar dentro do recinto |
| Museu | 22 x 20, 32 x 27, 43 x 34 | escadaria com colunas, saguão com o esqueleto, salões por assunto, vitrines, quadros | paredes e portas que se abrem |
| Feira noturna | 22 x 19, 33 x 26, 45 x 34 | ruas tortas, barracas, lanternas de um lado a outro, braseiros, palco | luzes, fogo e a música de festa |
| Estádio | 36 x 31, 43 x 36, 50 x 40 | campo, pista em volta, arquibancada nos quatro lados, torres de luz, placar | o texto do placar é do mestre |
| Pista de corrida de animais | 31 x 29, 39 x 33, 49 x 39 | pista oval, box de largada, linha de chegada, arquibancada, baias | os animais correm quando o mestre dá a largada |

## As peças da 2ª parte

| # | Peça (`id`) | Medida real | Na mesa (casas) | Versões | O que já existe parecido |
|---|---|---|---|---|---|
| 12 | Torre do relógio (`torreDoRelogio`) | base de 6 m; a de praça tem de 15 a 30 m de alto | 4 x 4 | de pedra, de tijolo, gasta | `posteComRelogio`, `torreDoSino` |
| 13 | Luneta de mirante (`lunetaDeMirante`) | 1,5 m | 1 x 1 | de latão, de moeda, coberta | `telescopio` |
| 14 | Piscina de termas (`piscinaDeTermas`) | 9 x 6 m | 6 x 4 | de mosaico, oval, de pedra natural | `chafariz` |
| 15 | Trampolim (`trampolim`) | tábua de 5 a 6 m por 0,5 a 2 m; plataformas de 1, 3 e 5 m | 2 x 5 | baixo, de torre, gasto | nada |
| 16 | Quadra de areia (`quadraDeAreia`) | a de vôlei tem 16 x 8 m; aqui 13,5 x 7,5 m | 9 x 5 | com rede, com traves, gasta | `campinho` |
| 17 | Quiosque de palha (`quiosqueDePalha`) | 4,5 m | 3 x 3 | de palha, listrado, fechado | `quiosque` |
| 18 | Bicho do zoológico (`bichoDoZoologico`) | leão de 2 m, elefante de 5 a 6 m, girafa de 4 m | 4 x 3 | leões, elefantes, girafas, pinguins, jabutis, flamingos | nada |
| 19 | Abrigo do bicho (`abrigoDoBicho`) | 4,5 x 3 m | 3 x 2 | toca de pedra, casinha, gruta de gelo | `casinhaDeCachorro` |
| 20 | Esqueleto gigante (`esqueletoGigante`) | o de pescoço comprido tem de 24 a 26 m; aqui a metade, para caber na sala | 8 x 4 | de pescoço comprido, de chifres, desmontado | `ossoGigante` |
| 21 | Vitrine de museu (`vitrineDeMuseu`) | 3 x 1,5 m | 2 x 1 | joias, elmos, vasos | `balcaoVitrine` |
| 22 | Barraca da feira (`barracaDaFeira`) | 4,5 x 3 m | 3 x 2 | de comida, de tecidos, de brinquedos | `barracaDeEspetinho` |
| 23 | Arco de lanternas (`arcoDeLanternas`) | vão de 9 m | 6 x 1 | redondas, compridas, estrelas | `varalDeLanternas` |
| 24 | Arquibancada longa (`arquibancadaLonga`) | degraus de 45 cm | 8 x 3,5 | madeira pintada, pedra clara, com almofadas | `arquibancadaDePedra` |
| 25 | Campo do estádio (`campoDoEstadio`) | o oficial tem 105 x 68 m; aqui um terço, na mesma proporção | 24 x 15 | gramado, de terra, gasto | `campinho` |
| 26 | Torre de luz (`torreDeLuz`) | mastro de 3 m de base | 2 x 2 | quatro refletores, em aro, apagada | `holofoteDeVigia` |
| 27 | Placar (`placarDoEstadio`) | 7,5 m | 5 x 1,5 | elétrico, de madeira, quebrado | nada |
| 28 | Corrida de animais (`corridaDeAnimais`) | pista de 39 x 21 m, com raias | 26 x 14 | cavalos, avestruzes, lagartos | nada |

Na 3/4 a piscina, a quadra, o campo, a pista, o bicho e a arquibancada longa ficam com o desenho de cima: são chão, ou quase.

## Decisões da 2ª parte

- O relógio marca a hora da luz da cena: 9 h de dia, 17 h de tarde e meia-noite de noite, ou a hora do calendário quando ele está ligado. O mestre pode parar o relógio numa hora.
- A corrida é por semente. O mestre escolhe quantos animais, as voltas, o tempo e, se quiser, o vencedor. A jogadora vê a corrida, e a página dela não recebe quem ganha.
- O recinto do zoológico e a mureta do mirante barram o passo e deixam ver.
- Na cidade, a praia só entra se houver mar. No arquipélago e na costeira, os lugares do meio e os do mar podem abrir um quarteirão, e as casas voltam quando o lugar sai.

## Referências da 2ª parte

Só para medida e para saber o que o lugar tem. Wikipédia em inglês, texto sob CC BY-SA 4.0, lida em 31/12/2026: *Clock tower*, *Széchenyi thermal bath*, *Beach volleyball* (a quadra de
16 x 8 m), *Diving platform* (as alturas e a plataforma de 6 x 2 m), *Zoo*, *Natural History Museum, London*, *Diplodocus* (24 a 26 m), *Football pitch* (105 x 68 m) e *Stadium*. Fotos aéreas
olhadas no Wikimedia Commons, sem copiar nenhuma: *Szecskacivertanlegi2.JPG*, a 3 e a 5 (CC BY-SA 3.0); *Aerial view of the Rosenaustadion beside the Wertachkanal in Augsburg (2017).jpg*
(CC BY-SA 4.0); *ChesterAerial.jpg* (OGL v1.0). O mirante, a feira noturna, a praia e o zoológico saíram da descrição e do conhecimento geral, sem foto.
