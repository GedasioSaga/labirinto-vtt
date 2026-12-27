// JORNADA SÓ POR CLIQUES DAS TRANSFORMAÇÕES PELA LAN, etapa M4b (docs/design/transformacoes/PLANO.md, pendências 3, 14 e 15).
// A Bia joga o Kael pela LAN; o token dele tem a aura Trevas do mestre.
//   1. (14 e 15) A Bia abre o menu "Aura" da ficha dela (botão direito no disco). O mestre liga a forma Chama (aura de
//      fogo) na ficha do Kael: na tela da Bia o menu some, porque a aura que vale é a da forma. Ele desliga a Chama: o menu
//      volta com a Trevas de antes. A aura é pintada no Pixi; o sinal no DOM dela é o menu.
//   2. (15) O mestre liga a Fúria (quem decide é o mestre) e começa a batalha: na vez do Kael, a faixa da Bia diz "o mestre
//      comanda", e as ações dela não aparecem (o host já recusava o pedido dela pelo `podeAgir`).
//   3. (3) Na vez do Kael, a Bia liga a Brasa ("não deixa desligar antes do fim da batalha", tranca a Patada) pelo menu dela:
//      o Desfazer fica apagado com "Brasa só desliga no fim da batalha" e a Patada apagada com "fora da forma Brasa".
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora é o
// `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate, dispatchEvent nem
// store: clique, tecla e texto. O ponto do disco na tela dela sai da mesma conta da câmera do "Centralizar em mim"
// (`freeAreaCenter`, com a caixa do painel lida pelo DOM).
//
// VERMELHO (visto em 06/12, com os consertos da M4b desfeitos à mão): ver o PLANO, "M4b: o que entrou".
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch, e o teste reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1466 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-transformacao-aura.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Page } from '@playwright/test'
import { formaMontada, kaelDragao, rosa } from '../src/lib/laboratorio/personas.testkit'
import { comATecnicaTrancada } from '../src/components/batalha/editor/pecas/ligacoes'
import type { CartaoDaFicha, Personagem } from '../src/lib/personagem'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import { freeAreaCenter } from '../src/pixi/world'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const BIA = 'Bia'
const KAEL = 'Kael'
const NPC = 'Rosa'
const AVENTURA = 'TESTE-CLAUDE Aura'
const ID_CENA = 'scene_aura'
const CHAVE_DO_MAPA = 'map_aura'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/transformacoes/provas'

/** O Kael Dragão do laboratório como ficha de jogador "Kael", só com as formas pedidas (e a Patada trancada pela Brasa), sem o Sopro. */
function kaelCom(formas: CartaoDaFicha[]): Personagem {
  const dragao = kaelDragao.ficha
  const brasa = formas.find((forma) => forma.nome === 'Brasa')
  const abas = Object.fromEntries(
    // O Sopro pede o Fogo 1, que este Kael não tem: fica de fora, e a lista de Habilidades abre na Patada.
    Object.entries(dragao.abas).map(([aba, cartoes]) => [aba, cartoes.filter((cartao) => cartao.nome !== 'Sopro').map((cartao) => (brasa !== undefined && cartao.nome === 'Patada' ? comATecnicaTrancada(cartao, { id: brasa.id, nome: brasa.nome }, true) : cartao))]),
  )
  return { ...dragao, nome: KAEL, tipo: 'jogador', abas: { ...abas, transformacoes: formas }, cartoesAtivos: [] }
}

function mapa(kael: Personagem): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const doKael: Token = { id: 'tok-kael', characterId: kael.id, name: KAEL, x: 5 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00', aura: { tipo: 'trevas', ligada: true } }
  const daRosa: Token = { id: 'tok-rosa', characterId: rosa.ficha.id, name: NPC, x: 9 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color: '#c0392b' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [doKael, daRosa],
  }
}

function disco(kael: Personagem): Record<string, string> {
  const doMestre = { ...rosa.ficha, tipo: 'npc' }
  const aventura = { version: 1, id: 'adv_aura', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [kael, doMestre], mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa(kael)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

/** Mestre e Bia na mesa, com o Kael dela. */
async function mesaComABia(mestre: Page, browser: Parameters<typeof jogadoraEntra>[0], baseURL: string | undefined, codigo: string, kael: Personagem): Promise<Page> {
  mestre.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(kael), aventura: AVENTURA, codigo, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, KAEL)
  return jogadora
}

/** O mestre abre a ficha do Kael pelo token (Cena › Buscar objeto › Personagem › Abrir ficha), aba Transformações, e aperta "Ativar <forma>" (liga ou desliga). */
async function mestreAperta(mestre: Page, forma: string): Promise<void> {
  const ficha = mestre.getByRole('dialog').filter({ hasText: KAEL }).last()
  if (!(await ficha.isVisible())) {
    await abrirPaginaDoLivro(mestre, 'Cena')
    await mestre.getByRole('searchbox', { name: 'Buscar objeto' }).fill(KAEL)
    await mestre.getByRole('button', { name: KAEL, exact: true }).first().click()
    await mestre.getByRole('button', { name: /^Personagem/ }).click()
    await mestre.getByRole('button', { name: 'Abrir ficha' }).click()
    await ficha.getByRole('tab', { name: /^Transformações/ }).click()
  }
  await ficha.getByRole('button', { name: `Ativar ${forma}` }).click()
}

/** A Bia centraliza a ficha dela (o "Centralizar em mim" pelo teclado: a câmera salta) e aperta o botão direito no disco. */
async function biaAbreOMenuDaFicha(jogadora: Page): Promise<void> {
  await jogadora.locator('button.pp-mine').press('Enter')
  const painel = jogadora.locator('aside.pp-panel')
  const caixa = (await painel.isVisible()) ? await painel.boundingBox() : await jogadora.locator('.pp-bar').boundingBox()
  const obstaculos = caixa === null ? [] : [{ minX: caixa.x, minY: caixa.y, maxX: caixa.x + caixa.width, maxY: caixa.y + caixa.height }]
  const centro = freeAreaCenter(TELA, obstaculos)
  await jogadora.waitForTimeout(600)
  await jogadora.mouse.click(centro.x, centro.y, { button: 'right' })
}

/** O mestre passa a vez (Mesa da batalha) até a de `nome`. */
async function vezDe(mestre: Page, nome: string): Promise<void> {
  const quem = mestre.locator('.bt-turno__quem')
  const passar = mestre.getByRole('complementary', { name: 'Mesa da batalha' }).getByRole('button', { name: 'Passar a vez' })
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await passar.click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

/** O mestre começa a batalha com as duas fichas do mapa. */
async function mestreComecaABatalha(mestre: Page): Promise<void> {
  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toBeVisible()
}

test('a aura da forma pela LAN: o menu "Aura" da Bia some enquanto a Chama vale e volta com a Trevas quando ela acaba', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  const base = kaelDragao.ficha
  const jogadora = await mesaComABia(mestre, browser, baseURL, 'AURA4B', kaelCom([formaMontada('Chama', base, { aura: 'fogo' })]))

  // A aura do token: o menu da ficha dela mostra a Trevas, acesa.
  await biaAbreOMenuDaFicha(jogadora)
  const aura = jogadora.getByRole('menuitemcheckbox')
  await expect(aura).toHaveAttribute('title', 'Trevas', { timeout: ESPERA })
  await expect(aura).toHaveAttribute('aria-checked', 'true')
  await jogadora.screenshot({ path: `${PROVAS}/M4b-01-bia-menu-aura-trevas-do-token-1280.png` })

  // O mestre liga a Chama: a aura que vale é a da forma, e o menu da Bia some.
  await mestreAperta(mestre, 'Chama')
  await expect(aura, 'com a Chama ligada, o menu "Aura" da Bia deveria sumir (a aura é da forma)').toHaveCount(0, { timeout: ESPERA })
  await jogadora.screenshot({ path: `${PROVAS}/M4b-02-bia-sem-menu-com-a-aura-da-chama-1280.png` })

  // Ele desliga a Chama: a Trevas volta, com o menu.
  await mestreAperta(mestre, 'Chama')
  await jogadora.waitForTimeout(800)
  if ((await aura.count()) === 0) await biaAbreOMenuDaFicha(jogadora)
  await expect(aura).toHaveAttribute('title', 'Trevas', { timeout: ESPERA })
})

test('a Fúria no controle do mestre: na vez do Kael, a faixa da Bia diz que o mestre comanda', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  const base = kaelDragao.ficha
  const jogadora = await mesaComABia(mestre, browser, baseURL, 'FURIA4', kaelCom([formaMontada('Fúria', base, { controle: 'mestre' })]))

  await mestreAperta(mestre, 'Fúria')
  await mestre.keyboard.press('Escape')
  await mestreComecaABatalha(mestre)
  await vezDe(mestre, KAEL)
  const estado = jogadora.locator('.bt-faixa__estado')
  await expect(estado, 'a faixa da Bia deveria dizer que o mestre comanda o Kael descontrolado').toContainText(`Vez de ${KAEL} · o mestre comanda`, { timeout: ESPERA })
  await expect(jogadora.getByRole('list', { name: `Ações de ${KAEL}` })).toHaveCount(0)
  // A faixa "Vez de Kael" passa primeiro (os efeitos cobrem a tela no print).
  await expect(jogadora.locator('.pp-batalha-efeitos[data-pulavel="sim"]')).toHaveCount(0, { timeout: ESPERA })
  await jogadora.screenshot({ path: `${PROVAS}/M4b-03-bia-ve-o-mestre-comandar-o-kael-na-furia-1280.png` })
})

test('a Brasa travada pela LAN: na tela da Bia, o Desfazer apagado com o motivo e a Patada trancada', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  const base = kaelDragao.ficha
  const jogadora = await mesaComABia(mestre, browser, baseURL, 'BRASA4', kaelCom([formaMontada('Brasa', base, { travada: true })]))

  await mestreComecaABatalha(mestre)
  await vezDe(mestre, KAEL)
  const acoes = jogadora.getByRole('list', { name: `Ações de ${KAEL}` })
  await expect(acoes).toBeVisible({ timeout: ESPERA })

  // A Bia liga a Brasa pelo menu dela.
  await acoes.getByRole('button', { name: /^Transformação/ }).click()
  await jogadora.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: /^Brasa/ }).click()
  const painel = jogadora.getByRole('form', { name: 'Brasa' })
  const livre = painel.getByRole('group', { name: 'Que ação você gastou?' }).locator('label').filter({ hasText: /^Livre/ })
  if ((await livre.count()) > 0) await livre.click()
  await expect(painel.locator('.bt-forma__motivo')).toHaveText([])
  await painel.getByRole('button', { name: /^Ativar/ }).click()
  await expect(painel).toBeHidden({ timeout: ESPERA })

  // O Desfazer apagado com o motivo (pendência 3).
  await expect(acoes).toBeVisible({ timeout: ESPERA })
  await acoes.getByRole('button', { name: /^Transformação/ }).click()
  await jogadora.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: /^Brasa/ }).click()
  await expect(painel.getByRole('button', { name: /^Desfazer a forma/ })).toBeDisabled()
  await expect(painel.getByText('Brasa só desliga no fim da batalha')).toBeVisible()
  await painel.getByRole('button', { name: /^Voltar/ }).click()

  // A Patada trancada pela Brasa, apagada com o motivo.
  for (let passo = 0; passo < 3 && !(await acoes.isVisible()); passo += 1) {
    const voltar = jogadora.getByRole('button', { name: 'Voltar', exact: true }).first()
    if (await voltar.isVisible()) await voltar.click()
    else await jogadora.keyboard.press('Escape')
  }
  await acoes.getByRole('button', { name: /^Habilidades/ }).click()
  const patada = jogadora.getByRole('button', { name: /^Patada/ }).first()
  await expect(patada).toHaveAttribute('aria-disabled', 'true')
  await expect(patada).toContainText('fora da forma Brasa')
  await jogadora.screenshot({ path: `${PROVAS}/M4b-04-bia-patada-trancada-pela-brasa-1280.png` })
})
