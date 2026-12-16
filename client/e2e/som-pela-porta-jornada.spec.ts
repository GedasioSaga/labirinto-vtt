// SOM PELA PORTA (ideia 7, PLANO.md da imersão; protótipo docs/design/imersao/som-pela-porta/): só com cliques. O mestre
// escolhe a Oficina, abre "Som da sala" e liga "Faz som"; a Bia, com a Lara do outro lado da porta fechada, lê o som
// abafado (corte do agudo abaixo de 1600 Hz) e vê os arcos do lado da porta. O mestre abre a porta pelo menu dela (o
// app não sobe), e a Bia ouve claro; fecha, e volta a ouvir abafado. As pílulas "Das salas" e "Da cena" pausam e trazem
// de volta. O segundo teste prova a ficha: duas fichas (uma longe demais) e o Cofre secreto com "Deixar vazar".
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState nem store
// direto. A tela da jogadora diz o que pediu ao áudio: `data-abafado`, `data-volume` e `data-filtro-hz` em cada som.
// MEDIR NÃO É OUVIR: a prova lê o volume e o corte pedidos ao áudio, nunca o som que saiu da caixa.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/som-pela-porta-jornada.spec.ts --workers=1
// Prints e amostras: LAB_PRINTS=<pasta> (docs/design/imersao/som-pela-porta-no-programa/).
import { writeFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, SomDaSala, Token, Wall } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'SOM001'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Som pela porta'
const ID_CENA = 'scene_som'
const CHAVE_DO_MAPA = 'map_som'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PRINTS = process.env.LAB_PRINTS ?? ''
/** Abaixo disto o som conta como abafado (`SOM_PELA_PORTA.abafado`). */
const ABAFADO_HZ = 1600
/** Quanto tempo cada estado da porta fica nas amostras do gráfico. */
const TRECHO_MS = 2_500
const AMOSTRA_MS = 100

interface Ponto {
  x: number
  y: number
}

const X_DA_PORTA = 6 * GRADE
const PORTA: Ponto = { x: X_DA_PORTA, y: 4 * GRADE + GRADE / 2 }
/** Um canto vazio da Oficina: o clique que escolhe a sala. */
const DENTRO_DA_OFICINA: Ponto = { x: 2 * GRADE, y: 8 * GRADE }
const LARA: Ponto = { x: 9 * GRADE + GRADE / 2, y: 2 * GRADE + GRADE / 2 }

function sala(id: string, nome: string, x1: number, x2: number): Region {
  return {
    id,
    tag: 'sala',
    fillColor: '#444444',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: nome },
    points: [{ x: x1, y: 0 }, { x: x2, y: 0 }, { x: x2, y: 10 * GRADE }, { x: x1, y: 10 * GRADE }],
  }
}

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PORTA, y1, x2: X_DA_PORTA, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 14, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...LARA, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    regions: [sala('r-oficina', 'Oficina', 0, X_DA_PORTA), sala('r-corredor', 'Corredor', X_DA_PORTA, 14 * GRADE)],
    walls: [parede('w-cima', 0, 4 * GRADE, null), parede('w-porta', 4 * GRADE, 5 * GRADE, { open: false, locked: false, kind: 'normal' }), parede('w-baixo', 5 * GRADE, 10 * GRADE, null)],
    tokens: [lara],
  }
}

function disco(m: MapData = mapa()): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_som', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(m),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O ponto do mapa na tela, conferido: o clique cai no canvas do editor, não num livro por cima dele. */
async function noMapaDoMestre(mestre: Page, p: Ponto): Promise<Ponto> {
  const tela = await naTela(mestre, p.x, p.y)
  // O próprio canvas, não uma pílula ou um cartão que também mora dentro do `.lb-editor__canvas`.
  const noCanvas = await mestre.evaluate(({ x, y }) => {
    const alvo = document.elementFromPoint(x, y)
    return alvo?.tagName === 'CANVAS' && alvo.closest('.lb-editor__canvas') !== null
  }, tela)
  expect(noCanvas, `o ponto ${JSON.stringify(p)} cai fora do canvas do editor (${JSON.stringify(tela)})`).toBe(true)
  return tela
}

async function escalaDaTela(page: Page): Promise<number> {
  const escala = Number(((await page.locator('canvas[data-camera]').first().getAttribute('data-camera')) ?? '').split(' ')[2])
  if (!Number.isFinite(escala) || escala <= 0) throw new Error('sem câmera do mapa na tela')
  return escala
}

/** O mapa a 100%, com o ponto `mundo` no ponto `tela`, por gesto de mão (a roda), como na jornada do gás. */
async function mapaA100(page: Page, mundo: Ponto, tela: Ponto): Promise<void> {
  await page.mouse.move(tela.x, tela.y)
  for (let giro = 0; giro < 3; giro++) {
    const escala = await escalaDaTela(page)
    if (Math.abs(escala - 1) < 0.004) break
    await page.mouse.wheel(0, Math.log(escala) * 1000)
    await expect.poll(() => escalaDaTela(page), { timeout: ESPERA }).not.toBe(escala)
  }
  await expect.poll(() => escalaDaTela(page), { timeout: ESPERA }).toBeCloseTo(1, 2)
  const agora = await naTela(page, mundo.x, mundo.y)
  const dx = agora.x - tela.x
  await page.mouse.wheel(Math.abs(dx) < 0.5 ? 0.5 : dx, agora.y - tela.y)
  await expect.poll(async () => {
    const depois = await naTela(page, mundo.x, mundo.y)
    return Math.hypot(depois.x - tela.x, depois.y - tela.y)
  }, { timeout: ESPERA }).toBeLessThan(2)
  await page.mouse.move(1, 1)
  await page.waitForTimeout(300)
}

/** O botão direito na porta e o item do menu dela ("Abrir" ou "Fechar"). */
async function portaPeloMenu(mestre: Page, item: 'Abrir' | 'Fechar'): Promise<void> {
  const p = await noMapaDoMestre(mestre, PORTA)
  await mestre.mouse.click(p.x, p.y, { button: 'right' })
  await mestre.getByRole('menu', { name: 'Porta' }).getByRole('menuitem', { name: item, exact: true }).click()
}

/** As amostras do que a tela da jogadora pediu ao áudio, a cada 100 ms (só leitura do DOM). */
async function comecarAmostras(jogadora: Page): Promise<void> {
  await jogadora.evaluate((passo) => {
    const inicio = performance.now()
    const lista: { t: number; volume: number | null; filtroHz: number | null; abafado: string | null }[] = []
    Reflect.set(window, '__amostrasDoSom', lista)
    window.setInterval(() => {
      const som = document.querySelector('.pp-sons-porta__som')
      lista.push({
        t: Math.round(performance.now() - inicio),
        volume: som === null ? null : Number(som.getAttribute('data-volume')),
        filtroHz: som === null ? null : Number(som.getAttribute('data-filtro-hz')),
        abafado: som?.getAttribute('data-abafado') ?? null,
      })
    }, passo)
  }, AMOSTRA_MS)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Som pela porta: o mestre liga o som da Oficina, a Bia ouve abafado; ele abre a porta e ela ouve claro', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  const som = jogadora.locator('.pp-sons-porta__som')
  // Vista VERMELHA: a Oficina ainda calada, nada chega à Bia.
  await expect(jogadora.locator('.pp-sons-porta')).toHaveAttribute('data-sons', '0', { timeout: ESPERA })

  // 1) O mestre escolhe a Oficina com Selecionar, abre "Som da sala" e liga "Faz som".
  await pickTool(mestre, 'Selecionar')
  await mapaA100(mestre, PORTA, { x: 600, y: 380 })
  const naOficina = await noMapaDoMestre(mestre, DENTRO_DA_OFICINA)
  await mestre.mouse.click(naOficina.x, naOficina.y)
  const ficha = mestre.getByRole('button', { name: /^Som da sala/ })
  await expect(ficha, 'escolher a Oficina deveria mostrar a ficha "Som da sala"').toBeVisible()
  if ((await ficha.getAttribute('aria-expanded')) !== 'true') await ficha.click()
  await comecarAmostras(jogadora)
  await mestre.getByRole('checkbox', { name: 'Faz som', exact: true }).check()

  // 2) A Bia, do outro lado da porta fechada, ouve abafado.
  await expect(som, 'a Bia deveria ouvir o som da Oficina').toHaveCount(1, { timeout: ESPERA })
  await expect(som, 'pela porta fechada, o som chega abafado').toHaveAttribute('data-abafado', 'sim')
  expect(Number(await som.getAttribute('data-filtro-hz')), 'abafado = agudo cortado abaixo de 1600 Hz').toBeLessThan(ABAFADO_HZ)
  await expect(som).toContainText('abafado')
  await expect(mestre.getByLabel('Quem ouve agora'), 'a ficha do mestre diz por onde chega').toContainText('1 porta fechada')
  // Os arcos em volta da Lara: do lado da porta (de baixo, à esquerda), tracejados porque chega abafado.
  const arcos = jogadora.locator('[data-arcos-do-som]').first()
  await expect(arcos, 'abafado: os arcos do lado de baixo, à esquerda, tracejados').toHaveAttribute('data-arcos-do-som', /^5:[123]a$/)
  // Embaixo do mapa do mestre: o que sai para a Lara.
  await expect(mestre.getByRole('group', { name: 'O que sai e o que fica' }), 'o mestre lê o que sai para a Lara').toContainText(new RegExp(`Sai para a ${FICHA}\\s*Oficina`))
  // A ficha inteira à vista (a rolagem do livro). A casca do app nunca rola: nada de devolver a página ao topo à mão.
  await ficha.evaluate((el) => el.scrollIntoView({ block: 'start' }))
  if (PRINTS !== '') {
    await mestre.screenshot({ path: `${PRINTS}/programa-mestre-porta-fechada-1280.png` })
    await jogadora.screenshot({ path: `${PRINTS}/programa-jogadora-porta-fechada-1280.png` })
  }
  await jogadora.waitForTimeout(TRECHO_MS)
  const volumeFechada = Number(await som.getAttribute('data-volume'))
  const topoDoMapa = await topoDoCanvas(mestre)

  // 3) O mestre abre a porta pelo menu dela: a Bia ouve claro e mais alto, e o app não sobe (volta 1: subia 150 px).
  await portaPeloMenu(mestre, 'Abrir')
  await expect(som, 'com a porta aberta, o som chega claro').toHaveAttribute('data-abafado', 'nao', { timeout: ESPERA })
  expect(await mestre.evaluate(() => document.querySelector('.lb-editor')?.scrollTop), 'a casca do app não rola com o menu da porta').toBe(0)
  expect(await topoDoCanvas(mestre), 'o mapa do mestre fica onde estava depois de abrir a porta pelo menu').toBe(topoDoMapa)
  expect(Number(await som.getAttribute('data-filtro-hz')), 'claro = agudo acima de 1600 Hz').toBeGreaterThan(ABAFADO_HZ)
  expect(Number(await som.getAttribute('data-volume')), 'aberta, mais alto que fechada').toBeGreaterThan(volumeFechada)
  await expect(som, 'aberta: a frase sem vírgula solta').toContainText(/^Um som vem de baixo, à esquerda/)
  await expect(arcos, 'claro: os arcos inteiros, do mesmo lado').toHaveAttribute('data-arcos-do-som', /^5:[123]$/)
  if (PRINTS !== '') {
    await mestre.screenshot({ path: `${PRINTS}/programa-mestre-porta-aberta-1280.png` })
    await jogadora.screenshot({ path: `${PRINTS}/programa-jogadora-porta-aberta-1280.png` })
  }
  await jogadora.waitForTimeout(TRECHO_MS)

  // 4) Fecha de novo: volta a chegar abafado.
  await portaPeloMenu(mestre, 'Fechar')
  await expect(som, 'fechada de novo, volta a chegar abafado').toHaveAttribute('data-abafado', 'sim', { timeout: ESPERA })
  await jogadora.waitForTimeout(TRECHO_MS)

  if (PRINTS !== '') {
    const amostras: unknown = await jogadora.evaluate(() => Reflect.get(window, '__amostrasDoSom'))
    writeFileSync(`${PRINTS}/amostras-volume-e-filtro.json`, JSON.stringify(amostras, null, 1))
  }

  // 5) As pausas em cima do mapa: "Das salas" cala o som das salas para todas; "Da cena", a música e os efeitos.
  const salas = mestre.getByRole('button', { name: /^Das salas/ })
  const cena = mestre.getByRole('button', { name: /^Da cena/ })
  await salas.click()
  await expect(salas).toHaveAttribute('aria-pressed', 'true')
  await expect(jogadora.locator('.pp-sons-porta'), 'salas pausadas: a frase some para a Bia').toHaveAttribute('data-sons', '0', { timeout: ESPERA })
  await expect(arcos, 'salas pausadas: nenhum arco').toHaveAttribute('data-arcos-do-som', '')
  await cena.click()
  await expect(cena).toHaveAttribute('aria-pressed', 'true')
  await expect(mestre.getByRole('group', { name: 'O que sai e o que fica' })).toContainText('Oficina (você pausou)')
  if (PRINTS !== '') {
    await mestre.screenshot({ path: `${PRINTS}/programa-mestre-pausado-1280.png` })
    await jogadora.screenshot({ path: `${PRINTS}/programa-jogadora-pausado-1280.png` })
  }
  // Outro clique traz de volta.
  await salas.click()
  await cena.click()
  await expect(salas).toHaveAttribute('aria-pressed', 'false')
  await expect(cena).toHaveAttribute('aria-pressed', 'false')
  await expect(som, 'de volta: o som da Oficina chega de novo').toHaveCount(1, { timeout: ESPERA })
})

// PROVAS DA FICHA (volta 2 do conselho): sem jogadora. Duas fichas, uma que ouve a Oficina e outra longe demais; e o
// Cofre secreto com "Deixar vazar", as três frases inteiras em 1280 e em 1920.
const SOM_DE_SALA: SomDaSala = { fonte: 'pronto:maquina', volume: 0.7, alcance: 12, abafa: 0.6 }
const X_DO_COFRE = 20 * GRADE
const DENTRO_DO_COFRE: Ponto = { x: 22 * GRADE, y: 5 * GRADE }
const TOME = 'Tomé'

function mapaDasProvas(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 24, 10, GRADE)
  const ficha = (id: string, name: string, casa: Ponto): Token => ({ id, characterId: null, name, x: casa.x * GRADE + GRADE / 2, y: casa.y * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' })
  const oficina = { ...sala('r-oficina', 'Oficina', 0, X_DA_PORTA), som: SOM_DE_SALA }
  const cofre = { ...sala('r-cofre', 'Cofre', X_DO_COFRE, 24 * GRADE), secret: true, som: { ...SOM_DE_SALA, vaza: { volume: 0.35 } } }
  const paredeDoCofre: Wall = { id: 'w-cofre', x1: X_DO_COFRE, y1: 0, x2: X_DO_COFRE, y2: 10 * GRADE, blocksLight: true, blocksMove: true, door: null }
  return {
    ...base,
    regions: [oficina, sala('r-corredor', 'Corredor', X_DA_PORTA, X_DO_COFRE), cofre],
    walls: [...mapa().walls, paredeDoCofre],
    // A Lara a 4 casas da porta fechada; o Tomé no fundo do Corredor, além das 12 casas do alcance.
    tokens: [ficha('tok-lara', FICHA, { x: 9, y: 2 }), ficha('tok-tome', TOME, { x: 17, y: 8 })],
  }
}

/** Escolhe a sala pelo clique no mapa (conferido no canvas) e abre a ficha "Som da sala". */
async function abrirSomDaSala(mestre: Page, dentro: Ponto) {
  await mapaA100(mestre, dentro, { x: 600, y: 380 })
  const p = await noMapaDoMestre(mestre, dentro)
  await mestre.mouse.click(p.x, p.y)
  const ficha = mestre.getByRole('button', { name: /^Som da sala/ })
  await expect(ficha).toBeVisible()
  if ((await ficha.getAttribute('aria-expanded')) !== 'true') await ficha.click()
  return mestre.getByRole('region', { name: 'Som da sala' })
}

test('Som pela porta, provas da ficha: duas fichas (uma ouve, outra longe demais) e o Cofre secreto com Deixar vazar', async ({ page: mestre }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestreAbreAMesa(mestre, { arquivos: disco(mapaDasProvas()), aventura: AVENTURA, codigo: 'SOM002', guardaAsGravacoes: false })
  await pickTool(mestre, 'Selecionar')

  // Duas fichas em "Quem ouve agora": a Lara ouve abafado; o Tomé não ouve, longe demais.
  await abrirSomDaSala(mestre, DENTRO_DA_OFICINA)
  const quem = mestre.getByLabel('Quem ouve agora')
  await expect(quem.getByRole('listitem').filter({ hasText: FICHA }), 'a Lara ouve, abafado').toContainText('abafado')
  await expect(quem.getByRole('listitem').filter({ hasText: TOME }), 'o Tomé não ouve: longe demais').toContainText(/não ouve.*longe demais/)
  await quem.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await expect(quem).toBeInViewport({ ratio: 1 })
  if (PRINTS !== '') await mestre.screenshot({ path: `${PRINTS}/programa-mestre-duas-fichas-1280.png` })

  // O Cofre secreto: as três frases inteiras, "Deixar vazar" ligado e "Quanto vaza", em 1280 e em 1920.
  await abrirSomDaSala(mestre, DENTRO_DO_COFRE)
  const calada = mestre.getByText(/qualquer uma das duas/)
  const vaza = mestre.getByText(/Sai o próprio som da sala, baixo e abafado.*O ouvido pode reconhecer o som/)
  await expect(mestre.getByRole('checkbox', { name: 'Deixar vazar', exact: true })).toBeChecked()
  for (const largura of [1280, 1920] as const) {
    if (largura === 1920) await mestre.setViewportSize({ width: 1920, height: 1080 })
    await calada.evaluate((el) => el.scrollIntoView({ block: 'start' }))
    // Visível de verdade (não um balão fechado) e inteira na janela.
    for (const frase of [calada, vaza]) await expect(frase).toBeVisible()
    await expect(calada, `${largura}: "sala escondida ou passagem não achada" inteira`).toBeInViewport({ ratio: 1 })
    await expect(vaza, `${largura}: "sai o próprio som" e "o ouvido pode reconhecer" inteiras`).toBeInViewport({ ratio: 1 })
    await expect(mestre.getByText('Quanto vaza', { exact: true }), `${largura}: "Quanto vaza" à vista`).toBeInViewport()
    if (PRINTS !== '') await mestre.screenshot({ path: `${PRINTS}/programa-mestre-sala-secreta-${largura}.png` })
  }
})

/** O topo do mapa do mestre na janela: muda se a casca do app rolar. */
async function topoDoCanvas(mestre: Page): Promise<number> {
  return mestre.evaluate(() => Math.round(document.querySelector('.lb-editor__canvas canvas')?.getBoundingClientRect().top ?? Number.NaN))
}
