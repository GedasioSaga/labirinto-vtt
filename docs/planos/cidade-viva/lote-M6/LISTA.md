# Lote M6: o laboratório de hoje (8 objetos)

Lista escrita antes do desenho, em 28/12/2026, a partir de `docs/planos/cidade-viva/PARTE-3-CATALOGO-EPOCA-MODERNOS.md`
("(E) Os lotes modernos") e no molde dos lotes M4 e M5. Pedido do dono (17/12, 22:31): "quero fazer um de investigação no ano
atual".

## Regras do lote

- Tudo desenhado por código, visto de cima, no traço Meio-Termo (`docs/design/ESTILO-DO-RPG.md`). Sem marca, sem logotipo e sem
  letra que se leia.
- Os sinais de perigo são nossos: a chama é uma chama solta, sem o losango nem o quadro do padrão.
- Todas são da época `moderno` e moram em **Perícia e laboratório**.
- 1 casa = 1 metro. O que é miúdo na vida sai maior na mesa, e nada fica abaixo de 0,4 casa.
- Nenhuma nasce barrando. A capela, a estante, a geladeira e o armário têm a altura de quem barra, para quando o mestre liga "Barra a
  passagem".

## A lista

| # | Peça | Medida real | Na mesa (casas) | Versões (a 1ª é a de partida) | O que já existe parecido, e o que muda |
|---|---|---|---|---|---|
| 1 | Microscópio (`microscopio`) | 20 x 40 cm, 39 a 43 cm de altura | 0,5 x 0,6, em cima da mesa | pronto, com tela (0,9 x 0,6), coberto | `mesaDeLaboratorio` tem um desenhado nela; este é solto e vai em qualquer mesa |
| 2 | Centrífuga (`centrifuga`) | 33 a 46 x 45 a 67 cm; a menor, 37 x 21 cm | 0,7 x 0,7, em cima da mesa | girando, aberta, fechada | nada parecido |
| 3 | Capela de exaustão (`capelaDeExaustao`) | 1,5 x 0,8 a 0,85 m, 2,3 m de altura, bancada a 85 cm | 1,6 x 0,9 | acesa, vidro fechado, derramada, apagada | nada parecido |
| 4 | Estante de reagentes (`estanteDeReagentes`) | 1,2 x 0,3 m, 1,8 m de altura | 1,4 x 0,5 | cheia, pela metade, revirada (1,4 x 1), vazia | `prateleiraDeFrascos` é a de madeira do alquimista |
| 5 | Geladeira de amostras (`geladeiraDeAmostras`) | 60 a 65 x 60 a 72 cm, 1,9 m de altura | 0,8 x 0,8 | fechada, aberta (0,8 x 1,4), arrombada | `geladeira` é a da cozinha |
| 6 | Mesa de luz (`mesaDeLuz`) | tampo aceso de 86 x 62 cm a 83 cm do chão; a grande, 1,07 x 0,99 m | 1,2 x 0,8 | com negativos, limpa, apagada | nada parecido |
| 7 | Armário de inflamáveis (`armarioDeInflamaveis`) | 109 x 46 cm, 1,1 a 1,65 m de altura | 1,1 x 0,5 | fechado, aberto (1,1 x 1), chamuscado | `armarioDeRemedios` é o branco de vidro |
| 8 | Lava-olhos (`lavaOlhos`) | cuba de 29 a 30 cm, pé de 91 a 97 cm; com chuveiro, 2,4 m de altura | 0,6 x 0,6 | de pedestal, com chuveiro (0,9 x 0,9), na parede | nada parecido |

## Como ficou (28/12/2026)

- As oito são novas e entraram em `client/src/lib/mobilia/doMovelDaArteNova/laboratorio.ts`, com 26 versões. Perícia e laboratório passa de
  13 para 21 peças no painel.
- **A luz da mesa e a da capela** clareiam pouco o mapa: 1,5 e 2 casas. A mesma chave apaga o brilho da peça e a luz no mapa.
- **A centrífuga** gira pelo mesmo motor do ventilador. Mudar a velocidade não faz mais nada pular, e desligada ela para onde está.
- **O arquivo do mapa não mudou de formato**: chave, força e velocidade usam o campo que o Cassino já tinha.

## As opções

- **Centrífuga girando**: o rotor gira por trás da tampa de vidro, com liga e desliga e velocidade.
- **Mesa de luz** e **Capela de exaustão**: a luz acende e ilumina de leve o mapa em volta. A mesma chave apaga os dois, e a força vale
  para os dois.

## Referências

Tudo é desenho nosso, por código. Das fontes saíram só medidas e o jeito das coisas: nenhuma imagem foi copiada, decalcada nem
guardada no repositório. As fotos foram abertas em 28/12/2026.

| Peça | O que a referência ensinou | Fonte e licença |
|---|---|---|
| Centrífuga, vista do alto | a cuba redonda de aço dentro da caixa quadrada, com o rotor preto no fundo e os copos em roda | foto "Centrifugeuse (Ifremer 00519-63112 - 4688).jpg", Stephane Lesbats, Wikimedia Commons (CC BY 4.0): só o jeito |
| Centrífuga, vista do alto | a tampa redonda transparente virada para trás na dobradiça e os furos dos tubos em volta do cone | foto "Laboratory Microcentrifuge 01.jpg", Gannu03, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Centrífuga | 32 x 46 x 67, 24 x 32,5 x 45 e 29,5 x 36,6 x 21,1 cm | thermofisher.com e wardsci.com: só a medida |
| Capela de exaustão | a vidraria presa em hastes no fundo e os aparelhos em fila na bancada | foto "Fume hood MB.jpg", Miha Bukleski, Wikimedia Commons (CC BY 4.0): só o jeito |
| Capela de exaustão | o corpo de aço com o capô saindo na frente e o duto no alto | foto "Biological Safety Cabinet (Class II, Type A2) Side view.jpg", Ca.garcia.s, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Capela de exaustão | 1500 x 800 a 850 x 2320 a 2350 mm, bancada a 850 mm | labdex.com, gibthai.com, labtron.com e thermofisher.com: só a medida |
| Mesa de luz, vista do alto | o tampo leitoso aceso com a moldura preta, as tiras de filme e os cromos de moldura | foto "2015 04 08 009 Analogfilme.jpg", Friedrich Haag, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Mesa de luz | 860 x 620 mm a 830 mm do chão; 106,7 x 99,1 x 76,2 cm | thebigorchard.com e bhphotovideo.com: só a medida |
| Armário de inflamáveis | a chapa amarela, a soleira alta e as latas em fila em prateleiras cinza | foto "FlammableCabinet ONG.jpg", Mreid41, Wikimedia Commons (CC0): só o jeito, sem as marcas |
| Armário de inflamáveis e estante | o frasco de solvente: vidro âmbar, tampa vermelha e rótulo branco | foto "Flammable cabinet black open.jpg", Reconrabbit, Wikimedia Commons (CC0): só o jeito |
| Armário de inflamáveis | 109 x 46 x 165 cm (45 galões) e x 112 cm (30 galões) | airgas.com, zoro.com e fishersci.com: só a medida |
| Lava-olhos na parede | o painel de aço com a pá de empurrar | foto "Emergency Eyewash and Shower.jpg", Mbrickn, Wikimedia Commons (CC BY 4.0): só o jeito |
| Lava-olhos | cuba de 29 a 30 cm, pé de 91 a 97 cm; com chuveiro, ducha de 25 cm a 2,39 m | globalindustrial.com, webstaurantstore.com e build.com: só a medida |
| Microscópio | 198 x 398 x 386 mm; com o terceiro tubo, 430 mm | evidentscientific.com: só a medida |
| Geladeira de amostras | 610 x 716 x 1886, 600 x 645 x 1960 e 650 x 600 x 1955 mm | phchd.com, medicalexpo.com e thermofisher.com: só a medida |
| Estante de reagentes | 1200 x 300 x 1800 mm | labomoderne.com: só a medida |
| Microscópio, capela, geladeira, estante e lava-olhos vistos do alto | procurei em 28/12/2026 e não achei foto do alto com licença livre: a vista de cima é proporção nossa | nenhuma |
