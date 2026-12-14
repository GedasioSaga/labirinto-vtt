# Peso da rotina de NPC (R0.3): a medida

Gerado de `medida.json` por `scripts/medir-desempenho.cjs` em 2026-12-14 21:39. Build de produção com a sonda.
Navegador: C:\Users\gedasio.filho\AppData\Local\ms-playwright\chromium-1243\chrome-win64\chrome.exe (153.0.8010.12); GPU: ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 6GB Laptop GPU (0x000025EC) Direct3D11 vs_5_0 ps_5_0, D3D11). **Nota:** as 6 páginas dividem a mesma máquina; o mestre de verdade roda no WebView2 do Tauri.

## rotina-80-30-5: REPROVOU

- Mesa: 1 cena(s) de 52x40 casas, 8 salas, 80 figurantes e 30 fichas com vida por cena, névoa por ficha e 6 luzes com ritmo; 5 jogadoras andando por robô (reação de ~250 ms, semente fixa).
- 3 janelas de 60 s; o tiro no pátio abre a 2ª, e os 10 s do pico saem à parte.
- Telas medidas: mestre 1920x1080 (dpr 1), zoom 0.3372 (casa de 21.6 px), 80 figurantes na tela ao começar; Ana 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar; Bia 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar. O zoom da jogadora é de prova, mais afastado que o jogo.
- Tique da vida no mestre: p95 por janela 6.4 ms, 5.6 ms, 6.2 ms; máximo 14.4 ms (p95 acima de 8 ms é o gatilho do Worker: abaixo).
- Porta aberta pelo mestre até a jogadora: p95 122 ms, máximo 133 ms (45 chegadas).
- Pico: ouviram o tiro 50 figurantes e 10 fichas (scene_rotina_a); a conta de quem ouviu levou 7.7 ms.

| Trecho | Tela | fps | quadro p95 | maior tarefa | tarefas >= 50 ms | figurantes na tela (mín / média) | desenho da vida p95 / máx |
|---|---|---|---|---|---|---|---|
| janela 1 | mestre | 55.5 | 33.3 ms | 79 ms | 10 | 80 / 80 | 0.2 ms / 0.3 ms |
| janela 1 | Ana | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.1 ms / 0.2 ms |
| janela 1 | Bia | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.2 ms / 0.3 ms |
| janela 2 | mestre | 55.3 | 33.3 ms | 92 ms | 18 | 80 / 80 | 0.2 ms / 0.7 ms |
| janela 2 | Ana | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.1 ms / 0.3 ms |
| janela 2 | Bia | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.2 ms / 0.3 ms |
| janela 3 | mestre | 54.1 | 33.3 ms | 89 ms | 21 | 80 / 80 | 0.2 ms / 0.5 ms |
| janela 3 | Ana | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.1 ms / 0.2 ms |
| janela 3 | Bia | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.1 ms / 0.2 ms |
| pico 10 s | mestre | 55.5 | 33.2 ms | 80 ms | 2 | - | 0.2 ms / 0.7 ms |
| pico 10 s | Ana | 60 | 16.8 ms | 0 ms | 0 | - | 0.2 ms / 0.3 ms |
| pico 10 s | Bia | 60 | 16.8 ms | 0 ms | 0 | - | 0.2 ms / 0.3 ms |

Envios: o "envio com vida" é a mensagem inteira que leva o campo `vida` (a meta de 1,5 KB é sobre ela); "só a vida" é o campo sozinho. Contados na chegada ao repasse da LAN de mentira (relógio do Node).

| Trecho | Jogadora | cena | envios com vida no pior segundo | segundos acima de 5 | envios (todos) no pior segundo | envio com vida, gzip médio / p95 / máx | só a vida, gzip p95 | maior envio (gzip) | figurantes novos por segundo |
|---|---|---|---|---|---|---|---|---|---|
| janela 1 | Ana | scene_rotina_a | 10 | 59 | 20 | 2.56 KB / 4.05 KB / 4.60 KB | 1.35 KB | 4.60 KB | - |
| janela 1 | Bia | scene_rotina_a | 10 | 57 | 18 | 2.61 KB / 4.09 KB / 4.70 KB | 1.34 KB | 4.70 KB | - |
| janela 1 | Caio | scene_rotina_a | 10 | 51 | 20 | 2.53 KB / 4.08 KB / 4.36 KB | 1.34 KB | 4.36 KB | - |
| janela 1 | Duda | scene_rotina_a | 9 | 29 | 13 | 1.20 KB / 2.48 KB / 2.54 KB | 0.31 KB | 2.54 KB | - |
| janela 1 | Eva | scene_rotina_a | 7 | 7 | 15 | 0.87 KB / 2.52 KB / 2.64 KB | 0.30 KB | 2.64 KB | - |
| janela 2 | Ana | scene_rotina_a | 10 | 51 | 21 | 2.38 KB / 3.98 KB / 4.14 KB | 1.39 KB | 4.14 KB | - |
| janela 2 | Bia | scene_rotina_a | 10 | 45 | 19 | 2.40 KB / 4.02 KB / 4.20 KB | 1.38 KB | 4.20 KB | - |
| janela 2 | Caio | scene_rotina_a | 9 | 43 | 21 | 2.39 KB / 4.03 KB / 4.31 KB | 1.39 KB | 4.31 KB | - |
| janela 2 | Duda | scene_rotina_a | 8 | 22 | 14 | 1.21 KB / 2.48 KB / 2.54 KB | 0.32 KB | 2.54 KB | - |
| janela 2 | Eva | scene_rotina_a | 7 | 13 | 14 | 0.87 KB / 2.52 KB / 2.60 KB | 0.32 KB | 2.60 KB | - |
| janela 3 | Ana | scene_rotina_a | 10 | 60 | 19 | 2.50 KB / 3.99 KB / 4.12 KB | 1.34 KB | 4.12 KB | - |
| janela 3 | Bia | scene_rotina_a | 9 | 54 | 20 | 2.54 KB / 4.01 KB / 4.14 KB | 1.33 KB | 4.14 KB | - |
| janela 3 | Caio | scene_rotina_a | 10 | 50 | 19 | 2.53 KB / 4.01 KB / 4.21 KB | 1.34 KB | 4.21 KB | - |
| janela 3 | Duda | scene_rotina_a | 9 | 24 | 15 | 1.23 KB / 2.46 KB / 2.55 KB | 0.29 KB | 2.55 KB | - |
| janela 3 | Eva | scene_rotina_a | 6 | 14 | 13 | 0.89 KB / 2.53 KB / 2.64 KB | 0.31 KB | 2.64 KB | - |
| pico 10 s | Ana | scene_rotina_a | 8 | 5 | 18 | 2.05 KB / 4.00 KB / 4.10 KB | 1.40 KB | 4.10 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Bia | scene_rotina_a | 9 | 3 | 18 | 2.12 KB / 4.06 KB / 4.20 KB | 1.40 KB | 4.20 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Caio | scene_rotina_a | 7 | 3 | 18 | 2.25 KB / 4.13 KB / 4.31 KB | 1.40 KB | 4.31 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Duda | scene_rotina_a | 6 | 2 | 12 | 1.74 KB / 2.51 KB / 2.53 KB | 0.33 KB | 2.53 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Eva | scene_rotina_a | 7 | 2 | 14 | 0.85 KB / 2.44 KB / 2.56 KB | 0.30 KB | 2.56 KB | 0 0 0 0 0 0 0 0 0 0 |

| Trecho | tique p95 / máx | cones p95 / máx |
|---|---|---|
| janela 1 | 6.4 ms / 10.3 ms | 1.3 ms / 3.9 ms |
| janela 2 | 5.6 ms / 14.4 ms | 1.2 ms / 2.8 ms |
| janela 3 | 6.2 ms / 10.7 ms | 1.2 ms / 4.4 ms |
| pico 10 s | 5.4 ms / 14.4 ms | 1.1 ms / 2.8 ms |

**Metas**

- **REPROVA**: janela 1 mestre: quadro p95 <= 17 ms (33.3)
- PASSA: janela 1 mestre: nenhuma tarefa >= 200 ms (79)
- PASSA: janela 1 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Bia: nenhuma tarefa >= 200 ms (0)
- **REPROVA**: janela 1 Ana: <= 5 envios da vida em todo segundo (10)
- **REPROVA**: janela 1 Ana: envio da vida p95 <= 1536 B (gzip) (4149)
- **REPROVA**: janela 1 Bia: <= 5 envios da vida em todo segundo (10)
- **REPROVA**: janela 1 Bia: envio da vida p95 <= 1536 B (gzip) (4189)
- **REPROVA**: janela 1 Caio: <= 5 envios da vida em todo segundo (10)
- **REPROVA**: janela 1 Caio: envio da vida p95 <= 1536 B (gzip) (4173)
- **REPROVA**: janela 1 Duda: <= 5 envios da vida em todo segundo (9)
- **REPROVA**: janela 1 Duda: envio da vida p95 <= 1536 B (gzip) (2541)
- **REPROVA**: janela 1 Eva: <= 5 envios da vida em todo segundo (7)
- **REPROVA**: janela 1 Eva: envio da vida p95 <= 1536 B (gzip) (2576)
- **REPROVA**: janela 2 mestre: quadro p95 <= 17 ms (33.3)
- PASSA: janela 2 mestre: nenhuma tarefa >= 200 ms (92)
- PASSA: janela 2 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Bia: nenhuma tarefa >= 200 ms (0)
- **REPROVA**: janela 2 Ana: <= 5 envios da vida em todo segundo (10)
- **REPROVA**: janela 2 Ana: envio da vida p95 <= 1536 B (gzip) (4076)
- **REPROVA**: janela 2 Bia: <= 5 envios da vida em todo segundo (10)
- **REPROVA**: janela 2 Bia: envio da vida p95 <= 1536 B (gzip) (4121)
- **REPROVA**: janela 2 Caio: <= 5 envios da vida em todo segundo (9)
- **REPROVA**: janela 2 Caio: envio da vida p95 <= 1536 B (gzip) (4130)
- **REPROVA**: janela 2 Duda: <= 5 envios da vida em todo segundo (8)
- **REPROVA**: janela 2 Duda: envio da vida p95 <= 1536 B (gzip) (2542)
- **REPROVA**: janela 2 Eva: <= 5 envios da vida em todo segundo (7)
- **REPROVA**: janela 2 Eva: envio da vida p95 <= 1536 B (gzip) (2583)
- **REPROVA**: janela 3 mestre: quadro p95 <= 17 ms (33.3)
- PASSA: janela 3 mestre: nenhuma tarefa >= 200 ms (89)
- PASSA: janela 3 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Bia: nenhuma tarefa >= 200 ms (0)
- **REPROVA**: janela 3 Ana: <= 5 envios da vida em todo segundo (10)
- **REPROVA**: janela 3 Ana: envio da vida p95 <= 1536 B (gzip) (4084)
- **REPROVA**: janela 3 Bia: <= 5 envios da vida em todo segundo (9)
- **REPROVA**: janela 3 Bia: envio da vida p95 <= 1536 B (gzip) (4111)
- **REPROVA**: janela 3 Caio: <= 5 envios da vida em todo segundo (10)
- **REPROVA**: janela 3 Caio: envio da vida p95 <= 1536 B (gzip) (4104)
- **REPROVA**: janela 3 Duda: <= 5 envios da vida em todo segundo (9)
- **REPROVA**: janela 3 Duda: envio da vida p95 <= 1536 B (gzip) (2524)
- **REPROVA**: janela 3 Eva: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 3 Eva: envio da vida p95 <= 1536 B (gzip) (2592)
- **REPROVA**: pico mestre: quadro p95 <= 17 ms (33.2)
- PASSA: pico mestre: nenhuma tarefa >= 200 ms (80)
- PASSA: pico Ana: quadro p95 <= 17 ms (16.8)
- PASSA: pico Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Bia: quadro p95 <= 17 ms (16.8)
- PASSA: pico Bia: nenhuma tarefa >= 200 ms (0)
- **REPROVA**: pico Ana: <= 5 envios da vida em todo segundo (8)
- **REPROVA**: pico Ana: envio da vida p95 <= 1536 B (gzip) (4097)
- **REPROVA**: pico Bia: <= 5 envios da vida em todo segundo (9)
- **REPROVA**: pico Bia: envio da vida p95 <= 1536 B (gzip) (4155)
- **REPROVA**: pico Caio: <= 5 envios da vida em todo segundo (7)
- **REPROVA**: pico Caio: envio da vida p95 <= 1536 B (gzip) (4230)
- **REPROVA**: pico Duda: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: pico Duda: envio da vida p95 <= 1536 B (gzip) (2574)
- **REPROVA**: pico Eva: <= 5 envios da vida em todo segundo (7)
- **REPROVA**: pico Eva: envio da vida p95 <= 1536 B (gzip) (2495)
- PASSA: porta aberta pelo mestre chega à jogadora p95 <= 250 ms (45 chegadas) (122)
- PASSA: janela 1 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 1 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)

Prints (depois de cada janela, do mestre e da 1ª jogadora medida): [rotina-80-30-5-janela-1-mestre.png](rotina-80-30-5-janela-1-mestre.png), [rotina-80-30-5-janela-1-ana.png](rotina-80-30-5-janela-1-ana.png), [rotina-80-30-5-janela-2-mestre.png](rotina-80-30-5-janela-2-mestre.png), [rotina-80-30-5-janela-2-ana.png](rotina-80-30-5-janela-2-ana.png), [rotina-80-30-5-janela-3-mestre.png](rotina-80-30-5-janela-3-mestre.png), [rotina-80-30-5-janela-3-ana.png](rotina-80-30-5-janela-3-ana.png).
Folha de contato do balanço ao andar: [folha-do-balanco.png](folha-do-balanco.png), zoom 2.04 (casa de 130.6 px), recortes em 1, 61, 121, 180, 246, 324, 361, 422, 480, 541, 601, 660 ms.

## rotina-80-30-5-2cenas: REPROVOU

- Mesa: 2 cena(s) de 52x40 casas, 8 salas, 80 figurantes e 30 fichas com vida por cena, névoa por ficha e 6 luzes com ritmo; 5 jogadoras andando por robô (reação de ~250 ms, semente fixa).
- 3 janelas de 60 s; o tiro no pátio abre a 2ª, e os 10 s do pico saem à parte.
- Telas medidas: mestre 1920x1080 (dpr 1), zoom 0.3372 (casa de 21.6 px), 80 figurantes na tela ao começar; Ana 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar; Bia 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar. O zoom da jogadora é de prova, mais afastado que o jogo.
- Tique da vida no mestre: p95 por janela 9.4 ms, 8.9 ms, 8.4 ms; máximo 18.5 ms (p95 acima de 8 ms é o gatilho do Worker: PASSOU DO GATILHO).
- Porta aberta pelo mestre até a jogadora: p95 119 ms, máximo 174 ms (30 chegadas).
- Pico: ouviram o tiro 50 figurantes e 9 fichas (scene_rotina_a); 50 figurantes e 9 fichas (scene_rotina_b); a conta de quem ouviu levou 10.8 ms.

| Trecho | Tela | fps | quadro p95 | maior tarefa | tarefas >= 50 ms | figurantes na tela (mín / média) | desenho da vida p95 / máx |
|---|---|---|---|---|---|---|---|
| janela 1 | mestre | 49.1 | 33.5 ms | 102 ms | 70 | 80 / 80 | 0.2 ms / 0.3 ms |
| janela 1 | Ana | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.2 ms / 0.4 ms |
| janela 1 | Bia | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.2 ms / 0.2 ms |
| janela 2 | mestre | 50.5 | 33.5 ms | 77 ms | 52 | 80 / 80 | 0.2 ms / 0.6 ms |
| janela 2 | Ana | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.2 ms / 0.5 ms |
| janela 2 | Bia | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.2 ms / 0.4 ms |
| janela 3 | mestre | 49.6 | 33.5 ms | 94 ms | 66 | 80 / 80 | 0.2 ms / 0.3 ms |
| janela 3 | Ana | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.1 ms / 0.4 ms |
| janela 3 | Bia | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.1 ms / 0.3 ms |
| pico 10 s | mestre | 50.7 | 33.4 ms | 59 ms | 8 | - | 0.2 ms / 0.6 ms |
| pico 10 s | Ana | 60 | 16.8 ms | 0 ms | 0 | - | 0.2 ms / 0.5 ms |
| pico 10 s | Bia | 60 | 16.8 ms | 0 ms | 0 | - | 0.2 ms / 0.4 ms |

Envios: o "envio com vida" é a mensagem inteira que leva o campo `vida` (a meta de 1,5 KB é sobre ela); "só a vida" é o campo sozinho. Contados na chegada ao repasse da LAN de mentira (relógio do Node).

| Trecho | Jogadora | cena | envios com vida no pior segundo | segundos acima de 5 | envios (todos) no pior segundo | envio com vida, gzip médio / p95 / máx | só a vida, gzip p95 | maior envio (gzip) | figurantes novos por segundo |
|---|---|---|---|---|---|---|---|---|---|
| janela 1 | Ana | scene_rotina_a | 9 | 54 | 18 | 2.45 KB / 4.06 KB / 4.74 KB | 1.34 KB | 4.74 KB | - |
| janela 1 | Bia | scene_rotina_b | 10 | 48 | 15 | 2.38 KB / 3.97 KB / 4.12 KB | 1.34 KB | 4.12 KB | - |
| janela 1 | Caio | scene_rotina_a | 9 | 50 | 16 | 2.47 KB / 4.05 KB / 4.32 KB | 1.34 KB | 4.32 KB | - |
| janela 1 | Duda | scene_rotina_a | 8 | 27 | 13 | 1.22 KB / 2.49 KB / 2.58 KB | 0.32 KB | 2.58 KB | - |
| janela 1 | Eva | scene_rotina_b | 7 | 11 | 14 | 0.69 KB / 2.50 KB / 2.59 KB | 0.31 KB | 2.59 KB | - |
| janela 2 | Ana | scene_rotina_a | 10 | 51 | 18 | 2.40 KB / 4.02 KB / 4.21 KB | 1.37 KB | 4.21 KB | - |
| janela 2 | Bia | scene_rotina_b | 9 | 51 | 14 | 2.40 KB / 3.98 KB / 4.14 KB | 1.37 KB | 4.14 KB | - |
| janela 2 | Caio | scene_rotina_a | 10 | 53 | 18 | 2.48 KB / 4.04 KB / 4.53 KB | 1.38 KB | 4.53 KB | - |
| janela 2 | Duda | scene_rotina_a | 8 | 24 | 14 | 1.20 KB / 2.47 KB / 2.54 KB | 0.30 KB | 2.54 KB | - |
| janela 2 | Eva | scene_rotina_b | 9 | 9 | 13 | 0.81 KB / 2.51 KB / 2.65 KB | 0.30 KB | 2.65 KB | - |
| janela 3 | Ana | scene_rotina_a | 10 | 56 | 17 | 2.48 KB / 3.97 KB / 4.10 KB | 1.32 KB | 4.10 KB | - |
| janela 3 | Bia | scene_rotina_b | 9 | 57 | 14 | 2.47 KB / 3.95 KB / 4.13 KB | 1.32 KB | 4.13 KB | - |
| janela 3 | Caio | scene_rotina_a | 10 | 53 | 17 | 2.46 KB / 3.98 KB / 4.13 KB | 1.32 KB | 4.13 KB | - |
| janela 3 | Duda | scene_rotina_a | 9 | 31 | 14 | 1.24 KB / 2.48 KB / 2.57 KB | 0.33 KB | 2.57 KB | - |
| janela 3 | Eva | scene_rotina_b | 6 | 6 | 13 | 0.74 KB / 2.51 KB / 2.58 KB | 0.31 KB | 2.58 KB | - |
| pico 10 s | Ana | scene_rotina_a | 8 | 6 | 15 | 2.15 KB / 4.09 KB / 4.21 KB | 1.39 KB | 4.21 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Bia | scene_rotina_b | 7 | 5 | 14 | 2.04 KB / 3.98 KB / 4.14 KB | 1.40 KB | 4.14 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Caio | scene_rotina_a | 8 | 9 | 15 | 2.42 KB / 4.09 KB / 4.17 KB | 1.39 KB | 4.17 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Duda | scene_rotina_a | 8 | 5 | 12 | 1.27 KB / 2.45 KB / 2.50 KB | 0.31 KB | 2.50 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Eva | scene_rotina_b | 6 | 3 | 13 | 0.75 KB / 2.48 KB / 2.56 KB | 0.29 KB | 2.56 KB | 0 0 0 0 0 0 0 0 0 0 |

| Trecho | tique p95 / máx | cones p95 / máx |
|---|---|---|
| janela 1 | 9.4 ms / 13.6 ms | 2.1 ms / 4.4 ms |
| janela 2 | 8.9 ms / 18.5 ms | 2.1 ms / 4.2 ms |
| janela 3 | 8.4 ms / 17.8 ms | 2.1 ms / 10.7 ms |
| pico 10 s | 8.5 ms / 18.5 ms | 1.9 ms / 4.2 ms |

**Metas**

- **REPROVA**: janela 1 mestre: quadro p95 <= 17 ms (33.5)
- PASSA: janela 1 mestre: nenhuma tarefa >= 200 ms (102)
- PASSA: janela 1 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Bia: nenhuma tarefa >= 200 ms (0)
- **REPROVA**: janela 1 Ana: <= 5 envios da vida em todo segundo (9)
- **REPROVA**: janela 1 Ana: envio da vida p95 <= 1536 B (gzip) (4155)
- **REPROVA**: janela 1 Bia: <= 5 envios da vida em todo segundo (10)
- **REPROVA**: janela 1 Bia: envio da vida p95 <= 1536 B (gzip) (4069)
- **REPROVA**: janela 1 Caio: <= 5 envios da vida em todo segundo (9)
- **REPROVA**: janela 1 Caio: envio da vida p95 <= 1536 B (gzip) (4147)
- **REPROVA**: janela 1 Duda: <= 5 envios da vida em todo segundo (8)
- **REPROVA**: janela 1 Duda: envio da vida p95 <= 1536 B (gzip) (2549)
- **REPROVA**: janela 1 Eva: <= 5 envios da vida em todo segundo (7)
- **REPROVA**: janela 1 Eva: envio da vida p95 <= 1536 B (gzip) (2555)
- **REPROVA**: janela 2 mestre: quadro p95 <= 17 ms (33.5)
- PASSA: janela 2 mestre: nenhuma tarefa >= 200 ms (77)
- PASSA: janela 2 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Bia: nenhuma tarefa >= 200 ms (0)
- **REPROVA**: janela 2 Ana: <= 5 envios da vida em todo segundo (10)
- **REPROVA**: janela 2 Ana: envio da vida p95 <= 1536 B (gzip) (4119)
- **REPROVA**: janela 2 Bia: <= 5 envios da vida em todo segundo (9)
- **REPROVA**: janela 2 Bia: envio da vida p95 <= 1536 B (gzip) (4080)
- **REPROVA**: janela 2 Caio: <= 5 envios da vida em todo segundo (10)
- **REPROVA**: janela 2 Caio: envio da vida p95 <= 1536 B (gzip) (4136)
- **REPROVA**: janela 2 Duda: <= 5 envios da vida em todo segundo (8)
- **REPROVA**: janela 2 Duda: envio da vida p95 <= 1536 B (gzip) (2529)
- **REPROVA**: janela 2 Eva: <= 5 envios da vida em todo segundo (9)
- **REPROVA**: janela 2 Eva: envio da vida p95 <= 1536 B (gzip) (2574)
- **REPROVA**: janela 3 mestre: quadro p95 <= 17 ms (33.5)
- PASSA: janela 3 mestre: nenhuma tarefa >= 200 ms (94)
- PASSA: janela 3 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Bia: nenhuma tarefa >= 200 ms (0)
- **REPROVA**: janela 3 Ana: <= 5 envios da vida em todo segundo (10)
- **REPROVA**: janela 3 Ana: envio da vida p95 <= 1536 B (gzip) (4067)
- **REPROVA**: janela 3 Bia: <= 5 envios da vida em todo segundo (9)
- **REPROVA**: janela 3 Bia: envio da vida p95 <= 1536 B (gzip) (4044)
- **REPROVA**: janela 3 Caio: <= 5 envios da vida em todo segundo (10)
- **REPROVA**: janela 3 Caio: envio da vida p95 <= 1536 B (gzip) (4079)
- **REPROVA**: janela 3 Duda: <= 5 envios da vida em todo segundo (9)
- **REPROVA**: janela 3 Duda: envio da vida p95 <= 1536 B (gzip) (2544)
- **REPROVA**: janela 3 Eva: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 3 Eva: envio da vida p95 <= 1536 B (gzip) (2573)
- **REPROVA**: pico mestre: quadro p95 <= 17 ms (33.4)
- PASSA: pico mestre: nenhuma tarefa >= 200 ms (59)
- PASSA: pico Ana: quadro p95 <= 17 ms (16.8)
- PASSA: pico Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Bia: quadro p95 <= 17 ms (16.8)
- PASSA: pico Bia: nenhuma tarefa >= 200 ms (0)
- **REPROVA**: pico Ana: <= 5 envios da vida em todo segundo (8)
- **REPROVA**: pico Ana: envio da vida p95 <= 1536 B (gzip) (4184)
- **REPROVA**: pico Bia: <= 5 envios da vida em todo segundo (7)
- **REPROVA**: pico Bia: envio da vida p95 <= 1536 B (gzip) (4076)
- **REPROVA**: pico Caio: <= 5 envios da vida em todo segundo (8)
- **REPROVA**: pico Caio: envio da vida p95 <= 1536 B (gzip) (4187)
- **REPROVA**: pico Duda: <= 5 envios da vida em todo segundo (8)
- **REPROVA**: pico Duda: envio da vida p95 <= 1536 B (gzip) (2511)
- **REPROVA**: pico Eva: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: pico Eva: envio da vida p95 <= 1536 B (gzip) (2541)
- PASSA: porta aberta pelo mestre chega à jogadora p95 <= 250 ms (30 chegadas) (119)
- PASSA: janela 1 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 1 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)

Prints (depois de cada janela, do mestre e da 1ª jogadora medida): [rotina-80-30-5-2cenas-janela-1-mestre.png](rotina-80-30-5-2cenas-janela-1-mestre.png), [rotina-80-30-5-2cenas-janela-1-ana.png](rotina-80-30-5-2cenas-janela-1-ana.png), [rotina-80-30-5-2cenas-janela-2-mestre.png](rotina-80-30-5-2cenas-janela-2-mestre.png), [rotina-80-30-5-2cenas-janela-2-ana.png](rotina-80-30-5-2cenas-janela-2-ana.png), [rotina-80-30-5-2cenas-janela-3-mestre.png](rotina-80-30-5-2cenas-janela-3-mestre.png), [rotina-80-30-5-2cenas-janela-3-ana.png](rotina-80-30-5-2cenas-janela-3-ana.png).

