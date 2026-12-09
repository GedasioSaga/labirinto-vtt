import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Carimbo, MapData, Prop, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * QUADRO CONSERTADO (regressão da 0.6.32, conserto 18c12cc13): na tela do jogador, um objeto do mundo com a fonte
 * da textura destruída enquanto ainda é desenhado lança no meio do `app.render()` (Pixi 8: `applyStyleParams(null)`).
 * Antes, o quadro parava ali (o resto sumia) e o relógio do Pixi parava junto. A prova põe um sprite logo acima do
 * chão, desenha, destrói a fonte dele e confere, pelo pixel da tela DELA, que parede, porta e ficha continuam lá,
 * que a falha aconteceu de verdade (`medidas.falhas`) e que o conserto não deixou outro erro no console.
 * Não é jornada nem portão; só roda com PROVA_REG=1.
 * Saída: `docs/design/esgoto/provas/regressao-0632/<PROVA_REG_NOME ou jogador>-textura-morta.png`.
 *
 * COMO RODAR:
 *   PROVA_REG=1 LAB_NAVEGADOR=<...>/ms-playwright/chromium-1243/chrome-win64/chrome.exe npx playwright test e2e/prova-quadro-consertado.spec.ts --workers=1
 */
test.use({ trace: 'off', video: 'off' })

const PASTA_DA_PROVA = '../docs/design/esgoto/provas/regressao-0632'
const BIA = 'Bia'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const MAX_AFASTAR = 6
const PAUSA_DO_ZOOM_MS = 300
const DEPOIS_DE_CABER_MS = 1_500
/** Mais que dois pulsos do desenho sob pedido (500 ms): a falha, o conserto e o quadro inteiro de novo. */
const DEPOIS_DA_FALHA_MS = 1_500
const FIM_DO_PAINEL_DO_JOGADOR = 460
const PAREDE_LESTE = 400
const FICHA = 'Lara'
const FICHA_EM = { x: 225, y: 325 }
const VERDE_DA_FICHA = { r: 0x3c, g: 0xff, b: 0x00 }
const PORTA = { y1: 250, y2: 350 }

type Ponto = { x: number; y: number }
type Rgb = { r: number; g: number; b: number }

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function disco(chave: string, aventura: string, cena: string): Record<string, string> {
  const base = createEmptyMap(chave, aventura, 20, 12, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, x: FICHA_EM.x, y: FICHA_EM.y, size: 1, image: null, color: '#3cff00' }
  const cano: Prop = { id: 'o-cano', src: '', x: 150, y: 200, width: 5 * GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'cano' }
  const sangue: Carimbo = { id: 'c-sangue', tipo: 'sangue-poca', x: 300, y: 420, tamanho: 2, giro: 0 }
  const mapa: MapData = {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: PAREDE_LESTE / 2, cy: 300, w: PAREDE_LESTE, h: 400 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-o', 0, 100, 0, 500),
      parede('w-n', 0, 100, PAREDE_LESTE, 100),
      parede('w-l1', PAREDE_LESTE, 100, PAREDE_LESTE, PORTA.y1),
      { ...parede('w-porta', PAREDE_LESTE, PORTA.y1, PAREDE_LESTE, PORTA.y2), door: { open: false, locked: false, kind: 'normal' } },
      parede('w-l2', PAREDE_LESTE, PORTA.y2, PAREDE_LESTE, 500),
      parede('w-s', PAREDE_LESTE, 500, 0, 500),
    ],
    tokens: [lara],
    props: [cano],
    carimbos: [sangue],
  }
  const pasta = `C:/appdata/maps/${chave}`
  const adv = { version: 1, id: `adv_${chave}`, name: aventura, startSceneId: cena, scenes: [{ id: cena, name: aventura, file: 'map.json' }] }
  return { [`${pasta}/map.json`]: serializeMap(mapa), [`${pasta}/adventure.json`]: JSON.stringify(adv, null, 2) }
}

async function naTelaDoJogador(jogadora: Page, p: Ponto): Promise<Ponto> {
  const canvas = jogadora.locator('canvas[data-camera]').first()
  const caixa = await canvas.boundingBox()
  const [x, y, escala] = (await canvas.getAttribute('data-camera'))?.split(' ').map(Number) ?? []
  if (caixa === null || x === undefined || y === undefined || escala === undefined) throw new Error('régua: o canvas do jogador não publica a câmera')
  return { x: Math.round(caixa.x + p.x * escala + x), y: Math.round(caixa.y + p.y * escala + y) }
}

async function afastarAteCaber(jogadora: Page, pontos: readonly Ponto[]): Promise<void> {
  for (let vez = 0; vez < MAX_AFASTAR; vez += 1) {
    const naTela = await Promise.all(pontos.map((p) => naTelaDoJogador(jogadora, p)))
    if (naTela.every((p) => p.x > FIM_DO_PAINEL_DO_JOGADOR && p.x < TELA.width - 90 && p.y > 30 && p.y < TELA.height - 30)) return
    await jogadora.getByRole('button', { name: 'Afastar' }).click()
    await jogadora.waitForTimeout(PAUSA_DO_ZOOM_MS)
  }
  throw new Error(`a tela da jogadora não mostra ${JSON.stringify(pontos)}`)
}

async function pixelsEm(pagina: Page, png: Awaited<ReturnType<Page['screenshot']>>, centro: Ponto, raio: number): Promise<Rgb[]> {
  return pagina.evaluate(
    async ({ b64, cx, cy, r }) => {
      const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
      const c = document.createElement('canvas')
      c.width = bmp.width
      c.height = bmp.height
      const ctx = c.getContext('2d')
      if (ctx === null) throw new Error('sem 2d')
      ctx.drawImage(bmp, 0, 0)
      const d = ctx.getImageData(cx - r, cy - r, 2 * r + 1, 2 * r + 1).data
      const saida: { r: number; g: number; b: number }[] = []
      for (let i = 0; i < d.length; i += 4) saida.push({ r: d[i], g: d[i + 1], b: d[i + 2] })
      return saida
    },
    { b64: png.toString('base64'), cx: centro.x, cy: centro.y, r: raio },
  )
}

const distancia = (a: Rgb, b: Rgb): number => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b)
const media = (px: readonly Rgb[]): Rgb => ({
  r: px.reduce((s, p) => s + p.r, 0) / px.length,
  g: px.reduce((s, p) => s + p.g, 0) / px.length,
  b: px.reduce((s, p) => s + p.b, 0) / px.length,
})

/**
 * Um sprite de textura própria logo acima do fundo do mundo (abaixo de chão, móveis, paredes e fichas); depois de
 * desenhado, a fonte dele é destruída com o sprite ainda no palco. Devolve as falhas do desenho antes da destruição.
 */
async function matarUmaTexturaNoQuadro(jogadora: Page): Promise<number> {
  return jogadora.evaluate(async () => {
    const sonda = (window as unknown as { __labSonda?: Record<string, unknown> }).__labSonda // as: a sonda é nossa, sem tipo no DOM
    const app = sonda?.appJogador as import('pixi.js').Application | undefined
    const medidas = sonda?.desenhoJogador as { falhas: number } | undefined
    if (app === undefined || medidas === undefined) throw new Error('sem a sonda do jogador (appJogador, desenhoJogador)')
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => /\/\.vite[^/]*\/deps\/pixi__js\.js/.test(nome)) // o cache do vite é por porta (`.vite-1420`)
    if (url === undefined) throw new Error('o módulo do pixi.js não está nos recursos da página')
    const pixi: typeof import('pixi.js') = await import(/* @vite-ignore */ url)
    const tela = document.createElement('canvas')
    tela.width = 8
    tela.height = 8
    const ctx = tela.getContext('2d')
    if (ctx === null) throw new Error('sem 2d')
    ctx.fillStyle = '#ff00ff'
    ctx.fillRect(0, 0, 8, 8)
    const sprite = new pixi.Sprite(pixi.Texture.from(tela))
    sprite.label = 'prova-textura-morta'
    sprite.position.set(40, 120)
    sprite.width = 20
    sprite.height = 20
    const mundo = app.stage.children[0]
    if (mundo === undefined) throw new Error('o palco do jogador não tem o mundo')
    mundo.addChildAt(sprite, 1)
    // Desenhado uma vez com a textura viva (entra no lote), e então a fonte morre com o sprite ainda no palco.
    app.render()
    const antes = medidas.falhas
    sprite.texture.destroy(true)
    return antes
  })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('quadro consertado: textura destruída no palco do jogador não leva parede, porta e ficha junto', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_REG !== '1', 'só a prova da regressão da 0.6.32 (PROVA_REG=1)')
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const chave = 'map_reg_0632_textura_morta'
  const aventura = 'TESTE-CLAUDE Regressao 0632 textura morta'
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(chave, aventura, 'scene_reg_textura_morta'), aventura, codigo: 'REG63T', guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia-textura-morta', nome: BIA, viewport: TELA, espera: ESPERA })
  const erros: string[] = []
  jogadora.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`))
  jogadora.on('console', (m) => {
    if (m.type() === 'error') erros.push(`console: ${m.text()}`)
  })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await esconderColunaDireita(mestre)
  await afastarAteCaber(jogadora, [{ x: -20, y: 300 }, { x: PAREDE_LESTE + 20, y: 300 }])
  await jogadora.waitForTimeout(DEPOIS_DE_CABER_MS)

  const falhasAntes = await matarUmaTexturaNoQuadro(jogadora)
  await jogadora.waitForTimeout(DEPOIS_DA_FALHA_MS)
  const falhasDepois = await jogadora.evaluate(() => ((window as unknown as { __labSonda?: Record<string, { falhas?: number }> }).__labSonda?.desenhoJogador?.falhas ?? -1)) // as: a sonda é nossa
  const png = await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/${process.env.PROVA_REG_NOME ?? 'jogador'}-textura-morta.png` })

  const ficha = await pixelsEm(jogadora, png, await naTelaDoJogador(jogadora, FICHA_EM), 3)
  const fichaVisivel = ficha.some((p) => p.g > VERDE_DA_FICHA.g / 2 && p.g - p.r > 60 && p.g - p.b > 60)
  const chaoPerto = media(await pixelsEm(jogadora, png, await naTelaDoJogador(jogadora, { x: 200, y: 140 }), 2))
  const naParede = await pixelsEm(jogadora, png, await naTelaDoJogador(jogadora, { x: 200, y: 100 }), 2)
  const chaoPertoDaPorta = media(await pixelsEm(jogadora, png, await naTelaDoJogador(jogadora, { x: 360, y: 300 }), 2))
  const naPorta = await pixelsEm(jogadora, png, await naTelaDoJogador(jogadora, { x: PAREDE_LESTE, y: 300 }), 2)
  const paredeVisivel = naParede.some((p) => distancia(p, chaoPerto) > 60)
  const portaVisivel = naPorta.some((p) => distancia(p, chaoPertoDaPorta) > 60)
  // O aviso do conserto (um por camada) é esperado; qualquer outro erro no console é novo.
  const outros = erros.filter((e) => !e.includes('[jogador] a camada'))
  console.log(JSON.stringify({ falhasAntes, falhasDepois, fichaVisivel, paredeVisivel, portaVisivel, erros: erros.slice(0, 6) }))
  expect(falhasDepois).toBeGreaterThan(falhasAntes)
  expect({ fichaVisivel, paredeVisivel, portaVisivel }).toEqual({ fichaVisivel: true, paredeVisivel: true, portaVisivel: true })
  expect(outros).toEqual([])
})
