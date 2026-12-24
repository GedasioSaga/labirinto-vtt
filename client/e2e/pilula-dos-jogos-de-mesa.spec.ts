import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * A VOLTA À PARTIDA GUARDADA (24/12/2026), só com o mouse. A conferência achou a pílula fora da tela da jogadora (x 1268
 * em 1280) e, no segundo caminho, a mesa que só oferecia "Assistir" a quem joga nela: "Minimizar" custava a partida.
 * Aqui a Bia desafia o mestre em cada jogo de mesa, os dois guardam a janela, e a pílula tem de estar inteira na tela,
 * por cima de tudo e sem tapar outro botão, nas três larguras, com e sem o selo do chat ao lado. Depois a Bia volta
 * pelos dois caminhos: a pílula e a mesa no mapa.
 */
test.use({ trace: 'off', video: 'off' })

const TELAS = [{ width: 1024, height: 768 }, { width: 1280, height: 720 }, { width: 1920, height: 1080 }] as const
const TELA = TELAS[1]
/** Na ordem: no Blackjack quem sai deixa a partida correndo, então ele fecha a lista. */
const JOGOS = ['Damas', 'Xadrez', 'Dominó', 'Uno', 'Truco', 'Blackjack'] as const
const G = 50
const W = 20 * G
const H = 12 * G
const MESA = { x: 675, y: 325 }

const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null })
const ficha = (id: string, name: string, x: number, y: number): Token => ({ id, characterId: null, name, x, y, size: 1, image: null, color: '#3cff00' })

function mapa(): MapData {
  return {
    ...createEmptyMap('map_pilula', 'TESTE Pílula', W / G, H / G, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: W / 2, cy: H / 2, w: W - 20, h: H - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('n', 0, 0, W, 0), parede('l', W, 0, W, H), parede('s', W, H, 0, H), parede('o', 0, H, 0, 0)],
    tokens: [ficha('t1', 'Lara', 575, 325), ficha('t2', 'Brom', 575, 425)],
    props: [{ id: 'mesa', src: '', ...MESA, width: 2 * G, height: G, rotation: 0, linkedMapPath: null, mobilia: 'mesaDeJogo' }],
  }
}

/** Onde a pílula está e o que ela tapa: os outros botões que o retângulo dela cruza. */
async function pilulaNaTela(page: Page): Promise<{ inteira: boolean; porCima: boolean; tapa: string[]; caixa: number[] }> {
  return page.evaluate(() => {
    const pilula = document.querySelector('.jm-pilula')
    if (pilula === null) return { inteira: false, porCima: false, tapa: [], caixa: [] }
    const b = pilula.getBoundingClientRect()
    const tapa = [...document.querySelectorAll('button')].flatMap((outro) => {
      if (outro.closest('.jm-raiz') !== null) return []
      const o = outro.getBoundingClientRect()
      const cruza = o.width > 0 && o.left < b.right && o.right > b.left && o.top < b.bottom && o.bottom > b.top
      // Só o que a pessoa enxerga: o botão guardado (gaveta fechada, sem opacidade) não conta.
      return cruza && outro.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? [outro.getAttribute('aria-label') ?? outro.textContent ?? '?'] : []
    })
    return {
      inteira: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight && b.width > 60,
      porCima: pilula.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)),
      tapa,
      caixa: [b.x, b.y, b.width, b.height].map(Math.round),
    }
  })
}

async function conferir(page: Page, quem: string, achados: string[]): Promise<void> {
  for (const tela of TELAS) {
    await page.setViewportSize(tela)
    // A entrada da pílula (160 ms) e a página que se rearruma à largura nova.
    await page.waitForTimeout(450)
    const p = await pilulaNaTela(page)
    console.log(`PILULA ${quem} ${tela.width}: ${JSON.stringify(p)}`)
    if (!p.inteira || !p.porCima || p.tapa.length > 0) achados.push(`${quem} ${tela.width}: ${JSON.stringify(p)}`)
  }
  await page.setViewportSize(TELA)
  await page.waitForTimeout(450)
}

/** A Bia toca a mesa do mapa; afasta até ela sair de baixo do painel. */
async function tocarAMesa(bia: Page): Promise<void> {
  for (let vez = 0; vez < 6; vez += 1) {
    const p = await naTela(bia, MESA.x, MESA.y)
    if (p.x > 460 && p.x < TELA.width - 90 && p.y > 30 && p.y < TELA.height - 90) {
      await bia.mouse.click(p.x, p.y)
      return
    }
    await bia.getByRole('button', { name: 'Afastar' }).click()
    await bia.waitForTimeout(300)
  }
  throw new Error('a mesa não apareceu na tela da Bia')
}

const janela = (page: Page, jogo: string): Locator => page.locator('section.jm-janela').filter({ has: page.getByRole('heading', { name: jogo, exact: true }) })

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a pílula de cada jogo de mesa fica à mão nas três larguras, e tocar na mesa volta à própria partida', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(420_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  await mestre.setViewportSize(TELA)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  const pasta = 'C:/appdata/maps/map_pilula'
  const aventura = { version: 1, id: 'adv_pilula', name: 'TESTE Pílula', startSceneId: 's', scenes: [{ id: 's', name: 'TESTE Pílula', file: 'map.json' }] }
  const rede = await mestreAbreAMesa(mestre, { arquivos: { [`${pasta}/map.json`]: serializeMap(mapa()), [`${pasta}/adventure.json`]: JSON.stringify(aventura) }, aventura: 'TESTE Pílula', codigo: 'PLT234', guardaAsGravacoes: false })
  const entra = async (nome: string, daFicha: string): Promise<Page> => {
    const page = await jogadoraEntra(browser, baseURL, rede, { clientId: `c-${nome}`, nome, viewport: TELA, espera: 60_000 })
    page.setDefaultTimeout(15_000)
    await mestreAtribui(mestre, nome, daFicha)
    return page
  }
  const bia = await entra('Bia', 'Lara')
  const caio = await entra('Caio', 'Brom')
  await esconderColunaDireita(mestre)
  await caio.getByRole('tab', { name: /^Chat/ }).click()
  await caio.getByRole('button', { name: /^Global/ }).first().click()

  const achados: string[] = []
  for (const jogo of JOGOS) {
    await tocarAMesa(bia)
    const escolha = bia.getByRole('dialog', { name: 'Jogar nesta mesa' })
    await escolha.getByRole('radio', { name: jogo, exact: true }).click()
    await escolha.getByRole('checkbox', { name: 'Mestre' }).click()
    await escolha.getByRole('button', { name: 'Desafiar' }).click()
    await mestre.getByRole('dialog', { name: `Bia te desafia para ${jogo}` }).getByRole('button', { name: 'Aceitar' }).click()
    await expect(janela(bia, jogo)).toBeVisible()
    await janela(bia, jogo).getByRole('button', { name: 'Minimizar' }).click()
    await janela(mestre, jogo).getByRole('button', { name: 'Minimizar' }).click()
    await conferir(bia, `${jogo}, Bia`, achados)
    await conferir(mestre, `${jogo}, mestre`, achados)

    // Uma fala nova: o selo do chat nasce ao lado da pílula.
    const campo = caio.getByRole('textbox', { name: /Mensagem/ }).first()
    await campo.fill(`olha o ${jogo}`)
    await campo.press('Enter')
    await expect(bia.locator('.jm-janela-mini .jm-chat-selo')).toBeVisible()
    await conferir(bia, `${jogo}, Bia com o selo`, achados)
    if (achados.length > 0 && process.env.SO_MEDIR !== '1') break

    // Os dois caminhos de volta: a pílula e a mesa no mapa.
    await bia.locator('.jm-pilula').click()
    await expect(janela(bia, jogo)).toBeVisible()
    await janela(bia, jogo).getByRole('button', { name: 'Minimizar' }).click()
    await tocarAMesa(bia)
    await expect(janela(bia, jogo), `${jogo}: tocar na mesa volta à partida dela`).toBeVisible()
    await expect(bia.getByRole('button', { name: 'Assistir' })).toHaveCount(0)
    await mestre.locator('.jm-pilula').click()
    await expect(janela(mestre, jogo)).toBeVisible()

    if (jogo === 'Blackjack') break
    await janela(bia, jogo).getByRole('button', { name: 'Desistir' }).click()
    await janela(bia, jogo).getByRole('button', { name: 'Sim, desistir' }).click()
    for (const page of [bia, mestre]) await janela(page, jogo).locator('.jm-janela-topo').getByRole('button', { name: 'Fechar' }).click()
  }
  expect(achados, 'a pílula saiu da tela, ficou por baixo ou tapou um botão').toEqual([])
})
