// JORNADA SÓ POR CLIQUES DA L7f (c) (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L7, "Ficou
// da L7e" (c)): no mapa da aventura em batalha, o arrasto do mestre num NPC não passava pelo `somarCaminho` (só o passo
// do jogador, pela sessão), e o "foge de perto", a armadilha e a zona que testa quem entra não disparavam.
//
// O Bastião Vigia (a Sentinela que deixa qualquer ação fora da vez, `bastiaoVigia` em
// src/lib/laboratorio/personas.testkit.ts) é ficha de JOGADOR, sem jogador na mesa (o mestre a joga); a Sombra é NPC,
// colada nele. O mestre arrasta a Sombra 2 casas para longe: a Sentinela dispara e a Mesa da batalha abre o
// "Contra-ataque" (`andarDoMestreNaBatalha` no pixi/PixiCanvas.tsx soma o caminho na batalha).
//
// COMO PROVA: arrasto e o que a tela escreve (a Mesa da batalha; o canvas WebGL não se lê pelo DOM). Nenhum setState,
// evaluate de store nem store direto. O mestre é o app inteiro com o disco de mentira (helpers/lanDeMentira.ts).
//
// VERMELHO (a linha está no PLANO, "L7f FEITA"): a chamada do `somarCaminho` no `andarDoMestreNaBatalha` desligada.
//
// COMO RODAR: LAB_PORTA=1466 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l7f-arrasto-do-mestre.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { bastiaoVigia, sombra } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { mestreAbreAMesa } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

/** Onde a jornada guarda os prints de layout: só com LAB_PRINTS (sem ele, quem roda não suja os PNG do repo). */
const PROVAS = process.env.LAB_PRINTS ?? ''
const VIGIA = bastiaoVigia.ficha.nome
/** Espera de tela comum (a mensagem chegar e a tela pintar). */
const ESPERA = 10_000
const GRADE = 50
/** A pausa de gente no arrasto: segura um instante antes de andar e confere a casa antes de soltar. */
const PAUSA_DE_GENTE_MS = 250

interface Casa {
  col: number
  row: number
}

const AVENTURA = 'TESTE-CLAUDE Arrasto do mestre'
const ID_CENA = 'scene_l7f'
const CHAVE_DO_MAPA = 'map_l7f'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
/** O Vigia e a Sombra colados; o mestre leva a Sombra 2 casas para o leste, para longe dele. */
const CASA_DO_VIGIA: Casa = { col: 4, row: 4 }
const CASA_DA_SOMBRA: Casa = { col: 5, row: 4 }
const ARRASTO_DO_MESTRE: Casa = { col: 7, row: 4 }

function noCentro(casa: Casa): { x: number; y: number } {
  return { x: casa.col * GRADE + GRADE / 2, y: casa.row * GRADE + GRADE / 2 }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, casa: Casa, color: string): Token => ({ id, characterId, name, ...noCentro(casa), size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [token('tok-vigia', bastiaoVigia.ficha.id, VIGIA, CASA_DO_VIGIA, '#c0392b'), token('tok-sombra', sombra.ficha.id, 'Sombra', CASA_DA_SOMBRA, '#5b2a86')],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ ...bastiaoVigia.ficha, tipo: 'jogador' }, { ...sombra.ficha, tipo: 'npc' }]
  const aventura = { version: 1, id: 'adv_l7f', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test('no mapa da aventura, o mestre arrasta a Sombra para longe do Vigia e a Sentinela dele abre o Contra-ataque', async ({ page: mestre }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'ARRL7F', guardaAsGravacoes: false })

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  const mesaDaBatalha = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await expect(mesaDaBatalha).toBeVisible()

  await arrastarNaTela(mestre, CASA_DA_SOMBRA, ARRASTO_DO_MESTRE)
  await expect(mesaDaBatalha.getByRole('heading', { name: 'Contra-ataque' }), 'a Sombra fugiu de perto do Vigia no arrasto do mestre: a Sentinela deveria disparar').toBeVisible({ timeout: ESPERA })
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/L7f-01-arrasto-do-mestre-abre-o-contra-ataque-1280.png` })
})

/** O centro da casa na tela, pela câmera que o canvas publica (`data-camera`: x, y e escala em px de tela). */
async function casaNaTela(pagina: Page, casa: Casa): Promise<{ x: number; y: number }> {
  const canvas = pagina.locator('canvas[data-camera]').first()
  await expect(canvas).toHaveAttribute('data-camera', /\d/)
  const [x, y, escala] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null || x === undefined || y === undefined || escala === undefined) throw new Error('o mapa não está na tela')
  const centro = noCentro(casa)
  return { x: caixa.x + x + centro.x * escala, y: caixa.y + y + centro.y * escala }
}

/** Arrasta a ficha como gente: aperta, segura, anda em passos, confere a casa e solta. */
async function arrastarNaTela(pagina: Page, de: Casa, para: Casa): Promise<void> {
  const inicio = await casaNaTela(pagina, de)
  const fim = await casaNaTela(pagina, para)
  await pagina.mouse.move(inicio.x, inicio.y)
  await pagina.mouse.down()
  await pagina.waitForTimeout(PAUSA_DE_GENTE_MS)
  await pagina.mouse.move(fim.x, fim.y, { steps: 12 })
  await pagina.waitForTimeout(PAUSA_DE_GENTE_MS)
  await pagina.mouse.up()
}
