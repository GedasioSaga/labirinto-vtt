/**
 * A FRASE DO NARRADOR NÃO TAPA O JOGO (26/12/2026, conferência da 0.6.63): no notebook, a frase de três linhas cobria o
 * monte, a carta do descarte e a cor do Uno por 10 s, e o botão Ficha com o Painel fechado. Aqui, a frase comprida em cada
 * jogo de mesa, já com cartas e peças na mesa, e na página de verdade com o Painel fechado.
 *
 * COMO RODAR: LAB_PORTA=1549 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome> npx playwright test e2e/narracao-nao-tapa.spec.ts --workers=1
 * Com LAB_PRINTS=<pasta>, guarda as fotos.
 */
import { expect, test, type Page } from '@playwright/test'
import { ficha as fichaDeBatalha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import type { IdDoJogo } from '../src/lib/jogosDeMesa'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { MapData } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.afterEach(fecharAsJogadoras)

const LONGA = 'O salão inteiro cala quando a porta se abre, e o vento apaga as velas uma por uma, da entrada até a mesa em que vocês jogam agora.'
const TELAS = [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]
const FOLGA_PX = 8
const PRINTS = process.env.LAB_PRINTS ?? ''
const foto = async (pagina: Page, nome: string): Promise<void> => {
  if (PRINTS !== '') await pagina.screenshot({ path: `${PRINTS}/${nome}.png` })
}

/** O que se olha a cada jogada: o monte, o descarte, a cor, as cartas e as peças na mesa. `lances` = quantos antes da frase. */
const JOGOS: readonly { jogo: IdDoJogo; lugares: number; lances: number; miolo: string }[] = [
  { jogo: 'uno', lugares: 2, lances: 6, miolo: '.un-monte, .un-descarte, .un-cor' },
  { jogo: 'uno', lugares: 4, lances: 6, miolo: '.un-monte, .un-descarte, .un-cor' },
  { jogo: 'truco', lugares: 2, lances: 3, miolo: '.tr-vaza, .tr-monte, .tr-diz' },
  { jogo: 'truco', lugares: 4, lances: 3, miolo: '.tr-vaza, .tr-monte, .tr-diz' },
  { jogo: 'buraco', lugares: 2, lances: 60, miolo: '.bu-jogo, .bu-monte, .bu-mortos, .bu-lixo' },
  { jogo: 'buraco', lugares: 4, lances: 60, miolo: '.bu-jogo, .bu-monte, .bu-mortos, .bu-lixo' },
  { jogo: 'blackjack', lugares: 2, lances: 2, miolo: '.bj-banca, .bj-monte, .bj-maos' },
  { jogo: 'domino', lugares: 2, lances: 9, miolo: '.jm-feltro' },
  { jogo: 'domino', lugares: 4, lances: 12, miolo: '.jm-feltro' },
  { jogo: 'damas', lugares: 2, lances: 6, miolo: '.jm-tabuleiro' },
  { jogo: 'xadrez', lugares: 2, lances: 6, miolo: '.jm-tabuleiro' },
]

/** Quanto falta para a frase encostar no mais perto de `seletor` (0 ou menos = cobre), quantos há, e se ela cabe na tela. */
function medir(pagina: Page, seletor: string): Promise<{ folga: number; quantos: number; cabe: boolean; onde: string }> {
  return pagina.evaluate((alvo) => {
    const frase = document.querySelector('.nr-frase[data-na-tela]')?.closest('.nr-lugar')?.getBoundingClientRect()
    const outros = Array.from(document.querySelectorAll(alvo), (um) => um.getBoundingClientRect()).filter((um) => um.width > 0 && um.height > 0)
    if (frase === undefined || outros.length === 0) return { folga: Number.NEGATIVE_INFINITY, quantos: outros.length, cabe: false, onde: 'sem frase' }
    const vaos = outros.map((o) => Math.max(o.left - frase.right, frase.left - o.right, o.top - frase.bottom, frase.top - o.bottom))
    const cabe = frase.left >= 0 && frase.top >= 0 && frase.right <= innerWidth && frase.bottom <= innerHeight
    return { folga: Math.min(...vaos), quantos: outros.length, cabe, onde: [frase.x, frase.y, frase.width, frase.height].map(Math.round).join(',') }
  }, seletor)
}

test('em cada jogo de mesa, a frase comprida acha lugar sem tapar o monte, a mesa nem as cartas jogadas', async ({ page }) => {
  test.setTimeout(400_000)
  await page.goto('/player.html')
  const tapados: string[] = []
  for (const tela of TELAS) {
    await page.setViewportSize(tela)
    for (const { jogo, lugares, lances, miolo } of JOGOS) {
      const nome = `${jogo}-${lugares}-${tela.width}`
      await page.evaluate(async ({ caminho, qual, quantos, antes, texto }) => {
        const m = (await import(/* @vite-ignore */ caminho)) as typeof import('./helpers/narracaoNaMesa') // cast seguro: o caminho é este mesmo módulo servido pelo Vite, e import por string não traz tipo
        m.porAFrase(qual, quantos, antes, texto, 100)
      }, { caminho: '/e2e/helpers/narracaoNaMesa.tsx', qual: jogo, quantos: lugares, antes: lances, texto: LONGA })
      const subiu = await page.locator('.nr-frase[data-na-tela]').waitFor({ timeout: 4000 }).then(() => true, () => false)
      await page.waitForTimeout(900)
      const { folga, quantos, cabe, onde } = await medir(page, miolo)
      await foto(page, nome)
      console.log(`[medida] ${nome}: frase em ${onde}, a ${Math.round(folga)} px de ${quantos} peças`)
      if (!subiu || !cabe || quantos === 0 || folga < FOLGA_PX) tapados.push(`${nome}: ${subiu ? `a ${Math.round(folga)} px, em ${onde}` : 'não subiu'}`)
    }
  }
  expect(tapados).toEqual([])
})

test('com o Painel fechado, a frase comprida não esconde a barra de cima', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestre.setViewportSize({ width: 1920, height: 1080 })
  const G = 50
  const NOME = 'TESTE-CLAUDE Narracao e a barra'
  const pasta = 'C:/appdata/maps/map_barra'
  // Com ficha de personagem: é ela que põe o botão Ficha na barra.
  const grumete = { ...fichaDeBatalha('Grumete', { forca: 30, agilidade: 30, resistencia: 30 }, { hp: 900, sp: 200, escudo: 0 }, {}), tipo: 'jogador' }
  const mapa: MapData = {
    ...createEmptyMap('map_barra', NOME, 16, 10, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * G, cy: 5 * G, w: 16 * G, h: 10 * G }, op: 'add', modifiers: {} }],
    tokens: [{ id: 't-ana', characterId: grumete.id, name: 'Grumete', x: 8.5 * G, y: 5.5 * G, size: 1, image: null, color: '#ffd23c' }],
  }
  const aventura = { version: 1, id: 'adv_barra', name: NOME, startSceneId: 's', scenes: [{ id: 's', name: NOME, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [grumete], mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  const rede = await mestreAbreAMesa(mestre, { arquivos: { [`${pasta}/map.json`]: serializeMap(mapa), [`${pasta}/adventure.json`]: JSON.stringify(aventura) }, aventura: NOME, codigo: 'BARRA1', guardaAsGravacoes: false })
  const ana = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-ana', nome: 'Ana', viewport: TELAS[0], espera: 60_000 })
  ana.setDefaultTimeout(15_000)
  await mestreAtribui(mestre, 'Ana', 'Grumete')
  await expect(ana.locator('canvas[data-camera]').first()).toBeVisible({ timeout: 60_000 })
  await ana.getByRole('button', { name: 'Fechar painel' }).click()
  await expect(ana.getByRole('button', { name: 'Ficha de personagem' })).toBeVisible()
  await mestre.getByRole('tab', { name: /^Chat/ }).click()
  const form = mestre.getByRole('region', { name: 'Chat dos jogadores' }).getByRole('form', { name: /^Mandar mensagem/ })
  await form.getByLabel('Falar como').selectOption({ label: 'Narrador' })
  for (const tela of TELAS) {
    await ana.setViewportSize(tela)
    await form.getByRole('textbox', { name: /^Mensagem para/ }).fill(LONGA)
    await form.getByRole('textbox', { name: /^Mensagem para/ }).press('Enter')
    await expect(ana.locator('.nr-frase[data-na-tela]')).toBeVisible({ timeout: 10_000 })
    await ana.waitForTimeout(900)
    const { folga, cabe, onde } = await medir(ana, '.pp-bar button')
    await foto(ana, `barra-${tela.width}`)
    console.log(`[medida] barra ${tela.width}: frase em ${onde}, a ${Math.round(folga)} px`)
    expect(cabe).toBe(true)
    expect(folga, `a frase em ${onde} e a barra, em ${tela.width}`).toBeGreaterThanOrEqual(FOLGA_PX)
    await expect(ana.locator('.nr-frase[data-na-tela]')).toHaveCount(0, { timeout: 25_000 })
  }
})
