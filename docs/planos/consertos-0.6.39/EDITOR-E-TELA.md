Só leitura; nada foi rodado. Larguras e causas saem do código, não de medição. Caminhos relativos a C:\dev\labirinto\client\.

## 1. Setas que empurram a ficha
**Campo:** `src/components/RoomPanel.tsx:709-730` (`VisionRadiusField`, `<input type="range">`). O "Fator de visão" ao lado (`:754-763`) tem o mesmo defeito.
**Cadeia:** ouvinte no `window` (`src/pixi/canvas/gestoDoEditor.ts:508`) → `onKeyDown` (`canvas/teclado.ts:270`, chama `resolveShortcut` em `:359`) → `case 'nudge'` `:458` → `nudgeSelected` `:87` → `moveSelectionBy`.
**Regra "estou digitando":** `isEditableTarget` (`src/lib/keymap.ts:346-352`). A lista `INPUT_QUE_NAO_DIGITA` (`:329`) diz que range, radio, checkbox e color não digitam. É de propósito (20/09: W vale com o foco num interruptor). As setas (`keymap.ts:418`) passam pela mesma porta, e aí está o erro.
**Quem sofre:**
- Deslizante nativo: 51 ocorrências de `type="range"` em 34 arquivos (a conta inclui jogador e Lobby). No editor: `LayersPanel`, `LightControls`, `AmbienteControls`, `TexturasControls`, `CarimbosControls`, `grimorio/CampoFaixa` etc. Dos que abri, só `ControleDeSom.tsx:242-250` se protege.
- `type="radio"` nativo: 25 arquivos em `components/` (`MinigameControls`, `WorldStateSection`, `FichaDoDocumento`, diálogos da batalha...).
- Controle próprio que faz `preventDefault` sem parar a propagação: `CampoDeDano:257`, `CarimbosControls:200`, `FichaAbas:192`, `ConteudoDoObjetoFicha:153/282`, `janelaDoItem/campos:54`, `grimorio/Marcador:77`, `PaginaCutscenes:281`. Se a tecla é barrada por um pai: não conferido um a um.
- **Não sofrem:** número, texto, `SELECT` e os grupos que usam `andarPelosRadios` (`src/lib/primitivosDaTela.ts:37`, que anota: "o `preventDefault` não basta, o mapa não o lê").
**Conserto num lugar só:**
- `keymap.ts`: conjunto novo `INPUT_QUE_USA_SETAS = {range, radio}`; em `:418`, seta com foco num deles devolve `null`. Não mexer em `isEditableTarget` (W, Ctrl+Z e `?` dependem dela). Checkbox e botão continuam empurrando.
- `teclado.ts`, após `:368`: `if (action.kind === 'nudge' && event.defaultPrevented) return`. Cobre os controles próprios de uma vez.
**Teste que nasce vermelho:** `src/lib/keymap.focoNoPainel.test.ts` (range e radio + seta → `null`; checkbox → `nudge`) e `src/pixi/PixiCanvas.teclado.test.tsx` (a função `tecla()` já aceita alvo: range no DOM, ficha não anda; e evento com `preventDefault`).
**Navegador:** nenhum vermelho. `e2e/task-jornada-visao-sala-inteira.spec.ts:485-487` contorna com Esc; tirar o contorno vira a prova.

## 2. Sala a 0%
**Quem desenha:** `src/pixi/canvas/desenho/gradeDoMapa.ts`. São dois traços: `gridGraphics` (forte, recortado pela silhueta do piso) e `gridOutsideGraphics` (apagado, fora dela). A silhueta sai de `redrawGridMask` (`:138-160`) → `buildFloorMask` (`src/pixi/floorMask.ts:37`).
**Por que não segue a opacidade (3 pontos):**
- `gradeDoMapa.ts:142-148` só pergunta pelo olho (`mestreVe('chao')`, `visibleRegions(..., hiddenLayers)`), nunca por `alfa()`. A sala a 0% continua sendo "piso".
- A grade é faixa FIXA, sem camada (`src/lib/camadas/ordem.ts:90-91`), então o alpha da pilha não a alcança.
- Nada a acorda: `src/pixi/shapesRedraw.ts:182-184` não lista a opacidade nas dependências de `gridMask`, e `canvas/reacoesDoMapa.ts:448-453` só remonta a pilha.
**Conserto mínimo:** tratar alfa 0 como oculto, nos três.
- Em `src/lib/camadas/consulta.ts`, um método `aparece(id)` = `mestreVe(id) && alfa(id) > 0`, para os dois leitores não divergirem.
- `gradeDoMapa.ts`: regiões = `[]` se `salas` não aparece; polígonos = `[]` se `chao` não aparece (Chão a 0% tem o mesmo defeito).
- `shapesRedraw.ts:184`: incluir os dois `aparece`. `reacoesDoMapa.ts:448`: chamar `redrawShapes()` só quando um deles muda. Assim, arrastar de 70% a 40% segue sem repintar.
- Limite: de 1% a 99% a grade continua com força total. Acompanhar o meio do caminho pede outro desenho; o teste só cobra o 0%.
**Jogador: a 0% não tem o defeito.** O host troca 0% por "escondida" antes do recorte (`src/lib/nevoa/escondidoDosJogadores.ts:123`, chamado em `src/lib/fogFilter.ts:239`) e corta as salas (`nevoa/faseDaMemoria.ts:252`). A grade dele usa as regiões que chegaram (`src/player/vista/redesenho.ts:312-317`). De 1% a 99%, mesma limitação. Há teste de 0% para Desenhos e Paredes (`fogFilter.camadasFatia6.test.ts:73`), não para Salas.
**Teste que nasce vermelho:** `src/pixi/shapesRedraw.test.ts` (salas 0,5 → 0 repinta só `gridMask`; 0,7 → 0,4 não repinta nada).
**Navegador, vermelho hoje:** `e2e/task-camadas-painel.spec.ts:214`.
**Não conferido:** se sobra outra diferença de pixel a 0% além da grade.

## 3. Barra em duas fileiras
**A conta** (`src/main.css:1089-1214`; 21 botões em 5 grupos, `src/components/labels.ts:264-278`): botões 21×L + vãos dentro dos grupos 20×2 = 40 + separadores 4×(1 + 2×margem) + vão entre grupos 4×4 = 16 + padding dos lados. Placa, rebites e setinhas são `absolute`, não contam. Com 19 botões a fórmula dá 854/834/720/644, igual ao comentário de `:1199`.

| Vão (`@container lb-base`) | Botão | Margem / padding | 19 botões | 21 botões |
|---|---|---|---|---|
| ≥ 854 | 38 | 6 / 14 | 854 | **934** |
| 834 a 853 | 38 | 4 / 12 | 834 | **914** |
| 720 a 833 | 32 | 4 / 12 | 720 | **788** |
| ≤ 719 | 28 | 4 / 12 | 644 | **704** |

Cada livro tapa 342 px aberto ou 80 recolhido. Vãos dos vermelhos: 1280 (mesa recolhida) 858 < 934; 1366 682 < 704; 1440 756 < 788; 1530 846 < 914. Os quatro quebram.
**Só mover os degraus não resolve:** o spec exige 38 px a 1280 (`:163`) e a 1530 (`:196`), 32 a 1440, e uma fileira a 1366. Tem de sair dos vãos, não do botão.
**CSS que cabe sem mexer no alvo do clique** (modo apertado: 24 de padding + 4×5 de separador = 44 px além dos botões):
- `max-width: 933px`: o respiro curto de hoje (914).
- `max-width: 913px` (novo): `.lb-toolbar { gap: 0 }`, `.lb-toolbar__group { gap: 0 }`, `.lb-toolbar__sep { margin: 0 2px }` → 842 com 38.
- `max-width: 841px` (era 833): botão 32 → 716. `max-width: 719px` (igual): botão 28 → 632.
- Resultado: 1280 842/858; 1530 842/846 (só 4 px de folga, conferir medindo); 1440 716/756; 1366 632/682. A 1280 com os dois livros (vão 596) segue em duas fileiras, que o spec aceita.
- Custo visual: botões encostados abaixo de 913 px; o risco do separador fica com 2 px de cada lado.
**Arquivos:** `src/main.css` (mais os comentários de `:1083` e `:1199`) e o spec (`VAO_DO_BOTAO_32_PX` 833 → 841, `:40` e comentário `:18`; nenhum caso cai entre 834 e 841).
**Testes:** os 4 vermelhos já existem (`e2e/task-larguras-e-livros.spec.ts:151` a 1280 e 1366; `:200` a 1440 e 1530). Sugiro um de unidade em `src/components/labels.test.ts` travando 21 posições com aviso para refazer a conta: foi a falta disso que deixou passar os 2 botões novos.

## 4. Movimento reduzido
**Causa:** `src/components/dados3d/dados3d.css:271-275`. O bloco reduzido zera o deslocamento, mas não a `transition` de `:70-73`, que ainda declara `transform 150ms`. O spec varre o estilo declarado e reprova.
**Correção ao registro:** pelo CSS, a caixa não desliza de verdade. Com movimento reduzido o `transform` é `translate(-50%, 0)` escondida e visível. A frase "ainda desliza por 150 ms" do E2E-VERMELHOS.md parece imprecisa.
**Outro caso no mesmo arquivo:** `:101-104`, caixa visível, com `opacity 200ms` e `transform 200ms`. Passa do teto de 160 ms, e o spec não vê porque nunca rola um dado. As animações `dados3d-sobe` e `dados3d-carimbo` estão certas (viram `dados3d-aparece`, 160 ms, `:277-280`).
**Como o resto do app trata:** mestre e Lobby têm regra global de 1 ms com `!important` (`src/main.css:3760`, `src/lobby-site/telas/lobby.css:1598`), por isso só o jogador falha. No jogador cada peça responde por si, trocando a transição por só `opacity` de 120 a 160 ms (modelo: `src/player/player.css:8618`). Fora do alvo: `player.css:1218` usa 180 ms.
**Conserto:** no bloco `:271`, regra base com `transition: opacity 150ms var(--dados3d-curva), visibility 0s linear 150ms` e regra `[data-visivel='1']` com `opacity 150ms ..., visibility 0s`. Vale também para desempate e arena, que usam a mesma classe.
**Navegador, vermelho hoje:** `e2e/task-movimento-reduzido.spec.ts`, "jogador a 390". Para o caso dos 200 ms, acrescentar nesse teste um estado com dado rolado, ou um teste que leia o CSS como texto (modelo: `src/components/polimentoDoMestre.test.ts`).

## Fechamento comum
- Saem 6 linhas de `e2e/vermelhas-conhecidas.json` (1 + 4 + 1; `quantos` 25 → 19). Atualizar também `docs/planos/arrumacao-2026-12/E2E-VERMELHOS.md`.
- Limite de 1.000 linhas: nenhum arquivo tocado está perto. `teclado.ts` 559, `reacoesDoMapa.ts` 491, `keymap.ts` 456, `shapesRedraw.ts` 376, `dados3d.css` 316, `gradeDoMapa.ts` 290, `consulta.ts` 118. `main.css` (7.297) está fora da catraca, segundo o CLAUDE.md.
- Independentes entre si: 1, 2, 3 e 4 não dividem arquivo de produção.
