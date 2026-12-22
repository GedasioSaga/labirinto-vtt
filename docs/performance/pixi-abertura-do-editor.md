# Abrir o editor sem a tarefa longa do Pixi (01/12/2026)

Etapa "Pixi-646ms-ao-abrir-o-editor" (fila desde 30/11). Meta: tarefa longa ao abrir o editor < 200 ms, imagem do
mapa idêntica, p95 do quadro sem piorar.

**Estado: FEITA em 01/12/2026, commit e71ef058d** (a etapa não tinha linha em plano nenhum, só na fila do HANDOFF;
este arquivo é o registro dela).

## Resultado

| Medida (mediana de 3, Edge, vite de dev sem HMR na 1471) | Antes | Depois |
|---|---|---|
| Maior tarefa longa da abertura (clique em "Criar Mapas" até 3 s depois do canvas) | **596 ms** (526 / 596 / 625) | **116 ms** (115 / 116 / 119) |
| A tarefa longa do Pixi (o `getContext`/`getString` que esperava a GPU) | 488-587 ms dentro dela | some (contextos de 2-4 ms) |
| Do clique em "Criar Mapas" até o `<canvas>` existir | 1777 ms (1746 / 1777 / 2083) | 1568 ms (1561 / 1568 / 1577) |
| Quadro p95 nos 3 s depois do canvas | 8,5 ms | 8,5-8,6 ms (ruído do rAF a 120 Hz) |
| Maior tarefa longa com o menu parado | 131-150 ms | 126-133 ms |

Ganho: a maior tarefa da abertura caiu 5,1x (596 -> 116 ms), abaixo dos 200 ms. O que sobrou (115-120 ms, e
até 200 ms em algumas rodadas) é a montagem do React do editor no vite de dev, que já existia antes (186-251 ms
nas rodadas de antes), não é do Pixi.

## Onde estava o tempo (medido, não suposto)

1. Hipótese do HANDOFF: o `getContext` do contexto WebGL de TESTE do Pixi 8.20 (`getMaxFragmentPrecision` ->
   `getTestContext`). Confirmado como o lugar, mas não como a causa: com a página parada no menu, criar contextos
   WebGL custa 3-8 ms cada (sonda), inclusive logo depois de um contexto perdido.
2. Aquecer só o contexto de teste na folga do menu (`getMaxFragmentPrecision()` e `isWebGLSupported()` pela API
   pública) NÃO resolveu: a espera passou inteira para o `getContext` do contexto do próprio renderer (398-543 ms).
   O custo é de quem pergunta primeiro, não do contexto de teste. Essa tentativa foi descartada.
3. Traço do Chromium (`browser.startTracing`, categorias gpu/viz/cc/toplevel): no renderer, 548 ms em
   `GLES2::GetString` -> `CommandBufferHelper::Finish` -> `WaitForGetOffset`; no mesmo tempo, o `CrGpuMain` da GPU
   rodava `RasterDecoderImpl::DoEndRasterCHROMIUM` (3 tarefas de até 278 ms, raster da tela nova do editor) e
   tarefas de compilação do ANGLE/Dawn. A página ficava parada esperando a GPU acabar de pintar o DOM do editor.
4. Esperar 2 quadros antes do `init` não bastou (o raster dura ~0,4-0,6 s). Cercas WebGL2 (`fenceSync`) também
   não: com a GPU parada a cerca leva ~235 ms para aparecer como sinalizada, então não diz quando ela está livre.
5. O sinal que funcionou: enquanto a GPU está presa no raster, os quadros não saem. Quando voltam a sair no
   ritmo (3 seguidos em até 24 ms), ela está livre. A espera medida foi de 385-554 ms, sem travar a página.

## O conserto

`client/src/pixi/aberturaDoEditor.ts:esperarAGpuSossegar` espera os quadros voltarem ao ritmo (teto de 2 s pelo
relógio, para janela escondida sem quadro) e só então o `setup` de `client/src/pixi/PixiCanvas.tsx` chama o
`app.init`. O contorno do chão (F8) começa antes e corre durante a espera. Nada da biblioteca foi remendado; as
opções do `app.init` são as mesmas (a doc do Pixi pelo ctx7, `/pixijs/pixijs`, não traz opção que evite o contexto
de teste nem as perguntas síncronas do `init`; `context` aceitaria um contexto pronto, mas a espera seria a mesma).
A espera aparece no painel Performance como `abertura:espera-da-gpu`.

## Imagem idêntica

`e2e/task-camadas-golden.spec.ts` já sai vermelho na main SEM esta mudança (o golden é de 24/11, antes da arte nova):
`editor-casa.png` 27407 px diferentes e `editor-terreno.png` 52962 px, os mesmos números com e sem a espera. As fotos
tiradas pelo próprio spec com a espera e sem ela (a linha do `await` comentada, mesmo vite) têm o mesmo SHA-256:
`editor-casa-actual.png` 236267D06747A533... nas duas, `editor-terreno-actual.png` 0465BEB3B46517E9... nas duas.
Ressalva: o `editor-casa-actual.png` de outra rodada com a mesma espera saiu com outro SHA (9754831D...), então essa
foto não é estável de rodada para rodada; a comparação vale entre rodadas iguais em tudo menos na espera.

## Método (para repetir)

- Spec temporária `tmp/pixi-646/zz-tmp-abertura-pixi.spec.ts`, copiada para `client/e2e/` só durante a medida.
  Um navegador novo por invocação (`npx playwright test ... --workers=1`, `LAB_NAVEGADOR=msedge`,
  `LAB_PORTA=1471`, `LAB_REUSA_SERVIDOR=1`), viewport 1440x900, vite próprio sem HMR
  (`tmp/pixi-646/vite.1471.config.ts`). A 1ª invocação de cada lote é descartada (cache frio do vite).
- `PerformanceObserver` de `longtask` desde o `addInitScript`; marco no clique em "Criar Mapas"; a maior tarefa
  depois do marco é "a tarefa da abertura". Um invólucro de `HTMLCanvasElement.prototype.getContext` só observa
  (mesmos argumentos, mesmo retorno) quanto cada `webgl`/`webgl2` custou e de onde veio (pilha).
- Quadro p95: deltas de `requestAnimationFrame` por 3 s, começando 1,5-3 s depois do canvas.
- Saídas: `tmp/pixi-646/antes-*.json`, `depois-final2-*.json` (e as tentativas `exp*-*.json`).
- Máquina: outra trilha rodava uma jornada Playwright ao mesmo tempo; RAM livre 6-7 GB.

## O que ficou

- (a) FEITO em 22/12/2026 por `player/vista/aberturaDaVista.ts` (a espera da placa e a compilação antes da cena). O
  texto de antes: a tela do jogador (`player/PlayerView.tsx`, arquivo quente) inicia o Pixi do mesmo jeito e deve ter a mesma
  espera na abertura; não medida nem mudada aqui. Dono: a próxima etapa de desempenho da tela do jogador (medir
  primeiro com a mesma spec, trocando o caminho de abertura; se passar de 200 ms, chamar `esperarAGpuSossegar`
  antes do `init` dela).
- (b) Medido no vite de dev; no app empacotado (build, sem StrictMode) não medido. O StrictMode do dev monta o
  canvas duas vezes, e as duas esperas terminam juntas (vistas em `abertura:espera-da-gpu`). Dono: o verificador
  da próxima versão (abrir o editor no app instalado com o painel Performance e conferir a marca).
- (c) O golden `e2e/task-camadas-golden.spec.ts` está vermelho na main sem relação com esta etapa (fotos de 24/11
  contra a arte nova). Dono: quem regravar o golden das camadas (pedir ao dono antes de regravar).
