// O CAÇA-NÍQUEL JOGADO (26/12/2026, docs/planos/cassino-2026-12-26.md, K1): o mestre põe duas máquinas, liga as fichas às moedas
// e chama a sala; Lara recusa e Bia aceita; Lara compra fichas e PUXA a alavanca da outra máquina; Bia cai no meio do giro e
// volta. SÓ cliques, arrastos e teclas (a LAN de mentira); o mapa do mestre só é LIDO.
//
// O QUE PROVA:
//   1. A máquina posta no mapa já joga, sem ligar mais nada, e o convite pode ser recusado.
//   2. A alavanca arrastada até embaixo gira; largada no meio do caminho, não.
//   3. Fichas e moedas fecham: o que cada uma tem agora é o que tinha, menos as apostas, mais os prêmios que a tela mostrou.
//   4. Quem cai com os rolos no ar volta à mesma máquina, com o mesmo giro, cobrado uma vez só.
//   5. A máquina da Bia aparece acesa no mapa da Lara, e o nível e a vantagem da casa não aparecem para nenhuma das duas.
//
// COMO RODAR: npx playwright test e2e/cassino-maquina-jornada.spec.ts --workers=1 --trace=off --reporter=line
// Fotos (só layout, dados inventados): CASSINO_PROVAS=<pasta fora do repositório>
import { expect, test, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { CASSINO_COM_JOGO } from '../src/regras/cassino/chave'
import type { MapData, Token } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CHAVE = 'TESTE-CLAUDE Noite de Sorte'
const TELA = { width: 1366, height: 768 }
const PROVAS = process.env.CASSINO_PROVAS ?? ''
const GRADE = 50
const CASAS = { largura: 20, altura: 12 }
const ANTIGO = { x: 375, y: 225 }
const MODERNO = { x: 675, y: 225 }
const MOEDAS = 20
/** A cotação de fábrica: uma moeda, dez fichas. */
const COTACAO = 10
/** O giro inteiro, com o suspense do último rolo e os giros grátis fora. */
const GIRO_MS = 12_000

const ficha = (nome: string, x: number, color: string): Token => ({ id: nome.toLowerCase(), characterId: null, name: nome, x, y: 275, size: 1, image: null, color, moedas: MOEDAS })

function disco(): Record<string, string> {
  const pasta = `C:/appdata/maps/${CHAVE}`
  const w = CASAS.largura * GRADE
  const h = CASAS.altura * GRADE
  const mapa: MapData = {
    ...createEmptyMap(CHAVE, CHAVE, CASAS.largura, CASAS.altura, GRADE),
    externa: true,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: w / 2, cy: h / 2, w, h }, op: 'add', modifiers: {} }],
    tokens: [ficha('Lara', ANTIGO.x, '#e0c060'), ficha('Bia', MODERNO.x, '#c07ae0')],
  }
  const aventura = { version: 1, id: 'adv_sorte', name: CHAVE, startSceneId: 'cena', scenes: [{ id: 'cena', name: CHAVE, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${pasta}/map.json`]: serializeMap(mapa),
    [`${pasta}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Fichas e moedas de cada uma, lidas do mapa do mestre, em fichas. */
async function riqueza(mestre: Page): Promise<Record<string, number>> {
  return mestre.evaluate(async (cotacao) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const { cassino, tokens } = mapas.useMapStore.getState().map
    return Object.fromEntries(tokens.map((t) => [t.id, (cassino?.contas?.find((conta) => conta.de === t.id)?.compradas ?? 0) + (t.moedas ?? 0) * cotacao]))
  }, COTACAO)
}

async function clicar(page: Page, ponto: { x: number; y: number }): Promise<void> {
  const onde = await naTela(page, ponto.x, ponto.y)
  await page.mouse.click(onde.x, onde.y)
}

async function porNoMapa(mestre: Page, nome: string, ponto: { x: number; y: number }): Promise<void> {
  await pickTool(mestre, 'Objetos')
  await mestre.getByLabel('Procurar objeto').fill(nome)
  await mestre.getByRole('radio', { name: new RegExp(`^${nome}`) }).first().click()
  await clicar(mestre, ponto)
  await pickTool(mestre, 'Selecionar')
}

const maquina = (page: Page, nome: string) => page.getByRole('dialog', { name: nome, exact: true })
const saldoDe = async (page: Page, nome: string): Promise<number> => Number((await maquina(page, nome).locator('.cas-saldo strong').innerText()).replaceAll('.', ''))

/** Compra as moedas todas, na própria máquina: nesta cena não há balcão. */
async function comprarTudo(page: Page, nome: string): Promise<void> {
  const tela = maquina(page, nome)
  await tela.getByRole('button', { name: 'Trocar fichas' }).click()
  await tela.getByRole('button', { name: 'Todas' }).first().click()
  await tela.getByRole('button', { name: `Comprar ${MOEDAS * COTACAO} fichas por ${MOEDAS} moedas` }).click()
  await expect(tela.getByRole('button', { name: 'A bolsa está vazia' })).toBeVisible()
  await tela.getByRole('button', { name: 'Voltar à máquina' }).click()
  // O saldo sobe contando.
  await expect.poll(() => saldoDe(page, nome)).toBe(MOEDAS * COTACAO)
}

/** Leva a bola da alavanca para baixo, como a mão faz, e larga. */
async function puxarAlavanca(page: Page, quantoPx: number, foto?: string): Promise<void> {
  const caixa = await page.getByRole('button', { name: 'Puxar a alavanca' }).boundingBox()
  if (caixa === null) throw new Error('a alavanca não apareceu')
  const x = caixa.x + caixa.width / 2
  const y = caixa.y + 24
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + quantoPx, { steps: 14 })
  if (foto !== undefined) await fotoEm(PROVAS, page, foto)
  await page.mouse.up()
}

const premioDo = (texto: string): number => Number(/(\d[\d.]*)/.exec(texto)?.[1]?.replaceAll('.', '') ?? 0)

test.afterEach(async () => {
  await fecharAsJogadoras()
})

// Com o cassino desligado as máquinas são só enfeite. CASSINO_LIGADO=1: o servidor da prova serve a chave ligada.
test.skip(!CASSINO_COM_JOGO && process.env.CASSINO_LIGADO === undefined, 'o cassino está desligado em regras/cassino/chave.ts')

test('duas jogadoras em duas máquinas: convite, compra, alavanca, queda no meio do giro, e as fichas fecham', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(600_000)
  mestre.setDefaultTimeout(30_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: CHAVE, codigo: 'SORTE1', guardaAsGravacoes: true })
  const lara = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-lara', nome: 'Lara', viewport: TELA, espera: 180_000 })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: TELA, espera: 180_000 })
  await mestreAtribui(mestre, 'Lara', 'Lara')
  await mestreAtribui(mestre, 'Bia', 'Bia')
  for (const tela of [lara, bia]) await tela.getByRole('button', { name: 'Fechar painel' }).click()
  await esconderColunaDireita(mestre)

  // 1. As duas máquinas, já ligadas; as fichas passam a valer moeda, e o mestre chama a sala.
  await porNoMapa(mestre, 'Caça-níquel antigo', ANTIGO)
  await porNoMapa(mestre, 'Caça-níquel moderno', MODERNO)
  await clicar(mestre, MODERNO)
  // O primeiro clique é do objeto (o selo do jogo dá a vez a ele): a ficha dele já traz as opções da máquina.
  await expect(mestre.getByRole('checkbox', { name: 'Jogar nesta máquina' })).toBeChecked()
  await mestre.getByRole('radio', { name: 'Com moedas' }).click()
  await fotoEm(PROVAS, mestre, '1-mestre-painel')
  await mestre.getByRole('button', { name: 'Chamar quem está na sala' }).click()
  await expect(mestre.getByText('2 pessoas chamadas')).toBeVisible()
  await expect(lara.getByRole('heading', { name: 'O mestre chamou você para jogar' })).toBeVisible()
  await lara.waitForTimeout(500)
  await fotoEm(PROVAS, lara, '1-lara-convite')
  await lara.getByRole('button', { name: 'Agora não' }).click()
  await expect(maquina(lara, 'Caça-níquel moderno')).toHaveCount(0)
  await bia.getByRole('button', { name: 'Jogar', exact: true }).click()
  await comprarTudo(bia, 'Caça-níquel moderno')

  // 2. A Lara toca na máquina ao lado dela, compra e puxa: meio caminho não vale, até embaixo vale.
  await clicar(lara, ANTIGO)
  await lara.getByRole('button', { name: 'Jogar', exact: true }).click()
  await comprarTudo(lara, 'Caça-níquel antigo')
  const recadoDaLara = maquina(lara, 'Caça-níquel antigo').locator('.cas-recado')
  await puxarAlavanca(lara, 60, '2-lara-meio-caminho')
  await expect(recadoDaLara).toHaveText('Puxe a alavanca.')
  let daLara = MOEDAS * COTACAO
  for (let giro = 0; giro < 3; giro += 1) {
    await puxarAlavanca(lara, 260)
    await expect(recadoDaLara).toHaveText('')
    await expect(recadoDaLara).toHaveText(/^(Nada|Voltaram|Ganhou|Prêmio)/, { timeout: GIRO_MS })
    daLara += premioDo(await recadoDaLara.innerText()) - 1
    await expect.poll(() => saldoDe(lara, 'Caça-níquel antigo')).toBe(daLara)
  }
  await fotoEm(PROVAS, lara, '2-lara-jogando')

  // 3. A Bia gira pelo teclado, com as nove linhas, e a conexão cai com os rolos no ar.
  const recadoDaBia = maquina(bia, 'Caça-níquel moderno').locator('.cas-recado')
  await maquina(bia, 'Caça-níquel moderno').getByRole('radio', { name: '9 linhas' }).click()
  await maquina(bia, 'Caça-níquel moderno').getByRole('button', { name: 'Girar' }).click()
  await bia.waitForTimeout(400)
  // Como o servidor faz: conta ao mestre que a conexão caiu, e o socket fecha.
  await mestre.evaluate(() => window.__apEmitirTauri?.('net:peer', { clientId: 'c-bia', event: 'disconnected' }))
  await rede.sockets.get('c-bia')?.close()
  await fotoEm(PROVAS, bia, '3-bia-caiu')
  await expect(recadoDaBia).toHaveText(/^(Nada|Voltaram|Ganhou|Prêmio)/, { timeout: 60_000 })
  const daBia = MOEDAS * COTACAO - 9 + premioDo(await recadoDaBia.innerText())
  await expect.poll(() => saldoDe(bia, 'Caça-níquel moderno'), { timeout: 30_000 }).toBe(daBia)
  await fotoEm(PROVAS, bia, '3-bia-voltou')
  await bia.keyboard.press('Space')
  await expect(recadoDaBia).toHaveText('')

  // 4. A Lara sai e vê a máquina da Bia acesa; as contas do mestre fecham com as das telas.
  await lara.keyboard.press('Escape')
  await expect(maquina(lara, 'Caça-níquel antigo')).toHaveCount(0)
  await lara.waitForTimeout(2_500)
  await fotoEm(PROVAS, lara, '4-lara-mapa')
  await expect(recadoDaBia).toHaveText(/^(Nada|Voltaram|Ganhou|Prêmio)/, { timeout: GIRO_MS })
  await expect(mestre.getByText(/^Bia: 2 giros/)).toBeVisible()
  await fotoEm(PROVAS, mestre, '4-mestre')
  const contas = await riqueza(mestre)
  expect(contas.lara).toBe(daLara)
  expect(contas.bia).toBe(await saldoDe(bia, 'Caça-níquel moderno'))
  for (const tela of [lara, bia]) for (const segredo of ['Quanto a casa leva', 'Impiedoso', 'de cada 100']) await expect(tela.getByText(segredo)).toHaveCount(0)
})
