# Frostpunk: peças, paredes, chãos, seis lugares e um bairro

Lista de 31/12/2026, no molde de `docs/planos/dieselpunk/LISTA.md`. Pedido do dono (31/12): "vamos trabalhar nos outros punks [...] também seria
legal que desse para ver e entrar em certas estruturas e claro eu pudesse modificar e tal".

## Regras do lote

- Tudo desenhado por código, visto de cima, no traço Meio-Termo (`docs/design/ESTILO-DO-RPG.md`). Sem marca, sem símbolo e sem nome de lugar de
  obra nenhuma: placa e fachada saem lisas, ou com o texto que o mestre escreve.
- A cara: ferro escuro com ferrugem e rebite, neve nos cantos e nos telhados, gelo azul pendurado, cobre dos canos, madeira cinza, vidro embaçado
  com luz laranja por dentro e vapor grosso. Laranja no meio, azul frio na borda.
- Tudo é peça comum do mapa. O calor é um **efeito** da peça, com chave e alcance; a neve do telhado é uma **opção da Sala**.
- Cada parte da peça é um **Material** da ficha. Na parede, a cor do mestre é a faixa pintada.
- 1 casa = 1 metro. O que é miúdo na vida sai maior na mesa, e o que é enorme (o gerador, o silo) sai menor, na proporção entre as peças.
- Peça que já existia não ganha outra igual: ganha **versão**. A de partida continua igual, pixel por pixel.

## Peças novas

A medida real é a ordem de grandeza da peça de verdade, arredondada: serve para as proporções entre uma e outra.

| # | Peça | Medida real | Na mesa (casas) | Versões (a 1ª é a de partida) | O que já existe parecido, e o que muda |
|---|---|---|---|---|---|
| 1 | Gerador central (`geradorCentral`) | torre de caldeira de 20 a 40 m | 10 x 10 (8 a 12) | médio, baixo, alto, congelado, destruído | `caldeiraColossal` é uma caldeira só; este é a torre em anéis, com a fornalha que pulsa e o calor que derrete a neve |
| 2 | Torre de calor (`torreDeCalor`) | aquecedor de rua a vapor, 4 a 6 m | 3 x 3 | nova, gasta, congelada | nada parecido: esquenta em volta dela |
| 3 | Silo com faixa (`siloComFaixa`) | 8 a 12 m de diâmetro | 4,4 x 4,4 | novo, gasto, congelado, estourado | `siloDeGraos` é de tijolo ou liso; este é de chapa rebitada, com a faixa na cor do mestre |
| 4 | Tubo gigante (`tuboGigante`) | 2 a 3 m de diâmetro | 10 x 2,4, estica | inteiro, com gelo, vazando, rompido | `canoGrosso` é de uma casa; este passa por cima da rua, em pórticos |
| 5 | Portão de engrenagem (`portaoDeEngrenagem`) | 6 a 10 m de vão | 6 x 2,4 | fechado, aberto, congelado, arrombado | `portaoDaBase` é liso; abre e fecha pela mesma regra |
| 6 | Posto de carvão (`postoDeCarvao`) | baia de 6 a 8 m | 4 x 3 | cheio, vazio, soterrado | `pilhaDeMinerio` é só o monte |
| 7 | Serraria a vapor (`serrariaAVapor`) | 8 a 10 m | 5 x 3 | serrando, gasta, congelada | nada parecido: a serra circular gira |
| 8 | Trenó a vapor (`trenoAVapor`) | 5 x 2 m | 4 x 2 | novo, gasto, congelado | `treno` é puxado; este anda como veículo |
| 9 | Casa de lata (`casaDeLata`) | abrigo de 4 a 6 m | 4 x 4 | nova, gasta, soterrada, destruída | a casa de cenário, sem dentro; a de entrar é a Sala |
| 10 | Panelão do refeitório (`panelaoDoRefeitorio`) | fogão de campanha com três panelas | 3 x 1,8 | cheio, vazio, congelado | nada parecido |
| 11 | Sino de turno (`sinoDeTurno`) | 1 m, no cavalete | 2 x 1,4 | tocando, gasto, congelado | nada parecido: balança |
| 12 | Gelo pendurado (`geloPendurado`) | pingentes de 0,3 a 1 m | 3 x 0,7, estica | na beirada, na parede, grosso, quebrado | nada parecido |
| 13 | Autômato de quatro patas (`automatoDeQuatroPatas`) | 5 a 6 m | 4 x 3 | andando, parado, congelado, destruído | nada parecido: é só objeto, não ficha |

## Peças que já existiam e ganharam versão

| Peça | Versões novas |
|---|---|
| Pilha de minério (`pilhaDeMinerio`) | carvão com neve |
| Esteira de carga (`esteiraDeCarga`) | congelada |
| Estufa de vidro (`estufaDeVidro`) | com horta (6 x 4), congelada |
| Trenó (`treno`) | de caçadores |
| Balão de cesto (`balaoDeCesto`) | de exploração |
| Tenda militar (`tendaMilitar`) | com neve, enfermaria (faixa verde lisa) |
| Torre de vigia (`torreDeVigia`) | com neve, caída |
| Lampião (`lampiao`) | a gás com neve, a gás apagado |
| Carro batido (`carroBatido`) | soterrado |
| Estátua (`estatua`) | congelada |
| Árvore seca (`arvoreSeca`) | com gelo |
| Poste de alto-falantes (`posteDeAltoFalantes`) | com gelo |

Já serviam e só entraram na busca ou no grupo: Boneco de neve, Iglu, Caixote nevado, Caldeira colossal, Cano grosso; os carimbos de neve e de
gelo; os chãos Neve, Neve pisada, Neve rala e Gelo; a parede Pedra nevada.

## Chãos (seis cartões de duas formas e um de uma)

Neve pisada de rua (com fuligem, com marca de trenó), Gelo rachado (azul fundo, com neve soprada), Passarela com neve (deitada, em pé), Chapa
aquecida (quente, fria com gelo), Grelha com gelo (acesa, apagada), Terra congelada (lisa, com geada) e Neve derretida.

## Paredes (cinco, no fim do catálogo, com a faixa na cor do mestre)

Ferro com gelo, Madeira com neve no pé, Tijolo congelado, Vidro embaçado aceso e Muralha de gelo.

## Lugares onde se entra

Um clique põe o lugar inteiro no jeito dos Lugares prontos: parede que barra, porta que abre, telhado que some com a ficha dentro, máquinas
andando. Tudo é peça solta que o mestre move e troca.

| Lugar | O que tem | Medida real que serviu de base |
|---|---|---|
| Praça do gerador | o gerador no meio, casas de lata em anel, tubos para fora, sino e postes | vilas de mina em volta da casa de força, ruas de 4 a 6 m |
| Mina de carvão | casa do guincho e esteira em cima; galerias, veio e trilho no subsolo | galeria de 2 a 3 m, com escora a cada 1,5 m |
| Estufa e refeitório | estufa acesa com hortas, salão de mesas com o panelão, despensa | estufas de estação polar, canteiros de 1 a 1,2 m |
| Casa das caldeiras | salão de tijolo congelado com caldeiras, grelha e a sala de comando atrás do vidro; silos fora | caldeiras de 3 a 5 m, corredor de 2 m entre elas |
| Posto na nevasca | casa de rádio, enfermaria, trenós, balão e torre de vigia | cabanas de expedição polar, de 6 x 9 m |
| Portão da cidade | muralha de gelo grossa, portão de engrenagem, duas guaritas e duas torres de calor | portões de vão de 6 a 8 m |

E o **Bairro do gerador**, de dia ou de noite: a praça no fundo de uma cratera, com a neve subindo para a borda, tubos e passarelas.

## Fontes das medidas

Só medida e disposição, nenhuma imagem copiada:

- Historic American Engineering Record e Historic American Buildings Survey, Library of Congress (casas de caldeira, minas de carvão, silos e
  portões de fábrica): domínio público.
- Wikimedia Commons e Wikipédia, verbetes de estação polar, cabana de expedição, mina de carvão no Ártico, vila industrial do século 19, caldeira
  a vapor, serraria e trenó: texto CC BY-SA, usado só como referência de medida.
