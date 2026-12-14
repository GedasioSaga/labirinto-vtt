# Peso da rotina de NPC (R0.3): a medida

Gerado de `medida.json` por `scripts/medir-desempenho.cjs` em 2026-12-14 21:53. Build de produção com a sonda.
Navegador: C:\Users\gedasio.filho\AppData\Local\ms-playwright\chromium-1243\chrome-win64\chrome.exe (153.0.8010.12); GPU: ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 6GB Laptop GPU (0x000025EC) Direct3D11 vs_5_0 ps_5_0, D3D11). **Nota:** as 6 páginas dividem a mesma máquina; o mestre de verdade roda no WebView2 do Tauri.

## rotina-80-30-5: REPROVOU

- Mesa: 1 cena(s) de 52x40 casas, 8 salas, 80 figurantes e 30 fichas com vida por cena, névoa por ficha e 6 luzes com ritmo; 5 jogadoras andando por robô (reação de ~250 ms, semente fixa).
- 3 janelas de 60 s; o tiro no pátio abre a 2ª, e os 10 s do pico saem à parte.
- Telas medidas: mestre 1920x1080 (dpr 1), zoom 0.3372 (casa de 21.6 px), 80 figurantes na tela ao começar; Ana 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar; Bia 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar. O zoom da jogadora é de prova, mais afastado que o jogo.
- Tique da vida no mestre: p95 por janela 6.2 ms, 6.4 ms, 6.1 ms; máximo 14.4 ms (p95 acima de 8 ms é o gatilho do Worker: abaixo).
- Porta aberta pelo mestre até a jogadora: p95 93 ms, máximo 121 ms (45 chegadas).
- Pico: ouviram o tiro 50 figurantes e 9 fichas (scene_rotina_a); a conta de quem ouviu levou 7.1 ms.

| Trecho | Tela | fps | quadro p95 | maior tarefa | tarefas >= 50 ms | figurantes na tela (mín / média) | desenho da vida p95 / máx |
|---|---|---|---|---|---|---|---|
| janela 1 | mestre | 58.5 | 16.8 ms | 69 ms | 6 | 80 / 80 | 0.2 ms / 0.5 ms |
| janela 1 | Ana | 59.9 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.1 ms / 0.3 ms |
| janela 1 | Bia | 59.9 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.2 ms / 0.4 ms |
| janela 2 | mestre | 58.6 | 16.8 ms | 82 ms | 9 | 80 / 80 | 0.2 ms / 0.8 ms |
| janela 2 | Ana | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.1 ms / 0.7 ms |
| janela 2 | Bia | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.2 ms / 0.7 ms |
| janela 3 | mestre | 58.3 | 16.9 ms | 68 ms | 11 | 80 / 80 | 0.2 ms / 0.4 ms |
| janela 3 | Ana | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.1 ms / 0.3 ms |
| janela 3 | Bia | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.1 ms / 0.5 ms |
| pico 10 s | mestre | 59.3 | 16.8 ms | 82 ms | 3 | - | 0.3 ms / 0.8 ms |
| pico 10 s | Ana | 60 | 16.8 ms | 0 ms | 0 | - | 0.1 ms / 0.7 ms |
| pico 10 s | Bia | 60 | 16.8 ms | 0 ms | 0 | - | 0.2 ms / 0.7 ms |

Envios: o "envio com vida" é a mensagem inteira que leva o campo `vida` (a meta de 1,5 KB é sobre ela); "só a vida" é o campo sozinho. Contados na chegada ao repasse da LAN de mentira (relógio do Node).

| Trecho | Jogadora | cena | envios com vida no pior segundo | segundos acima de 5 | envios (todos) no pior segundo | envio com vida, gzip médio / p95 / máx | só a vida, gzip p95 | maior envio (gzip) | figurantes novos por segundo |
|---|---|---|---|---|---|---|---|---|---|
| janela 1 | Ana | scene_rotina_a | 6 | 10 | 23 | 1.31 KB / 3.43 KB / 3.78 KB | 0.77 KB | 3.78 KB | - |
| janela 1 | Bia | scene_rotina_a | 6 | 12 | 21 | 1.22 KB / 3.33 KB / 3.82 KB | 0.76 KB | 3.82 KB | - |
| janela 1 | Caio | scene_rotina_a | 6 | 10 | 21 | 1.32 KB / 3.38 KB / 3.61 KB | 0.75 KB | 3.61 KB | - |
| janela 1 | Duda | scene_rotina_a | 6 | 4 | 14 | 0.69 KB / 2.29 KB / 2.42 KB | 0.17 KB | 2.42 KB | - |
| janela 1 | Eva | scene_rotina_a | 6 | 8 | 14 | 0.65 KB / 2.32 KB / 2.39 KB | 0.16 KB | 2.39 KB | - |
| janela 2 | Ana | scene_rotina_a | 6 | 17 | 21 | 1.19 KB / 3.36 KB / 3.46 KB | 0.76 KB | 3.46 KB | - |
| janela 2 | Bia | scene_rotina_a | 6 | 19 | 20 | 1.24 KB / 3.33 KB / 3.50 KB | 0.75 KB | 3.50 KB | - |
| janela 2 | Caio | scene_rotina_a | 6 | 15 | 20 | 1.21 KB / 3.29 KB / 3.42 KB | 0.75 KB | 3.42 KB | - |
| janela 2 | Duda | scene_rotina_a | 6 | 8 | 14 | 0.69 KB / 2.28 KB / 2.32 KB | 0.17 KB | 2.32 KB | - |
| janela 2 | Eva | scene_rotina_a | 6 | 11 | 16 | 0.63 KB / 2.34 KB / 2.44 KB | 0.17 KB | 2.44 KB | - |
| janela 3 | Ana | scene_rotina_a | 6 | 10 | 21 | 1.25 KB / 3.34 KB / 3.55 KB | 0.78 KB | 3.55 KB | - |
| janela 3 | Bia | scene_rotina_a | 6 | 8 | 20 | 1.25 KB / 3.36 KB / 3.59 KB | 0.78 KB | 3.59 KB | - |
| janela 3 | Caio | scene_rotina_a | 6 | 9 | 19 | 1.28 KB / 3.32 KB / 3.57 KB | 0.77 KB | 3.57 KB | - |
| janela 3 | Duda | scene_rotina_a | 6 | 7 | 14 | 0.62 KB / 2.26 KB / 2.36 KB | 0.16 KB | 2.36 KB | - |
| janela 3 | Eva | scene_rotina_a | 6 | 1 | 14 | 0.66 KB / 2.31 KB / 2.43 KB | 0.18 KB | 2.43 KB | - |
| pico 10 s | Ana | scene_rotina_a | 6 | 1 | 19 | 1.22 KB / 3.30 KB / 3.40 KB | 0.75 KB | 3.40 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Bia | scene_rotina_a | 6 | 1 | 18 | 1.02 KB / 3.24 KB / 3.35 KB | 0.76 KB | 3.35 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Caio | scene_rotina_a | 6 | 1 | 19 | 1.16 KB / 3.28 KB / 3.42 KB | 0.75 KB | 3.42 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Duda | scene_rotina_a | 5 | 0 | 12 | 0.77 KB / 2.29 KB / 2.29 KB | 0.16 KB | 2.29 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Eva | scene_rotina_a | 6 | 2 | 14 | 0.71 KB / 2.27 KB / 2.38 KB | 0.15 KB | 2.38 KB | 0 0 0 0 0 0 0 0 0 0 |

| Trecho | tique p95 / máx | cones p95 / máx |
|---|---|---|
| janela 1 | 6.2 ms / 7.9 ms | 1.2 ms / 1.5 ms |
| janela 2 | 6.4 ms / 14.4 ms | 1.2 ms / 5 ms |
| janela 3 | 6.1 ms / 7.5 ms | 1.3 ms / 2.9 ms |
| pico 10 s | 6.4 ms / 14.4 ms | 1.4 ms / 5 ms |

**Metas**

- PASSA: janela 1 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 mestre: nenhuma tarefa >= 200 ms (69)
- PASSA: janela 1 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Bia: nenhuma tarefa >= 200 ms (0)
- **REPROVA**: janela 1 Ana: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 1 Ana: envio da vida p95 <= 1536 B (gzip) (3515)
- **REPROVA**: janela 1 Bia: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 1 Bia: envio da vida p95 <= 1536 B (gzip) (3408)
- **REPROVA**: janela 1 Caio: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 1 Caio: envio da vida p95 <= 1536 B (gzip) (3463)
- **REPROVA**: janela 1 Duda: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 1 Duda: envio da vida p95 <= 1536 B (gzip) (2349)
- **REPROVA**: janela 1 Eva: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 1 Eva: envio da vida p95 <= 1536 B (gzip) (2371)
- PASSA: janela 2 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 mestre: nenhuma tarefa >= 200 ms (82)
- PASSA: janela 2 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Bia: nenhuma tarefa >= 200 ms (0)
- **REPROVA**: janela 2 Ana: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 2 Ana: envio da vida p95 <= 1536 B (gzip) (3436)
- **REPROVA**: janela 2 Bia: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 2 Bia: envio da vida p95 <= 1536 B (gzip) (3409)
- **REPROVA**: janela 2 Caio: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 2 Caio: envio da vida p95 <= 1536 B (gzip) (3366)
- **REPROVA**: janela 2 Duda: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 2 Duda: envio da vida p95 <= 1536 B (gzip) (2335)
- **REPROVA**: janela 2 Eva: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 2 Eva: envio da vida p95 <= 1536 B (gzip) (2396)
- PASSA: janela 3 mestre: quadro p95 <= 17 ms (16.9)
- PASSA: janela 3 mestre: nenhuma tarefa >= 200 ms (68)
- PASSA: janela 3 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Bia: nenhuma tarefa >= 200 ms (0)
- **REPROVA**: janela 3 Ana: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 3 Ana: envio da vida p95 <= 1536 B (gzip) (3424)
- **REPROVA**: janela 3 Bia: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 3 Bia: envio da vida p95 <= 1536 B (gzip) (3436)
- **REPROVA**: janela 3 Caio: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 3 Caio: envio da vida p95 <= 1536 B (gzip) (3400)
- **REPROVA**: janela 3 Duda: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 3 Duda: envio da vida p95 <= 1536 B (gzip) (2317)
- **REPROVA**: janela 3 Eva: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: janela 3 Eva: envio da vida p95 <= 1536 B (gzip) (2366)
- PASSA: pico mestre: quadro p95 <= 17 ms (16.8)
- PASSA: pico mestre: nenhuma tarefa >= 200 ms (82)
- PASSA: pico Ana: quadro p95 <= 17 ms (16.8)
- PASSA: pico Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Bia: quadro p95 <= 17 ms (16.8)
- PASSA: pico Bia: nenhuma tarefa >= 200 ms (0)
- **REPROVA**: pico Ana: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: pico Ana: envio da vida p95 <= 1536 B (gzip) (3379)
- **REPROVA**: pico Bia: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: pico Bia: envio da vida p95 <= 1536 B (gzip) (3322)
- **REPROVA**: pico Caio: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: pico Caio: envio da vida p95 <= 1536 B (gzip) (3358)
- PASSA: pico Duda: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: pico Duda: envio da vida p95 <= 1536 B (gzip) (2347)
- **REPROVA**: pico Eva: <= 5 envios da vida em todo segundo (6)
- **REPROVA**: pico Eva: envio da vida p95 <= 1536 B (gzip) (2329)
- PASSA: porta aberta pelo mestre chega à jogadora p95 <= 250 ms (45 chegadas) (93)
- PASSA: janela 1 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 1 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)

Prints (depois de cada janela, do mestre e da 1ª jogadora medida): [rotina-80-30-5-janela-1-mestre.png](rotina-80-30-5-janela-1-mestre.png), [rotina-80-30-5-janela-1-ana.png](rotina-80-30-5-janela-1-ana.png), [rotina-80-30-5-janela-2-mestre.png](rotina-80-30-5-janela-2-mestre.png), [rotina-80-30-5-janela-2-ana.png](rotina-80-30-5-janela-2-ana.png), [rotina-80-30-5-janela-3-mestre.png](rotina-80-30-5-janela-3-mestre.png), [rotina-80-30-5-janela-3-ana.png](rotina-80-30-5-janela-3-ana.png).
Folha de contato do balanço ao andar: [folha-do-balanco.png](folha-do-balanco.png), zoom 2.04 (casa de 130.6 px), recortes em 0, 61, 121, 182, 260, 302, 361, 447, 481, 540, 600, 661 ms.

## rotina-80-30-5-2cenas: REPROVOU

- Mesa: 2 cena(s) de 52x40 casas, 8 salas, 80 figurantes e 30 fichas com vida por cena, névoa por ficha e 6 luzes com ritmo; 5 jogadoras andando por robô (reação de ~250 ms, semente fixa).
- 3 janelas de 60 s; o tiro no pátio abre a 2ª, e os 10 s do pico saem à parte.
- Telas medidas: mestre 1920x1080 (dpr 1), zoom 0.3372 (casa de 21.6 px), 80 figurantes na tela ao começar; Ana 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar; Bia 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar. O zoom da jogadora é de prova, mais afastado que o jogo.
- Tique da vida no mestre: p95 por janela 9.4 ms, 9.9 ms, 9.1 ms; máximo 15.9 ms (p95 acima de 8 ms é o gatilho do Worker: PASSOU DO GATILHO).
- Porta aberta pelo mestre até a jogadora: p95 102 ms, máximo 117 ms (30 chegadas).
- Pico: ouviram o tiro 50 figurantes e 10 fichas (scene_rotina_a); 50 figurantes e 9 fichas (scene_rotina_b); a conta de quem ouviu levou 6.2 ms.

| Trecho | Tela | fps | quadro p95 | maior tarefa | tarefas >= 50 ms | figurantes na tela (mín / média) | desenho da vida p95 / máx |
|---|---|---|---|---|---|---|---|
| janela 1 | mestre | 57.2 | 16.9 ms | 85 ms | 27 | 80 / 80 | 0.2 ms / 0.4 ms |
| janela 1 | Ana | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.2 ms / 0.3 ms |
| janela 1 | Bia | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.2 ms / 0.3 ms |
| janela 2 | mestre | 56.8 | 16.9 ms | 86 ms | 32 | 80 / 80 | 0.2 ms / 0.7 ms |
| janela 2 | Ana | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.2 ms / 0.6 ms |
| janela 2 | Bia | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.1 ms / 0.7 ms |
| janela 3 | mestre | 56.4 | 16.9 ms | 98 ms | 38 | 80 / 80 | 0.2 ms / 3.3 ms |
| janela 3 | Ana | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.1 ms / 0.2 ms |
| janela 3 | Bia | 60 | 16.8 ms | 0 ms | 0 | 50 / 50 | 0.1 ms / 0.3 ms |
| pico 10 s | mestre | 56.9 | 16.9 ms | 68 ms | 6 | - | 0.3 ms / 0.7 ms |
| pico 10 s | Ana | 60 | 16.8 ms | 0 ms | 0 | - | 0.1 ms / 0.6 ms |
| pico 10 s | Bia | 60 | 16.8 ms | 0 ms | 0 | - | 0.2 ms / 0.7 ms |

Envios: o "envio com vida" é a mensagem inteira que leva o campo `vida` (a meta de 1,5 KB é sobre ela); "só a vida" é o campo sozinho. Contados na chegada ao repasse da LAN de mentira (relógio do Node).

| Trecho | Jogadora | cena | envios com vida no pior segundo | segundos acima de 5 | envios (todos) no pior segundo | envio com vida, gzip médio / p95 / máx | só a vida, gzip p95 | maior envio (gzip) | figurantes novos por segundo |
|---|---|---|---|---|---|---|---|---|---|
| janela 1 | Ana | scene_rotina_a | 5 | 0 | 18 | 1.34 KB / 3.40 KB / 3.69 KB | 0.76 KB | 3.69 KB | - |
| janela 1 | Bia | scene_rotina_b | 5 | 0 | 14 | 1.23 KB / 3.34 KB / 3.41 KB | 0.76 KB | 3.41 KB | - |
| janela 1 | Caio | scene_rotina_a | 5 | 0 | 18 | 1.24 KB / 3.38 KB / 3.72 KB | 0.76 KB | 3.72 KB | - |
| janela 1 | Duda | scene_rotina_a | 5 | 0 | 14 | 0.60 KB / 2.28 KB / 2.37 KB | 0.16 KB | 2.37 KB | - |
| janela 1 | Eva | scene_rotina_b | 5 | 0 | 14 | 0.42 KB / 2.24 KB / 2.39 KB | 0.16 KB | 2.39 KB | - |
| janela 2 | Ana | scene_rotina_a | 5 | 0 | 17 | 1.21 KB / 3.38 KB / 3.54 KB | 0.78 KB | 3.54 KB | - |
| janela 2 | Bia | scene_rotina_b | 5 | 0 | 14 | 1.17 KB / 3.36 KB / 3.46 KB | 0.77 KB | 3.46 KB | - |
| janela 2 | Caio | scene_rotina_a | 5 | 0 | 17 | 1.19 KB / 3.35 KB / 3.55 KB | 0.77 KB | 3.55 KB | - |
| janela 2 | Duda | scene_rotina_a | 5 | 0 | 16 | 0.64 KB / 2.27 KB / 2.36 KB | 0.17 KB | 2.36 KB | - |
| janela 2 | Eva | scene_rotina_b | 5 | 0 | 14 | 0.56 KB / 2.32 KB / 2.41 KB | 0.18 KB | 2.41 KB | - |
| janela 3 | Ana | scene_rotina_a | 5 | 0 | 17 | 1.15 KB / 3.33 KB / 3.50 KB | 0.78 KB | 3.50 KB | - |
| janela 3 | Bia | scene_rotina_b | 5 | 0 | 16 | 1.19 KB / 3.33 KB / 3.44 KB | 0.78 KB | 3.44 KB | - |
| janela 3 | Caio | scene_rotina_a | 5 | 0 | 18 | 1.23 KB / 3.33 KB / 3.55 KB | 0.78 KB | 3.55 KB | - |
| janela 3 | Duda | scene_rotina_a | 5 | 0 | 14 | 0.60 KB / 2.28 KB / 2.33 KB | 0.17 KB | 2.33 KB | - |
| janela 3 | Eva | scene_rotina_b | 5 | 0 | 14 | 0.55 KB / 2.31 KB / 2.39 KB | 0.15 KB | 2.39 KB | - |
| pico 10 s | Ana | scene_rotina_a | 5 | 0 | 16 | 1.09 KB / 3.28 KB / 3.40 KB | 0.75 KB | 3.40 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Bia | scene_rotina_b | 5 | 0 | 12 | 1.30 KB / 3.33 KB / 3.46 KB | 0.76 KB | 3.46 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Caio | scene_rotina_a | 5 | 0 | 17 | 1.18 KB / 3.37 KB / 3.50 KB | 0.75 KB | 3.50 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Duda | scene_rotina_a | 5 | 0 | 15 | 0.72 KB / 2.27 KB / 2.30 KB | 0.16 KB | 2.30 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Eva | scene_rotina_b | 5 | 0 | 13 | 0.50 KB / 2.23 KB / 2.32 KB | 0.18 KB | 2.32 KB | 0 0 0 0 0 0 0 0 0 0 |

| Trecho | tique p95 / máx | cones p95 / máx |
|---|---|---|
| janela 1 | 9.4 ms / 13.2 ms | 2.3 ms / 3.2 ms |
| janela 2 | 9.9 ms / 15.8 ms | 2.3 ms / 5.4 ms |
| janela 3 | 9.1 ms / 15.9 ms | 2.1 ms / 4.4 ms |
| pico 10 s | 9 ms / 15.8 ms | 2.5 ms / 5.4 ms |

**Metas**

- PASSA: janela 1 mestre: quadro p95 <= 17 ms (16.9)
- PASSA: janela 1 mestre: nenhuma tarefa >= 200 ms (85)
- PASSA: janela 1 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 1 Ana: envio da vida p95 <= 1536 B (gzip) (3480)
- PASSA: janela 1 Bia: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 1 Bia: envio da vida p95 <= 1536 B (gzip) (3422)
- PASSA: janela 1 Caio: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 1 Caio: envio da vida p95 <= 1536 B (gzip) (3464)
- PASSA: janela 1 Duda: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 1 Duda: envio da vida p95 <= 1536 B (gzip) (2330)
- PASSA: janela 1 Eva: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 1 Eva: envio da vida p95 <= 1536 B (gzip) (2297)
- PASSA: janela 2 mestre: quadro p95 <= 17 ms (16.9)
- PASSA: janela 2 mestre: nenhuma tarefa >= 200 ms (86)
- PASSA: janela 2 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Ana: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 2 Ana: envio da vida p95 <= 1536 B (gzip) (3464)
- PASSA: janela 2 Bia: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 2 Bia: envio da vida p95 <= 1536 B (gzip) (3439)
- PASSA: janela 2 Caio: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 2 Caio: envio da vida p95 <= 1536 B (gzip) (3431)
- PASSA: janela 2 Duda: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 2 Duda: envio da vida p95 <= 1536 B (gzip) (2328)
- PASSA: janela 2 Eva: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 2 Eva: envio da vida p95 <= 1536 B (gzip) (2377)
- PASSA: janela 3 mestre: quadro p95 <= 17 ms (16.9)
- PASSA: janela 3 mestre: nenhuma tarefa >= 200 ms (98)
- PASSA: janela 3 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Ana: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 3 Ana: envio da vida p95 <= 1536 B (gzip) (3408)
- PASSA: janela 3 Bia: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 3 Bia: envio da vida p95 <= 1536 B (gzip) (3411)
- PASSA: janela 3 Caio: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 3 Caio: envio da vida p95 <= 1536 B (gzip) (3409)
- PASSA: janela 3 Duda: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 3 Duda: envio da vida p95 <= 1536 B (gzip) (2333)
- PASSA: janela 3 Eva: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: janela 3 Eva: envio da vida p95 <= 1536 B (gzip) (2361)
- PASSA: pico mestre: quadro p95 <= 17 ms (16.9)
- PASSA: pico mestre: nenhuma tarefa >= 200 ms (68)
- PASSA: pico Ana: quadro p95 <= 17 ms (16.8)
- PASSA: pico Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Bia: quadro p95 <= 17 ms (16.8)
- PASSA: pico Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Ana: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: pico Ana: envio da vida p95 <= 1536 B (gzip) (3359)
- PASSA: pico Bia: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: pico Bia: envio da vida p95 <= 1536 B (gzip) (3412)
- PASSA: pico Caio: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: pico Caio: envio da vida p95 <= 1536 B (gzip) (3450)
- PASSA: pico Duda: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: pico Duda: envio da vida p95 <= 1536 B (gzip) (2320)
- PASSA: pico Eva: <= 5 envios da vida em todo segundo (5)
- **REPROVA**: pico Eva: envio da vida p95 <= 1536 B (gzip) (2283)
- PASSA: porta aberta pelo mestre chega à jogadora p95 <= 250 ms (30 chegadas) (102)
- PASSA: janela 1 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 1 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)

Prints (depois de cada janela, do mestre e da 1ª jogadora medida): [rotina-80-30-5-2cenas-janela-1-mestre.png](rotina-80-30-5-2cenas-janela-1-mestre.png), [rotina-80-30-5-2cenas-janela-1-ana.png](rotina-80-30-5-2cenas-janela-1-ana.png), [rotina-80-30-5-2cenas-janela-2-mestre.png](rotina-80-30-5-2cenas-janela-2-mestre.png), [rotina-80-30-5-2cenas-janela-2-ana.png](rotina-80-30-5-2cenas-janela-2-ana.png), [rotina-80-30-5-2cenas-janela-3-mestre.png](rotina-80-30-5-2cenas-janela-3-mestre.png), [rotina-80-30-5-2cenas-janela-3-ana.png](rotina-80-30-5-2cenas-janela-3-ana.png).

