// JORNADA SÓ POR CLIQUES DA L7g (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L7, "Ficou da
// L7f" (a), fila nº 14d): a Mesa da batalha no "age fora da vez" de um gatilho. No print L7e-02 a troca dizia "1. Bastião Vigia
// atacou / 3. Volta para Bastião Vigia", com o selo "Tirou 20 na reação" sem reação rolada, e o aviso "Bia entrou e está sem
// personagem" seguia na tela com a Iris já atribuída.
//
// No mapa da aventura, pela LAN de mentira: a Bia entra (o aviso aparece) e o mestre lhe dá a Iris (o aviso sai). A Iris
// agarra a Sombra e anda 2 casas para longe do Bastião Vigia; a Sentinela dele dispara e a Mesa abre a troca: "1. Sentinela
// de Bastião Vigia disparou / 2. Bastião Vigia age fora da vez / 3. Volta para Iris", sem o dado do 20.
//
// COMO PROVA: clique, arrasto e o que a tela escreve. Nenhum setState, evaluate de store nem store direto. O mestre é o app
// inteiro com o disco de mentira; a jogadora é o `player.html` inteiro noutro contexto (helpers/lanDeMentira.ts).
//
// VERMELHO (a linha está no PLANO, "L7g"): com o MesaDaBatalha.tsx, o espelhoOP.ts e o hostBridge.ts de antes.
//
// COMO RODAR: LAB_PORTA=1481 LAB_NAVEGADOR=msedge npx playwright test e2e/tela-l7g-mesa-age-fora-da-vez.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import type { Efeito } from '../src/lib/batalha/mecanica/modelo'
import { condicaoDaFabrica } from '../src/lib/condicoes/fabrica'
import type { CondicaoNaHabilidade } from '../src/lib/condicoes/modelo'
import { bastiaoVigia, comAs, sombra, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

/** Onde a jornada guarda os prints de layout: só com LAB_PRINTS (sem ele, quem roda não suja os PNG do repo). */
const PROVAS = process.env.LAB_PRINTS ?? ''
const VIGIA = bastiaoVigia.ficha.nome
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
/** O aviso de quem entra dura 10 s (`PLAYER_JOINED_TOAST_MS`): sair bem antes disso é a ficha dada, não o prazo. */
const AVISO_SAI_MS = 3000
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** A pausa de gente no arrasto: segura um instante antes de andar e confere a casa antes de soltar. */
const PAUSA_DE_GENTE_MS = 250
/** Intervalo entre duas leituras da câmera: duas iguais seguidas = a câmera parou (F9, 05/12). */
const CAMERA_PARADA_MS = 200

const CODIGO = 'AGRL7G'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Mesa do gatilho'
const ID_CENA = 'scene_l7g'
const CHAVE_DO_MAPA = 'map_l7g'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const IRIS = 'Iris'
const ID_DA_IRIS = 'tok-iris'
const SEM_PERSONAGEM = `${BIA} entrou e está sem personagem`

interface Casa {
  col: number
  row: number
}

/** O Agarrado com "arrasta" (quem segura fica Segurando); só sai pagando um SP que ninguém tem. */
const ENRAIZADO = condicaoDaFabrica('enraizado')
const AGARRADO: CondicaoNaHabilidade = {
  nome: 'Agarrado',
  cor: ENRAIZADO?.cor ?? '#888888',
  simbolo: ENRAIZADO?.simbolo ?? 'x',
  tipo: 'negativa',
  pecas: [{ tipo: 'agarra', segura: 'Segurando', arrasta: true }],
  prazo: { modo: 'ateTirar', deNovo: 'renova' },
  saidas: [{ tipo: 'pagar', como: 'ou', paga: 'sp', v: 999, atr: 'forca', cd: 15, contra: 'forca' }],
}

/** A Iris da Bia: o Agarrão que não erra (Ação Simples, sem custo) e a Agilidade alta para andar com quem segura. */
function iris() {
  const base = ficha(IRIS, { forca: 60, agilidade: 60, resistencia: 40 }, { hp: 900, sp: 200, escudo: 0 }, {})
  const agarra: Efeito = { tipo: 'selo', nome: 'Agarrado', duracao: 'ateTirar', propria: AGARRADO }
  const agarrao = tecnica('Agarrão', base, (golpe) => ({ ...golpe, acao: 'simples', custos: [], teste: { tipo: 'naoErra' }, efeitos: [agarra] }))
  return { ...comAs(base, [agarrao]), tipo: 'jogador' }
}

const IRIS_FICHA = iris()
/** A Iris no meio; a Sombra colada a leste (quem ela agarra) e o Vigia colado a oeste (de quem ela foge). */
const CASA_DA_IRIS: Casa = { col: 5, row: 4 }
const CASA_DA_SOMBRA: Casa = { col: 6, row: 4 }
const CASA_DO_VIGIA: Casa = { col: 4, row: 4 }
/** O passo da Bia: 2 casas para o norte, para longe do Vigia. */
const PASSO_DA_BIA: Casa = { col: 5, row: 2 }

function noCentro(casa: Casa): { x: number; y: number } {
  return { x: casa.col * GRADE + GRADE / 2, y: casa.row * GRADE + GRADE / 2 }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, casa: Casa, color: string): Token => ({ id, characterId, name, ...noCentro(casa), size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [
      token(ID_DA_IRIS, IRIS_FICHA.id, IRIS, CASA_DA_IRIS, '#3cff00'),
      token('tok-sombra', sombra.ficha.id, 'Sombra', CASA_DA_SOMBRA, '#5b2a86'),
      token('tok-vigia', bastiaoVigia.ficha.id, VIGIA, CASA_DO_VIGIA, '#c0392b'),
    ],
  }
}

function disco(): Record<string, string> {
  const personagens = [IRIS_FICHA, { ...sombra.ficha, tipo: 'npc' }, { ...bastiaoVigia.ficha, tipo: 'npc' }]
  const aventura = { version: 1, id: 'adv_l7g', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('no "age fora da vez" da Sentinela, a Mesa diz o gatilho e a vez da Iris, sem o 20 da reação; o aviso de quem entrou sai com a ficha dada', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  bia.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)

  // 1) A Bia entrou sem ficha: o aviso pede o Grupo. O mestre lhe dá a Iris, e o aviso sai (bem antes do prazo dele).
  const avisoDeSemPersonagem = mestre.getByText(SEM_PERSONAGEM)
  await expect(avisoDeSemPersonagem, 'a Bia entrou sem ficha: o mestre deveria ler o aviso').toBeVisible({ timeout: ESPERA })
  await mestreAtribui(mestre, BIA, IRIS)
  await expect.soft(avisoDeSemPersonagem, 'a Iris é da Bia: o "sem personagem" deveria sair da pilha').toHaveCount(0, { timeout: AVISO_SAI_MS })

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 3/ }).click()
  const mesaDaBatalha = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await expect(mesaDaBatalha).toBeVisible()
  const passar = mesaDaBatalha.getByRole('button', { name: 'Passar a vez' })
  const menuDela = bia.getByRole('list', { name: `Ações de ${IRIS}` })

  // 2) Na vez da Iris, a Bia agarra a Sombra e anda 2 casas para longe do Vigia.
  await ateAVez(passar, menuDela)
  await menuDela.getByRole('button', { name: /^Habilidades/ }).click()
  await bia.getByRole('button', { name: /^Agarrão/ }).first().click()
  const naSombra = bia.getByRole('checkbox', { name: /Sombra/ })
  if (!(await naSombra.isChecked())) await naSombra.click()
  const noVigia = bia.getByRole('checkbox', { name: new RegExp(VIGIA) })
  if ((await noVigia.count()) > 0 && (await noVigia.isChecked())) await noVigia.click()
  await bia.getByRole('button', { name: /Enter/ }).click()
  await arrastarNaTela(bia, CASA_DA_IRIS, PASSO_DA_BIA)
  await expect(bia.locator('[data-casas-das-proprias]').first()).toHaveAttribute('data-casas-das-proprias', `${ID_DA_IRIS}:${PASSO_DA_BIA.col},${PASSO_DA_BIA.row}`, { timeout: ESPERA })

  // 3) A Sentinela do Vigia dispara: a troca diz o gatilho e devolve a vez à Iris, e não mostra o dado do 20.
  await expect(mesaDaBatalha.getByRole('heading', { name: 'Contra-ataque' })).toBeVisible({ timeout: ESPERA })
  const trilha = mesaDaBatalha.getByRole('list', { name: 'Ordem desta troca' }).getByRole('listitem')
  await expect.soft(trilha, 'a troca deveria dizer o gatilho, quem age e para quem a vez volta').toHaveText([`1. Sentinela de ${VIGIA} disparou`, `2. ${VIGIA} age fora da vez`, `3. Volta para ${IRIS}`])
  await expect.soft(mesaDaBatalha.getByLabel('Tirou 20 na reação'), 'ninguém rolou reação: sem o dado do 20').toHaveCount(0)
  if (PROVAS !== '') {
    // O print espera o palco do Agarrão passar (o corte e o número tocam um de cada vez, segundos depois do golpe) e rola a
    // troca até a trilha, como o mestre faria para lê-la.
    await expect(mestre.locator('.bt-ef-corte, .bt-ef-numero')).toHaveCount(0, { timeout: ESPERA })
    await trilha.first().scrollIntoViewIfNeeded()
    await mestre.screenshot({ path: `${PROVAS}/L7g-01-mesa-age-fora-da-vez-do-gatilho-1280.png` })
  }

  // 4) O Vigia usa o Golpe de Escudo; a Bia não reage, e o rodapé diz que ele agiu fora da vez.
  await mesaDaBatalha.getByRole('radio', { name: /^Golpe de Escudo/ }).check()
  await mesaDaBatalha.getByRole('button', { name: /^Contra-atacar com Golpe de Escudo/ }).first().click()
  await bia.getByRole('dialog', { name: 'Reação' }).getByRole('button', { name: 'Não reagir' }).click({ timeout: ESPERA })
  await expect.soft(mesaDaBatalha.getByText(`${VIGIA} agiu fora da vez com Golpe de Escudo.`), 'o rodapé deveria dizer que ele agiu fora da vez').toBeVisible({ timeout: ESPERA })
  await expect(mesaDaBatalha.getByRole('heading', { name: 'Contra-ataque' })).toHaveCount(0, { timeout: ESPERA })
})

/** Passa a vez pela Mesa da batalha do mestre até o menu de quem se espera aparecer (a ordem sai das iniciativas). */
async function ateAVez(passar: Locator, menu: Locator): Promise<void> {
  for (let vezes = 0; vezes < 4; vezes += 1) {
    if (await menu.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) return
    await passar.click()
  }
  await expect(menu).toBeVisible({ timeout: ESPERA })
}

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

/**
 * Espera a câmera parar, como gente espera a tela assentar. Ao confirmar o Agarrão a mira fecha e a câmera volta em
 * alguns quadros; a casa lida no meio da volta errava a ficha (F9, 05/12: "Received: tok-iris:5,4" e "tok-iris:4,2",
 * 3 de 5 no HEAD e 3 de 4 no código de antes do bloco 18; com a espera, 5 de 5 verdes).
 */
async function cameraParada(pagina: Page): Promise<void> {
  const canvas = pagina.locator('canvas[data-camera]').first()
  let anterior = ''
  await expect
    .poll(
      async () => {
        const agora = (await canvas.getAttribute('data-camera')) ?? ''
        const parada = agora !== '' && agora === anterior
        anterior = agora
        return parada
      },
      { message: 'a câmera da Bia não parou', timeout: ESPERA, intervals: [CAMERA_PARADA_MS] },
    )
    .toBe(true)
}

/** Arrasta a ficha como gente: espera a tela parar, aperta, segura, anda em passos, confere a casa e solta. */
async function arrastarNaTela(pagina: Page, de: Casa, para: Casa): Promise<void> {
  await cameraParada(pagina)
  const inicio = await casaNaTela(pagina, de)
  const fim = await casaNaTela(pagina, para)
  await pagina.mouse.move(inicio.x, inicio.y)
  await pagina.mouse.down()
  await pagina.waitForTimeout(PAUSA_DE_GENTE_MS)
  await pagina.mouse.move(fim.x, fim.y, { steps: 12 })
  await pagina.waitForTimeout(PAUSA_DE_GENTE_MS)
  await pagina.mouse.up()
}
