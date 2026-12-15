# Peso da multidão no app de verdade (R0.4)

15/12/2026, de 15h00 a 18h15 (hora do `date`). Código: a main em `e870b6f45` (antes) e com o conserto dos envios (`ae7ee4f96`), montados pelo `tmp/noite-0640/montar-app.sh` com `VITE_LAB_SONDA=1` e `VERSAO=0.6.43` (`tmp/noite-0640/app044/labirinto-044a.exe` e `-044b.exe`; sem o Google, sem instalador, identificador `com.labirinto.noite44`).

## A frase para o dono

> **Cabem 80: o mestre ficou em 16,8 ms de 17 no primeiro minuto (no monitor da placa NVIDIA), a Ana em 8,5 a 16,8 ms o tempo todo. Mas depois de 2 minutos de mesa o mestre sobe para 33 a 50 ms, porque ele fica mais lento com o tempo de jogo.** Abaixo de 17 ms a tela fica lisa.
>
> O que pesa com o tempo não é a multidão em si: é o mestre juntar, a cada passo, a memória do que cada ficha já viu, e essa conta cresce sozinha (de 0,1 s para 1,7 s a cada 10 s, em 4 minutos). A multidão faz o mestre refazer essas vistas mais vezes, e piora a curva. Pela régua do R0.4 o mestre reprova; o próximo passo é deixar essa conta incremental (degrau 3), e não baixar para 60 ou 40.

Decisão do dono (15/12 18:12, "eu já gostei do resultado, vá em frente"): a medida parou aqui, sem o degrau 3, sem 60 e 40 e sem a rodada de "atrás de outra janela".

**Fora de foco (6 min minimizado):** com o WebView2 sem o freio de segundo plano, a vida não congela: nenhum salto de 1 s ou de 1 min, nada muda depois dos 5 min. Mas a régua reprova: só 19% dos intervalos entre tiques ficaram em até 250 ms (p50 273 ms, p95 339 ms) e a porta chegou à jogadora em p95 259 ms (meta 250). A causa é a carga do mestre, não o freio: com a janela na frente, no mesmo minuto, já eram 50% (p50 250 ms, p95 285 ms). Gráfico: `fora/grafico-minimizado.png`.

**Prints** (pasta `c-80/`): `ana-zoom-de-prova.png`, legenda "zoom de prova, mais afastado que o jogo" (zoom 0,403, casa de 25,8 px, 50 figurantes na tela); `ana-zoom-de-jogo.png`, o zoom normal de jogo (zoom 0,99, casa de 63 px).

## Resultado contra a régua

| Meta | Mestre (app) | Ana e Bia (Chromium) | Passa? |
|---|---|---|---|
| quadro p95 <= 17 ms | 16,8 a 25,1 ms na 1ª janela; 33 a 50 ms na 2ª e na 3ª | 8,5 ms (120 Hz) e 16,8 ms (60 Hz) em todas | **mestre não**, jogadoras sim |
| nenhuma tarefa >= 200 ms | maior 174 ms (`c-80`, janela 1); nas outras, 50 a 105 ms | 0 | sim |
| <= 5 envios da vida em todo segundo (saída) | antes do conserto: 9 segundos acima (6 e 7); depois: 0 em 4 medidas | - | **sim, depois do conserto** |
| envio com vida p95 <= 1,5 KB (gzip) | pior p95 1.487 B (pico, `a-80-depois`), meta 1.536 B; o maior envio, 1,74 KB | - | sim, perto do limite |
| tique da vida p95 <= 8 ms | 4,9 a 6,7 ms na 1ª janela; 7,7 a 9,9 ms na 2ª e na 3ª (pico até 11,7) | - | **não** depois da 1ª janela |
| porta até a jogadora p95 <= 250 ms | 84 a 144 ms na 1ª janela; 292 a 309 ms na 3ª (`a-80-depois`, `b-80`) | - | **não** depois da 1ª janela |

## Como foi medido

- **O mestre é o app de prova** (Tauri 2 + WebView2 158.0.4370.61), lido pela porta de depuração 9333 (`WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-port=9333"`). **As 5 jogadoras são páginas do Chromium 153** (`chromium-1243`, headless, na RTX) nesta mesma máquina, entrando pelo endereço da LAN do app (`http://<IP>:7777/player`, o servidor Rust de verdade). As 6 telas dividem a mesma máquina: o mestre real, sozinho no PC dele, tem mais folga.
- **Campanha:** só a CÓPIA `%APPDATA%\com.labirinto.noite44` (feita de `noite41`, sem `nuvem/` nem `contas/`); `com.labirinto.app` não foi tocada. A mesa do R0.3 entra por arquivo semeado na cópia (`client/desempenho/rotina-no-app/semear.ts`): o mesmo mapa de 8 salas do `peso-da-rotina.spec.ts`, com as 4 áreas do R1.1 somando 80 figurantes (as 80 chegaram ao mestre em todas as rodadas), 30 fichas em ronda e as fichas das 5 jogadoras.
- **O roteiro** (`client/desempenho/rotina-no-app/medir.ts`, sempre pelo `scripts/pesado.cjs`): o mestre abre a aventura e a mesa pelos cliques de verdade (Carregar Mapa existente, Grupo, Abrir mesa online), as 5 entram pelo formulário e o mestre clica "Atribuir" em cada uma. Os robôs andam como gente (~250 ms de reação, erro de mão, semente fixa) e mandam o `token.move` pelo socket da própria página. 3 janelas de 60 s; a 2ª abre com o tiro no pátio (80 figurantes e 30 fichas ouviram), e os 10 s do pico saem à parte; a porta norte do pátio abre e fecha 5 vezes por janela (só Ana, Bia e Caio a veem: 15 chegadas por janela).
- **O que se lê:** quadros (rAF) e tarefas longas no mestre e na Ana e na Bia (1920x1080); os envios com `vida` na SAÍDA do mestre (cada `invoke('net_send')`, que no Windows sai por `fetch` ao `ipc.localhost`, carimbado na página do mestre) e na CHEGADA à página dela (o quadro do WebSocket); o tamanho depois do gzip; o tique da vida e o intervalo entre tiques (o `darPasso` embrulhado); a porta, do clique à 1ª mensagem dela com a porta mudada.
- **Nota da máquina:** notebook i7-13650HX (14 núcleos, 20 threads), 32 GB, Intel UHD + RTX 3050 6 GB Laptop, 3 monitores. **O WebView2 usa a placa do monitor em que a janela abre** (o Windows escolhe onde ela abre): monitor A, 1920x1080 a 125%, Intel UHD, 120 Hz (passa a 60 Hz sozinho); monitor B, 1920x1080 a 125%, RTX, 60 Hz; monitor C, 2560x1080 a 100%, RTX, 60 Hz. As jogadoras sempre na RTX (os argumentos do R0.3). Outros agentes rodavam testes na mesma máquina; toda rodada passou pela trava do `pesado.cjs`.
- **Limite conhecido:** nas rodadas de peso, o ajudante de janela (`janela.ts`) pegava a janela oculta de 16x16 do Tauri, não a do app (achado e corrigido antes das rodadas fora de foco): "maximizar" e "pôr por cima" não valeram, e a janela do app ficou onde e como o Windows abriu. Ela ficou visível (`visibilityState` = visible ao fim de toda janela) e a medida vale; o monitor de cada rodada é o que a própria página relatou.

## As 6 medidas de peso

| Pasta | Código | Monitor do mestre | Gente | Mestre p95 por janela (1 / 2 / 3) | CPU do mestre (ms por s) | Envios > 5 | Porta p95 (1 / 2 / 3) |
|---|---|---|---|---|---|---|---|
| `a-80-antes` | main | A (Intel, 120 Hz) | 80 | 24,8 / 33,4 / 41,7 | 677 / 787 / 864 | **9 segundos** (6 e 7) | 84 / 201 / 300 |
| `a-80-depois` | conserto | A (Intel, 120 Hz) | 80 | 25,1 / 41,6 / 41,7 | 739 / 839 / 853 | 0 | 134 / 131 / 292 |
| `b-80` | conserto | B (RTX, 60 Hz) | 80 | **16,8** / 33,4 / 50,1 | 504 / 680 / 810 | 0 | 96 / 208 / 309 |
| `b-sem-gente` | conserto | B (RTX, 60 Hz) | 0 | **16,8 / 16,8 / 16,9** | 547 / 587 / 633 | 0 | 90 / 80 / 116 |
| `c-80` | conserto, `--force_high_performance_gpu` | C (RTX, 60 Hz) | 80 | **16,9** / 33,5 / 49,9 | 595 / 767 / 809 | 0 | 84 / 127 / 207 |
| `c-sem-gente` | conserto | C (RTX, 60 Hz) | 0 | 33,4 / 33,4 / 50 | 728 / 733 / 798 | 0 | 144 / 93 / 163 |

- **As jogadoras passam em todas:** Ana e Bia em 8,5 ms (120 Hz) ou 16,8 ms (60 Hz), nenhuma tarefa longa, CPU de 110 a 230 ms por s.
- **O mestre começa bem e piora com o tempo de mesa**, com ou sem multidão: a CPU dele sobe de 500 a 740 ms por segundo na 1ª janela para 800 a 860 na 3ª. No mesmo monitor B, sem gente ele fica em 16,8 ms nas 3 janelas (CPU 547 a 633); com 80, piora a partir da 2ª. No monitor C (mais largo, mais mapa na tela), nem sem gente ele passa.
- O monitor A (Intel) é o pior: 25 ms já na 1ª janela. Forçar a RTX pelo argumento do WebView2 (`c-80`) não mudou a curva.

## Por que o mestre piora com o tempo

Dois perfis de CPU do mestre (10 s cada, fora da medida): um logo depois dos robôs começarem (`a-80-depois/mestre-peso.cpuprofile.gz`) e um depois das 3 janelas (`c-80/mestre-peso-fim.cpuprofile.gz`).

| Onde (ms de CPU em 10 s) | Começo | Fim (4 min depois) |
|---|---|---|
| `broadcast` (a tela de cada jogadora) | 1.942 | 3.394 |
| dentro dele, `inheritFromTokens` (`net/sessao/memoriaNaSessao.ts:245`) | **135** | **1.719** |
| React do mestre (o editor refeito a cada mudança do mapa) | 2.685 | 2.250 |
| Pixi (`_tick`) | 1.082 | 791 |
| IPC do Tauri (`fetch`) | 454 | 374 |
| ocioso | 1.734 | 1.464 |

- `inheritFromTokens` soma à memória do jogador o que cada ficha dele já viu, antes de cada recorte. Ela chama `mergeExploration` (`lib/exploration.ts:623`), que compara cada anel da ficha com todos os anéis já guardados (`into.rings.some(sameRing || ringCovers)`): a conta cresce com o número de anéis, e os anéis crescem a cada passo dos robôs. Em 4 minutos ela foi de 1% para 15% do tempo amostrado do mestre.
- A multidão pesa por cima disso: o passo da gente refaz o recorte de toda jogadora que lê a vida (5 vezes por segundo), e cada recorte paga essa memória de novo. Sem gente, o mesmo crescimento aparece, mais devagar (547 para 633 ms por s, contra 504 para 810 com 80).
- O React do mestre refeito a cada mudança do mapa (27% no começo) já estava no R0.3; não cresce com o tempo.

**A escada (seção 4):** degrau 1 feito (envios). Degrau 2 não precisou (envio p95 <= 1.487 B). **Degrau 3 (mestre lento) é o próximo e não foi feito aqui:** o que a medida aponta é tornar o `inheritFromTokens`/`mergeExploration` incremental (guardar até que anel de cada ficha já foi somado), e não o recorte da gente. Degrau 4 não precisa (jogadoras passam). **A quantidade não baixou**: a régua manda baixar só no último degrau, e `b-sem-gente` contra `b-80` mostra que, sem esse conserto, baixar a gente só adia a piora.

## Os envios acima de 5 por segundo: causa e conserto

- **Causa 1 (no app e no navegador):** o relógio da vida armava o próximo tique no fim do tique (`stores/vidaStore.ts`, `armarOProximoTique`), mas a vida só SAI na difusão, uma tarefa depois. Quando essa saída esperava atrás de outras tarefas (no app, o IPC do Tauri e o React; saída de 30 a 230 ms depois do tique) e a seguinte saía na hora, as duas ficavam a 16 a 150 ms uma da outra. Em `a-80-antes`: 1.096 de 3.622 intervalos abaixo de 200 ms, menor de 16 ms, 9 segundos com 6 ou 7 envios.
- **Conserto (`ae7ee4f96`):** o relógio arma o próximo tique num `setTimeout` 0 armado depois do `darPasso`, que roda depois da difusão do tique (a ponte arma a dela durante o passo). O próximo tique conta da saída da vida, não do fim do tique. Sem tocar `net/`. `vidaStore.test.ts` e `hostSession.vidaSecreta.test.ts`: 41 de 41 verdes.
- **Depois:** 0 segundo acima de 5 em 4 medidas (12 janelas e 4 picos, 5 jogadoras cada). Ainda sobram de 2% a 5% dos intervalos abaixo de 200 ms (menor de 61 a 79 ms): a saída de uma jogadora às vezes espera a resposta do IPC da mensagem anterior dela (a fila por conexão do `saidaNaPonte.ts`), e 6 vezes em 3 minutos a vida saiu duas vezes no mesmo tique (a vista dela mudou e a vida feita já tinha mais de 400 ms, `VIDA_FEITA_SERVE_MS`). Nenhum segundo passou de 5. Efeito colateral medido: com o mestre carregado, o tique passa de ~210 para ~250 ms entre um e outro; o passo conta o tempo que passou, então a gente anda igual, com menos atualizações.
- **Causa 2 (só a medida do navegador):** os "6 e 7 envios" do R1.3 caíam todos no segundo 59: o `peso-da-rotina.spec.ts` arredondava a janela (60,03 a 60,10 s) e somava os últimos 35 a 100 ms no último segundo. Consertado no mesmo commit (o último segundo é o pedaço que sobra).

## O mestre fora de foco

- **A opção certa no Windows** (documentação conferida pelo Context7): o `backgroundThrottling` da janela do Tauri 2 **não funciona no Windows** ("Linux / Windows / Android: Unsupported"; só WebKit no macOS 14+ e iOS 17+). O caminho é o `additionalBrowserArgs` da janela (`tauri.conf.json`), que vai ao WebView2 como `AdditionalBrowserArguments`. A medida usou os mesmos argumentos pela variável `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` (que o WebView2 soma aos do app): `--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,CalculateNativeWinOcclusion,IntensiveWakeUpThrottling --disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding` (o wry já põe os três primeiros de fábrica; quem troca o valor tem de repô-los). **Cuidado ao adotar:** webviews com argumentos diferentes não podem dividir a mesma pasta de dados, então as 4 janelas extras criadas no Rust (`janela_batalha.rs`, `janela_preludio.rs`, `janela_sons.rs`, `visao_jogador.rs`) teriam de levar os mesmos argumentos (`WebviewWindowBuilder::additional_browser_args`), senão não abrem. Não foi mudado aqui.
- **A rodada** (`fora/medida-fora-sem-freio.json`, app `-044b`, 80 figurantes, 5 jogadoras andando): 60 s com a janela na frente, 6 min minimizada (o Windows confirmou: `IsIconic` = verdadeiro no teste do ajudante de janela), 30 s de volta. Com esses argumentos a página do mestre continua `visible` mesmo minimizada. A porta norte abriu e fechou a cada 20 s.

| Fase | Intervalos entre tiques | Em até 250 ms | p50 / p95 / máx | Porta p95 / máx (chegadas) |
|---|---|---|---|---|
| na frente, 60 s | 236 | 50% | 250 / 285 / 305 ms | 129 / 157 ms (9) |
| **minimizada, 6 min** | 1.288 | **19%** | 273 / 339 / 2.829 ms | **259** / 363 ms (54) |
| de volta, 30 s | 98 | 3% | 298 / 371 / 402 ms | 196 / 334 ms (3) |

- O único intervalo grande (2,8 s) foi aos 9 s de minimizada, uma vez; depois dos 5 min nada muda (o gráfico passa da marca dos 5 min sem degrau).
- **Por que reprova mesmo sem freio:** o tique agora conta da saída da vida (o conserto dos envios), e com o mestre carregado a saída leva 40 a 60 ms depois do tique: o intervalo fica em ~250 a 290 ms, na frente ou minimizado. Antes do conserto o tique ficava em ~206 a 218 ms (p50), mas passava de 5 envios por segundo. A régua dos 250 ms foi pensada para pegar o freio (saltos de 1 s e de 1 min), e esse freio não apareceu.
- **Não medido** (ordem do dono): o app como está hoje, sem esses argumentos; e os 6 min atrás de outra janela (a mesma rodada gravou essa fase no JSON, p95 356 ms, mas fica fora deste relatório). A vida não foi pausada fora de foco; o recado "Com o Labirinto minimizado, a gente de fundo para; ela volta quando você voltar à janela." só vale se essa pausa for adotada.

## Medida do conserto (`a-80-depois`, monitor A), em detalhe

Tique, porta e envios por jogadora da 1ª janela (as outras estão no `medida-peso.json` da pasta):

| Trecho | Tela | fps | quadro p50 / p95 / p99 | maior tarefa | tarefas >= 50 ms | CPU ms/s | figurantes na tela (média) |
|---|---|---|---|---|---|---|---|
| janela 1 | mestre | 80.2 | 8.4 / 25.1 / 41.8 | 0 ms | 0 | 738.8 | 80 |
| janela 1 | Ana | 119.9 | 8.3 / 8.5 / 8.6 | 0 ms | 0 | 210.4 | 50 |
| janela 1 | Bia | 119.9 | 8.3 / 8.5 / 8.5 | 0 ms | 0 | 207.9 | 50 |
| janela 2 (tiro) | mestre | 65.3 | 8.4 / 41.6 / 58.3 | 57 ms | 2 | 838.8 | 80 |
| janela 2 (tiro) | Ana | 119.3 | 8.3 / 8.5 / 8.6 | 0 ms | 0 | 210.3 | 50 |
| janela 2 (tiro) | Bia | 119.1 | 8.3 / 8.5 / 8.6 | 0 ms | 0 | 210.9 | 50 |
| pico 10 s | mestre | 65.1 | 8.4 / 41.5 / 58.3 | 57 ms | 2 | 829.9 | - |
| pico 10 s | Ana | 119.3 | 8.3 / 8.5 / 8.5 | 0 ms | 0 | 204.8 | - |
| pico 10 s | Bia | 119.1 | 8.3 / 8.5 / 8.6 | 0 ms | 0 | 207.4 | - |
| janela 3 | mestre | 61.8 | 8.4 / 41.7 / 66.6 | 50 ms | 3 | 852.7 | 80 |
| janela 3 | Ana | 119 | 8.3 / 8.5 / 8.6 | 0 ms | 0 | 209.1 | 50 |
| janela 3 | Bia | 118.6 | 8.3 / 8.5 / 16.5 | 0 ms | 0 | 210.8 | 50 |

| Trecho | tique p95 / máx | intervalo entre tiques p50 / p95 / máx | porta p95 / máx (n) |
|---|---|---|---|
| janela 1 | 6.5 / 9.5 ms | 250 / 298 / 342 ms | 134 / 135 ms (15) |
| janela 2 | 9.7 / 45.9 ms | 266 / 322 / 413 ms | 131 / 183 ms (15) |
| pico | 10.7 / 45.9 ms (ouvir 21.9 ms) | - | - |
| janela 3 | 8.5 / 13 ms | 271 / 326 / 359 ms | 292 / 314 ms (15) |

| Trecho | Jogadora | vida no pior segundo (saída / chegada) | segundos > 5 | menor intervalo entre saídas | intervalos < 200 ms | saída depois do tique p50 / máx | envio com vida gzip média / p95 / máx |
|---|---|---|---|---|---|---|---|
| janela 1 | Ana | 5 / 5 | 0 | 168 ms | 12 de 236 | 43 / 200 ms | 0.91 / 1.29 / 1.58 KB |
| janela 1 | Bia | 5 / 5 | 0 | 155 ms | 17 de 236 | 44 / 202 ms | 0.91 / 1.30 / 1.74 KB |
| janela 1 | Caio | 5 / 5 | 0 | 124 ms | 5 de 235 | 41 / 207 ms | 0.89 / 0.95 / 1.56 KB |
| janela 1 | Duda | 5 / 5 | 0 | 155 ms | 7 de 184 | 43 / 190 ms | 0.25 / 0.56 / 0.64 KB |
| janela 1 | Eva | 5 / 5 | 0 | 190 ms | 2 de 160 | 42 / 177 ms | 0.24 / 0.28 / 0.63 KB |
| pico | Ana | 4 / 4 | 0 | 141 ms | 2 de 33 | 67 / 236 ms | 0.97 / 1.45 / 1.53 KB |
| pico | Bia | 4 / 4 | 0 | 142 ms | 3 de 33 | 63 / 247 ms | 0.92 / 1.10 / 1.46 KB |

Robôs: Ana 587 passos aceitos de 587, Bia 596, Caio 606, Duda 624, Eva 617; nenhum erro de página.

## O que ficou de fora

- Por ordem do dono (15/12 18:12), parou aqui: o degrau 3 da escada (o `inheritFromTokens` incremental) e, com ele, a medida de 60 e 40 pessoas; o fora de foco sem os argumentos e atrás de outra janela.
- O mestre num PC só dele: aqui as 6 telas dividiam a máquina, e outros agentes rodavam testes ao mesmo tempo (a trava do `pesado.cjs` segura só os comandos pesados).
- Um teste de jogadora num celular (decisão de 24/10: só PC).
- Os perfis de CPU são do build minificado: os nomes do React e da sessão saíram dos mapas do bundle (`main-*.js`, `fabrica-*.js`); `broadcast` e `inheritFromTokens` aparecem com o nome.

## Arquivos

- `RELATORIO.md` (este), uma pasta por medida com `medida-peso.json` (números, saídas cruas da vida e tiques crus), os prints das janelas (`janela-N-mestre.png`, `janela-N-ana.png`) e os da Ana; `fora/` com a medida fora de foco (`medida-fora-sem-freio.json`) e o gráfico.
- Os scripts: `client/desempenho/rotina-no-app/semear.ts`, `medir.ts` e `janela.ts` (comando no cabeçalho de cada um).

## Degrau 3: a herança da memória parou de crescer (15/12/2026, 18h39)

- **Causa:** `mergeExploration` (`client/src/lib/exploration.ts`) comparava, a cada recorte, todo anel lembrado da ficha com todo anel do jogador (`into.rings.some(sameRing || ringCovers)`). Pelo vão da porta aberta cada passo dá um anel novo, as duas listas crescem juntas com o tempo de mesa e a conta cresce com o quadrado delas, 5 vezes por segundo por jogadora.
- **Conserto:** a soma guarda, por par (memória do jogador, memória da ficha), quantos anéis da ficha já decidiu; a próxima só confere os novos. Volta a conferir todos quando um dos arrays de anéis é trocado (todo `forget*` troca o array) ou a área proibida muda. O resultado é o mesmo: a memória final tem os mesmos anéis e vértices.
- **Prova sem o app** (`client/src/net/hostSession.herancaDaMemoria.desempenho.test.ts`, projeto `desempenho`; mesa do R0.4 por 4 min de relógio falso, porta norte abrindo e fechando): ms dentro de `mergeExploration` por 10 s, antes 21, 27, 61, 129, 211, 258 (aos 10, 20, 60, 120, 180 e 240 s; teste vermelho); depois 18, 16, 15, 15, 15, 15. A memória do jogador chega a 214 anéis / 1.999 vértices nos dois. A difusão inteira aos 240 s: 538 ms antes, 291 ms depois.
- A medida no app com o conserto não foi feita nesta rodada.

## Medida depois do degrau 3 (15/12/2026, 19h05 a 19h12)

> **Cabem 80: o mestre ficou em 16,8 ms de 17 nas 3 janelas (no monitor da placa NVIDIA), e não piora mais com o tempo de mesa; a Ana em 16,8 ms, a Bia também.** Nenhuma travada de 200 ms em ninguém: a maior tarefa do mestre foi de 58 ms, uma só, no tiro no pátio.

- **Código:** a main em `7517581b7` (com o conserto da herança, `b6b917b6b`), exportada por `git archive` para `tmp/noite-0640/src045` e montada pelo `montar-app.sh` com `VITE_LAB_SONDA=1` e `VERSAO=0.6.43` (`tmp/noite-0640/app045/labirinto-045.exe`, identificador `com.labirinto.noite44`, sem o Google). A cópia `noite44` foi semeada de novo pelo `semear.ts` (80 figurantes); `com.labirinto.app` não foi tocada.
- **Como:** o mesmo roteiro (`medir.ts --modo peso --monitor-x 2800 --perfil`), 1 rodada de 3 janelas de 60 s, o tiro no pátio abrindo a 2ª. As 5 jogadoras no Chromium 153 (`chromium-1243`).
- **Placa e monitor do mestre:** NVIDIA GeForce RTX 3050 Laptop (ANGLE D3D11), monitor de x = 2560, 1536x864 lógicos a 125% e 60 Hz: o mesmo monitor B da `b-80` (16,8 ms na 1ª janela). A janela abriu maximizada ali (conferido pelo user32 aos 186 s: maximizada, não minimizada) e a página ficou `visible` ao fim de cada janela.
- **Uma tentativa anterior não vale** e ficou fora daqui (`tmp/noite-0640/r045/invalida-minimizada/`): a janela do mestre ficou minimizada durante a medida (o user32 deu `IsIconic` = verdadeiro aos 170 s; o `janela.ts` não minimiza, então veio de fora). Ela deu 33,5 / 49,9 / 33,5 ms no mestre e não entra na conta.

| Meta | Mestre (app) | Ana e Bia (Chromium) | Passa? |
|---|---|---|---|
| quadro p95 <= 17 ms | 16,8 / 16,8 / 16,8 ms (p99 16,9 a 17,0; pico 16,8) | 16,8 ms nas 3 janelas e no pico (60 Hz) | **sim** |
| nenhuma tarefa >= 200 ms | maior 0 / 58 / 0 ms (só 1 tarefa >= 50 ms, no tiro) | 0 | **sim** |
| <= 5 envios da vida em todo segundo | 5 no pior segundo, saída e chegada, nas 5 jogadoras; 0 segundos acima | - | **sim** |
| envio com vida p95 <= 1,5 KB (gzip) | pior p95 1.364 B (Caio, janela 2; no pico, Bia 1.351 B); o maior envio, 1,72 KB | - | **sim** |
| tique da vida p95 <= 8 ms | 3,9 / 5,1 / 5,0 ms (pico 4,5; máx 22,3 no tiro) | - | **sim** |
| porta até a jogadora p95 <= 250 ms | 162 / 103 / 89 ms (15 chegadas por janela) | - | **sim** |

| Janela | Tela | fps | quadro p50 / p95 / p99 | maior tarefa | CPU ms/s |
|---|---|---|---|---|---|
| 1 | mestre | 59,5 | 16,7 / 16,8 / 16,9 | 0 ms | 536 |
| 1 | Ana / Bia | 60 / 60 | 16,7 / 16,8 / 16,9 | 0 ms | 123 / 120 |
| 2 (tiro) | mestre | 59,4 | 16,7 / 16,8 / 16,9 | 58 ms | 517 |
| 2 (tiro) | Ana / Bia | 60 / 60 | 16,7 / 16,8 / 16,9 | 0 ms | 120 / 117 |
| 3 | mestre | 59,4 | 16,7 / 16,8 / 17,0 | 0 ms | 535 |
| 3 | Ana / Bia | 60 / 60 | 16,7 / 16,8 / 16,9 | 0 ms | 133 / 128 |

- **A curva ficou plana:** a CPU do mestre ficou em 536, 517 e 535 ms por segundo nas 3 janelas; no mesmo monitor, antes do conserto (`b-80`), subia de 504 para 680 e 810, e o quadro de 16,8 para 33,4 e 50,1 ms. O intervalo entre tiques ficou em p50 228 a 230 ms e p95 249 a 250 ms (na `a-80-depois`, p50 250 a 271 e p95 298 a 326).
- **Envios por jogadora:** 4 a 5 por segundo para todas, nunca 6; vida gzip média 0,92 KB (Ana, Bia, Caio) e 0,24 KB (Duda, Eva, longe da multidão). A porta chega a Ana, Bia e Caio (as que a veem); as 10 "perdidas" por janela são Duda e Eva, que não a veem, como nas medidas anteriores.
- **Robôs:** Ana 693 passos aceitos de 693, Bia 706, Caio 706, Duda 703, Eva 694; nenhum erro de página.
- **Limite:** uma rodada só (ordem do dono), no monitor da NVIDIA. O monitor da Intel (A, 120 Hz), o pior antes, não foi medido de novo. As 6 telas dividiram a máquina, como antes.
- **Arquivos:** `b-80-degrau3/medida-peso.json`, os prints das janelas e da Ana, e os perfis de CPU do começo e do fim (`mestre-peso.cpuprofile.gz`, `mestre-peso-fim.cpuprofile.gz`), fora das janelas de medida.
