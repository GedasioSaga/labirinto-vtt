import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { DOOR_TAP_TOLERANCE_PX } from '../src/player/vista/constantes'
import type { MapData, Pin, Region, Stair, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * JORNADA DO TOQUE NO BUEIRO (voltas 2 e 4 do conselho, 14-15/12/2026): só gestos, pela LAN de mentira, sem setState.
 * A jogadora está na Calçada, ao lado de um bueiro de 1 casa que desce para a Galeria do esgoto (outra cena, pino
 * livre), onde o par dele SOBE de volta. Os quatro toques ficam no eixo da escada:
 *   0a. Logo DENTRO do aro desenhado: o cartão da Escada abre; "Fechar".
 *   0b. Logo ALÉM do fim da folga de dedo (`DOOR_TAP_TOLERANCE_PX / escala`, `player/vista/toquesNaTela.ts:48`): nada
 *       abre e ela continua na Calçada. Depois ela volta ao lugar de partida, para não ficar sob o toque seguinte.
 *   1. Mais longe, ainda fora: nada abre e ela continua na Calçada.
 *   2. No meio da boca: o cartão da Escada abre, ela toca "Passar" e chega à Galeria, junto do bueiro que sobe.
 * Com o cartão aberto, a foto espera ele parar e confere que nada da página fica por cima dele. Cada foto leva um anel
 * no ponto do toque (só enfeite: `pointer-events: none`, posto depois de a câmera parar). Saída:
 * `docs/design/mecanicas/bueiro/jornada-*.png` e `jornada-relato.txt`.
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

/** O anel no ponto do toque, só para a foto: não recebe clique nem toque. */
async function marcarOToque(page: Page, p: { x: number; y: number }): Promise<void> {
  await page.evaluate(({ x, y }) => {
    document.getElementById('marca-do-toque')?.remove()
    const anel = document.createElement('div')
    anel.id = 'marca-do-toque'
    anel.style.cssText = `position:fixed;left:${x - 9}px;top:${y - 9}px;width:18px;height:18px;border:2px solid #ff2fd0;border-radius:50%;pointer-events:none;z-index:99999`
    document.body.appendChild(anel)
  }, p)
}

async function tocar(page: Page, p: { x: number; y: number }): Promise<void> {
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.waitForTimeout(120)
  await page.mouse.up()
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

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('bueiro de 1 casa: o toque logo fora do aro não troca de andar; o toque dentro troca', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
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
  const cartao = jogadora.getByRole('dialog').filter({ hasText: 'Escada' })
  const relato = [
    `escala ${camera.escala}; aro desenhado em x = ${BOCA.x + RAIO}; folga de dedo ${DOOR_TAP_TOLERANCE_PX} px de tela = ${folga.toFixed(1)} px de mundo; fim da folga em x = ${bordaDoCirculo.toFixed(1)} (y = ${BOCA.y} nos quatro toques)`,
  ]

  // 0a. Logo DENTRO do aro, perto da borda: o cartão da Escada abre, parado e por cima de tudo; "Fechar" o tira.
  await marcarOToque(jogadora, dentroDaBorda)
  await tocar(jogadora, dentroDaBorda)
  await expect(cartao, 'o toque logo dentro do aro abre o cartão da escada').toBeVisible({ timeout: ESPERA })
  await cartaoParado(jogadora)
  expect(await pontosDoCartaoCobertos(jogadora), 'nada da página por cima do cartão').toEqual([])
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-0a-toque-dentro-perto-da-borda.png` })
  await cartao.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(cartao).toHaveCount(0)
  relato.push(`1. x = ${xDentroDaBorda.toFixed(1)} (${DENTRO_DO_ARO} dentro do aro): abre o cartão da Escada (jornada-0a)`)

  // 0b. Logo ALÉM do fim da folga: nada abre, ela continua na Calçada (a ficha anda até o ponto, o passo de sempre).
  await marcarOToque(jogadora, alemDaFolga)
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-0b-antes-do-toque-alem-da-folga.png` })
  await tocar(jogadora, alemDaFolga)
  await jogadora.waitForTimeout(1_500)
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-0b-depois-do-toque-alem-da-folga.png` })
  await expect(cartao, 'o toque além da folga não pode abrir o cartão da escada').toHaveCount(0)
  await expect(ondeEstou(SALA_DA_RUA), 'o toque além da folga não pode trocar de andar').toBeVisible()
  relato.push(`2. x = ${xAlemDaFolga.toFixed(1)} (${ALEM_DA_FOLGA} além do fim da folga): nenhum cartão, continua na Calçada (jornada-0b)`)
  // Ela volta ao lugar de partida, longe do eixo: parada em cima do próximo ponto, o toque seguinte cairia na ficha dela.
  await tocar(jogadora, camera.paraTela(POS_LARA))
  await jogadora.waitForTimeout(2_000)
  await expect(cartao).toHaveCount(0)

  // 1. Logo fora do aro: nada abre e ela continua na Calçada.
  await marcarOToque(jogadora, fora)
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-1-antes-do-toque-fora.png` })
  await tocar(jogadora, fora)
  await jogadora.waitForTimeout(1_500)
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-2-depois-do-toque-fora.png` })
  await expect(cartao, 'o toque fora do aro não pode abrir o cartão da escada').toHaveCount(0)
  await expect(ondeEstou(SALA_DA_RUA), 'o toque fora do aro não pode trocar de andar').toBeVisible()
  relato.push(`3. x = ${xDeFora.toFixed(1)} (${(xDeFora - bordaDoCirculo).toFixed(1)} além do fim da folga): nenhum cartão, continua na Calçada (jornada-1 e 2)`)

  // 2. Dentro da boca: o cartão da Escada abre, "Passar" e ela chega à Galeria.
  await marcarOToque(jogadora, dentro)
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-3-antes-do-toque-dentro.png` })
  await tocar(jogadora, dentro)
  await expect(cartao, 'o toque dentro da boca abre o cartão da escada').toBeVisible({ timeout: ESPERA })
  await cartaoParado(jogadora)
  for (const texto of ['Escada', 'Descer']) await expect(cartao.getByText(texto, { exact: true }).first()).toBeVisible()
  for (const botao of ['Passar', 'Barrar a passagem', 'Fechar']) await expect(cartao.getByRole('button', { name: botao, exact: true })).toBeVisible()
  expect(await pontosDoCartaoCobertos(jogadora), 'nada da página por cima do cartão').toEqual([])
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-4-depois-do-toque-dentro.png` })
  await jogadora.evaluate(() => document.getElementById('marca-do-toque')?.remove())
  await cartao.getByRole('button', { name: 'Passar', exact: true }).click()
  await expect(ondeEstou(SALA_DO_ESGOTO), 'depois de passar, ela está na Galeria do esgoto').toBeVisible({ timeout: ESPERA })
  await cameraParada(jogadora)
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-5-chegou-na-galeria.png` })
  relato.push(`4. x = ${BOCA.x} (meio da boca): cartão da Escada, Passar, chegou na Galeria, junto do bueiro que sobe (jornada-3, 4 e 5)`)
  writeFileSync(`${PASTA_DAS_FOTOS}/jornada-relato.txt`, `${relato.join('\n')}\n`)
})
