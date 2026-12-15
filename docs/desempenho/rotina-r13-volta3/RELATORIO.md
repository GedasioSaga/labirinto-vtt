# Peso da rotina de NPC (R0.3): a medida

Gerado de `medida.json` por `scripts/medir-desempenho.cjs` em 2026-12-15 16:43. Build de produção com a sonda.
Navegador: C:/Users/gedasio.filho/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe (153.0.8010.12); GPU: ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 6GB Laptop GPU (0x000025EC) Direct3D11 vs_5_0 ps_5_0, D3D11). **Nota:** as 6 páginas dividem a mesma máquina; o mestre de verdade roda no WebView2 do Tauri.

## rotina-80-30-5: REPROVOU

- Navegador headless (`LAB_DES_JANELA=1` abre com janela).
- Mesa: 1 cena(s) de 52x40 casas, 8 salas, 80 figurantes e 30 fichas com vida por cena, névoa por ficha e 6 luzes com ritmo; 5 jogadoras andando por robô (reação de ~250 ms, semente fixa).
- 3 janelas de 60 s; o tiro no pátio abre a 2ª, e os 10 s do pico saem à parte.
- Telas medidas: mestre 1920x1080 (dpr 1), zoom 0.3372 (casa de 21.6 px), 80 figurantes na tela ao começar; Ana 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar; Bia 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar. O zoom da jogadora é de prova, mais afastado que o jogo.
- Tique da vida no mestre: p95 por janela 3.2 ms, 3.1 ms, 3.2 ms; máximo 25 ms (p95 acima de 8 ms é o gatilho do Worker: abaixo).
- Porta aberta pelo mestre até a jogadora: p95 73 ms, máximo 77 ms (45 chegadas).
- Pico: ouviram o tiro 80 figurantes e 30 fichas (scene_rotina_a); a conta de quem ouviu levou 13.1 ms.

O p95 do quadro fica preso no vsync (16,7 ms); o p99 e as tarefas longas por minuto mostram os soluços. "Cones e avisos" é o pedaço do desenho da vida gasto nos cones, nas marcas e nas ondas; "marcas / ondas" é quantas chegaram e foram desenhadas desde a abertura da página.

| Trecho | Tela | fps | quadro p50 / p95 / p99 | maior tarefa | tarefas >= 50 ms (por min) | figurantes na tela (mín / média) | desenho da vida p95 / máx | cones e avisos p95 / máx | marcas / ondas |
|---|---|---|---|---|---|---|---|---|---|
| janela 1 | mestre | 119.3 | 8.3 ms / 8.4 ms / 8.6 ms | 0 ms | 0 (0) | 80 / 80 | 0.1 ms / 0.3 ms | 0.1 ms / 0.3 ms | 0 / 0 |
| janela 1 | Ana | 120 | 8.3 ms / 8.4 ms / 8.5 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.1 ms | 0 / 0 |
| janela 1 | Bia | 120 | 8.3 ms / 8.4 ms / 8.5 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 2 | mestre | 117.3 | 8.3 ms / 8.4 ms / 16.7 ms | 61 ms | 1 (1) | 80 / 80 | 0.1 ms / 9.5 ms | 0.1 ms / 9.5 ms | 30 / 1 |
| janela 2 | Ana | 119.5 | 8.3 ms / 8.4 ms / 8.5 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 9 ms | 0.1 ms / 8.9 ms | 9 / 1 |
| janela 2 | Bia | 119.5 | 8.3 ms / 8.4 ms / 8.5 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 13.9 ms | 0.1 ms / 13.9 ms | 9 / 1 |
| janela 3 | mestre | 115.9 | 8.3 ms / 8.5 ms / 16.7 ms | 0 ms | 0 (0) | 80 / 80 | 0.1 ms / 0.2 ms | 0.1 ms / 0.2 ms | 30 / 1 |
| janela 3 | Ana | 119.6 | 8.3 ms / 8.4 ms / 8.5 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.1 ms | 9 / 1 |
| janela 3 | Bia | 119.5 | 8.3 ms / 8.4 ms / 8.5 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.2 ms | 9 / 1 |
| pico 10 s | mestre | 117.3 | 8.3 ms / 8.4 ms / 16.6 ms | 61 ms | 1 (6) | - | 0.2 ms / 9.5 ms | 0.1 ms / 9.5 ms | 30 / 1 |
| pico 10 s | Ana | 119.9 | 8.3 ms / 8.4 ms / 8.5 ms | 0 ms | 0 (0) | - | 0.1 ms / 9 ms | 0.1 ms / 8.9 ms | 9 / 1 |
| pico 10 s | Bia | 119.9 | 8.3 ms / 8.4 ms / 8.5 ms | 0 ms | 0 (0) | - | 0.1 ms / 13.9 ms | 0.1 ms / 13.9 ms | 9 / 1 |

Envios: o "envio com vida" é a mensagem inteira que leva o campo `vida` (a meta de 1,5 KB é sobre ela); "só a vida" é o campo sozinho. "Na chegada" conta no repasse da LAN de mentira (relógio do Node); "na saída" conta no carimbo do mestre (`Date.now()` quando a mensagem sai), que é a meta. "Partes nos maiores" são os campos que mais pesam nos 5% maiores envios com vida (JSON cru).

| Trecho | Jogadora | cena | envios com vida no pior segundo (chegada / saída) | segundos acima de 5 (saída) | envios (todos) no pior segundo | envio com vida, gzip médio / p95 / máx | só a vida, gzip p95 | maior envio (gzip) | partes nos maiores | figurantes novos por segundo |
|---|---|---|---|---|---|---|---|---|---|---|
| janela 1 | Ana | scene_rotina_a | 5 / 5 | 0 | 22 | 0.92 KB / 0.97 KB / 1.79 KB | 0.80 KB | 1.79 KB | vision 1.7 KB, vida 1.7 KB, map.tokens 0.3 KB | - |
| janela 1 | Bia | scene_rotina_a | 5 / 5 | 0 | 23 | 0.92 KB / 0.96 KB / 1.81 KB | 0.80 KB | 1.81 KB | vida 1.7 KB, vision 1.2 KB, map.tokens 0.2 KB | - |
| janela 1 | Caio | scene_rotina_a | 5 / 5 | 0 | 23 | 0.92 KB / 0.96 KB / 1.80 KB | 0.80 KB | 1.80 KB | vida 1.7 KB, vision 1.5 KB, map.tokens 0.2 KB | - |
| janela 1 | Duda | scene_rotina_a | 5 / 5 | 0 | 15 | 0.24 KB / 0.27 KB / 0.65 KB | 0.17 KB | 0.65 KB | vision 1.7 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 1 | Eva | scene_rotina_a | 5 / 5 | 0 | 16 | 0.24 KB / 0.25 KB / 0.62 KB | 0.15 KB | 0.62 KB | vision 2.0 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 2 | Ana | scene_rotina_a | 6 / 6 | 1 | 22 | 0.89 KB / 0.96 KB / 1.45 KB | 0.79 KB | 1.45 KB | vida 1.8 KB, vision 0.5 KB, map.tokens 0.3 KB | - |
| janela 2 | Bia | scene_rotina_a | 6 / 6 | 1 | 22 | 0.90 KB / 0.96 KB / 1.50 KB | 0.79 KB | 1.50 KB | vida 1.8 KB, vision 0.7 KB, map.tokens 0.3 KB | - |
| janela 2 | Caio | scene_rotina_a | 6 / 6 | 1 | 22 | 0.90 KB / 0.97 KB / 1.45 KB | 0.79 KB | 1.45 KB | vida 1.8 KB, vision 1.5 KB, map.tokens 0.3 KB | - |
| janela 2 | Duda | scene_rotina_a | 6 / 6 | 1 | 14 | 0.23 KB / 0.26 KB / 0.63 KB | 0.16 KB | 0.63 KB | vision 1.3 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 2 | Eva | scene_rotina_a | 6 / 6 | 1 | 15 | 0.24 KB / 0.28 KB / 0.61 KB | 0.18 KB | 0.61 KB | vision 0.9 KB, vida 0.3 KB, map.tokens 0.1 KB | - |
| janela 3 | Ana | scene_rotina_a | 5 / 5 | 0 | 22 | 0.92 KB / 1.00 KB / 1.48 KB | 0.78 KB | 1.48 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.2 KB | - |
| janela 3 | Bia | scene_rotina_a | 5 / 5 | 0 | 21 | 0.91 KB / 0.96 KB / 1.47 KB | 0.79 KB | 1.47 KB | vida 1.7 KB, vision 1.0 KB, map.tokens 0.3 KB | - |
| janela 3 | Caio | scene_rotina_a | 5 / 5 | 0 | 22 | 0.90 KB / 0.96 KB / 1.57 KB | 0.78 KB | 1.57 KB | vida 1.8 KB, vision 1.0 KB, map.tokens 0.3 KB | - |
| janela 3 | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.24 KB / 0.27 KB / 0.64 KB | 0.17 KB | 0.64 KB | vision 1.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 3 | Eva | scene_rotina_a | 5 / 5 | 0 | 14 | 0.25 KB / 0.28 KB / 0.64 KB | 0.17 KB | 0.64 KB | vision 1.3 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| pico 10 s | Ana | scene_rotina_a | 5 / 5 | 0 | 19 | 0.87 KB / 0.92 KB / 1.36 KB | 0.76 KB | 1.36 KB | vida 2.1 KB, vision 0.9 KB, map.tokens 0.3 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Bia | scene_rotina_a | 5 / 5 | 0 | 19 | 0.86 KB / 0.91 KB / 1.10 KB | 0.76 KB | 1.10 KB | vida 2.2 KB, map.tokens 0.3 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Caio | scene_rotina_a | 5 / 5 | 0 | 19 | 0.86 KB / 0.92 KB / 1.12 KB | 0.76 KB | 1.12 KB | vida 2.2 KB, map.tokens 0.4 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Duda | scene_rotina_a | 5 / 5 | 0 | 13 | 0.22 KB / 0.27 KB / 0.55 KB | 0.19 KB | 0.55 KB | vision 2.1 KB, vida 0.1 KB, map.tokens 0.1 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Eva | scene_rotina_a | 5 / 5 | 0 | 14 | 0.26 KB / 0.31 KB / 0.32 KB | 0.19 KB | 0.50 KB | vida 0.4 KB, map.tokens 0.2 KB | 0 0 0 0 0 0 0 0 0 0 |

| Trecho | tique p95 / máx | cones p95 / máx |
|---|---|---|
| janela 1 | 3.2 ms / 5.1 ms | 0.6 ms / 2.1 ms |
| janela 2 | 3.1 ms / 25 ms | 0.6 ms / 2.3 ms |
| janela 3 | 3.2 ms / 5.2 ms | 0.5 ms / 2.1 ms |
| pico 10 s | 3.3 ms / 25 ms | 0.7 ms / 1.1 ms |

Atraso do repasse (chegada no Node menos saída no mestre, envios com vida): Ana p50 0 ms / p95 2 ms / máx 53 ms (931 saídas, 931 chegadas); Bia p50 2 ms / p95 5 ms / máx 42 ms (925 saídas, 925 chegadas); Caio p50 4 ms / p95 8 ms / máx 45 ms (917 saídas, 917 chegadas); Duda p50 6 ms / p95 11 ms / máx 48 ms (727 saídas, 727 chegadas); Eva p50 7 ms / p95 15 ms / máx 50 ms (625 saídas, 625 chegadas).

**Metas**

- PASSA: janela 1 mestre: quadro p95 <= 17 ms (8.4)
- PASSA: janela 1 mestre: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: quadro p95 <= 17 ms (8.4)
- PASSA: janela 1 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Bia: quadro p95 <= 17 ms (8.4)
- PASSA: janela 1 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Ana: envio da vida p95 <= 1536 B (gzip) (989)
- PASSA: janela 1 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Bia: envio da vida p95 <= 1536 B (gzip) (982)
- PASSA: janela 1 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Caio: envio da vida p95 <= 1536 B (gzip) (980)
- PASSA: janela 1 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Duda: envio da vida p95 <= 1536 B (gzip) (281)
- PASSA: janela 1 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Eva: envio da vida p95 <= 1536 B (gzip) (261)
- PASSA: janela 2 mestre: quadro p95 <= 17 ms (8.4)
- PASSA: janela 2 mestre: nenhuma tarefa >= 200 ms (61)
- PASSA: janela 2 Ana: quadro p95 <= 17 ms (8.4)
- PASSA: janela 2 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Bia: quadro p95 <= 17 ms (8.4)
- PASSA: janela 2 Bia: nenhuma tarefa >= 200 ms (0)
- **REPROVA**: janela 2 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (6)
- PASSA: janela 2 Ana: envio da vida p95 <= 1536 B (gzip) (984)
- **REPROVA**: janela 2 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (6)
- PASSA: janela 2 Bia: envio da vida p95 <= 1536 B (gzip) (986)
- **REPROVA**: janela 2 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (6)
- PASSA: janela 2 Caio: envio da vida p95 <= 1536 B (gzip) (994)
- **REPROVA**: janela 2 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (6)
- PASSA: janela 2 Duda: envio da vida p95 <= 1536 B (gzip) (268)
- **REPROVA**: janela 2 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (6)
- PASSA: janela 2 Eva: envio da vida p95 <= 1536 B (gzip) (290)
- PASSA: janela 3 mestre: quadro p95 <= 17 ms (8.5)
- PASSA: janela 3 mestre: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Ana: quadro p95 <= 17 ms (8.4)
- PASSA: janela 3 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Bia: quadro p95 <= 17 ms (8.4)
- PASSA: janela 3 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Ana: envio da vida p95 <= 1536 B (gzip) (1026)
- PASSA: janela 3 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Bia: envio da vida p95 <= 1536 B (gzip) (983)
- PASSA: janela 3 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Caio: envio da vida p95 <= 1536 B (gzip) (984)
- PASSA: janela 3 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Duda: envio da vida p95 <= 1536 B (gzip) (274)
- PASSA: janela 3 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Eva: envio da vida p95 <= 1536 B (gzip) (288)
- PASSA: pico mestre: quadro p95 <= 17 ms (8.4)
- PASSA: pico mestre: nenhuma tarefa >= 200 ms (61)
- PASSA: pico Ana: quadro p95 <= 17 ms (8.4)
- PASSA: pico Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Bia: quadro p95 <= 17 ms (8.4)
- PASSA: pico Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Ana: envio da vida p95 <= 1536 B (gzip) (939)
- PASSA: pico Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Bia: envio da vida p95 <= 1536 B (gzip) (930)
- PASSA: pico Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Caio: envio da vida p95 <= 1536 B (gzip) (937)
- PASSA: pico Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Duda: envio da vida p95 <= 1536 B (gzip) (274)
- PASSA: pico Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Eva: envio da vida p95 <= 1536 B (gzip) (313)
- PASSA: porta aberta pelo mestre chega à jogadora p95 <= 250 ms (45 chegadas) (73)
- PASSA: janela 1 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 1 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)

Prints (depois de cada janela, do mestre e da 1ª jogadora medida): [rotina-80-30-5-janela-1-mestre.png](rotina-80-30-5-janela-1-mestre.png), [rotina-80-30-5-janela-1-ana.png](rotina-80-30-5-janela-1-ana.png), [rotina-80-30-5-janela-2-mestre.png](rotina-80-30-5-janela-2-mestre.png), [rotina-80-30-5-janela-2-ana.png](rotina-80-30-5-janela-2-ana.png), [rotina-80-30-5-janela-3-mestre.png](rotina-80-30-5-janela-3-mestre.png), [rotina-80-30-5-janela-3-ana.png](rotina-80-30-5-janela-3-ana.png).
Folha de contato do balanço ao andar: [folha-do-balanco.png](folha-do-balanco.png), zoom 2.04 (casa de 130.6 px), recortes em 1, 61, 121, 181, 241, 314, 361, 421, 481, 541, 601, 661 ms.

