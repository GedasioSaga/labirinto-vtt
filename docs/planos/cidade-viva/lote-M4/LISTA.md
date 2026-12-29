# Lote M4: a casa de hoje (12 objetos)

Lista escrita antes do desenho, em 28/12/2026, a partir de `docs/planos/cidade-viva/PARTE-3-CATALOGO-EPOCA-MODERNOS.md`
("(E) Os lotes modernos") e no molde dos lotes M2 e M3. Pedido do dono (17/12, 22:31): "quero fazer um de investigação no ano
atual" e "até que da para melhorar essas categorias".

## Regras do lote

- Tudo desenhado por código, visto de cima, no traço Meio-Termo (`docs/design/ESTILO-DO-RPG.md`). Sem marca e sem logotipo: painel,
  revista e lombada são blocos e riscos.
- As novas são da época `moderno`. As que já existiam ficam com a época que têm.
- 1 casa = 1 metro. O que é miúdo na vida sai maior na mesa, e nada fica abaixo de 0,4 casa.
- Nenhuma barra a passagem de fábrica: são móveis de casa, e quem quer uma barreira liga na ficha.

## A lista

| # | Peça | Medida real | Na mesa (casas) | Versões (a 1ª é a de partida) | O que já existe parecido, e o que muda |
|---|---|---|---|---|---|
| 1 | Fogão a gás (`fogaoAGas`) | já existe | 0,8 x 0,7 | a de sempre | já é de hoje: ganha a boca acesa, desligada de fábrica |
| 2 | Micro-ondas (`microOndas`) | 44 x 34 x 26 cm (20 litros) | 0,55 x 0,45, mora em cima | fechado, aberto, ligado | nada parecido |
| 3 | Armário de cozinha (`armario`) | já existe | 1 x 0,5 | de madeira, de hoje, de hoje aberto | o nome já é esse: ganha a porta clara com o tampo de pedra |
| 4 | Cama box (`camaBox`) | casal: medida nossa | 2 x 2 | arrumada, desarrumada, só o colchão, baú aberto | `camaDeCasal` é a de madeira; esta não tem pé nem guarda |
| 5 | Cômoda (`comoda`) | já existe | a de sempre | a de sempre | já serve: só a busca |
| 6 | Ventilador de pé (`ventiladorDePe`) | base de 37 a 43 cm, 120 a 125 cm de altura, 40 cm de hélice | 0,6 x 0,6 | de pé, tombado (1,2 x 0,6) | nada parecido |
| 7 | Ar-condicionado (`arCondicionado`) | split de 75 a 90 x 20 cm, 28 a 30 cm de altura | 0,9 x 0,4 | split na parede, de janela (0,7 x 0,6), condensadora de fora | nada parecido |
| 8 | Luminária de chão (`luminariaDeChao`) | medida nossa | 0,5 x 0,5 | de cúpula, de arco (1,3 x 0,5), tripé (0,6 x 0,6) | `abajurDePe` é o antigo, de latão |
| 9 | Estante moderna (`estanteModerna`) | medida nossa: 2 m de nichos | 2 x 0,4 | com livros, com plantas, vazia, revirada (2 x 0,9) | `estanteDeLivros` é a de madeira cheia |
| 10 | Mesa de centro de vidro (`mesaDeCentroDeVidro`) | 99 a 132 cm para um sofá de 2 m | 1,2 x 0,6 | limpa, com revistas, quebrada (1,3 x 0,8) | `mesaDeCentro` é a de madeira |
| 11 | Sofá moderno (`sofaModerno`) | três lugares: 180 a 230 x 89 cm, 84 de altura | 2 x 0,9 | três lugares, dois lugares (1,6 x 0,9), com manta, rasgado | `sofa` é o antigo e `sofaDeCouro` o de escritório |
| 12 | Poltrona reclinável (`poltronaReclinavel`) | 84 a 91 x 89 a 99 cm; aberta, 140 cm | 0,9 x 0,9 | fechada, reclinada (0,9 x 1,4) | `poltrona` e `poltronaDeCouro` não reclinam |

## Como ficou (28/12/2026)

- As nove novas entraram em `client/src/lib/mobilia/doMovelDaArteNova/casaModerna.ts`, com 28 versões. O armário de cozinha ganhou
  duas; o fogão, a boca acesa; a cômoda, só a busca.
- **O painel ganhou o grupo Tapetes, luz e enfeites**, logo depois de Sala, que passaria do teto de 30 peças. A cadeira alta de bebê foi
  para Mesas e assentos, para o micro-ondas caber na Cozinha.
- **O arquivo do mapa não mudou de formato**: a luz, a força e a velocidade usam o campo que o Cassino já tinha.
- **A luminária não treme**: é lâmpada, não fogo. A mesma chave apaga o brilho dela e a luz no mapa.
- **O Mobiliar moderno** troca uma peça por outra, nunca soma: sofá, poltrona, cama de casal, estante, abajur, mesa de centro, armário e
  um cesto de vime que vira ventilador. Vale nas casas médias e ricas; a pobre e a sala vitoriana ficam como eram. O micro-ondas vai em
  cima do móvel da cozinha, um só. No medieval nada mudou.
- **A loja e a lanchonete de hoje** perderam barril, saco de grão, baú, cesto de vime, navio na garrafa e a segunda balança. No
  lugar do barril, a loja empilha caixas.

## As opções

- **Luminária de chão**: ilumina o mapa de verdade, com liga e desliga e força.
- **Fogão a gás**: a boca acesa, com liga e desliga e força. Nasce desligada, para o mapa antigo abrir igual.
- **Ventilador de pé**: a hélice girando, com liga e desliga e velocidade. Desligado, as pás ficam paradas à vista.
- **Micro-ondas ligado**: a janelinha acesa é do desenho, sem animação.

## Referências

Tudo é desenho nosso, por código. Das fontes saíram só medidas e o jeito das coisas: nenhuma imagem foi copiada, decalcada nem
guardada no repositório. As fotos foram abertas em 28/12/2026.

| Peça | O que a referência ensinou | Fonte e licença |
|---|---|---|
| Mesa de centro de vidro, vista do alto | o chão aparece verde-acinzentado pelo vidro, e a armação de ferro lê melhor que o tampo | foto "Glass Coffee Table 1 2016-05-21.jpg", FASTILY, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Mesa de centro de vidro | a beira grossa e esverdeada do vidro | foto "Glass coffee table.jpg", Sridhar Rao, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Mesa de centro de vidro | comprimento para um sofá de 2 m | castlery.com: só a medida |
| Poltrona reclinável | os dois braços gordos, o encosto de dois gomos e o apoio dos pés solto na frente | foto "Black Recliner.jpg", PayPalHelper, Wikimedia Commons (domínio público): só o jeito |
| Poltrona reclinável | 84 a 91 cm fechada; 140 cm aberta | castlery.com e wayfair.co.uk: só a medida |
| Sofá moderno | 180 a 230 cm de três lugares, 89 de fundo | bassettfurniture.com e wayfair.co.uk: só a medida |
| Ventilador de pé | a grade redonda de arames em volta de três pás, com o miolo no meio | foto "Standing Fan.jpg", Juliegwen, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Ventilador de pé | base de 37 cm; 42 x 124,5 cm; 43 x 46 x 119 cm | walmart.com, bestbuy.ca e homedepot.com: só a medida |
| Ar-condicionado | a caixa branca comprida com a boca de ar rente à beira de baixo | foto "Panasonic AIR CONDITIONER INDOOR UNIT CS-C10KJ2.jpg", Dinkun Chen, Wikimedia Commons (CC BY-SA 4.0): só o jeito, sem a marca |
| Ar-condicionado | 750 x 285 x 200, 802 x 295 x 200 e 895 x 285 x 210 mm | panasonic.com, teka.com e lg.com: só a medida |
| Micro-ondas | a porta escura à esquerda e o painel de teclas à direita | foto "Microwave Oven.jpg", Srini297, Wikimedia Commons (CC BY-SA 4.0): só o jeito, sem a marca |
| Micro-ondas | 439 x 340 x 258, 440 x 356 x 258 e 454 x 328 x 261 mm | currys.co.uk, beko.co.uk e lg.com: só a medida |
| Luminária de chão | a cúpula clara no alto de uma haste fina, com o pé redondo | foto "Floor lamp 1 2016-07-06.jpg", FASTILY, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Cama box, sofá e estante vistos do alto | procurei em 28/12/2026 e não achei foto do alto com licença livre: a proporção é nossa | nenhuma |
