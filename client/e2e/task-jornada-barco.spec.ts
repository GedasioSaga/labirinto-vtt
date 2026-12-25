// O BARCO NO ESTALEIRO, modo Reparar (25/12/2026), só por cliques, do editor do mestre ao desfecho das duas jogadoras.
//
// 1. O mestre cria um puzzle na página Jogos, escolhe o Barco no estaleiro, o de fábrica "Encalhou nas pedras" (buraco no
//    casco e leme solto), esconde o leme e salva a cópia.
// 2. A Ana acha a tábua que falta no chão do mapa e a guarda. Ela e a Bia abrem o puzzle: uma leva as tábuas e o piche, a
//    outra arrasta os pregos até o casco. A Ana bate dois pregos e a conexão dela cai; na volta, os dois estão batidos.
// 3. A Ana termina o casco; a Bia procura, acha o leme solto, leva o ferro e os pregos e o prende.
// 4. O barco desce para a água nas duas, o cartão chega e o mestre lê quem resolveu.
//
// COMO RODAR: LAB_FOTOS=<pasta> grava as fotos; LAB_MEDIR=1 cobra o quadro (p95) e nenhuma tarefa longa.
import { expect, test, type Page } from '@playwright/test'
import { itemDoAcervoNoMapa, objetoDeItem } from '../src/lib/itemNoMapa'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { DESCRICAO_DO_MATERIAL, GESTO_DA_OBRA, itemDoMaterial, materialPronto } from '../src/puzzles/barco/barco'
import { pontosDaObra } from '../src/puzzles/barco/geometria'
import { CATEGORIA_DA_PECA_DE_PUZZLE, type MaterialDoBarco, type ObraDoBarco } from '../src/puzzles/tipos'
import type { MapData, Token } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, TAREFA_LONGA_MS } from './helpers/medirNaJornada'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const ESPERA = 15_000
const FOTOS = process.env.LAB_FOTOS ?? ''
const MEDIR = process.env.LAB_MEDIR === '1'
/** Um quadro de 60 Hz e a folga do relógio. */
const QUADRO_LISO_MS = 17.5
/** O barco descendo para a água e a folga até o cartão. */
const NA_AGUA_MS = 2600

const GRADE = 50
const AVENTURA = 'TESTE-CLAUDE Barco'
const CHAVE_DO_MAPA = 'map_barco'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
/** A cabeça do selo fica acima do ponto (`PIN_HEAD_OFFSET`). */
const CABECA_DO_SELO = 20
const LARGURA_DO_PAINEL = 1600
const casa = (coluna: number, linha: number) => ({ x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2 })
const ESTALEIRO = casa(8, 4)
const TABUA_NO_CHAO = casa(6, 5)

/** A Ana sai de casa com uma tábua a menos: a que falta está no chão. A Bia tem os pregos dos dois consertos, e um sobra. */
const JOGADORAS = [
  { nome: 'Ana', ficha: 'Lara', id: 'p-lara', lugar: casa(7, 5), cor: '#3cff00', mochila: [['tabua', 3], ['piche', 1]] },
  { nome: 'Bia', ficha: 'Nora', id: 'p-nora', lugar: casa(9, 5), cor: '#00c8ff', mochila: [['prego', 11], ['ferro', 2]] },
] as const

const doMaterial = (material: MaterialDoBarco) => ({ itemId: itemDoMaterial(material), nome: materialPronto(material, 1).nome, descricao: DESCRICAO_DO_MATERIAL[material], categoria: CATEGORIA_DA_PECA_DE_PUZZLE, preco: null })

/** `melhorar`: um barco no mapa para ligar ao puzzle, e a Ana com o material da vela maior. */
function mapa(melhorar: boolean): MapData {
  const tokens: Token[] = JOGADORAS.map(({ ficha, id, lugar, cor }) => ({ id: `tok-${id}`, characterId: id, name: ficha, ...lugar, size: 1, image: null, color: cor }))
  const tabua = itemDoAcervoNoMapa(doMaterial('tabua'))
  if (tabua === null) throw new Error('a tábua deveria virar item do mapa')
  return {
    ...createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: melhorar ? [...tokens, { id: 'tok-escuna', characterId: null, name: 'Escuna', ...casa(12, 6), size: 2, image: null, color: '#8a6a3c', veiculo: { lugares: 4 } }] : tokens,
    movement: { maxStepCells: 6 },
    props: [objetoDeItem('tabua-no-chao', TABUA_NO_CHAO, GRADE * 0.7, tabua)],
  }
}

function disco(melhorar = false): Record<string, string> {
  const personagens = JOGADORAS.map(({ ficha, id, mochila }) => ({
    id,
    tipo: 'jogador',
    nome: ficha,
    recursos: { hp: 100 },
    maximos: { hp: 100 },
    mochila: [...mochila, ...(melhorar ? ([['lona', 4], ['corda', 2]] as const) : [])].map(([material, quantidade]) => ({ ...doMaterial(material), id: `${id}-${material}`, quantidade })),
  }))
  const aventura = { version: 1, id: 'adv_barco', name: AVENTURA, startSceneId: 's1', scenes: [{ id: 's1', name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return { [`${PASTA}/map.json`]: serializeMap(mapa(melhorar)), [`${PASTA}/adventure.json`]: JSON.stringify(aventura) }
}

/** O tempo de reação de gente: 250 ms e um erro de até 90 ms para cada lado, de semente fixa. */
function relogioDeGente(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0
    return 250 + ((s % 181) - 90)
  }
}

const naMochila = (page: Page, material: MaterialDoBarco) => page.locator('.tpz [data-vaga]').filter({ hasText: materialPronto(material, 1).nome })
const alvo = (page: Page, obra: ObraDoBarco) => page.locator(`.tpz .qpz-bc__alvo[data-obra="${obra}"]`)
const daLista = (page: Page, obra: ObraDoBarco) => page.locator(`.tpz .qpz-bc__obra[data-obra="${obra}"]`)
const gesto = (page: Page, obra: ObraDoBarco) => page.locator(`.tpz .qpz-bc__gesto[data-gesto="${obra}"]`)

/** Onde a mão passa, na tela dela: a mesma conta do painel. */
async function pontosNaTela(page: Page, obra: ObraDoBarco) {
  const painel = await page.locator('.tpz .qpz-bc').boundingBox()
  if (painel === null) throw new Error('sem o painel do barco')
  return pontosDaObra('pesca', obra).map(({ x, y }) => ({ x: painel.x + (x / LARGURA_DO_PAINEL) * painel.width, y: painel.y + (y / LARGURA_DO_PAINEL) * painel.width }))
}

async function foto(page: Page, nome: string): Promise<void> {
  if (FOTOS !== '') await page.screenshot({ path: `${FOTOS}/${nome}.png` })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre põe o barco no estaleiro; a Ana e a Bia acham o material, consertam aos poucos, uma cai e volta, e o barco flutua', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(480_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize({ width: 1440, height: 900 })
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'BAR001', guardaAsGravacoes: true })

  // ---------------------------------------------------------------- o mestre monta
  const livro = mestre.getByRole('complementary', { name: 'Livro do mestre' })
  await livro.getByRole('tab', { name: 'Jogos' }).click()
  await livro.getByRole('tab', { name: /^Puzzles/ }).click()
  await livro.getByRole('button', { name: 'Novo puzzle neste mapa' }).click()
  await livro.getByRole('radiogroup', { name: 'Onde fica' }).getByRole('radio', { name: 'Ponto' }).click()
  const noMapa = await naTela(mestre, ESTALEIRO.x, ESTALEIRO.y)
  await mestre.mouse.click(noMapa.x, noMapa.y)
  await mestre.getByRole('button', { name: 'Abrir editor' }).click()
  const editor = mestre.locator('.pze')
  await editor.getByRole('radiogroup', { name: 'Mecânica do puzzle' }).getByRole('radio', { name: 'Barco no estaleiro' }).click()
  await expect(editor.locator('.qpz-bc__folha'), 'o quadro do editor deveria virar o estaleiro').toBeVisible({ timeout: ESPERA })
  await editor.getByRole('button', { name: 'Encalhou nas pedras', exact: true }).click()
  await expect(editor.getByRole('switch', { name: 'Leme solto' })).toBeChecked()
  await expect(editor.getByRole('switch', { name: 'Vela rasgada' })).not.toBeChecked()
  await editor.getByRole('switch', { name: 'Escondida' }).last().click()
  await expect(editor.getByText(/^Para espalhar pelo mapa: .*Prego 10/), 'a ficha deveria somar o material dos dois consertos').toBeVisible()
  await foto(mestre, 'mestre-editor')
  await editor.getByRole('button', { name: 'Salvar a cópia deste lugar' }).click()
  await expect(editor.getByText('Tudo salvo')).toBeVisible({ timeout: ESPERA })
  await editor.getByRole('button', { name: 'Fechar', exact: true }).click()

  // ---------------------------------------------------------------- as duas entram; a Ana acha a tábua
  const telas: Page[] = []
  const examinar = async (page: Page) => {
    const selo = await naTela(page, ESTALEIRO.x, ESTALEIRO.y - CABECA_DO_SELO)
    await page.mouse.click(selo.x, selo.y)
    await page.getByRole('button', { name: /^Examinar/ }).click()
    await expect(page.locator('.tpz .qpz-bc__folha')).toBeVisible({ timeout: ESPERA })
  }
  for (const { nome, ficha } of JOGADORAS) {
    const page = await jogadoraEntra(browser, baseURL, rede, { clientId: `c-${nome.toLowerCase()}`, nome, viewport: { width: 1280, height: 720 }, espera: 60_000 })
    page.setDefaultTimeout(ESPERA)
    await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(nome)
    await mestreAtribui(mestre, nome, ficha)
    await expect(page.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
    const fecharPainel = page.getByRole('button', { name: 'Fechar painel', exact: true })
    if (await fecharPainel.isVisible().catch(() => false)) await fecharPainel.click()
    await page.waitForTimeout(1200)
    if (nome === 'Ana') {
      const tabua = await naTela(page, TABUA_NO_CHAO.x, TABUA_NO_CHAO.y)
      await page.mouse.click(tabua.x, tabua.y)
      await page.getByRole('button', { name: 'Pegar', exact: true }).click()
      await page.waitForTimeout(800)
    }
    await examinar(page)
    telas.push(page)
  }
  const [ana, bia] = telas
  const reacao = relogioDeGente(2512)
  await expect(ana.getByRole('button', { name: /Leme solto/ }), 'a avaria escondida não aparece para ninguém').toHaveCount(0)
  await foto(ana, 'ana-1-comeco')

  // ---------------------------------------------------------------- o casco, a quatro mãos
  for (const material of ['tabua', 'piche'] as const) {
    // A tábua do chão veio noutra vaga: ela leva as duas.
    while ((await naMochila(ana, material).count()) > 0) {
      const antes = await naMochila(ana, material).count()
      await ana.waitForTimeout(reacao())
      await naMochila(ana, material).first().click()
      await alvo(ana, 'casco').click()
      await expect(naMochila(ana, material)).toHaveCount(antes - 1, { timeout: ESPERA })
    }
  }
  await expect(daLista(bia, 'casco'), 'a Bia vê as tábuas da Ana na lista').toContainText('4 de 4', { timeout: ESPERA })
  // A Bia arrasta os pregos até o buraco.
  const dosPregos = await naMochila(bia, 'prego').boundingBox()
  const doBuraco = await alvo(bia, 'casco').boundingBox()
  if (dosPregos === null || doBuraco === null) throw new Error('sem a caixa dos pregos ou do buraco')
  await bia.mouse.move(dosPregos.x + dosPregos.width / 2, dosPregos.y + dosPregos.height / 2)
  await bia.mouse.down()
  await bia.mouse.move(doBuraco.x + doBuraco.width / 2, doBuraco.y + doBuraco.height / 2, { steps: 12 })
  await expect(alvo(bia, 'casco'), 'o buraco deveria acender por baixo da mão').toHaveClass(/is-alvo/)
  await foto(bia, 'bia-1-arrastando')
  await bia.mouse.up()
  await expect(gesto(ana, 'casco'), 'com tudo ali, o gesto aparece nas duas').toBeVisible({ timeout: ESPERA })
  await expect(naMochila(bia, 'prego'), 'o casco leva 6 dos 11 pregos').toContainText('5')

  // ---------------------------------------------------------------- dois pregos, a queda, e os outros dois
  const pregos = await pontosNaTela(ana, 'casco')
  for (const i of [0, 1]) {
    await ana.waitForTimeout(reacao())
    await ana.mouse.click(pregos[i].x, pregos[i].y)
  }
  await expect(gesto(bia, 'casco'), 'a Bia vê os pregos da Ana').toHaveAttribute('data-passos', '2', { timeout: ESPERA })
  await foto(ana, 'ana-2-dois-pregos')
  // A sala avisa o mestre da queda, e só depois o fio fecha.
  await mestre.evaluate(() => window.__apEmitirTauri?.('net:peer', { clientId: 'c-ana', event: 'disconnected' }))
  await rede.sockets.get('c-ana')?.close()
  await ana.waitForTimeout(1500)
  await expect(ana.locator('canvas[data-camera]').first()).toBeVisible({ timeout: 60_000 })
  await expect
    .poll(async () => {
      if (await gesto(ana, 'casco').isVisible()) return await gesto(ana, 'casco').getAttribute('data-passos')
      if (await ana.locator('.tpz').count() === 0) await examinar(ana).catch(() => undefined)
      return null
    }, { message: 'a Ana volta ao mesmo ponto do conserto', timeout: 60_000, intervals: [1000] })
    .toBe('2')
  const daBatida = await medir(ana, 'os pregos', async () => {
    for (const i of [2, 3]) {
      await ana.waitForTimeout(reacao())
      await ana.mouse.click(pregos[i].x, pregos[i].y)
    }
    await ana.waitForTimeout(600)
  })
  for (const page of telas) await expect(daLista(page, 'casco')).toHaveClass(/is-pronta/, { timeout: ESPERA })
  await foto(bia, 'bia-2-casco-pronto')

  // ---------------------------------------------------------------- a avaria escondida: a Bia procura e acha
  await bia.locator('.tpz .qpz-bc__lupa[data-lugar="vela"]').click()
  await expect(bia.locator('.tpz .qpz-bc__relato')).not.toBeEmpty({ timeout: ESPERA })
  await expect(bia.locator('.tpz .qpz-bc__lupa[data-lugar="vela"]'), 'a vela está inteira: não vira conserto').toHaveCount(0, { timeout: ESPERA })
  await bia.locator('.tpz .qpz-bc__lupa[data-lugar="leme"]').click()
  await expect(alvo(ana, 'leme'), 'o que a Bia achou aparece para a Ana').toBeVisible({ timeout: ESPERA })
  await foto(ana, 'ana-3-achou-o-leme')
  // Agora no teclado: a vaga e o lugar com foco, Enter nos dois, e Enter em cada passo do gesto.
  for (const material of ['ferro', 'prego'] as const) {
    await bia.waitForTimeout(reacao())
    await naMochila(bia, material).first().focus()
    await bia.keyboard.press('Enter')
    await alvo(bia, 'leme').focus()
    await bia.keyboard.press('Enter')
    await bia.waitForTimeout(400)
  }
  await expect(gesto(bia, 'leme')).toBeVisible({ timeout: ESPERA })
  await expect(naMochila(bia, 'prego'), 'sobra um prego dos 11: nada saiu em dobro').toHaveCount(1)
  // O mestre lê o que falta, na lista dos jogos ao vivo.
  await livro.getByRole('button', { name: 'Voltar para Jogos' }).click()
  await expect(mestre.locator('.mg-olhares'), 'o mestre lê quem fez o casco').toContainText('Buraco no casco')
  await foto(mestre, 'mestre-ao-vivo')
  await gesto(bia, 'leme').focus()
  const passos = GESTO_DA_OBRA.leme.passos
  for (let i = 0; i < passos - 1; i += 1) {
    await bia.waitForTimeout(reacao())
    await bia.keyboard.press('Enter')
  }
  await expect(gesto(ana, 'leme')).toHaveAttribute('data-passos', String(passos - 1), { timeout: ESPERA })
  const doFim = await medir(bia, 'o barco na água', async () => {
    await bia.keyboard.press('Enter')
    await bia.waitForTimeout(NA_AGUA_MS)
  })

  // ---------------------------------------------------------------- o desfecho nas duas, e o mestre lê
  for (const page of telas) {
    await expect(page.locator('.tpz .qpz')).toHaveClass(/is-resolvido/, { timeout: ESPERA })
    await expect(page.locator('.tpz .tpz-cartao'), 'o cartão deveria chegar depois de o barco flutuar').toBeVisible({ timeout: ESPERA })
  }
  await foto(bia, 'bia-3-na-agua')
  await expect(mestre.getByText(/(Ana|Bia|Lara|Nora) resolveu/).first(), 'o mestre deveria ler quem resolveu').toBeVisible({ timeout: ESPERA })
  if (!MEDIR) return
  for (const [nome, medida] of [['pregos', daBatida], ['fim', doFim]] as const) {
    expect(medida.longtaskMaxMs, `${nome}: tarefa longa`).toBeLessThan(TAREFA_LONGA_MS)
    expect(medida.frameP95Ms ?? 0, `${nome}: p95 do quadro`).toBeLessThanOrEqual(QUADRO_LISO_MS)
  }
})

test('no Melhorar, o mestre liga o barco do mapa, a Ana iça a vela maior, e ela vale no barco até o mestre tirar', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(480_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize({ width: 1440, height: 900 })
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(true), aventura: AVENTURA, codigo: 'BAR002', guardaAsGravacoes: true })
  const livro = mestre.getByRole('complementary', { name: 'Livro do mestre' })
  await livro.getByRole('tab', { name: 'Jogos' }).click()
  await livro.getByRole('tab', { name: /^Puzzles/ }).click()
  await livro.getByRole('button', { name: 'Novo puzzle neste mapa' }).click()
  await livro.getByRole('radiogroup', { name: 'Onde fica' }).getByRole('radio', { name: 'Ponto' }).click()
  const noMapa = await naTela(mestre, ESTALEIRO.x, ESTALEIRO.y)
  await mestre.mouse.click(noMapa.x, noMapa.y)
  await mestre.getByRole('button', { name: 'Abrir editor' }).click()
  const editor = mestre.locator('.pze')
  await editor.getByRole('radiogroup', { name: 'Mecânica do puzzle' }).getByRole('radio', { name: 'Barco no estaleiro' }).click()
  await editor.getByRole('radiogroup', { name: 'Jogo' }).getByRole('radio', { name: 'Melhorar' }).click()
  await expect(editor.getByRole('switch', { name: 'Vela maior' })).toBeChecked()
  await editor.getByRole('switch', { name: 'Porão' }).click()
  await expect(editor.getByText('Pronta, 2 casas a mais no passo do barco.')).toBeVisible()
  await foto(mestre, 'mestre-editor-melhorar')
  await editor.getByRole('button', { name: 'Salvar a cópia deste lugar' }).click()
  await expect(editor.getByText('Tudo salvo')).toBeVisible({ timeout: ESPERA })
  await editor.getByRole('button', { name: 'Fechar', exact: true }).click()
  await livro.getByLabel('Barco do mapa').selectOption({ label: 'Escuna' })
  await expect(livro.getByText('Vale quando ficar pronta').first(), 'nada vale antes de ficar pronto').toBeVisible()

  const ana = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-ana', nome: 'Ana', viewport: { width: 1920, height: 1080 }, espera: 60_000 })
  ana.setDefaultTimeout(ESPERA)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain('Ana')
  await mestreAtribui(mestre, 'Ana', 'Lara')
  await expect(ana.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
  const fecharPainel = ana.getByRole('button', { name: 'Fechar painel', exact: true })
  if (await fecharPainel.isVisible().catch(() => false)) await fecharPainel.click()
  await ana.waitForTimeout(1200)
  const selo = await naTela(ana, ESTALEIRO.x, ESTALEIRO.y - CABECA_DO_SELO)
  await ana.mouse.click(selo.x, selo.y)
  await ana.getByRole('button', { name: /^Examinar/ }).click()
  await expect(daLista(ana, 'velaMaior')).toContainText('0 de 4', { timeout: ESPERA })
  await expect(daLista(ana, 'porao'), 'a melhoria que o mestre desligou não aparece').toHaveCount(0)
  for (const material of ['lona', 'corda'] as const) {
    await naMochila(ana, material).first().click()
    await alvo(ana, 'velaMaior').click()
    await expect(naMochila(ana, material)).toHaveCount(0, { timeout: ESPERA })
  }
  await expect(gesto(ana, 'velaMaior')).toBeVisible({ timeout: ESPERA })
  // Iça num traço só, com a mão passando por todos os pontos.
  const adrica = await pontosNaTela(ana, 'velaMaior')
  await ana.mouse.move(adrica[0].x, adrica[0].y)
  await ana.mouse.down()
  for (const ponto of adrica) await ana.mouse.move(ponto.x, ponto.y, { steps: 8 })
  await ana.mouse.up()
  await expect(daLista(ana, 'velaMaior')).toHaveClass(/is-pronta/, { timeout: ESPERA })
  await foto(ana, 'ana-melhorou')

  // A vela entrou sozinha no barco do mapa; o mestre tira e o Ctrl+Z devolve.
  const tirar = livro.getByRole('button', { name: 'Tirar do barco: Vela maior' })
  await expect(tirar, 'a vela pronta deveria valer no barco').toBeVisible({ timeout: ESPERA })
  await foto(mestre, 'mestre-barco-do-mapa')
  await tirar.click()
  await expect(livro.getByRole('button', { name: 'Pôr no barco: Vela maior' })).toBeVisible()
  await mestre.keyboard.press('Control+z')
  await expect(tirar, 'o Ctrl+Z devolve a vela ao barco').toBeVisible()
})
