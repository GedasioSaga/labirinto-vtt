# HANDOFF (curto; histórico em docs/arquivo/HANDOFF-2026.md)

Atualizado em 20/12/2026 12:29 (hora do `date`).

## GOAL de 20/12 (em curso; texto em `docs/planos/goal-2026-12-20.md`)
- **Objetivo:** terminar sozinho tudo o que está aberto: automação, esgoto grande, população, mobília por sala, fechamento. Pedido extra do dono: quando o esgoto terminar, colocar o mapa no programa principal dele (com o app fechado e com backup). NUNCA publicar sem a palavra dele.
- **Estado atual (12:29), vale sobre os de 11:20, 09:49 e 08:04 abaixo:** **0.6.54 PUBLICADA às 12:27 a pedido do dono** (release `e566401b3` no branch `release/0.6.54`, snapshot da main `bd514c35b`; `latest.json` público 0.6.54, 4 arquivos, conferido por mim; build 16 min; trava toda verde; main segue com 0.6.9 de propósito, o bump vive no branch de release; o próximo release repete o molde de `tmp/rel-0.6.54/`). **Cópia de teste do esgoto INSTALADA no app do dono (11:31):** 2 arquivos novos em `maps/map_90fb8fc5-...` (nome "Esgoto Grande (cópia de teste 20/12)"), nada mais mudou, backup do índice em `C:\Users\gedasio.filho\labirinto-backup-esgoto-2026-12-20\`; a 0.6.53 lia só para leitura (formato 6); com a 0.6.54 instalada abre inteira (ninguém abriu no app real). **Regressão das plantas CONSERTADA (12:05):** 62 tapetes da sala de estar pobre (`93061f55e`) e a densidade 92,3% → 97,3% (`f944ce152`, efeito: cômodo fora da régua volta ao peça a peça); robô dos móveis da planta 15 asserções verdes. **Aberto:** `planta/planta.robo.test.ts` falha em 1 de 200 sementes (31x15 rico moderno, menos de 4 plantas; é do gerador de 19/12, não da 0.6.54); 49 quartos `catreEBau` e 38 jantares `fogoPobre` fora da régua. **Em voo:** só o esgoto T3b rodada 1 (`a048bfebd6645a873`, spec inteiro rodando; relatório não chegou). **Fila:** esgoto T3b rodadas 2 e 3, T4, JL2, T5 (e instalar o mapa FINAL no app com backup); volta curta da loja e 3ª da cozinha; salas grandes esparsas; `opcoes.quantidade`; fechamento (guarda, `conferir-repo-publico`, suíte completa UMA vez, tabela final). Disco 15 GB livres às 12:28.
- **Estado de 11:20 (anterior), vale onde não foi trocado acima:** em voo 2 agentes: esgoto T3b RODADA 1 (`a048bfebd6645a873`; commits `46bedb3dd` aceite vermelho 10:39 e `e9b605779` código 11:08; o spec inteiro e o relatório ainda não chegaram) e o conserto da REGRESSÃO DAS PLANTAS (`a40d588fd9831fd90`, único escritor de `regras/interior/`). **Fechados entre 09:49 e 11:20:** esgoto T3d (`69043cd4f`, `19255a1aa`, `fb96c1cc2`: 12 selos, cofre dos selos, 6 desafios opcionais, segundo caminho no escritório e na cisterna; spec inteiro 7 passed em 1,1 h; piso parte firme 1h00 de 1h35 e com régua 5h15 de 6h30, ainda curto; NINGUÉM JOGOU); arrumação da ADEGA 2ª volta (`721902c89`); arrumação da OFICINA em 2 voltas (`b640209b7`, `e598f4cf5`, `57c5d2f25`, `898396356`: 0 defeitos fora de 2 limites conhecidos; FRACO: salas grandes esparsas). **AS 8 SALAS TÊM ARRUMAÇÃO.** **REGRESSÃO (achada por mim às 10:37): `planta/planta.moveis.robo.test.ts` falha com 62 tapetes sem móvel em cima (passava em 19/12); as outras asserções dele não rodaram. Antes de qualquer fechamento o robô tem de ficar verde: o agente `a40d588fd9831fd90` diagnostica por arrumação, faz o teste vermelho e conserta na arrumação.** Depois: volta curta da cozinha e da loja, `opcoes.quantidade`, e as salas grandes esparsas em todas as arrumações; esgoto T3b rodadas 2 e 3, T4, JL2, T5, instalar no app com backup; fechamento. Disco do C: 9,6 GB livres às 11:18 (piso 8 GB): sem build.
- **Estado de 09:49 (anterior), vale onde não foi trocado acima:** em voo 2 agentes: esgoto T3d (`a5b76216a30666dce`; já commitou `69043cd4f` aceite vermelho, `19255a1aa` selos, cofre, desafios opcionais e segundo caminho, `fb96c1cc2` fotos; relatório ainda não chegou) e a arrumação da OFICINA (`a82af7fe99f44236f`, único escritor de `regras/interior/`, lançada 09:49; no código é o modelo `ferraria`, F1 a F6). **Fechados entre 08:04 e 09:49:** `tsc` do app e do e2e limpos (só o erro aceito de `zzdebug.test.ts`; consertos `da101689a` banheiro e `e6869f27a` spec das alavancas); arrumação da LOJA (`51c46e9ec`, `dc29adc2d`, `73b7ca5f2`, `bfe19770a`: 0 defeitos fora de 3 limites conhecidos; FRACO que eu li: A, B e C quase iguais nas lojas médias e grandes, a 8x6 vazia, a C rica sem vestir as paredes); arrumação da ADEGA em 2 voltas (`32a6dd125`, `850316587` extraiu a cadeia dos `arrumar*` do `arranjo.ts`, que agora tem 965 linhas, para `arrumacoes.ts`, `939533041`, `a291412ef`, `721902c89`: 0 defeitos fora de 1 limite conhecido `UMA_FILEIRA_CONHECIDA` com 202 de 558 em fileiras; FRACO: o porão 7x8 espalhado, a B 4x6 com 1 fileira). **Fila de `regras/interior/` (1 por vez): oficina (em voo), depois a 3ª volta curta da cozinha (D pobre espalhada, A 4x4 com 3 peças, banquinho da B longe do fogo) e a volta curta da loja (variar A, B e C, encher a 8x6), e `opcoes.quantidade` juntas.** Disco do C: 9,6 GB livres às 09:35 (piso 8 GB): sem build nem suíte pesada. As 8 salas já têm arrumação (taverna, sala, quarto, cozinha, banheiro, loja, adega; oficina em voo); NENHUM gancho de objeto novo entrou no mapa (esperam o OK das folhas de arte).
- **Estado de 08:04, ainda valendo onde não foi trocado acima:** em voo 2 agentes: esgoto T3c (`a4ef13c445a3711b2`, puzzles de tela e fechaduras; já commitou as fotos `623fa8652`) e a arrumação da LOJA (`a1ee49d3a8d399041`, único escritor de `regras/interior/`; `arrumacaoLoja.ts` sem mudar `comercio.ts`). **Fechados entre 06:37 e 08:04:** AUTOMAÇÃO COMPLETA (som do aviso `822b759d7`, `167862eea`, `35c9ce0cc`; coluna estreita do "Ao acionar" `f68369af7`; só falta a decisão do dono "Muda o mundo" x "Ao acionar", recomendo A); arrumação da COZINHA (`17b65b344`, `ee7482c06`, `ec507b66c`, `501a8da9f`, `e51567b38`: 0 defeitos em 4.800, sem limite conhecido; D pobre lê espalhada e a A 4x4 sai com 3 peças: 3ª volta curta depois da loja, adega e oficina); arrumação do BANHEIRO (`29da3b4e1`, `2c3b01640`, `9df84d4a8`, `f49ce9d7c`, `41bdc666e`: 0 defeitos fora de 3 limites conhecidos; **`arranjo.ts` está com 974 linhas, a próxima ligação tem de extrair antes**); **arte lote 2 de loja, adega e oficina PRONTA no estúdio** (as 8 salas têm lotes 1 e 2; tudo espera o OK do dono; as folhas em `~/jogos/texturas-labirinto/prova/*-lote2-folha.png`). **Próximos escritores de `regras/interior/` (1 por vez): loja (em voo), adega, oficina, depois a 3ª volta da cozinha.** **Fechados de 05:46 a 06:37:** esgoto T3 (`0e34a6def`, `20576565a`, `6bb0cfd50`, `890f3e7bb`: 110 salas, 61 portas, piso 3h41 só com a régua-PALPITE, parte firme 44 min de 1h35, rocha do setor R 16% fora de 50-65, 5 passed em 1,1 h; NINGUÉM JOGOU o mapa; problema herdado: só com a chave do acampamento a jogadora chega ao Tri em 146 passos pela grade do fundo, a T3b resolve); quarto 2ª volta (`1a3ffabdb`, `c55425719`, `03a51b7f5`, `3a9807686`, `6427d0e7b`: lareira, tapete, dossel 391/400, limite conhecido 3 só no 6x5); vite segurado nos helpers de e2e (`2644f1a83`, `ec46e6c29`; o teste (iv) do arreio ainda não rodou). **Arte pronta no estúdio, espera o OK do dono:** banheiro lote 2, cozinha lote 2, loja lote 2 (os 3 lidos por mim). tsc às 06:30: só o erro aceito de `zzdebug.test.ts` e o rascunho do quarto já apagado (rodar de novo no fim). **Estado de 05:46, ainda valendo onde não foi trocado acima:**
  - Automação: PRONTA, (a) a (f) (`571f65402` a `b8682f8a9`); falta só o som do aviso (campo desabilitado com o motivo) e a decisão do dono "Muda o mundo" x "Ao acionar".
  - Esgoto grande (`docs/design/esgoto-grande/10-plano-do-abandonado.md`): T1, T1c e T1b feitas (`3bf18dbb7`, `1720d53c0`, `cccb91666`, `8a9907fe1`, `ba20c3fce`); peso do mestre REPROVADO na T1 (221 ms de tarefa longa), a medir de novo só depois da T3b; T2 feita (`0bbc91a4d`: 94 salas, 58 portas, 103 pinos; água 0 achados); arreio do jogador-leitor (`fb840811a`, `aff29aece`) e `piso-de-tempo` (`a37efd3b7`); em andamento: T3 (agente `a4ef13c445a3711b2`, teste de aceite vermelho em `0e34a6def`) e T3 já tem Rio de Baixo e Obra Velha commitados (`20576565a`, fotos `6bb0cfd50`). A queda da mesa na 2ª rodada cega NÃO era defeito do app: o vite recarregou a página quando outro agente editou `client/src` (arreio consertado e a prova feita em `2644f1a83`; falta mover o segurar do vite para `client/e2e/helpers/`, agente `aabac06c27bd2cd8e`). Os painéis de válvulas da T2 (`o3`, `o4`, `o5`) NÃO têm automação (a T3b liga) e têm o mesmo nome; **ninguém jogou o mapa ainda**; a próxima jogadora cega é a JL2, com o mapa inteiro e sem o contexto automático da sessão.
  - População: PRONTA, (a) a (e) (`de907b678`, `31d3cdef0`, `d709725a1`, `4000cb00e`, `8a011389b`, `4b813ab96`, `2632c4c9e`, `8d54d84d4`); a B7 (ninguém chama `consultarPessoa`; 3 fatias B7a/b/c) é do plano antigo e fica na fila. Defeito achado no caminho e consertado: figurante escolhia o assento mais perto em linha reta (`a6e5737e1`, escolhe pela distância a pé).
  - Mobília: posição válida pronta; arrumação da taverna 2 voltas prontas (`45b3403a8`, `4bdb02774`); 6 objetos do lote 1 da taverna encaixados e provados no app real (`3c4d48d19`, `1c13641b0`); lote 2 da taverna desenhado, espera o OK do dono (`~/jogos/texturas-labirinto/prova/taverna-lote2-folha.png`). **Sala de estar:** pesquisa pronta (`de23d24f4`, `docs/design/referencias-casas/sala-de-estar.md`), lote 1 de arte (7 objetos) pronto no estúdio (`exportado/sala-de-estar-lote1/`, folhas em `prova/sala-de-estar-lote1-*.png`; espera o OK do dono), lote 2 de arte (6 objetos) pronto no estúdio (`exportado/sala-de-estar-lote2/`), arrumação com as peças que existem PRONTA em 2 voltas (`3b197d68d`, `f9ed25a13`, `ad5cdf0f4`; lareira com grupo de assentos em 100% das salas 7x5 e 9x6 e em 5x4 menos 14 salas nomeadas; imagens em `docs/design/referencias-casas/diagnostico/sala-de-estar-arrumacao-v2*.png`). **Quarto:** pesquisa pronta (`afee38e17`), lotes 1 e 2 de arte prontos no estúdio, arrumação commitada (`eb982cdbb`, `97ac9c855`, `eda5fc1e3`; agente `ab3df3451ce801d8d` ainda fechando). **As 8 salas têm pesquisa pronta** (cozinha `f444814a1`, banheiro `312b0a99d`, loja `c23adcfd2`, adega `7bad6b6b5`, oficina `f110f4849`). **Arte no estúdio (lote 1):** cozinha (10 objetos; lote 2 em andamento), banheiro (8), loja (8), adega (7), oficina (em andamento). Falta a ARRUMAÇÃO da cozinha, banheiro, loja, adega e oficina (1 escritor por vez em `regras/interior/`).
  - Triagem do WIP velho da rotina: commitado o que estava completo (`busca.ts`, `passo.ts`, `janela.ts`, CLAUDE.md); ficam SUJOS de propósito `e2e/prova-rotina-fotos.spec.ts`, `rotina-r1-r3.png` (a prova 4c piorou) e `docs/desempenho/rotina-r03/*.png` (parecem subproduto acidental); e o WIP de 16/12 em `texturas/meioTermo/moveis/doBombaDePistao/*` e `doCorpoEmPe/barras.ts` (frente M7, `cenasDoCatalogo.test.ts` teste 2 vermelho).
- **Próximos passos:** esgoto T2 (em curso), JL1, T3, T3c, T3d, T3b, T4, JL2, T5 e, no fim, instalar o mapa no app do dono (app fechado, com backup); arrumação da cozinha, banheiro, loja, adega e oficina (1 escritor por vez em `regras/interior/`; a da loja segue as referências: balcão paralelo à parede de trás, sem mudar o `comercio.ts`; a da ferraria põe a bigorna na frente da boca da forja); uma sala por vez nas demais; a ordem de desenho do móvel sobre a parede (`lib/camadas/ordem.ts:107/113`, decisão do Claude: não mudar para não mexer em mapas salvos); fechamento (guarda, `conferir-repo-publico`, suíte uma vez, versão candidata sem publicar).
- **Espera o dono:** OK da folha do lote 2 da taverna , dos lotes 1 e 2 da sala de estar, do quarto, da cozinha, do banheiro e da loja e dos lotes 1 da adega e da oficina (lote 2 da adega e da oficina em andamento) (a folha de cada um está em `~/jogos/texturas-labirinto/prova/`; o mais fraco: estante de ânforas da adega, registradoras da loja, cavalete de toalha do banheiro, pia de pedra e armário alto da cozinha); ver o esgoto no app; "Muda o mundo" x "Ao acionar" (A: botão "Passar para a lista", B: recolher em Mais opções; o Claude recomenda A); decidir o que fazer com as imagens sujas de `docs/desempenho/rotina-r03/`; publicar a versão (última publicada: 0.6.53).
- **Critério de pronto:** a lista PRONTO do goal, com hash e linha de teste ou imagem lida em cada item.
- **Evidência:** `PEDIDOS.md` (entradas de 19 a 20/12) traz cada commit, a prova e a verdade de cada relatório.

## Frente atual: Cidade viva (desde 17/12)
- **Objetivo:** os 7 pedidos da cidade viva (o PEDIDOS a partir de 17/12 22:31; plano em `docs/planos/cidade-viva/PLANO.md` + as partes 1 a 4), em versões V1 a V6. Depois disso, a fila do Foundry (5, 7, 8, 10, 11, 13, 14), com no máximo 3 conselhos e 3 testes por item, ordem do dono das 17/12 23:50.
- **Estado:** a **V1 (interiores prontos) foi PUBLICADA como 0.6.49** (18/12, 03:19 a 03:31). Ela traz o Mobiliar na ficha Interior, 12 modelos, 69 versões, a Casa inteira para sala grande, a Sala grande, o Trocar seguro e os Ajustes. O código está em `client/src/regras/interior/` e `client/src/components/interior/`, com a fatia `stores/mapa/fatiaDoInterior.ts`. O conselho passou pelas 3 voltas e a 3ª aprovou. A C2 (regra de sentar, `regras/vida/assentos.ts`) está pronta para a V2. A LISTA do M7 (cena do crime) está na volta 2 em `docs/planos/cidade-viva/lote-M7/LISTA.md`; o desenho espera a V3 e a pasta `texturas/meioTermo/moveis/` limpa.
- **P7a (a tela mínima da planta), 19/12 17:11 (hora do `date`): FEITA e commitada.** Ficha Interior › "Dividir em cômodos" → Época, Riqueza, Tipo, Planta 1..N, Mais plantas, Outros móveis, Voltar, Tirar a planta (`client/src/components/interior/PlantaDaCasa.tsx` e vizinhos). Prova: `cd client; $env:LAB_NAVEGADOR='msedge'; npx playwright test e2e/planta-jornada.spec.ts` (1 passed, 39,6 s). Próximo: a V4 (ordem do dono), com P3b, P1 e P7b depois. Pendências no PEDIDOS, sob o P7a.
- **Conselho da folha, volta 3 (a última), 19/12 16:59 (hora do `date`): 2 APROVA e 3 FALTA; a planta segue anotada.** O banheiro do moderno foi consertado: os opcionais saem antes dele, e a média e a rica nunca ficam sem banheiro. A prova é a asserção nova no robô das plantas (passa). As pendências (a) a (f) estão no PEDIDOS, sob o P5.2. Próximo passo: P7a e depois a V4.
- **P5.2 da planta, tentativa 3 (a última), 19/12 16:37 (hora do `date`): FECHOU no robô das plantas** (a média com o quintal da sobra, a sobra contando só os quartos na pobre e na média, o quintal uma fileira mais fundo quando a conta não fecha). A 31x15 com 4 plantas ou mais em 10 de 10 nas 6 combinações, mediana de 16 a 354 ms; sem planta 1 de 120. Limite conhecido nomeado no robô dos móveis: anexos com 20% em 79,9% (meta 95%, pendência no PEDIDOS). Prova: `PLANTA_SEMENTES=10 PLANTA_RESUMO=<arquivo> npx vitest run src/regras/interior/planta/planta.robo.test.ts` (passa).
- **P5.2 da planta, 19/12 15:58 (hora do `date`): NÃO fechou, código sem commit** em `client/src/regras/interior/planta/` (programa, gerador, estrategias, treemap, limitesDaPlanta e os 4 testes). 2 de 3 tentativas: a pobre medieval da 31x15 fecha com o quintal do fundo; sobram a pobre moderna (10 de 10 sem planta), a média moderna (5 de 10, 2,1 s) e a folha. Números e próximo passo no PEDIDOS (P5.2). Prova: `PLANTA_SEMENTES=10 PLANTA_RESUMO=<arquivo> npx vitest run src/regras/interior/planta/planta.robo.test.ts` (falha em "casas sem planta: 0,133").
- **0.6.50 PUBLICADA** em 18/12, das 04:31 às 04:44 (`tmp/rel-0.6.50/publicar-r1.log` com saída 0 e o `latest.json` dizendo 0.6.50). Ela traz "Meus arranjos", a estrela que guarda a receita em `Adventure.arranjos` e entra no teste da campanha, e os acertos da Casa inteira (`9c0d1b7f6`). O teto do vazio passou para 8x8, decisão a confirmar com o dono jogando.
- **V2 (gente senta + categorias + época) PUBLICADA como 0.6.51** (18/12, das 07:36 às 07:50 pelo log; o `latest.json` diz 0.6.51) (ramo `release/0.6.51`, scripts em `tmp/rel-0.6.51/`).
  - Senta: o código está em `lib/vida/gente/senta.ts`, `lib/vida/assentosDaCena.ts`, `pixi/gente/` e no cartão `components/gente/GenteDaSala.tsx`. A área nova nasce com o Senta ligado (`stores/mapa/fatiaDaGente.ts`).
  - Loja com lojista: `regras/interior/modelos/`.
  - Categorias: `lib/mobilia/doGrupoDoObjeto/`. Época: `lib/mobilia/epocaDoObjeto.ts`.
  - Conselho: volta 1 FALTA (Loja sem assento), volta 2 com 2 APROVA, volta 3 APROVA.
  - Desempenho: o conserto do contorno está em 123aac396, e a medida em `docs/desempenho/cidade-viva/C3b-senta.json`. A cota valeu sobre a base medida na mesma hora; a decisão está no PEDIDOS.
- **Planta com paredes de verdade (desde 18/12 07:58, pedido do dono "isso ta bem horrivel... monte de objeto aleatorio")**
  - Plano: `docs/planos/cidade-viva/PARTE-5-PLANTA.md`, aprovado na volta 3.
  - Código: `client/src/regras/interior/planta/`.
  - Feitos:
    - P0 (marcas `Wall/Prop/Region.planta`) e P0b (mover, girar e apagar a casa levam a planta);
    - P2 (programa) e P3a/P3a.1 (gerador, hierarquia de acesso);
    - P4 (tapete embaixo, banheira no canto, bancada em linha) e P4b (Estábulo, Paiol, Quintal);
    - P5 (1731074ad): paredes, recorte, `aplicarPlanta.ts` e a 1ª folha `docs/design/cidade-viva/p5-folha.png`.
  - Faltas do P5:
    - densidade fora de 25-45% em 51% dos cômodos;
    - a 31x15 pobre moderna quase sem planta;
    - figurantes presos atrás de porta fechada;
    - o `tetosCalibrados.ts` não feito.
  - Em andamento às 11:55: o conselho da folha (volta 1) e o P6 (store, `stores/mapStore.planta.test.ts`).
  - Depois: P5.1 (consertos da folha), P7a (tela), P3b, P1, P7b, P8, P9 e a publicação da 0.6.52.
- **Ordem do dono (18/12 08:03):** planta, depois a V4 (prédio com andares, aba População entre DOCS e Roteiro, pincel de zona), depois a V3, a V5 e a V6.
- **Próximos passos:**
  1. Terminar a planta (acima) e publicar.
  2. A V4. Depois a V3, que leva junto os quadros perdidos do mestre (a pista é `pixi/fichas/entradaDaFicha.ts:93`).
  3. O desenho do M7, quando a V3 chegar e a pasta `moveis/` estiver limpa.
  4. Ajustar só os números quando o dono jogar a 0.6.49 a 0.6.51.
- **Critério de pronto da V1 (cumprido):**
  - o conselho aprovou (volta 3);
  - os tipos do app e do e2e passam na cópia limpa;
  - a jornada `e2e/interior-jornada.spec.ts` está verde;
  - o `latest.json` público diz 0.6.49.
- **Evidência:**
  - `tmp/rel-0.6.49/publicar-r1.log`, saída 0: "trava: passou (pasta limpa, campanha inteira volta igual).", "assinatura do setup confere com a chave pública do app", "[conferir-repo-publico] nada bloqueia." e "release v0.6.49 publicada com latest.json.". O curl do `latest.json` devolveu `"version": "0.6.49"`.
  - tsc do app e do e2e com saída vazia em `release/0.6.49` (688e114b1).
  - Prova na Vila Tasmaturi feita numa cópia (prints em `tmp/tasmaturi/`, fora do git): a casa 31x15 recebeu 66 móveis (família) e 77 (mercador); a 13x19 recebeu 46 e 48.
  - O laço de 200 sementes com a Casa inteira passou (`regras/interior/arranjo.test.ts`).
- **Receita de release que valeu na 0.6.49:** a de "Para publicar a próxima", mais o `tsc` do app e do e2e na cópia antes de compilar (a trava não roda tsc). A junção da raiz é obrigatória, porque o `react` mora em `node_modules` da raiz. Os scripts ficam em `tmp/rel-0.6.49/`.

## Objetivo (goal de 14/12, FECHADO)
/goal do dono de 14/12 às 23:01, literal no topo de `PEDIDOS.md`: **mecânicas novas e gente viva no programa** (itens 1 a 10). Prazos: 1 a 3 até 16/12; 4 até 17/12; 5 até 20/12; 7 a 9 até 21/12; 6 até 24/12; 10 até 28/12. Conselho no fim de cada coisa, **no máximo 3 voltas**. O dono liberou publicar sozinho nesta sessão (14/12 23:03). Em 15/12 ele pediu duas vezes menos teste: às 09:53 ("chega de tanto teste, publica logo") e às 18:12, sobre a rotina ("já gostei do resultado, vá em frente"). Com isso a rotina fica aprovada por ele, sem conselho, e cada parte leva só o teste essencial: tipos, guarda, segredo, campanha e 1 jornada por cliques.

O mapa novo, o nome dele e os segredos moram fora do repositório (público), em `~/jogos/`; o mapa está pausado depois das 80 peças.

## Estado atual

Noite de 15/12, por ordem do dono (22:03): máximo de 3 testes certeiros por coisa, conselho com no máximo 3 voltas, versões publicadas sem pedir, de 3 a 4 agentes ao mesmo tempo (PEDIDOS; memória autonomia-15-12-noite).

| Item | Situação |
|---|---|
| 1 a 5 | FECHADOS e publicados (0.6.41, 0.6.42, 0.6.43) |
| 6. Parte 3 | FECHADO: sala que inunda (volta 3), rastros (volta 2), plataformas (volta 2; p95 16,8/16,8 em `eaf34c678`). Publicado: inundação na 0.6.44, rastros e plataformas na 0.6.45 |
| 7. Peso no app | PASSOU (`3cb68e74a`); dívida: mestre 33 ms a 1920 no navegador com a rotina |
| 8. Gente de fundo | FECHADO (0.6.44) |
| 9. Rotina | FECHADO: robô 71,0 / 43,0 / 0%, 0 parede/0 preso (`b28b47b23`, publicado na 0.6.47) |
| 10. Protótipos | FECHADO: canhão (0.6.44), som pela porta e mundo que muda (0.6.45), vista (volta 3, 0.6.46) |
| Pedido novo (21:58) | Perigo/Gás APROVADO (0.6.44) |
| Organização | Revisores: gás, rastros, som, canhão, mundo, plataformas; arrumações feitas (`71464b0cf`, `108aafcb6`, `9cb323354`, `d580cb9d6`, `e58155489`, `8e53fd40d`) |

- **Versões desta sessão:** 0.6.44 (04:10), 0.6.45 (07:10), 0.6.46 (11:03), 0.6.47 (12:25) e 0.6.48 (15:15). Os cinco `latest.json` foram conferidos por fora.
- **Suíte completa VERDE** em 16/12 13:46 (24316 passaram; as 5 falhas eram de tempo e passaram sozinhas, 574/574): 0 falhas novas desde a 0.6.41.
- **Disco:** é o gargalo. As duas publicações esperaram de 1 a 1,5 h pelo piso de 8 GB. Liberei `_npx`, chromium-1200 e 22 caches `.vite-<porta>`.

## Próximos passos
0. **Item 1 (as 80 peças pelo crítico cego):** o crítico tinha 61 passa, 17 corrigir e 2 só do dono. A rodada 4 (16/12, 3 críticos; ~/jogos/<mapa>/arte/critica/rodada-4.txt) aprovou mais 9: **70 de 80**. As 10 que faltam (cristal-roxo-seco, faisca-eletrica, tanqueDeVidro, cubaDeComposto, destiladorIndustrial, bombaDePistao, mar-de-fumaca, mar-de-fumaca-escura, vapor-de-cano, tubulao) estão sendo corrigidas no código do app por um designer (`%TEMP%/claude/s/788769819896/arte-10.txt`). Depois: o crítico de novo (rodada 5), com o mesmo método de `arte/critica/entrada-conferencia.cjs`; com 80/80, abrir para o dono a página ver-agora; depois, versão.
1. O goal de 14/12 está FECHADO (itens 1 a 10). Esperar o dono.
2. Rodar uma vez, com disco, a jornada da vista e a `e2e/rotina-guarda-alcanca.spec.ts` (cortadas na 0.6.47 pelo "faz logo").
3. As filas de acabamento no PEDIDOS: canhão (o morteiro inimigo sem círculo primeiro), vista (a miniatura do mestre no Ao vivo), som (conferir a cunha na névoa), mundo (o menu Trancar), plataformas (quem fica vê sair vazia), rastros, gás, inundação.

**Para o dono decidir:**
   - apagar `tmp\\indice-r43` (121 MB, 2 junções node_modules; o modo automático barrou);
   - as pastas soltas `../labirinto-backup`, `-f6`, `-mesas` e `-mt8`; 2 pastas em `.claude/worktrees` não registradas; 82 branches fora da main;
   - `client/src/lib/condicoes/conversao.ts` (ligar ou apagar); porta que acompanha a parede no Prelúdio; "Deixar Fácil/Justo/Duro";
   - peças do Meio-Termo lentas; a pergunta repetida ao sair sem salvar; as suspeitas de `VAZAMENTOS.md`.

## Achados pequenos, sem conserto ainda
- Tela do jogador a 1280 px, com 1 combatente visível: "Registro" e "vez fora da sua vista" passam da borda do cartão da luta.
- Lista de cenas do mestre: com a linha no topo da lista, a barrinha de atalhos dela cobre o nome, e o clique cai em "Recado".
- `girassol` aparece duas vezes no pacote de animações (2 avisos no console do mestre).
- O Pixi avisa `[BindGroup] a 'textureSource' was destroyed while still bound to a shader` dezenas de vezes ao salvar e trocar de cena. Já existia antes; o arquivo de erros só o deixou à vista.
- **Memória do Windows sobe na luta, cada vez menos:** em 30 min o programa inteiro foi de 1.536 para 2.060 MB. Do minuto 2 ao 12 foram 26 MB por minuto; do 12 ao 22, 17; do 22 ao 29, 13. A parte do JavaScript fica parada (78 para 82 MB). O roteiro passa a vez e gira o zoom sem parar, com 1,5 s de pausa, ritmo que nenhuma mesa tem. Antes de consertar, falta medir o app parado, em ritmo de gente e por processo.
- Salvar o mapa em outra pasta não leva a imagem de item que está dentro de baú nem a figura própria dos desafios (`client/src/lib/midiaDaPasta.ts:105`). Visto só no código.
- Voltar no tempo: escolher a data do último Salvar, sem nada mudado, reinicia à toa (não perde nada). Sons e regras do campo mudados menos de 0,4 s antes do reinício não entram. Um mapa apagado que nenhum ponto viu fica 7 dias na lixeira da pasta, mas nenhuma tela o traz de volta.

## Limites aceitos na 0.6.39
- O vulto chega ao jogador com o mesmo código interno que a ficha tinha à luz.
- O chão que termina dentro da zona oculta mostra a ponta dele.
- O que o mestre mudar em outro andar entre uma sessão e outra aparece na aba quando a mesa reabre.
- Na luta, aliado do mesmo lado aparece inteiro mesmo longe no escuro (de propósito).

## Para publicar a próxima
Antes de compilar, `node scripts/conferir-repo-publico.cjs`. Depois: worktree `../labirinto-release`, 3 junções `node_modules` (raiz, client, lobby/nuvem), bump, push da branch e `tmp/rel-0.6.39/orquestra.ps1` como modelo. Apagar as junções antes de `git worktree remove`.

Suíte completa: `node scripts/teste-rapido.cjs --nivel 2` (2h20; `--so vitest` repete só a unidade, 35 min). Ela regrava imagens em `docs/`: devolver com `git restore`. Não editar `client/src` nem varrer o disco (`du`) enquanto a etapa do navegador roda. Um spec sozinho precisa de `LAB_NAVEGADOR` apontando para o `chrome.exe` do `chromium-1243`.

## Critério de pronto
Os 10 itens do /goal, cada um com a prova mostrada na conversa. As medidas de cada item estão no texto literal do `PEDIDOS.md`.

## Evidência de 15/12 (tarde)
- **0.6.43 publicada, 14:39 a 14:59** (`tmp/rel-0.6.43/publicar-r1.log`, saída 0): vitest com 5362 testes passando; campanha 4/4; e2e das poças, do corpo e da chuva na 1ª tentativa; "release v0.6.43 publicada com latest.json". O `latest.json` público diz 0.6.43.
- **Item 7 no app** (`docs/desempenho/rotina-r04-app/RELATORIO.md`, seção "Medida depois do degrau 3", `3cb68e74a`): mestre com p95 de 16,8 ms nas 3 janelas e maior tarefa de 58 ms; Ana e Bia com 16,8 ms; no máximo 5 envios por segundo.
- **Herança da exploração** (`b6b917b6b`, teste `hostSession.herancaDaMemoria.desempenho.test.ts`): ms por 10 s aos 10/20/60/120/180/240 s, antes 21/27/61/129/211/258 e depois 18/16/15/15/15/15.
- **200 perseguições** (`lib/vida/perseguicoes.test.ts`): 0 parede, 0 preso, 0 sem voltar, também com metade em "Vai ao alarme" (`8ef3a9ac1`).
- **Robô da furtividade** (travessia, 200 por jeito, `cad468d26`): 42 / 83 / 53%, com 0 parede e 0 preso nas 600.

## Evidência da 0.6.42
- **Publicada, 15/12 11:37 a 11:55** (`tmp/rel-0.6.42/publicar-r1.log`, saída 0): "trava: passou (pasta limpa, campanha inteira volta igual).", "assinatura do setup confere com a chave pública do app", "[conferir-repo-publico] nada bloqueia.", "release v0.6.42 publicada com latest.json." Por fora: o `latest.json` do GitHub diz "version": "0.6.42". Antes: tsc 0, vitest dos 18 arquivos das peças com 1313 passando e 2 pulados, guarda OK.

## Evidência da 0.6.41
- **Publicada, 15/12 09:55 a 10:08** (`tmp/rel-0.6.41/publicar-r1.log`, saída 0): "trava: passou (pasta limpa, campanha inteira volta igual).", "assinatura do setup confere com a chave pública do app", "[conferir-repo-publico] nada bloqueia.", "release v0.6.41 publicada com latest.json." Por fora: o `latest.json` do GitHub diz "version": "0.6.41".
- **Navegador no ramo, lotes 0 a 5, 15/12 08:21 a 09:41** (`tmp/rel-0.6.41/e2e-juntos.log`): 54, 56, 52, 194, 153 e 151 passaram, 0 falharam.
- **Campanha no ramo de release 093dafd2a, 15/12 07:21** (`tmp/rel-0.6.41/campanha.log`): rodada 1 `Tests 4 passed (4)`, rodada 2 `Tests 4 passed (4)`.
- **Navegador no ramo, lote 0 de 8, 15/12 08:32** (`tmp/rel-0.6.41/e2e-juntos.log`): `54 passaram, 0 falharam (0 novas), 613 s`.
- **Campanha, névoa, arquivo do mapa e ficha do objeto, 14/12 14:11:** `Test Files 193 passed (193)`, `Tests 1460 passed (1460)`, com as partes 2 e 3 no código.
- **Painel, luz, TV e Visão de jogador, 14/12 14:13:** `Test Files 27 passed (27)`, `Tests 225 passed (225)`.
- **Vinte luzes com ritmo à noite, 14/12 14:07:** p95 do quadro 8,4 ms no mestre e na jogadora, tarefa longa 0.

## Evidência da 0.6.40 (publicada)
- **0.6.40 publicada, 14/12 07:28 a 07:38** (`tmp/rel-0.6.40/publicar-r1.log`, saída 0): "trava: passou (pasta limpa, campanha inteira volta igual)", "assinatura do setup confere com a chave pública do app", "nada bloqueia", "release v0.6.40 publicada com latest.json". Conferido por fora às 07h40: o `latest.json` público diz 0.6.40 e o instalador baixado do GitHub é igual ao compilado (34.608.131 bytes, SHA-256 começando em `5ab1862a`). O site do Lobby respondeu 200, mas na tela de entrada: a versão dele só foi vista no registro do envio.
- **Suíte completa da 0.6.40, 14/12 03:26 a 06:01** (`tmp/triagem/suite-0640-completa.log`, código `aeb4edf02`): tipos 0 erros; unidade 23.749 testes e 0 falhas; navegador 911 passaram e 0 caíram; tempo 124 passaram e 7 caíram, as 7 conhecidas; desempenho 210. As 248 provas que ela regravou em `docs/` foram devolvidas.
- **Medidas da 0.6.40, 14/12 03:26** (`tmp/noite-0640/medidas-040.log`): trocar de cena 274 ms na primeira ida, 164 ms nas seguintes e 185 ms na volta (maior trava 162 ms); passar a vez 169 ms, pior 210; quadro p95 na luta 17 ms e nenhuma trava de 200 ms; 5 entradas juntas, 1,3 a 1,4 s cada, maior trava do mestre 59 ms.
- **Memória em 30 min, 14/12 02:47 a 03:17** (`tmp/noite-0640/memoria-30min.log`): mestre 78,1 para 82,1 MB, jogador 33,6 para 34,8 MB, programa inteiro no Windows 1.536 para 2.060 MB.
