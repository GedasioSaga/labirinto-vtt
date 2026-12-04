// JORNADA SÓ POR CLIQUES (L6h (e) do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6,
// "Ficou da L6g"): o erguido no MAPA DA AVENTURA (as outras jornadas do Erguer são da Arena). O Morvath Erguedor (NPC do
// mestre, posto do lado dos jogadores) luta contra o Brakka e a Rosa; o mestre derruba o Brakka pelo "Dar dano…" da carta, e na vez do Morvath o Erguer
// o põe de pé no bando dele: a ordem ganha "Brakka de Morvath Erguedor", e o token fica no mapa. Print L6H-01 a 1280 x 800.
// Nenhum setState nem evaluate: o disco é de mentira (helpers/mestreDeMentira.ts); o resto é clique.
import { test, expect, type Page } from '@playwright/test'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import { brakka, morvathErguedor, rosa } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Erguer no Mapa'
const ID_CENA = 'scene_erguer'
const CHAVE_DO_MAPA = 'map_erguer'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const MORVATH = 'Morvath Erguedor'
const GRADE = 50
/** Onde a jornada guarda o print de layout: só com LAB_PRINTS (sem ele, quem roda não suja os PNG do repo). */
const PROVAS = process.env.LAB_PRINTS ?? ''

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [token('tok-morvath', morvathErguedor.ficha.id, MORVATH, 4, '#7d5ba6'), token('tok-brakka', brakka.ficha.id, 'Brakka', 7, '#c0392b'), token('tok-rosa', rosa.ficha.id, 'Rosa', 10, '#e67e22')],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ ...morvathErguedor.ficha, tipo: 'npc' }, { ...brakka.ficha, tipo: 'npc' }, { ...rosa.ficha, tipo: 'npc' }]
  const aventura = { version: 1, id: 'adv_erguer', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O mestre passa a vez (Mesa da batalha) até a de `nome`. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  const passar = page.getByRole('complementary', { name: 'Mesa da batalha' }).getByRole('button', { name: 'Passar a vez' })
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await passar.click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

test('no mapa da aventura, o Morvath ergue o Brakka caído e ele entra no bando, com o token no mapa', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'L6HE')
  await page.waitForSelector('canvas[data-camera]')

  const livro = page.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('combobox', { name: `De que lado ${MORVATH} luta` }).selectOption({ label: 'Do lado dos jogadores' })
  await livro.getByRole('button', { name: /^Iniciar com 3/ }).click()
  const mesa = page.getByRole('complementary', { name: 'Mesa da batalha' })
  await expect(mesa).toBeVisible()

  // O mestre derruba o Brakka: "Dar dano…" no menu da carta dele.
  await mesa.getByRole('button', { name: /^Brakka .*: menu da carta$/ }).click()
  await page.getByRole('menuitem', { name: /^Dar dano/ }).click()
  const janela = page.getByRole('dialog', { name: 'Dar dano' })
  await janela.getByRole('textbox', { name: 'Dano' }).fill('9999')
  await janela.getByRole('button', { name: /^Dar 9999 de dano/ }).click()
  await expect(janela).toBeHidden()

  // Na vez do Morvath, o Erguer no Brakka caído.
  await vezDe(page, MORVATH)
  await mesa.getByRole('radio', { name: /Erguer/ }).first().check()
  await mesa.getByRole('radio', { name: /Brakka/ }).first().check()
  await mesa.getByRole('button', { name: /^Lançar Erguer/ }).click()
  // O Brakka sai da ordem e entra na carta do bando do Morvath; o token dele continua no mapa.
  await expect(mesa.getByText(/Brakka de Morvath Erguedor/).first()).toBeVisible()
  await expect(mesa.getByRole('button', { name: /^Brakka [^d].*: menu da carta$/ })).toHaveCount(0)
  // L6i (a): a linha do bando na Mesa diz o tipo do dono (o Morvath é NPC), não o "Jogador" de uma carta sem ficha.
  await expect(mesa.locator('li.mb-linha', { hasText: 'Brakka de Morvath' }).locator('small').first()).toHaveText('NPC · Jogadores')
  if (PROVAS !== '') {
    // O efeito do Erguer (a faixa com o nome) dura uns segundos; o print é do mapa depois dele.
    await page.waitForTimeout(6000)
    await page.screenshot({ path: `${PROVAS}/L6H-01-brakka-erguido-no-mapa-da-aventura-1280.png` })
  }
})
