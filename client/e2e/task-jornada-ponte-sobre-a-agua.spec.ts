// TODA PONTE DEIXA PASSAR (decisão do dono de 08/12/2026): a água com "Barra a passagem" segura a ficha do jogador,
// mas por cima de uma ponte ela passa. Só com cliques: o mestre desenha um lago com a ferramenta Água, liga "Barra a
// passagem" no painel da água escolhida e põe uma Ponte de través pela ferramenta Objetos. A Bia, pela LAN de
// mentira, arrasta a ficha pela ponte (passa) e, mais abaixo, fora da ponte (a água barra e a tela dela diz isso).
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de
// mentira (só o chão e as paredes da borda; a água e a ponte o mestre faz na tela), a jogadora é o `player.html`
// inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState: o mapa do mestre só é LIDO (a câmera,
// para mirar o clique, e onde a ficha está). Vista VERMELHA com a ponte desligada em `lib/agua/regra.ts`.
//
// COMO RODAR: o vite numa porta própria, sem HMR, no Edge da máquina:
//   LAB_PORTA=1473 LAB_NAVEGADOR=msedge npx playwright test e2e/task-jornada-ponte-sobre-a-agua.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off' })

const CODIGO = 'PONTE1'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Ponte sobre a agua'
const ID_CENA = 'scene_ponte'
const CHAVE_DO_MAPA = 'map_ponte'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const GRADE = 50
const COLUNAS = 20
const LINHAS = 10
const LARGURA = COLUNAS * GRADE
const ALTURA = LINHAS * GRADE
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PAUSA_ANTES_DE_SOLTAR_MS = 150
/** Quantas vezes, no máximo, a jogadora aperta "Afastar" para ver as duas margens, e o respiro de cada passo do zoom. */
const MAX_AFASTAR = 6
const PAUSA_DO_ZOOM_MS = 300
/** O painel da jogadora, aberto, vai até x = 440 na tela de 1280 (print da 1ª corrida); 20 px de folga. */
const FIM_DO_PAINEL_DO_JOGADOR = 460
const AVISO_DA_AGUA = 'A água barra a passagem'

type Ponto = { x: number; y: number }
const centro = (col: number, row: number): Ponto => ({ x: col * GRADE + GRADE / 2, y: row * GRADE + GRADE / 2 })

/** O lago, de través no meio do mapa: colunas 9 e 10 (x de 450 a 550), quase da borda de cima à de baixo. */
const LAGO_DE: Ponto = { x: 9 * GRADE, y: 20 }
const LAGO_ATE: Ponto = { x: 11 * GRADE, y: ALTURA - 20 }
/** A ponte nasce deitada (4 casas por 1) no clique; o meio dela, no meio do lago, na linha 4. */
const PONTE: Ponto = { x: 10 * GRADE, y: centro(0, 4).y }
const ANTES_DA_PONTE = centro(4, 4)
/** Na margem dela, uma casa antes da ponte (x 400): o primeiro arrasto prova que o gesto anda a ficha. */
const NA_BEIRA = centro(7, 4)
const DEPOIS_DA_PONTE = centro(15, 4)
const DEPOIS_MAIS_ABAIXO = centro(15, 7)
const ANTES_MAIS_ABAIXO = centro(4, 7)

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS, LINHAS, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, ...ANTES_DA_PONTE, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    // O contorno faz o enquadramento de chegada do jogador ser o mapa inteiro.
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    tokens: [lara],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_ponte', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/** Mundo → tela do mestre, pela câmera que o editor usa agora (só lida da store, como task-jornada-peca-fora). */
async function naTelaDoMestre(mestre: Page, p: Ponto): Promise<Ponto> {
  const caixa = await mestre.locator('canvas').first().boundingBox()
  if (!caixa) throw new Error('régua: o canvas do mestre não tem caixa')
  const c = await mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const { x, y, scale } = mapas.useMapStore.getState().camera
    return { x, y, scale }
  })
  return { x: caixa.x + p.x * c.scale + c.x, y: caixa.y + p.y * c.scale + c.y }
}

/** O que o mapa do mestre tem agora (só leitura): as águas, as pontes e onde a ficha da Bia está. */
async function lerOMapa(mestre: Page): Promise<{ aguas: { barra: boolean }[]; pontes: { x: number; y: number; width: number; height: number; rotation: number }[]; ficha: Ponto | null }> {
  return mestre.evaluate(async (idDaFicha) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const map = mapas.useMapStore.getState().map
    const ficha = map.tokens.find((t) => t.id === idDaFicha)
    return {
      aguas: (map.aguas ?? []).map((a) => ({ barra: a.barra === true })),
      pontes: map.props.filter((p) => p.mobilia === 'ponte').map((p) => ({ x: p.x, y: p.y, width: p.width, height: p.height, rotation: p.rotation ?? 0 })),
      ficha: ficha === undefined ? null : { x: ficha.x, y: ficha.y },
    }
  }, 'tok-lara')
}

/**
 * Mundo → tela do jogador, pela câmera que a tela dele publica no canvas (`data-camera`: x, y e escala em px do
 * canvas, `player/PlayerView.tsx`), a mesma que a jornada da Arena e o arrasto ao mapa leem.
 */
async function naTelaDoJogador(jogadora: Page, p: Ponto): Promise<Ponto> {
  const canvas = jogadora.locator('canvas[data-camera]').first()
  const caixa = await canvas.boundingBox()
  const camera = (await canvas.getAttribute('data-camera'))?.split(' ').map(Number) ?? []
  const [x, y, escala] = camera
  if (caixa === null || x === undefined || y === undefined || escala === undefined || !camera.every(Number.isFinite)) throw new Error(`régua: o canvas do jogador não publica a câmera (${camera.join(' ')})`)
  return { x: Math.round(caixa.x + p.x * escala + x), y: Math.round(caixa.y + p.y * escala + y) }
}

/** O pedaço da tela do jogador que é mapa livre: à direita do painel dele, longe dos botões do canto direito. */
async function noMapaLivre(jogadora: Page, p: Ponto): Promise<boolean> {
  const naTela = await naTelaDoJogador(jogadora, p)
  return naTela.x > FIM_DO_PAINEL_DO_JOGADOR && naTela.x < TELA.width - 90 && naTela.y > 30 && naTela.y < TELA.height - 30
}

/** Afasta o mapa pelo botão "Afastar" até todos os pontos caberem no mapa livre (a câmera de chegada segue a ficha de perto). */
async function afastarAteCaber(jogadora: Page, pontos: readonly Ponto[]): Promise<void> {
  for (let vez = 0; vez < MAX_AFASTAR; vez += 1) {
    const cabem = await Promise.all(pontos.map((p) => noMapaLivre(jogadora, p)))
    if (cabem.every(Boolean)) return
    await jogadora.getByRole('button', { name: 'Afastar' }).click()
    await jogadora.waitForTimeout(PAUSA_DO_ZOOM_MS)
  }
  throw new Error(`a tela da jogadora não mostra os pontos ${JSON.stringify(pontos)} nem afastando ${MAX_AFASTAR} vezes`)
}

/** O gesto de verdade: aperta na ficha, arrasta em passos e solta no destino. */
async function arrastar(pagina: Page, de: Ponto, para: Ponto): Promise<void> {
  await afastarAteCaber(pagina, [de, para])
  const a = await naTelaDoJogador(pagina, de)
  const b = await naTelaDoJogador(pagina, para)
  await pagina.mouse.move(a.x, a.y)
  await pagina.mouse.down()
  await pagina.mouse.move(b.x, b.y, { steps: 12 })
  await pagina.waitForTimeout(PAUSA_ANTES_DE_SOLTAR_MS)
  await pagina.mouse.up()
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Ponte sobre a água que barra: o mestre faz o lago e a ponte na tela, e a Bia cruza pela ponte e é barrada fora dela, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await esconderColunaDireita(mestre)

  // 1) O mestre desenha o lago (Água > Lago > Retângulo, arrastando canto a canto).
  await pickTool(mestre, 'Água')
  const proxima = mestre.getByRole('region', { name: 'Próxima água' })
  await proxima.getByRole('radio', { name: 'Lago', exact: true }).click()
  await proxima.getByRole('radio', { name: 'Retângulo', exact: true }).click()
  const de = await naTelaDoMestre(mestre, LAGO_DE)
  const ate = await naTelaDoMestre(mestre, LAGO_ATE)
  await mestre.mouse.move(de.x, de.y)
  await mestre.mouse.down()
  await mestre.mouse.move(ate.x, ate.y, { steps: 12 })
  await mestre.mouse.up()
  await expect.poll(async () => (await lerOMapa(mestre)).aguas.length, { message: 'o arrasto da Água deveria criar o lago', timeout: ESPERA }).toBe(1)

  // 2) Escolhe o lago (um clique nele) e liga "Barra a passagem".
  const noLago = await naTelaDoMestre(mestre, centro(10, 8))
  await mestre.mouse.click(noLago.x, noLago.y)
  const escolhida = mestre.getByRole('region', { name: /^Água escolhida/ })
  await expect(escolhida, 'o clique no lago deveria escolher a água').toBeVisible({ timeout: ESPERA })
  await escolhida.getByLabel('Barra a passagem').check()
  await expect.poll(async () => (await lerOMapa(mestre)).aguas[0]?.barra, { timeout: ESPERA }).toBe(true)
  await mestre.keyboard.press('Escape')

  // 3) Põe a ponte de través no lago (Objetos > procurar "Ponte" > um clique no mapa).
  await pickTool(mestre, 'Objetos')
  await mestre.getByLabel('Procurar objeto').fill('Ponte')
  await mestre.getByRole('radio', { name: 'Ponte', exact: true }).click()
  const naPonte = await naTelaDoMestre(mestre, PONTE)
  await mestre.mouse.click(naPonte.x, naPonte.y)
  await expect.poll(async () => (await lerOMapa(mestre)).pontes.length, { message: 'o clique com a Ponte deveria pôr a ponte', timeout: ESPERA }).toBe(1)
  const [ponte] = (await lerOMapa(mestre)).pontes
  // A linha 4 inteira do lago fica debaixo da ponte (deitada, cobre de 1 casa antes a 1 depois da água).
  expect(ponte !== undefined && ponte.rotation === 0 && Math.abs(ponte.y - PONTE.y) < ponte.height / 2, `a ponte deveria nascer deitada na linha 4: ${JSON.stringify(ponte)}`).toBe(true)
  expect(ponte !== undefined && ponte.x - ponte.width / 2 < LAGO_DE.x && ponte.x + ponte.width / 2 > LAGO_ATE.x, `a ponte deveria cobrir o lago de lado a lado: ${JSON.stringify(ponte)}`).toBe(true)
  await mestre.keyboard.press('Escape')

  // 4) A Bia anda na margem dela (o gesto chega ao mestre) e cruza pela ponte: passa, sem aviso.
  await expect(jogadora.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
  await arrastar(jogadora, ANTES_DA_PONTE, NA_BEIRA)
  await expect.poll(async () => (await lerOMapa(mestre)).ficha?.x ?? 0, { message: 'o arrasto na margem dela deveria mover a ficha', timeout: ESPERA }).toBeGreaterThan(ANTES_DA_PONTE.x)
  await arrastar(jogadora, NA_BEIRA, DEPOIS_DA_PONTE)
  // O aviso some sozinho em segundos: o que a espera lê guarda os avisos que apareceram em qualquer volta.
  const avisos = new Set<string>()
  const cruzou = async (): Promise<string> => {
    const x = (await lerOMapa(mestre)).ficha?.x ?? 0
    for (const texto of await jogadora.locator('.pp-notice').allInnerTexts()) avisos.add(texto.trim())
    return [x > LAGO_ATE.x ? 'passou' : 'parou', ...avisos].join(' | ')
  }
  await expect.poll(cruzou, { message: 'pela ponte a ficha deveria passar para o outro lado do lago', timeout: ESPERA }).toBe('passou')

  // 5) Desce pela margem de lá (sem água) e tenta voltar fora da ponte: a água barra e a tela dela diz isso.
  await arrastar(jogadora, DEPOIS_DA_PONTE, DEPOIS_MAIS_ABAIXO)
  await expect.poll(async () => (await lerOMapa(mestre)).ficha?.y ?? 0, { message: 'a margem de lá não tem água: a ficha deveria descer', timeout: ESPERA }).toBeGreaterThan(centro(0, 6).y)
  await arrastar(jogadora, DEPOIS_MAIS_ABAIXO, ANTES_MAIS_ABAIXO)
  await expect(jogadora.getByText(AVISO_DA_AGUA).first(), 'fora da ponte a água deveria barrar, com o aviso').toBeVisible({ timeout: ESPERA })
  expect((await lerOMapa(mestre)).ficha?.x ?? 0, 'barrada, a ficha fica do lado de lá').toBeGreaterThan(LAGO_ATE.x)
})
