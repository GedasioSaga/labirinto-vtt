// O CONSTRUTOR DE CIDADE, a jornada do mestre SÓ POR CLIQUES, com a jogadora na mesa. O mapa é LIDO do mestre, nunca escrito.
//   1. O botão Cidade abre a barra, e o mapa vazio convida.
//   2. Desenha um bairro, e ele se enche de ruas e casas.
//   3. Puxa um ponto da beira: o bairro cresce.
//   4. Um clique pega o quarteirão, outro a casa; Trocar põe outra casa no lugar.
//   5. O nome só vai à jogadora com a chave ligada.
//   6. Desfaz tudo, refaz, salva, sai e abre de novo: a cidade é a mesma e continua editável.
//
// COMO RODAR (de client/): npx playwright test e2e/construtor-jornada.spec.ts --workers=1
// Com CONSTRUTOR_PROVAS=<pasta>, grava as fotos.
import { mkdirSync } from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CHAVE = 'TESTE-CLAUDE Cidade do Construtor'
const LARA = 'Lara'
const TELA = { width: 1920, height: 1080 }
const PROVAS = process.env.CONSTRUTOR_PROVAS ?? ''
const GRADE = 50
const CASAS = { largura: 80, altura: 56 }
/** O bairro, em casas: os cantos de onde ele arrasta e para onde puxa um deles. */
const BAIRRO = { de: [18, 4], ate: [58, 27], puxa: [64, 31] } as const // as const: pontos de dois números
const NOME = 'Bairro das Redes'
const CONTA_MS = 60_000

const lara: Token = { id: 'lara', characterId: null, name: LARA, x: 40 * GRADE, y: 16 * GRADE, size: 1, image: null, color: '#e0c060' }

function disco(): Record<string, string> {
  const pasta = `C:/appdata/maps/${CHAVE}`
  const [w, h] = [CASAS.largura * GRADE, CASAS.altura * GRADE]
  const mapa: MapData = {
    ...createEmptyMap(CHAVE, CHAVE, CASAS.largura, CASAS.altura, GRADE),
    externa: true,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: w / 2, cy: h / 2, w, h }, op: 'add', modifiers: {} }],
    tokens: [lara],
  }
  const aventura = { version: 1, id: 'adv_construtor', name: CHAVE, startSceneId: 'cena', scenes: [{ id: 'cena', name: CHAVE, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${pasta}/map.json`]: serializeMap(mapa),
    [`${pasta}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

interface CidadeLida {
  readonly casas: number
  readonly bairros: number
  readonly ruas: number
  /** O contorno de cada bairro, e a casa de cada número: muda se a casa muda. */
  readonly forma: string
  readonly feitio: string
}
async function cidadeDoMapa(mestre: Page): Promise<CidadeLida> {
  return mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const { cidade, floor } = mapas.useMapStore.getState().map
    return { casas: cidade?.casas.length ?? 0, bairros: cidade?.bairros.length ?? 0, ruas: floor.length - 1, forma: JSON.stringify(cidade?.bairros.map((b) => b.contorno) ?? []), feitio: JSON.stringify(cidade?.construtor?.dados.tabelas.casas ?? []) }
  })
}

const naCasa = (page: Page, [x, y]: readonly [number, number]): Promise<{ x: number; y: number }> => naTela(page, x * GRADE, y * GRADE)
async function arrastar(page: Page, de: readonly [number, number], ate: readonly [number, number]): Promise<void> {
  const [a, b] = [await naCasa(page, de), await naCasa(page, ate)]
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 })
  await page.mouse.move(b.x, b.y, { steps: 4 })
  await page.mouse.up()
}
async function clicar(page: Page, onde: readonly [number, number]): Promise<void> {
  const { x, y } = await naCasa(page, onde)
  await page.mouse.click(x, y)
}
async function chegarPerto(page: Page, passos: number): Promise<void> {
  await page.mouse.move(930, 340)
  for (let k = 0; k < Math.abs(passos); k += 1) await page.mouse.wheel(0, passos > 0 ? -120 : 120)
  await page.waitForTimeout(3_000)
}
async function foto(page: Page, nome: string): Promise<void> {
  if (PROVAS === '') return
  mkdirSync(PROVAS, { recursive: true })
  await page.screenshot({ path: `${PROVAS}/${nome}.jpg`, type: 'jpeg', quality: 74 })
}
const barra = (page: Page): Locator => page.getByRole('toolbar', { name: 'Construtor de cidade' })
const ficha = (page: Page): Locator => page.locator('.lb-ctr-ficha')

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre desenha um bairro, muda a forma e uma casa, conta o nome, desfaz tudo, salva e abre de novo', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(600_000)
  mestre.setDefaultTimeout(30_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: CHAVE, codigo: 'CIDAD1', guardaAsGravacoes: true })
  const tela = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-lara', nome: LARA, viewport: { width: 1366, height: 768 }, espera: 180_000 })
  await mestreAtribui(mestre, LARA, LARA)

  // 1. A porta é uma só.
  await pickTool(mestre, 'Cidade')
  await expect(barra(mestre)).toBeVisible()
  await expect(mestre.getByRole('heading', { name: 'Desenhe o primeiro bairro' })).toBeVisible()
  await expect(barra(mestre).getByRole('button')).toHaveText(['Selecionar', 'Bairros', 'Ruas', 'Prédios', 'Verde', 'Chão', 'Apagar', 'Cidade pronta'])
  await foto(mestre, '01-convite')
  for (const [k, nome] of ['Ruas', 'Prédios', 'Verde', 'Chão', 'Apagar', 'Bairros'].entries()) {
    await barra(mestre).getByRole('button', { name: nome, exact: true }).click()
    await foto(mestre, `02-gaveta-${k + 1}-${nome.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}`)
  }

  // 2. O bairro se enche.
  await mestre.getByRole('radio', { name: 'Retângulo', exact: true }).click()
  await arrastar(mestre, BAIRRO.de, BAIRRO.ate)
  await expect(ficha(mestre).getByRole('heading', { level: 2 })).toHaveText('Casas simples', { timeout: CONTA_MS })
  await mestre.waitForTimeout(3_000)
  await foto(mestre, '03-bairro-escolhido')
  const nascido = await cidadeDoMapa(mestre)
  expect(nascido.casas).toBeGreaterThan(7)
  expect([nascido.bairros, nascido.ruas > 0]).toEqual([1, true])
  await expect(mestre.getByRole('heading', { name: 'Desenhe o primeiro bairro' })).toBeHidden()
  if (PROVAS !== '') {
    await chegarPerto(mestre, 3)
    await foto(mestre, '03-bairro-de-perto')
    await chegarPerto(mestre, -3)
  }

  // 3. A bolinha do canto puxa a beira.
  await arrastar(mestre, BAIRRO.ate, BAIRRO.puxa)
  await expect.poll(async () => (await cidadeDoMapa(mestre)).forma, { timeout: CONTA_MS }).not.toBe(nascido.forma)
  await mestre.waitForTimeout(2_000)
  await foto(mestre, '04-ponto-puxado')

  // O nome é dele, e a jogadora só lê com a chave ligada.
  await ficha(mestre).getByLabel('Nome do bairro').fill(NOME)
  await ficha(mestre).getByLabel('Nome do bairro').press('Enter')
  await expect(ficha(mestre).getByRole('heading', { level: 2 })).toHaveText(NOME, { timeout: CONTA_MS })
  await ficha(mestre).getByText('A jogadora conhece este bairro').click()
  await expect(ficha(mestre).getByRole('checkbox', { name: 'A jogadora conhece este bairro' })).toBeChecked({ timeout: CONTA_MS })
  await tela.waitForTimeout(3_000)
  await foto(tela, '07-tela-da-jogadora')

  // 4. Do bairro ao quarteirão e à casa: um clique de cada vez, no mesmo lugar.
  const casa = await mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const casas = mapas.useMapStore.getState().map.cidade?.construtor?.dados.tabelas.casas ?? []
    const perto = [...casas].sort((a, b) => Math.hypot(a.x - 40, a.y - 18) - Math.hypot(b.x - 40, b.y - 18))[0]
    return perto === undefined ? null : { x: perto.x, y: perto.y }
  })
  if (casa === null) throw new Error('sem casa')
  await chegarPerto(mestre, 3)
  const trilha = ficha(mestre).getByRole('list', { name: 'Onde você está' })
  await clicar(mestre, [casa.x, casa.y])
  await expect(trilha.locator('[aria-current]')).toHaveText('Quarteirão')
  await foto(mestre, '05-quarteirao')
  await mestre.waitForTimeout(600)
  await clicar(mestre, [casa.x, casa.y])
  await expect(trilha.locator('[aria-current]')).toHaveText('Casa')
  await foto(mestre, '06-casa')
  const antesDaTroca = (await cidadeDoMapa(mestre)).feitio
  await ficha(mestre).getByRole('button', { name: 'Trocar', exact: true }).click()
  await expect.poll(async () => (await cidadeDoMapa(mestre)).feitio, { timeout: CONTA_MS }).not.toBe(antesDaTroca)
  const pronta = await cidadeDoMapa(mestre)

  // 6. Um Ctrl+Z por gesto: trocar, a chave, o nome, a bolinha e o bairro.
  await mestre.mouse.move(960, 200)
  for (let k = 0; k < 5; k += 1) await mestre.keyboard.press('Control+z')
  await expect.poll(async () => (await cidadeDoMapa(mestre)).casas, { timeout: CONTA_MS }).toBe(0)
  for (let k = 0; k < 5; k += 1) await mestre.keyboard.press('Control+y')
  await expect.poll(async () => (await cidadeDoMapa(mestre)).feitio, { timeout: CONTA_MS }).toBe(pronta.feitio)

  await mestre.keyboard.press('Control+s')
  await mestre.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await mestre.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  const pergunta = mestre.getByRole('alertdialog')
  if (await pergunta.isVisible().catch(() => false)) await pergunta.getByRole('button').first().click()
  await mestre.getByRole('button', { name: /Carregar Mapa existente/ }).click()
  await mestre.getByRole('button', { name: new RegExp(CHAVE) }).click()
  await mestre.waitForSelector('canvas')
  await expect.poll(async () => (await cidadeDoMapa(mestre)).feitio, { timeout: CONTA_MS }).toBe(pronta.feitio)
  await pickTool(mestre, 'Cidade')
  await clicar(mestre, [casa.x, casa.y])
  await expect(ficha(mestre).getByRole('heading', { level: 2 })).toHaveText(NOME, { timeout: CONTA_MS })
  await foto(mestre, '08-aberta-de-novo')
})
