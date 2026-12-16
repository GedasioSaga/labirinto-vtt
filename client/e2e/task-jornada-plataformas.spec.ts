import { test, expect, type Browser, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * PLATAFORMAS E ELEVADORES NA MESMA CENA (mecânica 3b, 16/12/2026), SÓ POR GESTO: o mestre clica na sala, em "Pôr
 * plataforma", leva o tempo da viagem a 5 s pelo teclado e clica em Subir e depois em Descer; a jogadora vê a ficha
 * dela ser levada ao piso de cima e de volta, na mesma casa. A store do mestre só é LIDA. A cena tem a rotina ligada
 * (24 figurantes e um guarda no pátio), como a medida pede.
 *
 * - Fotos (1280) e a folha de contato (16 quadros, com o tempo) só com PROVA_PLATAFORMAS=1, em
 *   `docs/design/mecanicas/plataformas/`.
 * - O p95 do quadro nas duas telas, com a plataforma andando e a rotina ligada, só com LAB_MEDIR=1.
 */
test.use({ trace: 'off', video: 'off', viewport: { width: 1280, height: 800 } })

const FOTOS = process.env.PROVA_PLATAFORMAS === '1'
const MEDIR = process.env.LAB_MEDIR === '1'
const PASTA_DA_PROVA = '../docs/design/mecanicas/plataformas'
const AVENTURA = 'TESTE-CLAUDE Plataformas'
const ID_CENA = 'scene_plataformas'
const CHAVE_DO_MAPA = 'map_plataformas'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const BIA = 'Bia'
const FICHA = 'Lara'
const GRADE = 50
const COLUNAS = 14
const LINHAS = 10
const TELA = { width: 1280, height: 800 }
/** A sala do elevador: de 2 a 8 casas na largura, de 1 a 5 na altura. O meio (250, 150) recebe a plataforma de 2 x 2. */
const SALA = { x0: 2 * GRADE, y0: 1 * GRADE, x1: 8 * GRADE, y1: 5 * GRADE }
const PLATAFORMA = { x: 4 * GRADE, y: 2 * GRADE, lado: 2 * GRADE }
/** A Lara de pé na plataforma (o centro da casa 4,2). */
const LARA = { x: 4 * GRADE + GRADE / 2, y: 2 * GRADE + GRADE / 2 }
/** O clique que escolhe a sala: dentro dela, longe do nome e da plataforma. */
const NA_SALA = { x: SALA.x0 + GRADE / 2, y: SALA.y1 - GRADE / 2 }
/** A folha de contato: 8 quadros por viagem (Subir e Descer), um a cada 0,7 s; a viagem dura 5 s. */
const QUADROS_POR_VIAGEM = 8
const PASSO_DA_FOLHA_MS = 700
const VIAGEM_S = 5
/** A medida: a janela parada e a janela com a plataforma subindo e descendo (o Descer sai depois da 1ª viagem). */
const JANELA_PARADA_MS = 5_000
const JANELA_ANDANDO_MS = 10_500
const DESCER_APOS_MS = 5_300
const P95_MAXIMO_MS = 17

type Ponto = { x: number; y: number }
type Png = Awaited<ReturnType<Page['screenshot']>>
type Quadro = { t: number; png: Png }

const centro = (c: number, l: number): Ponto => ({ x: c * GRADE + GRADE / 2, y: l * GRADE + GRADE / 2 })

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS, LINHAS, GRADE)
  const largura = COLUNAS * GRADE
  const altura = LINHAS * GRADE
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, ...LARA, size: 1, image: null, color: '#3cff00' }
  const guarda: Token = { id: 'tok-guarda', characterId: null, name: 'Guarda', ...centro(10, 8), size: 1, image: null, color: '#aa3333', npc: true, vida: { sala: 'r-patio', jeito: 'guarda' } }
  const sala: Region = {
    id: 'r-elevador',
    tag: 'sala',
    fillColor: '#5b5348',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: 'Elevador' },
    points: [{ x: SALA.x0, y: SALA.y0 }, { x: SALA.x1, y: SALA.y0 }, { x: SALA.x1, y: SALA.y1 }, { x: SALA.x0, y: SALA.y1 }],
  }
  // O pátio da ROTINA DE NPC (a medida é com a rotina ligada): 24 figurantes e um guarda, embaixo da sala.
  const patio: Region = {
    id: 'r-patio',
    tag: 'sala',
    fillColor: '#444444',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: 'Pátio' },
    points: [{ x: 0, y: 300 }, { x: largura, y: 300 }, { x: largura, y: altura }, { x: 0, y: altura }],
  }
  const gente: NonNullable<MapData['gente']> = [{ id: 'gente-r-patio-1', sala: 'r-patio', quantidade: 24, fazer: 'fila', porHora: { ligada: true, dia: 100, tarde: 100, noite: 100 }, susto: { ligado: true, volta: 90 }, roupaDoLugar: { ligada: false, lugar: 'porto' }, balanco: { ligado: false, forca: 1.2 } }]
  return {
    ...base,
    floor: [
      { id: 'chao', shape: { kind: 'rect', cx: largura / 2, cy: altura / 2, w: largura - 20, h: altura - 20 }, op: 'add', modifiers: {}, material: 'calcamento' },
      // O piso de cima: o chão de tábuas em volta do poço, onde a Lara chega.
      { id: 'chao-de-cima', shape: { kind: 'rect', cx: (SALA.x0 + SALA.x1) / 2, cy: (SALA.y0 + SALA.y1) / 2, w: SALA.x1 - SALA.x0, h: SALA.y1 - SALA.y0 }, op: 'add', modifiers: {}, material: 'conves', piso: 1 },
    ],
    walls: [parede('w-n', 0, 0, largura, 0), parede('w-l', largura, 0, largura, altura), parede('w-s', largura, altura, 0, altura), parede('w-o', 0, altura, 0, 0)],
    regions: [sala, patio],
    tokens: [lara, guarda],
    gente,
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_plataformas', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/** Lê (só lê) a store do mestre. */
async function lerAStore<T>(mestre: Page, ler: (map: MapData) => T): Promise<T> {
  const texto = await mestre.evaluate(async (fonte) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const ler = new Function('map', `return (${fonte})(map)`) as (map: unknown) => unknown
    return JSON.stringify(ler(mapas.useMapStore.getState().map) ?? null)
  }, ler.toString())
  return JSON.parse(texto) as T
}

async function naTelaDoMestre(mestre: Page, p: Ponto): Promise<Ponto> {
  return mestre.evaluate(async (p) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const cv = document.querySelector('.lb-editor__canvas canvas') ?? document.querySelector('canvas')
    if (cv === null) throw new Error('sem canvas no mestre')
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

/** O retângulo do mundo na tela, se ele cabe inteiro no canvas e fora dos painéis; senão, `null` (a foto sai da tela inteira). */
async function clipDoMundo(pagina: Page, seletor: string, naTela: (p: Ponto) => Promise<Ponto>, de: Ponto, ate: Ponto): Promise<{ x: number; y: number; width: number; height: number } | null> {
  const a = await naTela(de)
  const b = await naTela(ate)
  const cantos = [a, b, { x: a.x, y: b.y - 1 }, { x: b.x - 1, y: a.y }]
  const dentro = await pagina.evaluate(({ cantos, seletor }) => cantos.every((p) => document.elementFromPoint(p.x, p.y)?.closest(seletor) !== null), { cantos, seletor })
  return dentro ? { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y } : null
}

async function fotoNaHora(pagina: Page, comeco: number, clip: { x: number; y: number; width: number; height: number } | null): Promise<Quadro> {
  const antes = Date.now()
  const png = await pagina.screenshot(clip === null ? {} : { clip })
  return { t: ((antes + Date.now()) / 2 - comeco) / 1000, png }
}

/** A folha de contato em 2 fileiras no mesmo relógio (o mestre em cima, a jogadora embaixo), com o tempo e a legenda de cada coluna. */
async function folhaDeContato(pagina: Page, colunas: { mestre: Quadro; dela: Quadro; legenda: string }[], caminho: string): Promise<void> {
  await pagina.evaluate(async (colunas) => {
    const abrir = async (dados: string): Promise<HTMLImageElement> => {
      const i = new Image()
      i.src = `data:image/png;base64,${dados}`
      await i.decode()
      return i
    }
    const fileiras = await Promise.all(colunas.map(async (c) => ({ mestre: await abrir(c.mestre), dela: await abrir(c.dela) })))
    const G = 6
    const L = 150
    const primeira = fileiras[0]?.dela
    if (primeira === undefined) throw new Error('folha sem quadro')
    const A = Math.round((primeira.height * L) / primeira.width)
    const cv = document.createElement('canvas')
    cv.width = G + 80 + fileiras.length * (L + G)
    cv.height = G + 2 * (A + 40 + G)
    const ctx = cv.getContext('2d')
    if (ctx === null) throw new Error('sem contexto 2d')
    ctx.fillStyle = '#121214'
    ctx.fillRect(0, 0, cv.width, cv.height)
    ctx.fillStyle = '#eceae4'
    ctx.font = '600 13px Segoe UI, sans-serif'
    ctx.fillText('Mestre', G, G + A / 2)
    ctx.fillText('(térreo)', G, G + A / 2 + 16)
    ctx.fillText('Jogadora', G, G + A + 40 + G + A / 2)
    ctx.fillText('(piso dela)', G, G + A + 40 + G + A / 2 + 16)
    fileiras.forEach((f, i) => {
      const x = G + 80 + i * (L + G)
      const c = colunas[i]
      const lados = [
        { img: f.mestre, t: c?.tMestre ?? 0, y: G },
        { img: f.dela, t: c?.tDela ?? 0, y: G + A + 40 + G },
      ]
      for (const lado of lados) {
        ctx.drawImage(lado.img, x, lado.y, L, A)
        ctx.fillStyle = '#eceae4'
        ctx.fillText(`${lado.t.toFixed(2).replace('.', ',')} s`, x, lado.y + A + 16)
        ctx.fillStyle = '#a9a59b'
        ctx.fillText(c?.legenda ?? '', x, lado.y + A + 32)
      }
    })
    const caixa = document.createElement('div')
    caixa.id = 'folha-de-contato'
    caixa.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#121214'
    caixa.append(cv)
    document.body.append(caixa)
  }, colunas.map((c) => ({ mestre: c.mestre.png.toString('base64'), dela: c.dela.png.toString('base64'), tMestre: c.mestre.t, tDela: c.dela.t, legenda: c.legenda })))
  await pagina.setViewportSize({ width: 2700, height: 800 })
  await pagina.locator('#folha-de-contato').screenshot({ path: caminho })
  await pagina.evaluate(() => document.getElementById('folha-de-contato')?.remove())
  await pagina.setViewportSize(TELA)
}

/** O p95 do intervalo entre quadros e a maior tarefa longa da página, numa janela de tempo (o mesmo dos rastros). */
async function quadros(pagina: Page, janela: number): Promise<{ p95: number; longaMax: number }> {
  return pagina.evaluate(async (janela) => {
    const longas: number[] = []
    const observador = new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) longas.push(e.duration)
    })
    observador.observe({ type: 'longtask', buffered: false })
    const intervalos: number[] = []
    await new Promise<void>((pronto) => {
      const inicio = performance.now()
      let antes = inicio
      const passo = (agora: number) => {
        intervalos.push(agora - antes)
        antes = agora
        if (agora - inicio < janela) requestAnimationFrame(passo)
        else pronto()
      }
      requestAnimationFrame(passo)
    })
    observador.disconnect()
    intervalos.sort((a, b) => a - b)
    return { p95: Number((intervalos[Math.floor(intervalos.length * 0.95)] ?? 0).toFixed(1)), longaMax: Math.round(Math.max(0, ...longas)) }
  }, janela)
}

/** O estado das plataformas desenhadas em cada tela da página (a página da jogadora pode ter mais de uma vista; a vazia não conta). */
const estadosNaPagina = (pagina: Page): Promise<string> => pagina.evaluate(() => [...document.querySelectorAll('[data-plataforma-estados]')].map((e) => e.getAttribute('data-plataforma-estados') ?? '').filter((v) => v !== '').join('|'))
const estadosDela = estadosNaPagina
/** Quantas plataformas andam, somando as vistas da página. */
const andandoDela = (jogadora: Page): Promise<string> => jogadora.evaluate(() => String([...document.querySelectorAll('[data-plataforma-andando]')].reduce((soma, e) => soma + Number(e.getAttribute('data-plataforma-andando') ?? 0), 0)))

/** A mesa aberta, a Bia dentro com a Lara, e o mestre põe a plataforma na sala por cliques. */
async function mesaComAPlataforma(mestre: Page, browser: Browser, baseURL: string, codigo: string): Promise<Page> {
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: 10_000 })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: 10_000 }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await mestre.waitForTimeout(1_500)

  // O mestre clica na sala (o ponto cai no canvas, e não no Livro que cobre a direita).
  const alvo = await naTelaDoMestre(mestre, NA_SALA)
  const noCanvas = await mestre.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.lb-editor__canvas') !== null, alvo)
  expect(noCanvas, `o clique em ${alvo.x},${alvo.y} cai no canvas do mestre`).toBe(true)
  await mestre.mouse.click(alvo.x, alvo.y)
  const por = mestre.getByRole('button', { name: 'Pôr plataforma', exact: true })
  await por.scrollIntoViewIfNeeded()
  await por.click()
  const posta = await lerAStore(mestre, (m) => m.plataformas?.[0] ?? null)
  expect(posta, 'a plataforma nasce no meio da sala, 2 x 2 casas, parada no térreo com parada no de cima').toMatchObject({ x: 200, y: 100, largura: 100, altura: 100, paradas: [0, 1], atual: 0, sala: 'r-elevador' })
  // O tempo da viagem ao máximo (5 s) pelo teclado no deslizante.
  const tempo = mestre.getByRole('slider', { name: 'Tempo da viagem' })
  await tempo.focus()
  await mestre.keyboard.press('End')
  await expect(tempo).toHaveValue(String(VIAGEM_S))
  await expect.poll(() => estadosDela(jogadora), { message: 'a jogadora vê a plataforma no piso dela' }).toBe('aqui')
  return jogadora
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('jornada da plataforma por gesto: o mestre põe e aciona, a jogadora vê a ficha dela ser levada e trazida de volta', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  if (FOTOS) mkdirSync(PASTA_DA_PROVA, { recursive: true })
  const jogadora = await mesaComAPlataforma(mestre, browser, baseURL, 'PLAT01')
  const de = { x: PLATAFORMA.x - GRADE, y: PLATAFORMA.y - GRADE }
  const ate = { x: PLATAFORMA.x + PLATAFORMA.lado + GRADE, y: PLATAFORMA.y + PLATAFORMA.lado + GRADE }
  const clipDoMestre = await clipDoMundo(mestre, '.lb-editor__canvas', (p) => naTelaDoMestre(mestre, p), de, ate)
  const clipDela = await clipDoMundo(jogadora, 'canvas[data-camera]', (p) => naTelaDela(jogadora, p), de, ate)
  if (FOTOS) {
    await mestre.screenshot({ path: `${PASTA_DA_PROVA}/01-mestre-poe-a-plataforma-1280.png` })
    await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/02-bia-de-pe-na-plataforma-1280.png` })
  }

  const colunas: { mestre: Quadro; dela: Quadro; legenda: string }[] = []
  const comeco = Date.now()
  /** Na metade de cada viagem, quantas plataformas a tela dela anima (a viagem tem de aparecer andando). */
  const andandoNoMeio: string[] = []
  const viagem = async (botao: 'Subir' | 'Descer'): Promise<void> => {
    const clique = mestre.getByRole('button', { name: botao, exact: true })
    await expect(clique, `${botao} vale (nenhuma viagem andando)`).toBeEnabled({ timeout: 3_000 })
    await clique.click()
    const saiu = Date.now()
    for (let i = 0; i < QUADROS_POR_VIAGEM; i += 1) {
      const espera = saiu + i * PASSO_DA_FOLHA_MS - Date.now()
      if (espera > 0) await jogadora.waitForTimeout(espera)
      if (i === 3) andandoNoMeio.push(await andandoDela(jogadora))
      if (!FOTOS) continue
      const [doMestre, dela] = await Promise.all([fotoNaHora(mestre, comeco, clipDoMestre), fotoNaHora(jogadora, comeco, clipDela)])
      colunas.push({ mestre: doMestre, dela, legenda: `${botao} +${((i * PASSO_DA_FOLHA_MS) / 1000).toFixed(1).replace('.', ',')}` })
    }
  }

  // SUBIR: a Lara vai ao piso 1 na mesma casa; o mestre (térreo) vê a plataforma sair e o poço ficar.
  await viagem('Subir')
  await expect.poll(() => andandoDela(jogadora), { timeout: 3_000, message: 'a viagem da jogadora acaba' }).toBe('0')
  const depoisDeSubir = await lerAStore(mestre, (m) => ({ lara: m.tokens.find((t) => t.id === 'tok-lara') ?? null, atual: m.plataformas?.[0]?.atual }))
  expect({ x: depoisDeSubir.lara?.x, y: depoisDeSubir.lara?.y, piso: depoisDeSubir.lara?.piso, atual: depoisDeSubir.atual }, 'a Lara subiu com a plataforma, na mesma casa').toEqual({ ...LARA, piso: 1, atual: 1 })
  expect(await estadosDela(jogadora), 'no piso 1 a jogadora está em cima da plataforma').toBe('aqui')
  expect(await estadosNaPagina(mestre), 'o mestre, no térreo, vê o vão').toBe('vao')
  // O painel diz o piso pelo nome do seletor de pisos ("1º piso"), nunca o número cru (volta 2 do conselho).
  await expect(mestre.getByRole('status').filter({ hasText: 'Parada no 1º piso.' })).toBeVisible()
  if (FOTOS) {
    await mestre.screenshot({ path: `${PASTA_DA_PROVA}/03-mestre-o-poco-no-terreo-1280.png` })
    await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/04-bia-chegou-no-piso-de-cima-1280.png` })
  }

  // DESCER: a Lara volta ao térreo, na mesma casa.
  await viagem('Descer')
  await expect.poll(() => andandoDela(jogadora), { timeout: 3_000, message: 'a viagem de volta acaba' }).toBe('0')
  const depoisDeDescer = await lerAStore(mestre, (m) => ({ lara: m.tokens.find((t) => t.id === 'tok-lara') ?? null, atual: m.plataformas?.[0]?.atual }))
  expect({ x: depoisDeDescer.lara?.x, y: depoisDeDescer.lara?.y, piso: depoisDeDescer.lara?.piso ?? 0, atual: depoisDeDescer.atual }, 'a Lara voltou ao térreo, na mesma casa').toEqual({ ...LARA, piso: 0, atual: 0 })
  expect(await estadosDela(jogadora), 'no térreo ela está em cima da plataforma de novo').toBe('aqui')
  expect(andandoNoMeio, 'no meio da subida e da descida a tela dela mostra a plataforma andando').toEqual(['1', '1'])

  if (FOTOS) {
    await folhaDeContato(jogadora, colunas, `${PASTA_DA_PROVA}/folha-de-contato.png`)
    const tabela = colunas.map((c) => ({ legenda: c.legenda, tMestre: Number(c.mestre.t.toFixed(2)), tDela: Number(c.dela.t.toFixed(2)) }))
    writeFileSync(`${PASTA_DA_PROVA}/folha-de-contato.json`, `${JSON.stringify({ quando: new Date().toISOString(), viagemS: VIAGEM_S, recorte: { mestre: clipDoMestre !== null, jogadora: clipDela !== null }, colunas: tabela }, null, 2)}\n`)
  }
})

test('plataforma andando com a rotina ligada: p95 do quadro no mestre e na jogadora', async ({ page: mestre, browser, baseURL }) => {
  test.skip(!MEDIR, 'a medida roda com LAB_MEDIR=1')
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const jogadora = await mesaComAPlataforma(mestre, browser, baseURL, 'PLAT02')
  await mestre.waitForTimeout(2_000)
  const [paradoMestre, paradoDela] = await Promise.all([quadros(mestre, JANELA_PARADA_MS), quadros(jogadora, JANELA_PARADA_MS)])
  const acionar = async (): Promise<void> => {
    await mestre.getByRole('button', { name: 'Subir', exact: true }).click()
    await mestre.waitForTimeout(DESCER_APOS_MS)
    await mestre.getByRole('button', { name: 'Descer', exact: true }).click()
  }
  const [andandoMestre, andandoDelaMedida] = await Promise.all([quadros(mestre, JANELA_ANDANDO_MS), quadros(jogadora, JANELA_ANDANDO_MS), acionar()])
  const medida = { quando: new Date().toISOString(), rotina: '24 figurantes e um guarda no pátio', viagemS: VIAGEM_S, parada: { mestre: paradoMestre, jogadora: paradoDela }, andando: { mestre: andandoMestre, jogadora: andandoDelaMedida } }
  console.log(`MEDIDA PLATAFORMAS: ${JSON.stringify(medida)}`)
  mkdirSync(PASTA_DA_PROVA, { recursive: true })
  writeFileSync(`${PASTA_DA_PROVA}/medida-p95.json`, `${JSON.stringify(medida, null, 2)}\n`)
  expect.soft(andandoMestre.p95, 'p95 do mestre com a plataforma andando').toBeLessThanOrEqual(P95_MAXIMO_MS)
  expect.soft(andandoDelaMedida.p95, 'p95 da jogadora com a plataforma andando').toBeLessThanOrEqual(P95_MAXIMO_MS)
})
