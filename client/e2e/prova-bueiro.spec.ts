import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Stair, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * PROVA DA ESCADA DE BUEIRO (mecânica 3a, 14/12/2026, `pixi/escadaDeBueiro.ts`). Não é jornada nem portão; só roda
 * com PROVA_BUEIRO=1. O mapa: cinco bueiros à vista (três descendo, dois subindo, de fundo claro), uma escada reta comum e
 * um bueiro secreto. O mestre vê tudo (zoom normal e alto); a jogadora vê os cinco e não o secreto. O "Feitio:
 * Bueiro" é ligado por clique na ficha da escada reta. O p95 do quadro é medido com os cinco bueiros na tela e o zoom
 * mudando a cada quadro (cada quadro repinta as escadas).
 * Saída: `docs/design/mecanicas/bueiro/` (as fotos e o relato com o p95).
 */
test.use({ trace: 'off', video: 'off', viewport: { width: 1280, height: 800 } })

const PASTA_DA_PROVA = '../docs/design/mecanicas/bueiro'
const AVENTURA = 'TESTE-CLAUDE Bueiro'
const ID_CENA = 'scene_bueiro'
const CHAVE_DO_MAPA = 'map_bueiro'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const CODIGO = 'BUEIR1'
const BIA = 'Bia'
const FICHA = 'Lara'
const GRADE = 50
const COLUNAS = 20
const LINHAS = 12
const LARGURA = COLUNAS * GRADE
const ALTURA = LINHAS * GRADE
const TELA = { width: 1280, height: 800 }
const MEDIR_MS = 3_000
const RETA = { id: 'escada-reta', x: 820, y: 200 }
const BUEIROS_A_VISTA = ['bueiro-1', 'bueiro-2', 'bueiro-3', 'bueiro-4', 'bueiro-5']

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function bueiro(id: string, direction: Stair['direction'], x1: number, y1: number, x2: number, y2: number, stepWidth: number, extra: Partial<Stair> = {}): Stair {
  return { id, shape: 'straight', direction, feitio: 'bueiro', segments: [{ x1, y1, x2, y2 }], stepWidth, ...extra }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS, LINHAS, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, x: 525, y: 325, size: 1, image: null, color: '#3cff00' }
  const reta: Stair = { id: RETA.id, shape: 'straight', direction: 'down', segments: [{ x1: RETA.x, y1: 150, x2: RETA.x, y2: 250 }], stepWidth: 50 }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    tokens: [lara],
    stairs: [
      bueiro('bueiro-1', 'down', 250, 150, 250, 250, 100),
      bueiro('bueiro-2', 'down', 400, 150, 475, 150, 75),
      bueiro('bueiro-3', 'down', 650, 200, 650, 250, 50),
      bueiro('bueiro-4', 'up', 300, 450, 380, 450, 80),
      bueiro('bueiro-5', 'up', 700, 400, 700, 500, 100),
      reta,
      bueiro('bueiro-secreto', 'down', 880, 450, 880, 530, 80, { secret: true }),
    ],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_bueiro', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/** Onde um ponto do mundo cai na página do mestre. */
async function naTela(page: Page, p: { x: number; y: number }): Promise<{ x: number; y: number }> {
  return page.evaluate(async ({ x, y }) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const cv = document.querySelector('canvas')
    if (!(cv instanceof HTMLCanvasElement)) throw new Error('sem canvas')
    const caixa = cv.getBoundingClientRect()
    const cam = mapas.useMapStore.getState().camera
    return { x: caixa.left + x * cam.scale + cam.x, y: caixa.top + y * cam.scale + cam.y }
  }, p)
}

/** Liga (`'bueiro'`) ou desliga (`null`) o feitio dos cinco bueiros à vista, pela ação da store (a do painel). */
async function feitioEmTodos(page: Page, feitio: 'bueiro' | null): Promise<void> {
  await page.evaluate(async ({ ids, feitio }) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    for (const id of ids) mapas.useMapStore.getState().setStairFeitio(id, feitio)
  }, { ids: BUEIROS_A_VISTA, feitio })
  await page.waitForTimeout(500)
}

/**
 * Os quadros (rAF) e as tarefas longas durante `ms`. No mestre, a roda do mouse (o mesmo `onWheel` do app) aproxima e
 * afasta a cada quadro, no meio do canvas: cada quadro repinta as escadas, e no fim a câmera volta ao zoom de antes.
 */
async function medir(page: Page, ms: number, mexerNoZoom: boolean): Promise<{ p95: number; maior: number; quadros: number; longas: number[] }> {
  return page.evaluate(async ({ ms, mexerNoZoom }) => {
    const cv = document.querySelector('canvas')
    if (!(cv instanceof HTMLCanvasElement)) throw new Error('sem canvas')
    const caixa = cv.getBoundingClientRect()
    const roda = (deltaY: number): void => {
      cv.dispatchEvent(new WheelEvent('wheel', { deltaY, clientX: caixa.left + caixa.width / 2, clientY: caixa.top + caixa.height / 2, bubbles: true, cancelable: true }))
    }
    const longas: number[] = []
    const obs = new PerformanceObserver((l) => {
      for (const e of l.getEntries()) longas.push(Math.round(e.duration))
    })
    obs.observe({ type: 'longtask' })
    // O tempo de cada quadro é a diferença entre os carimbos do rAF (o começo do quadro), e não o relógio lido depois
    // do `await`: esse soma a espera da fila de microtarefas e põe ~0,5 ms de tremor até na tela parada.
    const quadro = (): Promise<number> => new Promise((r) => requestAnimationFrame(r))
    const deltas: number[] = []
    let antes = await quadro()
    const fim = antes + ms
    let i = 0
    while (antes < fim) {
      // Seis quadros aproximando, seis afastando: a soma volta a zero.
      if (mexerNoZoom) roda(i % 12 < 6 ? -20 : 20)
      i += 1
      const agora = await quadro()
      deltas.push(agora - antes)
      antes = agora
    }
    if (mexerNoZoom) for (let k = i % 12; k % 12 !== 0; k += 1) roda(k % 12 < 6 ? -20 : 20)
    await new Promise((r) => setTimeout(r, 50))
    obs.disconnect()
    deltas.sort((a, b) => a - b)
    return { p95: Math.round(deltas[Math.floor(0.95 * (deltas.length - 1))] * 10) / 10, maior: Math.round(deltas[deltas.length - 1]), quadros: deltas.length, longas }
  }, { ms, mexerNoZoom })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('prova do bueiro: mestre (zoom normal e alto), jogadora sem o secreto, Feitio por clique e p95', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_BUEIRO !== '1', 'só a prova do bueiro (PROVA_BUEIRO=1)')
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  mkdirSync(PASTA_DA_PROVA, { recursive: true })
  const relato: string[] = ['Chromium do Playwright, 1280 x 800']
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: 10_000 })
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: 10_000 }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(2_000)

  const tela = await mestre.locator('canvas').first().boundingBox()
  if (tela === null) throw new Error('sem canvas')
  const zoom = (): Promise<string> => mestre.evaluate(() => document.body.innerText.match(/\d+%/g)?.at(-1) ?? '?')
  await mestre.screenshot({ path: `${PASTA_DA_PROVA}/1-mestre-zoom-normal.png`, clip: tela })
  relato.push(`1-mestre-zoom-normal: zoom ${await zoom()}`)
  await jogadora.waitForTimeout(1_500)
  await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/3-jogadora.png` })

  // O p95 com os cinco bueiros na tela, antes de mexer na câmera para as fotos de perto. A/B/A na mesma máquina: com
  // o bueiro, com as mesmas escadas retas (o feitio desligado pela store) e com o bueiro de novo; a jogadora parada
  // é o chão do ruído da máquina (outros agentes rodando).
  const texto = (m: Awaited<ReturnType<typeof medir>>): string => `p95 ${m.p95} ms, maior ${m.maior} ms, ${m.quadros} quadros, tarefas longas [${m.longas.join(', ')}]`
  const mestreParado = await medir(mestre, MEDIR_MS, false)
  const naJogadora = await medir(jogadora, MEDIR_MS, false)
  const noMestre = await medir(mestre, MEDIR_MS, true)
  await feitioEmTodos(mestre, null)
  const semBueiro = await medir(mestre, MEDIR_MS, true)
  await feitioEmTodos(mestre, 'bueiro')
  const deNovo = await medir(mestre, MEDIR_MS, true)
  relato.push(`mestre parado com os 5 bueiros + reta + secreto na tela: ${texto(mestreParado)}`)
  relato.push(`jogadora parada com os 5 bueiros na tela: ${texto(naJogadora)}`)
  relato.push(`A  mestre, zoom pela roda a cada quadro (cada quadro repinta as escadas), com os bueiros: ${texto(noMestre)}`)
  relato.push(`B  mestre, as mesmas escadas como retas (feitio desligado), mesmo zoom: ${texto(semBueiro)}`)
  relato.push(`A2 mestre, bueiros de novo, mesmo zoom: ${texto(deNovo)}`)

  // "Feitio: Bueiro" por clique: a escada reta selecionada pelo clique e o Bueiro escolhido na ficha.
  await mestre.waitForTimeout(500)
  const ponto = await naTela(mestre, { x: RETA.x, y: RETA.y })
  await mestre.mouse.click(ponto.x, ponto.y)
  await mestre.waitForTimeout(600)
  const feitio = mestre.getByRole('radiogroup', { name: 'Feitio da escada' })
  await feitio.scrollIntoViewIfNeeded()
  await feitio.getByRole('radio', { name: 'Bueiro' }).click()
  await expect(feitio.getByRole('radio', { name: 'Bueiro' })).toHaveAttribute('aria-checked', 'true')
  await mestre.waitForTimeout(500)
  await mestre.screenshot({ path: `${PASTA_DA_PROVA}/4-painel-feitio-bueiro.png`, clip: { x: 0, y: 0, width: 340, height: 800 } })
  await mestre.screenshot({ path: `${PASTA_DA_PROVA}/5-mestre-reta-virou-bueiro.png`, clip: tela })
  relato.push('Feitio: Bueiro ligado por clique na ficha da escada reta (aria-checked = true)')

  // De perto, pela roda do mouse: o bueiro grande que desce e o grande que sobe. A roda de volta no mesmo ponto
  // devolve a câmera de antes.
  await mestre.keyboard.press('Escape')
  const rodar = async (passos: number, deltaY: number): Promise<void> => {
    for (let i = 0; i < passos; i += 1) {
      await mestre.mouse.wheel(0, deltaY)
      await mestre.waitForTimeout(120)
    }
  }
  const fotosDePerto = [
    { nome: '2a-mestre-zoom-alto-desce', centro: { x: 250, y: 200 } },
    { nome: '2b-mestre-zoom-alto-sobe', centro: { x: 700, y: 450 } },
  ]
  for (const { nome, centro } of fotosDePerto) {
    const perto = await naTela(mestre, centro)
    await mestre.mouse.move(perto.x, perto.y)
    await rodar(9, -120)
    await mestre.waitForTimeout(800)
    await mestre.screenshot({ path: `${PASTA_DA_PROVA}/${nome}.png`, clip: tela })
    relato.push(`${nome}: zoom ${await zoom()}`)
    await rodar(9, 120)
  }

  // A jogadora com o painel fechado e a tela aproximada nos bueiros grandes (volta 1 do conselho), pelos botões dela.
  // O botão do painel se chama "Fechar painel" aberto; a classe acha ele nos dois estados.
  const painel = jogadora.locator('.pp-bar > .pp-toggle')
  if ((await painel.getAttribute('aria-expanded')) === 'true') await painel.click()
  await expect(painel).toHaveAttribute('aria-expanded', 'false')
  const aproximar = jogadora.getByRole('button', { name: 'Aproximar' })
  for (let i = 0; i < 1; i += 1) {
    await aproximar.click()
    await jogadora.waitForTimeout(300)
  }
  await jogadora.waitForTimeout(1_000)
  await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/6-jogadora-painel-fechado.png` })
  relato.push('6-jogadora-painel-fechado: painel fechado pelo botão Painel, 1 clique em Aproximar')

  writeFileSync(`${PASTA_DA_PROVA}/relato.txt`, `${relato.join('\n')}\n`)
  // Com os 5 bueiros na tela: p95 de até 17 ms parado, nos dois lados; no zoom de todo quadro, o bueiro não pode
  // custar mais que 1 ms sobre as mesmas escadas retas (o zoom sozinho já passa dos 17 ms numa máquina ocupada).
  expect(Math.max(mestreParado.p95, naJogadora.p95)).toBeLessThanOrEqual(17)
  expect(Math.max(noMestre.p95, deNovo.p95)).toBeLessThanOrEqual(semBueiro.p95 + 1)
  expect([mestreParado, naJogadora, noMestre, semBueiro, deNovo].flatMap((m) => m.longas).every((ms) => ms < 200)).toBe(true)
})
