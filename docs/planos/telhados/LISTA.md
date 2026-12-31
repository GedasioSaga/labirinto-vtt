# Telhados: as formas e as fotos de referência

As 16 formas de `client/src/regras/telhado/` e a foto que serviu de régua para cada uma, consultadas no Wikimedia Commons em 30/12/2026.
As fotos não entram no repositório: serviram só para olhar. O desenho do programa é feito por código.

| Forma | Foto | Autor | Licença | Vista | O que foi conferido no desenho |
|---|---|---|---|---|---|
| Quatro águas | [Oberehe, Kath. Kirche, Pfarrhaus 004x.jpg](https://commons.wikimedia.org/wiki/File:Oberehe,_Kath._Kirche,_Pfarrhaus_004x.jpg) | Wolkenkratzer | CC BY-SA 4.0 | aérea, inclinada | A casa à esquerda da igreja: quatro planos, espigões claros até o canto, a água virada para o sol bem mais clara. |
| Duas águas | [Appelhülsen, Haus Giesking -- 2014 -- 7360.jpg](https://commons.wikimedia.org/wiki/File:Appelh%C3%BClsen,_Haus_Giesking_--_2014_--_7360.jpg) | Dietmar Rabich | CC BY-SA 4.0 | aérea, inclinada | O galpão comprido: dois planos de tom diferente, cumeeira fina, a empena só aparece na ponta. |
| Uma água | [Haus mit Pultdach, 2022 Jánoshegy.jpg](https://commons.wikimedia.org/wiki/File:Haus_mit_Pultdach,_2022_J%C3%A1noshegy.jpg) | Globetrotter19 | CC BY-SA 3.0 | de lado | Um plano só, com a testeira alta aparecendo no lado de cima. |
| Mansarda | [04-2017. París-31.jpg](https://commons.wikimedia.org/wiki/File:04-2017._Par%C3%ADs-31.jpg) | Luis Miguel Bugallo Sánchez (Lmbuga) | CC BY-SA 4.0 | aérea, inclinada | A parte de cima quase plana e clara, a de baixo íngreme e escura, com as águas-furtadas em fila nela. |
| Celeiro | [Evangelisches Pfarrhaus Schwamb-Straße 54.JPG](https://commons.wikimedia.org/wiki/File:Evangelisches_Pfarrhaus_Schwamb-Stra%C3%9Fe_54.JPG) | Nixnubix | CC BY-SA 3.0 | de lado | A quebra no meio da água: em cima deitada, embaixo quase em pé. |
| Duplo em M | [Aerial view of the North Sands shipyard (16050245420).jpg](https://commons.wikimedia.org/wiki/File:Aerial_view_of_the_North_Sands_shipyard_(16050245420).jpg) | Tyne e Wear Archives e Museums | No restrictions | aérea | Galpões colados: cumeeiras paralelas e uma calha escura entre elas. |
| Borboleta | [Crest-Tour-Toit.jpg](https://commons.wikimedia.org/wiki/File:Crest-Tour-Toit.jpg) | Morburre | CC BY-SA 3.0 | de cima | As duas águas descem para o meio; o rincão é a linha mais escura. |
| Dentes de serra | [Dornbirn-Montfortstraße-Sawtooth roof-01ASD.jpg](https://commons.wikimedia.org/wiki/File:Dornbirn-Montfortstra%C3%9Fe-Sawtooth_roof-01ASD.jpg) | Asurnipal | CC BY-SA 4.0 | de lado | Dente deitado e longo de um lado, vidro em pé do outro, tudo repetido. |
| Terraço | [Kallikratia, Chalkidiki, Greece - View on city.jpg](https://commons.wikimedia.org/wiki/File:Kallikratia,_Chalkidiki,_Greece_-_View_on_city.jpg) | Ilya Schurov from Moscow, Russia | CC BY-SA 2.0 | do alto | Piso plano com mureta, caixa da escada, tanque e varal em cima. |
| Abóbada | [Loop Shopping Centre Exterior I.jpg](https://commons.wikimedia.org/wiki/File:Loop_Shopping_Centre_Exterior_I.jpg) | Ingolfson | Public domain | do alto | A chapa passa por cima inteira, sem cumeeira; o claro cai devagar para as bordas. |
| Pirâmide | [Zeltdach-gesamt-dachgeschossausbauhamburg.png](https://commons.wikimedia.org/wiki/File:Zeltdach-gesamt-dachgeschossausbauhamburg.png) | Steffen Baur | CC BY 4.0 | desenho, do alto | Quatro triângulos num ponto só. |
| Cone de torre | [Conical-roofed towers and white house, Malbork Castle, Pomeranian Voivodeship.jpg](https://commons.wikimedia.org/wiki/File:Conical-roofed_towers_and_white_house,_Malbork_Castle,_Pomeranian_Voivodeship.jpg) | Christian David | CC BY-SA 4.0 | de lado | Fiadas em anel, ponta com pináculo. As torres da foto têm faces; o cone liso segue a mesma leitura. |
| Pagode | [Litang4.jpg](https://commons.wikimedia.org/wiki/File:Litang4.jpg) | Antoine Taveneaux | CC BY-SA 3.0 | do alto | Dois andares de telhado, beiral que sobe nos cantos e pontas enfeitadas. |
| Cruzado | [Oberehe, Kath. Kirche, Pfarrhaus 004x.jpg](https://commons.wikimedia.org/wiki/File:Oberehe,_Kath._Kirche,_Pfarrhaus_004x.jpg) | Wolkenkratzer | CC BY-SA 4.0 | aérea, inclinada | A igreja: dois corpos em cruz, com quatro rincões escuros do cruzamento até a beira. |
| Octogonal | [Gazebo roof- Flickr - GeorgeTan.jpg](https://commons.wikimedia.org/wiki/File:Gazebo_roof-_Flickr_-_GeorgeTan.jpg) | GeorgeTan # 2...thanks for millionth support from Singapore | Public domain | do alto | Espigões com telha própria, uma cor por face. |
| Teto-jardim | [20080708 Chicago City Hall Green Roof.JPG](https://commons.wikimedia.org/wiki/File:20080708_Chicago_City_Hall_Green_Roof.JPG) | TonyTheTiger | CC BY-SA 3.0 | de cima | Canteiros de verde desigual, com borda de piso e a mureta em volta. |

Uma água, celeiro, dentes de serra e cone só tinham foto de lado com licença livre na busca; a pirâmide, um desenho.
Nessas cinco, a vista de cima saiu da geometria (a altura de cada ponto) e não de uma foto aérea.

## Onde cada coisa mora

- Geometria pura (altura, face, cumeeira, rincão, empena): `regras/telhado/montar.ts` e `regras/telhado/formas/`.
- O que cabe em cada sala e os materiais de cada forma: `regras/telhado/catalogo.ts`.
- Lugar das chaminés, águas-furtadas, claraboias, torrinha e coisas do terraço: `regras/telhado/enfeites.ts`.
- Pintura: `texturas/formasDoTelhado/`. Fumaça, cata-vento e janela acesa: `pixi/telhados/`.

## Para usar numa cidade (ainda não ligado)

`montarTelhado(pontos, escolha, grade, giro)` não depende de Sala: aceita o contorno de qualquer casa e responde, ponto a ponto, a altura,
a face e a emenda. Para uma cidade de milhares de casas, pinte uma vez por forma, material, tamanho arredondado e giro de 90 graus, e
reaproveite a imagem. Sem `telhado`, nada muda no caminho de hoje.
