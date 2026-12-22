// A FORMA DA LUZ (item 11 do goal de 22/12/2026): o mestre liga o cone no painel e vira a ponta dele no mapa. SÓ cliques.
//
// O QUE PROVA:
//   1. A chave "Cone" põe a abertura e o giro na luz escolhida; a chave "Raio claro", a parte clara.
//   2. A bolinha na ponta do cone vira o cone para onde o ponteiro vai; Esc no meio devolve; um Ctrl+Z desfaz o arrasto inteiro.
//   3. Desligar as duas chaves tira a forma do mapa: a luz volta a ser a redonda de sempre.
//
// COMO RODAR: npx playwright test e2e/luz-forma.spec.ts --workers=1
import { expect, test, type Page } from '@playwright/test'
import { ROOM_ROTATE_HANDLE } from '../src/lib/roomRotation'
import { canvasDoMapa } from './helpers/canvasDoMapa'
import { enterEditor } from './helpers/enterEditor'

const LUZ = { id: 'farolete', x: 800, y: 300, radius: 120, color: '#ffe2b0', intensity: 1 }
/** Do centro da luz até a bolinha que vira o cone, em 100% de zoom. */
const ATE_A_BOLINHA = LUZ.radius + ROOM_ROTATE_HANDLE.offsetPx

const formaDaLuz = (page: Page) =>
  page.evaluate(async () => {
    const { useMapStore } = await import('/src/stores/mapStore.ts')
    return useMapStore.getState().map.lights[0].forma ?? null
  })

test('o cone liga no painel, vira pela bolinha do mapa num Ctrl+Z só, e desligado a luz volta a ser redonda', async ({ page }) => {
  await enterEditor(page)
  await page.evaluate(async (luz) => {
    const { createEmptyMap } = await import('/src/lib/mapFactory.ts')
    const { useMapStore } = await import('/src/stores/mapStore.ts')
    useMapStore.getState().loadMap({ ...createEmptyMap('map_e2e_luz_forma', 'E2E forma da luz', 30, 20, 64), lights: [luz] })
    useMapStore.getState().setActiveTool('select')
  }, LUZ)
  await page.keyboard.press('Control+0')
  await expect(page.getByRole('button', { name: 'Zoom: 100%', exact: true })).toBeVisible()
  const caixa = await canvasDoMapa(page).boundingBox()
  if (!caixa) throw new Error('canvas sem bounding box')
  const ir = (dx: number, dy: number) => page.mouse.move(caixa.x + LUZ.x + dx, caixa.y + LUZ.y + dy, { steps: 6 })

  await page.mouse.click(caixa.x + LUZ.x, caixa.y + LUZ.y)
  const cone = page.getByRole('checkbox', { name: 'Cone', exact: true })
  const claro = page.getByRole('checkbox', { name: 'Raio claro', exact: true })
  await cone.click()
  await claro.click()
  await expect.poll(() => formaDaLuz(page)).toEqual({ claro: 50, cone: 60, giro: 0 })

  // Do leste para o sul, pela bolinha.
  await ir(ATE_A_BOLINHA, 0)
  await page.mouse.down()
  await ir(100, 100)
  await ir(2, ATE_A_BOLINHA)
  await page.mouse.up()
  await expect.poll(() => formaDaLuz(page)).toEqual({ claro: 50, cone: 60, giro: 90 })
  await page.keyboard.press('Control+z')
  await expect.poll(() => formaDaLuz(page)).toEqual({ claro: 50, cone: 60, giro: 0 })

  // Esc no meio do arrasto: o cone volta para onde estava.
  await ir(ATE_A_BOLINHA, 0)
  await page.mouse.down()
  await ir(0, -ATE_A_BOLINHA)
  await expect.poll(() => formaDaLuz(page)).toEqual({ claro: 50, cone: 60, giro: 270 })
  await page.keyboard.press('Escape')
  await page.mouse.up()
  expect(await formaDaLuz(page)).toEqual({ claro: 50, cone: 60, giro: 0 })

  await cone.click()
  await expect.poll(() => formaDaLuz(page)).toEqual({ claro: 50 })
  await claro.click()
  await expect.poll(() => formaDaLuz(page)).toBeNull()
})
