# Peso da rotina de NPC (R0.3): a medida

Gerado de `medida.json` por `scripts/medir-desempenho.cjs` em 2026-12-15 15:34. Build de produção com a sonda.
Navegador: C:/Users/gedasio.filho/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe (153.0.8010.12); GPU: ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 6GB Laptop GPU (0x000025EC) Direct3D11 vs_5_0 ps_5_0, D3D11). **Nota:** as 6 páginas dividem a mesma máquina; o mestre de verdade roda no WebView2 do Tauri.

## rotina-80-30-5: REPROVOU

- Navegador headless (`LAB_DES_JANELA=1` abre com janela).
- Mesa: 1 cena(s) de 52x40 casas, 8 salas, 80 figurantes e 30 fichas com vida por cena, névoa por ficha e 6 luzes com ritmo; 5 jogadoras andando por robô (reação de ~250 ms, semente fixa).
- 3 janelas de 60 s; o tiro no pátio abre a 2ª, e os 10 s do pico saem à parte.
- Telas medidas: mestre 1920x1080 (dpr 1), zoom 0.3372 (casa de 21.6 px), 80 figurantes na tela ao começar; Ana 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar; Bia 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar. O zoom da jogadora é de prova, mais afastado que o jogo.
- Tique da vida no mestre: p95 por janela 3.9 ms, 4.8 ms, 4.8 ms; máximo 17.3 ms (p95 acima de 8 ms é o gatilho do Worker: abaixo).
- Porta aberta pelo mestre até a jogadora: p95 85 ms, máximo 92 ms (45 chegadas).
- Pico: ouviram o tiro 80 figurantes e 30 fichas (scene_rotina_a); a conta de quem ouviu levou 26.9 ms.

O p95 do quadro fica preso no vsync (16,7 ms); o p99 e as tarefas longas por minuto mostram os soluços. "Cones e avisos" é o pedaço do desenho da vida gasto nos cones, nas marcas e nas ondas; "marcas / ondas" é quantas chegaram e foram desenhadas desde a abertura da página.

| Trecho | Tela | fps | quadro p50 / p95 / p99 | maior tarefa | tarefas >= 50 ms (por min) | figurantes na tela (mín / média) | desenho da vida p95 / máx | cones e avisos p95 / máx | marcas / ondas |
|---|---|---|---|---|---|---|---|---|---|
| janela 1 | mestre | 110.4 | 8.3 ms / 16.6 ms / 25 ms | 0 ms | 0 (0) | 80 / 80 | 0.2 ms / 0.2 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 1 | Ana | 115.7 | 8.3 ms / 8.4 ms / 16.7 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 1 ms | 0.1 ms / 1 ms | 0 / 0 |
| janela 1 | Bia | 115.5 | 8.3 ms / 8.4 ms / 16.7 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.3 ms | 0.1 ms / 0.3 ms | 0 / 0 |
| janela 2 | mestre | 99.2 | 8.3 ms / 16.7 ms / 33.3 ms | 87 ms | 1 (1) | 80 / 80 | 0.2 ms / 0.8 ms | 0.1 ms / 0.8 ms | 30 / 1 |
| janela 2 | Ana | 109.8 | 8.3 ms / 16.7 ms / 25 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.5 ms | 0.1 ms / 0.5 ms | 9 / 1 |
| janela 2 | Bia | 109.4 | 8.3 ms / 16.7 ms / 25 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 1 ms | 0.1 ms / 0.9 ms | 9 / 1 |
| janela 3 | mestre | 89.1 | 8.4 ms / 25 ms / 33.4 ms | 0 ms | 0 (0) | 80 / 80 | 0.2 ms / 0.3 ms | 0.1 ms / 0.3 ms | 30 / 1 |
| janela 3 | Ana | 103.9 | 8.3 ms / 16.7 ms / 25 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.2 ms | 9 / 1 |
| janela 3 | Bia | 103.5 | 8.3 ms / 16.7 ms / 25 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.3 ms | 0.1 ms / 0.3 ms | 9 / 1 |
| pico 10 s | mestre | 92.7 | 8.3 ms / 24.9 ms / 33.4 ms | 87 ms | 1 (6) | - | 0.2 ms / 0.8 ms | 0.2 ms / 0.8 ms | 30 / 1 |
| pico 10 s | Ana | 105.6 | 8.3 ms / 16.7 ms / 25 ms | 0 ms | 0 (0) | - | 0.1 ms / 0.5 ms | 0.1 ms / 0.5 ms | 9 / 1 |
| pico 10 s | Bia | 105.3 | 8.3 ms / 16.7 ms / 25 ms | 0 ms | 0 (0) | - | 0.1 ms / 1 ms | 0.1 ms / 0.9 ms | 9 / 1 |

Envios: o "envio com vida" é a mensagem inteira que leva o campo `vida` (a meta de 1,5 KB é sobre ela); "só a vida" é o campo sozinho. "Na chegada" conta no repasse da LAN de mentira (relógio do Node); "na saída" conta no carimbo do mestre (`Date.now()` quando a mensagem sai), que é a meta. "Partes nos maiores" são os campos que mais pesam nos 5% maiores envios com vida (JSON cru).

| Trecho | Jogadora | cena | envios com vida no pior segundo (chegada / saída) | segundos acima de 5 (saída) | envios (todos) no pior segundo | envio com vida, gzip médio / p95 / máx | só a vida, gzip p95 | maior envio (gzip) | partes nos maiores | figurantes novos por segundo |
|---|---|---|---|---|---|---|---|---|---|---|
| janela 1 | Ana | scene_rotina_a | 5 / 5 | 0 | 21 | 0.91 KB / 0.95 KB / 1.55 KB | 0.78 KB | 1.55 KB | vida 1.7 KB, vision 1.0 KB, map.tokens 0.3 KB | - |
| janela 1 | Bia | scene_rotina_a | 5 / 5 | 0 | 22 | 0.91 KB / 0.96 KB / 1.62 KB | 0.79 KB | 1.62 KB | vida 1.7 KB, vision 1.3 KB, map.tokens 0.3 KB | - |
| janela 1 | Caio | scene_rotina_a | 5 / 5 | 0 | 22 | 0.91 KB / 0.96 KB / 1.51 KB | 0.79 KB | 1.51 KB | vida 1.7 KB, vision 1.0 KB, map.tokens 0.3 KB | - |
| janela 1 | Duda | scene_rotina_a | 5 / 5 | 0 | 15 | 0.23 KB / 0.29 KB / 0.62 KB | 0.18 KB | 0.62 KB | vision 1.6 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 1 | Eva | scene_rotina_a | 5 / 5 | 0 | 14 | 0.24 KB / 0.27 KB / 0.64 KB | 0.17 KB | 0.64 KB | vision 1.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 2 | Ana | scene_rotina_a | 5 / 5 | 0 | 21 | 0.89 KB / 0.96 KB / 1.47 KB | 0.77 KB | 1.47 KB | vida 1.8 KB, vision 1.0 KB, map.tokens 0.3 KB | - |
| janela 2 | Bia | scene_rotina_a | 5 / 5 | 0 | 20 | 0.89 KB / 0.96 KB / 1.43 KB | 0.78 KB | 1.43 KB | vida 1.8 KB, vision 1.3 KB, map.tokens 0.3 KB | - |
| janela 2 | Caio | scene_rotina_a | 5 / 5 | 0 | 21 | 0.90 KB / 0.97 KB / 1.60 KB | 0.78 KB | 1.60 KB | vision 2.0 KB, vida 1.7 KB, map.tokens 0.3 KB | - |
| janela 2 | Duda | scene_rotina_a | 5 / 5 | 0 | 15 | 0.24 KB / 0.29 KB / 0.65 KB | 0.17 KB | 0.65 KB | vision 1.9 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 2 | Eva | scene_rotina_a | 5 / 5 | 0 | 15 | 0.24 KB / 0.29 KB / 0.66 KB | 0.18 KB | 0.66 KB | vision 0.9 KB, vida 0.3 KB, map.tokens 0.1 KB | - |
| janela 3 | Ana | scene_rotina_a | 5 / 5 | 0 | 21 | 0.90 KB / 0.95 KB / 1.39 KB | 0.78 KB | 1.39 KB | vida 1.7 KB, vision 1.5 KB, map.tokens 0.3 KB | - |
| janela 3 | Bia | scene_rotina_a | 5 / 5 | 0 | 22 | 0.90 KB / 0.95 KB / 1.42 KB | 0.78 KB | 1.42 KB | vida 1.7 KB, vision 1.3 KB, map.tokens 0.3 KB | - |
| janela 3 | Caio | scene_rotina_a | 5 / 5 | 0 | 22 | 0.91 KB / 0.96 KB / 1.45 KB | 0.79 KB | 1.45 KB | vida 1.7 KB, vision 1.7 KB, map.tokens 0.3 KB | - |
| janela 3 | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.24 KB / 0.28 KB / 0.66 KB | 0.17 KB | 0.66 KB | vision 1.3 KB, vida 0.3 KB, map.tokens 0.1 KB | - |
| janela 3 | Eva | scene_rotina_a | 5 / 5 | 0 | 14 | 0.25 KB / 0.29 KB / 0.64 KB | 0.17 KB | 0.64 KB | vision 1.8 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| pico 10 s | Ana | scene_rotina_a | 5 / 5 | 0 | 19 | 0.91 KB / 1.12 KB / 1.47 KB | 0.75 KB | 1.47 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.3 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Bia | scene_rotina_a | 5 / 5 | 0 | 20 | 0.88 KB / 0.93 KB / 1.11 KB | 0.75 KB | 1.11 KB | vida 2.2 KB, map.tokens 0.4 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Caio | scene_rotina_a | 5 / 5 | 0 | 19 | 0.90 KB / 0.94 KB / 1.41 KB | 0.75 KB | 1.41 KB | vida 2.1 KB, vision 1.7 KB, map.tokens 0.3 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.25 KB / 0.29 KB / 0.30 KB | 0.18 KB | 0.49 KB | vida 0.3 KB, map.tokens 0.2 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Eva | scene_rotina_a | 5 / 5 | 0 | 14 | 0.21 KB / 0.22 KB / 0.56 KB | 0.12 KB | 0.56 KB | vision 1.1 KB, vida 0.2 KB, map.tokens 0.1 KB | 0 0 0 0 0 0 0 0 0 0 |

| Trecho | tique p95 / máx | cones p95 / máx |
|---|---|---|
| janela 1 | 3.9 ms / 5.5 ms | 0.6 ms / 2.5 ms |
| janela 2 | 4.8 ms / 17.3 ms | 0.7 ms / 4.1 ms |
| janela 3 | 4.8 ms / 8.7 ms | 0.7 ms / 2.2 ms |
| pico 10 s | 6 ms / 17.3 ms | 0.8 ms / 4.1 ms |

Atraso do repasse (chegada no Node menos saída no mestre, envios com vida): Ana p50 0 ms / p95 5 ms / máx 206 ms (941 saídas, 941 chegadas); Bia p50 3 ms / p95 9 ms / máx 209 ms (933 saídas, 933 chegadas); Caio p50 6 ms / p95 15 ms / máx 213 ms (921 saídas, 921 chegadas); Duda p50 10 ms / p95 21 ms / máx 216 ms (753 saídas, 753 chegadas); Eva p50 12 ms / p95 26 ms / máx 223 ms (600 saídas, 600 chegadas).

**Metas**

- PASSA: janela 1 mestre: quadro p95 <= 17 ms (16.6)
- PASSA: janela 1 mestre: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: quadro p95 <= 17 ms (8.4)
- PASSA: janela 1 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Bia: quadro p95 <= 17 ms (8.4)
- PASSA: janela 1 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Ana: envio da vida p95 <= 1536 B (gzip) (975)
- PASSA: janela 1 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Bia: envio da vida p95 <= 1536 B (gzip) (984)
- PASSA: janela 1 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Caio: envio da vida p95 <= 1536 B (gzip) (981)
- PASSA: janela 1 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Duda: envio da vida p95 <= 1536 B (gzip) (295)
- PASSA: janela 1 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Eva: envio da vida p95 <= 1536 B (gzip) (279)
- PASSA: janela 2 mestre: quadro p95 <= 17 ms (16.7)
- PASSA: janela 2 mestre: nenhuma tarefa >= 200 ms (87)
- PASSA: janela 2 Ana: quadro p95 <= 17 ms (16.7)
- PASSA: janela 2 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Bia: quadro p95 <= 17 ms (16.7)
- PASSA: janela 2 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Ana: envio da vida p95 <= 1536 B (gzip) (985)
- PASSA: janela 2 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Bia: envio da vida p95 <= 1536 B (gzip) (983)
- PASSA: janela 2 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Caio: envio da vida p95 <= 1536 B (gzip) (995)
- PASSA: janela 2 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Duda: envio da vida p95 <= 1536 B (gzip) (300)
- PASSA: janela 2 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Eva: envio da vida p95 <= 1536 B (gzip) (295)
- **REPROVA**: janela 3 mestre: quadro p95 <= 17 ms (25)
- PASSA: janela 3 mestre: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Ana: quadro p95 <= 17 ms (16.7)
- PASSA: janela 3 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Bia: quadro p95 <= 17 ms (16.7)
- PASSA: janela 3 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Ana: envio da vida p95 <= 1536 B (gzip) (972)
- PASSA: janela 3 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Bia: envio da vida p95 <= 1536 B (gzip) (972)
- PASSA: janela 3 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Caio: envio da vida p95 <= 1536 B (gzip) (986)
- PASSA: janela 3 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Duda: envio da vida p95 <= 1536 B (gzip) (286)
- PASSA: janela 3 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Eva: envio da vida p95 <= 1536 B (gzip) (293)
- **REPROVA**: pico mestre: quadro p95 <= 17 ms (24.9)
- PASSA: pico mestre: nenhuma tarefa >= 200 ms (87)
- PASSA: pico Ana: quadro p95 <= 17 ms (16.7)
- PASSA: pico Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Bia: quadro p95 <= 17 ms (16.7)
- PASSA: pico Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Ana: envio da vida p95 <= 1536 B (gzip) (1148)
- PASSA: pico Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Bia: envio da vida p95 <= 1536 B (gzip) (950)
- PASSA: pico Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Caio: envio da vida p95 <= 1536 B (gzip) (967)
- PASSA: pico Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Duda: envio da vida p95 <= 1536 B (gzip) (293)
- PASSA: pico Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Eva: envio da vida p95 <= 1536 B (gzip) (230)
- PASSA: porta aberta pelo mestre chega à jogadora p95 <= 250 ms (45 chegadas) (85)
- PASSA: janela 1 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 1 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)

Prints (depois de cada janela, do mestre e da 1ª jogadora medida): [rotina-80-30-5-janela-1-mestre.png](rotina-80-30-5-janela-1-mestre.png), [rotina-80-30-5-janela-1-ana.png](rotina-80-30-5-janela-1-ana.png), [rotina-80-30-5-janela-2-mestre.png](rotina-80-30-5-janela-2-mestre.png), [rotina-80-30-5-janela-2-ana.png](rotina-80-30-5-janela-2-ana.png), [rotina-80-30-5-janela-3-mestre.png](rotina-80-30-5-janela-3-mestre.png), [rotina-80-30-5-janela-3-ana.png](rotina-80-30-5-janela-3-ana.png).
Folha de contato do balanço ao andar: [folha-do-balanco.png](folha-do-balanco.png), zoom 2.04 (casa de 130.6 px), recortes em 0, 60, 121, 196, 240, 301, 361, 421, 482, 540, 600, 660 ms.

