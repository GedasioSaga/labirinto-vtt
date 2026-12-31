// AS REGRAS DA CASA (31/12/2026): só cliques e teclas. O mestre liga o fiado, a encomenda, a amizade, o caixa, o leilão e a disputa; a primeira
// jogadora leva fiado, encomenda, paga o sinal e a conta e fica na loja olhando a última peça; a segunda quer a mesma e a leva no lance, sai da
// loja e dá um lance no leilão; a terceira entra na mesa com o leilão correndo, cobre e leva.
//
// O QUE PROVA: as moedas das duas bolsas mais as do caixa são as mesmas do começo ao fim; a peça vai para uma mochila só; o caixa e o teto de
// quem o mestre pôs no leilão não passam pelo fio; sair da loja não deixa endereço de som quebrado; a última em disputa não se paga pela etiqueta.
// No máximo duas páginas abertas por vez: a rede de mentira não conta ao mestre que uma se fechou, e quem estava na loja continua nela.
//
// COMO RODAR: npx playwright test e2e/task-jornada-loja-casa.spec.ts --workers=1 --trace=off --reporter=line
// Fotos (só layout, dados inventados): LOJA_PROVAS=<pasta fora do repositório>
import { expect, test, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CHAVE = 'TESTE-CLAUDE Loja com regras da casa'
const LARA = 'Lara'
const BIA = 'Bia'
const NINA = 'Nina'
const TELA = { width: 1920, height: 1080 }
const PROVAS = process.env.LOJA_PROVAS ?? ''
const GRADE = 50
const PONTO = { x: 475, y: 325 }
const BOLSA = 300
/** Números que não aparecem em mais nada: se um deles passar pelo fio, foi o segredo que passou. */
const CAIXA = 613
const TETO = 137
const PRECO_DA_CORDA = 45
const PRECO_DO_LAMPIAO = 60

const ficha = (id: string, name: string, x: number, y = 325): Token => ({ id, characterId: null, name, x, y, size: 1, image: null, color: '#e0c060', moedas: BOLSA })

function disco(): Record<string, string> {
  const pasta = `C:/appdata/maps/${CHAVE}`
  const [w, h] = [20 * GRADE, 12 * GRADE]
  const mapa: MapData = {
    ...createEmptyMap(CHAVE, CHAVE, 20, 12, GRADE),
    externa: true,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: w / 2, cy: h / 2, w, h }, op: 'add', modifiers: {} }],
    tokens: [ficha('lara', LARA, 425), ficha('bia', BIA, 525), ficha('nina', NINA, 475, 375)],
    pins: [{
      id: 'banca', x: PONTO.x, y: PONTO.y, kind: 'exclamacao', nome: 'Armazém do porto', description: 'Cheira a corda nova.', image: null, vitrine: { cenario: 'taverna' },
      loja: [{ id: 'corda', nome: 'Corda de seda', preco: String(PRECO_DA_CORDA), estoque: 4 }, { id: 'elmo', nome: 'Elmo do almirante', preco: '180', estoque: 1 }, { id: 'lampiao', nome: 'Lampião', preco: String(PRECO_DO_LAMPIAO), estoque: 1 }],
    }],
  }
  return {
    [`${pasta}/map.json`]: serializeMap(mapa),
    [`${pasta}/adventure.json`]: JSON.stringify({ version: 1, id: 'adv_casa', name: CHAVE, startSceneId: 'cena', scenes: [{ id: 'cena', name: CHAVE, file: 'map.json' }], personagens: [] }),
  }
}

interface NoMapa {
  bolsas: number[]
  mochilas: string[][]
  caixa: number | null
  deve: number
  elmos: number
}
/** O mapa do mestre só é LIDO. */
const noMapa = (mestre: Page): Promise<NoMapa> =>
  mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const { tokens, pins } = mapas.useMapStore.getState().map
    const livro = pins[0].vitrine?.livro
    return {
      bolsas: tokens.map((t) => t.moedas ?? 0), mochilas: tokens.map((t) => (t.mochila ?? []).map((i) => i.nome)), caixa: livro?.caixa?.tem ?? null,
      deve: (livro?.contas ?? []).flatMap((c) => c.fiados ?? []).reduce((soma, f) => soma + f.valor, 0), elmos: pins[0].loja?.find((i) => i.id === 'elmo')?.estoque ?? -1,
    }
  })
const foto = async (page: Page, nome: string): Promise<void> => {
  if (PROVAS !== '') await page.screenshot({ path: `${PROVAS}/${nome}.jpg`, type: 'jpeg', quality: 80 })
}
const pintou = (loja: Locator): Promise<void> =>
  expect.poll(() => loja.locator('.nicho canvas').evaluateAll((fotos) => fotos.length > 0 && fotos.every((c) => c instanceof HTMLCanvasElement && (c.width !== 300 || c.height !== 150))), { timeout: 30_000 }).toBe(true)

/** Guarda tudo o que o mestre manda a uma jogadora. */
function escutar(rede: RedeDeMentira, clientId: string): string[] {
  const recebido: string[] = []
  const envio = rede.sockets.get(clientId)
  if (envio === undefined) throw new Error('sem o fio da jogadora')
  const mandar = envio.send.bind(envio)
  envio.send = (texto) => {
    recebido.push(String(texto))
    mandar(texto)
  }
  return recebido
}

async function entraNaLoja(ela: Page): Promise<Locator> {
  await ela.getByRole('button', { name: 'Fechar painel' }).click()
  const noDela = await naTela(ela, PONTO.x, PONTO.y)
  await ela.mouse.click(noDela.x, noDela.y)
  await ela.getByRole('dialog', { name: 'Armazém do porto' }).getByRole('button', { name: 'Fechar' }).click()
  await ela.getByRole('button', { name: 'Entrar na loja' }).click()
  const vitrine = ela.locator('.loja-dela').first()
  await expect(vitrine.locator('.nicho')).toHaveCount(3, { timeout: 60_000 })
  await pintou(vitrine)
  return vitrine
}
const olhaDePerto = (vitrine: Locator, nome: string): Promise<void> => vitrine.locator('.nicho', { hasText: nome }).locator('.peca').click()

async function mestreAbreALoja(mestre: Page): Promise<Locator> {
  await pickTool(mestre, 'Selecionar')
  const noPonto = await naTela(mestre, PONTO.x, PONTO.y)
  await mestre.mouse.click(noPonto.x, noPonto.y)
  const secao = mestre.getByRole('button', { name: /^Loja com preços/ })
  if ((await secao.getAttribute('aria-expanded')) !== 'true') await secao.click()
  await mestre.getByRole('button', { name: 'Abrir a vitrine' }).click()
  const loja = mestre.getByRole('dialog', { name: /^Loja: Armazém do porto/ })
  await expect(loja.locator('.nicho')).toHaveCount(3, { timeout: 60_000 })
  return loja
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre liga as regras da casa; uma leva fiado e encomenda; a outra disputa a última com ela e dá um lance no leilão; a que chega no meio cobre e leva', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(600_000)
  mestre.setDefaultTimeout(30_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: CHAVE, codigo: 'CASA01', guardaAsGravacoes: true })
  const lara = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-lara', nome: LARA, viewport: TELA, espera: 180_000 })
  lara.setDefaultTimeout(30_000)
  await mestreAtribui(mestre, LARA, LARA)
  const paraLara = escutar(rede, 'c-lara')

  // 1. O mestre liga as regras, todas no mesmo lugar, e muda o caixa.
  let loja = await mestreAbreALoja(mestre)
  await loja.getByRole('tab', { name: 'Regras da casa' }).click()
  for (const regra of [/^O caixa da loja acaba/, /^Amizade/, /^Fiado/, /^Encomenda/, /^Leilão/]) {
    const chave = loja.getByRole('switch', { name: regra })
    await expect(chave, 'toda regra da casa nasce desligada').toHaveAttribute('aria-checked', 'false')
    await chave.click()
    await expect(chave).toHaveAttribute('aria-checked', 'true')
  }
  const cheio = loja.getByLabel('Caixa cheio', { exact: true })
  await cheio.fill(String(CAIXA))
  await cheio.press('Enter')
  await pintou(loja)
  await loja.getByRole('switch', { name: /^Fiado/ }).scrollIntoViewIfNeeded()
  await foto(mestre, '1-mestre-regras-da-casa')

  // 2. A primeira entra, lê a amizade dela, leva a corda fiado e encomenda uma coisa que não está na vitrine.
  const vitrine = await entraNaLoja(lara)
  await expect(vitrine.getByText('Aqui você é: Estranho')).toBeVisible()
  await olhaDePerto(vitrine, 'Corda de seda')
  await vitrine.getByRole('button', { name: 'Pôr na bandeja' }).click()
  await expect(vitrine.getByRole('button', { name: 'Pendurar a conta' })).toBeEnabled()
  await foto(lara, '2-jogadora-vitrine-amizade-e-fiado')
  await vitrine.getByRole('button', { name: 'Pendurar a conta' }).click()
  await expect.poll(async () => (await noMapa(mestre)).mochilas[0], { timeout: 20_000 }).toEqual(['Corda de seda'])
  expect(await noMapa(mestre)).toMatchObject({ bolsas: [BOLSA, BOLSA, BOLSA], deve: PRECO_DA_CORDA })
  await vitrine.getByRole('button', { name: /^Caderno/ }).click()
  const caderno = vitrine.getByRole('dialog', { name: 'Caderno da loja' })
  await expect(caderno.getByText('Você deve 45. Vence em 7 dias.')).toBeVisible()
  await caderno.getByLabel('O que você procura', { exact: true }).fill('Um sino rachado')
  await caderno.getByRole('button', { name: 'Encomendar' }).click()
  await expect(caderno.getByText('A loja ainda vai responder.')).toBeVisible()

  // 3. O mestre responde com o preço, o sinal e o prazo; ela paga o sinal e a conta.
  await loja.getByRole('tab', { name: 'Pessoas' }).click()
  const pedido = loja.getByRole('article', { name: `Encomenda de ${LARA}` })
  await pedido.getByLabel('A coisa', { exact: true }).fill('Sino rachado')
  await pedido.getByLabel('Preço', { exact: true }).fill('60')
  await foto(mestre, '3-mestre-encomenda-e-contas')
  await pedido.getByRole('button', { name: 'Aceitar assim' }).click()
  await expect(caderno.getByText('Sai por 60. Chega em 3 dias.')).toBeVisible()
  await expect(caderno.getByText('Sino rachado'), 'ela lê o nome da coisa escrita à mão').toBeVisible()
  await foto(lara, '4-jogadora-caderno-encomenda')
  await caderno.getByRole('button', { name: 'Pagar o sinal de 30' }).click()
  await expect(caderno.getByText('Chega em 3 dias.')).toBeVisible()
  await caderno.getByRole('button', { name: 'Pagar tudo' }).click()
  await expect(caderno.getByText('Você não deve nada aqui.')).toBeVisible()
  const comUma = BOLSA - 30 - PRECO_DA_CORDA
  await expect.poll(() => noMapa(mestre)).toMatchObject({ bolsas: [comUma, BOLSA, BOLSA], deve: 0, caixa: CAIXA + 30 + PRECO_DA_CORDA })
  await caderno.getByRole('button', { name: 'Fechar o caderno' }).click()

  // 4. A primeira fica olhando o último lampião. A outra também o quer: a etiqueta não o leva, só o lance.
  await olhaDePerto(vitrine, 'Lampião')
  await expect(vitrine.getByRole('dialog', { name: 'Olhando de perto: Lampião' })).toBeVisible()
  await loja.getByRole('tab', { name: 'Regras da casa' }).click()
  await loja.getByRole('switch', { name: /^Disputa pela última/ }).click()
  await loja.getByRole('radio', { name: 'Quem der mais' }).click()
  // Tempo de sobra: é o mestre quem bate o martelo aqui.
  await loja.getByRole('slider', { name: 'Segundos sem lance até bater' }).fill('120')
  await loja.getByRole('button', { name: 'Fechar a loja' }).click()
  await fecharAsJogadoras()
  const nina = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-nina', nome: NINA, viewport: TELA, espera: 180_000 })
  nina.setDefaultTimeout(30_000)
  const quebrados: string[] = []
  nina.on('requestfailed', (pedido) => {
    if (pedido.url().startsWith('blob:')) quebrados.push(pedido.url())
  })
  await mestreAtribui(mestre, NINA, NINA)
  const paraNina = escutar(rede, 'c-nina')
  const daNina = await entraNaLoja(nina)
  await olhaDePerto(daNina, 'Lampião')
  await expect(daNina.getByText('Alguém mais está olhando. É a última.')).toBeVisible()
  await foto(nina, '9-jogadora-alguem-mais-quer')
  await daNina.getByRole('button', { name: 'Pôr na bandeja' }).click()
  await expect(daNina.getByRole('button', { name: /^Pagar/ })).toBeDisabled()
  await expect(daNina.getByRole('button', { name: 'Pendurar a conta' })).toBeDisabled()
  await foto(nina, '10-jogadora-so-no-lance')
  await daNina.getByRole('button', { name: 'Disputar no lance' }).click()
  const disputa = nina.getByRole('dialog', { name: 'Disputa: Lampião' })
  await expect(disputa.getByRole('button', { name: 'O maior lance é seu' })).toBeVisible()
  await expect(disputa.locator('.plaquinha', { hasText: NINA })).toBeVisible()
  await foto(nina, '11-jogadora-disputa')
  loja = await mestreAbreALoja(mestre)
  const naDisputa = loja.getByRole('article', { name: 'Disputa pela última' })
  await expect(naDisputa.getByText(new RegExp(`^${NINA} na frente`))).toBeVisible()
  await pintou(loja)
  await foto(mestre, '12-mestre-disputa')
  await naDisputa.getByRole('button', { name: 'Bater agora' }).click()
  await disputa.getByRole('button', { name: 'Guardar na mochila' }).click()
  await expect.poll(() => noMapa(mestre)).toMatchObject({ bolsas: [comUma, BOLSA, BOLSA - PRECO_DO_LAMPIAO], mochilas: [['Corda de seda'], [], ['Lampião']], caixa: CAIXA + 30 + PRECO_DA_CORDA + PRECO_DO_LAMPIAO })
  await daNina.getByRole('button', { name: 'Sair', exact: true }).click()
  await expect(daNina).toHaveCount(0)

  // 5. O leilão: ela já está no mapa, e a peça aparece por cima. Dá o primeiro lance, recolhe e volta.
  await loja.locator('.nicho', { hasText: 'Elmo do almirante' }).locator('.peca').click()
  await loja.getByRole('tab', { name: 'Coisa' }).click()
  await loja.getByText('Pôr em leilão', { exact: true }).click()
  await loja.getByLabel('Começa em', { exact: true }).fill('100')
  await loja.getByLabel('Segundos', { exact: true }).fill('120')
  await loja.getByRole('button', { name: 'Alguém de fora também quer' }).click()
  await loja.getByLabel('Quem também dá lance', { exact: true }).fill('Um colecionador')
  await loja.getByLabel('Vai até', { exact: true }).fill(String(TETO))
  await loja.getByRole('button', { name: 'Começar o leilão' }).click()
  const leilaoDela = nina.getByRole('dialog', { name: 'Leilão: Elmo do almirante' })
  await expect(leilaoDela).toBeVisible({ timeout: 30_000 })
  await leilaoDela.getByRole('button', { name: /^Dar lance de/ }).click()
  await expect(leilaoDela.locator('.plaquinha', { hasText: NINA })).toBeVisible()
  await foto(nina, '5-jogadora-leilao')
  await leilaoDela.getByRole('button', { name: 'Recolher' }).click()
  await expect(leilaoDela).toHaveCount(0)
  await nina.getByRole('button', { name: /^Elmo do almirante/ }).click()
  await expect(leilaoDela).toBeVisible()
  expect(quebrados, 'nenhum som foi solto antes de acabar').toEqual([])
  await fecharAsJogadoras()

  // 6. A outra chega no meio: vê o lance da outra, cobre com folga, e o mestre bate o martelo.
  await loja.getByRole('button', { name: 'Fechar a loja' }).click()
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: 180_000 })
  bia.setDefaultTimeout(30_000)
  const paraBia = escutar(rede, 'c-bia')
  await mestreAtribui(mestre, BIA, BIA)
  const leilaoDaBia = bia.getByRole('dialog', { name: 'Leilão: Elmo do almirante' })
  await expect(leilaoDaBia.locator('.plaquinha', { hasText: NINA })).toBeVisible({ timeout: 60_000 })
  await leilaoDaBia.getByRole('button', { name: '+25' }).click()
  await leilaoDaBia.getByRole('button', { name: /^Dar lance de/ }).click()
  await expect(leilaoDaBia.getByRole('button', { name: 'O maior lance é seu' })).toBeVisible()
  await foto(bia, '6-jogadora-leilao-na-frente')
  loja = await mestreAbreALoja(mestre)
  const noAr = loja.getByRole('article', { name: 'Leilão' })
  await expect(noAr.getByText(new RegExp(`^${BIA} na frente`))).toBeVisible()
  await pintou(loja)
  await foto(mestre, '7-mestre-leilao')
  await noAr.getByRole('button', { name: 'Bater agora' }).click()
  await expect(leilaoDaBia.getByText('É seu!')).toBeVisible()
  await foto(bia, '8-jogadora-levou')
  await leilaoDaBia.getByRole('button', { name: 'Guardar na mochila' }).click()
  await expect(leilaoDaBia).toHaveCount(0)

  // 7. A conta: a peça foi para uma mochila só, e nenhuma moeda nasceu nem sumiu.
  const fim = await noMapa(mestre)
  expect(fim).toMatchObject({ mochilas: [['Corda de seda'], ['Elmo do almirante'], ['Lampião']], elmos: 0, deve: 0 })
  expect(fim.bolsas[1]).toBeLessThanOrEqual(BOLSA - 100)
  expect(fim.bolsas.reduce((soma, bolsa) => soma + bolsa, fim.caixa ?? 0)).toBe(BOLSA * 3 + CAIXA)

  // 8. O segredo não passou pelo fio.
  for (const recebido of [paraLara, paraNina, paraBia]) {
    const daLoja = recebido.filter((x) => x.includes('"type":"loja.'))
    expect(daLoja.length).toBeGreaterThan(0)
    expect(daLoja.filter((x) => new RegExp(`:(${CAIXA}|${TETO})[,}]|"teto"|"livro"|"casa"|"limite"`).test(x))).toEqual([])
  }
})
