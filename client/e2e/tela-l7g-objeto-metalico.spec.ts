// JORNADA SÓ POR CLIQUES DA L7g (b) (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L7, "Ficou da
// L7f" (b), fila nº 14d): a etiqueta "Metálico" na ficha do objeto do mapa, para o "Há metal ali?" do Passo de Tração.
//
// O mestre abre a aventura (disco de mentira), escolhe Selecionar, clica a grade de ferro no mapa e liga "Metálico" na ficha
// do objeto (seção "No mapa"). Ele clica o chão (a ficha fecha) e a grade de novo: a chave continua ligada, porque mora no
// objeto do mapa (`Prop.metalico`, `lib/metalDoMapa.ts`). O "há metal ali?" do host que lê a etiqueta é da trilha LAB (PLANO,
// "L7g", o recorte).
//
// COMO PROVA: clique e o que a tela escreve. Nenhum setState, evaluate de store nem store direto.
// VERMELHO (a linha está no PLANO, "L7g"): com a FichaDoObjeto.tsx de antes (sem a chave).
//
// COMO RODAR: LAB_PORTA=1481 LAB_NAVEGADOR=msedge npx playwright test e2e/tela-l7g-objeto-metalico.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Prop } from '../src/types/map'
import { mestreAbreAMesa } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

/** Onde a jornada guarda os prints de layout: só com LAB_PRINTS (sem ele, quem roda não suja os PNG do repo). */
const PROVAS = process.env.LAB_PRINTS ?? ''
const ESPERA = 10_000
const GRADE = 50
const AVENTURA = 'TESTE-CLAUDE Grade de ferro'
const ID_CENA = 'scene_l7g_metal'
const CHAVE_DO_MAPA = 'map_l7g_metal'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`

interface Casa {
  col: number
  row: number
}

/** A grade de ferro: um baú desenhado de 1 casa (o objeto comum que o mestre etiqueta). */
const CASA_DA_GRADE: Casa = { col: 6, row: 4 }
/** Um chão vazio, longe da grade, para fechar a ficha do objeto. */
const CHAO_VAZIO: Casa = { col: 2, row: 8 }

function noCentro(casa: Casa): { x: number; y: number } {
  return { x: casa.col * GRADE + GRADE / 2, y: casa.row * GRADE + GRADE / 2 }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const grade: Prop = { id: 'grade-de-ferro', src: '', ...noCentro(CASA_DA_GRADE), width: GRADE, height: GRADE, linkedMapPath: null, mobilia: 'bau' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    props: [grade],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_l7g_metal', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test('o mestre liga "Metálico" na ficha da grade de ferro, e a chave segue ligada quando ele a abre de novo', async ({ page: mestre }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'METL7G', guardaAsGravacoes: false })

  await pickTool(mestre, 'Selecionar')
  await clicarNaCasa(mestre, CASA_DA_GRADE)
  const metalico = mestre.getByRole('checkbox', { name: 'Metálico' })
  await expect(metalico, 'a ficha do objeto deveria ter a chave "Metálico" na seção No mapa').toBeVisible({ timeout: ESPERA })
  await expect(metalico).not.toBeChecked()
  await metalico.click()
  await expect(metalico).toBeChecked()
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/L7g-02-objeto-metalico-na-ficha-1280.png` })

  // Fecha a ficha pelo chão vazio e abre a grade de novo: a etiqueta mora no objeto.
  await clicarNaCasa(mestre, CHAO_VAZIO)
  await expect(metalico).toHaveCount(0, { timeout: ESPERA })
  await clicarNaCasa(mestre, CASA_DA_GRADE)
  await expect(metalico, 'a grade de ferro deveria continuar Metálica').toBeChecked({ timeout: ESPERA })
})

/** Clica o centro da casa na tela, pela câmera que o canvas publica (`data-camera`: x, y e escala em px de tela). */
async function clicarNaCasa(pagina: Page, casa: Casa): Promise<void> {
  const canvas = pagina.locator('canvas[data-camera]').first()
  await expect(canvas).toHaveAttribute('data-camera', /\d/)
  const [x, y, escala] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null || x === undefined || y === undefined || escala === undefined) throw new Error('o mapa não está na tela')
  const centro = noCentro(casa)
  await pagina.mouse.click(caixa.x + x + centro.x * escala, caixa.y + y + centro.y * escala)
}
