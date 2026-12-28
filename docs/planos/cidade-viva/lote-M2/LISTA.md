# Lote M2: loja, mercado e lanchonete (14 objetos: 10 novos e 4 que já existiam)

Lista escrita antes do desenho, em 28/12/2026, a partir de `docs/planos/cidade-viva/PARTE-3-CATALOGO-EPOCA-MODERNOS.md`
("(E) Os lotes modernos") e no molde dos lotes M7, M1, M8 e M9. Pedido do dono (17/12, 22:31): "quero fazer um de
investigação no ano atual".

## Regras do lote

- Tudo desenhado por código, visto de cima, no traço Meio-Termo (`docs/design/ESTILO-DO-RPG.md`): sem preto puro, contorno no
  tom escuro da própria cor, cor contida. Sem marca, sem logotipo, sem letra que se leia: rótulo, revista e cardápio são blocos e
  riscos.
- Todas são da época `moderno`. As de vender moram em **Loja e mercado**; as de comer, no grupo novo **Lanchonete e café**.
- 1 casa = 1 metro. O que é miúdo na vida sai maior na mesa, e nada fica abaixo de 0,4 casa.
- Nenhuma barra a passagem de fábrica, como os outros móveis de sala: o mestre liga na ficha.
- As quatro que já existem com a arte do estúdio não se redesenham: a busca passa a achá-las pelo nome desta lista.

## A lista

| # | Peça | Medida real | Na mesa (casas) | Versões (a 1ª é a de partida) | O que já existe parecido, e o que muda |
|---|---|---|---|---|---|
| 1 | Balcão com caixa (`balcaoComCaixa`) | medida nossa: bancada de 0,6 m de fundo; o caixa de mercado, com a esteira, tem 1 m | 2 x 0,6, estica no comprimento | registradora, gaveta aberta, com esteira (2,4 x 1), tampo livre | `balcao` é o de madeira de qualquer época; este tem a registradora |
| 2 | Gôndola | | | | **já existe**: `gondola`, `gondolaB` e `pontaDeGondola` |
| 3 | Geladeira de bebidas | | | | **já existe**: `geladeiraDePortaDeVidro`; ganha as palavras "refrigerante" e "cerveja" |
| 4 | Freezer horizontal (`freezerHorizontal`) | 1,36 a 1,68 x 0,61 a 0,69 m, 0,78 a 0,88 m de altura | 1,6 x 0,7 | sorvetes, tampa aberta, fechado, vazio | nada parecido |
| 5 | Carrinho de compras (`carrinhoDeCompras`) | 1,00 x 0,61 m, 1,03 m de altura (180 litros) | 1 x 0,6 | vazio, cheio, tombado (1,1 x 0,9), fileira (2,2 x 0,6) | nada parecido |
| 6 | Prateleira de loja (`prateleiraDeLoja`) | medida nossa: encostada na parede, 0,45 m de fundo | 2 x 0,45 | mercearia, revistas, vazia, revirada (2 x 0,9) | a gôndola tem dois lados e fica no meio; esta encosta na parede |
| 7 | Arara de roupas (`araraDeRoupas`) | 1,05 a 1,60 x 0,45 a 0,61 m, 1,55 a 1,80 m de altura | 1,5 x 0,6 | cheia, poucas peças, redonda (1,2 x 1,2), vazia | nada parecido |
| 8 | Provador (`provador`) | vão da cortina de 0,81 m ou mais; o tamanho da cabine é medida nossa | 1,2 x 1,2 | cortina aberta, cortina fechada, duplo (2,4 x 1,2) | `biombo` é o medieval |
| 9 | Vitrine de balcão | | | | **já existe**: `balcaoVitrine` e `balcaoVitrineB`; a busca passa a achar "vitrine de balcão" |
| 10 | Manequim de loja (`manequimDeLoja`) | medida nossa: altura de gente | 0,6 x 0,6 | de vestido, de terno, sem roupa, trio (1,8 x 0,7), tombado (1,6 x 0,6) | nada parecido |
| 11 | Banquinho de balcão | | | | **já existe**: `banquetaDeSoda` e `banquetaDeSodaMadeira`; ganham a palavra "banquinho" |
| 12 | Mesa de lanchonete (`mesaDeLanchonete`) | de encosto a encosto, 1,68 a 1,83 m; banco com 0,46 a 0,51 m de fundo e 0,46 m de altura; encosto até 0,91 a 1,07 m; mesa a 0,76 m | 2 x 1,3 | limpa, servida, com restos | `reservadoMedieval` é o de taverna; esta é a cabine de estofado, com os dois bancos |
| 13 | Máquina de café (`maquinaDeCafe`) | duas bocas: 0,55 a 0,82 x 0,50 a 0,59 m, 0,42 a 0,54 m de altura | 0,7 x 0,55 | profissional, de filtro, automática | nada parecido; fica em cima de mesa e balcão |
| 14 | Letreiro luminoso (`letreiroLuminoso`) | medida nossa: a caixa de luz de uma porta de loja | 2 x 0,5 | caixa, bandeira (0,9 x 0,9), quebrado | `letreiroDeNeon`, do Cassino, é de tubo e de noite; este é a caixa de acrílico da fachada |

## Como ficou (28/12/2026)

- As dez novas entraram em `client/src/lib/mobilia/doMovelDaArteNova/lojaEMercado.ts`, com 37 versões. As de comer moram no grupo
  novo Lanchonete e café, junto com a banqueta que já existia.
- **O letreiro** é uma peça nova, ao lado do de néon do Cassino, que não mudou. O texto cabe em uma ou duas linhas; aceso, a letra
  fica vermelha no acrílico claro. O quebrado não acende: o nome fica no pedaço que sobrou inteiro.
- **O arquivo do mapa não mudou de formato**: o texto e a luz usam o campo que o Cassino já tinha.
- **O Mobiliar** troca peças antigas pelas novas, sem pôr nenhuma a mais: a loja de conveniência ganhou o caixa, na versão de tampo
  livre, com a balança e o fatiador por cima; a loja de roupa
  moderna, o provador, a arara e o manequim; a lanchonete, o caixa, as banquetas altas e as cabines na parede. No medieval nada mudou.
- **A cabine da lanchonete** se ocupa pela ponta aberta: a pessoa entra por baixo e escorrega no banco. O Mobiliar deixa essa ponta livre.
- **O letreiro e o freezer esticados**: a luz e o nome vão de ponta a ponta com o desenho.
- Não entrou: abrir a gaveta ou a cortina com um clique da jogadora. São versões, e quem troca é o mestre.

## As opções

- **Letreiro**: o mestre escreve até 32 letras, e a jogadora lê. Vazio de fábrica. A luz liga e desliga, com força; apagado, o
  acrílico fica neutro.
- **Freezer**: a luz de dentro. **Máquina de café**: a luzinha. As duas com liga e desliga e força.

## Referências

Tudo é desenho nosso, por código. Das fontes saíram só medidas e o jeito das coisas: nenhuma imagem foi copiada, decalcada nem
guardada no repositório. As fotos foram abertas em 28/12/2026.

| Peça | O que a referência ensinou | Fonte e licença |
|---|---|---|
| Carrinho | visto de cima, a grade é uma malha de arame com a barra de empurrar atravessada numa ponta e o assento de criança colorido logo depois dela; a compra aparece inteira | foto "Full shopping cart (seen from above).jpg", Sander van der Wel, Wikimedia Commons (CC BY-SA 2.0): só o jeito |
| Carrinho | 1.000 x 610 x 1.035 mm | ficha de um carrinho de 180 litros em tymbia.com: só a medida |
| Freezer | os potes ficam em fileiras da mesma cor, várias bocas iguais lado a lado | foto "Ice cream displayed at a supermarket.jpg", Nielsoncaetanosalmeron, Wikimedia Commons (CC BY 4.0): só o jeito |
| Freezer | 1.510 x 694 x 880 mm; 1.435 x 610 x 838 mm; 1.675 x 680 x 825 mm | kelvinatorcommercial.com, zanduco.com e andico.com.au: só a medida |
| Mesa de lanchonete | dois bancos fundos de encosto alto e canto redondo, mesa de laminado com a beira de metal, e o porta-guardanapo com os molhos na ponta da parede | foto "Annette's Diner- Table.jpg", Coyote-mania, Wikimedia Commons (CC BY-SA 3.0): só o jeito |
| Mesa de lanchonete | as medidas do banco, do encosto e da mesa | guias em webstaurantstore.com, katom.com e superiorseating.com: só a medida |
| Arara | os ombros das peças ficam colados, e de cima o que se vê é a fileira de ganchos de metal | foto "Clothing Rack of Jeans.jpg", Peter Griffin, Wikimedia Commons (CC0): só o jeito |
| Arara | 105 x 45 x 155 cm; 120 x 50 x 180 cm; 160 x 61 x 168 cm | fichas em walmart.com, jysk.ca e sswbasics.com: só a medida |
| Máquina de café | a caixa larga com os copos empilhados em cima | foto "Mavam espresso machine at NOLA, Peckham, London (50660700708).jpg", Bex Walton, Wikimedia Commons (CC BY 2.0): só o jeito |
| Máquina de café | 816 x 500 x 504 mm; 546 x 521 x 508 mm; 759 x 589 x 536 mm | adexa.co.uk, majestycoffee.com e coffeemachinedepot.com: só a medida |
| Provador | o vão da cortina de 32 polegadas ou mais | lista de acessibilidade em webarchive.library.unt.edu ("Dressing Rooms"): só a medida |
| Provador, manequim, prateleira, registradora e letreiro vistos de cima | procurei em 28/12/2026 e não achei foto do alto com licença livre: a proporção é nossa | nenhuma |
