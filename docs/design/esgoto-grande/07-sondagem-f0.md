# 07. Sondagem F0: como carregar a cena nova e quanto ela pesa

19/12/2026, das 18h00 às 18h33 (hora do `date`). Só leitura e medida: nada do app mudou, nada da campanha do dono foi aberto. Os scripts da prova foram descartados no fim; a receita está aqui para o construtor da F1 refazer.

## 1. O caminho de carga (sem tocar na campanha do dono)

**Como o app abre uma aventura.** A pasta de uma aventura tem o `map.json` de cada cena e um `adventure.json` que junta as cenas (`client/src/lib/adventure.ts`, `ADVENTURE_FILE`). O texto do mapa sai de `serializeMap(mapa)` e volta por `deserializeMap(texto)` (`client/src/lib/mapFile.ts`). O "Carregar Mapa existente" do menu inicial lista as pastas de `<dados do app>/maps/`.

**Como o dono importa depois.** Menu Arquivo > "Importar mapa (pasta)…" (`handleImportFolder` em `client/src/doApp/arquivoDoEditor.tsx`, que chama `importMapFolder` em `client/src/lib/mapExport.ts`). Ele lê o `map.json` da pasta escolhida, copia a pasta inteira para `maps/<id do mapa>` e abre. Cuidado: **o destino é o `id` do mapa**. Um id igual ao de um mapa da campanha grava por cima. A cena nova precisa de um id próprio (ex.: `map_esgoto_grande_fatia`).

**Onde a cena nova deve morar.** Numa pasta fora da campanha, com `map.json` e `adventure.json`: a pasta que o "Importar mapa (pasta)…" aceita. O repo é público e a regra é não pôr mapa do dono nele. Uma cena nossa, feita por script, pode morar em `docs/design/esgoto-grande/fatia/` (`map.json` + `adventure.json`); o dono importa essa pasta. PALPITE: não achei um jeito de importar só uma cena para dentro da aventura Tasmaturi que já existe. A importação traz a aventura inteira como mapa à parte, e ligar o pino ao Castelo fica na mão do dono.

**Como o app abre a cena no navegador, sem Tauri (os ajudantes dos testes).**
- `client/e2e/helpers/mestreDeMentira.ts`, `abrirAventuraDeMentira(page, arquivos, nome, codigo)`: põe um disco de mentira na página (`arquivos` é caminho → texto) e clica em "Carregar Mapa existente" e no nome da aventura.
- `client/e2e/helpers/lanDeMentira.ts`: `mestreAbreAMesa(page, { arquivos, aventura, codigo, guardaAsGravacoes: false })`, depois `jogadoraEntra(browser, baseURL, rede, { clientId, nome, viewport, espera })` e `mestreAtribui(mestre, 'Bia', 'Lara')`. Assim a jogadora é o `player.html` de verdade, noutro contexto.
- O disco é este: `C:/appdata/maps/<id>/map.json` = `serializeMap(mapa)` e `C:/appdata/maps/<id>/adventure.json` = `{ version: 1, id, name, startSceneId: 'scene_1', scenes: [{ id: 'scene_1', name, file: 'map.json' }] }`. É o molde de `e2e/prova-bueiro.spec.ts` e de `e2e/task-jornada-inundacao.spec.ts`.

**Como montar a cena por script (o que usei e funcionou).**
- Mapa vazio: `createEmptyMap(id, nome, colunas, linhas, grade)` (`lib/mapFactory.ts`; largura e altura em casas). Usei a grade de 64 px, a do mapa do dono. O chão é um retângulo em `floor`.
- Sala com 4 paredes: `buildRoomFromDraft(idSala, [4 ids de parede], canto1, canto2, cor, 'solid', nome)` (`lib/drawingFactory.ts`) e depois `addRoom(mapa, region, walls)` (`lib/fabricaDoMapa/salas.ts`). As paredes ficam `${id}-n/l/s/o`.
- Porta: `addDoorOnWall(mapa, idDaParede, ponto, comprimento, 'normal')` (`lib/fabricaDoMapa/portas.ts`).
- Água: não há função na fábrica. É a lista `mapa.aguas` (tipo `Agua` em `types/mapa/chaoEAgua.ts`). Um rio é `{ id, tipo: 'rio', cor, largura, pontos }`, com `nivel: 'alta'`, `barra: true`, `beira: 'pedra'` e `anel: true` quando servem. Um lago é `{ tipo: 'lago', reto: true, pontos }`.
- Sala que inunda: um lago com o contorno da sala e `enchente: { sala, de, ate, segundos, limiarBarra }`. Para ela andar no teste, a ação da store `comecarEnchente(idDaAgua)` (`stores/mapa/fatiaDaEnchente.ts`).
- Comporta: `addProp(mapa, { ..., mobilia: 'comporta', cortaAgua: { segundos: 3 } })` (`lib/fabricaDoMapa/objetos.ts`), com `mobiliaVersao: 'aberta'` para a aberta. O molde está em `e2e/prova-comporta.spec.ts`.
- Escada com pino: `addStair` (`lib/fabricaDoMapa/escadas.ts`) e depois `addPin(mapa, { ...buildPin(id, ponto, 'viagem'), escadaId, destino: null })` (`lib/fabricaDoMapa/pinos.ts`). O destino fica vazio: ligar a outra cena pede o pino par.
- Gás pintado: `comPincelada(mapa.gas, { casas, modo: 'pincel', cor, piso: 0 }, { casa, largura, altura }, novoId)` (`regras/gas.ts`). Uma cor é um gás; as 3 manchas foram 3 círculos de casas da mesma cor.
- Clima: `neblina: { ligada: true, intensidade: 15, densidade: 100, cor: '#6fa452' }` e `ambiente: { fumaca: { ligada: true, intensidade: 35, cor: '#6fa452' } }`, os números do esgoto do dono.

**A prova (1 execução, 1 print lido).** Uma cena de 20 x 14 com sala, 4 paredes, porta, rio em Alta com "barra", comporta e escada com pino abriu no app do mestre sem erro. A store leu 1 água (nível `alta`), 1 sala, 1 porta, 1 comporta, 1 pino e 1 escada. No print aparecem o canal verde com beira de pedra e a sala "Câmara" com a porta. A comporta corta: rio abaixo dela, o leito aparece seco.

## 2. A medida

**Como medi.** Playwright pelo config de sempre, com o servidor de desenvolvimento (`npm run dev`, 1420) e a sonda ligada (`VITE_LAB_SONDA=1`). O navegador é o Chromium 1243 por `LAB_NAVEGADOR`. O mestre roda a 1920 x 1080 e a jogadora a 1280 x 800, os dois na mesma máquina.
- **Trabalho do quadro** = p95 da sonda `lab-quadro`: o tempo de script e desenho do quadro.
- **fps** = quadros por segundo no `requestAnimationFrame`.
- **Tarefa longa** = `longtask` do navegador.
- **Ficha andando** = arrasto de 10 casas em 1,5 s, 3 passadas no mestre e 2 na jogadora. A ficha de fato andou 640 px, 10 casas.
- **Mestre perto** = casa de uns 50 px, escala 0,79 a 0,82.
- **GPU**: as duas páginas usam a placa de verdade, "ANGLE (NVIDIA GeForce RTX 3050 6GB Laptop GPU, Direct3D11)", e **não** o SwiftShader.
- **Build**: nenhum cargo ou rustc rodava no começo nem no fim (18h29 e 18h33). A medida não pegou o build de release.

**O que a cena cheia tem.**
- 8 águas: 3 canais (um em Alta com "barra"), 2 ramais (um em Alta), 1 lago parado, 1 anel e 1 sala que inunda subindo a partir de 50%.
- 2 comportas (1 fechada cortando, 1 aberta), gás em 3 manchas, neblina e fumaça verdes no mapa inteiro, 12 fichas.

O controle "vazia" é o mesmo mapa de 180 x 120 com as salas, a escada e as fichas, mas sem nenhuma água, gás ou clima. O arquivo da cena cheia tem 10 KB a 180 x 120 e 6 KB a 40 x 30.

| Cena | Lado | Situação | Trabalho p95 | fps | Maior tarefa longa | GPU |
|---|---|---|---|---|---|---|
| 40x30 cheia | mestre | parado, mapa inteiro / perto | 0,8 / 0,8 ms | 60 / 60 | nenhuma | RTX 3050 |
| 40x30 cheia | mestre | arrasta a ficha (3 passadas) | 1,4 a 1,9 ms | 48 a 52 | 192 ms (1ª passada), depois até 114 | RTX 3050 |
| 40x30 cheia | jogadora | parada / vê o mestre mover / arrasta a dela | 0,7 / até 1,4 / até 1,3 ms | 60 / 60 / 60 | 50 ms | RTX 3050 |
| 180x120 cheia | mestre | parado, mapa inteiro / perto | 0,8 / 0,9 ms | 60 / 60 | nenhuma | RTX 3050 |
| 180x120 cheia | mestre | arrasta a ficha (3 passadas) | 1,1 a 1,8 ms | 54 a 57 | 110 ms | RTX 3050 |
| 180x120 cheia | jogadora | parada / vê o mestre mover / arrasta a dela | 0,6 / até 0,9 / 1,7 ms | 60 / 60 / 57 | 131 ms | RTX 3050 |
| 180x120 vazia | mestre | parado, mapa inteiro / perto | 0,3 / 0,3 ms | 60 / 60 | nenhuma | RTX 3050 |
| 180x120 vazia | mestre | arrasta a ficha (3 passadas) | 1,0 a 1,6 ms | 47 a 55 | 139 ms | RTX 3050 |
| 180x120 vazia | jogadora | parada / vê o mestre mover / arrasta a dela | 0,2 / até 1,1 / 1,0 ms | 60 / 60 / 58 | 111 ms | RTX 3050 |

Numa rodada anterior, igual mas com a enchente em 0%, a 1ª passada do mestre na 40x30 deu uma tarefa de **209 ms**. Nas passadas seguintes, e nas outras cenas, nenhuma passou de 160 ms.

**Contra `docs/desempenho/limites.json`.**
- Parado (mínimo de 58 fps): passa nos dois lados e nos dois tamanhos (60 fps).
- Jogadora com ficha andando (mínimo de 55 fps): passa (57 a 60).
- Mestre arrastando a ficha (mínimo de 55 fps): **não passa** (47 a 57). Mas a cena vazia reprova igual (47 a 55). Quem pesa é o próprio arrasto do mestre no servidor de desenvolvimento (o React de desenvolvimento e o painel da ficha que abre), não a água.
- Os limites do `limites.json` foram medidos no build de produção do harness (`scripts/medir-desempenho.cjs`), a 1440 com tela de 150%. Esta sondagem usou o servidor de desenvolvimento, que é mais pesado. Os números de fps não são comparáveis um a um; o trabalho do quadro é.

## 3. Veredito

- **O tamanho cabe.** O que a cena de esgoto acrescenta é pouco: o trabalho do quadro sobe de 0,3 para 0,8 ou 0,9 ms no mestre e de 0,2 para 0,6 ou 0,7 ms na jogadora. É menos de 1 ms de um orçamento de 16,7 ms.
- **40x30 e 180x120 custam o mesmo** (0,8 contra 0,8 ou 0,9 ms). O tamanho do mapa quase não pesa: pesa o que está na tela.
- **Teto razoável: 200 x 200 casas.** É o tamanho do mapa do dono e o do mapa sintético que o harness já mede (`sint200`). Acima disso não medi.
- O gás tem o próprio teto, 512 x 512 casas e 12 gases (`regras/gas.ts`), longe disso.
- **O risco não é a água, é o arrasto da ficha no mestre.** Ele faz tarefas de 60 a 190 ms em qualquer cena e chegou uma vez a 209 ms na primeira passada. Isso é anterior ao esgoto e vale para todo mapa. Se a F1 tiver de passar em "nenhuma tarefa de 200 ms ou mais", meça no build de produção pelo harness antes de culpar a cena.

## 4. O que o construtor da fatia precisa saber, e o que ficou em aberto

- **Níveis de água.** O app tem só **Baixa** (o campo ausente) e **Alta** (`nivel: 'alta'`). "Média" não existe. O meio-termo que existe é a sala que inunda, com nível de 0 a 100 e "barra" a partir de `limiarBarra`. A F1 deve usar Alta e Baixa nos canais e a enchente na cisterna e no bolsão do Tri.
- **A câmera do mestre não anda pela store.** `setCamera` muda a store, mas não o desenho. Para posicionar a câmera num teste, use a roda do mouse no ponto. O ponto na tela sai do Application que a sonda pendura (`window.__labSonda.appMestre` e `appJogador`, `stage.children[0].toGlobal`), como em `client/desempenho/mapa-grande.spec.ts`. O `boundingBox` do primeiro `canvas` da página errou o alvo e o arrasto não pegou a ficha.
- **Id único da cena** (seção 1), senão o "Importar mapa (pasta)…" grava por cima de um mapa da campanha.
- **Spec de teste fora de `client/e2e/` não roda.** Arquivo de fora não consegue importar os módulos do `client/src`. O spec da fatia tem de morar em `client/e2e/`, e a montagem da cena num módulo ao lado ou em `client/src/` (pura, sem store).
- **Não descobri:**
  - (a) Se a água e o relógio ficam em sincronia entre o mestre e a jogadora durante a enchente. Medi o custo, não a igualdade. PALPITE: igual, porque a enchente da jogadora conta do instante do pacote no relógio do mestre (`pixi/CLAUDE.md`, sala que inunda).
  - (b) Por que a 2ª passada da jogadora na 180x120 não andou (0 px nas duas cenas, cheia e vazia). PALPITE: o ponto de partida lido antes do deslize da ficha acabar. Não investiguei.
  - (c) Quanto a jogadora via da água: a visão dela cobre só a volta da ficha, e no print aparece a neblina verde, mas não confirmei um canal dentro da vista.
  - (d) Como importar só uma cena para dentro da aventura que já existe (seção 1).
  - (e) O fps no build de produção. PALPITE: melhor que o daqui, porque o harness mede ali.
