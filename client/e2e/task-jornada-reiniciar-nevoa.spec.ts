// A NÉVOA DIVIDIDA COM QUEM FALTOU E O REINICIAR (item 25, 22/12/2026), só com cliques. A Ana sai da mesa, o Caio abre
// a Cripta, e ela volta conhecendo a Cripta porque o mestre ligou "Quem faltou recebe a névoa que o grupo abriu". Depois
// o mestre reinicia a névoa dela pela ficha (pergunta antes; "Manter" não muda nada) e a de todos, no pé do Grupo.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri, as duas jogadoras são o
// `player.html` inteiro, e só o transporte Rust é falso. Nenhum setState. O que cada uma conhece é o `data-explored-cells`
// da página dela. Só o relógio do mestre é adiantado: a ausência que conta é de 10 minutos.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/task-jornada-reiniciar-nevoa.spec.ts --workers=1
// Prints: LAB_PRINTS=<pasta>.
import { expect, test, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token, Wall } from '../src/types/map'
import { fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'NEVOA5'
const AVENTURA = 'TESTE-CLAUDE Reiniciar a névoa'
const PASTA = 'C:/appdata/maps/map_nevoa'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 15_000
/** Tempo para o mestre difundir e a tela dela assentar. */
const ASSENTAR_MS = 1_500
/** Mais que os 10 minutos de ausência que contam (`AUSENCIA_QUE_CONTA_MS`). */
const FORA_MS = 11 * 60_000
const PRINTS = process.env.LAB_PRINTS ?? ''

interface Ponto {
  x: number
  y: number
}

/** O Salão e a Cripta dividem uma parede, com a passagem embaixo: do lugar da Ana só se vê o Salão. */
const X_DA_PAREDE = 10 * GRADE
const ANA: Ponto = { x: 125, y: 125 }
const CAIO: Ponto = { x: 225, y: 425 }
const PASSAGEM: Ponto = { x: 625, y: 425 }
const FUNDO_DA_CRIPTA: Ponto = { x: 825, y: 125 }

declare global {
  interface Window {
    /** Quanto o relógio do mestre está adiantado (ms). */
    __adiantado?: number
  }
}

function sala(id: string, nome: string, x1: number, x2: number, cor: string): Region {
  return {
    id,
    tag: 'sala',
    fillColor: cor,
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: nome },
    points: [{ x: x1, y: 0 }, { x: x2, y: 0 }, { x: x2, y: 10 * GRADE }, { x: x1, y: 10 * GRADE }],
  }
}

function mapa(): MapData {
  const parede: Wall = { id: 'w-meio', x1: X_DA_PAREDE, y1: 0, x2: X_DA_PAREDE, y2: 8 * GRADE, blocksLight: true, blocksMove: true, door: null }
  const ficha = (nome: string, em: Ponto, color: string): Token => ({ id: `tok-${nome}`, characterId: null, name: nome, ...em, size: 1, image: null, color })
  return {
    ...createEmptyMap('map_nevoa', AVENTURA, 20, 10, GRADE),
    regions: [sala('r-salao', 'Salão', 0, X_DA_PAREDE, '#4a4335'), sala('r-cripta', 'Cripta', X_DA_PAREDE, 20 * GRADE, '#38454d')],
    walls: [parede],
    tokens: [ficha('Lara', ANA, '#3cff00'), ficha('Rui', CAIO, '#00b7ff')],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_nevoa', name: AVENTURA, startSceneId: 's1', scenes: [{ id: 's1', name: 'Salão e Cripta', file: 'map.json' }] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Quantas casinhas da névoa ela conhece, na página dela. */
async function conhecidas(jogadora: Page): Promise<number> {
  return Number(await jogadora.locator('[data-explored-cells]').first().getAttribute('data-explored-cells'))
}

/** O mestre arrasta a ficha pelo caminho. */
async function levar(mestre: Page, caminho: readonly Ponto[]): Promise<void> {
  const [de, ...resto] = caminho
  if (de === undefined) return
  const inicio = await naTela(mestre, de.x, de.y)
  await mestre.mouse.move(inicio.x, inicio.y)
  await mestre.mouse.down()
  for (const ponto of resto) {
    const ate = await naTela(mestre, ponto.x, ponto.y)
    await mestre.mouse.move(ate.x, ate.y, { steps: 10 })
  }
  await mestre.mouse.up()
  await mestre.waitForTimeout(ASSENTAR_MS)
}

/** A Ana fecha a página, e o Rust avisa o mestre que a conexão dela caiu. */
async function sair(rede: RedeDeMentira, jogadora: Page, clientId: string): Promise<void> {
  await jogadora.goto('about:blank')
  await rede.fila
  await rede.mestre.evaluate((id) => window.__apEmitirTauri?.('net:peer', { clientId: id, event: 'disconnected' }), clientId)
}

/** Ela abre a página de novo no mesmo navegador: a página lembra da mesa e volta sozinha ao assento dela. */
async function voltar(jogadora: Page): Promise<void> {
  await jogadora.goto('/player.html')
  await expect(jogadora.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
  await jogadora.waitForTimeout(ASSENTAR_MS)
}

/** Um print da jogadora com as duas salas à vista: o painel fechado e o mapa afastado. Sem `LAB_PRINTS`, não faz nada. */
async function fotoDoMapa(jogadora: Page, nome: string): Promise<void> {
  if (PRINTS === '') return
  const fechar = jogadora.getByRole('button', { name: 'Fechar painel' })
  if (await fechar.isVisible()) await fechar.click()
  const escala = async (): Promise<number> => Number(((await jogadora.locator('canvas[data-camera]').first().getAttribute('data-camera')) ?? '').split(' ')[2])
  await jogadora.mouse.move(20, TELA.height / 2)
  for (let i = 0; i < 20 && (await escala()) > 0.85; i += 1) {
    await jogadora.mouse.wheel(0, 100)
    await jogadora.waitForTimeout(100)
  }
  await jogadora.waitForTimeout(500)
  await fotoEm(PRINTS, jogadora, nome)
}

const painel = (mestre: Page): Locator => mestre.locator('#lb-rail-panel-room')

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('quem faltou recebe a névoa que o grupo abriu; reiniciar pergunta antes, fecha a dela e depois a de todos', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  await mestre.addInitScript(() => {
    const deVerdade = Date.now.bind(Date)
    Date.now = () => deVerdade() + (window.__adiantado ?? 0)
  })
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const ana = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-ana', nome: 'Ana', viewport: TELA, espera: ESPERA })
  await mestreAtribui(mestre, 'Ana', 'Lara')
  const caio = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-caio', nome: 'Caio', viewport: TELA, espera: ESPERA })
  await mestreAtribui(mestre, 'Caio', 'Rui')
  ana.setDefaultTimeout(ESPERA)
  caio.setDefaultTimeout(ESPERA)
  await expect(ana.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
  await expect(caio.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
  await mestre.waitForTimeout(ASSENTAR_MS)
  const soOQueElaVe = await conhecidas(ana)
  expect(soOQueElaVe).toBeGreaterThan(0)

  // O mestre deixa: a chave nasce desligada.
  const chave = painel(mestre).getByRole('switch', { name: 'Quem faltou recebe a névoa que o grupo abriu' })
  await expect(chave).toHaveAttribute('aria-checked', 'false')
  await chave.click()
  await expect(chave).toHaveAttribute('aria-checked', 'true')
  await fotoEm(PRINTS, mestre, 'mestre-1-chave-ligada')
  await fotoDoMapa(ana, 'ana-1-antes-de-sair')

  // Ana sai; Caio atravessa a passagem e abre a Cripta; passam 11 minutos no relógio do mestre.
  await sair(rede, ana, 'c-ana')
  await levar(mestre, [CAIO, PASSAGEM, FUNDO_DA_CRIPTA])
  const doCaio = await conhecidas(caio)
  await fotoDoMapa(caio, 'caio-1-abriu-a-cripta')
  await mestre.evaluate((ms) => {
    window.__adiantado = ms
  }, FORA_MS)
  await voltar(ana)
  const naVolta = await conhecidas(ana)
  await fotoDoMapa(ana, 'ana-2-de-volta')
  expect(naVolta, 'Ana deveria conhecer a Cripta que o Caio abriu').toBeGreaterThan(soOQueElaVe * 1.3)

  // A névoa dela, pela ficha: pergunta antes, o foco cai em "Manter", e "Manter" não muda nada.
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await painel(mestre).getByRole('button', { name: /^Ana — jogando/ }).click()
  const ficha = painel(mestre).getByRole('group', { name: 'Ficha de Ana' })
  await ficha.getByRole('radio', { name: 'Visão' }).click()
  const reiniciar = ficha.getByRole('button', { name: 'Reiniciar a névoa', exact: true })
  await reiniciar.click()
  const pergunta = ficha.getByRole('group', { name: 'Reiniciar a névoa de Ana' })
  await expect(pergunta).toContainText('Não dá para desfazer.')
  await expect(pergunta.getByRole('button', { name: 'Manter' })).toBeFocused()
  await pergunta.scrollIntoViewIfNeeded()
  await fotoEm(PRINTS, mestre, 'mestre-2-pergunta-da-ana')
  await pergunta.getByRole('button', { name: 'Manter' }).click()
  await expect(reiniciar).toBeFocused()
  await mestre.waitForTimeout(ASSENTAR_MS)
  expect(await conhecidas(ana)).toBe(naVolta)

  await reiniciar.click()
  await pergunta.getByRole('button', { name: 'Reiniciar', exact: true }).click()
  await expect(ficha.getByRole('status').filter({ hasText: 'A névoa de Ana foi reiniciada.' })).toBeVisible()
  await expect.poll(() => conhecidas(ana), { message: 'só o que a ficha dela vê agora' }).toBe(soOQueElaVe)
  await fotoEm(PRINTS, mestre, 'mestre-3-reiniciada')
  await fotoDoMapa(ana, 'ana-3-reiniciada')
  expect(await conhecidas(caio), 'a do Caio não muda').toBe(doCaio)

  // A de todos, no pé do Grupo: o Caio, que está na Cripta, esquece o Salão.
  await painel(mestre).getByRole('button', { name: 'Reiniciar a névoa de todos' }).click()
  const deTodos = painel(mestre).getByRole('group', { name: 'Reiniciar a névoa de todos' })
  await deTodos.getByRole('radio', { name: 'Todas as cenas' }).click()
  await expect(deTodos).toContainText('até para quem não está na mesa')
  await deTodos.scrollIntoViewIfNeeded()
  await fotoEm(PRINTS, mestre, 'mestre-4-pergunta-de-todos')
  await deTodos.getByRole('button', { name: 'Reiniciar', exact: true }).click()
  await expect(painel(mestre).getByRole('status').filter({ hasText: 'A névoa de 2 jogadores foi reiniciada.' })).toBeVisible()
  await expect.poll(() => conhecidas(caio), { message: 'o Caio esquece o Salão' }).toBeLessThan(doCaio * 0.9)
  expect(await conhecidas(ana)).toBe(soOQueElaVe)
  await fotoEm(PRINTS, mestre, 'mestre-5-todos-reiniciados')
  await fotoDoMapa(caio, 'caio-2-reiniciado')
})
