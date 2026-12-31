/**
 * CAVERNA, RELEVO E VULCÃO NA TELA (31/12/2026), a parte que o `desempenho/terreno/` não vê: a placa de vídeo, o worker que pinta e o quadro de
 * verdade. A cena com os três, num mapa de `LAB_TERRENO_LADO` (500), na tela do mestre e na da jogadora, só por gesto no canvas.
 * Meta: p95 do quadro até 20 ms andando e no zoom, e nenhuma tarefa de 200 ms, nem ao soltar.
 *
 * Da pasta client, pela fila do navegador:
 *   LAB_DES_MODO=dev npx playwright test -c playwright.desempenho.config.ts terreno.spec
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from '../e2e/helpers/lanDeMentira'
import { addToken, createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { cavar } from '../src/regras/caverna/gestos'
import { aparenciaNova, cenaDaCaverna, gestoNoMapa } from '../src/regras/caverna/noMapa'
import { porMontanha } from '../src/regras/relevo/gestos'
import { cenaDoRelevo, comOGestoNoRelevo } from '../src/regras/relevo/noMapa'
import { porVulcao, VULCAO_NOVO } from '../src/regras/relevo/vulcao'
import type { MapData } from '../src/types/map'

const G = 64
const LADO = Number(process.env.LAB_TERRENO_LADO ?? 500)
const M = LADO / 2
const TELA = { width: 1600, height: 900 }
const PASTA = 'C:/appdata/maps/map_terreno'
const [AVENTURA, CENA] = ['Terreno enorme', 'scene_terreno']
const ANA = { clientId: 'c-ana', nome: 'Ana', ficha: 'Ficha Ana', tokenId: 'tok-ana', personagemId: 'p-ana' }
const META_P95_MS = 20
/** Pasta para as fotos (fora do repositório). Vazio = só os números. */
const FOTOS = process.env.LAB_TERRENO_FOTOS ?? ''
const TAREFA_LONGA_MS = 200
type Ponto = { x: number; y: number }
type Lado = 'appMestre' | 'appJogador'

function cena(): MapData {
  let map: MapData = {
    ...createEmptyMap(CENA, AVENTURA, LADO, LADO, G),
    fog: { mode: 'per-token', revealed: [] },
    visionCells: 20,
    offFloor: 'free',
    floor: [{ id: 'forro', shape: { kind: 'rect', cx: (LADO * G) / 2, cy: (LADO * G) / 2, w: LADO * G, h: LADO * G }, op: 'add', modifiers: {}, material: 'grama' }],
  }
  map = gestoNoMapa(map, 0, cavar(cenaDaCaverna(map, 0, { casca: 3, irregular: 1 }), [[M - 20, M], [M, M + 2], [M + 14, M - 2]], 4), { grao: 1, aparencia: aparenciaNova() }).map
  map = comOGestoNoRelevo(map, 0, porMontanha(cenaDoRelevo(map, 0), { x: M - 22, y: M - 26, raio: 16, semente: 7 })).map
  map = porVulcao(map, 0, VULCAO_NOVO, { lugar: [M + 24, M - 32], semente: 3 }).map
  return addToken(map, { id: ANA.tokenId, characterId: ANA.personagemId, name: ANA.ficha, x: (M - 14) * G, y: M * G, size: 1, image: null, color: '#3cff00' })
}

function disco(map: MapData): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const aventura = { version: 1, id: 'adv_terreno', name: AVENTURA, startSceneId: CENA, scenes: [{ id: CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [{ id: ANA.personagemId, tipo: 'jogador', nome: ANA.ficha, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }] }
  return { [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2), 'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }), [`${PASTA}/map.json`]: serializeMap(map) }
}

interface JanelaDaMedida {
  __longas?: number[][]
  __quadros?: number[]
  __labSonda?: Partial<Record<Lado, { stage: { children: Array<{ scale: { x: number }; toGlobal: (p: Ponto) => Ponto }> } }>>
}

async function coletar(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const alvo = window as unknown as JanelaDaMedida // as: campos da medida pendurados no window
    const longas: number[][] = (alvo.__longas = [])
    const quadros: number[] = (alvo.__quadros = [])
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) longas.push([e.startTime, e.duration])
    }).observe({ entryTypes: ['longtask'] })
    const quadro = (t: number): void => {
      quadros.push(t)
      requestAnimationFrame(quadro)
    }
    requestAnimationFrame(quadro)
  })
}

async function naTela(page: Page, lado: Lado, ponto: Ponto): Promise<Ponto & { escala: number }> {
  return page.evaluate(({ lado, ponto }) => {
    const mundo = (window as unknown as JanelaDaMedida).__labSonda?.[lado]?.stage.children[0] // as: a sonda pendura no window
    if (mundo === undefined) throw new Error(`sem ${lado} na sonda`)
    const g = mundo.toGlobal(ponto)
    const caixa = document.querySelector('canvas')?.getBoundingClientRect()
    return { x: g.x + (caixa?.left ?? 0), y: g.y + (caixa?.top ?? 0), escala: mundo.scale.x }
  }, { lado, ponto })
}

const MEIO = { x: TELA.width * 0.5, y: TELA.height * 0.5 }

/** A casa com `px` na tela e o `ponto` do mundo no meio da vista. */
async function enquadrar(page: Page, lado: Lado, ponto: Ponto, px: number): Promise<void> {
  for (let i = 0; i < 160; i += 1) {
    const { escala } = await naTela(page, lado, ponto)
    if (Math.abs(escala * G - px) < px * 0.1) break
    await page.mouse.move(MEIO.x, MEIO.y)
    await page.mouse.wheel(0, escala * G < px ? -60 : 60)
    await page.waitForTimeout(30)
  }
  for (let i = 0; i < 120; i += 1) {
    const c = await naTela(page, lado, ponto)
    const [dx, dy] = [Math.max(-500, Math.min(500, MEIO.x - c.x)), Math.max(-300, Math.min(300, MEIO.y - c.y))]
    if (Math.hypot(dx, dy) < 12) break
    await page.mouse.move(MEIO.x - dx / 2, MEIO.y - dy / 2)
    await page.mouse.down({ button: 'middle' })
    await page.mouse.move(MEIO.x + dx / 2, MEIO.y + dy / 2, { steps: 4 })
    await page.mouse.up({ button: 'middle' })
    await page.waitForTimeout(30)
  }
}

type Medida = Record<string, { p95: number; tarefa: number }>

/** Roda as fases em ordem e diz, de cada uma, o p95 do quadro e a maior tarefa. */
async function medir(page: Page, fases: readonly (readonly [nome: string, fazer: () => Promise<void>])[]): Promise<Medida> {
  const marcas: [string, number][] = []
  for (const [nome, fazer] of fases) {
    marcas.push([nome, await page.evaluate(() => performance.now())])
    await fazer()
    marcas.push(['', await page.evaluate(() => performance.now())])
    await page.waitForTimeout(1_200)
  }
  return page.evaluate((marcas) => {
    const janela = window as unknown as JanelaDaMedida // as: campos da medida pendurados no window
    const tempos = janela.__quadros ?? []
    const um = (n: number): number => Math.round(n * 10) / 10
    return Object.fromEntries(marcas.flatMap(([nome, de], k) => {
      if (nome === '') return []
      const ate = marcas[k + 1][1]
      const quadros = tempos.slice(1).map((t, i) => [t, t - tempos[i]]).filter(([t]) => t >= de && t < ate).map(([, d]) => d).sort((a, b) => a - b)
      const tarefas = (janela.__longas ?? []).filter(([t]) => t >= de && t < ate).map(([, d]) => d)
      return [[nome, { p95: um(quadros[Math.floor(quadros.length * 0.95)] ?? 0), tarefa: um(Math.max(0, ...tarefas)) }]]
    }))
  }, marcas)
}

const andarEZoom = (page: Page): (readonly [string, () => Promise<void>])[] => [
  ['parado', () => page.waitForTimeout(1_500)],
  ['vista', async () => {
    await page.mouse.move(MEIO.x, MEIO.y)
    await page.mouse.down({ button: 'middle' })
    for (let t = 0; t <= 100; t += 1) {
      await page.mouse.move(MEIO.x + 400 * Math.sin((t / 50) * Math.PI), MEIO.y + 250 * Math.sin((t / 25) * Math.PI))
      await page.waitForTimeout(16)
    }
    await page.mouse.up({ button: 'middle' })
  }],
  ['zoom', async () => {
    for (let t = 0; t < 80; t += 1) {
      await page.mouse.wheel(0, t < 40 ? 40 : -40)
      await page.waitForTimeout(25)
    }
  }],
]

/** Um arrasto por lugares do mundo, em quadrados; o que vem depois de soltar entra na mesma fase. */
async function arrastar(page: Page, lugares: readonly (readonly [number, number])[]): Promise<void> {
  const pontos = await Promise.all(lugares.map(([x, y]) => naTela(page, 'appMestre', { x: x * G, y: y * G })))
  await page.mouse.move(pontos[0].x, pontos[0].y)
  await page.mouse.down()
  for (const p of pontos.slice(1)) await page.mouse.move(p.x, p.y, { steps: 30 })
  await page.mouse.up()
  await page.waitForTimeout(900)
}

/** A ferramenta e o modo dela, pelas teclas de número do cartão. */
async function pegar(page: Page, ferramenta: 'caverna' | 'relevo', tecla: string): Promise<void> {
  await page.evaluate((ferramenta) => {
    const store = (window as unknown as { __labSonda?: { mapStore?: { getState: () => { setActiveTool: (t: string) => void } } } }).__labSonda?.mapStore // as: a sonda pendura no window
    store?.getState().setActiveTool(ferramenta)
  }, ferramenta)
  await page.mouse.move(MEIO.x, MEIO.y)
  await page.keyboard.press(tecla)
}

/** Quantos passos o desfazer tem: é por ele que a medida sabe que o gesto pegou, e não passou em branco. */
const passos = (page: Page): Promise<number> => page.evaluate(() => (window as unknown as { __labSonda?: { mapStore?: { getState: () => { past: unknown[] } } } }).__labSonda?.mapStore?.getState().past.length ?? -1) // as: a sonda pendura no window

/** O gesto, com a prova de que ele mudou o mapa num passo só. */
const queMuda = (page: Page, fazer: () => Promise<void>, quanto = 1) => async (): Promise<void> => {
  const antes = await passos(page)
  await fazer()
  expect.soft(await passos(page) - antes, 'passos no desfazer').toBe(quanto)
}

async function foto(page: Page, nome: string): Promise<void> {
  if (FOTOS === '') return
  mkdirSync(FOTOS, { recursive: true })
  await page.screenshot({ path: join(FOTOS, `${nome}.jpg`), type: 'jpeg', quality: 60 })
}

test.afterEach(fecharAsJogadoras)

test(`caverna, relevo e vulcão num mapa de ${LADO}`, async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ baseURL, viewport: TELA, deviceScaleFactor: 1 })
  const mestre = await ctx.newPage()
  await coletar(mestre)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(cena()), aventura: AVENTURA, codigo: 'TERR01', guardaAsGravacoes: false })
  const meio = { x: M * G, y: (M - 14) * G }
  const numeros: Record<string, Medida> = {}
  for (const [qual, px] of [['perto', 34], ['longe', 12]] as const) {
    await enquadrar(mestre, 'appMestre', meio, px)
    await mestre.waitForTimeout(4_000)
    numeros[`mestre, ${qual}`] = await medir(mestre, andarEZoom(mestre))
  }
  await enquadrar(mestre, 'appMestre', { x: M * G, y: (M + 10) * G }, 24)
  await mestre.waitForTimeout(2_000)
  await pegar(mestre, 'caverna', '2')
  numeros['gestos da caverna'] = await medir(mestre, [
    ['cavar', queMuda(mestre, () => arrastar(mestre, [[M - 14, M + 6], [M + 2, M + 10], [M + 14, M + 6]]))],
    ['cavar de novo', queMuda(mestre, () => arrastar(mestre, [[M - 8, M + 8], [M - 6, M + 18], [M + 8, M + 19]]))],
    ['abrir salão', queMuda(mestre, async () => {
      await pegar(mestre, 'caverna', '4')
      await arrastar(mestre, [[M + 8, M + 6], [M + 24, M + 6], [M + 24, M + 20], [M + 9, M + 20], [M + 8, M + 7]])
    })],
  ])
  await foto(mestre, 'mestre-caverna')
  await pegar(mestre, 'relevo', '3')
  numeros['gestos do relevo'] = await medir(mestre, [
    ['pintar altura', queMuda(mestre, () => arrastar(mestre, [[M - 17, M + 20], [M - 3, M + 18]]))],
    ['puxar montanha', queMuda(mestre, async () => {
      await pegar(mestre, 'relevo', '2')
      await arrastar(mestre, [[M - 14, M + 22], [M - 2, M + 22]])
    })],
    ['desfazer', queMuda(mestre, async () => {
      await foto(mestre, 'mestre-relevo')
      await mestre.keyboard.press('Control+z')
      await mestre.waitForTimeout(900)
    }, -1)],
  ])
  const ana = await jogadoraEntra(browser, baseURL ?? '', rede, { clientId: ANA.clientId, nome: ANA.nome, viewport: TELA, espera: 90_000, antesDeAbrir: coletar })
  await mestreAtribui(mestre, ANA.nome, ANA.ficha)
  await expect(ana.locator('canvas').first()).toBeVisible()
  await ana.bringToFront()
  await enquadrar(ana, 'appJogador', { x: (M - 10) * G, y: M * G }, 34)
  await ana.waitForTimeout(3_000)
  numeros.jogadora = await medir(ana, [...andarEZoom(ana), ['andar com a ficha', async () => {
    const [de, para] = await Promise.all([M - 14, M - 4].map((x) => naTela(ana, 'appJogador', { x: x * G, y: M * G })))
    await ana.mouse.move(de.x, de.y)
    await ana.mouse.down()
    await ana.mouse.move(para.x, para.y, { steps: 40 })
    await ana.mouse.up()
    await ana.waitForTimeout(1_500)
  }]])
  await foto(ana, 'jogadora')
  const memoria = await mestre.evaluate(() => Math.round(((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576)) // as: `memory` só existe no Chromium
  console.log(`MEDIDA terreno ${LADO} ${JSON.stringify({ numeros, memoria })}`)
  await ctx.close()
  for (const [onde, medida] of Object.entries(numeros)) {
    for (const [fase, { p95, tarefa }] of Object.entries(medida)) {
      if (fase === 'vista' || fase === 'zoom') expect.soft(p95, `${onde}, ${fase}: p95 do quadro`).toBeLessThanOrEqual(META_P95_MS)
      expect.soft(tarefa, `${onde}, ${fase}: a maior tarefa`).toBeLessThan(TAREFA_LONGA_MS)
    }
  }
})
