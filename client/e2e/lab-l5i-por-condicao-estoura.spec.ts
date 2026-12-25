// JORNADA SÓ POR CLIQUES (L5i (c) do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5,
// "Ficou da L5h"): o aviso do "Pôr condição" do mestre, fora da batalha. O mestre faz a Toxina Cumulativa em Livros ›
// Condições (o Envenenado como modelo; "ao chegar a 5 pilhas": dá 30 de dano, e some) e, no mapa, põe a Toxina 5 vezes
// no Pirata pelo "Pôr condição" da ficha do token. A 5ª estoura: o aviso diz o que disparou, e o Desfazer do aviso volta
// a Toxina. Tela que já existia (L5e): sem vermelho próprio, só o print. Nenhum setState nem evaluate: o disco é de
// mentira (helpers/mestreDeMentira.ts).
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'Febre no Porto'
const PASTA = 'C:/appdata/maps/map_febre'
const ID_CENA = 'scene_febre'
const PASTA_DE_MAPAS = 'pasta_porto'
const HEROI = 'Hector'
const PIRATA = 'Pirata'
const TOXINA = 'Toxina Cumulativa'
const PILHAS = 5
const GRADE = 50
/** A casa do Pirata no mapa (coluna, linha). */
const CASA_DO_PIRATA = { col: 7, row: 5 }
/** Onde a jornada guarda o print de layout: só com LAB_PRINTS (sem ele, quem roda não suja os PNG do repo). */
const PROVAS = process.env.LAB_PRINTS ?? ''

function mapa(): MapData {
  const base = createEmptyMap('map_febre', AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, col: number, color: string): Token => ({ id, characterId, name, x: col * GRADE + GRADE / 2, y: CASA_DO_PIRATA.row * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [token('tok-heroi', 'p-heroi', HEROI, 3, '#3cff00'), token('tok-pirata', 'p-pirata', PIRATA, CASA_DO_PIRATA.col, '#ff5533')],
  }
}

function disco(): Record<string, string> {
  const atributos = { forca: 40, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const personagens = [
    { id: 'p-heroi', tipo: 'npc', nome: HEROI, atributos, recursos: { hp: 800, sp: 200 }, maximos: { hp: 800, sp: 200 } },
    { id: 'p-pirata', tipo: 'npc', nome: PIRATA, atributos: { ...atributos, agilidade: 10 }, recursos: { hp: 2000, sp: 50 }, maximos: { hp: 2000, sp: 50 } },
  ]
  const aventura = { version: 1, id: 'adv_febre', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Porto' }], mapas: [{ chave: 'map_febre', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

test('o mestre põe a Toxina 5 vezes no Pirata pelo "Pôr condição" do mapa: o aviso diz o estouro e o Desfazer a volta', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'L5IC')
  await page.getByRole('button', { name: 'Dispensar aviso' }).click()
  await criarAToxina(page)
  await voltarAoMapa(page)

  // A ficha do Pirata: um toque nele com o Selecionar.
  await tocarNaCasa(page, CASA_DO_PIRATA)
  const form = page.getByRole('form', { name: 'Pôr condição' })
  await expect(form).toBeVisible()
  await form.getByRole('button', { name: /Condição/ }).first().click()
  const seletor = page.getByRole('dialog', { name: 'Escolher a condição' })
  await seletor.getByRole('combobox', { name: 'Buscar condição' }).fill(TOXINA)
  await seletor.getByRole('option', { name: new RegExp(TOXINA) }).first().click()

  const avisos = page.getByRole('status')
  for (let vez = 1; vez <= PILHAS; vez += 1) await form.getByRole('button', { name: 'Pôr condição', exact: true }).click()
  // A 5ª pilha estoura na hora: o aviso diz o que disparou e que a Toxina saiu.
  const doEstouro = avisos.filter({ hasText: `${TOXINA} de ${PIRATA} disparou` }).last()
  await expect(doEstouro).toBeVisible()
  await expect(doEstouro).toContainText(`${TOXINA} saiu`)
  if (PROVAS !== '') await page.screenshot({ path: `${PROVAS}/L5I-02-por-condicao-estoura-no-mapa-1280.png` })
  // O Desfazer do aviso volta a Toxina na ficha do Pirata.
  await doEstouro.getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.getByRole('button', { name: new RegExp(`^Tirar ${TOXINA}`) })).toBeVisible()
})

async function criarAToxina(page: Page): Promise<void> {
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Condições' }).click()
  const lista = page.getByRole('list', { name: 'Catálogo de condições' })
  await lista.getByRole('button', { name: /^Envenenado/ }).click()
  await page.getByRole('button', { name: 'Usar como modelo' }).first().click()
  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill(TOXINA)
  await page.getByRole('button', { name: /^Depois de X turnos ou N pilhas Conta/ }).click()
  const peca = page.getByRole('region', { name: 'Depois de X turnos ou N pilhas', exact: true })
  await peca.locator('label').filter({ hasText: 'ao chegar a N pilhas' }).click()
  await expect(peca.getByRole('spinbutton', { name: 'Pilhas até estourar' })).toHaveValue(String(PILHAS))
  await peca.getByRole('combobox', { name: 'O que faz' }).selectOption({ label: 'Dá dano' })
  await page.getByRole('button', { name: /^Salvar no catálogo/ }).click()
  await expect(lista.getByRole('button', { name: new RegExp(`^${TOXINA}`) })).toBeVisible()
  await page.getByRole('dialog', { name: TOXINA }).getByRole('button', { name: 'Fechar', exact: true }).click()
}

async function voltarAoMapa(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Outros livros' }).click()
  await page.getByRole('button', { name: /Voltar/ }).first().click()
  await page.getByRole('button', { name: /Carregar Mapa existente/ }).click()
  await page.getByRole('button', { name: new RegExp(AVENTURA) }).click()
  await page.waitForSelector('canvas[data-camera]')
}

/** Um toque no centro da casa, pela câmera que o canvas publica (`data-camera`: x, y e escala em px de tela). */
async function tocarNaCasa(page: Page, casa: { col: number; row: number }): Promise<void> {
  const canvas = page.locator('canvas[data-camera]').first()
  await expect(canvas).toHaveAttribute('data-camera', /\d/)
  const [x, y, escala] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null || x === undefined || y === undefined || escala === undefined) throw new Error('o mapa não está na tela')
  await page.mouse.click(caixa.x + x + (casa.col + 0.5) * GRADE * escala, caixa.y + y + (casa.row + 0.5) * GRADE * escala)
}
