// PRINTS DE LAYOUT DA PLANTA DA CASA (Cidade viva, parte 5, P7a; plano docs/planos/cidade-viva/PARTE-5-PLANTA.md §6).
// Não é jornada (a jornada é e2e/planta-jornada.spec.ts): só confere que os 3 estados cabem no painel, sem rolagem de
// lado e com o motivo do botão à vista, e grava os prints com LAB_PRINTS=1 em docs/design/cidade-viva/p7a-*.png:
//   - p7a-desligado.png: a casa sem a porta da rua, "Dividir em cômodos" desligado e o motivo embaixo;
//   - p7a-grade.png: a grade "Planta 1".."Planta N" com a frase de cada uma;
//   - p7a-posta.png: a Planta 2 posta, o status e as ações (Outros móveis, Voltar, Tirar a planta).
//
// COMO RODAR (de client/): LAB_PRINTS=1 npx playwright test e2e/task-prints-planta-p7a.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Wall } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off', deviceScaleFactor: 2, viewport: { width: 1440, height: 1250 } })

const PRINTS = process.env.LAB_PRINTS === '1'
const PASTA_DOS_PRINTS = '../docs/design/cidade-viva'
const AVENTURA = 'TESTE-CLAUDE Vila da planta'
const CHAVE_DO_MAPA = 'map_planta'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ID_CENA = 'scene_planta'
const G = 50
const COLUNAS = 31
const LINHAS = 15
const NOME = 'Casa vazia'
const PORTA_X = 15 * G
const LARGURA = COLUNAS * G
const ALTURA = LINHAS * G
/** A folga do recorte em volta do painel, em px. */
const MARGEM = 4

function casa(): Region {
  return {
    id: 'r-casa',
    tag: 'sala',
    fillColor: '#8a6a44',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: NOME },
    points: [{ x: 0, y: 0 }, { x: LARGURA, y: 0 }, { x: LARGURA, y: ALTURA }, { x: 0, y: ALTURA }],
  }
}

/** O contorno da casa 31x15; `comPorta` falso deixa a parede de baixo sem a porta da rua (o botão desliga). */
function contorno(comPorta: boolean): Wall[] {
  const parede = (id: string, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door })
  return [
    parede('w-cima', 0, 0, LARGURA, 0),
    parede('w-direita', LARGURA, 0, LARGURA, ALTURA),
    parede('w-esquerda', 0, 0, 0, ALTURA),
    parede('w-baixo-1', 0, ALTURA, PORTA_X, ALTURA),
    parede('w-porta', PORTA_X, ALTURA, PORTA_X + G, ALTURA, comPorta ? { open: false, locked: false, kind: 'normal' } : null),
    parede('w-baixo-2', PORTA_X + G, ALTURA, LARGURA, ALTURA),
  ]
}

function disco(comPorta: boolean): Record<string, string> {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS + 2, LINHAS + 2, G)
  const mapa: MapData = { ...base, regions: [casa()], walls: contorno(comPorta) }
  const aventura = { version: 1, id: 'adv_planta', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Abre a casa e a ficha dela, só com cliques. */
async function abrirCasa(page: Page, comPorta: boolean): Promise<void> {
  test.setTimeout(240_000)
  page.setDefaultTimeout(30_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(comPorta), AVENTURA, 'PLA001')
  await pickTool(page, 'Selecionar')
  const canto = await naTela(page, G / 2, G / 2)
  await page.mouse.click(canto.x, canto.y)
  await expect(page.locator('#lb-room-name')).toHaveValue(NOME)
}

/** O painel não rola de lado: nada vaza pela direita. */
async function semRolagemDeLado(painel: Locator): Promise<void> {
  const vaza = await painel.evaluate((el) => el.scrollWidth - el.clientWidth)
  expect(vaza, 'o painel vaza pela direita').toBeLessThanOrEqual(1)
}

/** Grava o trecho do painel `.lb-planta` entre o topo de `de` e o pé de `ate`. */
async function recorte(page: Page, de: Locator, ate: Locator, arquivo: string): Promise<void> {
  await ate.scrollIntoViewIfNeeded()
  const a = await de.boundingBox()
  const b = await ate.boundingBox()
  const caixa = await page.locator('.lb-planta').boundingBox()
  if (a === null || b === null || caixa === null) throw new Error(`sem caixa para ${arquivo}`)
  await page.screenshot({ path: `${PASTA_DOS_PRINTS}/${arquivo}`, clip: { x: caixa.x - MARGEM, y: a.y - MARGEM, width: caixa.width + 2 * MARGEM, height: b.y + b.height - a.y + 2 * MARGEM } })
}

test('a grade das plantas e a planta posta cabem no painel', async ({ page }) => {
  await abrirCasa(page, true)
  await page.getByRole('button', { name: 'Dividir em cômodos', exact: true }).click()
  const painel = page.locator('.lb-planta')
  const plantas = page.getByRole('radiogroup', { name: 'Plantas', exact: true })
  await expect(plantas.getByRole('radio', { name: 'Planta 3', exact: true })).toBeVisible()
  await expect(plantas.locator('[data-pronta]')).toHaveCount(await plantas.getByRole('radio').count())
  await semRolagemDeLado(painel)
  if (PRINTS) await recorte(page, painel.locator('.lb-section__row').first(), painel.locator('.lb-interior__chaves').last(), 'p7a-grade.png')

  await plantas.getByRole('radio', { name: 'Planta 2', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: /Pronto: Casa de família · Planta 2/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tirar a planta', exact: true })).toBeVisible()
  await expect(painel.getByText('Tira só o que a planta pôs, guarda o que você mexeu.')).toBeVisible()
  await semRolagemDeLado(painel)
  if (PRINTS) await recorte(page, plantas.getByRole('radio', { checked: true }), painel.locator(':scope > .lb-btn--ghost'), 'p7a-posta.png')
})

test('sem a porta da rua, o botão fica desligado e o motivo aparece inteiro', async ({ page }) => {
  await abrirCasa(page, false)
  await expect(page.getByRole('button', { name: 'Dividir em cômodos', exact: true })).toBeDisabled()
  const motivo = page.locator('.lb-interior__motivo')
  await expect(motivo).toHaveText('Ponha a porta da rua com a ferramenta Porta.')
  const cortado = await motivo.evaluate((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
  expect(cortado, 'o motivo do botão desligado está cortado').toBe(false)
  if (PRINTS) await page.locator('.lb-interior').first().screenshot({ path: `${PASTA_DOS_PRINTS}/p7a-desligado.png` })
})
