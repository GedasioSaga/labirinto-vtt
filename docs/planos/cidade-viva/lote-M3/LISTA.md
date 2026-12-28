# Lote M3: a rua de hoje (10 objetos)

Lista escrita antes do desenho, em 28/12/2026, a partir de `docs/planos/cidade-viva/PARTE-3-CATALOGO-EPOCA-MODERNOS.md`
("(E) Os lotes modernos") e no molde dos lotes M7, M1, M8 e M9. Pedido do dono (17/12, 22:31): "quero fazer um de
investigação no ano atual".

## Regras do lote

- Tudo desenhado por código, visto de cima, no traço Meio-Termo (`docs/design/ESTILO-DO-RPG.md`). Sem marca, sem logotipo de
  correio nem de empresa de lixo, sem letra que se leia: capa de revista e cardápio são blocos e riscos.
- Todas são da época `moderno` e moram em **Rua e calçada**.
- 1 casa = 1 metro. O que é miúdo na vida sai maior na mesa, e nada fica abaixo de 0,4 casa.
- Barram a passagem de fábrica só as três que uma pessoa não atravessa: a banca, o quiosque e o contêiner.

## A lista

| # | Peça | Medida real | Na mesa (casas) | Versões (a 1ª é a de partida) | O que já existe parecido, e o que muda |
|---|---|---|---|---|---|
| 1 | Banca de jornal (`bancaDeJornal`) | até 6 m de comprimento e 5 m de largura; a pequena é medida nossa | 3 x 2 | aberta, fechada | `barraca` é a de feira, de pano; esta é a caixa de metal com as revistas |
| 2 | Contêiner de lixo (`conteinerDeLixo`) | 1,37 x 1,07 a 1,12 m, 1,32 a 1,47 m de altura (1.100 litros) | 1,4 x 1,1 | fechado, cheio, tombado (1,8 x 1,4), fileira de três (4,4 x 1,1) | era uma versão da Lixeira de rua; vira peça própria |
| 3 | Poste de rede (`posteDeRede`) | cruzeta de concreto de 1,9 a 2 m; na mesa ela fica com 0,85 casa, a mesma do poste da Marinha | 1 x 1 | simples, com transformador, quebrado | `posteDeFio` é o baixo, da Marinha; o Fio esticado prende nos dois |
| 4 | Faixa de pedestre (`faixaDePedestre`) | listras de 0,3 a 0,4 m; a largura da travessia é medida nossa | 4,5 x 2, estica repetindo as listras | nova, gasta, com linha de retenção | nada parecido; é pintura no chão, a ficha anda por cima |
| 5 | Parquímetro (`parquimetro`) | medida nossa | 0,5 x 0,5 | clássico, digital, quebrado | nada parecido |
| 6 | Caixa de correio (`caixaDeCorreio`) | medida nossa: a de rua, de pé | 0,6 x 0,6 | de rua, abarrotada, arrombada | nada parecido |
| 7 | Fradinho (`fradinho`) | medida nossa: poste baixo de calçada | 0,4 x 0,4 | de ferro, de concreto, amassado, fileira de quatro (3 x 0,4) | nada parecido |
| 8 | Bicicletário (`bicicletario`) | arco de 0,61 m de largura e 0,89 a 0,91 m de altura, cano de 4,8 a 6 cm | 2 x 0,6 | vazio, com bicicletas (2,2 x 1,4), só a roda | as bicicletas são as do lote M8, na mesma escala |
| 9 | Quiosque de praça (`quiosqueDePraca`) | medida nossa | 2,4 x 2,4 | de lanche, de flores, fechado | `quiosque` é a banca redonda de madeira |
| 10 | Placa com nome de rua (`placaDeRua`) | medida nossa: a chapa cresce muito, para o nome se ler | 1,8 x 0,8 | no poste, na parede, torta | `placaDeTransito` é a de sinal |

## Como ficou (28/12/2026)

- As dez entraram em `client/src/lib/mobilia/doMovelDaArteNova/ruaModerna.ts`, no grupo Rua e calçada, com 31 versões.
- **A placa** pende do poste, e o nome gira junto com ela. Numa placa Oculta o nome não sai do programa do mestre.
- **O contêiner saiu da Lixeira de rua.** Quem já tem um no mapa continua com ele; no painel só aparece a peça nova.
- **O quiosque** chama-se Quiosque de praça, para não se confundir com o redondo de madeira. Ele e a banca contam como barraca: a
  gente da rua para ali, e quem atende fica atrás do balcão.
- **O poste de rede** fica igual nas duas vistas, como o da Marinha, para o fio encaixar nos isoladores em qualquer uma.
- Não entrou: ficha pendurada no fio nem poste que cai com um golpe.

## As opções

- **Placa**: o mestre escreve o nome da rua, até 32 letras, que quebra sozinho em duas linhas quando a letra ficaria miúda. A
  jogadora lê. Vazia de fábrica. O texto gira com a placa.
- **Parquímetro digital**: a luzinha, com liga e desliga e força.
- **Poste de rede**: o Fio esticado prende na cruzeta dele e vai junto quando o poste anda.

## Referências

Tudo é desenho nosso, por código. Das fontes saíram só medidas e o jeito das coisas: nenhuma imagem foi copiada, decalcada nem
guardada no repositório. As fotos foram abertas em 28/12/2026.

| Peça | O que a referência ensinou | Fonte e licença |
|---|---|---|
| Banca | a caixa de metal baixa e comprida, de uma cor só, com as capas viradas para a rua | foto "Banca de jornal na Avenida Paulista.jpg", Sturm, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Banca | as revistas em fileiras e o que fica pendurado na porta | foto "Banca de Jornal na Avenida Paulista em 2025.jpg", Boaventuravinicius, Wikimedia Commons (CC BY 4.0): só o jeito |
| Banca | comprimento e largura máximos | projeto de lei 532/2011, em saopaulo.sp.leg.br: só a medida |
| Contêiner | a tampa arredondada de outra cor, os nervos do corpo e as rodinhas nos cantos | foto "Crouch End Cricket Club waste container dumpsters in Haringey, London England.jpg", Acabashi, Wikimedia Commons (CC BY-SA 4.0): só o jeito, sem a marca |
| Contêiner | 1.370 x 1.115 x 1.470 mm | ficha de 1.100 litros em kaiserkraft.com: só a medida |
| Contêiner visto do alto | procurei em 28/12/2026 e não achei com licença livre | nenhuma |
| Poste | a cruzeta com os isoladores em pé e o transformador em cilindro, preso logo abaixo | foto "US utility pole - labeled.jpg", Chetvorno, Wikimedia Commons (CC0): só o jeito |
| Poste | cruzeta de 1,9 e de 2 m | projeto elétrico em goias.gov.br e norma da Enel em enel.com.br: só a medida |
| Faixa gasta | a tinta some no caminho das rodas e fica inteira na beira | fotos "Fading road crossing in Park View Road N17.jpg" (CC BY-SA 2.0) e "Now you see it - Endymion Road zebra crossing.jpg" (CC0), Alan Stanton, Wikimedia Commons: só o jeito |
| Parquímetro | a cabeça oval com o visor em cima, no alto de um cano fino | fotos "Parking meter 2.jpg" e "Parking meter 3.jpg", Kurt Kaiser, Wikimedia Commons (CC0): só o jeito |
| Parquímetro digital | o totem estreito de uma cor, com a tampa clara e a tela no alto | foto "Siemens Prisma 6 parking meter.jpg", Urbalazs, Wikimedia Commons (CC0): só o jeito, sem a marca |
| Bicicletário | os arcos de cano em fileira, soltos no chão | foto "Bicycle parking lot - panoramio.jpg", Laima Gūtmane, Wikimedia Commons (CC BY-SA 3.0): só o jeito |
| Bicicletário | arcos de 24 x 35 e 25,6 x 36 polegadas, cano de 1,9 a 2,4 | belson.com e um edital em bidnetdirect.com: só a medida |
| Placa | a chapa azul com a letra branca, o fio branco e a braçadeira no poste | foto "Placa da Rua Chile e Praça Thomé de Souza.jpg", Eduardo P, Wikimedia Commons (CC BY-SA 3.0): só o jeito |
| Quiosque, caixa de correio e fradinho vistos de cima | procurei em 28/12/2026 e não achei foto do alto com licença livre: a proporção é nossa | nenhuma |
