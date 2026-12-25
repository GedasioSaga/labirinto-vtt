// O CANHÃO NA MÃO DA JOGADORA (25/12/2026), só com cliques e teclas: o mestre e duas jogadoras pela LAN de mentira
// (helpers/lanDeMentira.ts; nenhum setState, nenhuma store). A Bia, encostada no canhão do grupo, pega, mira e atira no
// orc; a Ana tenta o mesmo canhão e lê que está em uso; a Bia cai e o canhão fica livre para a Ana.
//
// COMO RODAR: LAB_PORTA=1549 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome> npx playwright test e2e/canhao-da-jogadora.spec.ts --workers=1
// Com LAB_PRINTS=<pasta>, guarda as fotos das três telas.
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Prop, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Canhao da jogadora'
const CHAVE_DO_MAPA = 'map_canhao_dela'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const ESPERA = 10_000
const TELA = { width: 1280, height: 800 }
const PRINTS = process.env.LAB_PRINTS ?? ''
const NO_MAPA = 'canvas[data-camera]'
const NO_EDITOR = `.lb-editor__canvas ${NO_MAPA}`
type Ponto = { x: number; y: number }

const casas = (x: number, y: number): Ponto => ({ x: x * GRADE, y: y * GRADE })
const CANHAO = casas(3, 5)
const ORC = casas(13.5, 5.5)

const ficha = (id: string, name: string, onde: Ponto, color: string): Token => ({ id, characterId: null, name, ...onde, size: 1, image: null, color, health: { current: 200, max: 200 } }) as Token

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 20, 10, GRADE)
  const canhao = { id: 'p-canhao', src: '', ...CANHAO, width: 3 * GRADE, height: 1.5 * GRADE, rotation: 0, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos' } } as Prop
  const chao = { id: 'chao', shape: { kind: 'rect' as const, cx: 10 * GRADE, cy: 5 * GRADE, w: 20 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add' as const, modifiers: {} }
  return { ...base, floor: [chao], props: [canhao], tokens: [ficha('tok-bia', 'Corsária', casas(2.5, 6.5), '#3cff00'), ficha('tok-ana', 'Grumete', casas(2.5, 3.5), '#ffd23c'), ficha('tok-orc', 'Orc', ORC, '#c0392b')] } as MapData
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_canhao_dela', name: AVENTURA, startSceneId: 'cena', scenes: [{ id: 'cena', name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2), 'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }) }
}

/** O ponto do mundo na tela, pela câmera que o canvas publica; confere que o ponto cai mesmo no mapa. */
async function naTela(pagina: Page, seletor: string, p: Ponto): Promise<Ponto> {
  const canvas = pagina.locator(seletor).first()
  await expect(canvas).toHaveAttribute('data-camera', /\d/)
  const [x, y, escala] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null || x === undefined || y === undefined || escala === undefined) throw new Error('o mapa não está na tela')
  const ponto = { x: caixa.x + x + p.x * escala, y: caixa.y + y + p.y * escala }
  expect(await pagina.evaluate(([px, py, s]) => document.elementFromPoint(px, py)?.matches(s) === true, [ponto.x, ponto.y, seletor] as const), `o ponto ${p.x},${p.y} deveria cair no mapa`).toBe(true)
  return ponto
}

async function foto(pagina: Page, nome: string): Promise<void> {
  if (PRINTS !== '') await pagina.screenshot({ path: `${PRINTS}/${nome}.png` })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('A Bia pega o canhão, mira e acerta o orc; a Ana lê que está em uso; a Bia cai e a Ana o pega', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'CANH03', guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: TELA, espera: ESPERA })
  const ana = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-ana', nome: 'Ana', viewport: TELA, espera: ESPERA })
  for (const pagina of [bia, ana]) pagina.setDefaultTimeout(15_000)
  await mestreAtribui(mestre, 'Bia', 'Corsária')
  await mestreAtribui(mestre, 'Ana', 'Grumete')
  for (const pagina of [bia, ana]) await expect(pagina.locator(NO_MAPA).first()).toBeVisible({ timeout: ESPERA })

  // 1) A Bia, encostada, pega o canhão. O botão some e a barra aparece.
  await bia.getByRole('button', { name: 'Pegar o canhão' }).click()
  const barra = bia.getByRole('group', { name: 'Canhão de muralha' })
  await expect(barra).toBeVisible({ timeout: ESPERA })

  // 2) A Ana toca no mesmo canhão, no mapa, e lê por que não.
  const canhaoDaAna = await naTela(ana, NO_MAPA, CANHAO)
  await ana.mouse.click(canhaoDaAna.x, canhaoDaAna.y)
  await expect(ana.getByText('Outra pessoa está usando este canhão.')).toBeVisible({ timeout: ESPERA })
  await foto(ana, 'ana-em-uso')

  // 3) O mestre vê com quem está.
  await pickTool(mestre, 'Selecionar')
  const canhaoDoMestre = await naTela(mestre, NO_EDITOR, CANHAO)
  await mestre.mouse.click(canhaoDoMestre.x, canhaoDoMestre.y)
  await expect(mestre.getByText('Bia está neste canhão')).toBeVisible({ timeout: ESPERA })

  // 4) A Bia leva a mira ao orc, espera firmar e atira. As três telas desenham a queda.
  const noOrc = await naTela(bia, NO_MAPA, ORC)
  await bia.mouse.move(noOrc.x, noOrc.y, { steps: 12 })
  await bia.waitForTimeout(3500)
  await foto(bia, 'bia-mirando')
  await bia.mouse.click(noOrc.x, noOrc.y)
  for (const [nome, pagina] of [['bia', bia], ['ana', ana], ['mestre', mestre]] as const) {
    await expect(pagina.locator('canvas.lb-canhao-palco'), `a tela ${nome} deveria mostrar a queda`).toHaveAttribute('data-tiros-vistos', '1', { timeout: ESPERA })
    await foto(pagina, `${nome}-queda`)
  }

  // 5) A Bia cai: o canhão fica livre, e a Ana o pega pelo teclado.
  await bia.context().close()
  rede.fila = rede.fila.then(() => mestre.evaluate(() => window.__apEmitirTauri?.('net:peer', { clientId: 'c-bia', event: 'disconnected' })))
  await expect(mestre.getByText('Bia está neste canhão')).toBeHidden({ timeout: ESPERA })
  await ana.getByRole('button', { name: 'Pegar o canhão' }).press('Enter')
  await expect(ana.getByRole('group', { name: 'Canhão de muralha' })).toBeVisible({ timeout: ESPERA })
  await ana.keyboard.press('Escape')
  await expect(ana.getByRole('button', { name: 'Pegar o canhão' })).toBeVisible({ timeout: ESPERA })
})
