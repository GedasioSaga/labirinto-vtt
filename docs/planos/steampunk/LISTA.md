# Céu steampunk, 1º lote: o maquinário (22 peças novas, 8 melhoradas, 4 chãos e 3 paredes)

Lista de 29/12/2026, no molde de `docs/planos/subsolo/LISTA.md`. Pedido do dono (29/12): "vou querer maquinarios, maquinas pesadas, canos,
engrenagens e todo tipo de coisas e varias versões". Os dirigíveis e as bases no céu são outros lotes.

## Regras do lote

- Tudo desenhado por código, visto de cima, no traço Meio-Termo (`docs/design/ESTILO-DO-RPG.md`). Sem marca, sem brasão e sem letra que se
  leia: o telégrafo de ordens fala por símbolo.
- As cores da casa: ferro quase preto, latão, cobre (e o cobre esverdeado), madeira escura, âmbar na janela e no fogo. Cada parte é um
  **Material** da ficha: o mestre troca o latão por cobre sem peça nova.
- 1 casa = 1 metro. O que é miúdo na vida sai maior na mesa, e nada fica abaixo de 0,9 casa.
- Todas são das duas épocas. Só a torre de resfriamento nasce barrando a passagem.
- O que se mexe ou acende tem chave, e força ou velocidade, na ficha. Sem mexer nela, a peça de antes fica como sempre foi.

## A lista

A medida real é a ordem de grandeza da peça de verdade, arredondada: serve para as proporções entre uma e outra.

| # | Peça | Medida real | Na mesa (casas) | Versões (a 1ª é a de partida) | O que já existe parecido, e o que muda |
|---|---|---|---|---|---|
| 1 | Caldeira de fornalha (`caldeiraDeFornalha`) | 3 a 4 m de comprido, 2 a 2,5 m de grossura | 4 x 2,4 | acesa, gasta, rachada | `caldeiraAVapor` é a pequena; `caldeiraColossal`, a do tamanho de uma sala |
| 2 | Motor a vapor (`motorAVapor`) | 3 a 5 m, volante de 1,5 a 2 m | 3,6 x 2 | girando, gasto, quebrado | nada parecido: volante, biela e cruzeta andam presos um no outro |
| 3 | Turbina (`turbinaAVapor`) | rotor de 2 m | 2,6 x 2,6 | girando, gasta, quebrada | `ventiladorGigante` é de vento |
| 4 | Gerador a vapor (`geradorDeCobre`) | 2 a 2,5 m | 2,4 x 1,8 | girando, gasto, queimado | `gerador` é o moderno; `dinamoGigante`, o de 6 casas |
| 5 | Compressor (`compressorDeAr`) | tanque de 2 m | 2,2 x 1,4 | ligado, gasto, furado | nada parecido |
| 6 | Prensa (`prensaAVapor`) | 1,8 x 1,8 m | 2 x 2 | girando, gasta, quebrada | nada parecido |
| 7 | Pistões em fila (`pistoesEmFila`) | quatro cilindros de 50 cm | 3 x 1,4 | batendo, gastos, travados | `bombaDePistao` tem um só |
| 8 | Tanque de vapor (`tanqueDeVapor`) | 3 m deitado, 1,5 m em pé | 3 x 1,4 ou 1,6 x 1,6 | deitado, em pé, gasto, furado | os tanques da indústria são de aço claro |
| 9 | Torre de resfriamento (`torreDeResfriamento`) | 5 a 6 m de lado, com ventilador no alto | 5 x 5 | nova, gasta, quebrada | nada parecido |
| 10 | Condensador (`condensador`) | casco de 3 m com o feixe de tubos dentro | 3 x 1,6 | novo, gasto, seco | nada parecido; a água dele brilha em azul |
| 11 | Mesa de comando (`mesaDeComando`) | 2,4 x 0,9 m | 2,4 x 1 | ligada, gasta, quebrada | `consoleDeControle` é o do rádio |
| 12 | Telégrafo de ordens (`telegrafoDeOrdens`) | coluna de 1,2 m, mostrador de 30 a 40 cm | 0,9 x 0,9 | parar, adiante, à ré, quebrado | `telegrafo` é o de mesa, de tecla |
| 13 | Bobina que faísca (`bobinaDeCobre`) | 1,5 m de base | 1,6 x 1,6 | ligada, gasta, queimada | `colunaDeDescarga` é a do laboratório |
| 14 | Para-raios (`paraRaios`) | haste de 2 a 3 m | 1 x 1 | de latão, com globo, torto | nada parecido |
| 15 | Holofote que gira (`holofoteGiratorio`) | espelho de 60 cm a 1,5 m | 1,4 x 1,4 | aceso, gasto, quebrado | o farol do mapa é a luz; este é a peça, com a luz dela |
| 16 | Relógio de engrenagens (`relogioDeEngrenagens`) | mostrador de 3 a 4 m | 4 x 4 | andando, gasto, parado | `mostradorDeRelogio` é o liso |
| 17 | Guindaste de corrente (`guindasteDeCorrente`) | braço de 3 m | 3 x 2 | livre, com carga, gasto, quebrado | os do porto e da obra são de 6 casas ou mais |
| 18 | Bancada de inventor (`bancadaDeInventor`) | 2,5 x 1 m | 2,6 x 1,2 | em uso, arrumada, revirada | nada parecido |
| 19 | Elevador de grade (`elevadorDeGrade`) | cabine de 1,8 a 2 m | 2 x 2 | fechado, aberto, caído | `elevadorDeMina` é de madeira e corda |
| 20 | Ventilador de chão (`ventiladorDeChao`) | boca de 2 m, sob grade | 2 x 2, no chão | girando, gasto, quebrado | a ficha anda por cima dele |
| 21 | Cano grosso (`canoGrosso`) | 60 a 80 cm de grossura | 1 x 1, e estica | reto, cotovelo, junção em T, cruz, com válvula, com registro, junta vazando, boca aberta | `tubulao` é o de aço, de 2 casas |
| 22 | Engrenagem de parede (`engrenagemDeParede`) | 1 a 6 m | 2 x 2 (de 1 a 6) | média, pequena, grande, gigante, conjunto de três, quebrada | `engrenagem` é a de chão |

As que já existiam e ganharam versão nova. A de partida de cada uma continua igual, pixel por pixel:

| Peça | Versões novas |
|---|---|
| Engrenagem (`engrenagem`) | pequena, grande, gigante e quebrada; a antiga "Simples" chama-se "Média" |
| Cano (`cano`) | cruz, com registro, junta vazando, boca aberta |
| Caldeira a vapor (`caldeiraAVapor`) | rachada |
| Bomba de pistão (`bombaDePistao`) | vazando |
| Fole (`fole`) | de fábrica, rasgado |
| Painel de válvulas (`painelDeValvulas`) | com manômetros, estourado |
| Respiro blindado (`respiroBlindado`) | soltando vapor (a grelha de vapor do pedido) |
| Chaminé industrial (`chamineIndustrial`) | de latão |
| Autômato (`automato`) | já tinha as três; só passou a ser das duas épocas |

**Chãos** (cada um com duas formas): Ferro rebitado (escuro, com friso de latão), Grade sobre o vão (vão escuro, com canos embaixo), Piso de
latão (engrenagens, losangos) e Madeira com friso de latão (deitada, em pé).

**Paredes**, no fim do catálogo: Ferro com friso de latão, Ferro com canos e Vitral de engrenagem.

## As opções

- **Gira** (ou "Bate", nos pistões): liga e desliga, velocidade de 25% a 300% e sentido. O vapor não anda ao contrário com a máquina.
- **Vapor, Fumaça, Faíscas, Fornalha acesa, Vidros acesos**: liga e desliga, e força de 10% a 100%. A fornalha, a janela e a faísca iluminam o
  mapa; desligadas, não iluminam, nem no mapa da jogadora, e a brasa, o vidro e a baforada do desenho saem apagados. A caldeira a vapor e a
  colossal, de antes, têm a mesma chave da fornalha.
- Com "reduzir animações" ligado no sistema, tudo fica parado, na pose de repouso.
- A jogadora vê a mesma coisa e não tem controle nenhum. Peça secreta continua não chegando a ela.
- O que o mestre mexeu mora em `Prop.efeitos` (formato 43). Sem mexer, nada entra no arquivo.

## Os canos e as engrenagens

- O cano grosso sai liso até a beira da casa, com a mesma cor em toda ponta: encostado em outro pela grade, não se vê a emenda. Ele estica
  sem engordar os anéis. O cano fino mantém o anel aparafusado de sempre.
- Todas as engrenagens têm o dente do mesmo tamanho (`client/src/regras/engrenagem/rodas.ts`), e a roda maior gira mais devagar na mesma
  medida. Duas de tamanhos diferentes encaixam.

## O que ficou para outro item

- **Engrenar na vizinha**: o botão que encosta uma roda na outra e acerta o sentido. A conta está pronta e em uso no desenho do conjunto de
  três (`engrenadaEm`): recebe a roda de referência, o rumo e os dentes, e devolve o lugar, o giro e o sentido.
- A casa de máquinas no Mobiliar.
- Na vista 3/4 a cabeça do holofote fica parada, e a luz dele no escuro para junto, no mesmo rumo.

## Referências

Tudo é desenho nosso, por código: nenhuma imagem foi copiada, decalcada nem guardada no repositório. Da Wikipédia em inglês (texto CC BY-SA 4.0,
lida em 29/12/2026) saiu só o jeito de funcionar.

| Peça | O que a referência ensinou | Verbete |
|---|---|---|
| Caldeira de fornalha | o casco cilíndrico deitado, com a fornalha numa ponta e o feixe de tubos finos por dentro | Scotch marine boiler |
| Telégrafo de ordens | o tambor com o botão no meio e a alavanca que corre pelas posições do mostrador | Engine order telegraph |
| Condensador | os tubos de água fria dentro do casco, por onde o vapor passa e vira água | Surface condenser |
| Engrenagens | rodas de tamanhos diferentes só encaixam com o mesmo módulo, isto é, com o dente do mesmo tamanho | Gear |
