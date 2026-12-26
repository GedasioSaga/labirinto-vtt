// O CANHÃO NA MÃO DA JOGADORA (25/12/2026), só com cliques e teclas: o mestre e duas jogadoras pela LAN de mentira
// (helpers/lanDeMentira.ts; nenhum setState, nenhuma store). A Bia, encostada no canhão do grupo, pega, mira e atira no
// orc; a Ana tenta o mesmo canhão e lê que está em uso; o mestre aplica o dano e desfaz, e a Bia lê as duas coisas. A Bia
// cai, o canhão fica livre para a Ana, e a Bia volta e pega de novo. No fim, o canhão inimigo atira, e as duas veem o aviso.
// No 2º teste, com a batalha ligada e a munição e a recarga ligadas pela ficha do objeto: fora da vez a Bia lê por quê; na
// vez, o tiro gasta a ação e uma bala da mochila dela, e o "Desfazer o tiro" devolve as duas.
//
// COMO RODAR: LAB_PORTA=1549 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome> npx playwright test e2e/canhao-da-jogadora.spec.ts --workers=1
// Com LAB_PRINTS=<pasta>, guarda as fotos das três telas.
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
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
/** O mestre joga numa tela grande: com os dois painéis abertos, o pátio inteiro cabe no mapa dele. */
const TELA_DO_MESTRE = { width: 1920, height: 1080 }
const BALA = 'Bala de canhão'
const PRINTS = process.env.LAB_PRINTS ?? ''
/** Parada em cima do alvo, a mira da muralha fecha bem antes disto. */
const MIRA_FECHA_MS = 3500
const NO_MAPA = 'canvas[data-camera]'
const NO_EDITOR = `.lb-editor__canvas ${NO_MAPA}`
type Ponto = { x: number; y: number }

const casas = (x: number, y: number): Ponto => ({ x: x * GRADE, y: y * GRADE })
const CANHAO = casas(3, 5)
const ORC = casas(13.5, 5.5)
/** Até onde a muralha alcança, reto para a direita: 17 casas a partir da boca. */
const PONTA_DO_ALCANCE = casas(21.5, 5)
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

/** Ao pegar, a vista abre até o alcance caber: quem mira espera o mapa parar, como gente faz. */
async function esperaAVista(pagina: Page): Promise<void> {
  let antes = ''
  await expect.poll(async () => {
    const agora = (await pagina.locator(NO_MAPA).first().getAttribute('data-camera')) ?? ''
    const parou = agora !== '' && agora === antes
    antes = agora
    return parou
  }, { intervals: [250] }).toBe(true)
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

/** Quantos px sobram entre o menu da vez e a barra do canhão, e entre ela e a borda da tela (o menor; negativo = coberta). */
async function sobraEntreMenuEBarra(pagina: Page): Promise<number> {
  const menu = await pagina.locator('.pp-batalha-menu > .bt-vez').boundingBox()
  const barra = await pagina.locator('.lb-canhao-barra').boundingBox()
  const largura = pagina.viewportSize()?.width ?? 0
  if (menu === null || barra === null) return Number.NEGATIVE_INFINITY
  return Math.min(barra.x - (menu.x + menu.width), largura - (barra.x + barra.width))
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

/** A vida do orc como o mestre a lê: o botão direito na ficha, a linha "Vida". */
async function conferirVidaDoOrc(mestre: Page, vida: string): Promise<void> {
  const noOrc = await naTela(mestre, NO_EDITOR, ORC)
  await mestre.mouse.click(noOrc.x, noOrc.y, { button: 'right' })
  await expect(mestre.getByRole('menu').getByRole('menuitem', { name: 'Vida' })).toContainText(vida, { timeout: ESPERA })
  await mestre.keyboard.press('Escape')
  await expect(mestre.getByRole('menu')).toHaveCount(0)
}

/** Quantos tiros com queda à vista o palco desta tela já desenhou. */
const tirosVistos = async (pagina: Page): Promise<number> => Number(await pagina.locator('canvas.lb-canhao-palco').getAttribute('data-tiros-vistos'))

test('A Bia atira no orc e a Ana espera; o mestre aplica e desfaz; a Bia cai e volta; o tiro inimigo avisa as duas', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  await mestre.setViewportSize(TELA_DO_MESTRE)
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
  await conferirVidaDoOrc(mestre, '500/500')
  await carta.getByRole('button', { name: 'Aplicar' }).click()
  await expect(carta.getByText('Aplicado.')).toBeVisible()
  await expect(bia.getByText('O seu tiro pegou Orc.')).toBeVisible({ timeout: ESPERA })
  await foto(bia, 'bia-resultado')
  await conferirVidaDoOrc(mestre, '340/500')
  await carta.getByRole('button', { name: 'Desfazer o tiro' }).click()
  await expect(bia.getByText('O mestre desfez o seu tiro.')).toBeVisible({ timeout: ESPERA })
  await expect(ana.getByText(/O seu tiro|desfez o seu tiro/)).toHaveCount(0)
  await conferirVidaDoOrc(mestre, '500/500')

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
  await foto(mestre, 'mestre-tiro-inimigo')
  await expect.poll(() => tirosVistos(bia), { timeout: ESPERA }).toBeGreaterThan(antes.bia)
  await expect.poll(() => tirosVistos(ana), { timeout: ESPERA }).toBeGreaterThan(antes.ana)
})

/** A mesma mesa, com a Corsária ligada a uma personagem de jogadora, mais lenta que o orc e com duas balas na mochila. */
function discoDaBatalha(): Record<string, string> {
  const arquivos = disco()
  const aventura = JSON.parse(arquivos[`${PASTA}/adventure.json`] ?? '{}') as { personagens: { atributos: Record<string, number> }[] } // as: o JSON que a linha de cima acabou de escrever
  const corsaria = { ...aventura.personagens[0], id: 'p-bia', tipo: 'jogador', nome: 'Corsária', atributos: { ...aventura.personagens[0]?.atributos, agilidade: 10 }, mochila: [{ id: 'balas', nome: BALA, quantidade: 2 }] }
  const comPersonagem = mapa()
  comPersonagem.tokens = comPersonagem.tokens.filter((t) => t.id !== 'tok-ana').map((t) => (t.id === 'tok-bia' ? { ...t, characterId: 'p-bia' } : t))
  return {
    ...arquivos,
    [`${PASTA}/map.json`]: serializeMap(comPersonagem),
    [`${PASTA}/adventure.json`]: JSON.stringify({ ...aventura, personagens: [...aventura.personagens, corsaria], mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }, null, 2),
  }
}

/** O mestre passa a vez (Mesa da batalha) até a de `nome`. */
async function vezDe(mestre: Page, nome: string): Promise<void> {
  const quem = mestre.locator('.bt-turno__quem')
  for (let passe = 0; passe < 5; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await mestre.getByRole('complementary', { name: 'Mesa da batalha' }).getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

test('Na batalha, com munição e recarga: fora da vez a Bia lê por quê; na vez, o tiro gasta a ação e uma bala, e desfazer devolve', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  await mestre.setViewportSize(TELA_DO_MESTRE)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: discoDaBatalha(), aventura: AVENTURA, codigo: 'CANH05', guardaAsGravacoes: true })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: TELA, espera: ESPERA })
  bia.setDefaultTimeout(15_000)
  await mestreAtribui(mestre, 'Bia', 'Corsária')

  // 1) O mestre liga a recarga e a munição na ficha do canhão.
  await pickTool(mestre, 'Selecionar')
  const noCanhao = await naTela(mestre, NO_EDITOR, CANHAO)
  await mestre.mouse.click(noCanhao.x, noCanhao.y)
  await mestre.getByRole('checkbox', { name: 'Demora para recarregar' }).check()
  await mestre.getByRole('checkbox', { name: 'Gasta munição' }).check()
  await expect(mestre.getByRole('combobox', { name: 'Item que ele gasta' })).toHaveValue(BALA)
  await foto(mestre, 'batalha-mestre-opcoes')

  // 2) A batalha começa pelo orc, o mais rápido.
  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  await vezDe(mestre, 'Orc')

  // 3) Fora da vez ela pega e mira; o tiro não sai, e ela lê por quê. A bala continua com ela.
  await bia.getByRole('button', { name: 'Pegar o canhão' }).click()
  await expect(bia.getByText(`${BALA}: 2`)).toBeVisible({ timeout: ESPERA })
  await esperaAVista(bia)
  const noOrc = await afastaAteVer(bia, ORC)
  await bia.mouse.move(noOrc.x, noOrc.y, { steps: 12 })
  await bia.waitForTimeout(MIRA_FECHA_MS)
  await bia.mouse.click(noOrc.x, noOrc.y)
  await expect(bia.getByText('Ainda não é a sua vez.')).toBeVisible({ timeout: ESPERA })
  await foto(bia, 'batalha-bia-fora-da-vez')
  await expect(bia.getByText(`${BALA}: 2`)).toBeVisible()
  await expect(mestre.locator('.lb-canhao-carta')).toHaveCount(0)

  // 4) Na vez dela o tiro sai: uma bala a menos e a recarga contando. O segundo tiro do turno é recusado.
  await vezDe(mestre, 'Corsária')
  // O menu da vez toma a esquerda, e a vista abre de novo ao lado dele: o alvo está à mão sem ela mexer no zoom.
  await expect.poll(async () => (await pontoDaCamera(bia, NO_MAPA, PONTA_DO_ALCANCE)).x, { timeout: ESPERA }).toBeLessThan(TELA.width)
  await esperaAVista(bia)
  await foto(bia, 'batalha-bia-na-vez')
  const naVez = await naTela(bia, NO_MAPA, ORC)
  // Como a barra pede: para o mouse e espera a mira fechar. Aberta, a bala pode cair a mais de uma casa e não pegar o orc.
  await bia.mouse.move(naVez.x, naVez.y, { steps: 12 })
  await bia.waitForTimeout(MIRA_FECHA_MS)
  await bia.mouse.click(naVez.x, naVez.y)
  await expect(bia.getByText(`${BALA}: 1`)).toBeVisible({ timeout: ESPERA })
  await expect(bia.getByText(/Recarregando: \d+ s/)).toBeVisible({ timeout: ESPERA })
  await foto(bia, 'batalha-bia-recarregando')
  await expect(bia.getByText(/Recarregando: \d+ s/)).toBeHidden({ timeout: ESPERA })
  await bia.mouse.click(naVez.x, naVez.y)
  await expect(bia.getByText('A ação deste turno já foi usada.')).toBeVisible({ timeout: ESPERA })
  await foto(bia, 'batalha-bia-sem-acao')
  // Na vez dela o menu da batalha está aberto: a barra do canhão fica ao lado dele, inteira, nas duas telas.
  for (const tela of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }]) {
    await bia.setViewportSize(tela)
    await expect.poll(() => sobraEntreMenuEBarra(bia)).toBeGreaterThanOrEqual(0)
    await foto(bia, `batalha-bia-menu-${tela.width}`)
  }
  await bia.setViewportSize(TELA)
  await expect(bia.getByText(`${BALA}: 1`)).toBeVisible()

  // 5) O mestre aplica e desfaz: a bala e a ação voltam, e ela atira de novo na mesma vez.
  const carta = mestre.locator('.lb-canhao-carta').first()
  await foto(mestre, 'batalha-mestre-carta')
  await expect(carta, 'com a mira fechada, a bala pega o orc').toContainText('Orc')
  await carta.getByRole('button', { name: 'Aplicar' }).click()
  await carta.getByRole('button', { name: 'Desfazer o tiro' }).click()
  await expect(bia.getByText(`${BALA}: 2`)).toBeVisible({ timeout: ESPERA })
  const deNovo = await naTela(bia, NO_MAPA, ORC)
  await bia.mouse.click(deNovo.x, deNovo.y)
  await expect(bia.getByText(`${BALA}: 1`)).toBeVisible({ timeout: ESPERA })
})
