// JORNADA SÓ POR CLIQUES DA L7f (b) (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L7, "Ficou
// da L7e" (b)): a jornada (2) da L7e (o agarrado que vai junto no mapa da aventura pela LAN) com o 1º arrasto do mestre
// na ficha da jogadora conferido de primeira, sem a 2ª tentativa. A causa: o corpo do Judge (que fica de pé atrás da
// ficha e passa por cima da casa de cima) ganhava o aperto antes da ficha (`judgeGesture.pointerDown` vem antes do
// `findSelectableAt` no pointerdown), e o 1º arrasto levava o Judge. Agora a ficha debaixo do dedo ganha dele
// (`acertou` do `createJudgeGesture` no pixi/PixiCanvas.tsx). A jornada (1), a da Arena, segue na da L7e.
//
// VERMELHO (a linha está no PLANO, "L7f FEITA"): sem o conserto, "L7f (b): o 1º arrasto do mestre deveria pegar a ficha
// da jogadora … Expected: tok-iris:5,1 Received: tok-iris:5,2".
//
// COMO RODAR: LAB_PORTA=1466 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l7f-primeiro-arrasto.spec.ts --workers=1 -g "mapa da aventura"
//
// O texto abaixo é o cabeçalho da jornada da L7e, de onde esta saiu.
//
// JORNADAS SÓ POR CLIQUES DA L7e (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L7, "Ficou da
// L7d" (b), e o achado do auditor do bloco 11: a L7d mexeu na mira e no encaixe do `pixi/PixiCanvas.tsx` e do `App.tsx`
// sem jornada nem navegador).
//
// (1) Na Arena, o Bastião Vigia (a Sentinela que deixa QUALQUER ação fora da vez, `bastiaoVigia` em
// src/lib/laboratorio/personas.testkit.ts) contra a Sombra. Ela foge de perto; no menu do centro ele escolhe o Golpe de
// Escudo (corpo a corpo, alcance 1), a mira abre com ela marcada e o Enter sai direto, sem o "Fora do alcance" (L7d (p):
// `MiraDoGolpe` pelo `MenuDaVez`, `todosQueSaemAoMandar` com a `oportunidade`).
//
// (2) No mapa da aventura, pela LAN: a Bia joga a Iris, que agarra a Sombra (o Agarrado com "arrasta") e arrasta a ficha
// dela 2 casas: a Sombra vai junto (o passo que o host aceitou, `onBatalhaAndou` no App.tsx, L7d (m)), e o Bastião Vigia,
// de quem a Iris fugiu, contra-ataca pela Mesa da batalha com o Golpe de Escudo, sem o "Usar mesmo assim" (`contraOP` em
// batalhaJanela/espelhoOP.ts). Depois o mestre arrasta a Iris no mapa dele e a Sombra vai junto de novo
// (`arrastarOsAgarradosDoMestre` no PixiCanvas).
//
// COMO PROVA: clique, arrasto e o que a tela escreve (o Registro da batalha; o canvas WebGL não se lê pelo DOM). Nenhum
// setState, evaluate de store nem store direto. O mestre é o app inteiro com o disco de mentira; a jogadora é o
// `player.html` inteiro noutro contexto (helpers/lanDeMentira.ts).
//
// VERMELHOS (as linhas estão no PLANO, "L7e FEITA"): a `oportunidade` trocada por `null` na mira do MenuDaVez e no
// `contraOP`; o corpo do `arrastarOsAgarrados` (stores/batalhaFabrica.ts) desligado.
//
// COMO RODAR: LAB_PORTA=1466 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l7e-agarrado-e-oportunidade.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import type { Efeito } from '../src/lib/batalha/mecanica/modelo'
import { condicaoDaFabrica } from '../src/lib/condicoes/fabrica'
import type { CondicaoNaHabilidade } from '../src/lib/condicoes/modelo'
import { bastiaoVigia, comAs, sombra, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

/** Onde a jornada guarda os prints de layout: só com LAB_PRINTS (sem ele, quem roda não suja os PNG do repo). */
const PROVAS = process.env.LAB_PRINTS ?? ''
const VIGIA = bastiaoVigia.ficha.nome
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** A pausa de gente no arrasto: segura um instante antes de andar e confere a casa antes de soltar. */
const PAUSA_DE_GENTE_MS = 250
/** A faixa da troca de vez (e a do contra-ataque) sai em 1,7 s. */
const FAIXA_DA_VEZ_MS = 2500

interface Casa {
  col: number
  row: number
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('na Arena, a Sombra foge do Bastião Vigia e o Golpe de Escudo fora da vez sai nela sem o "Fora do alcance"', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB7E')
  await page.getByRole('button', { name: `Pôr ${VIGIA} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Sombra no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  // O Vigia nasce na casa 1,3 e a Sombra na 10,3: o mestre a cola nele (2,3) e, na vez dela, a leva para a 6,3.
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 2, row: 3 })
  await vezDaArena(page, 'Sombra')
  await vezDaArena(page, 'Sombra')
  await arrastarFicha(page, { col: 2, row: 3 }, { col: 6, row: 3 })
  await expect(registro.getByRole('listitem').filter({ hasText: /Sentinela \(Inimigo sai de perto/ }).first()).toBeVisible()

  // O menu do centro: qualquer ação fora da vez. O Vigia escolhe a técnica corpo a corpo, e a mira abre com quem fugiu.
  const doContra = page.getByRole('list', { name: 'Contra-ataque' })
  await doContra.getByRole('button', { name: /^Habilidade/ }).click()
  await page.getByRole('button', { name: /^Golpe de Escudo/ }).first().click()
  await expect(page.getByRole('checkbox', { name: /Sombra/ }), 'a mira abre com quem fugiu marcado').toBeChecked()
  await page.getByRole('button', { name: /Enter/ }).click()
  // A Sombra está 4 casas longe: o golpe a alcança da casa de onde ela saiu (decisão (b) da L7c), sem perguntar.
  await expect.soft(page.getByText(/Fora do alcance/), 'a mira não deveria perguntar o alcance de quem fugiu').toHaveCount(0)
  await expect(registro.getByRole('listitem').filter({ hasText: new RegExp(`${VIGIA} usa Golpe de Escudo em Sombra \\(contra-ataque\\)`) }).first()).toBeVisible({ timeout: ESPERA })
  if (PROVAS !== '') await page.screenshot({ path: `${PROVAS}/L7e-01-arena-golpe-de-escudo-em-quem-fugiu-1280.png` })
})

/** Passa a vez (o botão do mestre na Arena) até chegar a de `nome`: a ordem sai do sorteio. */
async function vezDaArena(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

// ── (2) O mapa da aventura, pela LAN ──

const CODIGO = 'AGRL7F'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Agarrado vai junto'
const ID_CENA = 'scene_l7e'
const CHAVE_DO_MAPA = 'map_l7e'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const IRIS = 'Iris'
const ID_DA_IRIS = 'tok-iris'

/** O Agarrado com "arrasta" (quem segura fica Segurando); só sai pagando um SP que ninguém tem: fica a jornada inteira. */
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
/** O arrasto do mestre: 1 casa para o norte, o Mov que sobra à Iris (2/3; a Sombra, abaixo dela, fica a 2 casas e anda 1). */
const ARRASTO_DO_MESTRE: Casa = { col: 5, row: 1 }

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
  const aventura = { version: 1, id: 'adv_l7e', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test('no mapa da aventura, a Sombra agarrada vai junto no passo da Bia e no arrasto do mestre; o Vigia contra-ataca sem o "Usar mesmo assim"', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(420_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  bia.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, IRIS)

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 3/ }).click()
  const mesaDaBatalha = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await expect(mesaDaBatalha).toBeVisible()
  const passar = mesaDaBatalha.getByRole('button', { name: 'Passar a vez' })
  const botaoDoRegistro = mesaDaBatalha.getByRole('button', { name: /^Registro/ })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = mesaDaBatalha.getByRole('list', { name: /^Registro da batalha/ })
  const arrastouASombra = registro.getByRole('listitem').filter({ hasText: `${IRIS} arrastou Sombra` })
  const menuDela = bia.getByRole('list', { name: `Ações de ${IRIS}` })

  // 1) Na vez da Iris, a Bia agarra a Sombra pelo menu dela.
  await ateAVez(passar, menuDela)
  await menuDela.getByRole('button', { name: /^Habilidades/ }).click()
  await bia.getByRole('button', { name: /^Agarrão/ }).first().click()
  const naSombra = bia.getByRole('checkbox', { name: /Sombra/ })
  if (!(await naSombra.isChecked())) await naSombra.click()
  const noVigia = bia.getByRole('checkbox', { name: new RegExp(VIGIA) })
  if ((await noVigia.count()) > 0 && (await noVigia.isChecked())) await noVigia.click()
  await bia.getByRole('button', { name: /Enter/ }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: `${IRIS} usa Agarrão em Sombra` }).first(), 'a Iris deveria agarrar a Sombra').toBeVisible({ timeout: ESPERA })

  // 2) A Bia arrasta a ficha dela 2 casas para longe do Vigia: o host aceita o passo e a Sombra agarrada vai junto.
  await arrastarNaTela(bia, CASA_DA_IRIS, PASSO_DA_BIA)
  await expect(bia.locator('[data-casas-das-proprias]').first()).toHaveAttribute('data-casas-das-proprias', `${ID_DA_IRIS}:${PASSO_DA_BIA.col},${PASSO_DA_BIA.row}`, { timeout: ESPERA })
  await expect.soft(arrastouASombra, 'no passo da Bia, a Sombra agarrada deveria ir junto').toHaveCount(1, { timeout: ESPERA })

  // 3) A Iris fugiu de perto do Vigia: a Sentinela dele dispara, e o mestre contra-ataca pela Mesa com o Golpe de Escudo.
  // Ela está 3 casas longe; o golpe a alcança da casa de onde ela saiu, sem o "Usar mesmo assim".
  await expect(mesaDaBatalha.getByRole('heading', { name: 'Contra-ataque' })).toBeVisible({ timeout: ESPERA })
  await mesaDaBatalha.getByRole('radio', { name: /^Golpe de Escudo/ }).check()
  await mesaDaBatalha.getByRole('button', { name: /^Contra-atacar com Golpe de Escudo/ }).first().click()
  await expect.soft(mesaDaBatalha.getByRole('button', { name: 'Usar mesmo assim' }), 'a Mesa não deveria perguntar o alcance de quem fugiu').toHaveCount(0)
  // A reação ao golpe é da Bia, na tela dela: ela segue sem reagir, e a vez volta à Iris.
  await bia.getByRole('dialog', { name: 'Reação' }).getByRole('button', { name: 'Não reagir' }).click({ timeout: ESPERA })
  await expect.soft(registro.getByRole('listitem').filter({ hasText: new RegExp(`${VIGIA} usa Golpe de Escudo em ${IRIS} \\(contra-ataque\\)`) }).first()).toBeVisible({ timeout: ESPERA })
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/L7e-02-mapa-contra-do-vigia-e-o-arrastou-1280.png` })

  // 4) O mestre arrasta a Iris 1 casa no mapa dele (a tela da Bia a mostra lá): a Sombra vai junto de novo.
  // A janela do mestre na frente, e a faixa da vez do contra-ataque (cobre o mapa por uns 2 s) já fora.
  await mestre.bringToFront()
  await mestre.waitForTimeout(FAIXA_DA_VEZ_MS)
  await arrastarNaTela(mestre, PASSO_DA_BIA, ARRASTO_DO_MESTRE)
  const naCasaNova = `${ID_DA_IRIS}:${ARRASTO_DO_MESTRE.col},${ARRASTO_DO_MESTRE.row}`
  const telaDaBia = bia.locator('[data-casas-das-proprias]').first()
  // Achado da L7e (PLANO, "Ficou da L7e" (c)): o 1º arrasto do mestre na ficha da jogadora não a pega (ela não levanta e
  // fica na casa; visto com a janela na frente e 6 s de espera); o 2º pega. O mestre tenta de novo, como gente.
  await expect(telaDaBia, 'L7f (b): o 1º arrasto do mestre deveria pegar a ficha da jogadora').toHaveAttribute('data-casas-das-proprias', naCasaNova, { timeout: ESPERA })
  await expect(telaDaBia, 'a Iris deveria estar onde o mestre a soltou').toHaveAttribute('data-casas-das-proprias', naCasaNova, { timeout: ESPERA })
  await expect(arrastouASombra, 'no arrasto do mestre, a Sombra agarrada deveria ir junto').toHaveCount(2, { timeout: ESPERA })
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
