// REVISÃO DAS SOBRAS DE 29/11 NO NAVEGADOR (a 2ª leva, consertos): a linha de
// quem tocou fica só para o leitor de tela, o painel diz o verbo do controle
// (aperte os botões, vire os disjuntores) na tela e na nota da mochila, o
// castigo a cada N acontece na tela, e a ficha mostra Controle, castigo,
// Teclado e bemol. Com LAB_FOLHA=1, grava as folhas de contato da placa do
// nome, do botão e da alça do disjuntor (a animação corre a 1/5 da velocidade
// pelo CDP do Edge; o tempo embaixo de cada quadro é o da animação).
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch,
//   LAB_PORTA=1660 npx vite --config vite.recreate.config.ts --port 1660 --strictPort
// e os testes reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1660 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge LAB_FOLHA=1 npx playwright test e2e/task-revisao-sobras-29-11.spec.ts --workers=1
import { test, expect, type BrowserContext, type Page } from '@playwright/test'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const VITRINE = '/src/player/puzzle/vitrine/vitrine.html'
const EDITOR = '/src/components/puzzles/vitrine/vitrine.html'
const ESPERA = 15_000
const PASTA = '../tmp/rel-puzzles-2/revisao'
const FOLHA = process.env.LAB_FOLHA === '1'
/** A animação corre a 1/5 da velocidade na folha: um quadro a cada ~0,1 s de relógio vira ~20 ms de animação. */
const TAXA = 0.2

interface Vitrine {
  estado: () => { pv: { atual: number; max: number } }
  colegaToca: (tecla: number) => void
}
const vitrine = (page: Page) => page.evaluate(() => (Reflect.get(window, '__vitrinePuzzle') as Vitrine).estado().pv.atual)
// A chama dos lampiões acesos tremula sem fim: só as animações que acabam contam.
const semAnimacao = (page: Page) => page.waitForFunction(() => document.getAnimations().every((animacao) => animacao.playState !== 'running' || animacao.effect?.getComputedTiming().iterations === Infinity))

test('a linha "Bento tocou" fica só para o leitor de tela, fora da vista', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto(`${VITRINE}?puzzle=pianoDuas`)
  await expect(page.locator('.qpz-pn--duas')).toBeVisible({ timeout: ESPERA })
  await page.evaluate(() => (Reflect.get(window, '__vitrinePuzzle') as Vitrine).colegaToca(22))
  const leitor = page.locator('.qpz-pn__leitor')
  await expect(leitor).toHaveText('Bento tocou Si bemol agudo', { timeout: ESPERA })
  await expect(leitor).toHaveAttribute('aria-live', 'polite')
  const caixa = await leitor.boundingBox()
  expect(caixa === null || (caixa.width <= 1 && caixa.height <= 1)).toBe(true)
  await expect(page.locator('.qpz-pn__quem')).toHaveText('Bento')
})

for (const [chave, verbo, nota] of [
  ['luzesBotao', 'Aperte os botões', 'aperte os botões do painel'],
  ['luzesDisjuntor', 'Vire os disjuntores', 'vire os disjuntores do painel'],
] as const) {
  test(`o objetivo e a nota da mochila dizem "${verbo}"`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.goto(`${VITRINE}?puzzle=${chave}`)
    await expect(page.locator('.qpz-int')).toBeVisible({ timeout: ESPERA })
    await expect(page.getByText(`${verbo} até todos os lampiões acenderem.`)).toBeVisible()
    await expect(page.getByText(`Este puzzle não usa peças: ${nota}.`)).toBeAttached()
    await expect(page.getByText(/alavanca/i)).toHaveCount(0)
  })
}

test('o castigo a cada 3 apertos acontece na tela: o aviso, o painel tremendo e os 2 PV', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto(`${VITRINE}?puzzle=luzesCastigo`)
  const chaves = page.locator('.qpz-int__chave')
  await expect(chaves.first()).toBeVisible({ timeout: ESPERA })
  const antes = await vitrine(page)
  for (const i of [0, 1]) {
    await chaves.nth(i).click()
    await page.waitForTimeout(400)
  }
  await expect(page.locator('.tpz-aviso')).not.toContainText('demais')
  await chaves.nth(2).click()
  await expect(page.locator('.tpz-aviso')).toContainText('foram apertos demais', { timeout: ESPERA })
  await expect.poll(() => vitrine(page), { timeout: ESPERA }).toBe(antes - 2)
  await page.waitForTimeout(250)
  await page.screenshot({ path: `${PASTA}/sobras-castigo-na-tela.png` })
})

test('a ficha: Controle e castigo do painel, castigo dos giros e da queda, Teclado e bemol do piano', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`${EDITOR}?modelo=fonte`)
  const radio = (nome: string) => page.getByRole('radio', { name: nome, exact: true })
  const liga = (nome: string) => page.getByRole('switch', { name: nome, exact: true })
  await radio('Interruptores com estado').click()
  await radio('Botão de apertar').click()
  await expect(page.getByText('Cada botão de apertar vira')).toBeVisible()
  await expect(page.locator('.qpz-int[data-controle=botao]').first()).toBeAttached({ timeout: ESPERA })
  await liga('Castigo a cada tantos apertos').click()
  await expect(page.getByText('Castigar a cada quantos apertos (mínimo 3)', { exact: true })).toBeVisible()
  await expect(page.getByText('Se errar', { exact: true }).first()).toBeVisible()
  await page.getByText('Castigar a cada quantos apertos (mínimo 3)', { exact: true }).scrollIntoViewIfNeeded()
  await semAnimacao(page)
  await page.screenshot({ path: `${PASTA}/sobras-ficha-painel-botao.png` })
  await radio('Disjuntor').click()
  await expect(liga('Castigo a cada tantas viradas')).toBeVisible()
  await expect(page.locator('.qpz-int[data-controle=disjuntor]').first()).toBeAttached({ timeout: ESPERA })

  await radio('Peças giratórias').click()
  await liga('Castigo a cada tantos giros').click()
  await expect(page.getByText('Castigar a cada quantos giros (mínimo 3)', { exact: true })).toBeVisible()

  await radio('Labirinto da bolinha').click()
  if ((await liga('Buracos').getAttribute('aria-checked')) !== 'true') await liga('Buracos').click()
  await liga('Castigo a cada queda').click()
  await expect(liga('Castigo a cada queda')).toHaveAttribute('aria-checked', 'true')

  await radio('Piano').click()
  await radio('Duas oitavas').click()
  await liga('Teclas pretas com bemol').click()
  const ficha = page.locator('.qpz-pn--ficha')
  await expect(ficha.locator('.qpz-pn__tecla')).toHaveCount(25)
  await expect(ficha.getByRole('button', { name: 'Si bemol agudo', exact: true })).toBeVisible()
  await ficha.scrollIntoViewIfNeeded()
  await semAnimacao(page)
  await page.screenshot({ path: `${PASTA}/sobras-ficha-piano.png` })
})

/** Os quadros filmados e o tempo da animação de cada um, numa folha de 4 colunas. */
async function gravarFolha(context: BrowserContext, quadros: readonly { t: number; png: string }[], caminho: string): Promise<void> {
  const folha = await context.newPage()
  await folha.setViewportSize({ width: 1200, height: 900 })
  const celulas = quadros.map((q) => `<figure><img src="data:image/png;base64,${q.png}" alt=""><figcaption>${q.t} ms</figcaption></figure>`).join('')
  await folha.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#14100c;color:#f3e6c8;font:14px system-ui}main{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:14px}figure{margin:0;display:grid;gap:4px;justify-items:center}img{max-width:100%;border-radius:4px}figcaption{font-variant-numeric:tabular-nums}</style><main>${celulas}</main>`)
  await folha.locator('main').screenshot({ path: caminho })
  await folha.close()
}

/** Filma `quantos` quadros de um recorte da tela, com a animação a TAXA da velocidade; `meio` roda depois do quadro `noQuadro`. */
async function filmar(page: Page, recorte: { x: number; y: number; width: number; height: number }, quantos: number, inicio: () => Promise<void>, meio?: { noQuadro: number; fazer: () => Promise<void> }) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Animation.enable')
  await cdp.send('Animation.setPlaybackRate', { playbackRate: TAXA })
  const quadros: { t: number; png: string }[] = []
  await inicio()
  const comeco = Date.now()
  for (let i = 0; i < quantos; i += 1) {
    if (meio !== undefined && i === meio.noQuadro) await meio.fazer()
    const foto = await page.screenshot({ clip: recorte })
    quadros.push({ t: Math.round((Date.now() - comeco) * TAXA), png: foto.toString('base64') })
    await page.waitForTimeout(90)
  }
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 })
  return quadros
}

test('folha de contato: a placa do nome sobre a tecla', async ({ page, context }) => {
  test.skip(!FOLHA, 'só com LAB_FOLHA=1')
  test.setTimeout(90_000)
  await page.goto(`${VITRINE}?puzzle=pianoDuas`)
  const tecla = page.getByRole('button', { name: 'Si bemol agudo', exact: true })
  await expect(tecla).toBeVisible({ timeout: ESPERA })
  const caixa = await tecla.boundingBox()
  if (caixa === null) throw new Error('a tecla sem caixa')
  const recorte = { x: Math.max(0, caixa.x - 80), y: Math.max(0, caixa.y - 70), width: caixa.width + 160, height: 150 }
  const quadros = await filmar(page, recorte, 16, () => page.evaluate(() => (Reflect.get(window, '__vitrinePuzzle') as Vitrine).colegaToca(22)))
  await gravarFolha(context, quadros, '../docs/design/puzzles/piano/folha-da-placa-do-nome.png')
})

for (const [chave, controle, arquivo] of [['luzesBotao', 'botao', 'folha-do-botao'], ['luzesDisjuntor', 'disjuntor', 'folha-do-disjuntor']] as const) {
  test(`folha de contato: ${controle === 'botao' ? 'o botão afunda e volta' : 'a alça do disjuntor vira'}`, async ({ page, context }) => {
    test.skip(!FOLHA, 'só com LAB_FOLHA=1')
    test.setTimeout(90_000)
    await page.goto(`${VITRINE}?puzzle=${chave}`)
    const chave1 = page.locator('.qpz-int__chave').first()
    await expect(page.locator(`[data-controle=${controle}]`).first()).toBeAttached({ timeout: ESPERA })
    const caixa = await chave1.boundingBox()
    if (caixa === null) throw new Error('o controle sem caixa')
    const recorte = { x: Math.max(0, caixa.x - 30), y: Math.max(0, caixa.y - 30), width: caixa.width + 60, height: caixa.height + 60 }
    const meio = { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 }
    await page.mouse.move(meio.x, meio.y)
    // Aperta, segura uns quadros e solta: a folha mostra a descida, o fundo e a volta.
    const quadros = await filmar(page, recorte, 16, () => page.mouse.down(), { noQuadro: 5, fazer: () => page.mouse.up() })
    await gravarFolha(context, quadros, `../docs/design/puzzles/interruptores/${arquivo}.png`)
  })
}

/** O relógio de gente: ~250 ms de reação, com erro de até 90 ms para cada lado, pela semente. */
function reacaoDeGente(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0
    return 250 + ((s % 181) - 90)
  }
}

test('jornada só de cliques: o painel sem força recusa, o fusível de rosca assenta na caixa e o painel volta a acender', async ({ page }) => {
  test.setTimeout(90_000)
  const reacao = reacaoDeGente(2911)
  const clicar = async (alvo: ReturnType<Page['locator']>) => {
    await page.waitForTimeout(reacao())
    await alvo.click()
  }
  await page.goto(`${VITRINE}?puzzle=luzesFusivelFora`)
  const caixa = page.locator('.qpz-int__fusivel[data-alvo="encaixe"]')
  const chaves = page.locator('.qpz-int__chave')
  const estado = page.locator('.tpz__estado')
  const aviso = page.locator('.tpz-aviso')
  const daMochila = (nome: string) => page.locator('.tpz-mochila').getByRole('button', { name: nome, exact: true })
  await expect(caixa).toBeVisible({ timeout: ESPERA })
  await expect(estado).toContainText('Sem força')
  await expect(page.locator('.qpz-int')).toHaveClass(/is-sem-forca/)
  await page.screenshot({ path: '../docs/qualidade-de-vida/depois/puzzle-fusivel-do-painel-01.png' })
  // Sem o fusível, o botão não faz nada: a recusa diz o que falta.
  await clicar(chaves.first())
  await expect(aviso).toContainText('falta o fusível', { timeout: ESPERA })
  // A corda não é o fusível.
  await clicar(daMochila('Corda de cânhamo'))
  await clicar(caixa)
  await expect(aviso).toContainText(/não encaixa/i, { timeout: ESPERA })
  // O fusível: tocar nele e na caixa tracejada.
  await clicar(daMochila('Fusível de rosca de latão'))
  await expect(daMochila('Fusível de rosca de latão')).toHaveAttribute('aria-pressed', 'true')
  await clicar(caixa)
  await expect(caixa).toHaveCount(0, { timeout: ESPERA })
  await expect(daMochila('Fusível de rosca de latão')).toHaveCount(0)
  await expect(page.locator('.qpz-int')).not.toHaveClass(/is-sem-forca/)
  await expect(estado).not.toContainText('Sem força')
  // Com força, o botão vira o lampião dele.
  const acesasAntes = await page.locator('.qpz-int__chave.is-aceso').count()
  await clicar(chaves.first())
  await expect.poll(() => page.locator('.qpz-int__chave.is-aceso').count(), { timeout: ESPERA }).not.toBe(acesasAntes)
  await semAnimacao(page)
  await page.screenshot({ path: '../docs/qualidade-de-vida/depois/puzzle-fusivel-do-painel-02.png' })
})
