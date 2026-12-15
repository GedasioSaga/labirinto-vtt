import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { DOOR_TAP_TOLERANCE_PX } from '../src/player/vista/constantes'
import type { MapData, Pin, Region, Stair, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * JORNADA DO TOQUE NO BUEIRO (voltas 2, 4 e 5 do conselho, 14-15/12/2026): só gestos, pela LAN de mentira, sem
 * setState. A jogadora está na Calçada, ao lado de um bueiro de 1 casa que desce para a Galeria do esgoto (outra cena,
 * pino livre), onde o par dele SOBE de volta. Na rua, os toques ficam no eixo da escada:
 *   0a. Logo DENTRO do aro desenhado: o cartão da Escada abre; "Fechar".
 *   0b. Logo ALÉM do fim da folga de dedo (`DOOR_TAP_TOLERANCE_PX / escala`, `player/vista/toquesNaTela.ts:48`): nada
 *       abre e ela continua na Calçada. Depois ela volta ao lugar de partida, para não ficar sob o toque seguinte.
 *   0c. Fora da pedra e DENTRO da folga: o cartão abre; "Fechar".
 *   1. Mais longe, ainda fora: nada abre e ela continua na Calçada.
 *   2. No meio da boca: o cartão da Escada abre, ela toca "Passar" e chega à Galeria, junto do bueiro que sobe.
 *   5. Ela chega meia casa longe da pedra (fila do conselho, 15/12: o nome dela não fica em cima da pedra) e, com um
 *      passo (arrasta a ficha meia casa), encosta na boca.
 *   6. Na Galeria, encostada: o toque no aro do lado dela, dentro da folga e em cima do corpo dela, abre o cartão
 *      "Subir", e ela não cresce (agarrada) nem anda.
 *   6b. Apertar no mesmo ponto, arrastar uma casa e soltar: a ficha anda e nenhum cartão abre.
 *   6c. O toque no meio da boca que sobe abre o cartão "Escada / Subir".
 *   7. O toque da folga e "Passar" a levam de volta à Calçada, também meia casa longe da pedra.
 * Com o cartão aberto, a foto espera ele parar e confere que nada da página fica por cima dele e que os selos do
 * canto não ficam pela metade atrás dele. Cada foto leva um anel no ponto do toque (marca do teste, não existe no app:
 * `pointer-events: none`, posto depois de a câmera parar). Saída: `docs/design/mecanicas/bueiro/jornada-*.png` e
 * `jornada-relato.txt`.
 *
 * O ponto de fora fica no meio entre o círculo com a folga e a faixa da escada reta com a folga: o código de antes do
 * 697044446 (o toque na faixa da reta) abria o cartão ali, e o de agora (o toque no círculo desenhado) não abre.
 */
test.use({ trace: 'off', video: 'off', viewport: { width: 1280, height: 800 } })

const PASTA_DAS_FOTOS = '../docs/design/mecanicas/bueiro'
const AVENTURA = 'TESTE-CLAUDE Toque no bueiro'
const ID_RUA = 'scene_rua'
const ID_ESGOTO = 'scene_esgoto'
const PASTA = 'C:/appdata/maps/map_toque_bueiro'
const CODIGO = 'BUEIR2'
const BIA = 'Bia'
const FICHA = 'Lara'
const SALA_DA_RUA = 'Calçada'
const SALA_DO_ESGOTO = 'Galeria'
const GRADE = 50
const COLUNAS = 16
const LINHAS = 10
const LARGURA = COLUNAS * GRADE
const ALTURA = LINHAS * GRADE
const ESPERA = 10_000
/** O bueiro de 1 casa: o lance deitado, de ponta a ponta a Largura; o meio da boca e o raio. */
const BOCA = { x: 225, y: 325 }
const RAIO = GRADE / 2
/** A ficha encostada na boca, embaixo dela: alcança o pino da escada. */
const POS_LARA = { x: 225, y: 375 }
/** A escala mínima da câmera para caber um ponto entre o círculo com a folga e a faixa da reta com a folga. */
const ESCALA_MINIMA = 1.2
const FOLGA_MINIMA_MUNDO = 4
/** Volta 4 do conselho: o toque logo dentro do aro desenhado e o logo além do fim da folga, em px de mundo. */
const DENTRO_DO_ARO = 3
const ALEM_DA_FOLGA = 1.5
/** Volta 5: o toque fora da pedra e dentro da folga de dedo, em px de mundo além do aro (na rua e na Galeria). */
const ALEM_DO_ARO_NA_FOLGA = 6
/** A Lara encostada no bueiro, na casa logo acima dele: a ficha encosta na pedra. */
const LARA_ENCOSTADA = { x: BOCA.x, y: BOCA.y - GRADE }
/** Onde a Lara chega (a chegada da escada, `arrivalSpot`): meia casa mais longe que encostada, o nome fora da pedra. */
const LARA_NA_CHEGADA = { x: BOCA.x, y: BOCA.y - 1.5 * GRADE }
/** O arrasto da faixa da folga: uma casa para cima. */
const UMA_CASA_ACIMA = -GRADE
/** O quanto o meio da mancha verde pode ficar do ponto esperado, em px de tela. */
const ERRO_DO_MEIO_PX = 2
/** O lado do recorte, em px de tela, em volta da Lara, para conferir que ela não cresce nem anda com o toque no aro. */
const LADO_DA_MANCHA = 150

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function sala(id: string, nome: string, cor: string): Region {
  return {
    id,
    points: [
      { x: 10, y: 10 },
      { x: LARGURA - 10, y: 10 },
      { x: LARGURA - 10, y: ALTURA - 10 },
      { x: 10, y: ALTURA - 10 },
    ],
    tag: '',
    fillColor: cor,
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: nome },
  }
}

function cena(id: string, nome: string, chao: string, extra: Partial<MapData>): MapData {
  const base = createEmptyMap(id, nome, COLUNAS, LINHAS, GRADE)
  return {
    ...base,
    floor: [{ id: `${id}-chao`, shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    floorStyle: { ...base.floorStyle, fillColor: chao },
    walls: [parede(`${id}-n`, 0, 0, LARGURA, 0), parede(`${id}-l`, LARGURA, 0, LARGURA, ALTURA), parede(`${id}-s`, LARGURA, ALTURA, 0, ALTURA), parede(`${id}-o`, 0, ALTURA, 0, 0)],
    ...extra,
  }
}

function disco(): Record<string, string> {
  const bueiro: Stair = {
    id: 'bueiro-da-calcada',
    shape: 'straight',
    direction: 'down',
    feitio: 'bueiro',
    segments: [{ x1: BOCA.x - RAIO, y1: BOCA.y, x2: BOCA.x + RAIO, y2: BOCA.y }],
    stepWidth: 2 * RAIO,
  }
  const pinoDoBueiro: Pin = {
    id: 'pino-do-bueiro',
    x: BOCA.x - RAIO,
    y: BOCA.y,
    kind: 'viagem',
    description: '',
    image: null,
    passagem: 'livre',
    destino: { sceneId: ID_ESGOTO, pinId: 'pino-da-galeria' },
    escadaId: bueiro.id,
  }
  // Embaixo, o par do bueiro: o mesmo poço visto do fundo, que SOBE de volta para a rua (fundo claro).
  const bueiroDaGaleria: Stair = { ...bueiro, id: 'bueiro-da-galeria', direction: 'up' }
  const pinoDaGaleria: Pin = {
    id: 'pino-da-galeria',
    x: BOCA.x - RAIO,
    y: BOCA.y,
    kind: 'viagem',
    description: '',
    image: null,
    passagem: 'livre',
    destino: { sceneId: ID_RUA, pinId: pinoDoBueiro.id },
    escadaId: bueiroDaGaleria.id,
  }
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, x: POS_LARA.x, y: POS_LARA.y, size: 1, image: null, color: '#3cff00' }
  const rua = cena('map_toque_bueiro', AVENTURA, '#a87a6c', { tokens: [lara], stairs: [bueiro], pins: [pinoDoBueiro], regions: [sala('r-calcada', SALA_DA_RUA, '#a87a6c')] })
  const esgoto = cena('map_galeria', 'Esgoto', '#4f6b6a', { stairs: [bueiroDaGaleria], pins: [pinoDaGaleria], regions: [sala('r-galeria', SALA_DO_ESGOTO, '#4f6b6a')] })
  const aventura = {
    version: 1,
    id: 'adv_toque_bueiro',
    name: AVENTURA,
    startSceneId: ID_RUA,
    scenes: [
      { id: ID_RUA, name: AVENTURA, file: 'map.json' },
      { id: ID_ESGOTO, name: 'Esgoto', file: `scenes/${ID_ESGOTO}/map.json` },
    ],
  }
  return {
    [`${PASTA}/map.json`]: serializeMap(rua),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    [`${PASTA}/scenes/${ID_ESGOTO}/map.json`]: serializeMap(esgoto),
  }
}

interface Camera {
  escala: number
  paraTela: (p: { x: number; y: number }) => { x: number; y: number }
}

/** A câmera da jogadora, do `data-camera` ("x y escala") que o canvas publica, depois de ela parar de andar. */
async function cameraParada(page: Page): Promise<Camera> {
  const canvas = page.locator('canvas[data-camera]').first()
  let camera = ''
  await expect
    .poll(
      async () => {
        const agora = (await canvas.getAttribute('data-camera')) ?? ''
        const parada = agora !== '' && agora === camera
        camera = agora
        return parada
      },
      { intervals: [300], timeout: ESPERA, message: 'a câmera da jogadora não parou' },
    )
    .toBe(true)
  const [x, y, escala] = camera.split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null) throw new Error('o canvas da jogadora não tem caixa')
  return { escala, paraTela: (p) => ({ x: caixa.x + p.x * escala + x, y: caixa.y + p.y * escala + y }) }
}

/**
 * O anel no ponto do toque, só para a foto (marca do teste, não existe no app): não recebe clique nem toque. Pequeno
 * (10 px de tela, o meio no ponto), para o toque a 6 px de mundo fora da pedra mostrar o vão entre os dois.
 */
async function marcarOToque(page: Page, p: { x: number; y: number }): Promise<void> {
  await page.evaluate(({ x, y }) => {
    document.getElementById('marca-do-toque')?.remove()
    const anel = document.createElement('div')
    anel.id = 'marca-do-toque'
    anel.style.cssText = `position:fixed;left:${x - 5}px;top:${y - 5}px;width:10px;height:10px;box-sizing:border-box;border:2px solid #ff2fd0;border-radius:50%;pointer-events:none;z-index:99999`
    document.body.appendChild(anel)
  }, p)
}

interface Mancha {
  pixels: number
  /** Os pixels do recorte. */
  total: number
  x: number
  y: number
}

/**
 * A mancha da cor da Lara (verde) num quadrado de `lado` px da tela em volta de `meio`: quantos pixels e o meio deles,
 * em px da tela. Agarrada, ela cresce 8% (`TOKEN_LIFT_SCALE`) e a mancha cresce uns 17%; fora do lugar, o meio anda.
 * O véu do cartão escurece o verde, mas ele continua o canal mais forte com folga.
 */
async function manchaDaLara(page: Page, meio: { x: number; y: number }, lado: number): Promise<Mancha> {
  const clip = { x: meio.x - lado / 2, y: meio.y - lado / 2, width: lado, height: lado }
  const png = await page.screenshot({ clip })
  const lida = await page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const tela = document.createElement('canvas')
    tela.width = img.width
    tela.height = img.height
    const g = tela.getContext('2d')
    if (g === null) throw new Error('sem canvas 2d')
    g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, img.width, img.height).data
    let pixels = 0
    let somaX = 0
    let somaY = 0
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] ?? 0
      const verde = d[i + 1] ?? 0
      const b = d[i + 2] ?? 0
      if (verde > 120 && verde > 2 * r && verde > 2 * b) {
        pixels += 1
        somaX += (i / 4) % img.width
        somaY += Math.floor(i / 4 / img.width)
      }
    }
    return { pixels, total: d.length / 4, x: pixels === 0 ? 0 : somaX / pixels, y: pixels === 0 ? 0 : somaY / pixels }
  }, png.toString('base64'))
  return { pixels: lida.pixels, total: lida.total, x: clip.x + lida.x, y: clip.y + lida.y }
}

/** A Lara do mesmo tamanho e no mesmo lugar: a mancha com até 5% de diferença e o meio a menos de 1,5 px. */
function mesmaLara(antes: Mancha, depois: Mancha, quando: string): void {
  expect(antes.pixels, `${quando}: a Lara sumiu do recorte`).toBeGreaterThan(1_000)
  expect(Math.abs(depois.pixels / antes.pixels - 1), `${quando}: a Lara mudou de tamanho (agarrada?) ${antes.pixels} -> ${depois.pixels}`).toBeLessThan(0.05)
  expect(Math.hypot(depois.x - antes.x, depois.y - antes.y), `${quando}: a Lara saiu do lugar`).toBeLessThan(1.5)
}

/** Número do relato no jeito do dono: vírgula decimal. */
function num(valor: number, casas: number): string {
  return valor.toFixed(casas).replace('.', ',')
}

async function tocar(page: Page, p: { x: number; y: number }): Promise<void> {
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.waitForTimeout(120)
  await page.mouse.up()
}

/** Aperta em `de`, leva o ponteiro em passos até `ate` e solta (px de tela): o gesto de arrastar a ficha. */
async function arrastar(page: Page, de: { x: number; y: number }, ate: { x: number; y: number }): Promise<void> {
  await page.mouse.move(de.x, de.y)
  await page.mouse.down()
  await page.mouse.move(ate.x, ate.y, { steps: 10 })
  await page.waitForTimeout(120)
  await page.mouse.up()
}

/** Espera a Lara parar em `p` (px de mundo): o meio da mancha verde a menos de `ERRO_DO_MEIO_PX` do ponto na tela. */
async function laraParadaEm(page: Page, camera: Camera, p: { x: number; y: number }, quando: string): Promise<void> {
  const alvo = camera.paraTela(p)
  await expect
    .poll(
      async () => {
        const mancha = await manchaDaLara(page, alvo, LADO_DA_MANCHA)
        return mancha.pixels > 1_000 ? Math.hypot(mancha.x - alvo.x, mancha.y - alvo.y) : Number.POSITIVE_INFINITY
      },
      { intervals: [300], timeout: ESPERA, message: `${quando}: a Lara não parou em x = ${p.x}, y = ${p.y}` },
    )
    .toBeLessThan(ERRO_DO_MEIO_PX)
}

/** Espera o véu e o cartão terminarem de entrar (o CSS os traz de opacidade 0 em 160 ms): a foto sai com o cartão parado. */
async function cartaoParado(page: Page): Promise<void> {
  await page
    .locator('.pp-pincard__backdrop')
    .evaluate((veu) => Promise.all(veu.getAnimations({ subtree: true }).map((animacao) => animacao.finished)).then(() => undefined))
  await expect.poll(() => page.locator('.pp-pincard').evaluate((cartao) => getComputedStyle(cartao).opacity), { timeout: ESPERA }).toBe('1')
}

/**
 * O que aparece por cima ou através do cartão: os pontos de uma grade 6×6 por dentro dele que outra coisa da página
 * cobre e, se houver, o fundo translúcido. O nome da sala é desenhado no canvas do mapa: com o cartão opaco e por cima
 * do canvas em todo ponto, nenhum rótulo do mapa fica sobre ele nem aparece dentro dele.
 */
async function pontosDoCartaoCobertos(page: Page): Promise<string[]> {
  return page.locator('.pp-pincard').evaluate((cartao) => {
    const caixa = cartao.getBoundingClientRect()
    const fundo = getComputedStyle(cartao).backgroundColor
    const cobertos: string[] = fundo.startsWith('rgb(') ? [] : [`fundo translúcido: ${fundo}`]
    for (let i = 0; i < 6; i += 1) {
      for (let j = 0; j < 6; j += 1) {
        const x = caixa.left + 6 + ((caixa.width - 12) * i) / 5
        const y = caixa.top + 6 + ((caixa.height - 12) * j) / 5
        const topo = document.elementFromPoint(x, y)
        if (topo === null || !cartao.contains(topo)) cobertos.push(`${Math.round(x)},${Math.round(y)}: ${topo === null ? 'nada' : `${topo.tagName}.${topo.getAttribute('class') ?? ''}`}`)
      }
    }
    return cobertos
  })
}

/**
 * Os selos do canto ("Onde estou", "Tela acesa") que o cartão cobre só em parte: cada um ou fica todo fora do cartão
 * (à vista) ou todo dentro (coberto). A ponta de um deles para fora do cartão é a rebarba.
 */
async function selosComRebarba(page: Page): Promise<string[]> {
  return page.locator('.pp-pincard').evaluate((cartao) => {
    const c = cartao.getBoundingClientRect()
    const rebarbas: string[] = []
    for (const selo of Array.from(document.querySelectorAll('.pp-where, .pp-awake'))) {
      const s = selo.getBoundingClientRect()
      if (s.width === 0 || s.height === 0) continue
      const cruza = s.left < c.right && s.right > c.left && s.top < c.bottom && s.bottom > c.top
      const dentro = s.left >= c.left && s.right <= c.right && s.top >= c.top && s.bottom <= c.bottom
      if (cruza && !dentro) rebarbas.push(`${selo.className} [${Math.round(s.left)},${Math.round(s.top)} a ${Math.round(s.right)},${Math.round(s.bottom)}] x cartão [${Math.round(c.left)},${Math.round(c.top)} a ${Math.round(c.right)},${Math.round(c.bottom)}]`)
    }
    return rebarbas
  })
}

/** O cartão parado, por cima de tudo, opaco e sem selo do canto pela metade. */
async function cartaoLimpo(page: Page): Promise<void> {
  await cartaoParado(page)
  expect(await pontosDoCartaoCobertos(page), 'nada da página por cima do cartão').toEqual([])
  expect(await selosComRebarba(page), 'selo do canto pela metade atrás do cartão').toEqual([])
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('bueiro de 1 casa: o toque logo fora do aro não troca de andar; o toque dentro troca', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  mkdirSync(PASTA_DAS_FOTOS, { recursive: true })
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: { width: 1280, height: 800 }, espera: ESPERA })
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await esconderColunaDireita(mestre)

  const ondeEstou = (sala: string) => jogadora.getByRole('button', { name: new RegExp(`^Onde estou:.*${sala}`) })
  await expect(ondeEstou(SALA_DA_RUA)).toBeVisible({ timeout: ESPERA })
  // O painel dela fechado e a tela aproximada pelos botões dela, até a escala dar folga entre o círculo e a faixa.
  const painel = jogadora.locator('.pp-bar > .pp-toggle')
  if ((await painel.getAttribute('aria-expanded')) === 'true') await painel.click()
  await expect(painel).toHaveAttribute('aria-expanded', 'false')
  for (let i = 0; i < 6 && (await cameraParada(jogadora)).escala < ESCALA_MINIMA; i += 1) {
    await jogadora.getByRole('button', { name: 'Aproximar' }).click()
  }
  const camera = await cameraParada(jogadora)
  const folga = DOOR_TAP_TOLERANCE_PX / camera.escala
  // Fora: além do círculo desenhado com a folga de dedo, e aquém da faixa da escada reta com a mesma folga.
  const bordaDoCirculo = BOCA.x + RAIO + folga
  const bordaDaFaixa = BOCA.x + RAIO + Math.max(folga, RAIO)
  expect(bordaDaFaixa - bordaDoCirculo, `escala ${camera.escala}: sem folga entre o círculo e a faixa`).toBeGreaterThanOrEqual(FOLGA_MINIMA_MUNDO)
  const xDeFora = (bordaDoCirculo + bordaDaFaixa) / 2
  const xDentroDaBorda = BOCA.x + RAIO - DENTRO_DO_ARO
  const xAlemDaFolga = bordaDoCirculo + ALEM_DA_FOLGA
  const fora = camera.paraTela({ x: xDeFora, y: BOCA.y })
  const dentro = camera.paraTela(BOCA)
  const dentroDaBorda = camera.paraTela({ x: xDentroDaBorda, y: BOCA.y })
  const alemDaFolga = camera.paraTela({ x: xAlemDaFolga, y: BOCA.y })
  const xNaFolga = BOCA.x + RAIO + ALEM_DO_ARO_NA_FOLGA
  expect(xNaFolga, 'o toque da folga fica antes do fim dela').toBeLessThan(bordaDoCirculo)
  const naFolga = camera.paraTela({ x: xNaFolga, y: BOCA.y })
  const cartao = jogadora.getByRole('dialog').filter({ hasText: 'Escada' })
  const relato = [
    `escala ${num(camera.escala, 3)}; aro desenhado (a borda da pedra) em x = ${BOCA.x + RAIO}; folga de dedo ${DOOR_TAP_TOLERANCE_PX} px de tela = ${num(folga, 1)} px de mundo; fim da folga em x = ${num(bordaDoCirculo, 1)}; na rua, y = ${BOCA.y} em todos os toques`,
  ]
  const linhas = new Map<number, string>()

  // 0a. Logo DENTRO do aro, perto da borda: o cartão da Escada abre, parado e por cima de tudo; "Fechar" o tira.
  await marcarOToque(jogadora, dentroDaBorda)
  await tocar(jogadora, dentroDaBorda)
  await expect(cartao, 'o toque logo dentro do aro abre o cartão da escada').toBeVisible({ timeout: ESPERA })
  await cartaoLimpo(jogadora)
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-0a-toque-dentro-perto-da-borda.png` })
  await cartao.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(cartao).toHaveCount(0)
  linhas.set(xDentroDaBorda, `x = ${num(xDentroDaBorda, 1)} (${DENTRO_DO_ARO} dentro do aro): abre o cartão da Escada (jornada-0a)`)

  // 0b. Logo ALÉM do fim da folga: nada abre, ela continua na Calçada (a ficha anda até o ponto, o passo de sempre).
  await marcarOToque(jogadora, alemDaFolga)
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-0b-antes-do-toque-alem-da-folga.png` })
  await tocar(jogadora, alemDaFolga)
  await jogadora.waitForTimeout(1_500)
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-0b-depois-do-toque-alem-da-folga.png` })
  await expect(cartao, 'o toque além da folga não pode abrir o cartão da escada').toHaveCount(0)
  await expect(ondeEstou(SALA_DA_RUA), 'o toque além da folga não pode trocar de andar').toBeVisible()
  linhas.set(xAlemDaFolga, `x = ${num(xAlemDaFolga, 1)} (${num(ALEM_DA_FOLGA, 1)} além do fim da folga): nenhum cartão, continua na Calçada; a ficha só anda (jornada-0b)`)
  // Ela volta ao lugar de partida, longe do eixo: parada em cima do próximo ponto, o toque seguinte cairia na ficha dela.
  await tocar(jogadora, camera.paraTela(POS_LARA))
  await jogadora.waitForTimeout(2_000)
  await expect(cartao).toHaveCount(0)

  // 0c. Fora da pedra e DENTRO da folga de dedo: o cartão da Escada abre.
  await marcarOToque(jogadora, naFolga)
  await tocar(jogadora, naFolga)
  await expect(cartao, 'o toque fora da pedra e dentro da folga abre o cartão da escada').toBeVisible({ timeout: ESPERA })
  await cartaoLimpo(jogadora)
  for (const texto of ['Escada', 'Descer']) await expect(cartao.getByText(texto, { exact: true }).first()).toBeVisible()
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-0c-toque-fora-da-pedra-dentro-da-folga.png` })
  await cartao.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(cartao).toHaveCount(0)
  linhas.set(xNaFolga, `x = ${num(xNaFolga, 1)} (${ALEM_DO_ARO_NA_FOLGA} além do aro, dentro da folga): abre o cartão (jornada-0c)`)

  // 1. Logo fora do aro: nada abre e ela continua na Calçada.
  await marcarOToque(jogadora, fora)
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-1-antes-do-toque-fora.png` })
  await tocar(jogadora, fora)
  await jogadora.waitForTimeout(1_500)
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-2-depois-do-toque-fora.png` })
  await expect(cartao, 'o toque fora do aro não pode abrir o cartão da escada').toHaveCount(0)
  await expect(ondeEstou(SALA_DA_RUA), 'o toque fora do aro não pode trocar de andar').toBeVisible()
  linhas.set(xDeFora, `x = ${num(xDeFora, 1)} (${num(xDeFora - bordaDoCirculo, 1)} além do fim da folga): nenhum cartão, continua na Calçada (jornada-1 e 2)`)

  // 2. Dentro da boca: o cartão da Escada abre, "Passar" e ela chega à Galeria.
  await marcarOToque(jogadora, dentro)
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-3-antes-do-toque-dentro.png` })
  await tocar(jogadora, dentro)
  await expect(cartao, 'o toque dentro da boca abre o cartão da escada').toBeVisible({ timeout: ESPERA })
  await cartaoLimpo(jogadora)
  for (const texto of ['Escada', 'Descer']) await expect(cartao.getByText(texto, { exact: true }).first()).toBeVisible()
  for (const botao of ['Passar', 'Barrar a passagem', 'Fechar']) await expect(cartao.getByRole('button', { name: botao, exact: true })).toBeVisible()
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-4-depois-do-toque-dentro.png` })
  await jogadora.evaluate(() => document.getElementById('marca-do-toque')?.remove())
  await cartao.getByRole('button', { name: 'Passar', exact: true }).click()
  await expect(ondeEstou(SALA_DO_ESGOTO), 'depois de passar, ela está na Galeria do esgoto').toBeVisible({ timeout: ESPERA })
  let galeria = await cameraParada(jogadora)
  // 5. Ela chega meia casa longe da pedra: a borda da ficha a meia casa do aro, e o nome dela fora da pedra.
  await laraParadaEm(jogadora, galeria, LARA_NA_CHEGADA, 'na chegada à Galeria')
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-5-chegou-na-galeria.png` })
  linhas.set(BOCA.x, `x = ${BOCA.x} (meio da boca): cartão da Escada, Passar, chegou na Galeria em y = ${LARA_NA_CHEGADA.y}, meia casa longe da pedra do bueiro que sobe (jornada-3, 4 e 5)`)
  for (const [, linha] of [...linhas].sort(([a], [b]) => a - b)) relato.push(`${relato.length}. ${linha}`)

  // 5b. Um passo: ela arrasta a ficha meia casa, do meio dela até a casa encostada na boca.
  await arrastar(jogadora, galeria.paraTela(LARA_NA_CHEGADA), galeria.paraTela(LARA_ENCOSTADA))
  galeria = await cameraParada(jogadora)
  await laraParadaEm(jogadora, galeria, LARA_ENCOSTADA, 'depois do passo até a boca')
  await expect(cartao, 'o passo até a boca não abre o cartão').toHaveCount(0)
  relato.push(`Galeria: um passo (arrastar a ficha meia casa) a leva de y = ${LARA_NA_CHEGADA.y} a y = ${LARA_ENCOSTADA.y}, encostada na boca, sem cartão`)

  // 6. Na Galeria, encostada: o toque no aro do bueiro que sobe, do lado dela, fora da pedra e dentro da folga.
  // Ela está encostada na boca, então o ponto cai no corpo dela: o bueiro tem de ganhar (`resolveTokenRelease`).
  const folgaNaGaleria = DOOR_TAP_TOLERANCE_PX / galeria.escala
  const yNaFolgaDaSubida = BOCA.y - RAIO - ALEM_DO_ARO_NA_FOLGA
  expect(BOCA.y - RAIO - yNaFolgaDaSubida, 'o toque da subida fica antes do fim da folga').toBeLessThan(folgaNaGaleria)
  const naFolgaDaSubida = galeria.paraTela({ x: BOCA.x, y: yNaFolgaDaSubida })
  const meioDaLara = galeria.paraTela(LARA_ENCOSTADA)
  const debaixoDoDedo = await manchaDaLara(jogadora, naFolgaDaSubida, 4)
  expect(debaixoDoDedo.pixels, 'o ponto do toque da subida fica em cima do corpo da Lara').toBe(debaixoDoDedo.total)
  await marcarOToque(jogadora, naFolgaDaSubida)
  const laraAntes = await manchaDaLara(jogadora, meioDaLara, LADO_DA_MANCHA)
  await tocar(jogadora, naFolgaDaSubida)
  await expect(cartao, 'o toque no aro do lado da Lara abre o cartão da escada').toBeVisible({ timeout: ESPERA })
  await cartaoLimpo(jogadora)
  for (const texto of ['Escada', 'Subir']) await expect(cartao.getByText(texto, { exact: true }).first()).toBeVisible()
  mesmaLara(laraAntes, await manchaDaLara(jogadora, meioDaLara, LADO_DA_MANCHA), 'com o cartão aberto')
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-6-toque-no-aro-da-subida.png` })
  await cartao.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(cartao).toHaveCount(0)
  await jogadora.waitForTimeout(500)
  mesmaLara(laraAntes, await manchaDaLara(jogadora, meioDaLara, LADO_DA_MANCHA), 'depois de fechar o cartão')
  relato.push(
    `Galeria (escala ${num(galeria.escala, 3)}, fim da folga ${num(folgaNaGaleria, 1)} px de mundo além do aro): y = ${num(yNaFolgaDaSubida, 1)}, x = ${BOCA.x} (${ALEM_DO_ARO_NA_FOLGA} além do aro do bueiro que sobe, dentro da folga, em cima do corpo da Lara): abre o cartão Escada / Subir; a Lara não cresce nem anda, com o cartão aberto e depois de fechar (jornada-6)`,
  )

  // 6b. Apertar no mesmo ponto (a faixa da folga, em cima do corpo dela), arrastar uma casa e soltar: é arrasto, não
  // toque. A ficha anda uma casa e nenhum cartão abre (`resolveTokenRelease`: o dedo andou além da folga).
  const depoisDoArrasto = { x: LARA_ENCOSTADA.x, y: LARA_ENCOSTADA.y + UMA_CASA_ACIMA }
  await marcarOToque(jogadora, naFolgaDaSubida)
  await arrastar(jogadora, naFolgaDaSubida, galeria.paraTela({ x: BOCA.x, y: yNaFolgaDaSubida + UMA_CASA_ACIMA }))
  await jogadora.waitForTimeout(1_500)
  await expect(cartao, 'arrastar a ficha a partir da faixa da folga não pode abrir o cartão').toHaveCount(0)
  await expect(ondeEstou(SALA_DO_ESGOTO), 'arrastar a ficha não troca de andar').toBeVisible()
  galeria = await cameraParada(jogadora)
  await laraParadaEm(jogadora, galeria, depoisDoArrasto, 'depois de arrastar a partir da folga')
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-6b-arrasto-a-partir-da-folga.png` })
  relato.push(
    `Galeria: apertar em y = ${num(yNaFolgaDaSubida, 1)} (a faixa da folga, em cima do corpo dela), arrastar uma casa e soltar: a ficha foi de y = ${LARA_ENCOSTADA.y} a y = ${depoisDoArrasto.y} e nenhum cartão abriu (jornada-6b)`,
  )

  // 6c. O toque no meio da boca que sobe: o cartão "Escada / Subir".
  const meioDaBoca = galeria.paraTela(BOCA)
  await marcarOToque(jogadora, meioDaBoca)
  await tocar(jogadora, meioDaBoca)
  await expect(cartao, 'o toque no meio da boca que sobe abre o cartão da escada').toBeVisible({ timeout: ESPERA })
  await cartaoLimpo(jogadora)
  for (const texto of ['Escada', 'Subir']) await expect(cartao.getByText(texto, { exact: true }).first()).toBeVisible()
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-6c-toque-no-meio-da-boca-que-sobe.png` })
  await cartao.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(cartao).toHaveCount(0)
  relato.push(`Galeria: o toque no meio da boca que sobe (x = ${BOCA.x}, y = ${BOCA.y}) abre o cartão Escada / Subir (jornada-6c)`)

  // 7. O toque da folga e "Passar": de volta à Calçada, também meia casa longe da pedra do bueiro que desce.
  await tocar(jogadora, galeria.paraTela({ x: BOCA.x, y: yNaFolgaDaSubida }))
  await expect(cartao).toBeVisible({ timeout: ESPERA })
  await jogadora.evaluate(() => document.getElementById('marca-do-toque')?.remove())
  await cartao.getByRole('button', { name: 'Passar', exact: true }).click()
  await expect(ondeEstou(SALA_DA_RUA), 'depois de subir, ela está na Calçada').toBeVisible({ timeout: ESPERA })
  await expect(jogadora.getByText('Você chegou', { exact: true })).toBeVisible({ timeout: ESPERA })
  const calcada = await cameraParada(jogadora)
  await laraParadaEm(jogadora, calcada, LARA_NA_CHEGADA, 'na chegada à Calçada')
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-7-voltou-para-a-calcada.png` })
  relato.push(`Passar no cartão da subida: chegou na Calçada em y = ${LARA_NA_CHEGADA.y}, meia casa longe da pedra do bueiro que desce, com "Você chegou" (jornada-7)`)
  writeFileSync(`${PASTA_DAS_FOTOS}/jornada-relato.txt`, `${relato.join('\n')}\n`)
})
