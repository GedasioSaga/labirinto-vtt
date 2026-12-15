// UM GUARDA COMPLETO EM ATÉ 6 GESTOS (rotina de NPC, R2.4): a jornada do mestre SÓ POR CLIQUES E ARRASTOS, sem setState.
// De uma ficha comum até "anda a ronda de dia e vigia à noite, com atenção ajustada":
//   1. arrasta o Guarda do Acervo (parte Jeitos) até a ficha: ela passa para o dia dela, e o cartão "O dia dele" abre;
//   2. clica "Desenhar a ronda" (o lápis);
//   3-5. clica 3 pontos no chão;
//   6. clica "Esperto" na Atenção: o clique fora do mapa termina o lápis e grava a ronda (um passo do Ctrl+Z).
// O spec CONTA cada gesto e falha acima de 6. Abrir o Acervo em Jeitos é o lugar de partida (o protótipo conta igual:
// o arrasto sai do Acervo aberto); ele fica aberto de um guarda para o outro.
// O estado é LIDO do mapa do mestre (só leitura, nunca escrita). A régua da tela sai da FOTO, como nas outras jornadas.
//
// COMO RODAR (Vite numa porta própria, sem HMR):
//   LAB_PORTA=1489 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/prova-guarda-em-6-gestos.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token, Wall } from '../src/types/map'
import { mestreAbreAMesa } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Guarda em 6 gestos'
const ID_CENA = 'scene_guarda_6'
const CHAVE_DO_MAPA = 'map_guarda_6'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRID = 50
/** A meta do goal: um guarda completo em até 6 gestos. */
const META_DE_GESTOS = 6
/** A ficha comum (verde) no meio do pátio; o marco (vermelho) parado à esquerda, para a régua da foto. */
const FICHA = { x: 525, y: 225 }
const MARCO = { x: 75, y: 425 }
/**
 * Os 3 pontos da ronda, no chão livre do pátio À ESQUERDA da ficha (px de mundo): o Livro do mestre cobre a tela a partir
 * de x ≈ 940, e x = 625 de mundo caía sob ele (tela x ≈ 998), onde o clique é fora do mapa e termina o lápis.
 */
const RONDA = [
  { x: 375, y: 225 },
  { x: 225, y: 125 },
  { x: 225, y: 375 },
]

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRID)
  const ficha: Token = { id: 'tok-comum', characterId: null, name: 'Tomé', ...FICHA, size: 1, image: null, color: '#3cff00' }
  const marco: Token = { id: 'tok-marco', characterId: null, name: 'Marco', ...MARCO, size: 1, image: null, color: '#ff0000' }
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
    tokens: [ficha, marco],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_guarda_6', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
  }
}

/** A régua do mapa do mestre pela FOTO: o centro do verde da ficha e o do vermelho do marco. */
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
  if (centros === null) throw new Error('régua: a foto do mestre não tem o verde da ficha e o vermelho do marco')
  const escala = (centros.verdeX - centros.vermelhoX) / (FICHA.x - MARCO.x)
  return { ox: centros.verdeX - FICHA.x * escala, oy: centros.verdeY - FICHA.y * escala, escala }
}

/** A vida da ficha no mapa do mestre (só leitura). */
async function lerVida(mestre: Page) {
  return mestre.evaluate(async () => {
    const { useMapStore } = await import('/src/stores/mapStore.ts')
    return useMapStore.getState().map.tokens.find((k) => k.id === 'tok-comum')?.vida ?? null
  })
}

test('um guarda completo, de ficha comum a ronda de dia, vigia à noite e atenção ajustada, em até 6 gestos', async ({ page: mestre }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'GUARD6', guardaAsGravacoes: false })
  await pickTool(mestre, 'Selecionar')
  const regua = await medirRegua(mestre)
  const naTela = (p: { x: number; y: number }) => ({ x: regua.ox + p.x * regua.escala, y: regua.oy + p.y * regua.escala })
  const livro = mestre.getByRole('complementary', { name: 'Livro do mestre' })

  // O lugar de partida: o Acervo aberto em Jeitos (não conta: fica aberto de um guarda para o outro).
  await livro.getByRole('tab', { name: 'Acervo', exact: true }).click()
  await livro.getByRole('radiogroup', { name: 'O que mostrar' }).getByRole('radio', { name: 'Jeitos' }).click()
  expect(await lerVida(mestre), 'a ficha começa comum, sem vida').toBeNull()

  let gestos = 0
  const gesto = async (fazer: () => Promise<void>) => {
    gestos += 1
    await fazer()
  }

  // 1. Arrasta o Guarda até a ficha.
  const guarda = livro.getByRole('list', { name: 'Jeitos' }).getByRole('button', { name: 'Guarda', exact: true })
  const caixa = await guarda.boundingBox()
  if (caixa === null) throw new Error('a peça do Guarda não está na tela')
  const alvo = naTela(FICHA)
  await gesto(async () => {
    await mestre.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)
    await mestre.mouse.down()
    await mestre.mouse.move(alvo.x, alvo.y, { steps: 12 })
    await mestre.mouse.up()
  })
  await expect.poll(async () => (await lerVida(mestre))?.jeito ?? null, { message: 'o arrasto deveria dar o jeito Guarda à ficha' }).toBe('guarda')

  // 2. O lápis da ronda (o cartão "O dia dele" já abriu sozinho).
  await gesto(() => livro.getByRole('button', { name: 'Desenhar a ronda' }).click())
  await expect(livro.getByRole('button', { name: /^Pronto/ })).toBeVisible()

  // 3, 4 e 5. Três pontos no chão.
  for (const [i, ponto] of RONDA.entries()) {
    const p = naTela(ponto)
    // Só leitura: o ponto tem de estar no chão VISÍVEL. Sob o Livro, o clique é "fora do mapa" e termina o lápis (certo).
    const noMapa = await mestre.evaluate(({ x, y }) => document.querySelector('.lb-editor__canvas')?.contains(document.elementFromPoint(x, y)) === true, p)
    expect(noMapa, `o ponto ${i + 1} da ronda (tela ${Math.round(p.x)}, ${Math.round(p.y)}) está no mapa, não sob o Livro`).toBe(true)
    await gesto(() => mestre.mouse.click(p.x, p.y))
  }
  await expect(livro.getByRole('button', { name: 'Pronto (3 pontos)' })).toBeVisible()

  // 6. A Atenção: Esperto. O clique fora do mapa termina o lápis e grava a ronda.
  await gesto(() => livro.getByRole('radiogroup', { name: 'Atenção' }).getByRole('radio', { name: 'Esperto' }).click())

  expect(gestos, `um guarda completo em até ${META_DE_GESTOS} gestos`).toBeLessThanOrEqual(META_DE_GESTOS)
  await expect(livro.getByRole('button', { name: 'Desenhar a ronda' }), 'o lápis terminou').toBeVisible()
  await expect.poll(async () => (await lerVida(mestre))?.atencao ?? null).toBe('esperto')
  const vida = await lerVida(mestre)
  expect(vida?.jeito).toBe('guarda')
  for (const hora of ['dia', 'tarde'] as const) {
    const onde = vida?.dia?.[hora].onde
    expect(vida?.dia?.[hora].faz, `${hora}: ronda`).toBe('ronda')
    expect(onde?.t === 'ronda' ? onde.desenhada : null, `${hora}: a ronda é a do lápis`).toBe(true)
    const pontos = onde?.t === 'ronda' ? onde.pontos : []
    expect(pontos.length, `${hora}: 3 pontos`).toBe(3)
    pontos.forEach((p, i) => expect(Math.hypot(p.x - RONDA[i].x, p.y - RONDA[i].y), `${hora}: ponto ${i + 1} onde o mestre clicou`).toBeLessThan(GRID / 2))
  }
  expect(vida?.dia?.noite.faz, 'à noite, de vigia').toBe('fica')

  // Ctrl+Z desfaz a atenção, depois a ronda inteira (um passo só), depois o jeito.
  await mestre.keyboard.press('Control+z')
  await expect.poll(async () => (await lerVida(mestre))?.atencao ?? 'normal').toBe('normal')
  await mestre.keyboard.press('Control+z')
  await expect.poll(async () => {
    const onde = (await lerVida(mestre))?.dia?.dia.onde
    return onde?.t === 'ronda' ? onde.desenhada === true : null
  }).toBe(false)
  await mestre.keyboard.press('Control+z')
  await expect.poll(async () => lerVida(mestre)).toBeNull()
})
