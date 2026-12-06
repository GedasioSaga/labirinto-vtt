import { expect, type Locator, type Page } from '@playwright/test'
import { CASA_DA_ARENA, type CasaDaArena } from '../../src/lib/arena/grade'
import { FICHAS_DO_LABORATORIO } from '../../src/lib/laboratorio/personas.testkit'
import type { Personagem } from '../../src/lib/personagem'
import { createEmptyMap } from '../../src/lib/mapFactory'
import { serializeMap } from '../../src/lib/mapFile'
import { abrirAventuraDeMentira } from './mestreDeMentira'

/*
 * A BANCADA DO LABORATÓRIO DE MECÂNICAS na jornada por cliques (docs/design/laboratorio-de-mecanicas/PLANO.md §2, L1):
 * sobe o app com as personas (`src/lib/laboratorio/personas.testkit.ts`) no disco de mentira (helpers/mestreDeMentira.ts),
 * numa aventura e numa pasta One Piece só delas, e leva o mestre à Arena de testes pelos cliques de sempre. Nunca as
 * fichas, mapas ou livros do dono.
 */

export const AVENTURA_DO_LABORATORIO = 'Laboratório de Mecânicas'
const PASTA = 'C:/appdata/maps/map_laboratorio'
const ID_CENA = 'scene_laboratorio'
const PASTA_DE_MAPAS = 'pasta_laboratorio'

/** O disco de mentira com as fichas da pasta One Piece do laboratório (as personas, ou elas e as fichas inventadas de uma jornada). */
function disco(personagens: readonly Personagem[]): Record<string, string> {
  const aventura = { version: 1, id: 'adv_laboratorio', name: AVENTURA_DO_LABORATORIO, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA_DO_LABORATORIO, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Laboratório' }], mapas: [{ chave: 'map_laboratorio', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_laboratorio', AVENTURA_DO_LABORATORIO, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** Sobe o app com as personas e abre a aventura do laboratório (o mapa vazio, o livro do mestre à esquerda). */
export async function abrirAventuraDoLaboratorio(page: Page, codigo: string, personagens: readonly Personagem[] = FICHAS_DO_LABORATORIO): Promise<void> {
  // Sem o "Dispensar aviso" das outras jornadas: o disco do laboratório não abre com aviso nenhum (medido no 1º vermelho).
  await abrirAventuraDeMentira(page, disco(personagens), AVENTURA_DO_LABORATORIO, codigo)
}

/** Sobe o app com as personas (ou as fichas pedidas) e abre Livros › One Piece › Arena de testes, só com cliques. */
export async function abrirArenaDoLaboratorio(page: Page, codigo: string, personagens: readonly Personagem[] = FICHAS_DO_LABORATORIO): Promise<void> {
  await abrirAventuraDoLaboratorio(page, codigo, personagens)
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Salvar e sair' }).click()
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
}

/** O palco da luta (o Pixi da Arena) e a câmera dele em px de tela (`data-camera`: x, y, escala). */
export function palcoDaArena(page: Page): Locator {
  return page.getByLabel('Palco da arena')
}

/** O centro da casa na tela, em px da janela. */
export async function casaNaTela(page: Page, casa: CasaDaArena): Promise<{ x: number; y: number }> {
  const palco = palcoDaArena(page)
  await expect(palco).toHaveAttribute('data-camera', /\d/)
  const [x, y, escala] = ((await palco.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixa = await palco.boundingBox()
  if (caixa === null || x === undefined || y === undefined || escala === undefined) throw new Error('o palco da Arena não está na tela')
  return { x: caixa.x + x + (casa.col + 0.5) * CASA_DA_ARENA * escala, y: caixa.y + y + (casa.row + 0.5) * CASA_DA_ARENA * escala }
}

/**
 * A pausa de gente no arrasto (sobras da L1): quem pega a ficha segura um instante antes de andar e, na casa de destino,
 * confere antes de soltar. O soltar no mesmo quadro da última passada não é o de ninguém (o tempo de reação de ~250 ms
 * das regras de teste).
 */
const PAUSA_DE_GENTE_MS = 250

/** Arrasta a ficha de uma casa para outra no palco, como o mestre (aperta, segura, anda em passos, confere, solta). */
export async function arrastarFicha(page: Page, de: CasaDaArena, para: CasaDaArena): Promise<void> {
  const inicio = await casaNaTela(page, de)
  const fim = await casaNaTela(page, para)
  await page.mouse.move(inicio.x, inicio.y)
  await page.mouse.down()
  await page.waitForTimeout(PAUSA_DE_GENTE_MS)
  await page.mouse.move(fim.x, fim.y, { steps: 12 })
  await page.waitForTimeout(PAUSA_DE_GENTE_MS)
  await page.mouse.up()
}
