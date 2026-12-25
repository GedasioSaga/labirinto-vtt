// A AVENTURA DE FICHAS SOLTAS (24/12/2026): só com cliques, um mestre e duas jogadoras, com fichas criadas no mapa (sem
// personagem). Prova os cinco defeitos que uma sessão inteira achou:
//   1. a porta entre duas salas coladas (cada uma com a sua parede) abre passagem;
//   2. a ficha sem personagem usa o item da própria mochila;
//   3. as moedas que o cartão do baú diz que ela achou ficam com ela;
//   4. a alavanca que abre a passagem secreta a mostra, e antes dela a passagem é parede;
//   5. o convite da pesca se recusa: "Agora não" para uma, Esc para a outra.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts). O mestre é o app inteiro, cada jogadora é o player.html inteiro,
// e só o transporte é falso. As salas e a porta nascem do gesto do mestre. A store do mestre só é LIDA, para conferir
// onde a ficha parou e o que ela carrega.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/ficha-solta-na-aventura-jornada.spec.ts --workers=1
// Prints: LAB_PRINTS=<pasta>.
import { test, expect, type Page } from '@playwright/test'
import { efeitoDoModeloDeItem } from '../src/lib/batalha/mecanica/modelosDeItem'
import { novoDesafio } from '../src/lib/desafios'
import { efeitoParaDar } from '../src/lib/itemParaDar'
import { buildPin, createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { criarMovel } from '../src/lib/mobilia'
import { SISTEMA_ONE_PIECE } from '../src/lib/sistemaOnePiece'
import type { MapData, Token, Wall } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { livroDoMestre } from './helpers/livroDoMestre'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'only-on-failure' })

const AVENTURA = 'TESTE-CLAUDE Fichas soltas'
const PASTA = 'C:/appdata/maps/map_soltas'
const G = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const TOQUE_MS = 120
const PRINTS = process.env.LAB_PRINTS ?? ''

interface Ponto {
  x: number
  y: number
}
/** Um ponto do mapa, em casas. */
const em = (coluna: number, linha: number): Ponto => ({ x: coluna * G, y: linha * G })

// As duas salas ficam à esquerda do livro do mestre, que cobre o mapa da coluna 13 em diante: o arrasto que acabava
// embaixo dele não desenhava a segunda sala, e a jornada passava com uma só.
const DIVISA = 6
const SALAS = [
  [em(1, 7), em(DIVISA, 13)],
  [em(DIVISA, 7), em(11, 13)],
] as const
const LIA = em(4.5, 10.5)
const NARA = em(4.5, 9.5)
const BAU = em(3.5, 8.5)
const PORTA = em(DIVISA, 10.5)
const ALAVANCA = em(9.5, 9.5)
const PESCA = em(2.5, 12)
const PASSAGEM = 'parede-da-passagem'

function parede(id: string, a: Ponto, b: Ponto, door: Wall['door'] = null): Wall {
  return { id, x1: a.x, y1: a.y, x2: b.x, y2: b.y, blocksLight: true, blocksMove: true, door }
}

/** O que o mestre já tinha: a cripta secreta, com a passagem na parede de baixo, e as coisas do chão. As duas salas ele desenha na hora. */
function mapa(): MapData {
  const ficha = (id: string, name: string, p: Ponto, color: string): Token => ({ id, characterId: null, name, x: p.x, y: p.y, size: 1, image: null, color })
  const antidoto = { id: 'v-antidoto', nome: 'Antídoto', tipo: 'consumivel', empilhavel: true, itemId: 'antidoto-da-lia', quantidade: 2, ...efeitoParaDar({ efeito: efeitoDoModeloDeItem('antidoto', SISTEMA_ONE_PIECE) }) } as const
  const bau = criarMovel('bau', BAU, G, 'bau-1')
  const pesca = novoDesafio('pesca-1', 'pesca', { tipo: 'ponto', ...PESCA })
  const cripta = [em(6, 1), em(11, 1), em(11, 7), em(6, 7)]
  return {
    ...createEmptyMap('map_soltas', AVENTURA, 24, 14, G),
    regions: [{ id: 'r-cripta', tag: 'sala', fillColor: '#3b3340', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: 'Cripta' }, points: cripta }],
    walls: [
      parede('borda-n', em(0, 0), em(24, 0)),
      parede('borda-l', em(24, 0), em(24, 14)),
      parede('borda-s', em(24, 14), em(0, 14)),
      parede('borda-o', em(0, 14), em(0, 0)),
      parede('c-n', em(6, 1), em(11, 1)),
      parede('c-l', em(11, 1), em(11, 7)),
      parede('c-o', em(6, 7), em(6, 1)),
      parede('c-s1', em(6, 7), em(8, 7)),
      parede(PASSAGEM, em(8, 7), em(9, 7), { open: false, locked: false, kind: 'normal', secret: true }),
      parede('c-s2', em(9, 7), em(11, 7)),
    ],
    props: [{ ...bau, conteudo: { itens: [], moedas: 20, armadilha: null, fechadura: { tipo: 'senha', dificuldade: 'normal', senha: '7' } } }],
    pins: [{ ...buildPin('alavanca-1', ALAVANCA, 'alavanca'), portaLigada: PASSAGEM }],
    desafios: [pesca],
    tokens: [{ ...ficha('tok-lia', 'Lia', LIA, '#3cff00'), mochila: [antidoto], conditions: ['envenenado'] }, ficha('tok-nara', 'Nara', NARA, '#00b7ff')],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_soltas', name: AVENTURA, startSceneId: 's-soltas', scenes: [{ id: 's-soltas', name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece' }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O ponto do mapa na tela, com a câmera parada. */
async function naTelaParada(page: Page, p: Ponto): Promise<Ponto> {
  let antes = ''
  await expect
    .poll(
      async () => {
        const agora = JSON.stringify(await naTela(page, p.x, p.y))
        const parada = agora === antes
        antes = agora
        return parada
      },
      { intervals: [300], timeout: ESPERA, message: 'a câmera do mapa não parou' },
    )
    .toBe(true)
  return naTela(page, p.x, p.y)
}

async function tocar(page: Page, p: Ponto): Promise<void> {
  const alvo = await naTelaParada(page, p)
  await page.mouse.move(alvo.x, alvo.y)
  await page.mouse.down()
  await page.waitForTimeout(TOQUE_MS)
  await page.mouse.up()
}

async function arrastar(page: Page, de: Ponto, para: Ponto): Promise<void> {
  const a = await naTelaParada(page, de)
  const b = await naTela(page, para.x, para.y)
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.waitForTimeout(TOQUE_MS)
  await page.mouse.move(b.x, b.y, { steps: 20 })
  await page.waitForTimeout(TOQUE_MS)
  await page.mouse.up()
}

/** A ficha no mapa do mestre: onde parou e o que carrega (só leitura). */
async function noMestre(mestre: Page, id: string): Promise<{ x: number; y: number; moedas: number; antidotos: number; condicoes: readonly string[] }> {
  return mestre.evaluate(async (id) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const t = mapas.useMapStore.getState().map.tokens.find((outra) => outra.id === id)
    if (t === undefined) throw new Error(`sem a ficha ${id}`)
    return { x: t.x / 50, y: t.y / 50, moedas: t.moedas ?? 0, antidotos: t.mochila?.[0] === undefined ? 0 : (t.mochila[0].quantidade ?? 1), condicoes: t.conditions ?? [] }
  }, id)
}

/** As salas que o mestre desenhou (a cripta, que já estava no mapa, fica fora) e quantas paredes inteiras correm pela divisa, em casas (só leitura). */
async function salasDesenhadas(mestre: Page): Promise<{ caixas: string[]; naDivisa: number }> {
  return mestre.evaluate(async (divisa) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const { regions, walls } = mapas.useMapStore.getState().map
    const caixas = regions
      .filter((r) => r.room !== undefined && r.id !== 'r-cripta')
      .map((r) => {
        const [xs, ys] = [r.points.map((p) => p.x / 50), r.points.map((p) => p.y / 50)]
        return `${Math.min(...xs)},${Math.min(...ys)} a ${Math.max(...xs)},${Math.max(...ys)}`
      })
    const donas = new Set(walls.filter((w) => w.x1 === divisa * 50 && w.x2 === divisa * 50 && Math.min(w.y1, w.y2) >= 7 * 50).map((w) => w.regionId))
    return { caixas: caixas.sort(), naDivisa: donas.size }
  }, DIVISA)
}

/** A jogadora arrasta a ficha dela de onde está no mestre até `para` (o esbarrão pode ter deixado a ficha no meio do caminho). */
async function levar(mestre: Page, jogadora: Page, id: string, para: Ponto): Promise<void> {
  await jogadora.waitForTimeout(600)
  const { x, y } = await noMestre(mestre, id)
  if (Math.hypot(x * G - para.x, y * G - para.y) < G / 10) return
  await arrastar(jogadora, em(x, y), para)
  await jogadora.waitForTimeout(600)
}

async function foto(page: Page, nome: string): Promise<void> {
  if (PRINTS !== '') await page.screenshot({ path: `${PRINTS}/${nome}.png` })
}

test.afterEach(fecharAsJogadoras)

test('duas salas coladas, a mochila, o baú, a passagem da alavanca e o convite da pesca, com fichas sem personagem', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'SOLTA1', guardaAsGravacoes: false })
  const ana = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-ana', nome: 'Ana', viewport: TELA, espera: ESPERA })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: TELA, espera: ESPERA })
  for (const jogadora of [ana, bia]) jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain('Bia')

  // 1) O mestre desenha as duas salas coladas e põe a porta na parede do meio. Fechada, a Lia não passa; aberta, passa.
  for (const [de, ate] of SALAS) {
    await pickTool(mestre, 'Sala')
    await arrastar(mestre, de, ate)
  }
  // As duas salas existem mesmo, coladas, e cada uma tem a parede dela na divisa: sem isso a porta não prova nada.
  await expect.poll(() => salasDesenhadas(mestre), { timeout: ESPERA, message: 'o mestre desenhou duas salas coladas' }).toEqual({ caixas: ['1,7 a 6,13', '6,7 a 11,13'], naDivisa: 2 })
  await pickTool(mestre, 'Porta')
  await tocar(mestre, PORTA)
  await pickTool(mestre, 'Selecionar')
  await foto(mestre, '1-mestre-salas-e-porta')
  await mestreAtribui(mestre, 'Ana', 'Lia')
  await mestreAtribui(mestre, 'Bia', 'Nara')
  await levar(mestre, ana, 'tok-lia', em(8.5, 10.5))
  expect((await noMestre(mestre, 'tok-lia')).x, 'com a porta fechada a Lia fica na primeira sala').toBeLessThan(DIVISA)
  const naPorta = await naTelaParada(mestre, PORTA)
  await mestre.mouse.click(naPorta.x, naPorta.y, { button: 'right' })
  await mestre.getByRole('menu', { name: 'Porta' }).getByRole('menuitem', { name: 'Abrir', exact: true }).click()
  await levar(mestre, ana, 'tok-lia', em(8.5, 10.5))
  // A segunda sala é fechada em volta (a passagem da cripta ainda é parede): estar no meio dela é ter passado pela porta.
  await expect.poll(async () => (await noMestre(mestre, 'tok-lia')).x, { timeout: ESPERA, message: 'a porta aberta entre as salas coladas deveria deixar passar' }).toBeCloseTo(8.5, 1)
  await foto(ana, '1-ana-passou')

  // 2) A Lia, sem personagem e envenenada, usa em si o Antídoto da própria mochila.
  await ana.keyboard.press('i')
  const inventario = ana.getByRole('dialog', { name: 'Inventário' })
  await inventario.getByRole('grid', { name: 'Itens de Lia' }).getByRole('button', { name: /^Antídoto/ }).click()
  await inventario.getByRole('button', { name: 'Usar em mim ou num colega' }).click()
  await inventario.getByRole('button', { name: 'Em mim', exact: true }).click()
  await expect.poll(async () => noMestre(mestre, 'tok-lia'), { timeout: ESPERA }).toMatchObject({ antidotos: 1, condicoes: [] })
  await expect(ana.getByText('Esta ficha não é sua')).toHaveCount(0)
  await foto(ana, '2-ana-antidoto')
  await inventario.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(inventario).toHaveCount(0)

  // 3) A Nara abre o baú com a senha: as 20 moedas do cartão ficam na bolsa dela.
  await tocar(bia, BAU)
  const tranca = bia.getByRole('dialog', { name: /trancado/ })
  await tranca.getByRole('button', { name: '7', exact: true }).click()
  await tranca.getByRole('button', { name: 'Confirmar a senha' }).click()
  await expect(bia.getByText(/20 moedas/).first()).toBeVisible({ timeout: ESPERA })
  await foto(bia, '3-bia-bau')
  await expect.poll(async () => (await noMestre(mestre, 'tok-nara')).moedas, { timeout: ESPERA, message: 'as moedas do cartão deveriam ficar com a Nara' }).toBe(20)
  await bia.getByRole('button', { name: /^Fechar/ }).last().click()

  // 4) A passagem secreta: antes da alavanca é parede; depois dela, a Lia entra na cripta.
  await levar(mestre, ana, 'tok-lia', em(8.5, 8.5))
  await expect.poll(async () => (await noMestre(mestre, 'tok-lia')).x, { timeout: ESPERA }).toBeCloseTo(8.5, 1)
  await levar(mestre, ana, 'tok-lia', em(8.5, 5.5))
  expect((await noMestre(mestre, 'tok-lia')).y, 'antes da alavanca, a passagem é parede').toBeGreaterThan(7)
  await levar(mestre, ana, 'tok-lia', em(8.5, 8.5))
  await tocar(ana, ALAVANCA)
  await ana.getByRole('button', { name: 'Puxar a alavanca' }).click()
  await expect(ana.getByText('Você puxou a alavanca')).toBeVisible({ timeout: ESPERA })
  await ana.keyboard.press('Escape')
  await foto(ana, '4-ana-passagem-aberta')
  await levar(mestre, ana, 'tok-lia', em(8.5, 5.5))
  await expect.poll(async () => (await noMestre(mestre, 'tok-lia')).y, { timeout: ESPERA, message: 'a passagem que a alavanca abriu deveria deixar passar' }).toBeLessThan(7)
  await expect(ana.getByText('Você não conhece o caminho')).toHaveCount(0)
  await foto(ana, '4-ana-na-cripta')

  // 5) O mestre chama para pescar; a Ana recusa no botão, a Bia no Esc, e as duas voltam ao mapa.
  await tocar(mestre, PESCA)
  const painel = livroDoMestre(mestre)
  await painel.getByRole('radiogroup', { name: 'Como começa' }).getByRole('radio', { name: 'Só você chama' }).click()
  const aoVivo = painel.getByRole('region', { name: 'Pesca ao vivo' })
  await aoVivo.getByRole('button', { name: 'Chamar para pescar' }).click()
  await aoVivo.getByRole('button', { name: 'Enviar convite' }).click()
  const convites = [ana, bia].map((jogadora) => jogadora.getByRole('dialog', { name: /^Desafio de pesca/ }))
  for (const convite of convites) await expect(convite).toBeVisible({ timeout: ESPERA })
  await foto(ana, '5-ana-convite')
  await convites[0]?.getByRole('button', { name: 'Agora não' }).click()
  await bia.keyboard.press('Escape')
  for (const convite of convites) await expect(convite).toHaveCount(0)
  await levar(mestre, bia, 'tok-nara', em(2.5, 10.5))
  await expect.poll(async () => (await noMestre(mestre, 'tok-nara')).x, { timeout: ESPERA, message: 'recusado o convite, o mapa volta a ser da Bia' }).toBeLessThan(4)
  await foto(mestre, '5-mestre-placar')
})
