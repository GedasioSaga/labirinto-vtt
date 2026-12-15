// A GENTE DE FUNDO (rotina de NPC, R1.1, R1.2 e R1.4): a jornada do mestre SÓ POR CLIQUES, sem setState.
//   1. Selecionar + clique no pátio: a ficha "Gente de fundo" da Sala; "Média" põe 24 figurantes, e eles andam.
//   2. "Falo com aquele ali" e um clique num figurante do mapa: ele vira ficha no mesmo lugar.
//   3. "Tirar a gente": a área sai do mapa e a gente some.
// O mapa e a gente são LIDOS do mestre (só leitura, nunca escrita). A régua da tela sai da FOTO, como nas outras jornadas.
//
// COMO RODAR (Vite numa porta própria, sem HMR):
//   LAB_PORTA=1489 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/prova-gente-de-fundo.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token, Wall } from '../src/types/map'
import { mestreAbreAMesa } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Gente de fundo'
const ID_CENA = 'scene_gente_de_fundo'
const CHAVE_DO_MAPA = 'map_gente_de_fundo'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ESPERA = 10_000
const GRID = 50
/** Duas fichas paradas só para a régua da foto: o verde à direita, o vermelho à esquerda. */
const VERDE = { x: 525, y: 75 }
const VERMELHO = { x: 75, y: 425 }
/** Onde o mestre clica para escolher a sala: o meio do pátio. */
const MEIO = { x: 400, y: 250 }

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRID)
  const verde: Token = { id: 'tok-verde', characterId: null, name: 'Marco verde', ...VERDE, size: 1, image: null, color: '#3cff00' }
  const vermelho: Token = { id: 'tok-vermelho', characterId: null, name: 'Marco vermelho', ...VERMELHO, size: 1, image: null, color: '#ff0000' }
  const patio: Region = {
    id: 'sala-patio',
    points: [
      { x: 0, y: 0 },
      { x: 800, y: 0 },
      { x: 800, y: 500 },
      { x: 0, y: 500 },
    ],
    tag: '',
    fillColor: '#2b2b2b',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: 'Pátio' },
  }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 400, cy: 250, w: 800, h: 500 }, op: 'add', modifiers: {} }],
    walls: [parede('n', 0, 0, 800, 0), parede('s', 0, 500, 800, 500), parede('o', 0, 0, 0, 500), parede('l', 800, 0, 800, 500)],
    regions: [patio],
    tokens: [verde, vermelho],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_gente_de_fundo', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
  }
}

interface Ponto {
  x: number
  y: number
}

/** A régua do mapa do mestre pela FOTO: o centro do verde e o do vermelho. */
async function medirRegua(mestre: Page): Promise<{ ox: number; oy: number; escala: number }> {
  const foto = (await mestre.screenshot()).toString('base64')
  const centros = await mestre.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const tela = document.createElement('canvas')
    tela.width = img.width
    tela.height = img.height
    const ctx = tela.getContext('2d')
    if (ctx === null) return null
    ctx.drawImage(img, 0, 0)
    const px = ctx.getImageData(0, 0, tela.width, tela.height).data
    const LIMITE_X = 940
    let gx = 0, gy = 0, gn = 0, rx = 0, ry = 0, rn = 0
    for (let y = 0; y < tela.height; y++) for (let x = 0; x < LIMITE_X; x++) {
      const i = (y * tela.width + x) * 4
      if (Math.abs(px[i] - 60) < 30 && px[i + 1] > 225 && px[i + 2] < 40) { gx += x; gy += y; gn++ }
      if (px[i] > 235 && px[i + 1] < 20 && px[i + 2] < 20) { rx += x; ry += y; rn++ }
    }
    return gn === 0 || rn === 0 ? null : { verdeX: gx / gn, verdeY: gy / gn, vermelhoX: rx / rn, vermelhoY: ry / rn }
  }, foto)
  if (centros === null) throw new Error('régua: a foto do mestre não tem o verde e o vermelho')
  const escala = (centros.verdeX - centros.vermelhoX) / (VERDE.x - VERMELHO.x)
  return { ox: centros.verdeX - VERDE.x * escala, oy: centros.verdeY - VERDE.y * escala, escala }
}

/** A gente e as fichas do mestre agora (só leitura). */
async function lerAGente(mestre: Page): Promise<{ areas: number; quantidade: number | null; figurantes: { id: number; x: number; y: number }[]; fichas: string[] }> {
  return mestre.evaluate(async () => {
    const { useMapStore } = await import('/src/stores/mapStore.ts')
    const { useVidaStore, cenaAbertaDaVida } = await import('/src/stores/vidaStore.ts')
    const map = useMapStore.getState().map
    const lista = useVidaStore.getState().gente.get(cenaAbertaDaVida()) ?? []
    return {
      areas: map.gente?.length ?? 0,
      quantidade: map.gente?.[0]?.quantidade ?? null,
      figurantes: lista.map((f) => ({ id: f.id, x: f.x, y: f.y })),
      fichas: map.tokens.map((t) => t.name),
    }
  })
}

test('o mestre põe gente Média no pátio, ela anda, um figurante vira ficha e "Tirar a gente" leva o resto', async ({ page: mestre }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'GENTE1', guardaAsGravacoes: false })
  await pickTool(mestre, 'Selecionar')
  const regua = await medirRegua(mestre)
  const naTela = (p: Ponto): Ponto => ({ x: regua.ox + p.x * regua.escala, y: regua.oy + p.y * regua.escala })

  // 1. A Sala: clique no meio do pátio, ficha "Gente de fundo", "Média".
  await mestre.mouse.click(naTela(MEIO).x, naTela(MEIO).y)
  const livro = mestre.getByRole('complementary', { name: 'Livro do mestre' })
  await livro.getByRole('button', { name: /^Gente de fundo/ }).click()
  await livro.getByRole('button', { name: /^Média/ }).click()
  await expect(livro.getByRole('radiogroup', { name: 'Quanta gente' }).getByRole('radio', { name: /^Média/ })).toHaveAttribute('aria-checked', 'true')
  await expect.poll(async () => (await lerAGente(mestre)).figurantes.length, { message: 'Média deveria pôr 24 figurantes no pátio', timeout: ESPERA }).toBe(24)
  expect((await lerAGente(mestre)).quantidade).toBe(24)
  const antes = new Map((await lerAGente(mestre)).figurantes.map((f) => [f.id, f]))
  await expect
    .poll(async () => (await lerAGente(mestre)).figurantes.filter((f) => { const a = antes.get(f.id); return a !== undefined && Math.hypot(a.x - f.x, a.y - f.y) > GRID / 2 }).length, { message: 'a gente deveria andar', timeout: ESPERA })
    .toBeGreaterThan(5)

  // 2. "Falo com aquele ali" e o clique num figurante: ele vira ficha.
  await livro.getByRole('button', { name: 'Falo com aquele ali' }).click()
  await expect(mestre.getByRole('status').filter({ hasText: 'Clique no figurante com quem quer falar' })).toBeVisible()
  // Um figurante que se vê no mapa, longe da borda: à direita da tela mora o Livro do mestre (a régua só lê até 940 px),
  // em cima o aviso e embaixo, à esquerda, a legenda.
  const longeDaBorda = (f: Ponto): boolean => {
    const p = naTela(f)
    return p.x < 880 && f.x > 150 && f.x < 700 && f.y > 100 && f.y < 380
  }
  await expect.poll(async () => (await lerAGente(mestre)).figurantes.some(longeDaBorda), { message: 'algum figurante no meio do pátio', timeout: ESPERA }).toBe(true)
  const alvo = (await lerAGente(mestre)).figurantes.find(longeDaBorda)
  if (alvo === undefined) throw new Error('sem figurante para clicar')
  await mestre.mouse.click(naTela(alvo).x, naTela(alvo).y)
  await expect.poll(async () => (await lerAGente(mestre)).fichas.length, { message: 'o figurante clicado deveria virar ficha', timeout: ESPERA }).toBe(3)
  const nova = (await lerAGente(mestre)).fichas.find((n) => n !== 'Marco verde' && n !== 'Marco vermelho')
  expect(nova, 'a ficha nova tem nome de gente').toMatch(/^(Moça do cesto|Homem do chapéu|Rapaz da feira|Senhora do xale|Moço do balde|Menina da trança|Velho do cachimbo)/)
  await expect(mestre.getByRole('status').filter({ hasText: 'Clique no figurante com quem quer falar' })).toHaveCount(0)

  // 3. "Tirar a gente": a área sai e a gente some; a ficha nova fica.
  await livro.getByRole('button', { name: 'Tirar a gente' }).click()
  await expect.poll(async () => (await lerAGente(mestre)).figurantes.length, { message: 'sem área, a gente some', timeout: ESPERA }).toBe(0)
  const depois = await lerAGente(mestre)
  expect(depois.areas).toBe(0)
  expect(depois.fichas).toHaveLength(3)
})
