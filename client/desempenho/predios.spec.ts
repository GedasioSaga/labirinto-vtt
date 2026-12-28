/**
 * OS PRÉDIOS POR FORA (Cidade viva, 27/12/2026): 40 prédios num mapa de 200 x 200, na tela do mestre e na da jogadora, contra os
 * mesmos 40 só com o telhado de sempre. Gesto de verdade no canvas: a vista anda, o zoom vai e volta, a ficha corre a rua.
 * Meta com a vista andando e no zoom: p95 do quadro até 17 ms e nenhuma tarefa de 200 ms ou mais. A ficha que corre é só anotada, ao
 * lado da mesma corrida sem prédio: em 28/12/2026 ela já passava da meta no mestre com a mesa aberta e só telhados.
 *
 * Da pasta client, pela fila do navegador:
 *   LAB_DES_MODO=dev npx playwright test -c playwright.desempenho.config.ts predios
 * `LAB_PREDIOS_FOTOS`: pasta para as fotos das duas telas (fora do repositório). Vazio = só os números.
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from '../e2e/helpers/lanDeMentira'
import { addDoorOnWall, addRoom, addToken, createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Wall } from '../src/types/map'
import { JEITOS_DO_PREDIO, type JeitoDoPredio } from '../src/types/mapa/predios'

const G = 64
const CELULAS = 200
const TELA = { width: 1600, height: 900 }
const PASTA = 'C:/appdata/maps/map_predios'
const AVENTURA = 'Cidade dos quarenta'
const CENA = 'scene_predios'
const ANA = { clientId: 'c-ana', nome: 'Ana', ficha: 'Ficha Ana', tokenId: 'tok-ana', personagemId: 'p-ana' }
const FOTOS = process.env.LAB_PREDIOS_FOTOS ?? ''
const META_P95_MS = 17
const TAREFA_LONGA_MS = 200

const COLUNAS = 8
const LINHAS = 5
/** O canto do primeiro lote e o passo entre lotes, em casas. */
const INICIO = { x: 40, y: 50 }
const PASSO = { x: 15, y: 19 }
const ANDARES: Record<JeitoDoPredio, number> = { casa: 1, sobrado: 3, apartamento: 5, torre: 8, templo: 2 }
/** A rua de baixo do lote do meio: a ficha da jogadora corre aqui. */
const RUA = { x: (INICIO.x + 3 * PASSO.x + 4.5) * G, y: (INICIO.y + 2 * PASSO.y + 9.5) * G }

type Ponto = { x: number; y: number }

const ret = (w: number, h: number): Ponto[] => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }]

/** O contorno do lote `i`, em casas a partir do canto dele: um em L, um girado, um redondo, o resto retangular. */
function contorno(i: number): Ponto[] {
  if (i === 6) return [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 4 }, { x: 5, y: 4 }, { x: 5, y: 8 }, { x: 0, y: 8 }]
  if (i === 12) {
    const giro = Math.PI / 6
    return ret(7, 6).map((p) => ({ x: 4.5 + (p.x - 3.5) * Math.cos(giro) - (p.y - 3) * Math.sin(giro), y: 4 + (p.x - 3.5) * Math.sin(giro) + (p.y - 3) * Math.cos(giro) }))
  }
  if (i === 18) return Array.from({ length: 24 }, (_, k) => ({ x: 4.5 + 4 * Math.cos((k * Math.PI) / 12), y: 4 + 4 * Math.sin((k * Math.PI) / 12) }))
  return ret(9, 8)
}

function cidade(comPredio: boolean): MapData {
  let map: MapData = {
    ...createEmptyMap(CENA, AVENTURA, CELULAS, CELULAS, G),
    background: { type: 'color', src: '#5d6b45' },
    fog: { mode: 'per-token', revealed: [] },
    visionCells: 40,
    periodoFixo: 'dia',
  }
  for (let i = 0; i < COLUNAS * LINHAS; i++) {
    const canto = { x: INICIO.x + (i % COLUNAS) * PASSO.x, y: INICIO.y + Math.floor(i / COLUNAS) * PASSO.y }
    const jeito = JEITOS_DO_PREDIO[i % JEITOS_DO_PREDIO.length]
    const loja = jeito === 'sobrado'
    const id = `predio-${i}`
    const points = contorno(i).map((p) => ({ x: (canto.x + p.x) * G, y: (canto.y + p.y) * G }))
    const region: Region = {
      id, points, tag: 'region', fillColor: '#8d8470', fillPattern: 'solid', data: {},
      room: {
        shape: points.length === 4 ? 'rect' : 'polygon',
        name: loja ? `Loja ${i}` : `Casa ${i}`,
        roof: true,
        ...(comPredio ? { predio: { jeito, andares: ANDARES[jeito], ...(loja ? { placa: true as const } : {}) } } : {}),
      },
    }
    const walls: Wall[] = points.map((a, k) => {
      const b = points[(k + 1) % points.length]
      return { id: `${id}-w${k}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y, blocksLight: true, blocksMove: true, door: null, regionId: id, regionEdgeIndex: k }
    })
    map = addRoom(map, region, walls)
    if (points.length === 4 && i !== 12) map = addDoorOnWall(map, `${id}-w2`, { x: (canto.x + 4.5) * G, y: (canto.y + 8) * G }, G, 'normal')
  }
  map = addToken(map, { id: ANA.tokenId, characterId: ANA.personagemId, name: ANA.ficha, x: RUA.x, y: RUA.y, size: 1, image: null, color: '#3cff00' })
  // Atrás da torre redonda (lote 18): a casa logo ao norte dela, coberta pela altura.
  return addToken(map, { id: 'tok-guarda', characterId: null, name: 'Guarda', x: RUA.x - PASSO.x * G, y: (INICIO.y + 2 * PASSO.y - 1.5) * G, size: 1, image: null, color: '#c0392b' })
}

function disco(map: MapData): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const aventura = { version: 1, id: 'adv_predios', name: AVENTURA, startSceneId: CENA, scenes: [{ id: CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [{ id: ANA.personagemId, tipo: 'jogador', nome: ANA.ficha, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }] }
  return { [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2), 'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }), [`${PASTA}/map.json`]: serializeMap(map) }
}

// ---------------------------------------------------------------- a página

type Lado = 'appMestre' | 'appJogador'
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
    const quadro = (t: number) => {
      quadros.push(t)
      requestAnimationFrame(quadro)
    }
    requestAnimationFrame(quadro)
  })
}

async function naTela(page: Page, lado: Lado, ponto: Ponto): Promise<Ponto & { escala: number }> {
  return page.evaluate(
    ({ lado, ponto }) => {
      const mundo = (window as unknown as JanelaDaMedida).__labSonda?.[lado]?.stage.children[0] // as: a sonda pendura no window
      if (mundo === undefined) throw new Error(`sem ${lado} na sonda`)
      const g = mundo.toGlobal(ponto)
      const caixa = document.querySelector('canvas')?.getBoundingClientRect()
      return { x: g.x + (caixa?.left ?? 0), y: g.y + (caixa?.top ?? 0), escala: mundo.scale.x }
    },
    { lado, ponto },
  )
}

const MEIO = { x: TELA.width * 0.42, y: TELA.height * 0.5 }

/** A casa com `px` na tela e o `ponto` do mundo no meio da vista. */
async function enquadrar(page: Page, lado: Lado, ponto: Ponto, px: number): Promise<void> {
  for (let i = 0; i < 80; i++) {
    const { escala } = await naTela(page, lado, ponto)
    if (Math.abs(escala * G - px) < px * 0.08) break
    await page.mouse.move(MEIO.x, MEIO.y)
    await page.mouse.wheel(0, escala * G < px ? -60 : 60)
    await page.waitForTimeout(40)
  }
  for (let i = 0; i < 30; i++) {
    const c = await naTela(page, lado, ponto)
    const dx = Math.max(-500, Math.min(500, MEIO.x - c.x))
    const dy = Math.max(-300, Math.min(300, MEIO.y - c.y))
    if (Math.hypot(dx, dy) < 12) break
    await page.mouse.move(MEIO.x - dx / 2, MEIO.y - dy / 2)
    await page.mouse.down({ button: 'middle' })
    await page.mouse.move(MEIO.x + dx / 2, MEIO.y + dy / 2, { steps: 6 })
    await page.mouse.up({ button: 'middle' })
    await page.waitForTimeout(60)
  }
}

/** Oito segundos: a vista anda em roda, o zoom vai e volta, a ficha da jogadora corre a rua. */
async function volta(page: Page, lado: Lado): Promise<{ p95: number; pior: number; quadros: number; longas: number; maiorTarefa: number; porFase: Record<string, { p95: number; tarefa: number }> }> {
  const fases: [string, number][] = []
  const comeca = async (fase: string) => void fases.push([fase, await page.evaluate(() => performance.now())])
  await comeca('vista')
  await page.mouse.move(MEIO.x, MEIO.y)
  await page.mouse.down({ button: 'middle' })
  for (let t = 0; t <= 100; t++) {
    await page.mouse.move(MEIO.x + 320 * Math.sin((t / 50) * Math.PI), MEIO.y + 160 * Math.sin((t / 25) * Math.PI))
    await page.waitForTimeout(16)
  }
  await page.mouse.up({ button: 'middle' })
  await comeca('zoom')
  for (let t = 0; t < 60; t++) {
    await page.mouse.wheel(0, t < 30 ? 30 : -30)
    await page.waitForTimeout(30)
  }
  for (const passo of [1, -1]) {
    const ficha = await page.evaluate(() => {
      const mapa = (window as unknown as { __labSonda?: { mapStore?: { getState: () => { map: MapData } } } }).__labSonda?.mapStore?.getState().map // as: a sonda pendura no window
      const t = mapa?.tokens.find((x) => x.id === 'tok-ana')
      return t === undefined ? null : { x: t.x, y: t.y }
    })
    await comeca(`arrasta ${passo}`)
    const onde = await naTela(page, lado, ficha ?? (passo === 1 ? RUA : { x: RUA.x + 6 * G, y: RUA.y }))
    const destino = 6 * G * onde.escala * passo
    await page.mouse.move(onde.x, onde.y)
    await page.mouse.down()
    for (let k = 1; k <= 50; k++) {
      await page.mouse.move(onde.x + (destino * k) / 50, onde.y)
      await page.waitForTimeout(16)
    }
    await comeca(`solta ${passo}`)
    await page.mouse.up()
    await page.waitForTimeout(700)
  }
  return page.evaluate((fases) => {
    const inicio = fases[0][1]
    const janela = window as unknown as JanelaDaMedida // as: campos da medida pendurados no window
    const tempos = (janela.__quadros ?? []).filter((t) => t >= inicio)
    const deQuadros = (de: number, ate: number) => tempos.slice(1).map((t, i) => [t, t - tempos[i]]).filter(([t]) => t >= de && t < ate).map(([, d]) => d).sort((a, b) => a - b)
    const deTarefas = (de: number, ate: number) => (janela.__longas ?? []).filter(([t]) => t >= de && t < ate).map(([, d]) => d)
    const um = (n: number) => Math.round(n * 10) / 10
    const quadros = deQuadros(inicio, Infinity)
    const longas = deTarefas(inicio, Infinity)
    const porFase = Object.fromEntries(
      fases.map(([fase, de], i) => {
        const ate = fases[i + 1]?.[1] ?? Infinity
        const q = deQuadros(de, ate)
        return [fase, { p95: um(q[Math.floor(q.length * 0.95)] ?? 0), tarefa: um(Math.max(0, ...deTarefas(de, ate))) }]
      }),
    )
    return { p95: um(quadros[Math.floor(quadros.length * 0.95)] ?? 0), pior: um(quadros.at(-1) ?? 0), quadros: quadros.length, longas: longas.length, maiorTarefa: um(Math.max(0, ...longas)), porFase }
  }, fases)
}

async function foto(page: Page, nome: string): Promise<void> {
  if (FOTOS === '') return
  mkdirSync(FOTOS, { recursive: true })
  await page.screenshot({ path: join(FOTOS, `${nome}.png`) })
}

/** A ficha atrás da torre; o mestre põe a da jogadora no templo do lote 19 e a tela dos dois sai com o corte; e a ficha da sala. */
async function fotosDoVeuDoCorteEDaFicha(mestre: Page, ana: Page): Promise<void> {
  await mestre.bringToFront()
  await enquadrar(mestre, 'appMestre', { x: RUA.x - 0.5 * PASSO.x * G, y: RUA.y - 7 * G }, 26)
  await mestre.waitForTimeout(400)
  await foto(mestre, 'atras-da-torre')
  const de = await naTela(mestre, 'appMestre', RUA)
  const para = await naTela(mestre, 'appMestre', { x: RUA.x, y: (INICIO.y + 2 * PASSO.y + 4) * G })
  await mestre.mouse.move(de.x, de.y)
  await mestre.mouse.down()
  await mestre.mouse.move(para.x, para.y, { steps: 12 })
  await mestre.mouse.up()
  await mestre.waitForTimeout(1_200)
  await foto(mestre, 'dentro-appMestre')
  await ana.bringToFront()
  await ana.waitForTimeout(1_200)
  await foto(ana, 'dentro-appJogador')
  await mestre.bringToFront()
  await mestre.keyboard.press('Escape')
  await mestre.getByRole('button', { name: /^Casa 0/ }).first().click()
  const titulo = mestre.getByRole('button', { name: /^Prédio/ }).first()
  await titulo.scrollIntoViewIfNeeded()
  if ((await titulo.getAttribute('aria-expanded')) === 'false') await titulo.click()
  await mestre.waitForTimeout(400)
  await foto(mestre, 'ficha-da-sala')
  await mestre.getByRole('tab', { name: 'Cena', exact: true }).first().click()
  await mestre.locator('[data-predios-da-cena]').scrollIntoViewIfNeeded({ timeout: 5_000 })
  await foto(mestre, 'cartao-da-cena')
}

test.afterEach(fecharAsJogadoras)

for (const comPredio of [false, true]) {
  test(comPredio ? '40 prédios' : 'os mesmos 40, só o telhado', async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ baseURL, viewport: TELA, deviceScaleFactor: 1 })
    const mestre = await ctx.newPage()
    await coletar(mestre)
    const rede = await mestreAbreAMesa(mestre, { arquivos: disco(cidade(comPredio)), aventura: AVENTURA, codigo: 'PRED40', guardaAsGravacoes: false })
    const ana = await jogadoraEntra(browser, baseURL ?? '', rede, { clientId: ANA.clientId, nome: ANA.nome, viewport: TELA, espera: 60_000, antesDeAbrir: coletar })
    await mestreAtribui(mestre, ANA.nome, ANA.ficha)
    await expect(ana.locator('canvas').first()).toBeVisible()
    if (comPredio) {
      await expect(mestre.locator('[data-predios="40"]')).toHaveCount(1, { timeout: 60_000 })
      await expect(ana.locator('[data-predios]:not([data-predios="0"])')).toHaveCount(1, { timeout: 60_000 })
    }
    const numeros: Record<string, Awaited<ReturnType<typeof volta>>> = {}
    for (const [page, lado] of [[mestre, 'appMestre'], [ana, 'appJogador']] as const) {
      await page.bringToFront()
      await enquadrar(page, lado, { x: RUA.x + 5 * G, y: RUA.y - 8 * G }, 26)
      await page.waitForTimeout(3_000)
      await foto(page, `${lado}-${comPredio ? 'predios' : 'telhados'}`)
      numeros[lado] = await volta(page, lado)
    }
    console.log(`MEDIDA ${comPredio ? 'predios' : 'telhados'} ${JSON.stringify(numeros)}`)
    if (comPredio && FOTOS !== '') await fotosDoVeuDoCorteEDaFicha(mestre, ana)
    await ctx.close()
    for (const [lado, { porFase }] of Object.entries(numeros)) {
      for (const fase of ['vista', 'zoom']) {
        expect.soft(porFase[fase].p95, `${lado}, ${fase}: p95 do quadro`).toBeLessThanOrEqual(META_P95_MS)
        expect.soft(porFase[fase].tarefa, `${lado}, ${fase}: a maior tarefa`).toBeLessThan(TAREFA_LONGA_MS)
      }
    }
  })
}
