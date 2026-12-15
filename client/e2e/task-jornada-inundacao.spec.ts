import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token, Wall } from '../src/types/map'
import { AVENTURA_DA_ROTINA, discoDaRotina } from '../desempenho/mapaDaRotina'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * A SALA QUE INUNDA (6a, 15/12/2026), SÓ POR GESTO: o mestre clica na sala, em "Água sobe", leva o tempo ao mínimo
 * pelo teclado e clica em Começar; a jogadora vê a água subir e, acima do limiar, não entra. A store do mestre só é
 * LIDA. Também a folha de contato (16 quadros, com o tempo) e o p95 com a rotina ligada. Só roda com
 * PROVA_INUNDACAO=1. Fotos em `docs/design/mecanicas/inundacao/`.
 */
test.use({ trace: 'off', video: 'off', viewport: { width: 1280, height: 800 } })

const PASTA_DA_PROVA = '../docs/design/mecanicas/inundacao'
const AVENTURA = 'TESTE-CLAUDE Inundacao'
const ID_CENA = 'scene_inundacao'
const CHAVE_DO_MAPA = 'map_inundacao'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const BIA = 'Bia'
const FICHA = 'Lara'
const GRADE = 50
const LARGURA = 20 * GRADE
const ALTURA = 12 * GRADE
const TELA = { width: 1280, height: 800 }
/** A sala: de 4 a 10 casas na largura, de 2 a 10 na altura. */
const SALA = { x0: 4 * GRADE, y0: 2 * GRADE, x1: 10 * GRADE, y1: 10 * GRADE }
/** Um ponto dentro da sala longe do nome dela (o rótulo no meio não é água). */
const NA_SALA = { x: SALA.x0 + 1.5 * GRADE, y: SALA.y0 + 1.5 * GRADE }
const FORA = { x: 2.5 * GRADE, y: 6.5 * GRADE }
const DENTRO = { x: 5.5 * GRADE, y: 6.5 * GRADE }
/** A folha de contato: 16 quadros, um a cada 0,7 s (11,2 s: a enchente de 10 s inteira). */
const QUADROS = 16
const PASSO_DA_FOLHA_MS = 700
/** O teto do quadro (p95) e da tarefa longa, das regras das 7 mecânicas. */
const TETO_DO_QUADRO_MS = 17
const TETO_DA_TAREFA_MS = 200

type Ponto = { x: number; y: number }
type Png = Awaited<ReturnType<Page['screenshot']>>

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 20, 12, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, x: FORA.x, y: FORA.y, size: 1, image: null, color: '#3cff00' }
  const porao: Region = {
    id: 'sala-porao',
    points: [{ x: SALA.x0, y: SALA.y0 }, { x: SALA.x1, y: SALA.y0 }, { x: SALA.x1, y: SALA.y1 }, { x: SALA.x0, y: SALA.y1 }],
    tag: 'sala',
    fillColor: '#6b6152',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: 'Porão' },
  }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    regions: [porao],
    tokens: [lara],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_inundacao', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/** Lê (só lê) a store do mestre. */
async function lerAStore<T>(mestre: Page, ler: (map: MapData) => T): Promise<T> {
  const texto = await mestre.evaluate(async (fonte) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    // A leitura vem como texto de função (o evaluate não leva closure).
    const ler = new Function('map', `return (${fonte})(map)`) as (map: unknown) => unknown
    return JSON.stringify(ler(mapas.useMapStore.getState().map) ?? null)
  }, ler.toString())
  return JSON.parse(texto) as T
}

async function naTelaDoMestre(mestre: Page, p: Ponto): Promise<Ponto> {
  return mestre.evaluate(async (p) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const cv = document.querySelector('canvas') as HTMLCanvasElement
    const caixa = cv.getBoundingClientRect()
    const { x, y, scale } = mapas.useMapStore.getState().camera
    return { x: Math.round(caixa.left + p.x * scale + x), y: Math.round(caixa.top + p.y * scale + y) }
  }, p)
}

async function naTelaDela(jogadora: Page, p: Ponto): Promise<Ponto> {
  const canvas = jogadora.locator('canvas[data-camera]').first()
  const caixa = await canvas.boundingBox()
  const camera = (await canvas.getAttribute('data-camera'))?.split(' ').map(Number) ?? []
  const [x, y, escala] = camera
  if (caixa === null || x === undefined || y === undefined || escala === undefined || !camera.every(Number.isFinite)) throw new Error('o canvas da jogadora não publica a câmera')
  return { x: Math.round(caixa.x + p.x * escala + x), y: Math.round(caixa.y + p.y * escala + y) }
}

/** Quão azul (água) está a tela em volta do ponto da página: azul menos vermelho, na média do quadrado de 10 px. */
async function azulNaTela(pagina: Page, c: Ponto): Promise<number> {
  const png = await pagina.screenshot({ clip: { x: c.x - 5, y: c.y - 5, width: 10, height: 10 } })
  return pagina.evaluate(async (dados) => {
    const img = new Image()
    img.src = `data:image/png;base64,${dados}`
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d')
    if (ctx === null) throw new Error('sem contexto 2d')
    ctx.drawImage(img, 0, 0)
    const px = ctx.getImageData(0, 0, cv.width, cv.height).data
    let soma = 0
    for (let i = 0; i < px.length; i += 4) soma += px[i + 2] - px[i]
    return soma / (px.length / 4)
  }, png.toString('base64'))
}

/** A folha de contato: os quadros em 4 colunas, com o tempo embaixo de cada um. */
async function folhaDeContato(pagina: Page, quadros: { t: number; png: Png }[], caminho: string): Promise<void> {
  await pagina.evaluate(async (quadros) => {
    const imgs = await Promise.all(quadros.map(async (q) => {
      const i = new Image()
      i.src = `data:image/png;base64,${q.dados}`
      await i.decode()
      return i
    }))
    const G = 8
    const COLUNAS = 4
    const L = 240
    const A = Math.round((imgs[0].height * L) / imgs[0].width)
    const cv = document.createElement('canvas')
    cv.width = G + COLUNAS * (L + G)
    cv.height = G + Math.ceil(imgs.length / COLUNAS) * (A + 26 + G)
    const ctx = cv.getContext('2d')
    if (ctx === null) throw new Error('sem contexto 2d')
    ctx.fillStyle = '#121214'
    ctx.fillRect(0, 0, cv.width, cv.height)
    imgs.forEach((img, i) => {
      const x = G + (i % COLUNAS) * (L + G)
      const y = G + Math.floor(i / COLUNAS) * (A + 26 + G)
      ctx.drawImage(img, x, y, L, A)
      ctx.fillStyle = '#eceae4'
      ctx.font = '600 13px Segoe UI, sans-serif'
      ctx.fillText(`${quadros[i].t.toFixed(1).replace('.', ',')} s`, x, y + A + 18)
    })
    const caixa = document.createElement('div')
    caixa.id = 'folha-de-contato'
    caixa.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#121214'
    caixa.append(cv)
    document.body.append(caixa)
  }, quadros.map((q) => ({ t: q.t, dados: q.png.toString('base64') })))
  await pagina.locator('#folha-de-contato').screenshot({ path: caminho })
  await pagina.evaluate(() => document.getElementById('folha-de-contato')?.remove())
}

/** A jogadora arrasta a ficha dela de `de` até `para`, em passos. */
async function arrastar(jogadora: Page, de: Ponto, para: Ponto): Promise<void> {
  const a = await naTelaDela(jogadora, de)
  const b = await naTelaDela(jogadora, para)
  await jogadora.mouse.move(a.x, a.y)
  await jogadora.mouse.down()
  for (let i = 1; i <= 12; i += 1) await jogadora.mouse.move(a.x + ((b.x - a.x) * i) / 12, a.y + ((b.y - a.y) * i) / 12)
  await jogadora.mouse.up()
}

/** Liga o relógio dos quadros (rAF) e das tarefas longas na página. */
async function ligarOMedidor(pagina: Page): Promise<void> {
  await pagina.evaluate(() => {
    const w = window as unknown as { __medidor?: { quadros: number[]; longas: number[]; ligado: boolean } }
    const m = { quadros: [] as number[], longas: [] as number[], ligado: true }
    w.__medidor = m
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) if (m.ligado) m.longas.push(e.duration)
    }).observe({ type: 'longtask', buffered: false })
    let antes = performance.now()
    const quadro = (agora: number): void => {
      if (!m.ligado) return
      m.quadros.push(agora - antes)
      antes = agora
      requestAnimationFrame(quadro)
    }
    requestAnimationFrame(quadro)
  })
}

async function lerOMedidor(pagina: Page): Promise<{ p95: number; quadros: number; tarefaMaisLonga: number }> {
  return pagina.evaluate(() => {
    const w = window as unknown as { __medidor?: { quadros: number[]; longas: number[]; ligado: boolean } }
    const m = w.__medidor
    if (m === undefined) throw new Error('medidor desligado')
    m.ligado = false
    const q = m.quadros.slice(1).sort((a, b) => a - b)
    const p95 = q[Math.min(q.length - 1, Math.floor(q.length * 0.95))] ?? 0
    return { p95: Math.round(p95 * 10) / 10, quadros: q.length, tarefaMaisLonga: Math.round(Math.max(0, ...m.longas)) }
  })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('jornada da sala que inunda por gesto: o mestre faz a água subir, a jogadora a vê subir e acima do limiar não entra', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_INUNDACAO !== '1', 'só a prova da inundação (PROVA_INUNDACAO=1)')
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  mkdirSync(PASTA_DA_PROVA, { recursive: true })
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'AGUA01', guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: 10_000 })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: 10_000 }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await mestre.waitForTimeout(2_000)
  const meioDela = await naTelaDela(jogadora, NA_SALA)
  const secaNaTela = await azulNaTela(jogadora, meioDela)

  // O mestre clica na sala (o ponto cai no canvas, e não no Livro que cobre a direita).
  const alvo = await naTelaDoMestre(mestre, { x: SALA.x0 + GRADE, y: SALA.y1 - GRADE })
  const noCanvas = await mestre.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.lb-editor__canvas') !== null, alvo)
  expect(noCanvas, `o clique em ${alvo.x},${alvo.y} cai no canvas`).toBe(true)
  await mestre.mouse.click(alvo.x, alvo.y)
  const aguaSobe = mestre.getByRole('button', { name: 'Água sobe', exact: true })
  await aguaSobe.scrollIntoViewIfNeeded()
  await aguaSobe.click()
  // O tempo ao mínimo (10 s) pelo teclado no deslizante, e Começar.
  const tempo = mestre.getByRole('slider', { name: 'Tempo para subir' })
  await tempo.focus()
  await mestre.keyboard.press('Home')
  await expect(tempo).toHaveValue('10')
  await mestre.getByRole('button', { name: 'Começar', exact: true }).click()
  const comecou = Date.now()
  const enchente = await lerAStore(mestre, (m) => m.aguas?.find((a) => a.enchente !== undefined)?.enchente ?? null)
  expect(enchente, 'a água sobe na sala, de 0 a 100 em 10 s, barra a partir de 80').toMatchObject({ sala: 'sala-porao', de: 0, ate: 100, segundos: 10, limiarBarra: 80 })

  // A folha de contato da tela dela: 16 quadros, a sala inteira, com o tempo desde o Começar.
  const canto = await naTelaDela(jogadora, { x: SALA.x0 - GRADE, y: SALA.y0 - GRADE })
  const outroCanto = await naTelaDela(jogadora, { x: SALA.x1 + GRADE, y: SALA.y1 + GRADE })
  const clip = { x: canto.x, y: canto.y, width: outroCanto.x - canto.x, height: outroCanto.y - canto.y }
  const quadros: { t: number; png: Png }[] = []
  for (let i = 0; i < QUADROS; i += 1) {
    const espera = comecou + i * PASSO_DA_FOLHA_MS - Date.now()
    if (espera > 0) await jogadora.waitForTimeout(espera)
    quadros.push({ t: (Date.now() - comecou) / 1000, png: await jogadora.screenshot({ clip }) })
    if (i === 4) await mestre.screenshot({ path: `${PASTA_DA_PROVA}/01-mestre-painel-agua-subindo.png` })
    if (i === 4) await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/02-jogadora-ve-a-agua-subir.png` })
  }
  await folhaDeContato(jogadora, quadros, `${PASTA_DA_PROVA}/folha-de-contato.png`)
  const cheiaNaTela = await azulNaTela(jogadora, meioDela)
  expect(cheiaNaTela, `a jogadora vê a água na sala (antes ${secaNaTela.toFixed(1)}, depois ${cheiaNaTela.toFixed(1)})`).toBeGreaterThan(secaNaTela + 15)

  // Acima do limiar (80 de 100, aos 8 s): a ficha dela não entra na sala.
  const nivel = await mestre.getByRole('status').filter({ hasText: '%' }).first().getAttribute('data-nivel')
  expect(Number(nivel), 'o painel do mestre mostra a água acima do limiar').toBeGreaterThanOrEqual(80)
  await arrastar(jogadora, FORA, DENTRO)
  await jogadora.waitForTimeout(1_500)
  const lara = await lerAStore(mestre, (m) => m.tokens.find((t) => t.id === 'tok-lara') ?? null)
  expect({ x: lara?.x, y: lara?.y }, 'acima do limiar a água barra: a Lara fica fora').toEqual(FORA)
  await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/03-jogadora-barrada-pela-agua.png` })
})

test('a sala que inunda com a rotina ligada: p95 do quadro no mestre e na jogadora', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_INUNDACAO !== '1', 'só a prova da inundação (PROVA_INUNDACAO=1)')
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const TELA_GRANDE = { width: 1920, height: 1080 }
  await mestre.setViewportSize(TELA_GRANDE)
  const { arquivos, mapas } = discoDaRotina(1)
  const rede = await mestreAbreAMesa(mestre, { arquivos, aventura: AVENTURA_DA_ROTINA, codigo: 'ROTI01', guardaAsGravacoes: false })
  const ana = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-ana', nome: 'Ana', viewport: TELA_GRANDE, espera: 10_000 })
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: 10_000 }).toContain('Ana')
  await mestreAtribui(mestre, 'Ana', 'Ficha Ana')
  await mestre.waitForTimeout(3_000)
  // A água sobe no pátio, onde a Ana está (o pior caso: a camada inteira na tela dela), em 30 s.
  // INUNDACAO_SEM_AGUA=1: a mesma medida sem a água (a base, para separar o custo da camada).
  const semAgua = process.env.INUNDACAO_SEM_AGUA === '1'
  if (!semAgua) await mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const loja = mapas.useMapStore.getState()
    const id = loja.porEnchenteNaSala('sala-patio') ?? ''
    loja.mudarEnchente(id, { segundos: 30 })
    mapas.useMapStore.getState().comecarEnchente(id)
  })
  const guardasAntes = await lerAStore(mestre, (m) => m.tokens.filter((t) => t.vida !== undefined).map((t) => `${t.x},${t.y}`).join(';'))
  await mestre.waitForTimeout(1_500)
  await Promise.all([ligarOMedidor(mestre), ligarOMedidor(ana)])
  await mestre.waitForTimeout(8_000)
  const [doMestre, daAna] = await Promise.all([lerOMedidor(mestre), lerOMedidor(ana)])
  const guardasDepois = await lerAStore(mestre, (m) => m.tokens.filter((t) => t.vida !== undefined).map((t) => `${t.x},${t.y}`).join(';'))
  const rotinaAndou = guardasAntes !== guardasDepois
  await ana.screenshot({ path: `${PASTA_DA_PROVA}/04-jogadora-patio-inundando-com-a-rotina.png` })
  const medida = { quando: new Date().toISOString(), mapa: 'desempenho/mapaDaRotina.ts (1 cena, 80 de gente, 30 fichas com vida)', fichasNoMapa: mapas.get('scene_rotina_a')?.tokens.length, rotinaAndou, enchente: semAgua ? 'nenhuma (base)' : 'sala-patio, 0 a 100 em 30 s', mestre: doMestre, jogadora: daAna }
  writeFileSync(`${PASTA_DA_PROVA}/medida-p95${semAgua ? '-sem-agua' : ''}.json`, `${JSON.stringify(medida, null, 2)}\n`)
  expect(rotinaAndou, 'a rotina está ligada (as fichas com vida andaram)').toBe(true)
  expect.soft(doMestre.p95, `p95 do mestre (${JSON.stringify(doMestre)})`).toBeLessThanOrEqual(TETO_DO_QUADRO_MS)
  expect.soft(daAna.p95, `p95 da jogadora (${JSON.stringify(daAna)})`).toBeLessThanOrEqual(TETO_DO_QUADRO_MS)
  expect.soft(doMestre.tarefaMaisLonga).toBeLessThan(TETO_DA_TAREFA_MS)
  expect.soft(daAna.tarefaMaisLonga).toBeLessThan(TETO_DA_TAREFA_MS)
})
