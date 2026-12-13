F4 etapa 3 pronta: lado "antes" (4f087afb4) medido, 3 piores escolhidas. Commit b55f6ca2c (25 `.base.json` em docs/desempenho/0.6.39/ e 3 roteiros), sem push. Não toquei em client/src. Disco: 12 GB.

**Medidas, mediana (p95) em ms. Mapas pelo número de paredes; n=5 rodadas, então o p95 das tarefas é a pior.**
| ação | maior tarefa | quadro p95 | observação |
|---|---|---|---|
| jogador entra, 442 | mestre 9954 (10276) | – | a tela do jogador não abriu em nenhuma das 5 rodadas |
| arrastar sala, 1321 | 1835 (2002) | 1651 | 1652 por passo |
| arrastar chão, 1321 / 124 | 1806 (2063) / 118 (157) | 1650 / 100 | |
| mestre arrasta ficha, 4 na mesa, 1321 / 442 / 240 | 460 (550) / 164 (209) / 0 | 417 / 133 / 17 | |
| arrastar sala, 442, sem jogador | 224 (251) | 200 | 195 por passo |
| passo de jogador, 1321 / 442 | 168 (199) / 75 (100) | 100 / 50 | última tela em 398 / 173 |
| abrir 1321 / 442 / 124 / 240 / 152 | 2147 / 376 / 205 / 179 / 173 | – | responde em 4228 / 2129 / 1561 / 1062 / 1396 |
| jogador entra, 1321 / 124 | mestre 1485 / 259 | – | tela dele responde em 2350 / 1234 |
| trocar de cena, 1321 | – | – | ida 729, volta 528 |
Boas: arrastar parede, câmera, objetos de perto (nenhuma tarefa longa).

**1ª: contorno do chão (trava a edição e derruba quem entra)**
- Causa (perfil): `buildFloorOutline` (lib/floorContour.ts:391) compara cada amostra do mapa com todas as peças. É 69% do arrasto de sala e 86% do de chão no 1321, pelo cone do guarda (pixi/drawNpcWatch.ts:118), e 27% do abrir.
- No 442 a primeira vista do jogador leva 14,2 s em Node, 11,2 s no contorno. O mestre para 10 s, o jogador desiste em 5 s (player/conexao/prazos.ts:22) e cai. No teste a volta foi recusada pelo servidor de mentira; no app real não testei.
- Com jogador na mesa do 442, cada passo de sala refaz o contorno: 5,0 s em Node.
- Conserto: peças por ladrilho, reaproveitando ladrilho que não mudou, e distância ao polígono guardada por célula. Arquivos: lib/floorContour, floorSdf, polygonSdf, floorBlocks, offFloor, chaoPintado, agua/comoChao (.ts), sem dono no PLANO.
- Ganho do protótipo em Node: 1321 1870 para 157; 442 5038 para 208 (sala) e 5017 para 561 (chão); 124 191 para 16. Estimativa na tela: passo de ~1650 para ~300.

**2ª: mestre arrasta ficha com 4 na mesa, 1321**
- Causa: o envio é 78% do tempo; `pointInPolygonInclusive` (lib/roomNesting.ts:75) sozinha é 33%, chamada por `ringEntersShape` (lib/nevoa/faseDaMemoria.ts:171). As 4 telas saem numa tarefa só (net/ponte/difusaoNaPonte.ts:212).
- Conserto: índice por faixa de altura no polígono e índice de tetos (faseDasParedesTetosEVisao.ts). Opcional, sem protótipo: uma tela por tarefa, como `mandarTelaAdiada` (:82).
- Ganho: recorte 379 para 96 (-75%). Estimativa na tela: 460 para ~190, menos ainda com a fatia.

**3ª: o mesmo no 442, por água e barranco**
- Causa: `recorteDaArea` (lib/agua/recorte.ts:148) 24%, `discoConhecido` (lib/penhasco.ts:329) 10%, `isPointExplored` (lib/exploration.ts:651) 10%.
- Conserto: células molhadas prontas por curva e recusa rápida por caixa. Arquivos: agua/recorte, agua/forma, penhasco, exploration e lib/nevoa.
- Ganho: recorte 147 para 53 (-64%). Estimativa na tela: 164 para ~75.

**Ordem:** a 1ª é a maior e a única que derruba gente; a 2ª e a 3ª se repetem a sessão inteira. Pelo número, a sala no 442 sem jogador (224) passa a 3ª (164); deixei em 4º porque é preparo com a mesa fechada. A causa dela é `celulasDoChaoPintado` (lib/chaoPintado.ts:101, 22%) e `pintarLinhas` (texturas/meioTermo/chaoNoMundo.ts:442, 23%). O protótipo não melhora isso; chaoPintado.ts pode ir junto da 1ª.

**Prova de que nada muda:** vista completa igual em 80/80 (5 mapas, 4 jogadores, 4 posições) com tudo junto; contorno igual em 385/385 chãos sorteados e 24/24 arrastos reais; mensagens do recorte iguais em 5 mapas. Falta rodar no navegador e virar teste no repo (conta antiga contra nova, semente fixa).

**Apostas que caíram:** o chão não pesa na pintura (4%), pesa na visão; o recorte não é só do 1321; o custo é anel contra desenho pintado, não contra parede; quem mais trava a mesa é o arrasto do mestre, não o passo do jogador.

**Atenção:**
- A 2ª e a 3ª tocam lib/nevoa e exploration.ts (F1). A F1 já mudou lib/nevoa depois do "antes": as linhas citadas de lá são de 4f087afb4, e convém medir também o HEAD antes do conserto, para separar os efeitos.
- Rodei algumas contas do protótipo fora da trava; os números finais da 1ª e as medidas no navegador foram por ela.
- Protótipos: C:\Users\gedasio.filho\AppData\Local\Temp\claude\s\788769819896\scratchpad\f4-velocidade\proto\ (montar.cjs, montar-chao.cjs, tudo-proto.cjs, igual-tudo.cjs). Pasta temporária: copie antes de reiniciar.
