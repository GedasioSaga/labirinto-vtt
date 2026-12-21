// Verificação e2e do alinhamento de ângulo nas ferramentas Parede e Linha.
//
// A REGRA MUDOU EM 17/11/2026 (ada7b898e, resposta do dono: "Gruda sozinho [...] Ctrl solta",
// docs/arquivo/PEDIDOS-2026.md). Antes o Ctrl TRAVAVA o traço em múltiplos de 45°; hoje o traço gruda
// sozinho na reta (0/45/90...) quando está a menos de 5° dela (`GRUDA_TOLERANCIA_GRAUS`, lib/alinhamento.ts),
// e o Ctrl é a tecla de "livre": com ele segurado o ângulo fica como a mão deixou.
import { test, expect, type Page } from '@playwright/test'
import { enterEditor } from './helpers/enterEditor'
import { pickTool } from './helpers/tools'
import type { Wall, Drawing } from '../src/types/map'
import { canvasDoMapa } from './helpers/canvasDoMapa'

/** Folga das provas: abaixo de `RETO` o traço está na reta; acima de `TORTO` ninguém o pôs lá. */
const RETO = 0.01
const TORTO = 1

/**
 * Teto próprio dos testes 2 e 6, SOMADO ao do teste (nunca no lugar dele):
 * são os únicos que repetem o gesto 4 e 5 vezes (cada volta = reset + escolher
 * ferramenta + arrasto + leitura). Com a máquina carregada
 * (22/09/2026, reporter de passos, 1 worker) o corpo do 6 mediu ~25 s, colado
 * nos 30 s do teste. Nenhuma asserção muda (o gap de ângulo continua < 0,01°):
 * é tempo para os MESMOS gestos, não tolerância na prova.
 */
const TETO_EXTRA_DO_GESTO_REPETIDO_MS = 30_000

// Distância (em graus) do ângulo do segmento (dx,dy) até o múltiplo de
// `stepDegrees` mais próximo — 0 significa "caiu exatamente num múltiplo".
// Tolerância pequena só pra ponto flutuante (mapa com snap de grade desligado
// em resetMap, então não há arredondamento de grade competindo com o ângulo).
function angleGapFromNearestStep(dx: number, dy: number, stepDegrees = 45): number {
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI
  const normalized = ((deg % 360) + 360) % 360
  const remainder = normalized % stepDegrees
  return Math.min(remainder, stepDegrees - remainder)
}

async function getWalls(page: Page): Promise<Wall[]> {
  return page.evaluate(async () => {
    const mod = await import('/src/stores/mapStore.ts')
    return mod.useMapStore.getState().map.walls
  })
}

async function getDrawings(page: Page): Promise<Drawing[]> {
  return page.evaluate(async () => {
    const mod = await import('/src/stores/mapStore.ts')
    return mod.useMapStore.getState().map.drawings
  })
}

async function resetMap(page: Page) {
  await page.evaluate(async () => {
    const mapFactory = await import('/src/lib/mapFactory.ts')
    const mod = await import('/src/stores/mapStore.ts')
    mod.useMapStore.getState().loadMap(mapFactory.createEmptyMap('map_e2e_ctrl_reto', 'E2E', 30, 20, 64))
    mod.useMapStore.getState().setActiveTool('select')
    // desliga snap de grade pra não mascarar o teste de ângulo livre com arredondamento coincidente
    mod.useMapStore.getState().setSnapEnabled(false)
  })
}

// Combinação apontada como não coberta na revisão da task T2 (gap #4): grade
// HEXAGONAL com "Travar na grade" LIGADO. O vértice do hexágono deixa o traço a
// alguns graus da reta; o grude de ângulo é o ÚLTIMO passo (`pontoComGrude`,
// pixi/canvas/ponteiro/guiasDoArrasto.ts) e tem de pôr a ponta na reta mesmo assim.
async function resetMapHexSnap(page: Page) {
  await page.evaluate(async () => {
    const mapFactory = await import('/src/lib/mapFactory.ts')
    const mod = await import('/src/stores/mapStore.ts')
    mod.useMapStore.getState().loadMap(mapFactory.createEmptyMap('map_e2e_ctrl_reto_hex', 'E2E', 30, 20, 64))
    mod.useMapStore.getState().setActiveTool('select')
    mod.useMapStore.getState().setGridShape('hex')
    mod.useMapStore.getState().setSnapEnabled(true)
  })
}

// Linha mora no botão Desenho: `pickTool` abre a setinha e escolhe o rádio.
async function selectTool(page: Page, label: 'Parede' | 'Linha') {
  await pickTool(page, label)
}

/**
 * O mapa abre encaixado entre os livros (uns 42%). Ctrl+0 volta à câmera {0,0,1}, em que o ponto do
 * mundo é o offset do canvas: é o que faz os arrastos do hexágono caírem sempre no mesmo vértice.
 */
async function cameraUmParaUm(page: Page) {
  await page.keyboard.press('Control+0')
  await expect(page.getByRole('button', { name: 'Zoom: 100%', exact: true })).toBeVisible()
}

/** Um arrasto do `de` até `de` + delta, com o Ctrl segurado do começo ao fim quando `ctrl`. */
async function arrastar(page: Page, de: { x: number; y: number }, delta: { dx: number; dy: number }, ctrl: boolean) {
  await page.mouse.move(de.x, de.y)
  await page.mouse.down()
  if (ctrl) await page.keyboard.down('Control')
  await page.mouse.move(de.x + delta.dx, de.y + delta.dy, { steps: 5 })
  await page.mouse.up()
  if (ctrl) await page.keyboard.up('Control')
}

function folgaDoTraco(traco: { x1: number; y1: number; x2: number; y2: number }): number {
  return angleGapFromNearestStep(traco.x2 - traco.x1, traco.y2 - traco.y1)
}

/** A única Linha do mapa. */
async function aLinha(page: Page): Promise<Extract<Drawing, { kind: 'line' }>> {
  const drawings = await getDrawings(page)
  expect(drawings).toHaveLength(1)
  const line = drawings[0]
  if (line.kind !== 'line') throw new Error('esperava kind "line"')
  return line
}

test.beforeEach(async ({ page }) => {
  await enterEditor(page)
  await resetMap(page)
  await cameraUmParaUm(page)
})

test('1. parede longe da reta (27 graus): o traço fica no ângulo da mão (x e y diferentes)', async ({ page }) => {
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')
  await selectTool(page, 'Parede')

  await page.mouse.move(box.x + 400, box.y + 400)
  await page.mouse.down()
  await page.mouse.move(box.x + 480, box.y + 440, { steps: 5 })
  await page.mouse.up()

  const walls = await getWalls(page)
  expect(walls).toHaveLength(1)
  expect(walls[0].x1).not.toBe(walls[0].x2)
  expect(walls[0].y1).not.toBe(walls[0].y2)
})

test('2. parede a poucos graus da reta: gruda sozinha num multiplo exato de 45 graus, e com Ctrl fica livre', async ({ page }, testInfo) => {
  testInfo.setTimeout(testInfo.timeout + TETO_EXTRA_DO_GESTO_REPETIDO_MS)
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')

  // Arrastos a 1,5°-3° da reta, um por quadrante: deitada, 45°, em pé e 135°.
  const rawDeltas = [
    { dx: 160, dy: 8 },
    { dx: 100, dy: -93 },
    { dx: -8, dy: -150 },
    { dx: -110, dy: 116 },
  ]

  for (const delta of rawDeltas) {
    for (const ctrl of [false, true]) {
      await resetMap(page)
      await cameraUmParaUm(page)
      await selectTool(page, 'Parede')
      await arrastar(page, { x: box.x + 500, y: box.y + 400 }, delta, ctrl)

      const walls = await getWalls(page)
      expect(walls).toHaveLength(1)
      const folga = folgaDoTraco(walls[0])
      if (ctrl) expect(folga, 'com Ctrl o traço fica onde a mão deixou').toBeGreaterThan(TORTO)
      else expect(folga, 'sem Ctrl a parede gruda na reta').toBeLessThan(RETO)
    }
  }
})

test('3. parede: soltar Ctrl no meio do arrasto devolve o grude na reta', async ({ page }) => {
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')
  await selectTool(page, 'Parede')

  await page.mouse.move(box.x + 500, box.y + 400)
  await page.mouse.down()
  await page.keyboard.down('Control')
  await page.mouse.move(box.x + 600, box.y + 405, { steps: 5 })
  await page.keyboard.up('Control')
  await page.mouse.move(box.x + 660, box.y + 408, { steps: 5 })
  await page.mouse.up()

  const walls = await getWalls(page)
  expect(walls).toHaveLength(1)
  expect(walls[0].y2).toBe(walls[0].y1)
  expect(walls[0].x2).toBeGreaterThan(walls[0].x1)
})

test('4. linha longe da reta (27 graus): o traço fica no ângulo da mão', async ({ page }) => {
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')
  await selectTool(page, 'Linha')

  await page.mouse.move(box.x + 400, box.y + 400)
  await page.mouse.down()
  await page.mouse.move(box.x + 480, box.y + 440, { steps: 5 })
  await page.mouse.up()

  const drawings = await getDrawings(page)
  expect(drawings).toHaveLength(1)
  const line = drawings[0]
  if (line.kind !== 'line') throw new Error('esperava kind "line"')
  expect(line.x1).not.toBe(line.x2)
  expect(line.y1).not.toBe(line.y2)
})

test('5. linha a poucos graus da reta: gruda sozinha num multiplo exato de 45 graus, e com Ctrl fica livre', async ({ page }) => {
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')

  for (const ctrl of [false, true]) {
    await resetMap(page)
    await cameraUmParaUm(page)
    await selectTool(page, 'Linha')
    await arrastar(page, { x: box.x + 500, y: box.y + 400 }, { dx: 100, dy: 93 }, ctrl)

    const folga = folgaDoTraco(await aLinha(page))
    if (ctrl) expect(folga, 'com Ctrl o traço fica onde a mão deixou').toBeGreaterThan(TORTO)
    else expect(folga, 'sem Ctrl a linha gruda na reta').toBeLessThan(RETO)
  }
})

test('6. parede + grade HEXAGONAL + snap de grade LIGADO: o grude vem depois da grade e o segmento final fica num multiplo exato de 45 graus (gap #4 da revisão T2)', async ({ page }, testInfo) => {
  testInfo.setTimeout(testInfo.timeout + TETO_EXTRA_DO_GESTO_REPETIDO_MS)
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')

  // Com a grade só, o vértice do hexágono deixa estes traços a 1,1° ou 4,1° da reta (pela conta de pixi/hexGrid.ts): torto, mas
  // dentro dos 5° do grude. O (-100, -100) da revisão T2 saiu: o vértice dele fica a 15° da reta, e aí quem manda é a grade.
  const rawDeltas = [
    { dx: 160, dy: -140 },
    { dx: 100, dy: 140 },
    { dx: -120, dy: 140 },
    { dx: -160, dy: -140 },
  ]

  for (const delta of rawDeltas) {
    await resetMapHexSnap(page)
    await cameraUmParaUm(page)
    await selectTool(page, 'Parede')
    // Origem em x 500, não 400: com dx negativo a ponta caía embaixo do livro do mestre (fatia 2, até x 326).
    await arrastar(page, { x: box.x + 500, y: box.y + 400 }, delta, false)

    const walls = await getWalls(page)
    expect(walls).toHaveLength(1)
    expect(folgaDoTraco(walls[0])).toBeLessThan(RETO)
  }
})

test('7. linha + grade HEXAGONAL + snap de grade LIGADO: gruda num multiplo exato de 45 graus, e com Ctrl fica no vértice da grade', async ({ page }) => {
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')

  for (const ctrl of [false, true]) {
    await resetMapHexSnap(page)
    await cameraUmParaUm(page)
    await selectTool(page, 'Linha')
    // Origem em x 500, não 400: a ponta em x 300 caía embaixo do livro do mestre (fatia 2, até x 326).
    await arrastar(page, { x: box.x + 500, y: box.y + 400 }, { dx: 100, dy: 140 }, ctrl)

    const folga = folgaDoTraco(await aLinha(page))
    if (ctrl) expect(folga, 'com Ctrl só a grade vale').toBeGreaterThan(TORTO)
    else expect(folga, 'sem Ctrl a linha gruda na reta').toBeLessThan(RETO)
  }
})
