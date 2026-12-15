# Peso da rotina de NPC (R0.3): a medida

Gerado de `medida.json` por `scripts/medir-desempenho.cjs` em 2026-12-14 23:48. Build de produção com a sonda.
Navegador: C:\Users\gedasio.filho\AppData\Local\ms-playwright\chromium-1243\chrome-win64\chrome.exe (153.0.8010.12); GPU: ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 6GB Laptop GPU (0x000025EC) Direct3D11 vs_5_0 ps_5_0, D3D11). **Nota:** as 6 páginas dividem a mesma máquina; o mestre de verdade roda no WebView2 do Tauri.

## Antes e depois (14/12/2026 20:39, o recorte do cone)

**O código medido.** `git rev-parse HEAD` = `1e7faf9bbf1fb612beab0ed57f7106ce0401b978`. O build saiu de uma cópia limpa desse commit (`git archive HEAD`, fora do repositório): o trabalho ainda não commitado de outro agente (a comporta) ficou de fora, porque o build de produção da árvore com ele não abria ("Cannot access 'CAMPO_DO_ATRIBUTO_DO_ATAQUE' before initialization"). O caso da rotina não tem água nem rio (`client/desempenho/mapaDaRotina.ts`), então a comporta não mexe nesta medida. O `git status --short` na hora da medida: `M` em `components/MenuDaSelecao.tsx`, `components/livro/FichaDoObjeto.tsx`, `lib/agua/recorte.ts`, `lib/agua/regra.ts`, `lib/doMobilia/catalogo.ts`, `lib/mapFile.ts`, `lib/nevoa/CLAUDE.md`, `lib/nevoa/faseDoPacote.ts`, `pixi/CLAUDE.md`, `pixi/agua/shaderDaAgua.ts`, `pixi/aguaDoMapa.shader.test.ts`, `pixi/aguaDoMapa.ts`, `pixi/canvas/desenho/renderersDoMapa.ts`, `player/CLAUDE.md`, `player/vista/redesenho.ts`, `stores/CLAUDE.md`, `stores/mapa/acoesDaCena.ts`, `stores/mapa/fatiaDaCena.ts`, `types/map.ts`, `types/mapa/chaoEAgua.ts`, `types/mapa/objetos.ts` (todos em `client/src/`); `??` em `client/e2e/prova-comporta.spec.ts`, `components/livro/ComportaDoObjetoFicha.tsx`, `lib/agua/comporta.ts` e `.test.ts`, `lib/agua/secaDoRio.ts` e `.test.ts`, `docs/design/comporta/`.

**O que custava os 33 ms.** Perfil de CPU do mestre (`LAB_ROTINA_PERFIL=1`), 2 cenas, 10 s logo depois do tiro, código de `f970149bd`:
1. A difusão da tela às jogadoras (`broadcastNow`): 3.255 ms em 10 s, p95 de 29 ms por vez. Ela sai logo depois do tique, no mesmo quadro.
2. Dentro dela, o recorte do cone de cada guarda pela visão de cada jogadora (`vidaParaJogador` → `coneCortado`): 1.266 ms, quase todo em `pointInRing`, que relia o anel de visão inteiro (milhares de vértices) a cada meia casa de cada raio. Depois do tiro, as fichas que foram ver ficam à vista de mais jogadoras, e a conta cresce (949 ms antes do tiro).
3. O resto da tela das jogadoras (`filterMapForPlayer`, 648 ms) e o React do mestre refeito a cada mudança do mapa (1.153 ms, o `App` inteiro), mais as mensagens dos robôs (1.210 ms).
O tique da vida sozinho foi 250 ms em 10 s (p95 de 9,5 ms com o perfil ligado): não era ele.

**O conserto** (`1e7faf9bb`): o recorte do cone e da gente pergunta "dentro do anel" por `dentroDoAnel` (`lib/faixasDoPoligono.ts`), a mesma resposta lendo só as arestas na altura do ponto. Com ele, depois do tiro: `vidaParaJogador` 176 ms em 10 s, difusão p95 de 13,5 ms. O degrau 3 da escada (recorte guardado, figurante a cada 400 ms) não foi preciso para o quadro.

| Medida | A 1 cena (bd5cb3894) | Agora 1 cena | A 2 cenas (bd5cb3894) | Agora 2 cenas |
|---|---|---|---|---|
| Mestre: quadro p95 / p99 (3 janelas) | 16,8 / 16,9-33,3 | 16,8 / 16,9 | 16,9-33,4 / 33,5-66,6 | 16,8 / 16,9-33,2 |
| Mestre no pico de 10 s: quadro p95 / p99 | - | 16,8 / 16,8 | 33,4 / 66 | 16,8 / 16,9 |
| Mestre: tarefas >= 50 ms por min; maior tarefa | 1-4 | 0-1; 76 ms (o tiro) | 6-37 | 0-1; 82 ms (o tiro) |
| Tique p95 / máx | 4,6-6,4 / 20 | 3,7-3,8 / 17,6 | 7,7-10,4 / 32,8 | 6,7-9,3 / 24,3 |
| Jogadoras: quadro p95 | 16,8 | 16,8 | 16,8 | 16,8 |
| Envio com vida, p95 gzip (pior jogadora) | 0,97-1,07 KB | 0,99 KB | 1,0-1,4 KB | 1,34 KB |
| Envios da vida no pior segundo (saída do mestre) | 6 | 5 | 5 | 5 |
| Porta até a jogadora, p95 | 92 ms | 112 ms | 84 ms | 69 ms |

- **Os 6 envios num segundo sumiram**: 5 no pior segundo, em toda janela e no pico, nos dois casos.
- **O que sobra acima de uma marca**: o tique de 2 cenas tem p95 de 9,3 ms (janela do tiro) e 8,5 ms (janela 3), acima dos 8 ms que disparam o Worker. O quadro não sente (p95 de 16,8 ms), mas a régua do R0.4 tem o tique ≤ 8 ms. O próximo passo é o degrau 3 no tique (figurante a cada 400 ms, deslizando); o Worker só depois, com o dono.
- O p99 de 33 ms numa janela de 2 cenas é 1% dos quadros; a meta é o p95.

## Degrau 3 no tique: a gente a cada 400 ms (A MEDIR)

Commitado depois da medida acima, sem medida ainda (a máquina estava ocupada com outra medida). A gente de fundo anda a cada 400 ms (`PASSO_DA_GENTE_MS`), e com 2 cenas cada tique leva a gente de uma só; as 30 fichas seguem a cada 200 ms. O desenho, igual no mestre e na jogadora (`pixi/gente/camadaDaGente.ts`), faz cada boneco deslizar no intervalo entre as duas últimas mudanças da gente, não entre dois tiques.
- **A medir:** a prova do andar, com o spec em `LAB_ROTINA_DESLIZE=antes` (HEAD sem o degrau) e `=depois`: a folha de 12 quadros de um figurante andando, antes e depois lado a lado, e o gráfico da posição a cada 0,1 s.
- **A medir:** a medida do código final, 1 e 2 cenas, 3 janelas de 60 s com o tiro. A meta do degrau é o tique de 2 cenas com p95 ≤ 8 ms.

## rotina-80-30-5: PASSOU

- Navegador headless (`LAB_DES_JANELA=1` abre com janela).
- Mesa: 1 cena(s) de 52x40 casas, 8 salas, 80 figurantes e 30 fichas com vida por cena, névoa por ficha e 6 luzes com ritmo; 5 jogadoras andando por robô (reação de ~250 ms, semente fixa).
- 3 janelas de 60 s; o tiro no pátio abre a 2ª, e os 10 s do pico saem à parte.
- Telas medidas: mestre 1920x1080 (dpr 1), zoom 0.3372 (casa de 21.6 px), 80 figurantes na tela ao começar; Ana 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar; Bia 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar. O zoom da jogadora é de prova, mais afastado que o jogo.
- Tique da vida no mestre: p95 por janela 3.8 ms, 3.8 ms, 3.7 ms; máximo 17.6 ms (p95 acima de 8 ms é o gatilho do Worker: abaixo).
- Porta aberta pelo mestre até a jogadora: p95 112 ms, máximo 123 ms (45 chegadas).
- Pico: ouviram o tiro 80 figurantes e 30 fichas (scene_rotina_a); a conta de quem ouviu levou 12.1 ms.

O p95 do quadro fica preso no vsync (16,7 ms); o p99 e as tarefas longas por minuto mostram os soluços. "Cones e avisos" é o pedaço do desenho da vida gasto nos cones, nas marcas e nas ondas; "marcas / ondas" é quantas chegaram e foram desenhadas desde a abertura da página.

| Trecho | Tela | fps | quadro p50 / p95 / p99 | maior tarefa | tarefas >= 50 ms (por min) | figurantes na tela (mín / média) | desenho da vida p95 / máx | cones e avisos p95 / máx | marcas / ondas |
|---|---|---|---|---|---|---|---|---|---|
| janela 1 | mestre | 59.9 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 80 / 80 | 0.2 ms / 1.6 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 1 | Ana | 60 | 16.7 ms / 16.8 ms / 16.8 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.6 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 1 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.3 ms | 0.1 ms / 0.3 ms | 0 / 0 |
| janela 2 | mestre | 59.8 | 16.7 ms / 16.8 ms / 16.9 ms | 76 ms | 1 (1) | 80 / 80 | 0.2 ms / 1.4 ms | 0.1 ms / 1.3 ms | 30 / 2 |
| janela 2 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.6 ms | 0.1 ms / 0.6 ms | 9 / 1 |
| janela 2 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.7 ms | 0.1 ms / 0.7 ms | 9 / 1 |
| janela 3 | mestre | 59.7 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 80 / 80 | 0.2 ms / 0.2 ms | 0.1 ms / 0.2 ms | 30 / 2 |
| janela 3 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.2 ms | 9 / 1 |
| janela 3 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.3 ms | 0.1 ms / 0.2 ms | 9 / 1 |
| pico 10 s | mestre | 59.7 | 16.7 ms / 16.8 ms / 16.8 ms | 76 ms | 1 (6) | - | 0.2 ms / 0.9 ms | 0.1 ms / 0.9 ms | 30 / 2 |
| pico 10 s | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | - | 0.1 ms / 0.6 ms | 0.1 ms / 0.6 ms | 9 / 1 |
| pico 10 s | Bia | 60 | 16.7 ms / 16.8 ms / 16.8 ms | 0 ms | 0 (0) | - | 0.1 ms / 0.7 ms | 0.1 ms / 0.7 ms | 9 / 1 |

Envios: o "envio com vida" é a mensagem inteira que leva o campo `vida` (a meta de 1,5 KB é sobre ela); "só a vida" é o campo sozinho. "Na chegada" conta no repasse da LAN de mentira (relógio do Node); "na saída" conta no carimbo do mestre (`Date.now()` quando a mensagem sai), que é a meta. "Partes nos maiores" são os campos que mais pesam nos 5% maiores envios com vida (JSON cru).

| Trecho | Jogadora | cena | envios com vida no pior segundo (chegada / saída) | segundos acima de 5 (saída) | envios (todos) no pior segundo | envio com vida, gzip médio / p95 / máx | só a vida, gzip p95 | maior envio (gzip) | partes nos maiores | figurantes novos por segundo |
|---|---|---|---|---|---|---|---|---|---|---|
| janela 1 | Ana | scene_rotina_a | 5 / 5 | 0 | 23 | 0.93 KB / 0.99 KB / 1.82 KB | 0.80 KB | 1.82 KB | vision 2.4 KB, vida 1.7 KB, map.tokens 0.3 KB | - |
| janela 1 | Bia | scene_rotina_a | 5 / 5 | 0 | 23 | 0.92 KB / 0.97 KB / 1.61 KB | 0.80 KB | 1.61 KB | vida 1.8 KB, vision 0.8 KB, map.tokens 0.3 KB | - |
| janela 1 | Caio | scene_rotina_a | 5 / 5 | 0 | 23 | 0.93 KB / 0.98 KB / 1.64 KB | 0.80 KB | 1.64 KB | vida 1.8 KB, vision 1.3 KB, map.tokens 0.3 KB | - |
| janela 1 | Duda | scene_rotina_a | 5 / 5 | 0 | 15 | 0.24 KB / 0.27 KB / 0.63 KB | 0.17 KB | 0.63 KB | vision 1.6 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 1 | Eva | scene_rotina_a | 5 / 5 | 0 | 16 | 0.25 KB / 0.57 KB / 0.65 KB | 0.17 KB | 0.65 KB | vision 2.2 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 2 | Ana | scene_rotina_a | 5 / 5 | 0 | 21 | 0.90 KB / 0.96 KB / 1.52 KB | 0.77 KB | 1.52 KB | vida 1.8 KB, vision 1.5 KB, map.tokens 0.3 KB | - |
| janela 2 | Bia | scene_rotina_a | 5 / 5 | 0 | 22 | 0.90 KB / 0.96 KB / 1.52 KB | 0.78 KB | 1.52 KB | vida 1.8 KB, vision 1.2 KB, map.tokens 0.3 KB | - |
| janela 2 | Caio | scene_rotina_a | 5 / 5 | 0 | 21 | 0.91 KB / 0.97 KB / 1.63 KB | 0.78 KB | 1.63 KB | vision 2.0 KB, vida 1.8 KB, map.tokens 0.3 KB | - |
| janela 2 | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.24 KB / 0.28 KB / 0.63 KB | 0.16 KB | 0.63 KB | vision 2.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 2 | Eva | scene_rotina_a | 5 / 5 | 0 | 14 | 0.25 KB / 0.28 KB / 0.65 KB | 0.17 KB | 0.65 KB | vision 1.4 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 3 | Ana | scene_rotina_a | 5 / 5 | 0 | 22 | 0.91 KB / 0.97 KB / 1.45 KB | 0.79 KB | 1.45 KB | vision 2.2 KB, vida 1.7 KB, map.tokens 0.3 KB | - |
| janela 3 | Bia | scene_rotina_a | 5 / 5 | 0 | 22 | 0.90 KB / 0.96 KB / 1.44 KB | 0.79 KB | 1.44 KB | vida 1.7 KB, vision 1.0 KB, map.tokens 0.3 KB | - |
| janela 3 | Caio | scene_rotina_a | 5 / 5 | 0 | 21 | 0.90 KB / 0.96 KB / 1.42 KB | 0.79 KB | 1.42 KB | vida 1.7 KB, vision 1.3 KB, map.tokens 0.3 KB | - |
| janela 3 | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.24 KB / 0.28 KB / 0.63 KB | 0.17 KB | 0.63 KB | vision 1.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 3 | Eva | scene_rotina_a | 5 / 5 | 0 | 14 | 0.25 KB / 0.29 KB / 0.61 KB | 0.17 KB | 0.61 KB | vision 1.5 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| pico 10 s | Ana | scene_rotina_a | 5 / 5 | 0 | 19 | 0.87 KB / 0.91 KB / 1.43 KB | 0.77 KB | 1.43 KB | vida 2.2 KB, vision 0.9 KB, map.tokens 0.3 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Bia | scene_rotina_a | 5 / 5 | 0 | 21 | 0.87 KB / 0.91 KB / 1.36 KB | 0.77 KB | 1.36 KB | vida 2.1 KB, vision 0.8 KB, map.tokens 0.3 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Caio | scene_rotina_a | 5 / 5 | 0 | 20 | 0.88 KB / 0.94 KB / 1.38 KB | 0.77 KB | 1.38 KB | vida 2.2 KB, vision 1.7 KB, map.tokens 0.2 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.26 KB / 0.27 KB / 0.63 KB | 0.17 KB | 0.63 KB | vision 1.0 KB, vida 0.3 KB, map.tokens 0.1 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Eva | scene_rotina_a | 5 / 5 | 0 | 14 | 0.25 KB / 0.26 KB / 0.60 KB | 0.15 KB | 0.60 KB | vision 1.1 KB, vida 0.2 KB, map.tokens 0.1 KB | 0 0 0 0 0 0 0 0 0 0 |

| Trecho | tique p95 / máx | cones p95 / máx |
|---|---|---|
| janela 1 | 3.8 ms / 6.9 ms | 0.6 ms / 1.6 ms |
| janela 2 | 3.8 ms / 17.6 ms | 0.6 ms / 2.6 ms |
| janela 3 | 3.7 ms / 5.1 ms | 0.6 ms / 1.7 ms |
| pico 10 s | 3.9 ms / 17.6 ms | 0.6 ms / 2.6 ms |

Atraso do repasse (chegada no Node menos saída no mestre, envios com vida): Ana p50 0 ms / p95 3 ms / máx 60 ms (949 saídas, 949 chegadas); Bia p50 3 ms / p95 7 ms / máx 65 ms (940 saídas, 940 chegadas); Caio p50 5 ms / p95 12 ms / máx 69 ms (928 saídas, 928 chegadas); Duda p50 7 ms / p95 17 ms / máx 74 ms (757 saídas, 757 chegadas); Eva p50 8 ms / p95 21 ms / máx 79 ms (629 saídas, 629 chegadas).

**Metas**

- PASSA: janela 1 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 mestre: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Ana: envio da vida p95 <= 1536 B (gzip) (1010)
- PASSA: janela 1 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Bia: envio da vida p95 <= 1536 B (gzip) (995)
- PASSA: janela 1 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Caio: envio da vida p95 <= 1536 B (gzip) (1008)
- PASSA: janela 1 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Duda: envio da vida p95 <= 1536 B (gzip) (281)
- PASSA: janela 1 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Eva: envio da vida p95 <= 1536 B (gzip) (582)
- PASSA: janela 2 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 mestre: nenhuma tarefa >= 200 ms (76)
- PASSA: janela 2 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Ana: envio da vida p95 <= 1536 B (gzip) (979)
- PASSA: janela 2 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Bia: envio da vida p95 <= 1536 B (gzip) (985)
- PASSA: janela 2 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Caio: envio da vida p95 <= 1536 B (gzip) (997)
- PASSA: janela 2 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Duda: envio da vida p95 <= 1536 B (gzip) (283)
- PASSA: janela 2 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Eva: envio da vida p95 <= 1536 B (gzip) (282)
- PASSA: janela 3 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 mestre: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Ana: envio da vida p95 <= 1536 B (gzip) (993)
- PASSA: janela 3 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Bia: envio da vida p95 <= 1536 B (gzip) (983)
- PASSA: janela 3 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Caio: envio da vida p95 <= 1536 B (gzip) (985)
- PASSA: janela 3 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Duda: envio da vida p95 <= 1536 B (gzip) (285)
- PASSA: janela 3 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Eva: envio da vida p95 <= 1536 B (gzip) (300)
- PASSA: pico mestre: quadro p95 <= 17 ms (16.8)
- PASSA: pico mestre: nenhuma tarefa >= 200 ms (76)
- PASSA: pico Ana: quadro p95 <= 17 ms (16.8)
- PASSA: pico Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Bia: quadro p95 <= 17 ms (16.8)
- PASSA: pico Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Ana: envio da vida p95 <= 1536 B (gzip) (934)
- PASSA: pico Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Bia: envio da vida p95 <= 1536 B (gzip) (934)
- PASSA: pico Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Caio: envio da vida p95 <= 1536 B (gzip) (962)
- PASSA: pico Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Duda: envio da vida p95 <= 1536 B (gzip) (281)
- PASSA: pico Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Eva: envio da vida p95 <= 1536 B (gzip) (271)
- PASSA: porta aberta pelo mestre chega à jogadora p95 <= 250 ms (45 chegadas) (112)
- PASSA: janela 1 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 1 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)

Prints (depois de cada janela, do mestre e da 1ª jogadora medida): [rotina-80-30-5-janela-1-mestre.png](rotina-80-30-5-janela-1-mestre.png), [rotina-80-30-5-janela-1-ana.png](rotina-80-30-5-janela-1-ana.png), [rotina-80-30-5-janela-2-mestre.png](rotina-80-30-5-janela-2-mestre.png), [rotina-80-30-5-janela-2-ana.png](rotina-80-30-5-janela-2-ana.png), [rotina-80-30-5-janela-3-mestre.png](rotina-80-30-5-janela-3-mestre.png), [rotina-80-30-5-janela-3-ana.png](rotina-80-30-5-janela-3-ana.png).
Folha de contato do balanço ao andar: [folha-do-balanco.png](folha-do-balanco.png), zoom 2.04 (casa de 130.6 px), recortes em 0, 60, 136, 182, 240, 301, 368, 422, 482, 548, 600, 662 ms.

## rotina-80-30-5-2cenas: PASSOU

- Navegador headless (`LAB_DES_JANELA=1` abre com janela).
- Mesa: 2 cena(s) de 52x40 casas, 8 salas, 80 figurantes e 30 fichas com vida por cena, névoa por ficha e 6 luzes com ritmo; 5 jogadoras andando por robô (reação de ~250 ms, semente fixa).
- 3 janelas de 60 s; o tiro no pátio abre a 2ª, e os 10 s do pico saem à parte.
- Telas medidas: mestre 1920x1080 (dpr 1), zoom 0.3372 (casa de 21.6 px), 80 figurantes na tela ao começar; Ana 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar; Bia 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar. O zoom da jogadora é de prova, mais afastado que o jogo.
- Tique da vida no mestre: p95 por janela 6.7 ms, 9.3 ms, 8.5 ms; máximo 24.3 ms (p95 acima de 8 ms é o gatilho do Worker: PASSOU DO GATILHO).
- Porta aberta pelo mestre até a jogadora: p95 69 ms, máximo 76 ms (30 chegadas).
- Pico: ouviram o tiro 80 figurantes e 30 fichas (scene_rotina_a); 80 figurantes e 30 fichas (scene_rotina_b); a conta de quem ouviu levou 15.6 ms.

O p95 do quadro fica preso no vsync (16,7 ms); o p99 e as tarefas longas por minuto mostram os soluços. "Cones e avisos" é o pedaço do desenho da vida gasto nos cones, nas marcas e nas ondas; "marcas / ondas" é quantas chegaram e foram desenhadas desde a abertura da página.

| Trecho | Tela | fps | quadro p50 / p95 / p99 | maior tarefa | tarefas >= 50 ms (por min) | figurantes na tela (mín / média) | desenho da vida p95 / máx | cones e avisos p95 / máx | marcas / ondas |
|---|---|---|---|---|---|---|---|---|---|
| janela 1 | mestre | 59.7 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 80 / 80 | 0.2 ms / 0.2 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 1 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.3 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 1 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.3 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 2 | mestre | 59.2 | 16.7 ms / 16.8 ms / 17 ms | 82 ms | 1 (1) | 80 / 80 | 0.2 ms / 0.4 ms | 0.1 ms / 0.4 ms | 30 / 2 |
| janela 2 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.5 ms | 0.1 ms / 0.5 ms | 9 / 1 |
| janela 2 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.4 ms | 0.1 ms / 0.4 ms | 9 / 1 |
| janela 3 | mestre | 59.2 | 16.7 ms / 16.8 ms / 33.2 ms | 75 ms | 1 (1) | 80 / 80 | 0.2 ms / 0.4 ms | 0.1 ms / 0.2 ms | 30 / 2 |
| janela 3 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.2 ms | 9 / 1 |
| janela 3 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.2 ms | 9 / 1 |
| pico 10 s | mestre | 58.9 | 16.7 ms / 16.8 ms / 16.9 ms | 82 ms | 1 (6) | - | 0.3 ms / 0.4 ms | 0.2 ms / 0.4 ms | 30 / 2 |
| pico 10 s | Ana | 60 | 16.7 ms / 16.8 ms / 16.8 ms | 0 ms | 0 (0) | - | 0.2 ms / 0.5 ms | 0.1 ms / 0.5 ms | 9 / 1 |
| pico 10 s | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | - | 0.2 ms / 0.4 ms | 0.1 ms / 0.4 ms | 9 / 1 |

Envios: o "envio com vida" é a mensagem inteira que leva o campo `vida` (a meta de 1,5 KB é sobre ela); "só a vida" é o campo sozinho. "Na chegada" conta no repasse da LAN de mentira (relógio do Node); "na saída" conta no carimbo do mestre (`Date.now()` quando a mensagem sai), que é a meta. "Partes nos maiores" são os campos que mais pesam nos 5% maiores envios com vida (JSON cru).

| Trecho | Jogadora | cena | envios com vida no pior segundo (chegada / saída) | segundos acima de 5 (saída) | envios (todos) no pior segundo | envio com vida, gzip médio / p95 / máx | só a vida, gzip p95 | maior envio (gzip) | partes nos maiores | figurantes novos por segundo |
|---|---|---|---|---|---|---|---|---|---|---|
| janela 1 | Ana | scene_rotina_a | 5 / 5 | 0 | 20 | 0.90 KB / 0.96 KB / 1.42 KB | 0.77 KB | 1.42 KB | vida 1.7 KB, vision 1.5 KB, map.tokens 0.3 KB | - |
| janela 1 | Bia | scene_rotina_b | 5 / 5 | 0 | 15 | 0.90 KB / 0.95 KB / 1.40 KB | 0.76 KB | 1.40 KB | vision 2.4 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 1 | Caio | scene_rotina_a | 5 / 5 | 0 | 20 | 0.90 KB / 0.95 KB / 1.55 KB | 0.76 KB | 1.55 KB | vision 1.7 KB, vida 1.7 KB, map.tokens 0.3 KB | - |
| janela 1 | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.24 KB / 0.27 KB / 0.61 KB | 0.16 KB | 0.61 KB | vision 1.3 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 1 | Eva | scene_rotina_b | 5 / 5 | 0 | 14 | 0.25 KB / 0.28 KB / 0.67 KB | 0.16 KB | 0.67 KB | vision 1.3 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 2 | Ana | scene_rotina_a | 5 / 5 | 0 | 20 | 0.91 KB / 1.34 KB / 1.50 KB | 0.77 KB | 1.50 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.2 KB | - |
| janela 2 | Bia | scene_rotina_b | 5 / 5 | 0 | 14 | 0.90 KB / 1.26 KB / 1.53 KB | 0.78 KB | 1.53 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 2 | Caio | scene_rotina_a | 5 / 5 | 0 | 20 | 0.90 KB / 0.99 KB / 1.54 KB | 0.77 KB | 1.54 KB | vision 2.0 KB, vida 1.7 KB, map.tokens 0.2 KB | - |
| janela 2 | Duda | scene_rotina_a | 5 / 5 | 0 | 15 | 0.24 KB / 0.28 KB / 0.65 KB | 0.17 KB | 0.65 KB | vision 1.7 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 2 | Eva | scene_rotina_b | 5 / 5 | 0 | 16 | 0.25 KB / 0.56 KB / 0.64 KB | 0.18 KB | 0.64 KB | vision 2.2 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 3 | Ana | scene_rotina_a | 5 / 5 | 0 | 18 | 0.92 KB / 1.33 KB / 1.48 KB | 0.77 KB | 1.48 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 3 | Bia | scene_rotina_b | 5 / 5 | 0 | 15 | 0.91 KB / 0.97 KB / 1.42 KB | 0.78 KB | 1.42 KB | vision 2.3 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 3 | Caio | scene_rotina_a | 5 / 5 | 0 | 18 | 0.91 KB / 0.98 KB / 1.54 KB | 0.78 KB | 1.54 KB | vision 2.0 KB, vida 1.7 KB, map.tokens 0.3 KB | - |
| janela 3 | Duda | scene_rotina_a | 5 / 5 | 0 | 15 | 0.24 KB / 0.55 KB / 0.64 KB | 0.17 KB | 0.64 KB | vision 2.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 3 | Eva | scene_rotina_b | 5 / 5 | 0 | 14 | 0.24 KB / 0.27 KB / 0.65 KB | 0.16 KB | 0.65 KB | vision 1.3 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| pico 10 s | Ana | scene_rotina_a | 5 / 5 | 0 | 16 | 0.90 KB / 1.34 KB / 1.43 KB | 0.75 KB | 1.43 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.1 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Bia | scene_rotina_b | 5 / 5 | 0 | 14 | 0.87 KB / 0.93 KB / 1.53 KB | 0.75 KB | 1.53 KB | vision 2.6 KB, vida 1.8 KB, map.tokens 0.2 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Caio | scene_rotina_a | 5 / 5 | 0 | 17 | 0.87 KB / 0.93 KB / 1.39 KB | 0.75 KB | 1.39 KB | vida 2.0 KB, vision 1.7 KB, map.tokens 0.2 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.22 KB / 0.26 KB / 0.52 KB | 0.15 KB | 0.52 KB | vision 1.0 KB, vida 0.2 KB, map.tokens 0.1 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Eva | scene_rotina_b | 5 / 5 | 0 | 13 | 0.23 KB / 0.27 KB / 0.28 KB | 0.17 KB | 0.50 KB | vida 0.3 KB, map.tokens 0.1 KB | 0 0 0 0 0 0 0 0 0 0 |

| Trecho | tique p95 / máx | cones p95 / máx |
|---|---|---|
| janela 1 | 6.7 ms / 11.9 ms | 1.5 ms / 2.9 ms |
| janela 2 | 9.3 ms / 24.3 ms | 1.9 ms / 3.1 ms |
| janela 3 | 8.5 ms / 12.1 ms | 2 ms / 2.7 ms |
| pico 10 s | 9.8 ms / 24.3 ms | 2.2 ms / 3.1 ms |

Atraso do repasse (chegada no Node menos saída no mestre, envios com vida): Ana p50 0 ms / p95 3 ms / máx 69 ms (950 saídas, 950 chegadas); Bia p50 3 ms / p95 6 ms / máx 72 ms (940 saídas, 940 chegadas); Caio p50 5 ms / p95 10 ms / máx 75 ms (931 saídas, 931 chegadas); Duda p50 6 ms / p95 14 ms / máx 72 ms (731 saídas, 731 chegadas); Eva p50 8 ms / p95 16 ms / máx 77 ms (632 saídas, 632 chegadas).

**Metas**

- PASSA: janela 1 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 mestre: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Ana: envio da vida p95 <= 1536 B (gzip) (982)
- PASSA: janela 1 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Bia: envio da vida p95 <= 1536 B (gzip) (975)
- PASSA: janela 1 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Caio: envio da vida p95 <= 1536 B (gzip) (969)
- PASSA: janela 1 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Duda: envio da vida p95 <= 1536 B (gzip) (279)
- PASSA: janela 1 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Eva: envio da vida p95 <= 1536 B (gzip) (284)
- PASSA: janela 2 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 mestre: nenhuma tarefa >= 200 ms (82)
- PASSA: janela 2 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Ana: envio da vida p95 <= 1536 B (gzip) (1372)
- PASSA: janela 2 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Bia: envio da vida p95 <= 1536 B (gzip) (1293)
- PASSA: janela 2 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Caio: envio da vida p95 <= 1536 B (gzip) (1009)
- PASSA: janela 2 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Duda: envio da vida p95 <= 1536 B (gzip) (283)
- PASSA: janela 2 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Eva: envio da vida p95 <= 1536 B (gzip) (575)
- PASSA: janela 3 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 mestre: nenhuma tarefa >= 200 ms (75)
- PASSA: janela 3 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Ana: envio da vida p95 <= 1536 B (gzip) (1366)
- PASSA: janela 3 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Bia: envio da vida p95 <= 1536 B (gzip) (990)
- PASSA: janela 3 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Caio: envio da vida p95 <= 1536 B (gzip) (1000)
- PASSA: janela 3 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Duda: envio da vida p95 <= 1536 B (gzip) (568)
- PASSA: janela 3 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Eva: envio da vida p95 <= 1536 B (gzip) (278)
- PASSA: pico mestre: quadro p95 <= 17 ms (16.8)
- PASSA: pico mestre: nenhuma tarefa >= 200 ms (82)
- PASSA: pico Ana: quadro p95 <= 17 ms (16.8)
- PASSA: pico Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Bia: quadro p95 <= 17 ms (16.8)
- PASSA: pico Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Ana: envio da vida p95 <= 1536 B (gzip) (1371)
- PASSA: pico Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Bia: envio da vida p95 <= 1536 B (gzip) (956)
- PASSA: pico Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Caio: envio da vida p95 <= 1536 B (gzip) (948)
- PASSA: pico Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Duda: envio da vida p95 <= 1536 B (gzip) (263)
- PASSA: pico Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Eva: envio da vida p95 <= 1536 B (gzip) (279)
- PASSA: porta aberta pelo mestre chega à jogadora p95 <= 250 ms (30 chegadas) (69)
- PASSA: janela 1 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 1 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)

Prints (depois de cada janela, do mestre e da 1ª jogadora medida): [rotina-80-30-5-2cenas-janela-1-mestre.png](rotina-80-30-5-2cenas-janela-1-mestre.png), [rotina-80-30-5-2cenas-janela-1-ana.png](rotina-80-30-5-2cenas-janela-1-ana.png), [rotina-80-30-5-2cenas-janela-2-mestre.png](rotina-80-30-5-2cenas-janela-2-mestre.png), [rotina-80-30-5-2cenas-janela-2-ana.png](rotina-80-30-5-2cenas-janela-2-ana.png), [rotina-80-30-5-2cenas-janela-3-mestre.png](rotina-80-30-5-2cenas-janela-3-mestre.png), [rotina-80-30-5-2cenas-janela-3-ana.png](rotina-80-30-5-2cenas-janela-3-ana.png).

