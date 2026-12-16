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
/** A folha de contato: 16 colunas, uma a cada 0,7 s (11,2 s: a enchente de 10 s inteira), o mestre em cima e a jogadora embaixo. */
const QUADROS = 16
const PASSO_DA_FOLHA_MS = 700
/** O mestre arrasta a sala 7 casas para a direita: a casa DENTRO fica fora dela. */
const ARRASTO_DA_SALA = 7 * GRADE
/** O teto do quadro (p95) e da tarefa longa, das regras das 7 mecânicas. */
const TETO_DO_QUADRO_MS = 17
const TETO_DA_TAREFA_MS = 200
/** A medida com a sala cheia: a janela, a subida (10 s) e a espera antes da janela (a subida chega a 100% dentro dela). */
const JANELA_DA_MEDIDA_MS = 8_000
const SUBIDA_DA_MEDIDA_S = 10
const ANTES_DA_JANELA_MS = 3_000
/** Azul (água) no pixel: azul menos vermelho acima disto. O chão da sala (#6b6152) e o de fora ficam abaixo. */
const AZUL_DA_AGUA = 20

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

type Quadro = { t: number; png: Png }

/**
 * A folha de contato em 2 fileiras no mesmo relógio: o mestre em cima, a jogadora embaixo, uma coluna por instante,
 * com o tempo de cada foto (desde o Começar) embaixo dela. Devolve, por coluna, a parte azul (água) de cada foto: a
 * mancha do mesmo tamanho nas duas fileiras dá o mesmo número.
 */
async function folhaDeContato(pagina: Page, colunas: { mestre: Quadro; dela: Quadro }[], caminho: string): Promise<{ mestre: number; dela: number }[]> {
  const azuis = await pagina.evaluate(async ({ colunas, limiar }) => {
    const abrir = async (dados: string): Promise<HTMLImageElement> => {
      const i = new Image()
      i.src = `data:image/png;base64,${dados}`
      await i.decode()
      return i
    }
    const fileiras = await Promise.all(colunas.map(async (c) => ({ mestre: await abrir(c.mestre), dela: await abrir(c.dela) })))
    /** A parte da foto com azul menos vermelho acima do limiar. */
    const parteAzul = (img: HTMLImageElement): number => {
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const ctx = cv.getContext('2d')
      if (ctx === null) throw new Error('sem contexto 2d')
      ctx.drawImage(img, 0, 0)
      const px = ctx.getImageData(0, 0, cv.width, cv.height).data
      let azul = 0
      for (let i = 0; i < px.length; i += 4) if (px[i + 2] - px[i] > limiar) azul += 1
      return azul / (px.length / 4)
    }
    const G = 6
    const L = 150
    const primeira = fileiras[0]?.dela
    if (primeira === undefined) throw new Error('folha sem quadro')
    const A = Math.round((primeira.height * L) / primeira.width)
    const cv = document.createElement('canvas')
    cv.width = G + 70 + fileiras.length * (L + G)
    cv.height = G + 2 * (A + 22 + G)
    const ctx = cv.getContext('2d')
    if (ctx === null) throw new Error('sem contexto 2d')
    ctx.fillStyle = '#121214'
    ctx.fillRect(0, 0, cv.width, cv.height)
    ctx.fillStyle = '#eceae4'
    ctx.font = '600 13px Segoe UI, sans-serif'
    ctx.fillText('Mestre', G, G + A / 2)
    ctx.fillText('Jogadora', G, G + A + 22 + G + A / 2)
    const saida: { mestre: number; dela: number }[] = []
    fileiras.forEach((f, i) => {
      const x = G + 70 + i * (L + G)
      const lados = [
        { img: f.mestre, t: colunas[i]?.tMestre ?? 0, y: G },
        { img: f.dela, t: colunas[i]?.tDela ?? 0, y: G + A + 22 + G },
      ]
      for (const lado of lados) {
        ctx.drawImage(lado.img, x, lado.y, L, A)
        ctx.fillStyle = '#eceae4'
        ctx.fillText(`${lado.t.toFixed(2).replace('.', ',')} s`, x, lado.y + A + 16)
      }
      saida.push({ mestre: parteAzul(f.mestre), dela: parteAzul(f.dela) })
    })
    const caixa = document.createElement('div')
    caixa.id = 'folha-de-contato'
    caixa.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#121214'
    caixa.append(cv)
    document.body.append(caixa)
    return saida
  }, { colunas: colunas.map((c) => ({ mestre: c.mestre.png.toString('base64'), dela: c.dela.png.toString('base64'), tMestre: c.mestre.t, tDela: c.dela.t })), limiar: AZUL_DA_AGUA })
  await pagina.setViewportSize({ width: 2600, height: 800 })
  await pagina.locator('#folha-de-contato').screenshot({ path: caminho })
  await pagina.evaluate(() => document.getElementById('folha-de-contato')?.remove())
  await pagina.setViewportSize(TELA)
  return azuis
}

/** Foto de `pagina` com o tempo do meio dela (s desde `comeco`): o relógio de cada foto fica gravado. */
async function fotoNaHora(pagina: Page, comeco: number, opcoes: Parameters<Page['screenshot']>[0]): Promise<Quadro> {
  const antes = Date.now()
  const png = await pagina.screenshot(opcoes)
  return { t: ((antes + Date.now()) / 2 - comeco) / 1000, png }
}

/** O retângulo do mundo na tela da página (`naTela`), afastando o zoom pela roda até ele caber no canvas. */
async function clipQueCabe(pagina: Page, canvas: string, naTela: (p: Ponto) => Promise<Ponto>, de: Ponto, ate: Ponto): Promise<{ x: number; y: number; width: number; height: number }> {
  for (let tentativa = 0; tentativa < 8; tentativa += 1) {
    const a = await naTela(de)
    const b = await naTela(ate)
    const caixa = await pagina.locator(canvas).first().boundingBox()
    if (caixa === null) throw new Error(`sem ${canvas}`)
    const dentro = a.x >= caixa.x && a.y >= caixa.y && b.x <= caixa.x + caixa.width && b.y <= caixa.y + caixa.height
    // No mestre o Livro cobre a direita do canvas: os quatro cantos têm de cair no canvas, e não no painel.
    const cantos = [a, b, { x: a.x, y: b.y }, { x: b.x, y: a.y }].map((p) => ({ x: Math.min(p.x, b.x - 2), y: Math.min(p.y, b.y - 2) }))
    const semPainel = !dentro || canvas !== '.lb-editor__canvas' || (await pagina.evaluate(({ cantos, sel }) => cantos.every((p) => document.elementFromPoint(p.x, p.y)?.closest(sel) !== null), { cantos, sel: canvas }))
    if (dentro && semPainel) return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y }
    await pagina.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2)
    await pagina.mouse.wheel(0, 240)
    await pagina.waitForTimeout(400)
  }
  throw new Error(`a sala não coube em ${canvas}`)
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

/** `perdidos`: os intervalos acima de 1,5 quadro (25 ms), contados um a um; o p95 sozinho pula de 16,9 para 33 ms com poucos deles. */
async function lerOMedidor(pagina: Page): Promise<{ p95: number; quadros: number; perdidos: number; tarefaMaisLonga: number }> {
  return pagina.evaluate(() => {
    const w = window as unknown as { __medidor?: { quadros: number[]; longas: number[]; ligado: boolean } }
    const m = w.__medidor
    if (m === undefined) throw new Error('medidor desligado')
    m.ligado = false
    const q = m.quadros.slice(1).sort((a, b) => a - b)
    const p95 = q[Math.min(q.length - 1, Math.floor(q.length * 0.95))] ?? 0
    return { p95: Math.round(p95 * 10) / 10, quadros: q.length, perdidos: q.filter((ms) => ms > 25).length, tarefaMaisLonga: Math.round(Math.max(0, ...m.longas)) }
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
  // O mesmo retângulo do mundo (a sala e uma casa em volta) nas duas telas, inteiro em cada uma.
  const deCanto = { x: SALA.x0 - GRADE, y: SALA.y0 - GRADE }
  const ateCanto = { x: SALA.x1 + GRADE, y: SALA.y1 + GRADE }
  const clipDela = await clipQueCabe(jogadora, 'canvas[data-camera]', (p) => naTelaDela(jogadora, p), deCanto, ateCanto)
  const clipDoMestre = await clipQueCabe(mestre, '.lb-editor__canvas', (p) => naTelaDoMestre(mestre, p), deCanto, ateCanto)
  await mestre.getByRole('button', { name: 'Começar', exact: true }).click()
  const comecou = Date.now()
  const enchente = await lerAStore(mestre, (m) => m.aguas?.find((a) => a.enchente !== undefined)?.enchente ?? null)
  expect(enchente, 'a água sobe na sala, de 0 a 100 em 10 s, barra a partir de 80').toMatchObject({ sala: 'sala-porao', de: 0, ate: 100, segundos: 10, limiarBarra: 80 })

  // A folha de contato no mesmo relógio: a cada 0,7 s, a foto do mestre e a dela AO MESMO TEMPO, cada uma com a hora.
  const colunas: { mestre: Quadro; dela: Quadro }[] = []
  const fotos: Record<string, number> = {}
  for (let i = 0; i < QUADROS; i += 1) {
    const espera = comecou + i * PASSO_DA_FOLHA_MS - Date.now()
    if (espera > 0) await jogadora.waitForTimeout(espera)
    const [doMestre, dela] = await Promise.all([fotoNaHora(mestre, comecou, { clip: clipDoMestre }), fotoNaHora(jogadora, comecou, { clip: clipDela })])
    colunas.push({ mestre: doMestre, dela })
    if (i === 4) {
      const [f1, f2] = await Promise.all([
        fotoNaHora(mestre, comecou, { path: `${PASTA_DA_PROVA}/01-mestre-painel-agua-subindo.png` }),
        fotoNaHora(jogadora, comecou, { path: `${PASTA_DA_PROVA}/02-jogadora-ve-a-agua-subir.png` }),
      ])
      fotos['01-mestre-painel-agua-subindo.png'] = f1.t
      fotos['02-jogadora-ve-a-agua-subir.png'] = f2.t
    }
  }
  const azuis = await folhaDeContato(jogadora, colunas, `${PASTA_DA_PROVA}/folha-de-contato.png`)
  const tabela = colunas.map((c, i) => ({ tMestre: Number(c.mestre.t.toFixed(2)), tDela: Number(c.dela.t.toFixed(2)), azulMestre: Number((azuis[i]?.mestre ?? 0).toFixed(3)), azulDela: Number((azuis[i]?.dela ?? 0).toFixed(3)) }))
  writeFileSync(`${PASTA_DA_PROVA}/folha-de-contato.json`, `${JSON.stringify({ quando: new Date().toISOString(), fotos, colunas: tabela }, null, 2)}\n`)
  // Em cada coluna a mancha tem o mesmo tamanho nas duas fileiras (a parte azul do mesmo retângulo do mundo).
  for (const c of tabela) expect.soft(Math.abs(c.azulMestre - c.azulDela), `a mancha aos ${c.tMestre} s (mestre) e ${c.tDela} s (dela): ${JSON.stringify(c)}`).toBeLessThan(0.08)
  const cheiaNaTela = await azulNaTela(jogadora, await naTelaDela(jogadora, NA_SALA))
  expect(cheiaNaTela, `a jogadora vê a água na sala (antes ${secaNaTela.toFixed(1)}, depois ${cheiaNaTela.toFixed(1)})`).toBeGreaterThan(secaNaTela + 15)

  // Acima do limiar (80 de 100, aos 8 s): a ficha dela não entra na sala.
  const nivel = await mestre.getByRole('status').filter({ hasText: '%' }).first().getAttribute('data-nivel')
  expect(Number(nivel), 'o painel do mestre mostra a água acima do limiar').toBeGreaterThanOrEqual(80)
  await arrastar(jogadora, FORA, DENTRO)
  await jogadora.waitForTimeout(1_500)
  const lara = await lerAStore(mestre, (m) => m.tokens.find((t) => t.id === 'tok-lara') ?? null)
  expect({ x: lara?.x, y: lara?.y }, 'acima do limiar a água barra: a Lara fica fora').toEqual(FORA)
  await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/03-jogadora-barrada-pela-agua.png` })

  // O lago preso à sala: o mestre arrasta o Porão cheio (a sala escolhida desde o começo) 7 casas para a direita.
  const pega = await naTelaDoMestre(mestre, { x: SALA.x0 + 1.5 * GRADE, y: SALA.y0 + 5.5 * GRADE })
  const pegaNoCanvas = await mestre.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.lb-editor__canvas') !== null, pega)
  expect(pegaNoCanvas, `o aperto em ${pega.x},${pega.y} cai no canvas`).toBe(true)
  const solta = await naTelaDoMestre(mestre, { x: SALA.x0 + 1.5 * GRADE + ARRASTO_DA_SALA, y: SALA.y0 + 5.5 * GRADE })
  await mestre.mouse.move(pega.x, pega.y)
  await mestre.mouse.down()
  for (let i = 1; i <= 14; i += 1) await mestre.mouse.move(pega.x + ((solta.x - pega.x) * i) / 14, pega.y + ((solta.y - pega.y) * i) / 14)
  await mestre.mouse.up()
  await mestre.waitForTimeout(1_000)
  const depois = await lerAStore(mestre, (m) => ({
    sala: m.regions.find((r) => r.id === 'sala-porao')?.points[0] ?? null,
    lago: m.aguas?.find((a) => a.enchente !== undefined)?.pontos[0] ?? null,
  }))
  // O arrasto sem grade anda o que a mão andou (349,4 px numa rodada): perto de 7 casas, e o lago no mesmo ponto.
  expect(Math.abs((depois.sala?.x ?? 0) - (SALA.x0 + ARRASTO_DA_SALA)), `a sala andou cerca de 7 casas para a direita (${JSON.stringify(depois.sala)})`).toBeLessThan(GRADE / 4)
  expect(Math.abs((depois.sala?.y ?? 0) - SALA.y0), 'a sala não subiu nem desceu').toBeLessThan(GRADE / 4)
  expect(depois.lago, 'o lago foi junto com a sala').toEqual(depois.sala)
  const aguaNoLugarNovo = await azulNaTela(mestre, await naTelaDoMestre(mestre, { x: NA_SALA.x + ARRASTO_DA_SALA, y: NA_SALA.y }))
  const aguaNoLugarVelho = await azulNaTela(mestre, await naTelaDoMestre(mestre, NA_SALA))
  await mestre.screenshot({ path: `${PASTA_DA_PROVA}/05-mestre-sala-movida-com-a-agua.png` })
  expect(aguaNoLugarNovo, `a água está na sala movida (azul ${aguaNoLugarNovo.toFixed(1)}; onde ela estava, ${aguaNoLugarVelho.toFixed(1)})`).toBeGreaterThan(aguaNoLugarVelho + 15)

  // Onde a sala estava não há mais água: a Lara entra na casa e o passo é aceito.
  await arrastar(jogadora, FORA, DENTRO)
  await expect.poll(() => lerAStore(mestre, (m) => m.tokens.find((t) => t.id === 'tok-lara') ?? null).then((t) => ({ x: t?.x, y: t?.y })), { timeout: 5_000, message: 'sem a sala ali, a Lara anda para dentro' }).toEqual(DENTRO)
  await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/06-jogadora-anda-onde-a-sala-estava.png` })
})

test('a sala que inunda com a rotina ligada: p95 do quadro no mestre e na jogadora', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_INUNDACAO !== '1', 'só a prova da inundação (PROVA_INUNDACAO=1)')
  test.setTimeout(360_000)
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
  const posDosGuardas = (m: MapData): string => m.tokens.filter((t) => t.vida !== undefined).map((t) => `${t.x},${t.y}`).join(';')
  const medir = async (): Promise<{ mestre: Awaited<ReturnType<typeof lerOMedidor>>; jogadora: Awaited<ReturnType<typeof lerOMedidor>> }> => {
    await Promise.all([ligarOMedidor(mestre), ligarOMedidor(ana)])
    await mestre.waitForTimeout(JANELA_DA_MEDIDA_MS)
    const [doMestre, daAna] = await Promise.all([lerOMedidor(mestre), lerOMedidor(ana)])
    return { mestre: doMestre, jogadora: daAna }
  }
  // O pátio, onde a Ana está (o pior caso: a camada inteira na tela dela), enche de 0 a 100 em 10 s; a janela começa
  // 3 s depois: a frente já cobriu o pátio e, dentro da janela, a água escurece, barra aos 80% e fica cheia aos 10 s.
  const encherOPatio = (): Promise<void> => mestre.evaluate(async (segundos) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const velha = mapas.useMapStore.getState().map.aguas?.find((a) => a.enchente?.sala === 'sala-patio')
    if (velha !== undefined) mapas.useMapStore.getState().tirarEnchente(velha.id)
    const id = mapas.useMapStore.getState().porEnchenteNaSala('sala-patio') ?? ''
    mapas.useMapStore.getState().mudarEnchente(id, { segundos })
    mapas.useMapStore.getState().comecarEnchente(id)
  }, SUBIDA_DA_MEDIDA_S)
  /** O nível do pátio agora (0 a 100), pela conta do mestre: o relógio e o tempo da store. */
  const nivelDoPatio = (): Promise<number> => lerAStore(mestre, (m) => {
    const e = m.aguas?.find((a) => a.enchente?.sala === 'sala-patio')?.enchente
    return e?.desde === undefined ? -1 : Math.min(100, ((Date.now() - e.desde) / (e.segundos * 1000)) * 100)
  })
  const guardasAntes = await lerAStore(mestre, posDosGuardas)
  // A base sem água e as 2 rodadas com o pátio enchendo até cheio, na mesma sessão.
  const base = await medir()
  const rodadas: { nivelNoFim: number; mestre: Awaited<ReturnType<typeof lerOMedidor>>; jogadora: Awaited<ReturnType<typeof lerOMedidor>> }[] = []
  for (let r = 0; r < 2; r += 1) {
    await encherOPatio()
    await mestre.waitForTimeout(ANTES_DA_JANELA_MS)
    const medida = await medir()
    rodadas.push({ nivelNoFim: Math.round(await nivelDoPatio()), ...medida })
  }
  await ana.screenshot({ path: `${PASTA_DA_PROVA}/04-jogadora-patio-inundando-com-a-rotina.png` })
  // A base de novo, sem a água, depois das rodadas: o mestre pesa mais com o tempo de mesa, e as duas bases cercam as rodadas.
  await mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const velha = mapas.useMapStore.getState().map.aguas?.find((a) => a.enchente?.sala === 'sala-patio')
    if (velha !== undefined) mapas.useMapStore.getState().tirarEnchente(velha.id)
  })
  await mestre.waitForTimeout(1_000)
  const baseDepois = await medir()
  const rotinaAndou = guardasAntes !== (await lerAStore(mestre, posDosGuardas))
  const medida = {
    quando: new Date().toISOString(),
    mapa: 'desempenho/mapaDaRotina.ts (1 cena, 80 de gente, 30 fichas com vida)',
    tela: '1920x1080',
    fichasNoMapa: mapas.get('scene_rotina_a')?.tokens.length,
    rotinaAndou,
    janelaMs: JANELA_DA_MEDIDA_MS,
    enchente: `sala-patio, 0 a 100 em ${SUBIDA_DA_MEDIDA_S} s, a janela de ${ANTES_DA_JANELA_MS / 1000} a ${(ANTES_DA_JANELA_MS + JANELA_DA_MEDIDA_MS) / 1000} s (cheia, escura e barrando aos 10 s)`,
    base,
    rodadas,
    baseDepois,
  }
  writeFileSync(`${PASTA_DA_PROVA}/medida-p95.json`, `${JSON.stringify(medida, null, 2)}\n`)
  expect(rotinaAndou, 'a rotina está ligada (as fichas com vida andaram)').toBe(true)
  for (const [i, rodada] of rodadas.entries()) {
    expect(rodada.nivelNoFim, `rodada ${i + 1}: o pátio chegou a 100% dentro da janela`).toBe(100)
    // Acima de 17 ms só conta contra a água o que passar da base da mesma sessão (+1 ms de folga do relógio).
    expect.soft(rodada.mestre.p95, `rodada ${i + 1}, p95 do mestre (${JSON.stringify(rodada.mestre)}; bases ${JSON.stringify([base.mestre, baseDepois.mestre])})`).toBeLessThanOrEqual(Math.max(TETO_DO_QUADRO_MS, base.mestre.p95 + 1, baseDepois.mestre.p95 + 1))
    expect.soft(rodada.jogadora.p95, `rodada ${i + 1}, p95 da jogadora (${JSON.stringify(rodada.jogadora)}; bases ${JSON.stringify([base.jogadora, baseDepois.jogadora])})`).toBeLessThanOrEqual(Math.max(TETO_DO_QUADRO_MS, base.jogadora.p95 + 1, baseDepois.jogadora.p95 + 1))
    expect.soft(rodada.mestre.tarefaMaisLonga).toBeLessThan(TETO_DA_TAREFA_MS)
    expect.soft(rodada.jogadora.tarefaMaisLonga).toBeLessThan(TETO_DA_TAREFA_MS)
  }
})
