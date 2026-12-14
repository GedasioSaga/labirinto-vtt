// A COR DA NÉVOA, DA FUMAÇA E DO PERIGO (0.6.41, docs/planos/imersao/C1-ATMOSFERA.md): o mestre escolhe a cor no painel do
// Clima e na sala com perigo, e a jogadora vê a mesma cor. SÓ cliques e arrastos (a LAN de mentira, helpers/lanDeMentira.ts).
//
// O QUE PROVA, pelo pixel das duas telas (a média de um recorte do chão, contra o mesmo recorte antes):
//   1. Névoa roxa no mapa inteiro: o chão puxa para o roxo no mestre e na jogadora; "Normal" devolve a cor de antes.
//   2. Duas pinceladas, uma roxa e uma verde: cada ponta fica da cor dela, sem uma tomar a outra.
//   3. Perigo de fumaça com cor na sala: a sala da jogadora fica rosa, e o "Avançar" leva a cor para a sala seguinte.
//   4. Fumaça do clima com cor: sobe da cena inteira.
//
// COMO RODAR: npx playwright test e2e/clima-com-cor.spec.ts --workers=1 --trace=off --reporter=line
// Fotos (só layout, dados inventados): CLIMA_PROVAS=<pasta fora do repositório>
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { ficha, torre } from '../src/lib/__fixtures__/hazardTower'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'CLIMA1'
const LARA = 'Lara'
const AVENTURA = 'TESTE-CLAUDE Clima com cor'
const ID_CENA = 'scene_clima_cor'
const CHAVE_DO_MAPA = 'map_clima_cor'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const TELA = { width: 1366, height: 768 }
const ESPERA = 10_000
const PROVAS = process.env.CLIMA_PROVAS ?? ''
/** A névoa aparece em 0,9 s e sai em 0,3 s; o recorte leva um tempo até a jogadora. */
const ASSENTAR_MS = 2500

type Cor = [number, number, number]

function mapa(): MapData {
  const base = torre({ abertaBC: true, tokens: [ficha('lara', 750, 200, { name: LARA, color: '#e0c060' })] }, CHAVE_DO_MAPA)
  return {
    ...base,
    name: AVENTURA,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 750, cy: 200, w: 1500, h: 400 }, op: 'add', modifiers: {} }],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_clima_cor', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O ponto da tela de um ponto do mapa (em px do mapa), pela câmera que o mapa publica. */
async function naTela(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  const canvas = page.locator('canvas[data-camera]').first()
  await expect(canvas).toHaveAttribute('data-camera', /\d/)
  const [cx, cy, escala] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null || cx === undefined || cy === undefined || escala === undefined) throw new Error('sem mapa na tela')
  return { x: caixa.x + cx + x * escala, y: caixa.y + cy + y * escala }
}

/** A cor média de um quadrado de 40 px da tela em volta do ponto do mapa. */
async function corNoChao(page: Page, x: number, y: number): Promise<Cor> {
  const meio = await naTela(page, x, y)
  const png = await page.screenshot({ clip: { x: meio.x - 20, y: meio.y - 20, width: 40, height: 40 } })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const tela = document.createElement('canvas')
    tela.width = img.width
    tela.height = img.height
    const g = tela.getContext('2d')
    if (g === null) throw new Error('sem canvas 2d')
    g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, tela.width, tela.height).data
    const soma: [number, number, number] = [0, 0, 0]
    for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c += 1) soma[c] += d[i + c] ?? 0
    const n = d.length / 4
    return [soma[0] / n, soma[1] / n, soma[2] / n] as [number, number, number]
  }, png.toString('base64'))
}

/** Quanto a cor puxa para o roxo e o rosa (positivo) ou para o verde (negativo): vermelho e azul contra o verde. */
const puxaParaORoxo = ([r, g, b]: Cor): number => (r + b) / 2 - g

async function foto(page: Page, nome: string): Promise<void> {
  if (PROVAS === '') return
  mkdirSync(PROVAS, { recursive: true })
  await page.screenshot({ path: path.join(PROVAS, `${nome}.png`) })
}

const cores = (page: Page, rotulo: string): Locator => page.getByRole('radiogroup', { name: rotulo, exact: true })

/** Leva o controle (o `indice`-ésimo com esse nome) até o fim pelo teclado. */
async function noMaximo(page: Page, rotulo: string, indice: number): Promise<void> {
  await page.getByLabel(rotulo, { exact: true }).nth(indice).focus()
  await page.keyboard.press('End')
}

async function pintar(page: Page, de: { x: number; y: number }, para: { x: number; y: number }): Promise<void> {
  const a = await naTela(page, de.x, de.y)
  const b = await naTela(page, para.x, para.y)
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  for (let i = 1; i <= 12; i += 1) await page.mouse.move(a.x + ((b.x - a.x) * i) / 12, a.y + ((b.y - a.y) * i) / 12)
  await page.mouse.up()
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a névoa, o pincel, o perigo e a fumaça com cor aparecem iguais no mestre e na jogadora', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const lara = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-lara', nome: LARA, viewport: TELA, espera: ESPERA })
  lara.setDefaultTimeout(15_000)
  await mestreAtribui(mestre, LARA, LARA)
  await esconderColunaDireita(mestre)
  await expect(lara.locator('canvas[data-camera]').first()).toHaveAttribute('data-camera', /\d/)

  // O chão da sala do meio, longe da ficha e das portas.
  const chao = { x: 600, y: 320 }
  await mestre.waitForTimeout(ASSENTAR_MS)
  const antesMestre = puxaParaORoxo(await corNoChao(mestre, chao.x, chao.y))
  const antesLara = puxaParaORoxo(await corNoChao(lara, chao.x, chao.y))

  // 1. Névoa roxa no mapa inteiro, nas duas telas; "Normal" devolve.
  await mestre.getByRole('button', { name: 'Clima', exact: true }).click()
  await mestre.getByText('Neblina no mapa inteiro').click()
  await noMaximo(mestre, 'Intensidade', 0)
  await noMaximo(mestre, 'Densidade', 0)
  await cores(mestre, 'Cor').getByRole('radio', { name: 'Roxa' }).click()
  await mestre.waitForTimeout(ASSENTAR_MS)
  await foto(mestre, '1-mestre-nevoa-roxa')
  await foto(lara, '1-jogadora-nevoa-roxa')
  expect(puxaParaORoxo(await corNoChao(mestre, chao.x, chao.y)), 'a névoa do mestre deveria ser roxa').toBeGreaterThan(antesMestre + 12)
  expect(puxaParaORoxo(await corNoChao(lara, chao.x, chao.y)), 'a névoa da jogadora deveria ser roxa').toBeGreaterThan(antesLara + 12)
  await cores(mestre, 'Cor').getByRole('radio', { name: 'Normal' }).click()
  await mestre.waitForTimeout(ASSENTAR_MS)
  expect(Math.abs(puxaParaORoxo(await corNoChao(lara, chao.x, chao.y)) - antesLara), '"Normal" deveria tirar o roxo').toBeLessThan(8)
  await mestre.getByText('Neblina no mapa inteiro').click()

  // 2. Duas pinceladas na mesma sala: roxa à esquerda, verde à direita.
  const pincel = cores(mestre, 'Cor do pincel')
  await noMaximo(mestre, 'Intensidade', 1)
  await noMaximo(mestre, 'Densidade', 1)
  await pincel.getByRole('radio', { name: 'Roxa' }).click()
  await pintar(mestre, { x: 580, y: 80 }, { x: 600, y: 340 })
  await pincel.getByRole('radio', { name: 'Verde' }).click()
  await pintar(mestre, { x: 900, y: 80 }, { x: 900, y: 340 })
  await mestre.waitForTimeout(ASSENTAR_MS)
  await foto(mestre, '2-mestre-pincel-roxo-e-verde')
  await foto(lara, '2-jogadora-pincel-roxo-e-verde')
  for (const [quem, page, antes] of [['mestre', mestre, antesMestre], ['jogadora', lara, antesLara]] as const) {
    expect(puxaParaORoxo(await corNoChao(page, 595, 300)), `${quem}: a pincelada da esquerda deveria ser roxa`).toBeGreaterThan(antes + 8)
    expect(puxaParaORoxo(await corNoChao(page, 900, 300)), `${quem}: a pincelada da direita deveria ser verde`).toBeLessThan(antes - 8)
  }
  await mestre.getByRole('button', { name: /^Apagar/ }).last().click()

  // 3. O perigo da sala da Lara em rosa; "Avançar" leva a cor para a sala C, que a Lara vê pela porta aberta.
  await mestre.getByRole('button', { name: 'Selecionar', exact: true }).click()
  const naSala = await naTela(mestre, 640, 330)
  await mestre.mouse.click(naSala.x, naSala.y)
  await mestre.getByRole('button', { name: 'Perigo', exact: true }).click()
  await mestre.getByRole('radiogroup', { name: 'Perigo na sala' }).getByRole('radio', { name: 'Fumaça' }).click()
  await cores(mestre, 'Cor do perigo').getByRole('radio', { name: 'Rosa' }).click()
  await mestre.getByRole('button', { name: 'Avançar um passo' }).click()
  await mestre.waitForTimeout(ASSENTAR_MS)
  await foto(mestre, '3-mestre-perigo-rosa')
  await foto(lara, '3-jogadora-perigo-rosa')
  expect(puxaParaORoxo(await corNoChao(mestre, chao.x, chao.y)), 'o perigo do mestre deveria ser rosa').toBeGreaterThan(antesMestre + 8)
  expect(puxaParaORoxo(await corNoChao(mestre, 1250, 320)), 'a cor deveria andar com o perigo').toBeGreaterThan(antesMestre + 8)
  // Dentro da fumaça ela enxerga só 2 casas: o chão ao lado da ficha.
  expect(puxaParaORoxo(await corNoChao(lara, 690, 200)), 'o perigo da jogadora deveria ser rosa').toBeGreaterThan(antesLara + 8)

  // 4. A fumaça do clima em verde, na cena inteira.
  await mestre.getByRole('radiogroup', { name: 'Perigo na sala' }).getByRole('radio', { name: 'Nenhum' }).click()
  await mestre.getByRole('button', { name: 'Clima', exact: true }).click()
  await mestre.getByRole('radiogroup', { name: 'Efeito do clima' }).getByRole('radio', { name: /^Fumaça/ }).click()
  await mestre.getByText('Fumaça no mapa inteiro').click()
  await cores(mestre, 'Cor').getByRole('radio', { name: 'Verde' }).click()
  await mestre.waitForTimeout(2 * ASSENTAR_MS)
  await foto(mestre, '4-mestre-fumaca-verde')
  await foto(lara, '4-jogadora-fumaca-verde')
  // Os novelos andam: a média de quatro cantos da sala da Lara, em dois instantes.
  for (const [quem, page, antes] of [['mestre', mestre, antesMestre], ['jogadora', lara, antesLara]] as const) {
    let soma = 0
    for (let vez = 0; vez < 2; vez += 1) {
      for (const [x, y] of [[600, 320], [900, 320], [600, 110], [900, 110]] as const) soma += puxaParaORoxo(await corNoChao(page, x, y)) / 8
      await page.waitForTimeout(1500)
    }
    expect(soma, quem + ': o gás deveria ser verde').toBeLessThan(antes - 4)
  }
})
