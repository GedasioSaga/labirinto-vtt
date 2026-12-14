# Peso da rotina de NPC (R0.3): a medida

Gerado de `medida.json` por `scripts/medir-desempenho.cjs` em 2026-12-14 22:55. Build de produção com a sonda.
Navegador: C:\Users\gedasio.filho\AppData\Local\ms-playwright\chromium-1243\chrome-win64\chrome.exe (153.0.8010.12); GPU: ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 6GB Laptop GPU (0x000025EC) Direct3D11 vs_5_0 ps_5_0, D3D11). **Nota:** as 6 páginas dividem a mesma máquina; o mestre de verdade roda no WebView2 do Tauri.


## Antes e depois (14/12/2026 19:55, auditoria e escada)

Três medidas com o mesmo caso (`rotina-80-30-5`), build de produção, headless, 3 janelas de 60 s:
- **Antes**: commit 1e82c5e88.
- **A**: commit bd5cb3894, o código que ficou. A vida difunde na tarefa logo depois do tique (`setTimeout` 0), e a visão vai em pixel inteiro.
- **B**: igual ao A, mas com a vida esperando um quadro (17 ms). Foi uma tentativa, e o código voltou para o A.

**Os números do resto deste arquivo são da medida B** (a última que rodou), não do código que ficou. A medida B pode ter pego trabalho de outro agente ainda não commitado (`lib/agua`, `lib/nevoa/faseDoPacote.ts`).

Desde a auditoria, o tiro do pico tem alcance de 400 casas: ouviram 80 figurantes e 30 fichas por cena. Antes, eram 50 e 9-10, então o pico ficou mais pesado que o de antes.

| Medida | Antes 1 cena | A 1 cena | B 1 cena | Antes 2 cenas | A 2 cenas | B 2 cenas |
|---|---|---|---|---|---|---|
| Envio com vida, p95 gzip (pior jogadora) | 3,4-3,5 KB | 0,97-1,07 KB | 1,39-1,49 KB | 3,4-3,5 KB | 1,0-1,4 KB | 1,34-1,43 KB |
| Envios da vida no pior segundo (saída do mestre) | 6 | 6 (só a Eva, 1 segundo, j3) | 6 (3 segundos) | 5 | 5 | 5 |
| Mestre: quadro p95 / p99 | 16,8-16,9 / 17-33,4 | 16,8 / 16,9-33,3 | 16,8-33,4 / 33,4-50 | 16,9 / 33,4-50 | 16,9-33,4 / 33,5-66,6 | 16,9-33,3 / 33,4-50 |
| Mestre: tarefas > 50 ms por min | 6-11 | 1-4 | 3-13 | 27-38 | 6-37 | 9-11 |
| Tique p95 / máx | 6,1-6,4 / 14,4 | 4,6-6,4 / 20 | 4,0-4,6 / 19,5 | 9,1-9,9 / 15,9 | 7,7-10,4 / 32,8 | 6,1-10,1 / 38,6 |
| Jogadoras: quadro p95 | 16,8 | 16,8 | 16,8 | 16,8 | 16,8 | 16,8 |
| Porta até a jogadora, p95 | 93 ms | 92 ms | 87 ms | 102 ms | 84 ms | 95 ms |

- **Repasse da LAN de mentira** (chegada no Node menos saída no mestre, envios com vida): p95 de 2 a 20 ms por jogadora, e as saídas e as chegadas têm a mesma contagem. O 6 nasce no mestre, não no repasse.
- **Marcas e ondas**: a Ana recebeu e desenhou 9 marcas e 1 onda a partir do pico (0 na janela 1, antes do tiro). Cones e avisos no desenho dela: p95 de 0,1 ms, máximo de 0,7 ms. No mestre: p95 de 0,1-0,2 ms.
- **O que ainda reprova**:
  - Mestre com 2 cenas, depois do tiro que todos ouvem: quadro p95 de 33 ms. Antes do tiro (janela 1) fica em 16,9 ms. A causa não foi achada: esperar um quadro (B) não resolveu.
  - 1 cena: um segundo com 6 envios da vida, para uma só jogadora (Eva na A).
  - Tique de 2 cenas: p95 acima de 8 ms (o gatilho do Worker), e o máximo chega a 33-39 ms no pico.
- O degrau 3 da escada (recorte guardado, figurante só contra o polígono, figurante a cada 400 ms) não foi feito.

## rotina-80-30-5: REPROVOU

- Navegador headless (`LAB_DES_JANELA=1` abre com janela).
- Mesa: 1 cena(s) de 52x40 casas, 8 salas, 80 figurantes e 30 fichas com vida por cena, névoa por ficha e 6 luzes com ritmo; 5 jogadoras andando por robô (reação de ~250 ms, semente fixa).
- 3 janelas de 60 s; o tiro no pátio abre a 2ª, e os 10 s do pico saem à parte.
- Telas medidas: mestre 1920x1080 (dpr 1), zoom 0.3372 (casa de 21.6 px), 80 figurantes na tela ao começar; Ana 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar; Bia 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar. O zoom da jogadora é de prova, mais afastado que o jogo.
- Tique da vida no mestre: p95 por janela 4.6 ms, 4.5 ms, 4.2 ms; máximo 19.5 ms (p95 acima de 8 ms é o gatilho do Worker: abaixo).
- Porta aberta pelo mestre até a jogadora: p95 87 ms, máximo 102 ms (45 chegadas).
- Pico: ouviram o tiro 80 figurantes e 30 fichas (scene_rotina_a); a conta de quem ouviu levou 16.7 ms.

O p95 do quadro fica preso no vsync (16,7 ms); o p99 e as tarefas longas por minuto mostram os soluços. "Cones e avisos" é o pedaço do desenho da vida gasto nos cones, nas marcas e nas ondas; "marcas / ondas" é quantas chegaram e foram desenhadas desde a abertura da página.

| Trecho | Tela | fps | quadro p50 / p95 / p99 | maior tarefa | tarefas >= 50 ms (por min) | figurantes na tela (mín / média) | desenho da vida p95 / máx | cones e avisos p95 / máx | marcas / ondas |
|---|---|---|---|---|---|---|---|---|---|
| janela 1 | mestre | 58.2 | 16.7 ms / 16.8 ms / 33.4 ms | 58 ms | 3 (3) | 80 / 80 | 0.2 ms / 3.4 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 1 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.3 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 1 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.3 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 2 | mestre | 57.3 | 16.7 ms / 16.9 ms / 33.4 ms | 55 ms | 7 (7) | 80 / 80 | 0.2 ms / 0.9 ms | 0.1 ms / 0.8 ms | 30 / 1 |
| janela 2 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.7 ms | 0.1 ms / 0.7 ms | 9 / 1 |
| janela 2 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.6 ms | 0.1 ms / 0.6 ms | 9 / 1 |
| janela 3 | mestre | 54.6 | 16.7 ms / 33.4 ms / 50 ms | 63 ms | 13 (13) | 80 / 80 | 0.2 ms / 0.3 ms | 0.1 ms / 0.2 ms | 30 / 1 |
| janela 3 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.3 ms | 0.1 ms / 0.2 ms | 9 / 1 |
| janela 3 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.4 ms | 0.1 ms / 0.4 ms | 9 / 1 |
| pico 10 s | mestre | 56.6 | 16.7 ms / 16.9 ms / 33.5 ms | 55 ms | 3 (17.9) | - | 0.2 ms / 0.9 ms | 0.1 ms / 0.8 ms | 30 / 1 |
| pico 10 s | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | - | 0.1 ms / 0.7 ms | 0.1 ms / 0.7 ms | 9 / 1 |
| pico 10 s | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | - | 0.1 ms / 0.6 ms | 0.1 ms / 0.6 ms | 9 / 1 |

Envios: o "envio com vida" é a mensagem inteira que leva o campo `vida` (a meta de 1,5 KB é sobre ela); "só a vida" é o campo sozinho. "Na chegada" conta no repasse da LAN de mentira (relógio do Node); "na saída" conta no carimbo do mestre (`Date.now()` quando a mensagem sai), que é a meta. "Partes nos maiores" são os campos que mais pesam nos 5% maiores envios com vida (JSON cru).

| Trecho | Jogadora | cena | envios com vida no pior segundo (chegada / saída) | segundos acima de 5 (saída) | envios (todos) no pior segundo | envio com vida, gzip médio / p95 / máx | só a vida, gzip p95 | maior envio (gzip) | partes nos maiores | figurantes novos por segundo |
|---|---|---|---|---|---|---|---|---|---|---|
| janela 1 | Ana | scene_rotina_a | 5 / 5 | 0 | 22 | 0.92 KB / 0.96 KB / 1.65 KB | 0.80 KB | 1.65 KB | vision 1.7 KB, vida 1.7 KB, map.tokens 0.3 KB | - |
| janela 1 | Bia | scene_rotina_a | 6 / 6 | 1 | 22 | 0.93 KB / 1.34 KB / 1.60 KB | 0.78 KB | 1.60 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 1 | Caio | scene_rotina_a | 5 / 5 | 0 | 22 | 0.95 KB / 1.46 KB / 2.03 KB | 0.79 KB | 2.03 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 1 | Duda | scene_rotina_a | 5 / 5 | 0 | 15 | 0.24 KB / 0.57 KB / 0.62 KB | 0.16 KB | 0.62 KB | vision 2.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 1 | Eva | scene_rotina_a | 5 / 5 | 0 | 14 | 0.27 KB / 0.61 KB / 0.66 KB | 0.17 KB | 0.66 KB | vision 2.2 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 2 | Ana | scene_rotina_a | 5 / 5 | 0 | 21 | 0.92 KB / 1.34 KB / 1.54 KB | 0.79 KB | 1.54 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 2 | Bia | scene_rotina_a | 5 / 5 | 0 | 23 | 0.91 KB / 1.34 KB / 1.54 KB | 0.79 KB | 1.54 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 2 | Caio | scene_rotina_a | 6 / 5 | 0 | 21 | 0.93 KB / 1.39 KB / 1.70 KB | 0.79 KB | 1.70 KB | vision 2.5 KB, vida 1.8 KB, map.tokens 0.2 KB | - |
| janela 2 | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.25 KB / 0.58 KB / 0.65 KB | 0.15 KB | 0.65 KB | vision 2.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 2 | Eva | scene_rotina_a | 6 / 5 | 0 | 14 | 0.26 KB / 0.60 KB / 0.67 KB | 0.16 KB | 0.67 KB | vision 2.2 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 3 | Ana | scene_rotina_a | 5 / 5 | 0 | 19 | 0.92 KB / 1.31 KB / 1.50 KB | 0.78 KB | 1.50 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 3 | Bia | scene_rotina_a | 6 / 6 | 1 | 20 | 0.92 KB / 1.34 KB / 1.49 KB | 0.77 KB | 1.49 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 3 | Caio | scene_rotina_a | 5 / 5 | 0 | 21 | 0.93 KB / 1.36 KB / 1.53 KB | 0.77 KB | 1.53 KB | vision 2.5 KB, vida 1.7 KB, map.tokens 0.3 KB | - |
| janela 3 | Duda | scene_rotina_a | 5 / 5 | 0 | 13 | 0.27 KB / 0.61 KB / 0.66 KB | 0.17 KB | 0.66 KB | vision 2.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 3 | Eva | scene_rotina_a | 6 / 6 | 1 | 14 | 0.27 KB / 0.60 KB / 0.67 KB | 0.17 KB | 0.67 KB | vision 2.2 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| pico 10 s | Ana | scene_rotina_a | 5 / 5 | 0 | 20 | 0.87 KB / 1.14 KB / 1.47 KB | 0.76 KB | 1.47 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.1 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Bia | scene_rotina_a | 5 / 5 | 0 | 18 | 0.86 KB / 0.94 KB / 1.39 KB | 0.76 KB | 1.39 KB | vida 2.0 KB, vision 1.7 KB, map.tokens 0.4 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Caio | scene_rotina_a | 6 / 5 | 0 | 18 | 0.91 KB / 1.42 KB / 1.70 KB | 0.76 KB | 1.70 KB | vision 2.6 KB, vida 2.2 KB, map.tokens 0.2 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.28 KB / 0.60 KB / 0.65 KB | 0.14 KB | 0.65 KB | vision 2.1 KB, vida 0.3 KB, map.tokens 0.1 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Eva | scene_rotina_a | 5 / 5 | 0 | 14 | 0.23 KB / 0.24 KB / 0.61 KB | 0.13 KB | 0.61 KB | vision 1.1 KB, vida 0.2 KB, map.tokens 0.1 KB | 0 0 0 0 0 0 0 0 0 0 |

| Trecho | tique p95 / máx | cones p95 / máx |
|---|---|---|
| janela 1 | 4.6 ms / 10.9 ms | 0.8 ms / 1.7 ms |
| janela 2 | 4.5 ms / 19.5 ms | 0.8 ms / 2.2 ms |
| janela 3 | 4.2 ms / 6.5 ms | 0.7 ms / 2.9 ms |
| pico 10 s | 4 ms / 19.5 ms | 0.7 ms / 2.2 ms |

Atraso do repasse (chegada no Node menos saída no mestre, envios com vida): Ana p50 0 ms / p95 2 ms / máx 60 ms (942 saídas, 942 chegadas); Bia p50 2 ms / p95 7 ms / máx 78 ms (932 saídas, 932 chegadas); Caio p50 4 ms / p95 13 ms / máx 73 ms (921 saídas, 921 chegadas); Duda p50 5 ms / p95 17 ms / máx 89 ms (677 saídas, 677 chegadas); Eva p50 7 ms / p95 20 ms / máx 56 ms (613 saídas, 613 chegadas).

**Metas**

- PASSA: janela 1 mestre: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 mestre: nenhuma tarefa >= 200 ms (58)
- PASSA: janela 1 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Ana: envio da vida p95 <= 1536 B (gzip) (986)
- **REPROVA**: janela 1 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (6)
- PASSA: janela 1 Bia: envio da vida p95 <= 1536 B (gzip) (1374)
- PASSA: janela 1 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Caio: envio da vida p95 <= 1536 B (gzip) (1493)
- PASSA: janela 1 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Duda: envio da vida p95 <= 1536 B (gzip) (580)
- PASSA: janela 1 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Eva: envio da vida p95 <= 1536 B (gzip) (620)
- PASSA: janela 2 mestre: quadro p95 <= 17 ms (16.9)
- PASSA: janela 2 mestre: nenhuma tarefa >= 200 ms (55)
- PASSA: janela 2 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Ana: envio da vida p95 <= 1536 B (gzip) (1370)
- PASSA: janela 2 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Bia: envio da vida p95 <= 1536 B (gzip) (1370)
- PASSA: janela 2 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Caio: envio da vida p95 <= 1536 B (gzip) (1421)
- PASSA: janela 2 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Duda: envio da vida p95 <= 1536 B (gzip) (592)
- PASSA: janela 2 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Eva: envio da vida p95 <= 1536 B (gzip) (612)
- **REPROVA**: janela 3 mestre: quadro p95 <= 17 ms (33.4)
- PASSA: janela 3 mestre: nenhuma tarefa >= 200 ms (63)
- PASSA: janela 3 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Ana: envio da vida p95 <= 1536 B (gzip) (1344)
- **REPROVA**: janela 3 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (6)
- PASSA: janela 3 Bia: envio da vida p95 <= 1536 B (gzip) (1373)
- PASSA: janela 3 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Caio: envio da vida p95 <= 1536 B (gzip) (1392)
- PASSA: janela 3 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Duda: envio da vida p95 <= 1536 B (gzip) (622)
- **REPROVA**: janela 3 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (6)
- PASSA: janela 3 Eva: envio da vida p95 <= 1536 B (gzip) (618)
- PASSA: pico mestre: quadro p95 <= 17 ms (16.9)
- PASSA: pico mestre: nenhuma tarefa >= 200 ms (55)
- PASSA: pico Ana: quadro p95 <= 17 ms (16.8)
- PASSA: pico Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Bia: quadro p95 <= 17 ms (16.8)
- PASSA: pico Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Ana: envio da vida p95 <= 1536 B (gzip) (1163)
- PASSA: pico Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Bia: envio da vida p95 <= 1536 B (gzip) (963)
- PASSA: pico Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Caio: envio da vida p95 <= 1536 B (gzip) (1455)
- PASSA: pico Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Duda: envio da vida p95 <= 1536 B (gzip) (616)
- PASSA: pico Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Eva: envio da vida p95 <= 1536 B (gzip) (248)
- PASSA: porta aberta pelo mestre chega à jogadora p95 <= 250 ms (45 chegadas) (87)
- PASSA: janela 1 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 1 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)

Prints (depois de cada janela, do mestre e da 1ª jogadora medida): [rotina-80-30-5-janela-1-mestre.png](rotina-80-30-5-janela-1-mestre.png), [rotina-80-30-5-janela-1-ana.png](rotina-80-30-5-janela-1-ana.png), [rotina-80-30-5-janela-2-mestre.png](rotina-80-30-5-janela-2-mestre.png), [rotina-80-30-5-janela-2-ana.png](rotina-80-30-5-janela-2-ana.png), [rotina-80-30-5-janela-3-mestre.png](rotina-80-30-5-janela-3-mestre.png), [rotina-80-30-5-janela-3-ana.png](rotina-80-30-5-janela-3-ana.png).
Folha de contato do balanço ao andar: [folha-do-balanco.png](folha-do-balanco.png), zoom 2.04 (casa de 130.6 px), recortes em 1, 61, 123, 205, 241, 301, 409, 422, 481, 542, 609, 660 ms.

## rotina-80-30-5-2cenas: REPROVOU

- Navegador headless (`LAB_DES_JANELA=1` abre com janela).
- Mesa: 2 cena(s) de 52x40 casas, 8 salas, 80 figurantes e 30 fichas com vida por cena, névoa por ficha e 6 luzes com ritmo; 5 jogadoras andando por robô (reação de ~250 ms, semente fixa).
- 3 janelas de 60 s; o tiro no pátio abre a 2ª, e os 10 s do pico saem à parte.
- Telas medidas: mestre 1920x1080 (dpr 1), zoom 0.3372 (casa de 21.6 px), 80 figurantes na tela ao começar; Ana 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar; Bia 1920x1080 (dpr 1), zoom 0.4031 (casa de 25.8 px), 50 figurantes na tela ao começar. O zoom da jogadora é de prova, mais afastado que o jogo.
- Tique da vida no mestre: p95 por janela 7 ms, 7.5 ms, 6.1 ms; máximo 38.6 ms (p95 acima de 8 ms é o gatilho do Worker: abaixo).
- Porta aberta pelo mestre até a jogadora: p95 95 ms, máximo 114 ms (30 chegadas).
- Pico: ouviram o tiro 80 figurantes e 30 fichas (scene_rotina_a); 80 figurantes e 30 fichas (scene_rotina_b); a conta de quem ouviu levou 18.7 ms.

O p95 do quadro fica preso no vsync (16,7 ms); o p99 e as tarefas longas por minuto mostram os soluços. "Cones e avisos" é o pedaço do desenho da vida gasto nos cones, nas marcas e nas ondas; "marcas / ondas" é quantas chegaram e foram desenhadas desde a abertura da página.

| Trecho | Tela | fps | quadro p50 / p95 / p99 | maior tarefa | tarefas >= 50 ms (por min) | figurantes na tela (mín / média) | desenho da vida p95 / máx | cones e avisos p95 / máx | marcas / ondas |
|---|---|---|---|---|---|---|---|---|---|
| janela 1 | mestre | 57 | 16.7 ms / 16.9 ms / 33.4 ms | 68 ms | 9 (9) | 80 / 80 | 0.2 ms / 0.3 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 1 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.3 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 1 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.2 ms | 0 / 0 |
| janela 2 | mestre | 56.4 | 16.7 ms / 33.2 ms / 33.5 ms | 91 ms | 11 (11) | 80 / 80 | 0.2 ms / 0.9 ms | 0.1 ms / 0.7 ms | 30 / 1 |
| janela 2 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.9 ms | 0.1 ms / 0.7 ms | 9 / 1 |
| janela 2 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.8 ms | 0.1 ms / 0.6 ms | 9 / 1 |
| janela 3 | mestre | 55.6 | 16.7 ms / 33.3 ms / 33.5 ms | 72 ms | 10 (10) | 80 / 80 | 0.2 ms / 1.4 ms | 0.1 ms / 1.3 ms | 30 / 1 |
| janela 3 | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.3 ms | 0.1 ms / 0.2 ms | 9 / 1 |
| janela 3 | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | 50 / 50 | 0.1 ms / 0.2 ms | 0.1 ms / 0.1 ms | 9 / 1 |
| pico 10 s | mestre | 54.5 | 16.7 ms / 33.2 ms / 50 ms | 91 ms | 5 (30) | - | 0.2 ms / 0.9 ms | 0.2 ms / 0.7 ms | 30 / 1 |
| pico 10 s | Ana | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | - | 0.2 ms / 0.9 ms | 0.1 ms / 0.7 ms | 9 / 1 |
| pico 10 s | Bia | 60 | 16.7 ms / 16.8 ms / 16.9 ms | 0 ms | 0 (0) | - | 0.2 ms / 0.8 ms | 0.1 ms / 0.6 ms | 9 / 1 |

Envios: o "envio com vida" é a mensagem inteira que leva o campo `vida` (a meta de 1,5 KB é sobre ela); "só a vida" é o campo sozinho. "Na chegada" conta no repasse da LAN de mentira (relógio do Node); "na saída" conta no carimbo do mestre (`Date.now()` quando a mensagem sai), que é a meta. "Partes nos maiores" são os campos que mais pesam nos 5% maiores envios com vida (JSON cru).

| Trecho | Jogadora | cena | envios com vida no pior segundo (chegada / saída) | segundos acima de 5 (saída) | envios (todos) no pior segundo | envio com vida, gzip médio / p95 / máx | só a vida, gzip p95 | maior envio (gzip) | partes nos maiores | figurantes novos por segundo |
|---|---|---|---|---|---|---|---|---|---|---|
| janela 1 | Ana | scene_rotina_a | 5 / 5 | 0 | 19 | 0.95 KB / 1.39 KB / 1.66 KB | 0.79 KB | 1.66 KB | vision 2.5 KB, vida 1.7 KB, map.tokens 0.3 KB | - |
| janela 1 | Bia | scene_rotina_b | 5 / 5 | 0 | 15 | 0.94 KB / 1.36 KB / 1.43 KB | 0.78 KB | 1.43 KB | vision 2.5 KB, vida 1.7 KB, map.tokens 0.3 KB | - |
| janela 1 | Caio | scene_rotina_a | 5 / 5 | 0 | 19 | 0.94 KB / 1.34 KB / 1.75 KB | 0.79 KB | 1.75 KB | vision 2.6 KB, vida 1.7 KB, map.tokens 0.3 KB | - |
| janela 1 | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.24 KB / 0.57 KB / 0.63 KB | 0.16 KB | 0.63 KB | vision 2.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 1 | Eva | scene_rotina_b | 5 / 5 | 0 | 15 | 0.26 KB / 0.59 KB / 0.67 KB | 0.17 KB | 0.67 KB | vision 2.2 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 2 | Ana | scene_rotina_a | 5 / 5 | 0 | 20 | 0.93 KB / 1.39 KB / 1.48 KB | 0.78 KB | 1.48 KB | vision 2.5 KB, vida 1.7 KB, map.tokens 0.3 KB | - |
| janela 2 | Bia | scene_rotina_b | 5 / 5 | 0 | 14 | 0.92 KB / 1.32 KB / 1.43 KB | 0.78 KB | 1.43 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 2 | Caio | scene_rotina_a | 5 / 5 | 0 | 18 | 0.91 KB / 1.30 KB / 1.50 KB | 0.78 KB | 1.50 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 2 | Duda | scene_rotina_a | 5 / 5 | 0 | 15 | 0.24 KB / 0.57 KB / 0.63 KB | 0.15 KB | 0.63 KB | vision 2.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 2 | Eva | scene_rotina_b | 5 / 5 | 0 | 14 | 0.26 KB / 0.58 KB / 0.66 KB | 0.16 KB | 0.66 KB | vision 2.2 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 3 | Ana | scene_rotina_a | 5 / 5 | 0 | 17 | 0.92 KB / 1.35 KB / 1.50 KB | 0.78 KB | 1.50 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 3 | Bia | scene_rotina_b | 5 / 5 | 0 | 14 | 0.90 KB / 1.30 KB / 1.41 KB | 0.77 KB | 1.41 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 3 | Caio | scene_rotina_a | 5 / 5 | 0 | 18 | 0.91 KB / 1.34 KB / 1.51 KB | 0.77 KB | 1.51 KB | vision 2.6 KB, vida 1.6 KB, map.tokens 0.3 KB | - |
| janela 3 | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.24 KB / 0.59 KB / 0.64 KB | 0.15 KB | 0.64 KB | vision 2.1 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| janela 3 | Eva | scene_rotina_b | 5 / 5 | 0 | 14 | 0.26 KB / 0.61 KB / 0.69 KB | 0.17 KB | 0.69 KB | vision 2.2 KB, vida 0.2 KB, map.tokens 0.1 KB | - |
| pico 10 s | Ana | scene_rotina_a | 5 / 5 | 0 | 17 | 0.89 KB / 1.12 KB / 1.48 KB | 0.77 KB | 1.48 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.2 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Bia | scene_rotina_b | 5 / 5 | 0 | 13 | 0.89 KB / 1.31 KB / 1.39 KB | 0.77 KB | 1.39 KB | vision 2.5 KB, vida 1.6 KB, map.tokens 0.3 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Caio | scene_rotina_a | 5 / 5 | 0 | 17 | 0.86 KB / 0.93 KB / 1.42 KB | 0.77 KB | 1.42 KB | vida 2.2 KB, vision 0.8 KB, map.tokens 0.3 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Duda | scene_rotina_a | 5 / 5 | 0 | 14 | 0.24 KB / 0.25 KB / 0.58 KB | 0.14 KB | 0.58 KB | vision 2.1 KB, vida 0.2 KB, map.tokens 0.1 KB | 0 0 0 0 0 0 0 0 0 0 |
| pico 10 s | Eva | scene_rotina_b | 5 / 5 | 0 | 13 | 0.30 KB / 0.62 KB / 0.66 KB | 0.15 KB | 0.66 KB | vision 2.2 KB, vida 0.3 KB, map.tokens 0.1 KB | 0 0 0 0 0 0 0 0 0 0 |

| Trecho | tique p95 / máx | cones p95 / máx |
|---|---|---|
| janela 1 | 7 ms / 14.6 ms | 1.4 ms / 4.8 ms |
| janela 2 | 7.5 ms / 38.6 ms | 1.6 ms / 2.9 ms |
| janela 3 | 6.1 ms / 11 ms | 1.3 ms / 1.8 ms |
| pico 10 s | 10.1 ms / 38.6 ms | 1.9 ms / 2.9 ms |

Atraso do repasse (chegada no Node menos saída no mestre, envios com vida): Ana p50 1 ms / p95 3 ms / máx 76 ms (949 saídas, 949 chegadas); Bia p50 3 ms / p95 7 ms / máx 78 ms (939 saídas, 939 chegadas); Caio p50 5 ms / p95 11 ms / máx 81 ms (929 saídas, 929 chegadas); Duda p50 7 ms / p95 15 ms / máx 84 ms (741 saídas, 741 chegadas); Eva p50 8 ms / p95 19 ms / máx 55 ms (601 saídas, 601 chegadas).

**Metas**

- PASSA: janela 1 mestre: quadro p95 <= 17 ms (16.9)
- PASSA: janela 1 mestre: nenhuma tarefa >= 200 ms (68)
- PASSA: janela 1 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 1 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 1 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Ana: envio da vida p95 <= 1536 B (gzip) (1428)
- PASSA: janela 1 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Bia: envio da vida p95 <= 1536 B (gzip) (1395)
- PASSA: janela 1 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Caio: envio da vida p95 <= 1536 B (gzip) (1373)
- PASSA: janela 1 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Duda: envio da vida p95 <= 1536 B (gzip) (584)
- PASSA: janela 1 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 1 Eva: envio da vida p95 <= 1536 B (gzip) (605)
- **REPROVA**: janela 2 mestre: quadro p95 <= 17 ms (33.2)
- PASSA: janela 2 mestre: nenhuma tarefa >= 200 ms (91)
- PASSA: janela 2 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 2 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 2 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Ana: envio da vida p95 <= 1536 B (gzip) (1419)
- PASSA: janela 2 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Bia: envio da vida p95 <= 1536 B (gzip) (1355)
- PASSA: janela 2 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Caio: envio da vida p95 <= 1536 B (gzip) (1335)
- PASSA: janela 2 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Duda: envio da vida p95 <= 1536 B (gzip) (582)
- PASSA: janela 2 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 2 Eva: envio da vida p95 <= 1536 B (gzip) (593)
- **REPROVA**: janela 3 mestre: quadro p95 <= 17 ms (33.3)
- PASSA: janela 3 mestre: nenhuma tarefa >= 200 ms (72)
- PASSA: janela 3 Ana: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Bia: quadro p95 <= 17 ms (16.8)
- PASSA: janela 3 Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: janela 3 Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Ana: envio da vida p95 <= 1536 B (gzip) (1379)
- PASSA: janela 3 Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Bia: envio da vida p95 <= 1536 B (gzip) (1336)
- PASSA: janela 3 Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Caio: envio da vida p95 <= 1536 B (gzip) (1368)
- PASSA: janela 3 Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Duda: envio da vida p95 <= 1536 B (gzip) (609)
- PASSA: janela 3 Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: janela 3 Eva: envio da vida p95 <= 1536 B (gzip) (622)
- **REPROVA**: pico mestre: quadro p95 <= 17 ms (33.2)
- PASSA: pico mestre: nenhuma tarefa >= 200 ms (91)
- PASSA: pico Ana: quadro p95 <= 17 ms (16.8)
- PASSA: pico Ana: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Bia: quadro p95 <= 17 ms (16.8)
- PASSA: pico Bia: nenhuma tarefa >= 200 ms (0)
- PASSA: pico Ana: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Ana: envio da vida p95 <= 1536 B (gzip) (1142)
- PASSA: pico Bia: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Bia: envio da vida p95 <= 1536 B (gzip) (1338)
- PASSA: pico Caio: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Caio: envio da vida p95 <= 1536 B (gzip) (956)
- PASSA: pico Duda: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Duda: envio da vida p95 <= 1536 B (gzip) (259)
- PASSA: pico Eva: <= 5 envios da vida em todo segundo (saída do mestre) (5)
- PASSA: pico Eva: envio da vida p95 <= 1536 B (gzip) (630)
- PASSA: porta aberta pelo mestre chega à jogadora p95 <= 250 ms (30 chegadas) (95)
- PASSA: janela 1 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 1 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 2 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Ana: >= 40 figurantes na tela o tempo todo (condição da medida) (50)
- PASSA: janela 3 Bia: >= 40 figurantes na tela o tempo todo (condição da medida) (50)

Prints (depois de cada janela, do mestre e da 1ª jogadora medida): [rotina-80-30-5-2cenas-janela-1-mestre.png](rotina-80-30-5-2cenas-janela-1-mestre.png), [rotina-80-30-5-2cenas-janela-1-ana.png](rotina-80-30-5-2cenas-janela-1-ana.png), [rotina-80-30-5-2cenas-janela-2-mestre.png](rotina-80-30-5-2cenas-janela-2-mestre.png), [rotina-80-30-5-2cenas-janela-2-ana.png](rotina-80-30-5-2cenas-janela-2-ana.png), [rotina-80-30-5-2cenas-janela-3-mestre.png](rotina-80-30-5-2cenas-janela-3-mestre.png), [rotina-80-30-5-2cenas-janela-3-ana.png](rotina-80-30-5-2cenas-janela-3-ana.png).

