// O CANHÃO NA MÃO DA JOGADORA (25/12/2026), só com cliques e teclas: o mestre e duas jogadoras pela LAN de mentira
// (helpers/lanDeMentira.ts; nenhum setState, nenhuma store). A Bia, encostada no canhão do grupo, pega, mira e atira no
// orc; a Ana tenta o mesmo canhão e lê que está em uso; o mestre aplica o dano e desfaz, e a Bia lê as duas coisas. A Bia
// cai, o canhão fica livre para a Ana, e a Bia volta e pega de novo. No fim, o canhão inimigo atira, e as duas veem o aviso.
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
/** O canhão inimigo, do outro lado do pátio, com a boca para elas; ele mira entre as duas. */
const INIMIGO = casas(17.5, 2.5)
const ENTRE_AS_DUAS = casas(3.5, 5)

const ficha = (id: string, name: string, onde: Ponto, color: string, characterId: string | null = null): Token => ({ id, characterId, name, ...onde, size: 1, image: null, color, health: { current: 200, max: 200 } }) as Token

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 20, 10, GRADE)
  const canhao = { id: 'p-canhao', src: '', ...CANHAO, width: 3 * GRADE, height: 1.5 * GRADE, rotation: 0, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos' } } as Prop
  const inimigo = { id: 'p-inimigo', src: '', ...INIMIGO, width: 3 * GRADE, height: 1.5 * GRADE, rotation: 180, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: { modelo: 'muralha', lado: 'inimigo', quem: 'mestre', alcance: 22 } } as Prop
  const chao = { id: 'chao', shape: { kind: 'rect' as const, cx: 10 * GRADE, cy: 5 * GRADE, w: 20 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add' as const, modifiers: {} }
  return { ...base, floor: [chao], props: [canhao, inimigo], tokens: [ficha('tok-bia', 'Corsária', casas(2.5, 6.5), '#3cff00'), ficha('tok-ana', 'Grumete', casas(2.5, 3.5), '#ffd23c'), ficha('tok-orc', 'Orc', ORC, '#c0392b', 'p-orc')] } as MapData
}

function disco(): Record<string, string> {
  const personagens = [{ id: 'p-orc', tipo: 'npc', nome: 'Orc', atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 500, sp: 50 }, maximos: { hp: 500, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_canhao_dela', name: AVENTURA, startSceneId: 'cena', scenes: [{ id: 'cena', name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2), 'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }) }
}

async function pontoDaCamera(pagina: Page, seletor: string, p: Ponto): Promise<Ponto> {
  const canvas = pagina.locator(seletor).first()
  await expect(canvas).toHaveAttribute('data-camera', /\d/)
  const [x, y, escala] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null || x === undefined || y === undefined || escala === undefined) throw new Error('o mapa não está na tela')
  return { x: caixa.x + x + p.x * escala, y: caixa.y + y + p.y * escala }
}

const caiNoMapa = (pagina: Page, seletor: string, p: Ponto): Promise<boolean> =>
  pagina.evaluate(([x, y, s]) => document.elementFromPoint(x, y)?.matches(s) === true, [p.x, p.y, seletor] as const)

/** O ponto do mundo na tela, pela câmera que o canvas publica; confere que o ponto cai mesmo no mapa. */
async function naTela(pagina: Page, seletor: string, p: Ponto): Promise<Ponto> {
  const ponto = await pontoDaCamera(pagina, seletor, p)
  expect(await caiNoMapa(pagina, seletor, ponto), `o ponto ${p.x},${p.y} deveria cair no mapa`).toBe(true)
  return ponto
}

/** Como gente faz: o alvo está longe, ela aperta o "Afastar" do mapa até ele aparecer. */
async function afastaAteVer(pagina: Page, p: Ponto): Promise<Ponto> {
  for (let i = 0; i < 8 && !(await caiNoMapa(pagina, NO_MAPA, await pontoDaCamera(pagina, NO_MAPA, p))); i += 1) {
    await pagina.getByRole('button', { name: 'Afastar' }).click()
    await pagina.waitForTimeout(400)
  }
  return naTela(pagina, NO_MAPA, p)
}

async function foto(pagina: Page, nome: string): Promise<void> {
  if (PRINTS !== '') await pagina.screenshot({ path: `${PRINTS}/${nome}.png` })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

/** Quantos tiros com queda à vista o palco desta tela já desenhou. */
const tirosVistos = async (pagina: Page): Promise<number> => Number(await pagina.locator('canvas.lb-canhao-palco').getAttribute('data-tiros-vistos'))

test('A Bia atira no orc e a Ana espera; o mestre aplica e desfaz; a Bia cai e volta; o tiro inimigo avisa as duas', async ({ page: mestre, browser, baseURL }) => {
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

  await foto(mestre, 'mestre-comeco')

  // 1) A Bia, encostada, pega o canhão. O botão some e a barra aparece.
  await foto(bia, 'bia-encostada')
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
  const noOrc = await afastaAteVer(bia, ORC)
  await bia.mouse.move(noOrc.x, noOrc.y, { steps: 12 })
  await bia.waitForTimeout(3500)
  await foto(bia, 'bia-mirando')
  await bia.mouse.click(noOrc.x, noOrc.y)
  for (const [nome, pagina] of [['bia', bia], ['ana', ana], ['mestre', mestre]] as const) {
    await expect(pagina.locator('canvas.lb-canhao-palco'), `a tela ${nome} deveria mostrar a queda`).toHaveAttribute('data-tiros-vistos', '1', { timeout: ESPERA })
    await foto(pagina, `${nome}-queda`)
  }

  // 5) A carta: o mestre aplica o dano e depois desfaz. A Bia só fica sabendo do resultado depois de cada decisão.
  const carta = mestre.locator('.lb-canhao-carta').first()
  await expect(carta.getByText('Tiro de Bia', { exact: false })).toBeVisible({ timeout: ESPERA })
  await expect(carta).toContainText('Orc')
  await expect(bia.getByText('O seu tiro pegou Orc.')).toHaveCount(0)
  await foto(mestre, 'mestre-carta')
  await carta.getByRole('button', { name: 'Aplicar' }).click()
  await expect(carta.getByText('Aplicado.')).toBeVisible()
  await expect(bia.getByText('O seu tiro pegou Orc.')).toBeVisible({ timeout: ESPERA })
  await foto(bia, 'bia-resultado')
  await carta.getByRole('button', { name: 'Desfazer o tiro' }).click()
  await expect(bia.getByText('O mestre desfez o seu tiro.')).toBeVisible({ timeout: ESPERA })
  await expect(ana.getByText(/O seu tiro|desfez o seu tiro/)).toHaveCount(0)

  // 6) A Bia cai: o canhão fica livre, e a Ana o pega pelo teclado. A Bia volta sozinha e, com ele livre, pega de novo.
  rede.fila = rede.fila.then(() => mestre.evaluate(() => window.__apEmitirTauri?.('net:peer', { clientId: 'c-bia', event: 'disconnected' })))
  await rede.sockets.get('c-bia')?.close()
  await expect(mestre.getByText('Bia está neste canhão')).toBeHidden({ timeout: ESPERA })
  await ana.getByRole('button', { name: 'Pegar o canhão' }).press('Enter')
  await expect(ana.getByRole('group', { name: 'Canhão de muralha' })).toBeVisible({ timeout: ESPERA })
  await expect(barra, 'a volta não devolve o canhão que está com a Ana').toBeHidden({ timeout: ESPERA })
  await ana.keyboard.press('Escape')
  await expect(ana.getByRole('button', { name: 'Pegar o canhão' })).toBeVisible({ timeout: ESPERA })
  await bia.getByRole('button', { name: 'Pegar o canhão' }).click({ timeout: 30_000 })
  await expect(barra).toBeVisible({ timeout: ESPERA })
  await bia.keyboard.press('Escape')

  // 7) O canhão inimigo, na mão do mestre, atira entre as duas: as duas telas desenham a queda e mandam correr.
  const noInimigo = await naTela(mestre, NO_EDITOR, INIMIGO)
  await mestre.mouse.click(noInimigo.x, noInimigo.y)
  await mestre.getByRole('button', { name: 'Pegar o canhão' }).click()
  const entreElas = await naTela(mestre, NO_EDITOR, ENTRE_AS_DUAS)
  await mestre.mouse.move(entreElas.x, entreElas.y, { steps: 12 })
  await mestre.waitForTimeout(3500)
  const antes = { bia: await tirosVistos(bia), ana: await tirosVistos(ana) }
  await mestre.mouse.click(entreElas.x, entreElas.y)
  await bia.waitForTimeout(500)
  await foto(bia, 'bia-tiro-inimigo')
  await foto(ana, 'ana-tiro-inimigo')
  await expect.poll(() => tirosVistos(bia), { timeout: ESPERA }).toBeGreaterThan(antes.bia)
  await expect.poll(() => tirosVistos(ana), { timeout: ESPERA }).toBeGreaterThan(antes.ana)
})
