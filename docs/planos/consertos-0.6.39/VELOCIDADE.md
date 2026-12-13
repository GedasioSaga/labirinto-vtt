LENTIDÃO NOS MAPAS REAIS: LEITURA E PLANO (13/12/2026). Só leitura: nada do repositório nem dos mapas foi alterado; nenhum teste, build, servidor, navegador ou tsc rodou. Nenhum número aqui é medida nova. "Conta" = operações contadas nos mapas; "antigo" = medida guardada no repositório; "palpite" = não medido.

APOSTAS PARA AS 3 PIORES (a medição decide)
1. Andar com ficha no mapa de 1.321 paredes com 4 jogadores: ~80 a 155 ms por passo só no teste das paredes (conta x custo por aresta do laboratório).
2. Contorno do chão: pesa ao arrastar o chão (mapas de 1.321 e 124 paredes) e ao abrir ou trocar de cena em mapa com chão grande. As 14 peças de chão dos 52 mapas são retângulos retos.
3. Abrir o mapa ou trocar de cena, mais a demora dos objetos para aparecer (mapas de 240 e 152 paredes).

1. O QUE PESA NOS MAPAS REAIS (52 mapas, grade de 64 px)
| paredes | casas | KB | portas | salas/tetos | objetos (tipos) | fichas | pinos | desenhos (pontos) | maior chão, casas | texturas/carimbos/barranco | visão |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1.321 | 100x100 | 1.474 | 76 | 96/85 | 130 (30) | 22 | 26 | 107 (7.283) | 103x76 (3 peças) | 144/645/1.070 | 25 casas |
| 515 | 200x200 | 1.143 | 18 | 16/0 | 118 (6) | 13 | 17 | 12 | não tem | 0/0/0 | padrão 700 px |
| 442 | 200x200 | 1.180 | 0 | 13/4 | 4 (2) | 2 | 8 | 153 (15.182) | 216x142, travado | 228/432/475 | 7 |
| 400 | 200x200 | 180 | 0 | 7/0 | 16 (2) | 0 | 3 | 2 | 46x19, travado | 2/0/0 | 20 |
| 308 | 80x80 | 312 | 0 | 2/0 | 11 (6) | 14 | 0 | 0 | não tem | 3/0/0 + neblina | 4 |
| 240 | 200x200 | 343 | 20 | 4/0 | 285 (73) | 9 | 4 | 0 | não tem | 37/145/0 | 6 |
- Zonas ocultas, luzes, linhas e marcadores: 0 nos 52 mapas. Todos estão no estilo Atual (Meio-Termo). Vista 3/4 só em 2 mapas (70 e 71 paredes).
- Fora dos 6, também pesam: 152 paredes (250x200, 326 objetos de 50 tipos), 145 (353 desenhos, 12.339 pontos, 23 fichas, visão de 50 casas), 124 (527 carimbos, chão de 100x68 destravado), 75 (200x200, dois chãos grandes travados).
- Peças caras usadas (antigo de 13/12, a 3x e em vista 3/4; a vista de cima não foi medida). Soma de 1 pintura por tipo: mapa 240 ~2,3 s (rodaDeTortura 225 ms, plataformaDeRitual 146, camaDeTrapos 116, gradeDeCorredor 100, pilar 91); mapa 152 ~2,0 s (torreDePedra 464 ms, 8 unidades; tonelDeAdega 106); mapa 1.321 ~1,4 s (campinho 258, sucataTambores 169, bote 156); mapa 515 ~0,1 s.

| Suspeito | Nos mapas dele? |
|---|---|
| Recorte quadrático do jogador | Só no de 1.321. Nos outros medidos a visão é curta: no pior deles (145 paredes), até ~4 ms por passada |
| Arrastar chão gigante | Sim em 1.321 e 124 (destravados). Em 442, 400, 75, 63 e 37 o chão está travado, não arrasta |
| Peças > 50 ms | Sim (240, 152, 1.321, 71, 70, 43), como demora para aparecer, não como travada |
| Chão Meio-Termo 13% a 27% mais lento | Vale para todos, mas compara com "desligado". O que o dono sente é o tempo de abrir |
| Nível da água | 1 mapa em 52. Prioridade baixa |
| Carga do app, 311 ms | Não depende do mapa. Medir à parte |
| 1.980 paredes; revelar 6 zonas ocultas | Só laboratório |

2. MEDIDORES QUE JÁ EXISTEM
- C:\dev\labirinto\scripts\medir-desempenho.cjs + C:\dev\labirinto\client\desempenho\mapa-grande.spec.ts: o principal. Aceita `--mapa-real <cópia>`, só lê o arquivo e usa um disco em memória. Build de produção com sonda; mede quadro p50/p95/p99, tarefas longas, CPU, bytes e as 15 funções mais quentes. Cobre abrir, câmera, zoom, ficha, sala aberta e tela do jogador.
  Lacunas: 1 jogador só; 1 cena só; exige 1 ficha (o mapa de 400 não roda); acrescenta 6 zonas ocultas e 1 ficha à cópia; não arrasta parede, sala nem chão; não troca de cena; 1 repetição por execução.
- Último número real guardado (28/10, mapa de 442, 1 jogador): abrir 2,1 a 3,0 s, maior tarefa 336 a 362 ms; mestre movendo ficha em 1440 com escala 1,5: 48,6 fps, p95 33 ms, longa de 115 ms. O mapa de 1.321 não aparece nas medidas guardadas.
- Projeto `desempenho` do vitest (C:\dev\labirinto\client\vitest.projetos.json): hostSession.custoCom7 mede 7 jogadores (teto de 100 ms por movimento), mas em mapa sintético. Não lê mapa real; precisa de roteiro novo.
- Specs da etapa `e2e-tempo` (camadas-desempenho, jornada-portao-fluidez, meio-termo-chao, meio-termo-tres-quartos...): mapas próprios. Servem de trava de regressão, não para o mapa dele.
- Ganchos no app: `window.__labSonda` (client\src\lib\sondaDeDesempenho.ts), marcas `relevo:*` (pixi\relevoRaster.ts:113) e `abertura:espera-da-gpu` (pixi\aberturaDoEditor.ts:51), `medidas.ultimoCampoMs` da água (pixi\aguaDoMapa.ts:539). `LAB_DES_FOTOS` compara fotos com 0 px de diferença.

3. PLANO DE MEDIÇÃO (depois da suíte, máquina parada, uma medida por vez)
Preparo: copiar com Copy-Item as pastas dos mapas 1.321, 442, 240 e 152 para %TEMP%\labirinto-desempenho\mapas\p1321 etc. e guardar o SHA256 dos originais antes e depois. Roteiros novos em C:\dev\labirinto\client\desempenho\ (fora de client/src), resultados em C:\dev\labirinto\docs\desempenho\*.json, identificados só pelo número de paredes.
Base: `node scripts/medir-desempenho.cjs --mapa-real <cópia>\map.json --so real-mt-1080`. Na 1ª vez faz o build; depois, `--sem-build`. Rodar 6 vezes e descartar a 1ª.
| # | Ação | Roteiro | Repetições | Guardar (mediana e p95) |
|---|---|---|---|---|
| 1 | Abrir o mapa | já existe (abrir_mestre), nos 4 mapas | 5 | interativo_ms, maior tarefa |
| 2 | Andar com ficha, 4 jogadores | estender o spec para 4 jogadores; `LAB_DES_F3_FICHA=jogador` | 5 x 10 passos | quadro p95, maior tarefa, ms por recorte |
| 3 | Arrastar parede e sala no 1.321 | novo | 5 x 20 passos | quadro p95, maior tarefa |
| 4 | Arrastar o chão no 1.321 e no 124 | novo | 5 x 10 passos | ms por passo |
| 5 | Trocar de cena, 1.321 e 152 | novo, com 2 cenas no disco de mentira | 5 ida e volta | clique até interativo, maior tarefa |
| 6 | Passar a câmera e zoom | já existe (pan-perto, pan-mapa-inteiro, zoom) | 5 | quadro p95, CPU ms/s |
| 7 | Abrir a tela do jogador | já existe (abrir_jogador) | 5 | snapshot_ms, maior tarefa |
| 8 | Objetos todos prontos (240 e 152); app até o menu | novo, curto | 5 | tempo até a fila esvaziar; ms de carga |
- Ajustar o harness: opção para não injetar zonas ocultas. Elas não existem nos mapas dele e mudam o recorte.
- Medida pura do recorte: roteiro de Node/vitest em client\desempenho que lê `LAB_DES_MAPA_REAL`, 20 posições x 50 repetições. Dá o ms por jogador sem ruído de tela e serve de prova de igualdade.
- Só mexer em código depois de ter a tabela. As 3 piores saem dela, não das apostas acima.

4. CAUSA, IDEIA, GANHO E RISCO
A) Recorte do jogador (mapa de 1.321)
- Causa: o anel de visão tem 64 + 6 pontos por parede ao alcance (client\src\lib\visibility.ts:80-96). Cada amostra de parede relê o anel inteiro (lib\floorContour.ts:57, lib\nevoa\caixas.ts:149), chamada em lib\nevoa\faseDaMemoria.ts:278-286. Roda 1 recorte por jogador (net\sessao\recorteNaSessao.ts:177).
- Conta: com 25 casas de visão, 508 paredes ao alcance na mediana das 22 fichas (719 na pior); 3.112 pontos no anel (4.378); 7,2 milhões de testes de aresta por passada (14,4). A 2,7 ns cada (tirado dos 48 e 187 ms de laboratório): 19 ms por jogador (39 na pior), 78 a 155 ms com 4. Não inclui objetos, 645 carimbos, desenhos, tetos e rede. Ressalvas: posições das fichas do mapa, não as dos jogadores; parede vista sai antes do fim da conta; parte dos recortes já é adiada, um por tarefa (net\sessao\difusaoNaSessao.ts:98-233), então a soma pode não virar uma travada só.
- Ideia: índice das arestas do anel por faixa de altura, com a mesma conta par-ímpar. Já há precedente em `amostrasNosAneis` (caixas.ts:160).
- Ganho: essa parte cairia de 19 para ~2 ms (palpite). No passo inteiro, 30% só sai se ela for pelo menos ~1/3 do recorte; o perfil dirá.
- Risco: desenho nenhum; regra baixo, se o teste de igualdade (com e sem índice) passar nos mapas copiados. Mexe em quem vê o quê: esse teste é obrigatório.
- A perfilar junto: paredes x 85 tetos (lib\nevoa\faseDasParedesTetosEVisao.ts:281-340), até ~406 mil testes de teto por passada.

B) Contorno do chão (arrastar, abrir, trocar de cena)
- Causa: todo chão, mesmo um retângulo simples, é amostrado em grade de até 4 milhões de pontos (lib\floorContour.ts:293-355). No arrasto, cada passo refaz o chão todo, a camada de cor da peça e o contorno da seleção (pixi\drawFloor.ts:236-271, :143, :169). Com sala aberta, a visão refaz mais um (lib\visibility.ts:196).
- Conta: no 1.321, cada passo custa 1,6 + 2,0 + 2,0 = ~5,6 milhões de amostras, ~0,6 s por passo (palpite, pela medida antiga de 1,3 s por passo). No 442, abrir custa 2,6 milhões de amostras; em 27/10 essa função somou 397 ms ao abrir, antes do cache atual.
- Ideia: caminho direto para chão feito só de retângulos retos, sem giro nem modificador (14 de 14 peças dele). Alternativa: durante o arrasto só deslocar o contorno pronto e recalcular ao soltar.
- Ganho: mais de 90% do contorno (palpite), nas três ações.
- Risco: o canto fica mais reto que o de hoje (diferença menor que 1 passo da grade, 2 a 7 px). Não dá 0 px nas fotos: o dono precisa aceitar, ou fica a alternativa do deslocamento. Começar só no desenho do editor, sem tocar no contorno que a visão usa.

C) Arrastar parede ou sala no 1.321 (suspeito novo, sem número)
- Causa: qualquer parede mexida repinta as 1.321 (pixi\shapesRedraw.ts:269, pixi\paredesDesenhadas.ts:395) e refaz a máscara da grade com 96 salas e 1.321 paredes (shapesRedraw.ts:184, pixi\canvas\desenho\gradeDoMapa.ts:138-148), a cada movimento do mouse.
- Ideia: durante o arrasto, repintar só as paredes que mudaram e refazer a máscara ao soltar. Ganho: só depois de medir. Risco: emenda e ordem de pintura entre paredes; conferir com fotos.

D) Objetos que demoram a aparecer (240, 152)
- Causa: fila de pintura em fatias de 8 ms, uma linha por vez (pixi\rasterDosMoveis.ts:805), então não trava. Com ~2,3 s de pintura a 8 ms por quadro, a fila levaria ~4,8 s no mapa 240 (palpite; de longe a imagem é menor e custa menos).
- Ideia: fatia maior enquanto ninguém mexe no mapa, ou guardar em disco as imagens prontas. Ganho: 8 para 12 ms por quadro = ~33% menos espera (conta). Risco: desenho nenhum na 1ª; a 2ª exige apagar o guardado a cada mudança de arte.

E) Nível da água: subir e descer não refaz o campo (pixi\aguaDoMapa.ts:558). As tarefas de 54 a 130 ms devem vir da 1ª montagem (palpite). Deixar para o fim.

Roteiros de leitura, refazíveis, em C:\Users\gedasio.filho\AppData\Local\Temp\claude\s\788769819896\scratchpad\ : peso-dos-mapas.cjs, conta-do-recorte.cjs, chao-detalhe.cjs.
