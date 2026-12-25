/**
 * A JORNADA DO BLACKJACK, só com o mouse (24/12/2026): a Bia desafia o mestre (que faz a banca), o Caio e um robô. Clique
 * duplo, queda e volta, troca de cena no meio, o mestre larga a banca e o programa assume, até o placar final. Depois a
 * Bia joga sozinha contra a banca e abandona. `FOTOS_DA_JORNADA` = pasta para guardar as telas (sem ela, nenhuma).
 */
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token, Wall } from '../src/types/map'
import { abrirPaginaDaMesa, esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, servidorDeDev } from './helpers/medirNaJornada'

const FOTOS = process.env.FOTOS_DA_JORNADA
const foto = async (page: Page, nome: string): Promise<void> => {
  if (FOTOS !== undefined) await page.screenshot({ path: `${FOTOS}/${nome}.png` })
}
const TELA = { width: 1280, height: 720 }
const G = 50, W = 20 * G, H = 12 * G
const MESA = { x: 675, y: 325 }
const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null })
const ficha = (id: string, name: string, x: number, y: number, color: string): Token => ({ id, characterId: null, name, x, y, size: 1, image: null, color })
function mapa(id: string, nome: string, comMesa: boolean): MapData {
  return {
    ...createEmptyMap(id, nome, 20, 12, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: W / 2, cy: H / 2, w: W - 20, h: H - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('n', 0, 0, W, 0), parede('l', W, 0, W, H), parede('s', W, H, 0, H), parede('o', 0, H, 0, 0)],
    tokens: comMesa ? [ficha('tok-1', 'Lara', 575, 325, '#3cff00'), ficha('tok-2', 'Brom', 575, 425, '#ff8800')] : [],
    props: comMesa ? [{ id: 'mesa', src: '', x: MESA.x, y: MESA.y, width: 2 * G, height: G, rotation: 0, linkedMapPath: null, mobilia: 'mesaDeJogo' }] : [],
  }
}
const janela = (p: Page): Locator => p.locator('section.jm-janela--cartas')
const botao = (p: Page, nome: string | RegExp): Locator => janela(p).getByRole('button', { name: nome, exact: typeof nome === 'string' })
const minhasCartas = (p: Page): Promise<number> => janela(p).locator('.bj-eu .bj-carta').count()
const minhaMao = (p: Page): Promise<string | null> => janela(p).locator('.bj-eu .bj-mao').first().getAttribute('aria-label')
const comDoisCliques = async (p: Page, alvo: Locator, espera: number): Promise<void> => {
  const c = await alvo.boundingBox()
  if (c === null) throw new Error('botao sem caixa')
  await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2)
  await p.mouse.down(); await p.mouse.up()
  await p.waitForTimeout(espera)
  await p.mouse.down({ clickCount: 2 }); await p.mouse.up({ clickCount: 2 })
}

test.afterEach(async () => { await fecharAsJogadoras() })

test('blackjack: o mestre na banca, duas jogadoras e um robo, com queda, troca de cena e a banca largada', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(900_000)
  await mestre.setViewportSize(TELA)
  mestre.setDefaultTimeout(20_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  const erros: string[] = []
  const vigia = (q: string) => (p: Page) => { p.on('pageerror', (e) => erros.push(`${q}: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('file:///C:/appdata/midia/')) erros.push(`${q}: ${m.text()}`) }) }
  vigia('mestre')(mestre)
  const pasta = 'C:/appdata/maps/map_bj'
  const aventura = { version: 1, id: 'adv_bj', name: 'TESTE Blackjack', startSceneId: 's', scenes: [{ id: 's', name: 'Taverna', file: 'map.json' }, { id: 's2', name: 'Adega', file: 'scenes/s2/map.json' }] }
  const rede = await mestreAbreAMesa(mestre, { arquivos: { [`${pasta}/map.json`]: serializeMap(mapa('map_bj', 'TESTE Blackjack', true)), [`${pasta}/scenes/s2/map.json`]: serializeMap(mapa('map_adega', 'Adega', false)), [`${pasta}/adventure.json`]: JSON.stringify(aventura) }, aventura: 'TESTE Blackjack', codigo: 'PR21AB', guardaAsGravacoes: false })
  const entra = (clientId: string, nome: string) => jogadoraEntra(browser, baseURL, rede, { clientId, nome, viewport: TELA, espera: 20_000, antesDeAbrir: async (p) => vigia(nome)(p) })
  const bia = await entra('c-bia', 'Bia')
  const caio = await entra('c-caio', 'Caio')
  for (const p of [bia, caio]) p.setDefaultTimeout(20_000)
  await mestreAtribui(mestre, 'Bia', 'Lara')
  await mestreAtribui(mestre, 'Caio', 'Brom')
  await esconderColunaDireita(mestre)

  // 1. A Bia toca a mesa, poe o mestre na banca, chama o Caio e senta um robo.
  const canvas = bia.locator('canvas[data-camera]').first()
  await expect(canvas).toBeVisible({ timeout: 20_000 })
  const escolha = bia.getByRole('dialog', { name: 'Jogar nesta mesa' })
  const tocaAMesa = async (): Promise<void> => {
    for (let i = 0; i < 6 && (await escolha.count()) === 0; i += 1) {
      const caixa = await canvas.boundingBox()
      const [x = 0, y = 0, esc = 1] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
      const px = (caixa?.x ?? 0) + MESA.x * esc + x, py = (caixa?.y ?? 0) + MESA.y * esc + y
      if (px > 460 && px < 1190 && py > 30 && py < 690) { await bia.mouse.click(px, py); await bia.waitForTimeout(600) }
      if ((await escolha.count()) === 0) { await bia.getByRole('button', { name: 'Afastar' }).click(); await bia.waitForTimeout(400) }
    }
    await expect(escolha).toBeVisible()
    await escolha.getByRole('radio', { name: 'Blackjack', exact: true }).click()
  }
  await tocaAMesa()
  await expect(escolha.getByRole('radio', { name: 'O mestre', exact: true }), 'sem o mestre na mesa, ele nao faz a banca').toBeDisabled()
  await escolha.getByRole('checkbox', { name: 'Mestre' }).click()
  await escolha.getByRole('checkbox', { name: 'Caio' }).click()
  await escolha.getByRole('button', { name: 'Pôr um robô' }).click()
  await escolha.getByRole('radio', { name: 'O mestre', exact: true }).click()
  await escolha.getByRole('radio', { name: '5', exact: true }).click()
  await foto(bia, 'bj1-bia-desafia')
  await escolha.getByRole('button', { name: 'Desafiar' }).click()
  for (const p of [mestre, caio]) {
    const convite = p.getByRole('dialog', { name: 'Bia te desafia para Blackjack' })
    await expect(convite).toContainText('A banca: O mestre')
    await p.waitForTimeout(450) // a mao de gente: o cartao nasce surdo por 300 ms
    await convite.getByRole('button', { name: 'Aceitar' }).click()
  }
  for (const p of [bia, caio, mestre]) await expect(janela(p)).toBeVisible()
  await expect(janela(mestre)).toContainText('Você é a banca')
  await expect(janela(bia)).toContainText('Robô')

  // 2. As apostas, com clique duplo: a Bia aposta 70 uma vez so.
  await botao(bia, 'Somar 50').click()
  await botao(bia, 'Somar 20').click()
  const apostar = botao(bia, 'Apostar 70')
  // O INP daqui passa de 400 ms e engana: é o segundo clique do par, que a mesa ignora. Sem nada para pintar, ele dura até o
  // quadro seguinte. O primeiro, que aposta, responde em 24 a 32 ms no build de produção (24/12/2026).
  const medidaDaAposta = await medir(bia, 'blackjack-aposta', () => comDoisCliques(bia, apostar, 120))
  await expect(janela(bia).locator('.bj-circulo')).toContainText('70')
  await expect(janela(caio)).toContainText('apostou 70')
  const medidaDeDar = await medir(caio, 'blackjack-dar', async () => { await botao(caio, 'Repetir 20').click(); await expect.poll(() => minhasCartas(caio), { timeout: 15_000 }).toBeGreaterThan(1) })

  // 3. O que cada tela ve da banca: uma carta aberta e uma virada, ate para o mestre.
  const viradas = async (): Promise<number[]> => Promise.all([bia, caio, mestre].map((p) => janela(p).locator('.bj-banca').getByRole('img').count()))
  await expect.poll(() => minhasCartas(bia)).toBeGreaterThan(1)
  await bia.waitForTimeout(700)
  await foto(bia, 'bj2-bia-na-mesa')
  await foto(mestre, 'bj3-mestre-banca')
  const bancaDita = await Promise.all([bia, caio, mestre].map((p) => janela(p).locator('.bj-banca').getAttribute('aria-label')))

  const relato: string[] = []
  let pedidosDuplos = 0, vezes = 0
  /** Quem tem o que fazer, na ordem de olhar. Devolve o que foi feito. */
  const umLance = async (): Promise<string | null> => {
    for (const [p, nome] of [[bia, 'Bia'], [caio, 'Caio']] as const) {
      if ((await botao(p, /^Repetir \d+$/).count()) > 0) { await botao(p, /^Repetir \d+$/).click(); return `${nome} aposta` }
      if ((await botao(p, 'Sem seguro').count()) > 0) { await botao(p, 'Sem seguro').click(); return `${nome} sem seguro` }
      if ((await botao(p, 'Parar').count()) > 0) {
        const antes = await minhasCartas(p)
        const pontos = Number((await janela(p).locator('.bj-eu .bj-pontos').first().textContent())?.split(' ')[0])
        vezes += 1
        if (pontos <= 11) {
          // Clique duplo no Pedir: uma carta, e nao duas.
          await comDoisCliques(p, botao(p, 'Pedir'), 150)
          await p.waitForTimeout(500)
          pedidosDuplos += 1
          expect((await minhasCartas(p)) - antes, `${nome}: o clique duplo pede uma carta`).toBe(1)
          return `${nome} pede`
        }
        await botao(p, 'Parar').click()
        return `${nome} para`
      }
    }
    for (const nome of ['Virar a carta', 'Comprar', 'Pagar a mesa']) if ((await botao(mestre, nome).count()) > 0) { await botao(mestre, nome).click(); return `Mestre: ${nome}` }
    return null
  }
  const ate = async (acabou: () => Promise<boolean>, oque: string): Promise<void> => {
    for (let i = 0; i < 400; i += 1) {
      if (await acabou()) return
      const foi = await umLance().catch((e: Error) => { if (e.message.includes('clique duplo')) throw e; return null })
      if (foi !== null) relato.push(foi)
      await bia.waitForTimeout(foi === null ? 150 : 300)
    }
    throw new Error(`nao chegou: ${oque}. ${relato.slice(-12).join(' | ')}`)
  }
  const rodada = async (p: Page): Promise<number> => Number((await janela(p).locator('.bj-rodada strong').textContent()) ?? 0)

  // 4. A Bia joga a mao dela; o Caio cai e volta com a mesma mao.
  const maoDoCaio = await minhaMao(caio)
  await mestre.evaluate(() => window.__apEmitirTauri?.('net:peer', { clientId: 'c-caio', event: 'disconnected' }))
  await rede.sockets.get('c-caio')?.close()
  await expect(janela(bia)).toContainText('caiu')
  await foto(bia, 'bj4-caio-caiu')
  await expect(janela(caio)).toBeVisible()
  await expect(janela(bia).locator('.bj-lugar', { hasText: 'Caio' })).not.toContainText('caiu', { timeout: 30_000 })
  expect(await minhaMao(caio), 'a mesma mao na volta').toBe(maoDoCaio)

  // 5. O mestre faz a banca com a propria mao, ate a rodada 2.
  await ate(async () => (await botao(mestre, 'Virar a carta').count()) > 0 || (await rodada(bia)) > 1, 'a vez da banca')
  await ate(async () => (await rodada(bia)) === 2, 'a rodada 2')
  await mestre.waitForTimeout(400)

  // 6. No meio da rodada 2 o mestre minimiza e abre outra cena: a partida segue, e ele volta a ela.
  await botao(mestre, 'Minimizar').click()
  await abrirPaginaDaMesa(mestre, 'Cenas')
  const adega = mestre.getByRole('region', { name: 'Cenas' }).getByRole('button', { name: 'Adega', exact: true })
  await adega.click()
  await expect(adega).toHaveAttribute('aria-current', 'true')
  await ate(async () => (await rodada(bia)) === 2 && (await minhasCartas(bia)) > 0 && (await botao(bia, /^Repetir/).count()) === 0, 'cartas na rodada 2 com o mestre noutra cena')
  await foto(mestre, 'bj5-mestre-noutra-cena')
  await mestre.getByRole('button', { name: /Blackjack/ }).first().click()
  await expect(janela(mestre)).toBeVisible()
  await esconderColunaDireita(mestre)
  await ate(async () => (await rodada(bia)) === 3, 'a rodada 3')

  // 7. O mestre larga a banca: o programa assume, e a partida nao para.
  await botao(mestre, /^Sair da partida$|^Desistir$/).first().click()
  await janela(mestre).getByRole('alertdialog').getByRole('button').filter({ hasNotText: /Continuar|Ficar|Voltar/ }).first().click()
  await expect(janela(bia).locator('.bj-banca-nome')).toContainText('A banca')
  await expect(janela(bia).locator('.bj-banca-nome')).not.toContainText('Mestre')
  let medidaDaBanca = null as Awaited<ReturnType<typeof medir>> | null
  await ate(async () => {
    if (medidaDaBanca === null && (await rodada(bia)) === 4) medidaDaBanca = await medir(bia, 'blackjack-rodada', async () => { const r = await rodada(bia); for (let i = 0; i < 80 && (await rodada(bia)) === r && (await janela(bia).locator('.jm-fim').count()) === 0; i += 1) { await umLance().catch(() => null); await bia.waitForTimeout(150) } })
    return (await janela(bia).locator('.jm-fim').count()) > 0
  }, 'o placar final')
  await expect(janela(caio).locator('.jm-fim')).toBeVisible()
  await bia.waitForTimeout(400)
  await foto(bia, 'bj6-placar-bia')
  await foto(caio, 'bj7-placar-caio')
  const placar = await janela(bia).locator('.jm-fim').innerText()
  await janela(bia).locator('.jm-fim').getByRole('button', { name: 'Fechar' }).click()

  // 8. Sozinha contra a banca, na hora; e ela abandona no meio.
  await tocaAMesa()
  await escolha.getByRole('button', { name: 'Jogar', exact: true }).click()
  await expect(janela(bia)).toBeVisible()
  await botao(bia, 'Repetir 20').click()
  await expect.poll(() => minhasCartas(bia)).toBeGreaterThan(1)
  await botao(bia, /^Sair da partida$|^Desistir$/).first().click()
  await foto(bia, 'bj8-sozinha-saindo')
  await janela(bia).getByRole('alertdialog').getByRole('button').filter({ hasNotText: /Continuar|Ficar|Voltar/ }).first().click()
  await expect(janela(bia).locator('.jm-fim')).toBeVisible()

  console.log('BANCA DITA', JSON.stringify(bancaDita), 'imagens', JSON.stringify(await viradas().catch(() => [])))
  console.log('LANCES', relato.length, 'vezes', vezes, 'pedidos com clique duplo', pedidosDuplos, relato.slice(0, 30).join(' | '))
  console.log('PLACAR', JSON.stringify(placar))
  console.log('SERVIDOR DE DEV', await servidorDeDev(bia))
  for (const [q, m] of [['aposta', medidaDaAposta], ['dar', medidaDeDar], ['rodada', medidaDaBanca]] as const) console.log('MEDIDA', q, JSON.stringify(m === null ? null : { longtask: m.longtaskMaxMs, inp: m.inpMs, p95: m.frameP95Ms }))
  expect(bancaDita.every((d) => d?.includes('uma carta virada')), 'a carta virada fica virada em todas as telas').toBe(true)
  expect(pedidosDuplos, 'houve clique duplo no Pedir').toBeGreaterThan(0)
  expect(erros).toEqual([])
})
