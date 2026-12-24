// JORNADA — "o telhado e a copa de árvore abrem só onde a ficha olha; quem está fora continua vendo o telhado" (item 20
// do goal de 22/12/2026). Mestre, Ana e Bia de verdade pela LAN de mentira, só com clique e arrasto:
//   1. o mestre liga as duas chaves em Esta cena, em "Telhado e copa";
//   2. a Ana entra no salão: vê o piso do salão e o telhado por cima do quarto, que ela não enxerga;
//   3. a Bia, na rua, segue vendo o telhado nos dois;
//   4. a Ana vai para debaixo da árvore: a copa abre em volta dela e segue fechada para a Bia.
// A prova é a cor na foto do mapa de cada uma. VERMELHO (as duas chaves desligadas): o quarto que a Ana não vê fica
// preto, sem telhado, e a copa não abre nem cobre.
//
// COMO RODAR no servidor já de pé: LAB_PORTA=1549 LAB_REUSA_SERVIDOR=1 npx playwright test e2e/task-jornada-telhado-por-visao.spec.ts
import { expect, test, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro, livroDoMestre } from './helpers/livroDoMestre'
import { abrirOsMapasComoForamSalvos } from './helpers/visualNovo'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Telhado por visão'
const MAPA = 'map_telhado_por_visao'
const PASTA = `C:/appdata/maps/${MAPA}`
const G = 64
const TELA = { width: 1280, height: 800 }
/** Abrir a copa leva ~200 ms e o telhado de fora, 300 ms; a folga é da máquina cheia. */
const ASSENTAR_MS = 1500

type Ponto = { x: number; y: number }
type Cor = { r: number; g: number; b: number }

// Em casas. A casa vai de 4,2 a 12,7, com a parede do meio em x = 8 e o vão da rua em x = 5,5 a 6,5. Todo ponto conferido
// fica a menos de 5 casas para cima e 8 para o lado de quem olha: cabe na tela dela com o mapa um pouco afastado.
const RUA: Ponto = { x: 6, y: 8.2 }
const SALAO: Ponto = { x: 6, y: 4.6 }
const NO_SALAO: Ponto = { x: 7, y: 3.6 }
const NO_QUARTO: Ponto = { x: 10, y: 4.5 }
/** O meio da copa, vista de cima, com 3,5 casas de lado. */
const DEBAIXO: Ponto = { x: 12.4, y: 10 }
/** Ao lado da ficha, dentro da copa. */
const NA_COPA: Ponto = { x: 13.35, y: 10 }

const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door: null })
const ficha = (nome: string, em: Ponto): Token => ({ id: `ficha-${nome}`, characterId: null, name: nome, x: em.x * G, y: em.y * G, size: 1, image: null })
const sala = (id: string, x1: number, y1: number, x2: number, y2: number, fillColor: string, room: Partial<NonNullable<Region['room']>>): Region => ({
  id, points: [{ x: x1 * G, y: y1 * G }, { x: x2 * G, y: y1 * G }, { x: x2 * G, y: y2 * G }, { x: x1 * G, y: y2 * G }],
  tag: '', fillColor, fillPattern: 'solid', data: {}, room: { shape: 'rect', name: '', ...room },
})

function mapa(): MapData {
  return {
    ...createEmptyMap(MAPA, AVENTURA, 20, 12, G),
    showGrid: false,
    // O quintal e o piso claros, o telhado vermelho e a copa verde: as três cores não se confundem.
    regions: [sala('quintal', 0, 7, 20, 12, '#e0d4b4', {}), sala('casa', 4, 2, 12, 7, '#e0d4b4', { roof: true, modeloDoTeto: 'telhas', corDoTeto: '#9c4a36' })],
    walls: [parede('n', 4, 2, 12, 2), parede('l', 12, 2, 12, 7), parede('s1', 12, 7, 6.5, 7), parede('s2', 5.5, 7, 4, 7), parede('o', 4, 7, 4, 2), parede('meio', 8, 2, 8, 7)],
    carimbos: [{ id: 'arvore', tipo: 'copa-redonda', x: DEBAIXO.x * G, y: DEBAIXO.y * G, tamanho: 3.5 * G, giro: 0 }],
    tokens: [ficha('Ana', RUA), ficha('Bia', { x: 9.6, y: 8.2 })],
  }
}

const disco = (): Record<string, string> => ({
  [`${PASTA}/map.json`]: serializeMap(mapa()),
  [`${PASTA}/adventure.json`]: JSON.stringify({ version: 1, id: 'adv_telhado', name: AVENTURA, startSceneId: 'cena', scenes: [{ id: 'cena', name: AVENTURA, file: 'map.json' }] }),
  'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
})

const canvasDe = (page: Page) => page.locator('canvas[data-camera]')

/** Ela afasta o mapa na roda do mouse, com a ficha no meio, até a casa e a árvore caberem juntas. */
async function afastar(page: Page): Promise<void> {
  const caixa = await canvasDe(page).boundingBox()
  if (caixa === null) throw new Error('sem o mapa na tela')
  await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)
  await expect.poll(async () => {
    await page.mouse.wheel(0, 120)
    return Number(((await canvasDe(page).getAttribute('data-camera')) ?? '').split(' ')[2])
  }, { intervals: [200] }).toBeLessThan(0.85)
}

/** Casas do mapa em px do canvas, pela câmera que ele publica (`x y escala`), já parada. */
async function regua(page: Page): Promise<(p: Ponto) => Ponto> {
  let agora = ''
  await expect.poll(async () => {
    const antes = agora
    agora = (await canvasDe(page).getAttribute('data-camera')) ?? ''
    return agora !== '' && agora === antes
  }, { intervals: [150] }).toBe(true)
  const [x, y, escala] = agora.split(' ').map(Number)
  return (p) => ({ x: x + p.x * G * escala, y: y + p.y * G * escala })
}

/** A cor média de um quadradinho em volta do ponto, na foto do mapa que ela tem na tela. */
async function corEm(page: Page, ponto: Ponto): Promise<Cor> {
  const centro = (await regua(page))(ponto)
  const caixa = await canvasDe(page).boundingBox()
  if (caixa === null || centro.x < 0 || centro.y < 0 || centro.x > caixa.width || centro.y > caixa.height) throw new Error(`o ponto ${ponto.x}, ${ponto.y} está fora da tela dela`)
  const foto = (await canvasDe(page).screenshot()).toString('base64')
  return page.evaluate(async ({ foto, centro }) => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${foto}`)).blob())
    const tela = document.createElement('canvas')
    tela.width = bmp.width
    tela.height = bmp.height
    const c = tela.getContext('2d')
    if (c === null) throw new Error('sem contexto 2d')
    c.drawImage(bmp, 0, 0)
    const { data } = c.getImageData(Math.round(centro.x) - 6, Math.round(centro.y) - 6, 12, 12)
    const soma = [0, 0, 0]
    for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k += 1) soma[k] += data[i + k]
    const [r, g, b] = soma.map((s) => Math.round(s / (data.length / 4)))
    return { r, g, b }
  }, { foto, centro })
}

const ehTelhado = (c: Cor) => c.r > 80 && c.r - c.g > 45 && c.r - c.b > 45
const ehClaro = (c: Cor) => c.r > 130 && c.g > 120 && Math.abs(c.r - c.g) < 45
const ehFolha = (c: Cor) => c.g > c.r + 12 && c.g > c.b + 12

async function espera(page: Page, ponto: Ponto, eh: (c: Cor) => boolean, oque: string): Promise<void> {
  let vista: Cor = { r: 0, g: 0, b: 0 }
  await expect.poll(async () => {
    vista = await corEm(page, ponto)
    return eh(vista)
  }, { message: oque, timeout: 10_000 }).toBe(true).catch((e: unknown) => { throw new Error(`${oque}: a cor vista foi ${JSON.stringify(vista)}`, { cause: e }) })
}

/** Ela arrasta a própria ficha, passando por cada ponto do caminho. */
async function andar(page: Page, caminho: readonly Ponto[]): Promise<void> {
  const caixa = await canvasDe(page).boundingBox()
  if (caixa === null) throw new Error('sem o mapa na tela')
  const naTela = await regua(page)
  for (const [i, ponto] of caminho.entries()) {
    const p = naTela(ponto)
    await page.mouse.move(caixa.x + p.x, caixa.y + p.y, { steps: i === 0 ? 1 : 12 })
    if (i === 0) await page.mouse.down()
  }
  await page.waitForTimeout(150)
  await page.mouse.up()
  await page.waitForTimeout(ASSENTAR_MS)
}

const tetosDeDentro = (page: Page) => page.locator('[data-tetos-de-dentro-count]').first()

test.afterEach(async () => { await fecharAsJogadoras() })

test('o telhado e a copa abrem só para quem está embaixo, e só onde ela olha', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  if (baseURL === undefined) throw new Error('a configuração do Playwright não disse o endereço')
  await mestre.setViewportSize({ width: 1440, height: 900 })
  // Parte das duas chaves desligadas, que a jornada liga no clique (23/12/2026: o mapa de antes já abre com elas ligadas).
  await abrirOsMapasComoForamSalvos(mestre)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'TELVIS', guardaAsGravacoes: false })
  const entra = async (nome: string): Promise<Page> => {
    const page = await jogadoraEntra(browser, baseURL, rede, { clientId: `cliente-${nome}`, nome, viewport: TELA, espera: 60_000 })
    await mestreAtribui(mestre, nome, nome)
    await expect(canvasDe(page)).toBeVisible({ timeout: 60_000 })
    await page.getByRole('button', { name: 'Fechar painel', exact: true }).click()
    await afastar(page)
    return page
  }
  const ana = await entra('Ana')
  const bia = await entra('Bia')

  if (process.env.TELHADO_SEM_LIGAR !== '1') {
    await abrirPaginaDoLivro(mestre, 'Cena')
    await livroDoMestre(mestre).getByRole('checkbox', { name: 'O telhado abre só no que a ficha vê' }).click()
    await livroDoMestre(mestre).getByRole('checkbox', { name: 'Copas cobrem o chão' }).click()
  }

  for (const [quem, tela] of [['Ana', ana], ['Bia', bia]] as const) {
    for (const ponto of [NO_SALAO, NO_QUARTO]) await espera(tela, ponto, ehTelhado, `da rua, a ${quem} vê o telhado em ${ponto.x}`)
    await espera(tela, NA_COPA, ehFolha, `da rua, a ${quem} vê a copa fechada`)
  }

  await andar(ana, [RUA, { x: 6, y: 7 }, SALAO])
  await espera(ana, NO_SALAO, ehClaro, 'dentro, a Ana vê o piso do salão')
  await espera(ana, NO_QUARTO, ehTelhado, 'o quarto que ela não enxerga segue com telhado')
  await expect(tetosDeDentro(ana)).toHaveAttribute('data-tetos-de-dentro-count', '1')
  for (const ponto of [NO_SALAO, NO_QUARTO]) await espera(bia, ponto, ehTelhado, `na rua, a Bia continua vendo o telhado em ${ponto.x}`)
  await expect(tetosDeDentro(bia)).toHaveAttribute('data-tetos-de-dentro-count', '0')

  await andar(ana, [SALAO, { x: 6, y: 7 }, RUA])
  await andar(ana, [RUA, { x: 8, y: 10 }, DEBAIXO])
  await espera(ana, NA_COPA, ehClaro, 'debaixo da árvore, a copa abriu em volta da Ana')
  await espera(bia, NA_COPA, ehFolha, 'para a Bia a copa segue fechada')
})
