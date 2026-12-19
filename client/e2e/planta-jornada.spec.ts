// A PLANTA DA CASA, A TELA MÍNIMA (Cidade viva, parte 5, P7a; plano docs/planos/cidade-viva/PARTE-5-PLANTA.md §7,
// "Jornada só de cliques, no P7a"). Pedido do dono de 18/12/2026: "eu achei que você ia criar quartos e salas usando
// paredes e afins". Só com cliques, numa casa vazia de 31x15 com a porta da rua embaixo (a casa da Vila Tasmaturi): o
// mestre abre a casa, clica em "Dividir em cômodos" na ficha Interior, põe a Planta 2 (o status diz "Pronto" e a casa
// ganha paredes internas), põe a Planta 4, aperta Ctrl+Z no teclado (volta à Planta 2), põe a Planta 4 de novo, clica
// "Voltar à planta anterior" (as paredes voltam às da Planta 2), pede
// "Mais plantas" (as miniaturas mudam) e clica "Tirar a planta": nenhuma parede da planta e nenhum móvel na casa.
//
// COMO PROVA: o app inteiro do mestre em modo Tauri de mentira (helpers/mestreDeMentira.ts). Todo gesto é clique na
// tela; o mapa da store só é LIDO (nada é escrito por código).
//
// COMO RODAR (de client/): node ../scripts/pesado.cjs -- npx playwright test e2e/planta-jornada.spec.ts
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Wall } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Vila da planta'
const CHAVE_DO_MAPA = 'map_planta'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ID_CENA = 'scene_planta'
const G = 50
const COLUNAS = 31
const LINHAS = 15
const SALA = 'r-casa'
const NOME = 'Casa vazia'
/** A porta da rua: 1 casa no meio da parede de baixo. */
const PORTA_X = 15 * G
const LARGURA = COLUNAS * G
const ALTURA = LINHAS * G

function casa(): Region {
  return {
    id: SALA,
    tag: 'sala',
    fillColor: '#8a6a44',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: NOME },
    points: [{ x: 0, y: 0 }, { x: LARGURA, y: 0 }, { x: LARGURA, y: ALTURA }, { x: 0, y: ALTURA }],
  }
}

/** O contorno da casa: três paredes inteiras e a de baixo partida pela porta da rua (fechada). */
function contorno(): Wall[] {
  const parede = (id: string, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door })
  return [
    parede('w-cima', 0, 0, LARGURA, 0),
    parede('w-direita', LARGURA, 0, LARGURA, ALTURA),
    parede('w-esquerda', 0, 0, 0, ALTURA),
    parede('w-baixo-1', 0, ALTURA, PORTA_X, ALTURA),
    parede('w-porta', PORTA_X, ALTURA, PORTA_X + G, ALTURA, { open: false, locked: false, kind: 'normal' }),
    parede('w-baixo-2', PORTA_X + G, ALTURA, LARGURA, ALTURA),
  ]
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS + 2, LINHAS + 2, G)
  return { ...base, regions: [casa()], walls: contorno() }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_planta', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

interface ParedeLida {
  id: string
  pontas: string
  planta: boolean
}

interface MapaLido {
  paredes: ParedeLida[]
  /** Os móveis (objetos com `mobilia`) com o centro dentro da casa. */
  moveisNaCasa: number
}

/** O mapa do mestre, LIDO da store (nada é escrito). */
async function lerMapa(page: Page): Promise<MapaLido> {
  return page.evaluate(
    async ({ sala, largura, altura }) => {
      const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
      const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
      const { map } = mapas.useMapStore.getState()
      return {
        paredes: map.walls.map((w) => ({ id: w.id, pontas: [w.x1, w.y1, w.x2, w.y2].map((v) => Math.round(v)).join(','), planta: w.planta?.casa === sala })),
        moveisNaCasa: map.props.filter((p) => p.mobilia !== undefined && p.x > 0 && p.x < largura && p.y > 0 && p.y < altura).length,
      }
    },
    { sala: SALA, largura: LARGURA, altura: ALTURA },
  )
}

/** As paredes da planta, pela forma (pontas), em ordem: duas plantas iguais dão a mesma assinatura. */
const assinaturaDaPlanta = (m: MapaLido): string =>
  m.paredes
    .filter((w) => w.planta)
    .map((w) => w.pontas)
    .sort()
    .join('|')

/** O desenho das paredes de cada miniatura da grade "Plantas", na ordem (lido do SVG na tela). */
async function miniaturas(page: Page): Promise<string> {
  const grade = page.getByRole('radiogroup', { name: 'Plantas', exact: true })
  const caminhos = await grade.locator('path.lb-miniatura__paredes').evaluateAll((els) => els.map((el) => el.getAttribute('d') ?? ''))
  return caminhos.join('#')
}

test('Planta da casa: Dividir em cômodos, Planta 2, Planta 4, Voltar à planta anterior, Mais plantas e Tirar a planta', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(20_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'PLA001')
  await pickTool(page, 'Selecionar')

  // A casa vazia: um clique num canto dela abre a ficha da sala.
  const canto = await naTela(page, G / 2, G / 2)
  await page.mouse.click(canto.x, canto.y)
  await expect(page.locator('#lb-room-name')).toHaveValue(NOME)
  const vazia = await lerMapa(page)
  expect(vazia.paredes.filter((w) => w.planta), 'a casa de prova já nasceu com planta').toEqual([])

  // Interior › Dividir em cômodos: a grade das plantas, "Planta 1" a "Planta N".
  await page.getByRole('button', { name: 'Dividir em cômodos', exact: true }).click()
  const plantas = page.getByRole('radiogroup', { name: 'Plantas', exact: true })
  await expect(plantas.getByRole('radio', { name: 'Planta 4', exact: true })).toBeVisible()

  // Planta 2: o status diz "Pronto" e a casa ganha paredes internas.
  await plantas.getByRole('radio', { name: 'Planta 2', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: /Pronto: Casa de família · Planta 2/ })).toBeVisible()
  await expect.poll(async () => (await lerMapa(page)).paredes.filter((w) => w.planta).length).toBeGreaterThan(0)
  const daPlanta2 = assinaturaDaPlanta(await lerMapa(page))
  await expect(plantas.getByRole('radio', { name: 'Planta 2', exact: true })).toBeChecked()

  // Planta 4: as paredes trocam.
  await plantas.getByRole('radio', { name: 'Planta 4', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: /Pronto: Casa de família · Planta 4/ })).toBeVisible()
  await expect.poll(async () => assinaturaDaPlanta(await lerMapa(page))).not.toBe(daPlanta2)
  expect(assinaturaDaPlanta(await lerMapa(page)).length).toBeGreaterThan(0)

  // Ctrl+Z do teclado: o passo da Planta 4 sai e a Planta 2 volta, marcada; ela é a primeira, então o botão diz
  // "Voltar à casa vazia".
  await page.keyboard.press('Control+z')
  await expect.poll(async () => assinaturaDaPlanta(await lerMapa(page))).toBe(daPlanta2)
  await expect(plantas.getByRole('radio', { name: 'Planta 2', exact: true })).toBeChecked()
  await expect(page.getByRole('button', { name: 'Voltar à casa vazia', exact: true })).toBeEnabled()

  // Planta 4 de novo, para o botão da tela.
  await plantas.getByRole('radio', { name: 'Planta 4', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: /Pronto: Casa de família · Planta 4/ })).toBeVisible()

  // Voltar à planta anterior: as paredes voltam às da Planta 2, marcada de novo.
  await page.getByRole('button', { name: 'Voltar à planta anterior', exact: true }).click()
  await expect.poll(async () => assinaturaDaPlanta(await lerMapa(page))).toBe(daPlanta2)
  await expect(plantas.getByRole('radio', { name: 'Planta 2', exact: true })).toBeChecked()

  // Mais plantas: outro conjunto, as miniaturas mudam.
  const antes = await miniaturas(page)
  expect(antes.length).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Mais plantas', exact: true }).click()
  await expect.poll(async () => miniaturas(page)).not.toBe(antes)
  await expect(plantas.getByRole('radio', { name: 'Planta 1', exact: true })).toBeVisible()

  // Tirar a planta: nenhuma parede da planta e nenhum móvel na casa; o contorno fica.
  await page.getByRole('button', { name: 'Tirar a planta', exact: true }).click()
  await expect.poll(async () => (await lerMapa(page)).paredes.filter((w) => w.planta).length).toBe(0)
  const depois = await lerMapa(page)
  expect(depois.moveisNaCasa, 'sobrou móvel na casa').toBe(0)
  expect(depois.paredes.map((w) => w.id).sort()).toEqual(vazia.paredes.map((w) => w.id).sort())
})
