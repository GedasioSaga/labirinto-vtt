// A COR DA NÉVOA, DA FUMAÇA E DO PERIGO (0.6.41, docs/planos/imersao/C1-ATMOSFERA.md): o mestre escolhe a cor no painel do
// Clima e na sala com perigo, e a jogadora vê a mesma cor. SÓ cliques e arrastos (a LAN de mentira, helpers/lanDeMentira.ts).
//
// O QUE PROVA, pelo pixel das duas telas (a média de um recorte do chão, contra o mesmo recorte antes):
//   1. Névoa roxa no mapa inteiro: o chão puxa para o roxo no mestre e na jogadora; "Normal" devolve a cor de antes.
//   2. Duas pinceladas, uma roxa e uma verde: cada ponta fica da cor dela, sem uma tomar a outra.
//   3. Perigo de fumaça com cor na sala: a sala inteira fica rosa nas duas telas (na da jogadora, também além das 2 casas),
//      as manchas andam, o "Avançar" leva a cor para a sala seguinte, e a ficha escondida na fumaça continua escondida.
//   4. Gás roxo do clima por cima da fumaça rosa: o roxo aparece sobre o rosa.
//   5. Fumaça do clima com cor, verde: sobe da cena inteira.
//
// COMO RODAR: npx playwright test e2e/clima-com-cor.spec.ts --workers=1 --trace=off --reporter=line
// Fotos (só layout, dados inventados): CLIMA_PROVAS=<pasta fora do repositório>
import { expect, test, type Locator, type Page } from '@playwright/test'
import { ficha, torre } from '../src/lib/__fixtures__/hazardTower'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Prop } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { corNoChao, fotoEm, naTela, type Cor } from './helpers/corNaTela'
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

/** Um baú de uma casa, pelo centro. */
const bau = (id: string, x: number, y: number): Prop => ({ id, src: '', x: x - 25, y: y - 25, width: 50, height: 50, linkedMapPath: null, mobilia: 'bau' })

// A sala da Lara tem o que ela deveria reconhecer DENTRO do gás, até 2 casas: um baú a 1 casa, outro a 2, uma escada logo
// acima, a Nina ao lado e, andando, a porta da esquerda. O baú e o Vulto a 4 casas são o contrário: o gás os esconde.
function mapa(): MapData {
  const base = torre(
    {
      abertaBC: true,
      tokens: [
        ficha('lara', 750, 200, { name: LARA, color: '#e0c060' }),
        ficha('nina', 825, 150, { name: 'Nina', color: '#60c080' }),
        ficha('vulto', 950, 120, { name: 'Vulto', color: '#6080c0' }),
      ],
    },
    CHAVE_DO_MAPA,
  )
  return {
    ...base,
    name: AVENTURA,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 750, cy: 200, w: 1500, h: 400 }, op: 'add', modifiers: {} }],
    props: [bau('bau-a-1', 800, 235), bau('bau-a-2', 750, 300), bau('bau-a-4', 950, 225)],
    stairs: [{ id: 'escada', shape: 'straight', direction: 'up', segments: [{ x1: 750, y1: 155, x2: 750, y2: 75 }], stepWidth: 50 }],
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

/** Quanto a cor puxa para o roxo e o rosa (positivo) ou para o verde (negativo): vermelho e azul contra o verde. */
const puxaParaORoxo = ([r, g, b]: Cor): number => (r + b) / 2 - g

/** O mesmo, na média de três pontos da pincelada: a névoa anda, e num ponto só ela pode estar rala naquele instante. */
async function puxaNaPincelada(page: Page, x: number): Promise<number> {
  let soma = 0
  for (const y of [240, 300, 350]) soma += puxaParaORoxo(await corNoChao(page, x, y))
  return soma / 3
}

/** A cor de quatro pontos da sala, em fila: o gás que anda muda pelo menos um deles. */
async function manchas(page: Page): Promise<number[]> {
  const lidas: number[] = []
  for (const [x, y] of [[560, 80], [640, 330], [820, 340], [880, 60]] as const) lidas.push(...(await corNoChao(page, x, y)))
  return lidas
}

const foto = (page: Page, nome: string): Promise<void> => fotoEm(PROVAS, page, nome)

/** O gás anda: a mesma tela de 6 em 6 segundos (só com CLIMA_PROVAS), para ver se alguma hora ele fecha um círculo em volta da ficha. */
async function sequencia(page: Page, nome: string, vezes: number): Promise<void> {
  if (PROVAS === '') return
  for (let i = 1; i <= vezes; i += 1) {
    await foto(page, `${nome}-${i}`)
    if (i < vezes) await page.waitForTimeout(6000)
  }
}

/** A jogadora arrasta a própria ficha de um ponto do mapa a outro. */
async function andar(page: Page, de: { x: number; y: number }, para: { x: number; y: number }): Promise<void> {
  const a = await naTela(page, de.x, de.y)
  const b = await naTela(page, para.x, para.y)
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  for (let i = 1; i <= 10; i += 1) await page.mouse.move(a.x + ((b.x - a.x) * i) / 10, a.y + ((b.y - a.y) * i) / 10)
  await page.mouse.up()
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
  test.setTimeout(600_000)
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
  // A força de uso normal: as manchas aparecem e o chão se lê.
  await mestre.getByLabel('Intensidade', { exact: true }).nth(0).fill('50')
  await mestre.getByLabel('Densidade', { exact: true }).nth(0).fill('50')
  await mestre.waitForTimeout(ASSENTAR_MS)
  await foto(mestre, '1b-mestre-nevoa-roxa-na-metade')
  await foto(lara, '1b-jogadora-nevoa-roxa-na-metade')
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
    expect(await puxaNaPincelada(page, 595), `${quem}: a pincelada da esquerda deveria ser roxa`).toBeGreaterThan(antes + 8)
    expect(await puxaNaPincelada(page, 900), `${quem}: a pincelada da direita deveria ser verde`).toBeLessThan(antes - 8)
  }
  await mestre.getByRole('button', { name: /^Apagar/ }).last().click()
  // As duas encostadas: na beira, uma cor passa para a outra.
  await pincel.getByRole('radio', { name: 'Roxa' }).click()
  await pintar(mestre, { x: 600, y: 90 }, { x: 610, y: 330 })
  await pincel.getByRole('radio', { name: 'Verde' }).click()
  await pintar(mestre, { x: 690, y: 90 }, { x: 680, y: 330 })
  await mestre.waitForTimeout(ASSENTAR_MS)
  await foto(mestre, '2b-mestre-pinceladas-encostadas')
  await foto(lara, '2b-jogadora-pinceladas-encostadas')
  await mestre.getByRole('button', { name: /^Apagar/ }).last().click()

  const fichasDaLara = (): Promise<string | null> => lara.locator('[data-tokens-count]').first().getAttribute('data-tokens-count')
  expect(await fichasDaLara(), 'sem fumaça, a Lara vê a Nina e o Vulto').toBe('3')

  /** A Lara vai até a porta da esquerda e volta: a porta a 2 casas e a 1 casa, dentro do gás. */
  const naPorta = async (cor: string): Promise<void> => {
    if (PROVAS === '') return
    let aqui = { x: 750, y: 200 }
    for (const [x, casas] of [[600, 2], [550, 1]] as const) {
      await andar(lara, aqui, { x, y: 200 })
      aqui = { x, y: 200 }
      await lara.waitForTimeout(ASSENTAR_MS)
      await foto(lara, `3e-jogadora-${cor}-porta-a-${casas}`)
    }
    await andar(lara, aqui, { x: 750, y: 200 })
    await lara.waitForTimeout(ASSENTAR_MS)
  }

  // 3. O perigo da sala da Lara em rosa; "Avançar" leva a cor para a sala C, que a Lara vê pela porta aberta.
  await mestre.getByRole('button', { name: 'Selecionar', exact: true }).click()
  const naSala = await naTela(mestre, 640, 330)
  await mestre.mouse.click(naSala.x, naSala.y)
  // O chip "Perigo" da ficha da sala (Livro), não o botão Perigo da barra de ferramentas (poça e gás, 15/12).
  await mestre.locator('.gr-folha[data-pagina="ficha"]').getByRole('button', { name: 'Perigo', exact: true }).click()
  await mestre.getByRole('radiogroup', { name: 'Perigo na sala' }).getByRole('radio', { name: 'Fumaça' }).click()
  await cores(mestre, 'Cor do perigo').getByRole('radio', { name: 'Roxa' }).click()
  await mestre.getByRole('button', { name: 'Avançar um passo' }).click()
  await mestre.waitForTimeout(ASSENTAR_MS)
  await foto(mestre, '3-mestre-perigo-roxo')
  await sequencia(lara, '3-jogadora-perigo-roxo', 4)
  await naPorta('roxo')
  await cores(mestre, 'Cor do perigo').getByRole('radio', { name: 'Rosa' }).click()
  await mestre.waitForTimeout(ASSENTAR_MS)
  await foto(mestre, '3-mestre-perigo-rosa')
  await foto(lara, '3-jogadora-perigo-rosa')
  expect(puxaParaORoxo(await corNoChao(mestre, chao.x, chao.y)), 'o perigo do mestre deveria ser rosa').toBeGreaterThan(antesMestre + 8)
  expect(puxaParaORoxo(await corNoChao(mestre, 1250, 320)), 'a cor deveria andar com o perigo').toBeGreaterThan(antesMestre + 8)
  expect(puxaParaORoxo(await corNoChao(lara, 690, 200)), 'o perigo da jogadora deveria ser rosa').toBeGreaterThan(antesLara + 8)
  // Dentro da fumaça ela enxerga só 2 casas, mas o gás enche a sala que ela já conhece; o Vulto, a 4 casas, some.
  expect(puxaParaORoxo(await corNoChao(lara, 930, 320)), 'o gás deveria encher a sala da jogadora').toBeGreaterThan(antesLara + 5)
  expect(await fichasDaLara(), 'a Nina, a 2 casas, aparece; o Vulto, a 4, dentro da fumaça, continua escondido').toBe('2')
  const parado = await manchas(mestre)
  await mestre.waitForTimeout(6000)
  await foto(mestre, '3b-mestre-perigo-rosa-6s-depois')
  await sequencia(lara, '3b-jogadora-perigo-rosa', 3)
  const depois = await manchas(mestre)
  expect(Math.max(...depois.map((v, i) => Math.abs(v - (parado[i] ?? 0)))), 'as manchas do gás deveriam andar').toBeGreaterThan(1)
  // A ficha anda dentro da fumaça, até encostar na parede de baixo: o gás vai junto (ele sumia assim que ela saía do meio da sala).
  await andar(lara, { x: 750, y: 200 }, { x: 650, y: 250 })
  await lara.waitForTimeout(250)
  await foto(lara, '3c-jogadora-rosa-andando')
  await lara.waitForTimeout(ASSENTAR_MS)
  expect(puxaParaORoxo(await corNoChao(lara, 880, 320)), 'o gás deveria seguir na tela de quem anda dentro dele').toBeGreaterThan(antesLara + 5)
  await andar(lara, { x: 650, y: 250 }, { x: 650, y: 375 })
  await lara.waitForTimeout(ASSENTAR_MS)
  await foto(lara, '3d-jogadora-rosa-junto-da-parede')
  await andar(lara, { x: 650, y: 375 }, { x: 750, y: 200 })
  await lara.waitForTimeout(ASSENTAR_MS)

  await naPorta('rosa')
  // O vapor com cor, no lugar da fumaça.
  await mestre.getByRole('radiogroup', { name: 'Perigo na sala' }).getByRole('radio', { name: 'Vapor' }).click()
  await cores(mestre, 'Cor do perigo').getByRole('radio', { name: 'Verde' }).click()
  await mestre.waitForTimeout(ASSENTAR_MS)
  await foto(mestre, '3f-mestre-vapor-com-cor')
  await foto(lara, '3f-jogadora-vapor-com-cor')
  await mestre.getByRole('radiogroup', { name: 'Perigo na sala' }).getByRole('radio', { name: 'Fumaça' }).click()
  await mestre.waitForTimeout(ASSENTAR_MS)

  // 4. O gás roxo do clima por cima da fumaça rosa, que é a cena do mapa novo.
  await mestre.getByRole('button', { name: 'Clima', exact: true }).click()
  await mestre.getByRole('radiogroup', { name: 'Efeito do clima' }).getByRole('radio', { name: /^Fumaça/ }).click()
  await mestre.getByText('Fumaça no mapa inteiro').click()
  await cores(mestre, 'Cor').getByRole('radio', { name: 'Roxa' }).click()
  await mestre.waitForTimeout(2 * ASSENTAR_MS)
  await foto(mestre, '4-mestre-gas-roxo-e-fumaca-rosa')
  await sequencia(lara, '4-jogadora-gas-roxo-e-fumaca-rosa', 2)
  if (PROVAS !== '') {
    const forca = mestre.getByLabel('Intensidade', { exact: true }).nth(0)
    const antes = await forca.inputValue()
    for (const valor of ['75', '100']) {
      await forca.fill(valor)
      await mestre.waitForTimeout(2 * ASSENTAR_MS)
      await foto(mestre, `4b-mestre-gas-roxo-em-${valor}`)
      await foto(lara, `4b-jogadora-gas-roxo-em-${valor}`)
    }
    await forca.fill(antes)
  }

  // 5. Sem o perigo, a fumaça do clima em verde, na cena inteira.
  await mestre.getByRole('button', { name: 'Selecionar', exact: true }).click()
  await mestre.mouse.click(naSala.x, naSala.y)
  await mestre.getByRole('radiogroup', { name: 'Perigo na sala' }).getByRole('radio', { name: 'Nenhum' }).click()
  await mestre.getByRole('button', { name: 'Clima', exact: true }).click()
  await mestre.getByRole('radiogroup', { name: 'Efeito do clima' }).getByRole('radio', { name: /^Fumaça/ }).click()
  await cores(mestre, 'Cor').getByRole('radio', { name: 'Verde' }).click()
  await mestre.waitForTimeout(2 * ASSENTAR_MS)
  await foto(mestre, '5-mestre-fumaca-verde')
  await foto(lara, '5-jogadora-fumaca-verde')
  await mestre.getByLabel('Intensidade', { exact: true }).nth(0).fill('100')
  await mestre.waitForTimeout(2 * ASSENTAR_MS)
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
