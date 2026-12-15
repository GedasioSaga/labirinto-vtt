# Peso da rotina de NPC (R0.3): a medida

Gerado de `medida-rotina-30-pocas.json` por `scripts/medir-desempenho.cjs` em 2026-12-15 09:05. Build de produção com a sonda.
Navegador: C:/Users/gedasio.filho/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe (153.0.8010.12); GPU: ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 6GB Laptop GPU (0x000025EC) Direct3D11 vs_5_0 ps_5_0, D3D11). **Nota:** as 6 páginas dividem a mesma máquina; o mestre de verdade roda no WebView2 do Tauri.

## rotina-80-30-5: REPROVOU

- Navegador headless (`LAB_DES_JANELA=1` abre com janela).
- Mesa: 1 cena(s) de 52x40 casas, 8 salas, 80 figurantes e 30 fichas com vida por cena, névoa por ficha, 6 luzes com ritmo e 30 poças de líquido; 5 jogadoras andando por robô (reação de ~250 ms, semente fixa).
- Poças desenhadas por tela (`data-pocas`; a jogadora só recebe as que conhece): ao começar mestre 30, Ana 18, Bia 18, Caio 18, Duda 2, Eva 2; ao fim mestre 30, Ana 18, Bia 18, Caio 18, Duda 2, Eva 2.
- 3 janelas de 10 s; o tiro no pátio abre a 2ª, e os 5 s do pico saem à parte.
- Telas medidas: mestre 1920x1080 (dpr 1), zoom 0.3372 (casa de 21.6 px), 80 figurantes na tela ao começar; Ana 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar; Bia 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar. O zoom da jogadora é de prova, mais afastado que o jogo.
- Tique da vida no mestre: p95 por janela 3.9 ms, 5 ms, 6 ms; máximo 23.5 ms (p95 acima de 8 ms é o gatilho do Worker: abaixo).
- Porta aberta pelo mestre até a jogadora: p95 68 ms, máximo 79 ms (45 chegadas).
- Pico: ouviram o tiro 80 figurantes e 30 fichas (scene_rotina_a); a conta de quem ouviu levou 23.2 ms.

O p95 do quadro fica preso no vsync (16,7 ms); o p99 e as tarefas longas por minuto mostram os soluços. "Cones e avisos" é o pedaço do desenho da vida gasto nos cones, nas marcas e nas ondas; "marcas / ondas" é quantas chegaram e foram desenhadas desde a abertura da página.

| Trecho | Tela | fps | quadro p50 / p95 / p99 | maior tarefa | tarefas >= 50 ms (por min) | figurantes na tela (mín / média) | desenho da vida p95 / máx | cones e avisos p95 / máx | marcas / ondas |
|---|---|---|---|---|---|---|---|---|---|
| janela 1 | mestre | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 80 / 80 | 0.1 ms / 0.2 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 1 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.1 ms | 0 / 0 |
| janela 1 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 2 | mestre | 59.1 | 16.7 ms / 16.8 ms / 16.9 ms | 83 ms | 1 (6) | 80 / 80 | 0.2 ms / 0.8 ms | 0.1 ms / 0.8 ms | 30 / 1 |
| janela 2 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.2 ms / 0.5 ms | 0.1 ms / 0.5 ms | 9 / 1 |
| janela 2 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.2 ms / 0.5 ms | 0.1 ms / 0.5 ms | 9 / 1 |
| janela 3 | mestre | 59.9 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 80 / 80 | 0.2 ms / 0.2 ms | 0.1 ms / 0.2 ms | 30 / 1 |
| janela 3 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.2 ms | 9 / 1 |
| janela 3 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.3 ms | 0.1 ms / 0.3 ms | 9 / 1 |
| pico 5 s | mestre | 58.2 | 16.7 ms / 16.8 ms / 33.2 ms | 83 ms | 1 (12) | - | 0.2 ms / 0.8 ms | 0.1 ms / 0.8 ms | 30 / 1 |
| pico 5 s | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | - | 0.1 ms / 0.5 ms | 0.1 ms / 0.5 ms | 9 / 1 |
| pico 5 s | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | - | 0.2 ms / 0.5 ms | 0.1 ms / 0.5 ms | 9 / 1 |

Envios: o "envio com vida" é a mensagem inteira que leva o campo `vida` (a meta de 1,5 KB é sobre ela); "só a vida" é o campo sozinho. "Na chegada" conta no repasse da LAN de mentira (relógio do Node); "na saída" conta no carimbo do mestre (`Date.now()` quando a mensagem sai), que é a meta. "Partes nos maiores" são os campos que mais pesam nos 5% maiores envios com vida (JSON cru).

| Trecho | Jogadora | cena | envios com vida no pior segundo (chegada / saída) | segundos acima de 5 (saída) | envios (todos) no pior segundo | envio com vida, gzip médio / p95 / máx | só a vida, gzip p95 | maior envio (gzip) | partes nos maiores | figurantes novos por segundo |
|---|---|---|---|---|---|---|---|---|---|---|
| janela 1 | Ana | scene_rotina_a | 5 / 5 | 0 | 23 | 0.92 KB / 0.95 KB / 1.54 KB | 0.76 KB | 1.54 KB | vision 2.6 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 1 | Bia | scene_rotina_a | 5 / 5 | 0 | 24 | 0.92 KB / 0.95 KB / 1.63 KB | 0.77 KB | 1.63 KB | vision 1.7 KB, vida 1.6 KB, exploredEdits 0.5 KB | - |
| janela 1 | Caio | scene_rotina_a | 5 / 5 | 0 | 23 | 0.98 KB / 1.63 KB / 2.03 KB | 0.76 KB | 2.03 KB | vision 2.5 KB, vida 1.6 KB, exploredEdits 0.6 KB | - |
| janela 1 | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.26 KB / 0.55 KB / 0.62 KB | 0.15 KB | 0.62 KB | vision 2.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 1 | Eva | scene_rotina_a | 5 / 5 | 0 | 14 | 0.28 KB / 0.56 KB / 0.67 KB | 0.19 KB | 0.67 KB | vision 2.2 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 2 | Ana | scene_rotina_a | 5 / 5 | 0 | 22 | 0.90 KB / 1.32 KB / 1.55 KB | 0.75 KB | 1.55 KB | vision 2.6 KB, vida 1.6 KB, map.items.walls 0.2 KB | - |
| janela 2 | Bia | scene_rotina_a | 5 / 5 | 0 | 22 | 0.90 KB / 1.41 KB / 1.46 KB | 0.75 KB | 1.46 KB | vision 2.5 KB, vida 1.6 KB, map.items.walls 0.2 KB | - |
| janela 2 | Caio | scene_rotina_a | 5 / 5 | 0 | 22 | 0.87 KB / 0.95 KB / 1.53 KB | 0.75 KB | 1.53 KB | vida 2.0 KB, vision 1.7 KB, map.items.walls 0.2 KB | - |
| janela 2 | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.29 KB / 0.53 KB / 0.66 KB | 0.19 KB | 0.66 KB | vision 2.1 KB, vida 0.4 KB, map.tokens 0.1 KB | - |
| janela 2 | Eva | scene_rotina_a | 5 / 5 | 0 | 14 | 0.25 KB / 0.53 KB / 0.62 KB | 0.14 KB | 0.62 KB | vision 2.2 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 3 | Ana | scene_rotina_a | 5 / 5 | 0 | 21 | 0.88 KB / 0.93 KB / 1.41 KB | 0.77 KB | 1.41 KB | vida 1.7 KB, vision 0.9 KB, map.tokens 0.2 KB | - |
| janela 3 | Bia | scene_rotina_a | 5 / 5 | 0 | 22 | 0.88 KB / 0.93 KB / 0.95 KB | 0.76 KB | 0.95 KB | vida 1.7 KB, map.tokens 0.3 KB | - |
| janela 3 | Caio | scene_rotina_a | 5 / 5 | 0 | 23 | 0.90 KB / 0.92 KB / 1.53 KB | 0.75 KB | 1.53 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.2 KB | - |
| janela 3 | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.26 KB / 0.32 KB / 0.65 KB | 0.21 KB | 0.65 KB | vision 2.1 KB, vida 0.2 KB, map.tokens 0.2 KB | - |
| janela 3 | Eva | scene_rotina_a | 5 / 5 | 0 | 15 | 0.25 KB / 0.28 KB / 0.29 KB | 0.17 KB | 0.51 KB | vida 0.3 KB, map.tokens 0.1 KB | - |
| pico 5 s | Ana | scene_rotina_a | 5 / 5 | 0 | 22 | 0.91 KB / 1.07 KB / 1.55 KB | 0.75 KB | 1.55 KB | vision 2.6 KB, vida 1.6 KB, map.items.walls 0.1 KB | 0 0 0 0 0 |
| pico 5 s | Bia | scene_rotina_a | 5 / 5 | 0 | 22 | 0.91 KB / 1.05 KB / 1.46 KB | 0.75 KB | 1.46 KB | vision 2.6 KB, vida 1.6 KB, map.items.walls 0.1 KB | 0 0 0 0 0 |
| pico 5 s | Caio | scene_rotina_a | 5 / 5 | 0 | 22 | 0.90 KB / 0.95 KB / 1.53 KB | 0.75 KB | 1.53 KB | vida 2.2 KB, vision 1.3 KB, map.items.walls 0.1 KB | 0 0 0 0 0 |
| pico 5 s | Duda | scene_rotina_a | 5 / 5 | 0 | 13 | 0.32 KB / 0.31 KB / 0.66 KB | 0.22 KB | 0.66 KB | vision 2.1 KB, vida 0.4 KB, map.tokens 0.1 KB | 0 0 0 0 0 |
| pico 5 s | Eva | scene_rotina_a | 5 / 5 | 0 | 13 | 0.27 KB / 0.25 KB / 0.62 KB | 0.14 KB | 0.62 KB | vision 2.2 KB, vida 0.2 KB, map.tokens 0.2 KB | 0 0 0 0 0 |

| Trecho | tique p95 / máx | cones p95 / máx |
|---|---|---|
| janela 1 | 3.9 ms / 3.9 ms | 0.6 ms / 0.9 ms |
| janela 2 | 5 ms / 23.5 ms | 0.8 ms / 3 ms |
| janela 3 | 6 ms / 9.7 ms | 1.1 ms / 1.3 ms |
| pico 5 s | 4.2 ms / 23.5 ms | 0.9 ms / 3 ms |

Atraso do repasse (chegada no Node menos saída no mestre, envios com vida): Ana p50 0 ms / p95 2 ms / máx 24 ms (239 saídas, 239 chegadas); Bia p50 2 ms / p95 4 ms / máx 26 ms (230 saídas, 230 chegadas); Caio p50 3 ms / p95 6 ms / máx 29 ms (220 saídas, 220 chegadas); Duda p50 5 ms / p95 8 ms / máx 12 ms (165 saídas, 165 chegadas); Eva p50 6 ms / p95 9 ms / máx 13 ms (134 saídas, 134 chegadas).

**Metas**

- PASSA: janela 1 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 mestre: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Ana: envio da vida p95 <= 1536 B (gzip) (970)
- PASSA: janela 1 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Bia: envio da vida p95 <= 1536 B (gzip) (975)
- PASSA: janela 1 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- **REPROVA**: janela 1 Caio: envio da vida p95 <= 1536 B (gzip) (1672)
- PASSA: janela 1 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Duda: envio da vida p95 <= 1536 B (gzip) (560)
- PASSA: janela 1 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Eva: envio da vida p95 <= 1536 B (gzip) (575)
- PASSA: janela 2 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 mestre: nenhuma tarefa >= 200 ms (83)
- PASSA: janela 2 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Ana: envio da vida p95 <= 1536 B (gzip) (1350)
- PASSA: janela 2 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Bia: envio da vida p95 <= 1536 B (gzip) (1439)
- PASSA: janela 2 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Caio: envio da vida p95 <= 1536 B (gzip) (969)
- PASSA: janela 2 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Duda: envio da vida p95 <= 1536 B (gzip) (544)
- PASSA: janela 2 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Eva: envio da vida p95 <= 1536 B (gzip) (547)
- PASSA: janela 3 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 mestre: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Ana: envio da vida p95 <= 1536 B (gzip) (950)
- PASSA: janela 3 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Bia: envio da vida p95 <= 1536 B (gzip) (950)
- PASSA: janela 3 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Caio: envio da vida p95 <= 1536 B (gzip) (937)
- PASSA: janela 3 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Duda: envio da vida p95 <= 1536 B (gzip) (329)
- PASSA: janela 3 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Eva: envio da vida p95 <= 1536 B (gzip) (289)
- PASSA: pico mestre: quadro p95 <= 17 ms (16.8)
- PASSA: pico mestre: nenhuma tarefa >= 200 ms (83)
- PASSA: pico Ana: quadro p95 <= 17 ms (16.8)
- PASSA: pico Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Bia: quadro p95 <= 17 ms (16.8)
- PASSA: pico Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Ana: envio da vida p95 <= 1536 B (gzip) (1098)
- PASSA: pico Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Bia: envio da vida p95 <= 1536 B (gzip) (1076)
- PASSA: pico Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Caio: envio da vida p95 <= 1536 B (gzip) (969)
- PASSA: pico Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Duda: envio da vida p95 <= 1536 B (gzip) (313)
- PASSA: pico Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Eva: envio da vida p95 <= 1536 B (gzip) (256)
- PASSA: porta aberta pelo mestre chega à jogadora p95 <= 250 ms (45 chegadas) (68)
- PASSA: janela 1 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 1 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)

Prints (depois de cada janela, do mestre e da 1ª jogadora medida): [rotina-80-30-5-janela-1-mestre.png](rotina-80-30-5-janela-1-mestre.png), [rotina-80-30-5-janela-1-ana.png](rotina-80-30-5-janela-1-ana.png), [rotina-80-30-5-janela-2-mestre.png](rotina-80-30-5-janela-2-mestre.png), [rotina-80-30-5-janela-2-ana.png](rotina-80-30-5-janela-2-ana.png), [rotina-80-30-5-janela-3-mestre.png](rotina-80-30-5-janela-3-mestre.png), [rotina-80-30-5-janela-3-ana.png](rotina-80-30-5-janela-3-ana.png).
Folha de contato do balanço ao andar: [folha-do-balanco.png](folha-do-balanco.png), zoom 2.04 (casa de 130.6 px), recortes em 0, 61, 121, 183, 241, 301, 370, 422, 481, 541, 602, 660 ms.

