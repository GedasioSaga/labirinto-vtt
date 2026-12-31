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
| Arena | 28 x 28 | muro redondo, quatro portões, arquibancada em anel, tribuna |

## Referências

Só para medida e para saber o que o lugar tem. Wikipédia em inglês, texto sob CC BY-SA 4.0, lida em 30/12/2026: *Ferris wheel*, *Carousel*, *Side friction roller coaster*,
*Pirate ship (ride)*, *Circus* (o anel de 42 pés, 13 m), *Bandstand*, *Hedge maze*, *Roman amphitheatre*, *Proscenium*. Nenhuma imagem foi copiada.

## O que ficou para outro item

Mirante, termas, zoológico, museu, feira noturna, praia de lazer, estádio e pista de corrida: cada um é um lugar inteiro, com planta própria.
