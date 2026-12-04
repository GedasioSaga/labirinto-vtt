// JORNADA SÓ POR CLIQUES DA L7h (c) (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L7, "Ficou
// da L7g" (c), fila nº 14e): o "Há metal ali?" do Passo de Tração pelo editor e na luta, com um objeto Metálico no mapa.
//
// O mestre abre a aventura (disco de mentira). No livro, abre a Yume Substituta (ficha de jogador) no editor e marca o "Há
// metal ali?" no Salto Ilusório (a casa escolhida, a até 4 casas). No mapa, liga "Metálico" na ficha da grade de ferro. Na
// batalha, a jogadora (Bia, na tela DELA pela LAN de mentira) usa o Salto: a casa longe de metal é recusada ("Não há metal
// ali") e a ficha fica onde estava; a casa colada na grade de ferro passa, e a ficha dela vai para lá. Nenhuma ficha da luta
// tem metal: só o objeto do mapa conta (`casasDeMetal` da mesa da aventura, `motivoDoMetal` em lib/batalha/golpe.ts).
//
// COMO PROVA: clique e o que as telas escrevem (`data-casas-das-proprias`: a casa da ficha dela como o host a gravou; o
// canvas WebGL não se lê pelo DOM). Nenhum setState, evaluate de store nem store direto.
// VERMELHO (a linha está no PLANO, "L7h"): com o `casasDeMetal` do contexto do golpe desligado (stores/batalha/golpe.ts).
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l7h-passo-de-tracao-no-metal.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { sombra, yumeSubstituta } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Prop, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

/** Onde a jornada guarda os prints de layout: só com LAB_PRINTS (sem ele, quem roda não suja os PNG do repo). */
const PROVAS = process.env.LAB_PRINTS ?? ''
const ESPERA = 10_000
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const CODIGO = 'METL7H'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Passo no metal'
const ID_CENA = 'scene_l7h_metal'
const CHAVE_DO_MAPA = 'map_l7h_metal'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const YUME = yumeSubstituta.ficha.nome
const ID_DA_FICHA = 'tok-yume'

interface Casa {
  col: number
  row: number
}

const CASA_DA_YUME: Casa = { col: 2, row: 4 }
const CASA_DA_SOMBRA: Casa = { col: 13, row: 2 }
/** A grade de ferro: um baú de 1 casa, sem a etiqueta no disco (o mestre a liga por clique). */
const CASA_DA_GRADE: Casa = { col: 6, row: 6 }
/** A 2 casas da Yume e a 3 da grade: sem metal ali. */
const CASA_LONGE: Casa = { col: 4, row: 3 }
/** A 3 casas da Yume e colada na grade. */
const CASA_COLADA: Casa = { col: 5, row: 5 }
/** Um chão vazio, para fechar a ficha do objeto. */
const CHAO_VAZIO: Casa = { col: 10, row: 8 }
/** A grade da mira do Salto (alcance 4): uma volta além, 5 casas para cada lado de quem usa. */
const LADO_DA_MIRA = 5

function noCentro(casa: Casa): { x: number; y: number } {
  return { x: casa.col * GRADE + GRADE / 2, y: casa.row * GRADE + GRADE / 2 }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const grade: Prop = { id: 'grade-de-ferro', src: '', ...noCentro(CASA_DA_GRADE), width: GRADE, height: GRADE, linkedMapPath: null, mobilia: 'bau' }
  const yume: Token = { id: ID_DA_FICHA, characterId: yumeSubstituta.ficha.id, name: YUME, ...noCentro(CASA_DA_YUME), size: 1, image: null, color: '#3cff00' }
  const inimiga: Token = { id: 'tok-sombra', characterId: sombra.ficha.id, name: 'Sombra', ...noCentro(CASA_DA_SOMBRA), size: 1, image: null, color: '#5b2a86' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    props: [grade],
    tokens: [yume, inimiga],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ ...yumeSubstituta.ficha, tipo: 'jogador' }, { ...sombra.ficha, tipo: 'npc' }]
  const aventura = { version: 1, id: 'adv_l7h_metal', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre marca o "Há metal ali?" no editor e a grade de ferro como Metálica; o Salto da jogadora só passa colado na grade', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(420_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, YUME)

  // 1) O editor: o mestre clica a Yume no mapa; na Ficha do livro, Editar › Salto Ilusório no editor › "Há metal ali?".
  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await pickTool(mestre, 'Selecionar')
  await clicarNaCasa(mestre, CASA_DA_YUME)
  const livroDoMestre = mestre.getByRole('complementary', { name: 'Livro do mestre' })
  await livroDoMestre.getByRole('tab', { name: 'Ficha', exact: true }).click()
  await livroDoMestre.getByRole('button', { name: `Personagem ${YUME}` }).click()
  await livroDoMestre.getByRole('button', { name: 'Abrir ficha' }).click()
  const ficha = mestre.getByRole('dialog', { name: YUME })
  await ficha.getByRole('button', { name: 'Editar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Abrir Salto Ilusório no editor' }).click()
  const editor = mestre.getByRole('dialog', { name: 'Editor da habilidade' })
  const haMetal = editor.getByRole('checkbox', { name: /^Há metal ali\?/ })
  await haMetal.scrollIntoViewIfNeeded()
  await haMetal.check()
  await expect(haMetal).toBeChecked()
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // 2) O mapa: a grade de ferro vira Metálica pela ficha do objeto.
  await pickTool(mestre, 'Selecionar')
  await clicarNaCasa(mestre, CASA_DA_GRADE)
  const metalico = mestre.getByRole('checkbox', { name: 'Metálico' })
  await metalico.click()
  await expect(metalico).toBeChecked()
  await clicarNaCasa(mestre, CHAO_VAZIO)
  await expect(metalico).toHaveCount(0, { timeout: ESPERA })

  // 3) A batalha: na vez da Yume, a Bia usa o Salto Ilusório pelo menu dela.
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  const mesaDaBatalha = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await expect(mesaDaBatalha).toBeVisible()
  const menuDela = jogadora.getByRole('list', { name: `Ações de ${YUME}` })
  await ateAVez(mesaDaBatalha.getByRole('button', { name: 'Passar a vez' }), menuDela)
  const tela = jogadora.locator('[data-casas-das-proprias]').first()
  await expect(tela).toHaveAttribute('data-casas-das-proprias', `${ID_DA_FICHA}:${CASA_DA_YUME.col},${CASA_DA_YUME.row}`, { timeout: ESPERA })
  await menuDela.getByRole('button', { name: /^Habilidades/ }).click()
  await jogadora.getByRole('button', { name: /^Salto Ilusório/ }).first().click()

  // 4) Longe de metal: o host recusa e a ficha fica.
  await escolherACasa(jogadora, CASA_LONGE)
  await jogadora.getByRole('button', { name: /Enter/ }).click()
  // O aviso da recusa do host na tela dela: "A mesa não aceitou: não há metal ali: …" (`textoDaRecusaDaBatalha`).
  await expect(jogadora.getByText(/A mesa não aceitou: não há metal ali/).first(), 'a casa sem metal perto deveria ser recusada').toBeVisible({ timeout: ESPERA })
  await expect(tela).toHaveAttribute('data-casas-das-proprias', `${ID_DA_FICHA}:${CASA_DA_YUME.col},${CASA_DA_YUME.row}`)

  // 5) Colada na grade de ferro: passa, e a ficha dela vai para a casa escolhida (a mira fechou com a recusa: abre de novo).
  await menuDela.getByRole('button', { name: /^Habilidades/ }).click()
  await jogadora.getByRole('button', { name: /^Salto Ilusório/ }).first().click()
  await escolherACasa(jogadora, CASA_COLADA)
  await jogadora.getByRole('button', { name: /Enter/ }).click()
  await expect(tela, 'a casa colada na grade de ferro Metálica deveria passar').toHaveAttribute('data-casas-das-proprias', `${ID_DA_FICHA}:${CASA_COLADA.col},${CASA_COLADA.row}`, { timeout: ESPERA })
  if (PROVAS !== '') await jogadora.screenshot({ path: `${PROVAS}/L7h-01-salto-colado-na-grade-de-ferro-1280.png` })
})

/** Clica a casa na grade da mira (`EscolhaDoPonto`): a linha e a coluna contadas de quem usa, como a pessoa vê. */
async function escolherACasa(jogadora: Page, casa: Casa): Promise<void> {
  const grade = jogadora.getByRole('grid', { name: 'Casas em volta de quem usa' })
  const linha = grade.getByRole('row').nth(casa.row - CASA_DA_YUME.row + LADO_DA_MIRA)
  const celula = linha.getByRole('gridcell').nth(casa.col - CASA_DA_YUME.col + LADO_DA_MIRA)
  await celula.click()
  await expect(celula).toHaveAttribute('aria-selected', 'true')
}

/** Passa a vez pela Mesa da batalha do mestre até o menu de quem se espera aparecer (a ordem sai das iniciativas). */
async function ateAVez(passar: Locator, menu: Locator): Promise<void> {
  for (let vezes = 0; vezes < 4; vezes += 1) {
    if (await menu.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) return
    await passar.click()
  }
  await expect(menu).toBeVisible({ timeout: ESPERA })
}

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
