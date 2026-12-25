/**
 * O ESC NA BOLHA E NO FOGO (24/12/2026), com a tecla de verdade e o motor do Godot carregado. O quadro do jogo ficava com o
 * teclado: no convite, o Esc não recusava; no meio da partida, não pausava até ela clicar no jogo. Teste de janela não pega
 * isto, porque a tecla dele nasce na página, e não onde está o foco.
 */
import { expect, test, type Locator, type Page } from '@playwright/test'
import { novoDesafio } from '../src/lib/desafios'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { livroDoMestre } from './helpers/livroDoMestre'

const G = 50
const AVENTURA = 'TESTE-CLAUDE Esc'
const PASTA = 'C:/appdata/maps/map_esc'
/** O motor (36 MB de WebAssembly) liga devagar sem placa. */
const MOTOR_MS = 170_000
/** Sem ninguém apagando nada, a Bolha na Normal acaba em cerca de 23 s: parada mais que isso, está pausada. */
const MAIS_QUE_A_PARTIDA_MS = 30_000

type Jogo = 'bolha' | 'fogo'

function mapa(jogo: Jogo): MapData {
  const W = 14 * G
  const H = 10 * G
  return {
    ...createEmptyMap('map_esc', AVENTURA, 14, 10, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: W / 2, cy: H / 2, w: W - 20, h: H - 20 }, op: 'add', modifiers: {} }],
    desafios: [{ ...novoDesafio('d-jogo', jogo, { tipo: 'ponto', x: 275, y: 275 }), nome: 'Mata do ensaio', nomeProprio: true }],
    tokens: [{ id: 'tok-a', characterId: null, name: 'Lara', x: 225, y: 275, size: 1, image: null }],
  }
}

/** A jogadora com o convite na tela e o motor carregado; o painel do mestre, para começar. */
async function convidada(mestre: Page, browser: Parameters<typeof jogadoraEntra>[0], base: string, jogo: Jogo): Promise<{ ana: Page; tela: Locator; painel: Locator }> {
  const aventura = { version: 1, id: 'adv_esc', name: AVENTURA, startSceneId: 's1', scenes: [{ id: 's1', name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  const arquivos = {
    [`${PASTA}/map.json`]: serializeMap(mapa(jogo)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
  const rede = await mestreAbreAMesa(mestre, { arquivos, aventura: AVENTURA, codigo: 'ESC001', guardaAsGravacoes: false })
  const ana = await jogadoraEntra(browser, base, rede, { clientId: 'c-ana', nome: 'Ana', viewport: { width: 1280, height: 800 }, espera: 40_000 })
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: 40_000 }).toContain('Ana')
  await mestreAtribui(mestre, 'Ana', 'Lara')
  await expect(ana.locator('canvas[data-camera]').first()).toBeVisible({ timeout: 40_000 })
  const livro = livroDoMestre(mestre)
  await livro.getByRole('tab', { name: 'Jogos', exact: true }).click()
  await livro.getByRole('button', { name: /Mata do ensaio/ }).first().click()
  const painel = livro.getByRole('region', { name: /ao vivo$/ })
  await painel.locator('label').filter({ hasText: 'Ana' }).getByRole('checkbox').check()
  await painel.getByRole('button', { name: /^Chamar para/ }).click()
  const tela = ana.locator(`.lb-${jogo}`)
  await expect(tela.getByRole('button', { name: 'Pronto', exact: true })).toBeEnabled({ timeout: MOTOR_MS })
  // O motor pega o foco assim que acaba de ligar.
  await ana.waitForTimeout(2000)
  return { ana, tela, painel }
}

test.beforeEach(({ page }) => {
  test.setTimeout(420_000)
  page.setDefaultNavigationTimeout(120_000)
})
test.afterEach(() => fecharAsJogadoras())

for (const jogo of ['bolha', 'fogo'] as const) {
  test(`${jogo}: o Esc recusa o convite com o jogo carregado`, async ({ page: mestre, browser, baseURL }) => {
    const { ana, tela } = await convidada(mestre, browser, baseURL ?? '', jogo)
    await ana.keyboard.press('Escape')
    await expect(tela).toHaveCount(0, { timeout: 5000 })
  })
}

test('bolha: no meio da partida o Esc pausa sem clicar antes, e o Esc de novo continua', async ({ page: mestre, browser, baseURL }) => {
  const { ana, tela, painel } = await convidada(mestre, browser, baseURL ?? '', 'bolha')
  await tela.getByRole('button', { name: 'Pronto', exact: true }).click()
  await painel.getByRole('button', { name: 'Começar', exact: true }).click()
  await expect(tela).toHaveClass(/--jogo/, { timeout: 60_000 })
  await ana.waitForTimeout(6000)
  await ana.keyboard.press('Escape')
  await ana.waitForTimeout(MAIS_QUE_A_PARTIDA_MS)
  if (process.env.LAB_PRINTS !== undefined) await ana.screenshot({ path: `${process.env.LAB_PRINTS}/bolha-pausada.png` })
  await expect(tela, 'pausada, a partida não acaba').toHaveClass(/--jogo/)
  await ana.keyboard.press('Escape')
  await expect(tela, 'de volta, ela acaba').toHaveClass(/--resultado/, { timeout: 60_000 })
})
