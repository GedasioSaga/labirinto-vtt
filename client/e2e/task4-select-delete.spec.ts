// Verificação automatizada do Step 5 da Task 4 (plano `2026-08-25-selecionar-apagar.md`).
// Roda contra `npm run dev` (Vite web) — mesmo código React/Pixi que o Tauri serve via
// `devUrl`, mas NÃO substitui literalmente `npm run tauri:dev` (o webview nativo em si não é
// automatizado por esta ferramenta). Ver docs/verification/2026-08-25-task4-verificacao-manual.md
// para o precedente deste padrão e o que ele cobre/não cobre.
import { test, expect, type Page } from '@playwright/test'
import { enterEditor } from './helpers/enterEditor'
import { pickTool } from './helpers/tools'
import type { Wall, Light, Region, Token, Prop } from '../src/types/map'
import { canvasDoMapa } from './helpers/canvasDoMapa'

type MapState = {
  walls: Wall[]
  lights: Light[]
  regions: Region[]
  tokens: Token[]
  props: Prop[]
}

async function getMapState(page: Page): Promise<MapState> {
  return page.evaluate(async () => {
    const mod = await import('/src/stores/mapStore.ts')
    const state = mod.useMapStore.getState()
    return {
      walls: state.map.walls,
      lights: state.map.lights,
      regions: state.map.regions,
      tokens: state.map.tokens,
      props: state.map.props,
    }
  })
}

// Onda 4, item 24 — `selection` do store virou SelectionSet (array). `[0] ??
// null` adapta pro formato de item único que os specs já esperavam.
async function getSelection(page: Page) {
  return page.evaluate(async () => {
    const mod = await import('/src/stores/mapStore.ts')
    return mod.useMapStore.getState().selection[0] ?? null
  })
}

async function resetMap(page: Page) {
  await page.evaluate(async () => {
    const mapFactory = await import('/src/lib/mapFactory.ts')
    const mod = await import('/src/stores/mapStore.ts')
    mod.useMapStore.getState().loadMap(mapFactory.createEmptyMap('map_e2e_select', 'E2E', 30, 20, 64))
    mod.useMapStore.getState().setActiveTool('select')
  })
}

async function selectTool(page: Page, label: 'Selecionar' | 'Parede' | 'Região') {
  await pickTool(page, label)
}

/**
 * Desde 09/11/2026 o botão do sol abre o balão "Luz da cena"; quem arma a
 * ferramenta Luz é o "Pôr uma luz no mapa" de lá.
 */
async function armarALuz(page: Page) {
  await pickTool(page, 'Luz')
  const luzDaCena = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Luz da cena' }) })
  await luzDaCena.getByRole('button', { name: /^Pôr uma luz no mapa/ }).click()
  await expect(luzDaCena).toHaveCount(0)
}

/**
 * Ponto do MUNDO na tela. Desde o E14 (12/11/2026) o mapa vazio abre enquadrado
 * no espaço que os painéis deixam livre: a câmera deixou de ser a identidade, e
 * o que entra pela store em (400, 400) do mundo não está mais em (400, 400) do canvas.
 */
async function naTela(page: Page, box: { x: number; y: number }, x: number, y: number): Promise<{ x: number; y: number }> {
  const c = await page.evaluate(async () => (await import('/src/stores/mapStore.ts')).useMapStore.getState().camera)
  return { x: box.x + x * c.scale + c.x, y: box.y + y * c.scale + c.y }
}

function deleteButton(page: Page) {
  return page.getByRole('button', { name: /Apagar|Nada selecionado/ })
}

test.beforeEach(async ({ page }) => {
  // stub mínimo do bridge Tauri: fora do webview real, window.__TAURI_INTERNALS__ não existe,
  // e drawProps.ts chama convertFileSrc(prop.src) de forma síncrona ao desenhar qualquer peça
  // (mesmo com src fake) — sem o stub, isso derruba o page.evaluate inteiro do teste 5.
  await page.addInitScript(() => {
    ;(window as unknown as { __TAURI_INTERNALS__?: { convertFileSrc: (p: string) => string } }).__TAURI_INTERNALS__ = {
      convertFileSrc: (filePath: string) => filePath,
    }
  })
  await enterEditor(page)
  await resetMap(page)
})

test('1. selecionar parede: destaca, botão vira "Apagar parede...", Delete apaga', async ({ page }) => {
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')

  await selectTool(page, 'Parede')
  await page.mouse.move(box.x + 400, box.y + 400)
  await page.mouse.down()
  await page.mouse.move(box.x + 600, box.y + 400, { steps: 5 })
  await page.mouse.up()
  expect((await getMapState(page)).walls.length).toBe(1)

  await selectTool(page, 'Selecionar')
  await page.mouse.click(box.x + 500, box.y + 400)

  const selection = await getSelection(page)
  expect(selection).toEqual({ kind: 'wall', id: expect.any(String) })
  await expect(deleteButton(page)).toHaveText('Apagar parede selecionada')

  await page.keyboard.press('Delete')
  expect((await getMapState(page)).walls.length).toBe(0)
  expect(await getSelection(page)).toBeNull()
})

test('2. selecionar luz: anel de destaque, Delete apaga', async ({ page }) => {
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')

  await armarALuz(page)
  await page.mouse.click(box.x + 500, box.y + 500)
  expect((await getMapState(page)).lights.length).toBe(1)

  await selectTool(page, 'Selecionar')
  await page.mouse.click(box.x + 500, box.y + 500)

  expect(await getSelection(page)).toEqual({ kind: 'light', id: expect.any(String) })
  await expect(deleteButton(page)).toHaveText('Apagar luz selecionada')

  await page.keyboard.press('Delete')
  expect((await getMapState(page)).lights.length).toBe(0)
})

test('3. selecionar região: preenchimento de destaque, Delete apaga', async ({ page }) => {
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')

  await selectTool(page, 'Região')
  await page.mouse.click(box.x + 400, box.y + 400)
  await page.mouse.click(box.x + 500, box.y + 400)
  await page.mouse.click(box.x + 450, box.y + 500)
  await page.mouse.dblclick(box.x + 450, box.y + 500)
  expect((await getMapState(page)).regions.length).toBe(1)

  await selectTool(page, 'Selecionar')
  // clique dentro do triângulo (centroide aproximado)
  await page.mouse.click(box.x + 450, box.y + 435)

  expect(await getSelection(page)).toEqual({ kind: 'region', id: expect.any(String) })
  await expect(deleteButton(page)).toHaveText('Apagar região selecionada')

  await page.keyboard.press('Delete')
  expect((await getMapState(page)).regions.length).toBe(0)
})

test('4. selecionar token: halo de destaque, Delete apaga (comportamento preexistente)', async ({ page }) => {
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')

  await page.evaluate(async () => {
    const mod = await import('/src/stores/mapStore.ts')
    mod.useMapStore.getState().addToken({ id: 'tokSel', characterId: null, name: 'Token', x: 400, y: 400, size: 1, image: null })
  })
  await selectTool(page, 'Selecionar')
  const noToken = await naTela(page, box, 400, 400)
  await page.mouse.click(noToken.x, noToken.y)

  expect(await getSelection(page)).toEqual({ kind: 'token', id: 'tokSel' })
  await expect(deleteButton(page)).toHaveText('Apagar token selecionado')

  await page.keyboard.press('Delete')
  expect((await getMapState(page)).tokens.length).toBe(0)
})

test('5. selecionar peça (prop): contorno de destaque, Delete apaga', async ({ page }) => {
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')

  // ferramenta "Peça" dispara um file picker nativo (Tauri dialog), não automatizável aqui —
  // adiciona a peça direto na store, igual ao padrão já usado para token no teste 4b de
  // task4-drawing-tools.spec.ts.
  await page.evaluate(async () => {
    const mod = await import('/src/stores/mapStore.ts')
    mod.useMapStore.getState().addProp({ id: 'propSel', src: 'fake.png', x: 400, y: 400, width: 64, height: 64, linkedMapPath: null })
  })
  await selectTool(page, 'Selecionar')
  const naPeca = await naTela(page, box, 400, 400)
  await page.mouse.click(naPeca.x, naPeca.y)

  expect(await getSelection(page)).toEqual({ kind: 'prop', id: 'propSel' })
  await expect(deleteButton(page)).toHaveText('Apagar objeto selecionado')

  await page.keyboard.press('Delete')
  expect((await getMapState(page)).props.length).toBe(0)
})

test('6. clique em área vazia desseleciona: botão volta a "Nada selecionado" e fica desabilitado', async ({ page }) => {
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')

  await page.evaluate(async () => {
    const mod = await import('/src/stores/mapStore.ts')
    mod.useMapStore.getState().addToken({ id: 'tokEmpty', characterId: null, name: 'Token', x: 400, y: 400, size: 1, image: null })
  })
  await selectTool(page, 'Selecionar')
  const noToken = await naTela(page, box, 400, 400)
  await page.mouse.click(noToken.x, noToken.y)
  expect(await getSelection(page)).not.toBeNull()

  // y 600, não 700: a barra de ferramentas mora no pé do mapa desde a fatia 6.
  await page.mouse.click(box.x + 900, box.y + 600)

  expect(await getSelection(page)).toBeNull()
  await expect(deleteButton(page)).toHaveText('Nada selecionado')
  await expect(deleteButton(page)).toBeDisabled()
})

test('7. sem erro de console durante o fluxo completo de seleção+apagar', async ({ page }) => {
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')

  const consoleErrors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => consoleErrors.push(String(err)))

  await selectTool(page, 'Parede')
  await page.mouse.move(box.x + 400, box.y + 400)
  await page.mouse.down()
  await page.mouse.move(box.x + 600, box.y + 400, { steps: 5 })
  await page.mouse.up()

  await armarALuz(page)
  await page.mouse.click(box.x + 700, box.y + 500)

  await selectTool(page, 'Região')
  await page.mouse.click(box.x + 400, box.y + 550)
  await page.mouse.click(box.x + 500, box.y + 550)
  await page.mouse.click(box.x + 450, box.y + 650)
  await page.mouse.dblclick(box.x + 450, box.y + 650)

  await page.evaluate(async () => {
    const mod = await import('/src/stores/mapStore.ts')
    mod.useMapStore.getState().addToken({ id: 'tokConsole', characterId: null, name: 'Token', x: 900, y: 400, size: 1, image: null })
  })
  // Os quatro existem: sem isto, "apagou tudo" passaria com algum que nem nasceu.
  const criados = await getMapState(page)
  expect([criados.walls.length, criados.lights.length, criados.regions.length, criados.tokens.length]).toEqual([1, 1, 1, 1])

  await selectTool(page, 'Selecionar')
  await page.mouse.click(box.x + 500, box.y + 400)
  await page.keyboard.press('Delete')
  await page.mouse.click(box.x + 700, box.y + 500)
  await page.keyboard.press('Delete')
  await page.mouse.click(box.x + 450, box.y + 585)
  await page.keyboard.press('Delete')
  const noToken = await naTela(page, box, 900, 400)
  await page.mouse.click(noToken.x, noToken.y)
  await page.keyboard.press('Delete')

  const state = await getMapState(page)
  expect(state.walls.length).toBe(0)
  expect(state.lights.length).toBe(0)
  expect(state.regions.length).toBe(0)
  expect(state.tokens.length).toBe(0)
  expect(consoleErrors).toEqual([])
})
