# Peso da rotina de NPC (R0.3): a medida

Gerado de `medida-rotina-30-pocas.json` por `scripts/medir-desempenho.cjs` em 2026-12-15 08:20. Build de produção com a sonda.
Navegador: C:/Users/gedasio.filho/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe (153.0.8010.12); GPU: ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 6GB Laptop GPU (0x000025EC) Direct3D11 vs_5_0 ps_5_0, D3D11). **Nota:** as 6 páginas dividem a mesma máquina; o mestre de verdade roda no WebView2 do Tauri.

## rotina-80-30-5: PASSOU

- Navegador headless (`LAB_DES_JANELA=1` abre com janela).
- Mesa: 1 cena(s) de 52x40 casas, 8 salas, 80 figurantes e 30 fichas com vida por cena, névoa por ficha e 6 luzes com ritmo; 5 jogadoras andando por robô (reação de ~250 ms, semente fixa).
- 3 janelas de 10 s; o tiro no pátio abre a 2ª, e os 5 s do pico saem à parte.
- Telas medidas: mestre 1920x1080 (dpr 1), zoom 0.3372 (casa de 21.6 px), 80 figurantes na tela ao começar; Ana 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar; Bia 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar. O zoom da jogadora é de prova, mais afastado que o jogo.
- Tique da vida no mestre: p95 por janela 4 ms, 6.4 ms, 4.3 ms; máximo 13.4 ms (p95 acima de 8 ms é o gatilho do Worker: abaixo).
- Porta aberta pelo mestre até a jogadora: p95 74 ms, máximo 78 ms (45 chegadas).
- Pico: ouviram o tiro 80 figurantes e 30 fichas (scene_rotina_a); a conta de quem ouviu levou 15.9 ms.

O p95 do quadro fica preso no vsync (16,7 ms); o p99 e as tarefas longas por minuto mostram os soluços. "Cones e avisos" é o pedaço do desenho da vida gasto nos cones, nas marcas e nas ondas; "marcas / ondas" é quantas chegaram e foram desenhadas desde a abertura da página.

| Trecho | Tela | fps | quadro p50 / p95 / p99 | maior tarefa | tarefas >= 50 ms (por min) | figurantes na tela (mín / média) | desenho da vida p95 / máx | cones e avisos p95 / máx | marcas / ondas |
|---|---|---|---|---|---|---|---|---|---|
| janela 1 | mestre | 59.9 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 80 / 80 | 0.1 ms / 0.2 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 1 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.1 ms | 0 / 0 |
| janela 1 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 2 | mestre | 59.5 | 16.7 ms / 16.8 ms / 16.9 ms | 96 ms | 1 (6) | 80 / 80 | 0.2 ms / 0.7 ms | 0.2 ms / 0.7 ms | 30 / 1 |
| janela 2 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.2 ms / 0.6 ms | 0.1 ms / 0.5 ms | 9 / 1 |
| janela 2 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.2 ms / 0.7 ms | 0.1 ms / 0.6 ms | 9 / 1 |
| janela 3 | mestre | 60 | 16.7 ms / 16.8 ms / 16.8 ms | 0 ms | 0 (0) | 80 / 80 | 0.2 ms / 0.2 ms | 0.1 ms / 0.2 ms | 30 / 1 |
| janela 3 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.2 ms / 0.2 ms | 0.1 ms / 0.2 ms | 9 / 1 |
| janela 3 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.1 ms | 9 / 1 |
| pico 5 s | mestre | 59.2 | 16.7 ms / 16.8 ms / 16.8 ms | 96 ms | 1 (12) | - | 0.2 ms / 0.7 ms | 0.2 ms / 0.7 ms | 30 / 1 |
| pico 5 s | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | - | 0.2 ms / 0.6 ms | 0.1 ms / 0.5 ms | 9 / 1 |
| pico 5 s | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | - | 0.2 ms / 0.7 ms | 0.1 ms / 0.6 ms | 9 / 1 |

Envios: o "envio com vida" é a mensagem inteira que leva o campo `vida` (a meta de 1,5 KB é sobre ela); "só a vida" é o campo sozinho. "Na chegada" conta no repasse da LAN de mentira (relógio do Node); "na saída" conta no carimbo do mestre (`Date.now()` quando a mensagem sai), que é a meta. "Partes nos maiores" são os campos que mais pesam nos 5% maiores envios com vida (JSON cru).

| Trecho | Jogadora | cena | envios com vida no pior segundo (chegada / saída) | segundos acima de 5 (saída) | envios (todos) no pior segundo | envio com vida, gzip médio / p95 / máx | só a vida, gzip p95 | maior envio (gzip) | partes nos maiores | figurantes novos por segundo |
|---|---|---|---|---|---|---|---|---|---|---|
| janela 1 | Ana | scene_rotina_a | 5 / 5 | 0 | 20 | 0.85 KB / 0.90 KB / 1.41 KB | 0.72 KB | 1.41 KB | vida 1.6 KB, vision 0.9 KB, map.tokens 0.3 KB | - |
| janela 1 | Bia | scene_rotina_a | 5 / 5 | 0 | 22 | 0.85 KB / 0.90 KB / 1.35 KB | 0.73 KB | 1.35 KB | vida 1.6 KB, vision 0.8 KB, map.tokens 0.3 KB | - |
| janela 1 | Caio | scene_rotina_a | 5 / 5 | 0 | 21 | 0.86 KB / 0.89 KB / 1.32 KB | 0.73 KB | 1.32 KB | vida 1.6 KB, vision 0.8 KB, map.tokens 0.2 KB | - |
| janela 1 | Duda | scene_rotina_a | 5 / 5 | 0 | 13 | 0.23 KB / 0.22 KB / 0.58 KB | 0.13 KB | 0.58 KB | vision 2.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 1 | Eva | scene_rotina_a | 5 / 5 | 0 | 14 | 0.26 KB / 0.28 KB / 0.63 KB | 0.17 KB | 0.63 KB | vision 1.1 KB, vida 0.3 KB, map.tokens 0.1 KB | - |
| janela 2 | Ana | scene_rotina_a | 5 / 5 | 0 | 22 | 0.91 KB / 1.28 KB / 1.47 KB | 0.75 KB | 1.47 KB | vision 2.6 KB, vida 1.6 KB, map.tokens 0.2 KB | - |
| janela 2 | Bia | scene_rotina_a | 5 / 5 | 0 | 21 | 0.89 KB / 0.92 KB / 1.46 KB | 0.75 KB | 1.46 KB | vida 2.2 KB, vision 0.8 KB, map.tokens 0.4 KB | - |
| janela 2 | Caio | scene_rotina_a | 5 / 5 | 0 | 21 | 0.89 KB / 0.94 KB / 1.56 KB | 0.75 KB | 1.56 KB | vida 2.0 KB, vision 1.7 KB, map.tokens 0.3 KB | - |
| janela 2 | Duda | scene_rotina_a | 5 / 5 | 0 | 13 | 0.27 KB / 0.56 KB / 0.58 KB | 0.20 KB | 0.58 KB | vision 2.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 2 | Eva | scene_rotina_a | 5 / 5 | 0 | 15 | 0.22 KB / 0.24 KB / 0.27 KB | 0.14 KB | 0.50 KB | vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 3 | Ana | scene_rotina_a | 5 / 5 | 0 | 22 | 0.98 KB / 1.42 KB / 1.50 KB | 0.79 KB | 1.50 KB | vision 2.5 KB, vida 1.7 KB, map.tokens 0.2 KB | - |
| janela 3 | Bia | scene_rotina_a | 5 / 5 | 0 | 22 | 0.97 KB / 1.44 KB / 1.63 KB | 0.80 KB | 1.63 KB | vision 2.5 KB, vida 1.7 KB, map.items.walls 0.2 KB | - |
| janela 3 | Caio | scene_rotina_a | 5 / 5 | 0 | 21 | 0.95 KB / 1.50 KB / 1.71 KB | 0.76 KB | 1.71 KB | vision 2.5 KB, vida 1.7 KB, exploredEdits 0.4 KB | - |
| janela 3 | Duda | scene_rotina_a | 5 / 5 | 0 | 13 | 0.27 KB / 0.58 KB / 0.61 KB | 0.17 KB | 0.61 KB | vision 2.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 3 | Eva | scene_rotina_a | 5 / 5 | 0 | 15 | 0.27 KB / 0.54 KB / 0.61 KB | 0.15 KB | 0.61 KB | vision 2.2 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| pico 5 s | Ana | scene_rotina_a | 5 / 5 | 0 | 21 | 0.92 KB / 0.94 KB / 1.47 KB | 0.76 KB | 1.47 KB | vida 2.5 KB, vision 1.2 KB, map.tokens 0.4 KB | 0 0 0 0 0 |
| pico 5 s | Bia | scene_rotina_a | 5 / 5 | 0 | 20 | 0.92 KB / 0.93 KB / 1.46 KB | 0.76 KB | 1.46 KB | vida 2.5 KB, vision 1.2 KB, map.tokens 0.4 KB | 0 0 0 0 0 |
| pico 5 s | Caio | scene_rotina_a | 5 / 5 | 0 | 21 | 0.92 KB / 0.94 KB / 1.44 KB | 0.76 KB | 1.44 KB | vida 2.2 KB, vision 1.2 KB, map.tokens 0.4 KB | 0 0 0 0 0 |
| pico 5 s | Duda | scene_rotina_a | 5 / 5 | 0 | 13 | 0.25 KB / 0.26 KB / 0.31 KB | 0.22 KB | 0.48 KB | vida 0.6 KB | 0 0 0 0 0 |
| pico 5 s | Eva | scene_rotina_a | 4 / 4 | 0 | 10 | 0.20 KB / 0.23 KB / 0.23 KB | 0.14 KB | 0.50 KB | vida 0.2 KB, map.tokens 0.1 KB | 0 0 0 0 0 |

| Trecho | tique p95 / máx | cones p95 / máx |
|---|---|---|
| janela 1 | 4 ms / 5 ms | 0.8 ms / 1.4 ms |
| janela 2 | 6.4 ms / 13.4 ms | 0.8 ms / 1.9 ms |
| janela 3 | 4.3 ms / 5.1 ms | 0.7 ms / 1.3 ms |
| pico 5 s | 6.4 ms / 13.4 ms | 0.8 ms / 1.9 ms |

Atraso do repasse (chegada no Node menos saída no mestre, envios com vida): Ana p50 1 ms / p95 2 ms / máx 28 ms (240 saídas, 240 chegadas); Bia p50 3 ms / p95 4 ms / máx 29 ms (228 saídas, 228 chegadas); Caio p50 5 ms / p95 7 ms / máx 9 ms (221 saídas, 221 chegadas); Duda p50 6 ms / p95 10 ms / máx 11 ms (140 saídas, 140 chegadas); Eva p50 7 ms / p95 11 ms / máx 13 ms (149 saídas, 149 chegadas).

**Metas**

- PASSA: janela 1 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 mestre: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Ana: envio da vida p95 <= 1536 B (gzip) (917)
- PASSA: janela 1 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Bia: envio da vida p95 <= 1536 B (gzip) (917)
- PASSA: janela 1 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Caio: envio da vida p95 <= 1536 B (gzip) (913)
- PASSA: janela 1 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Duda: envio da vida p95 <= 1536 B (gzip) (228)
- PASSA: janela 1 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Eva: envio da vida p95 <= 1536 B (gzip) (290)
- PASSA: janela 2 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 mestre: nenhuma tarefa >= 200 ms (96)
- PASSA: janela 2 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Ana: envio da vida p95 <= 1536 B (gzip) (1308)
- PASSA: janela 2 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Bia: envio da vida p95 <= 1536 B (gzip) (946)
- PASSA: janela 2 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Caio: envio da vida p95 <= 1536 B (gzip) (963)
- PASSA: janela 2 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Duda: envio da vida p95 <= 1536 B (gzip) (570)
- PASSA: janela 2 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Eva: envio da vida p95 <= 1536 B (gzip) (246)
- PASSA: janela 3 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 mestre: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Ana: envio da vida p95 <= 1536 B (gzip) (1457)
- PASSA: janela 3 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Bia: envio da vida p95 <= 1536 B (gzip) (1479)
- PASSA: janela 3 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Caio: envio da vida p95 <= 1536 B (gzip) (1535)
- PASSA: janela 3 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Duda: envio da vida p95 <= 1536 B (gzip) (597)
- PASSA: janela 3 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Eva: envio da vida p95 <= 1536 B (gzip) (558)
- PASSA: pico mestre: quadro p95 <= 17 ms (16.8)
- PASSA: pico mestre: nenhuma tarefa >= 200 ms (96)
- PASSA: pico Ana: quadro p95 <= 17 ms (16.8)
- PASSA: pico Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Bia: quadro p95 <= 17 ms (16.8)
- PASSA: pico Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Ana: envio da vida p95 <= 1536 B (gzip) (961)
- PASSA: pico Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Bia: envio da vida p95 <= 1536 B (gzip) (951)
- PASSA: pico Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Caio: envio da vida p95 <= 1536 B (gzip) (963)
- PASSA: pico Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Duda: envio da vida p95 <= 1536 B (gzip) (266)
- PASSA: pico Eva: <= 5 envios da vida em todo segundo (saída do mestre) (4)
- PASSA: pico Eva: envio da vida p95 <= 1536 B (gzip) (237)
- PASSA: porta aberta pelo mestre chega à jogadora p95 <= 250 ms (45 chegadas) (74)
- PASSA: janela 1 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 1 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)

Prints (depois de cada janela, do mestre e da 1ª jogadora medida): [rotina-80-30-5-janela-1-mestre.png](rotina-80-30-5-janela-1-mestre.png), [rotina-80-30-5-janela-1-ana.png](rotina-80-30-5-janela-1-ana.png), [rotina-80-30-5-janela-2-mestre.png](rotina-80-30-5-janela-2-mestre.png), [rotina-80-30-5-janela-2-ana.png](rotina-80-30-5-janela-2-ana.png), [rotina-80-30-5-janela-3-mestre.png](rotina-80-30-5-janela-3-mestre.png), [rotina-80-30-5-janela-3-ana.png](rotina-80-30-5-janela-3-ana.png).
Folha de contato do balanço ao andar: [folha-do-balanco.png](folha-do-balanco.png), zoom 2.04 (casa de 130.6 px), recortes em 0, 82, 123, 182, 242, 301, 362, 422, 482, 540, 601, 660 ms.

