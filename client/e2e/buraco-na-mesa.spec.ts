/**
 * A JORNADA DO BURACO, só com o mouse (24/12/2026). Primeiro em dupla: a Bia chama o Caio e o mestre, põe um robô e
 * escolhe o Caio para jogar com ela; clique, arrasto, clique duplo, queda e volta, e o mestre sai (um robô assume).
 * Depois a dois, Bia contra Caio, até o placar final. Leva uns 25 minutos: rode com `--timeout=2600000`.
 * `FOTOS_DA_JORNADA` = pasta para guardar as telas (sem ela, nenhuma).
 */
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { jogosDeTres } from '../src/lib/jogosDeMesa/jogosDoBuraco'
import type { MapData, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, servidorDeDev, type Medida } from './helpers/medirNaJornada'

const FOTOS = process.env.FOTOS_DA_JORNADA
const foto = async (page: Page, nome: string): Promise<void> => {
  if (FOTOS !== undefined) await page.screenshot({ path: `${FOTOS}/${nome}.png` })
}
const TELA = { width: 1280, height: 720 }
const G = 50, W = 20 * G, H = 12 * G
const MESA = { x: 675, y: 325 }
const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null })
const ficha = (id: string, name: string, x: number, y: number, color: string): Token => ({ id, characterId: null, name, x, y, size: 1, image: null, color })
function mapa(): MapData {
  return {
    ...createEmptyMap('map_bu', 'TESTE Buraco', 20, 12, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: W / 2, cy: H / 2, w: W - 20, h: H - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('n', 0, 0, W, 0), parede('l', W, 0, W, H), parede('s', W, H, 0, H), parede('o', 0, H, 0, 0)],
    tokens: [ficha('tok-1', 'Lara', 575, 325, '#3cff00'), ficha('tok-2', 'Brom', 575, 425, '#ff8800')],
    props: [{ id: 'mesa', src: '', x: MESA.x, y: MESA.y, width: 2 * G, height: G, rotation: 0, linkedMapPath: null, mobilia: 'mesaDeJogo' }],
  }
}
const janela = (p: Page): Locator => p.locator('section.jm-janela--buraco')
const botao = (p: Page, nome: string | RegExp): Locator => janela(p).getByRole('button', { name: nome, exact: typeof nome === 'string' })
const naMao = (p: Page, carta: string): Locator => janela(p).locator(`.bu-mao [data-carta="${carta}"]`)
const maoDe = (p: Page): Promise<string[]> => janela(p).locator('.bu-mao [data-carta]').evaluateAll((els) => els.map((el) => el.getAttribute('data-carta') ?? ''))
const pode = async (p: Page, nome: string): Promise<boolean> => (await botao(p, nome).count()) === 1 && (await botao(p, nome).isEnabled())
const sinal = async (p: Page): Promise<string> => `${await janela(p).locator('.un-relato').textContent()}|${(await maoDe(p)).join()}|${await janela(p).locator('.bu-monte').textContent()}`
/** Um ponto a vista da carta, como gente mira: nas pontas do leque a carta esta torta e a vizinha cobre o resto. */
const ondeAparece = async (p: Page, carta: string): Promise<{ x: number; y: number }> => {
  const ponto = await naMao(p, carta).evaluate((el) => {
    const c = el.getBoundingClientRect()
    const vistos: { x: number; y: number }[] = []
    for (let y = c.top + 12; y < Math.min(c.bottom, innerHeight) - 4 && vistos.length < 40; y += 6) for (let x = c.left + 2; x < c.right - 2; x += 4) if (document.elementFromPoint(x, y)?.closest('[data-carta]') === el) vistos.push({ x, y })
    return vistos[Math.floor(vistos.length / 2)] ?? null
  })
  if (ponto === null) throw new Error(`carta coberta ${carta}`)
  return ponto
}
const clicaNaCarta = async (p: Page, carta: string): Promise<void> => { const c = await ondeAparece(p, carta); await p.mouse.click(c.x, c.y) }
/** A marcada sobe: na faixa que ela deixa embaixo aparece a vizinha, e o clique ali tem de ser da vizinha. */
const embaixoDaMarcada = (p: Page, carta: string): Promise<string | null> =>
  naMao(p, carta).evaluate((el) => {
    const corpo = el.firstElementChild?.getBoundingClientRect()
    return corpo === undefined ? null : (document.elementFromPoint(corpo.left + 12, corpo.bottom + 6)?.closest('[data-carta]')?.getAttribute('data-carta') ?? null)
  })
const comDoisCliques = async (p: Page, alvo: Locator, espera: number): Promise<void> => {
  const c = await alvo.boundingBox()
  if (c === null) throw new Error('botao sem caixa')
  await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2)
  await p.mouse.down(); await p.mouse.up()
  await p.waitForTimeout(espera)
  await p.mouse.down({ clickCount: 2 }); await p.mouse.up({ clickCount: 2 })
}

test.afterEach(async () => { await fecharAsJogadoras() })

test('buraco: em dupla com o mestre e um robo, e a dois ate o placar final', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(2_600_000)
  await mestre.setViewportSize(TELA)
  mestre.setDefaultTimeout(20_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  const erros: string[] = []
  const vigia = (q: string) => (p: Page) => { p.on('pageerror', (e) => erros.push(`${q}: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('file:///C:/appdata/midia/')) erros.push(`${q}: ${m.text()}`) }) }
  vigia('mestre')(mestre)
  const pasta = 'C:/appdata/maps/map_bu'
  const aventura = { version: 1, id: 'adv_bu', name: 'TESTE Buraco', startSceneId: 's', scenes: [{ id: 's', name: 'Taverna', file: 'map.json' }] }
  const rede = await mestreAbreAMesa(mestre, { arquivos: { [`${pasta}/map.json`]: serializeMap(mapa()), [`${pasta}/adventure.json`]: JSON.stringify(aventura) }, aventura: 'TESTE Buraco', codigo: 'BU24RA', guardaAsGravacoes: false })
  const entra = (clientId: string, nome: string) => jogadoraEntra(browser, baseURL, rede, { clientId, nome, viewport: TELA, espera: 20_000, antesDeAbrir: async (p) => vigia(nome)(p) })
  const bia = await entra('c-bia', 'Bia')
  const caio = await entra('c-caio', 'Caio')
  for (const p of [bia, caio]) p.setDefaultTimeout(20_000)
  await mestreAtribui(mestre, 'Bia', 'Lara')
  await mestreAtribui(mestre, 'Caio', 'Brom')
  await esconderColunaDireita(mestre)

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
    await escolha.getByRole('radio', { name: 'Buraco', exact: true }).click()
  }

  const relato: string[] = []
  const conta = { baixou: 0, completou: 0, lixo: 0, duplos: 0, arrastos: 0, maos: 1 }
  const medidas: Record<string, Medida> = {}
  const depoisDe = async (p: Page, age: () => Promise<void>): Promise<void> => {
    const antes = await sinal(p)
    await age()
    await expect.poll(() => sinal(p), { timeout: 10_000 }).not.toBe(antes)
    await p.waitForTimeout(320)
  }
  const arrasta = async (p: Page, carta: string, alvo: Locator): Promise<void> => {
    const de = await ondeAparece(p, carta), para = await alvo.boundingBox()
    if (para === null) throw new Error('arrasto sem caixa')
    await p.mouse.move(de.x, de.y); await p.mouse.down()
    await p.mouse.move((de.x + para.x) / 2, (de.y + para.y) / 2, { steps: 6 })
    await p.mouse.move(para.x + para.width / 2, para.y + para.height / 2, { steps: 6 })
    await p.waitForTimeout(80)
  }
  const NAIPES: Record<string, string> = { o: 'ouros', e: 'espadas', c: 'copas', p: 'paus' }
  const naipe = (c: string) => c[0] ?? '', valor = (c: string) => 'A23456789TJQK'.indexOf((c.slice(1).split('.')[0] ?? '').replace('10', 'T'))
  /** A vez inteira de quem esta na tela, so com o que ela mostra. */
  const jogaAVez = async (p: Page, quem: string): Promise<void> => {
    const muitoLixo = Number(/(\d+) carta/.exec((await janela(p).locator('.bu-lixo').textContent()) ?? '')?.[1] ?? 0)
    if (await pode(p, 'Comprar')) {
      if ((await pode(p, 'Levar o lixo')) && muitoLixo >= 3) {
        const age = async (): Promise<void> => { await botao(p, 'Levar o lixo').click(); if (muitoLixo > 12) { await p.waitForTimeout(350); await botao(p, 'Sim, levar').click() } }
        await depoisDe(p, async () => { if (medidas.lixo === undefined && muitoLixo >= 5) medidas.lixo = await medir(p, 'buraco-lixo', age); else await age() })
        conta.lixo += 1; relato.push(`${quem} lixo ${muitoLixo}`)
      } else if (conta.duplos < 6) {
        // Clique duplo em Comprar: uma carta, e nada marcado nem descartado.
        const antes = (await maoDe(p)).length
        await depoisDe(p, () => comDoisCliques(p, botao(p, 'Comprar'), 120))
        await p.waitForTimeout(400)
        conta.duplos += 1
        expect((await maoDe(p)).length - antes, `${quem}: o clique duplo compra uma carta`).toBe(1)
        expect(await janela(p).locator('.bu-carta--marcada').count(), `${quem}: o segundo clique nao marca`).toBe(0)
      } else await depoisDe(p, () => botao(p, 'Comprar').click())
    }
    // Com a mao cheia: arruma dos dois jeitos, leva uma carta pela mesa e solta fora.
    if (medidas.maoCheia === undefined && (await maoDe(p)).length >= 18) {
      medidas.maoCheia = await medir(p, 'buraco-mao-cheia', async () => {
        await botao(p, 'Por sequência').click(); await p.waitForTimeout(250)
        await botao(p, 'Por naipe').click(); await p.waitForTimeout(250)
        const de = await ondeAparece(p, (await maoDe(p))[9] ?? '')
        await p.mouse.move(de.x, de.y); await p.mouse.down()
        await p.mouse.move(640, 300, { steps: 20 }); await p.mouse.move(640, 24, { steps: 12 }); await p.mouse.up()
        await p.waitForTimeout(300)
      })
      await foto(p, 'bu11-mao-cheia')
      expect(medidas.maoCheia.longtaskMaxMs, 'nenhuma travada com a mao cheia').toBeLessThan(200)
    }
    // Baixa cada jogo de tres (sem gastar curinga) que o botao aceitar.
    for (let i = 0; i < 6; i += 1) {
      const mao = await maoDe(p)
      const tres = jogosDeTres(mao, false).filter((j) => j.every((c) => naipe(c) !== 'x' && valor(c) !== 1)).slice(0, 1)[0]
      if (tres === undefined) break
      // Leva junto as vizinhas da mesma sequencia.
      const leva = [...tres]
      for (let mudou = true; mudou; ) { mudou = false; for (const c of mao) { if (leva.includes(c) || naipe(c) !== naipe(leva[0] ?? '') || leva.some((l) => valor(l) === valor(c))) continue; const vs = leva.map(valor); if (valor(c) === Math.min(...vs) - 1 && valor(c) > 1 || valor(c) === Math.max(...vs) + 1) { leva.push(c); mudou = true } } }
      for (const c of leva) await clicaNaCarta(p, c)
      if (!(await pode(p, 'Baixar jogo'))) { await p.keyboard.press('Escape'); for (const c of leva) if ((await naMao(p, c).getAttribute('aria-pressed')) === 'true') await clicaNaCarta(p, c); break }
      const age = () => botao(p, 'Baixar jogo').click()
      if (conta.arrastos < 2 && leva.length <= 4) {
        await depoisDe(p, async () => { await arrasta(p, leva[0] ?? '', janela(p).locator('.bu-lado').first().locator('.bu-cabecalho')); if (conta.arrastos === 0) await foto(p, 'bu3-arrastando'); await p.mouse.up() })
        conta.arrastos += 1
      } else await depoisDe(p, async () => { if (medidas.baixar === undefined) medidas.baixar = await medir(p, 'buraco-baixar', age); else await age() })
      // Pela conta, e nao pela carta: de duas iguais, sai a que o motor escolher. Mao vazia pega o morto.
      await expect.poll(async () => { const ha = (await maoDe(p)).length; return ha === mao.length - leva.length || (mao.length === leva.length && ha === 11) }, { timeout: 15_000 }).toBe(true)
      await p.waitForTimeout(320)
      conta.baixou += 1; relato.push(`${quem} baixou ${leva.length}`)
    }
    // Completa o que acender; o curinga so quando a mao ja esta curta.
    for (let i = 0; i < 12; i += 1) {
      let foi = false
      const nomesDosJogos = (await janela(p).locator('.bu-lado').first().locator('.bu-jogo').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? ''))).join(' ')
      for (const c of await maoDe(p)) {
        if (naipe(c) !== 'x' && valor(c) !== 1 && !nomesDosJogos.includes(NAIPES[naipe(c)] ?? '?')) continue
        const curinga = naipe(c) === 'x' || valor(c) === 1
        if (curinga && (await maoDe(p)).length > 6) continue
        await clicaNaCarta(p, c)
        const acesos = janela(p).locator('.bu-jogo--aceso')
        if ((await acesos.count()) > 0) {
          await depoisDe(p, () => acesos.first().click({ position: { x: 12, y: 12 } }))
          conta.completou += 1; relato.push(`${quem} completou`); foi = true
          break
        }
        if ((await naMao(p, c).count()) === 1 && (await naMao(p, c).getAttribute('aria-pressed')) === 'true') await clicaNaCarta(p, c)
      }
      if (!foi) break
    }
    if ((await janela(p).locator('.bu-contas, .jm-fim').count()) > 0) return
    // Descarta a mais solta.
    const mao = await maoDe(p)
    const nota = (c: string) => (naipe(c) === 'x' || valor(c) === 1 ? 99 : mao.filter((d) => d !== c && naipe(d) === naipe(c) && Math.abs(valor(d) - valor(c)) <= 2).length * 10 + (valor(c) === 0 ? 3 : 0))
    for (const c of [...mao].sort((a, b) => nota(a) - nota(b))) {
      await clicaNaCarta(p, c)
      if (await pode(p, 'Descartar')) {
        await depoisDe(p, async () => { if (conta.arrastos === 2) { conta.arrastos += 1; await arrasta(p, c, janela(p).locator('.bu-lixo')); await p.mouse.up() } else await botao(p, 'Descartar').click() })
        relato.push(`${quem} descartou ${c}`)
        return
      }
      if ((await naMao(p, c).getAttribute('aria-pressed')) === 'true') await clicaNaCarta(p, c)
    }
    if ((await janela(p).locator('.bu-contas, .jm-fim').count()) === 0) throw new Error(`${quem} ficou sem o que descartar: ${mao.join(' ')}`)
  }
  const naVez = async (p: Page): Promise<boolean> => (await janela(p).locator('.bu-barra .un-eu-vez').textContent().catch(() => '')) === 'Sua vez'

  // ---------------------------------------------------------------- 1. em dupla, com o mestre e um robo
  await tocaAMesa()
  await escolha.getByRole('checkbox', { name: 'Mestre' }).click()
  await escolha.getByRole('checkbox', { name: 'Caio' }).click()
  await expect(escolha.getByRole('button', { name: 'Desafiar' })).toBeDisabled()
  await escolha.getByRole('button', { name: 'Pôr um robô' }).click()
  await escolha.getByRole('radio', { name: 'Caio joga com você' }).click()
  await expect(escolha).toContainText('Bia e Caio contra Mestre e Robô')
  await escolha.getByRole('radio', { name: /1\.500|1500/ }).click()
  await foto(bia, 'bu1-bia-desafia')
  await escolha.getByRole('button', { name: 'Desafiar' }).click()
  for (const p of [mestre, caio]) {
    const convite = p.getByRole('dialog', { name: 'Bia te desafia para Buraco' })
    await expect(convite).toBeVisible()
    await p.waitForTimeout(450) // a mao de gente: o cartao nasce surdo por 300 ms
    if (p === caio) await foto(p, 'bu2-convite')
    await convite.getByRole('button', { name: 'Aceitar' }).click()
  }
  for (const p of [bia, caio, mestre]) await expect(janela(p)).toBeVisible()
  await bia.waitForTimeout(700)
  const maos = await Promise.all([bia, caio, mestre].map(maoDe))
  expect(maos.map((m) => m.length)).toEqual([11, 11, 11])
  expect(new Set(maos.flat()).size, 'nenhuma carta em duas maos').toBe(33)
  await expect(janela(bia).locator('.bu-placa', { hasText: 'Caio' })).toContainText('sua dupla')
  const daDupla: [Page, string][] = [[bia, 'Bia'], [mestre, 'Mestre'], [caio, 'Caio']]
  const andar = async (acabou: () => Promise<boolean>, quais: [Page, string][], teto: number, oque: string): Promise<void> => {
    const ate = Date.now() + teto
    while (Date.now() < ate) {
      if (await acabou()) return
      let foi = false
      for (const [p, nome] of quais) {
        if ((await botao(p, 'Dar as cartas').count()) > 0) {
          if (conta.maos === 1) await foto(p, 'bu7-contas-da-mao')
          conta.maos += 1; relato.push('--- outra mao'); await botao(p, 'Dar as cartas').click(); await p.waitForTimeout(900); foi = true; break
        }
        if (await naVez(p)) { await jogaAVez(p, nome); foi = true; break }
      }
      if (!foi) await bia.waitForTimeout(200)
    }
    throw new Error(`nao chegou: ${oque}. ${relato.slice(-14).join(' | ')}`)
  }
  await andar(async () => conta.baixou >= 1 && conta.completou + conta.lixo >= 1 && relato.length > 12, daDupla, 240_000, 'jogos na mesa')
  await bia.waitForTimeout(500)
  await foto(bia, 'bu4-bia-na-mesa')
  await foto(mestre, 'bu5-mestre-na-mesa')

  const maoDoCaio = await maoDe(caio)
  await mestre.evaluate(() => window.__apEmitirTauri?.('net:peer', { clientId: 'c-caio', event: 'disconnected' }))
  await rede.sockets.get('c-caio')?.close()
  await expect(janela(bia).locator('.bu-placa', { hasText: 'Caio' })).toContainText('caiu')
  await expect(janela(bia).locator('.bu-placa', { hasText: 'Caio' })).not.toContainText('caiu', { timeout: 30_000 })
  await expect(janela(caio)).toBeVisible()
  await expect.poll(() => maoDe(caio), { message: 'a mesma mao na volta' }).toEqual(maoDoCaio)

  // O mestre sai: um robo assume com as cartas dele, e as duas continuam.
  const cartasDoMestre = (await maoDe(mestre)).length
  await botao(mestre, /^Sair da partida$|^Desistir$/).first().click()
  await expect(janela(mestre).getByRole('alertdialog')).toContainText('Um robô assume o seu lugar')
  await foto(mestre, 'bu6-mestre-saindo')
  await janela(mestre).getByRole('alertdialog').getByRole('button').filter({ hasNotText: /Continuar|Ficar|Voltar/ }).first().click()
  await expect(janela(bia).locator('.bu-placa', { hasText: 'Robô (Mestre)' })).toBeVisible()
  expect(Number(await janela(bia).locator('.bu-placa', { hasText: 'Robô (Mestre)' }).locator('strong').textContent())).toBeGreaterThanOrEqual(Math.min(cartasDoMestre, 1))
  const antesDoRobo = relato.length
  await andar(async () => relato.length >= antesDoRobo + 6, [[bia, 'Bia'], [caio, 'Caio']], 240_000, 'a mesa andar com o robo no lugar do mestre')
  for (const [p, texto] of [[caio, 'Um robô assume o seu lugar'], [bia, 'só sobram robôs']] as const) {
    await botao(p, /^Sair da partida$|^Desistir$/).first().click()
    await expect(janela(p).getByRole('alertdialog')).toContainText(texto)
    await janela(p).getByRole('alertdialog').getByRole('button').filter({ hasNotText: /Continuar|Ficar|Voltar/ }).first().click()
  }
  await bia.waitForTimeout(600)
  if ((await janela(bia).count()) > 0) await janela(bia).getByRole('button', { name: 'Fechar' }).first().click()

  // ---------------------------------------------------------------- 2. a dois, ate o placar final
  await tocaAMesa()
  await escolha.getByRole('checkbox', { name: 'Caio' }).click()
  await escolha.getByRole('radio', { name: /1\.500|1500/ }).click()
  await escolha.getByRole('button', { name: 'Desafiar' }).click()
  const deNovo = caio.getByRole('dialog', { name: 'Bia te desafia para Buraco' })
  await expect(deNovo).toBeVisible()
  await caio.waitForTimeout(450)
  await deNovo.getByRole('button', { name: 'Aceitar' }).click()
  for (const p of [bia, caio]) await expect(janela(p)).toBeVisible()
  conta.maos = 1
  await bia.waitForTimeout(700)
  const doMeio = (await maoDe(bia))[5] ?? ''
  await clicaNaCarta(bia, doMeio)
  await expect(naMao(bia, doMeio)).toHaveAttribute('aria-pressed', 'true')
  await bia.mouse.move(640, 300)
  await bia.waitForTimeout(250)
  expect(await embaixoDaMarcada(bia, doMeio), 'embaixo da marcada o clique e da vizinha').not.toBe(doMeio)
  await clicaNaCarta(bia, doMeio)
  let fotografouCanastra = false
  await andar(async () => {
    if (!fotografouCanastra && (await janela(bia).locator('.bu-selo').count()) > 1) { fotografouCanastra = true; await foto(bia, 'bu8-canastras') }
    return (await janela(bia).locator('.jm-fim').count()) > 0
  }, [[bia, 'Bia'], [caio, 'Caio']], 1_900_000, 'o placar final')
  await expect(janela(caio).locator('.jm-fim')).toBeVisible()
  await bia.waitForTimeout(400)
  await foto(bia, 'bu9-placar-bia')
  await foto(caio, 'bu10-placar-caio')
  const placar = await janela(bia).locator('.jm-fim').innerText()

  console.log('CONTA', JSON.stringify(conta), 'LANCES', relato.length)
  console.log('PLACAR', JSON.stringify(placar))
  console.log('SERVIDOR DE DEV', await servidorDeDev(bia))
  for (const [q, m] of Object.entries(medidas)) console.log('MEDIDA', q, JSON.stringify({ longtask: m.longtaskMaxMs, inp: m.inpMs, p95: m.frameP95Ms }))
  expect(conta.duplos).toBeGreaterThan(0)
  expect(conta.arrastos).toBe(3)
  expect(erros).toEqual([])
})
