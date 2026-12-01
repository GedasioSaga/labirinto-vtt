// JORNADA SÓ POR CLIQUES (L7 do laboratório de mecânicas, MUR, "Ficou da L7b" item (h), a sobra do desenho): no mapa da
// aventura, em batalha, o mestre ergue a Muralha de Pedra do Geomante (a linha de 3 para baixo). A jogadora, na tela DELA
// pela LAN, VÊ a Muralha (as 3 casas de pedra, a mesma cara do mestre e da Arena), arrasta a ficha dela para uma casa da
// Muralha e ela não entra ("Parede no caminho", a ficha fica onde estava). Quando a Muralha acaba (2 rodadas), a pedra
// some da tela dela e o mesmo arrasto passa.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de
// store nem store direto: clique, arrasto e o que a tela dela escreve no elemento (`data-muralhas`: as casas de pedra
// pintadas; `data-casas-das-proprias`: a casa da ficha dela como o host a gravou; o canvas WebGL não se lê pelo DOM).
//
// Vista VERMELHA com o desenho desligado (`redrawMuralhas` em player/PlayerView.tsx saindo antes de pintar): a linha da
// falha está no PLANO do laboratório, item (h) da L7b.
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1475 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l7-muralha-no-mapa-da-aventura.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { geomanteDaMuralha } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'MURL07'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Muralha'
const ID_CENA = 'scene_muralha'
const CHAVE_DO_MAPA = 'map_muralha'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Iris'
const ID_PERSONAGEM = 'p-iris'
const ID_DA_FICHA = 'tok-iris'
const GEOMANTE = geomanteDaMuralha.ficha.nome
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/qualidade-de-vida/depois'
/** A pausa de gente no arrasto: segura um instante antes de andar e confere a casa antes de soltar. */
const PAUSA_DE_GENTE_MS = 250

interface Casa {
  col: number
  row: number
}

/** O Geomante na casa 6,2: a Muralha de Pedra para baixo põe a parede em 6,3, 6,4 e 6,5. A Iris na 4,4, duas casas à esquerda. */
const CASA_DO_GEOMANTE: Casa = { col: 6, row: 2 }
const CASA_DA_IRIS: Casa = { col: 4, row: 4 }
const CASA_DA_MURALHA: Casa = { col: 6, row: 4 }

function noCentro(casa: Casa): { x: number; y: number } {
  return { x: casa.col * GRADE + GRADE / 2, y: casa.row * GRADE + GRADE / 2 }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const iris: Token = { id: ID_DA_FICHA, characterId: ID_PERSONAGEM, name: FICHA, ...noCentro(CASA_DA_IRIS), size: 1, image: null, color: '#3cff00' }
  const geomante: Token = { id: 'tok-geomante', characterId: geomanteDaMuralha.ficha.id, name: GEOMANTE, ...noCentro(CASA_DO_GEOMANTE), size: 1, image: null, color: '#8a6d3b' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [iris, geomante],
  }
}

function disco(): Record<string, string> {
  const personagens = [
    // Agilidade baixa: a vez do Geomante (30) costuma vir antes; a jornada passa a vez até chegar a de cada um.
    { id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 10, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 500, sp: 100 }, maximos: { hp: 500, sp: 100 } },
    { ...geomanteDaMuralha.ficha, tipo: 'npc' },
  ]
  const aventura = { version: 1, id: 'adv_muralha', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a jogadora vê a Muralha do mestre no mapa da aventura, a ficha dela não entra; quando acaba, passa, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(420_000)
  mestre.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  const mesaDaBatalha = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await expect(mesaDaBatalha).toBeVisible()
  const passar = mesaDaBatalha.getByRole('button', { name: 'Passar a vez' })
  // No mapa da aventura as técnicas do NPC ficam na Mesa da batalha (o "Golpe" da vez dele).
  const muralhaDePedra = mesaDaBatalha.getByRole('radio', { name: /^Muralha de Pedra/ })
  const menuDela = jogadora.getByRole('list', { name: `Ações de ${FICHA}` })
  const tela = jogadora.locator('[data-muralhas]').first()

  // 1) Na vez do Geomante, o mestre ergue a Muralha de Pedra para baixo, pela Mesa da batalha.
  await ateAVez(passar, muralhaDePedra)
  await expect(tela, 'antes da Muralha a tela dela não tem pedra').toHaveAttribute('data-muralhas', '0')
  await muralhaDePedra.check()
  // O chip da seta (o rótulo dele tem o title do lado): o clique de gente.
  await mesaDaBatalha.getByTitle('Baixo', { exact: true }).click()
  await expect(mesaDaBatalha.getByRole('radio', { name: 'Baixo', exact: true })).toBeChecked()
  await mesaDaBatalha.getByRole('button', { name: /^Lançar Muralha de Pedra/ }).click()

  // 2) A jogadora vê a Muralha na tela dela: as 3 casas de pedra.
  await expect(tela, 'a jogadora deveria ver as 3 casas da Muralha na tela dela').toHaveAttribute('data-muralhas', '3', { timeout: ESPERA })

  // 3) Na vez dela, a ficha não entra na casa da Muralha: "Parede no caminho" e a ficha fica onde estava.
  await ateAVez(passar, menuDela)
  await arrastarAFichaDela(jogadora, CASA_DA_IRIS, CASA_DA_MURALHA)
  await expect(jogadora.getByText('Parede no caminho').first(), 'o host deveria recusar o passo para a Muralha').toBeVisible({ timeout: ESPERA })
  await expect(tela).toHaveAttribute('data-casas-das-proprias', `${ID_DA_FICHA}:${CASA_DA_IRIS.col},${CASA_DA_IRIS.row}`)
  await jogadora.waitForTimeout(400)
  await jogadora.screenshot({ path: `${PROVAS}/muralha-01-jogadora-ve-a-muralha-no-mapa-1280.png` })

  // 4) A Muralha acaba no começo da vez do Geomante, 2 rodadas depois: a pedra some da tela dela.
  await ateAMuralhaAcabar(passar, tela)

  // 5) Na vez dela, o mesmo arrasto passa: a ficha fica na casa onde era a Muralha.
  await ateAVez(passar, menuDela)
  await arrastarAFichaDela(jogadora, CASA_DA_IRIS, CASA_DA_MURALHA)
  await expect(tela, 'acabada a Muralha, a ficha deveria passar').toHaveAttribute('data-casas-das-proprias', `${ID_DA_FICHA}:${CASA_DA_MURALHA.col},${CASA_DA_MURALHA.row}`, { timeout: ESPERA })
  await jogadora.waitForTimeout(400)
  await jogadora.screenshot({ path: `${PROVAS}/muralha-02-acabou-e-a-ficha-passa-1280.png` })
})

/** Passa a vez pela Mesa da batalha do mestre até o menu de quem se espera aparecer (a ordem sai das iniciativas). */
async function ateAVez(passar: Locator, menu: Locator): Promise<void> {
  for (let vezes = 0; vezes < 4; vezes += 1) {
    if (await menu.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) return
    await passar.click()
  }
  await expect(menu).toBeVisible({ timeout: ESPERA })
}

/** Passa a vez até a tela dela não ter mais pedra (a Muralha dura 2 rodadas: no máximo 6 passes). */
async function ateAMuralhaAcabar(passar: Locator, tela: Locator): Promise<void> {
  for (let vezes = 0; vezes < 6; vezes += 1) {
    await passar.click()
    if (await expect(tela).toHaveAttribute('data-muralhas', '0', { timeout: 3000 }).then(() => true, () => false)) return
  }
  await expect(tela, 'a Muralha deveria sumir da tela dela quando acaba').toHaveAttribute('data-muralhas', '0', { timeout: ESPERA })
}

/** O centro da casa na tela dela, pela câmera que o canvas publica (`data-camera`: x, y e escala em px de tela). */
async function casaNaTelaDela(jogadora: Page, casa: Casa): Promise<{ x: number; y: number }> {
  const canvas = jogadora.locator('canvas[data-camera]').first()
  await expect(canvas).toHaveAttribute('data-camera', /\d/)
  const [x, y, escala] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null || x === undefined || y === undefined || escala === undefined) throw new Error('o mapa da jogadora não está na tela')
  const centro = noCentro(casa)
  return { x: caixa.x + x + centro.x * escala, y: caixa.y + y + centro.y * escala }
}

/** Arrasta a ficha dela como gente: aperta, segura, anda em passos, confere a casa e solta. */
async function arrastarAFichaDela(jogadora: Page, de: Casa, para: Casa): Promise<void> {
  const inicio = await casaNaTelaDela(jogadora, de)
  const fim = await casaNaTelaDela(jogadora, para)
  await jogadora.mouse.move(inicio.x, inicio.y)
  await jogadora.mouse.down()
  await jogadora.waitForTimeout(PAUSA_DE_GENTE_MS)
  await jogadora.mouse.move(fim.x, fim.y, { steps: 12 })
  await jogadora.waitForTimeout(PAUSA_DE_GENTE_MS)
  await jogadora.mouse.up()
}
