import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Carimbo, MapData, Prop, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * REGRESSÃO DA 0.6.32 (bug do dono de 09/12/2026, "Achei um bug, do nada ficou assim"): na tela do jogador só o chão
 * e o carimbo apareciam; paredes, porta, ficha e objetos sumiam. A sala tem paredes, uma porta, a ficha, um carimbo
 * e um cano; em `borda` o cano passa da borda do mapa (liga o recorte dos móveis), em `dentro` não. A prova lê o
 * pixel da tela DELA: a ficha (verde), a parede e a porta precisam aparecer nos dois casos, e também quando o
 * recorte liga e desliga (`borda-e-sai`) e quando o WebGL cai e o Pixi renasce em modo leve (`*-webgl-caiu`).
 * Em 09/12/2026 os 5 casos passaram no código da 0.6.32: o relato do dono NÃO se reproduziu por este caminho.
 * Não é jornada nem portão; só roda com PROVA_REG=1.
 * Saída: `docs/design/esgoto/provas/regressao-0632/<PROVA_REG_NOME ou jogador>-<caso>.png`.
 *
 * COMO RODAR:
 *   PROVA_REG=1 PROVA_REG_NOME=v0632 LAB_NAVEGADOR=<...>/ms-playwright/chromium-1243/chrome-win64/chrome.exe npx playwright test e2e/prova-regressao-0632.spec.ts --workers=1
 */
test.use({ trace: 'off', video: 'off' })

const PASTA_DA_PROVA = '../docs/design/esgoto/provas/regressao-0632'
const BIA = 'Bia'
const GRADE = 50
const COLUNAS = 20
const LINHAS = 12
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const MAX_AFASTAR = 6
const PAUSA_DO_ZOOM_MS = 300
const DEPOIS_DE_CABER_MS = 1_500
const FIM_DO_PAINEL_DO_JOGADOR = 460
const PAREDE_OESTE = 0
const PAREDE_LESTE = 400
const FICHA = 'Lara'
const FICHA_EM = { x: 225, y: 325 }
/** A cor da ficha, viva o bastante para não ser confundida com chão, névoa ou parede. */
const VERDE_DA_FICHA = { r: 0x3c, g: 0xff, b: 0x00 }
/** A porta no meio da parede leste. */
const PORTA = { x1: PAREDE_LESTE, y1: 250, x2: PAREDE_LESTE, y2: 350 }

type Ponto = { x: number; y: number }
type Caso = 'borda' | 'dentro'

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(caso: Caso, chave: string, aventura: string): MapData {
  const base = createEmptyMap(chave, aventura, COLUNAS, LINHAS, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, x: FICHA_EM.x, y: FICHA_EM.y, size: 1, image: null, color: '#3cff00' }
  // Na borda: o centro 30 px FORA do mapa (passa da borda). Dentro: todo dentro da sala.
  const cano: Prop = { id: 'o-cano', src: '', x: caso === 'borda' ? PAREDE_OESTE - 30 : 150, y: 200, width: 5 * GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'cano' }
  const sangue: Carimbo = { id: 'c-sangue', tipo: 'sangue-poca', x: 300, y: 420, tamanho: 2, giro: 0 }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: (PAREDE_OESTE + PAREDE_LESTE) / 2, cy: 300, w: PAREDE_LESTE - PAREDE_OESTE, h: 400 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-o', PAREDE_OESTE, 100, PAREDE_OESTE, 500),
      parede('w-n', PAREDE_OESTE, 100, PAREDE_LESTE, 100),
      parede('w-l1', PAREDE_LESTE, 100, PAREDE_LESTE, PORTA.y1),
      { ...parede('w-porta', PORTA.x1, PORTA.y1, PORTA.x2, PORTA.y2), door: { open: false, locked: false, kind: 'normal' } },
      parede('w-l2', PAREDE_LESTE, PORTA.y2, PAREDE_LESTE, 500),
      parede('w-s', PAREDE_LESTE, 500, PAREDE_OESTE, 500),
    ],
    tokens: [lara],
    props: [cano],
    carimbos: [sangue],
  }
}

function disco(caso: Caso, chave: string, aventura: string, cena: string): Record<string, string> {
  const pasta = `C:/appdata/maps/${chave}`
  const adv = { version: 1, id: `adv_${chave}`, name: aventura, startSceneId: cena, scenes: [{ id: cena, name: aventura, file: 'map.json' }] }
  return { [`${pasta}/map.json`]: serializeMap(mapa(caso, chave, aventura)), [`${pasta}/adventure.json`]: JSON.stringify(adv, null, 2) }
}

async function naTelaDoJogador(jogadora: Page, p: Ponto): Promise<Ponto> {
  const canvas = jogadora.locator('canvas[data-camera]').first()
  const caixa = await canvas.boundingBox()
  const camera = (await canvas.getAttribute('data-camera'))?.split(' ').map(Number) ?? []
  const [x, y, escala] = camera
  if (caixa === null || x === undefined || y === undefined || escala === undefined || !camera.every(Number.isFinite)) throw new Error(`régua: o canvas do jogador não publica a câmera (${camera.join(' ')})`)
  return { x: Math.round(caixa.x + p.x * escala + x), y: Math.round(caixa.y + p.y * escala + y) }
}

async function noMapaLivre(jogadora: Page, p: Ponto): Promise<boolean> {
  const naTela = await naTelaDoJogador(jogadora, p)
  return naTela.x > FIM_DO_PAINEL_DO_JOGADOR && naTela.x < TELA.width - 90 && naTela.y > 30 && naTela.y < TELA.height - 30
}

async function afastarAteCaber(jogadora: Page, pontos: readonly Ponto[]): Promise<void> {
  for (let vez = 0; vez < MAX_AFASTAR; vez += 1) {
    const cabem = await Promise.all(pontos.map((p) => noMapaLivre(jogadora, p)))
    if (cabem.every(Boolean)) return
    await jogadora.getByRole('button', { name: 'Afastar' }).click()
    await jogadora.waitForTimeout(PAUSA_DO_ZOOM_MS)
  }
  throw new Error(`a tela da jogadora não mostra ${JSON.stringify(pontos)} nem afastando ${MAX_AFASTAR} vezes`)
}

type Rgb = { r: number; g: number; b: number }

/** Os pixels de uma janela quadrada da foto da tela, decodificados pelo próprio navegador (sem pngjs no projeto). */
async function pixelsEm(pagina: Page, png: Awaited<ReturnType<Page['screenshot']>>, centro: Ponto, raio: number): Promise<Rgb[]> {
  return pagina.evaluate(
    async ({ b64, cx, cy, r }) => {
      const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob()
      const bmp = await createImageBitmap(blob)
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

test.afterEach(async () => {
  await fecharAsJogadoras()
})

/** O mestre tira o cano (na `borda`, o recorte desliga): a tela do jogador repinta os móveis sem a máscara. */
async function mestreTiraOCano(mestre: Page): Promise<void> {
  await mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    mapas.useMapStore.getState().removeProp('o-cano')
  })
}

/** Derruba o contexto WebGL do canvas do jogador, como o navegador faz sem memória: a PlayerView renasce em modo leve. */
async function perderOContexto(jogadora: Page): Promise<void> {
  const perdeu = await jogadora.evaluate(() => {
    const canvas = document.querySelector('canvas[data-camera]')
    if (!(canvas instanceof HTMLCanvasElement)) return false
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    const ext = gl?.getExtension('WEBGL_lose_context')
    if (ext === undefined || ext === null) return false
    ext.loseContext()
    return true
  })
  if (!perdeu) throw new Error('não consegui derrubar o contexto WebGL do jogador')
  await expect.poll(() => jogadora.locator('canvas[data-camera]').count(), { timeout: ESPERA }).toBe(1)
}

const CASOS = [
  { nome: 'borda', caso: 'borda', tirar: false, codigo: 'REG63B' },
  { nome: 'dentro', caso: 'dentro', tirar: false, codigo: 'REG63D' },
  // O recorte liga (cano na borda) e depois desliga (o mestre tira o cano).
  { nome: 'borda-e-sai', caso: 'borda', tirar: true, codigo: 'REG63S' },
  // O WebGL cai e volta (o Pixi renasce em modo leve, 'PlayerView' troca a geração): com o cano na borda e sem ele.
  { nome: 'borda-webgl-caiu', caso: 'borda', tirar: false, codigo: 'REG63W', perder: true },
  { nome: 'dentro-webgl-caiu', caso: 'dentro', tirar: false, codigo: 'REG63X', perder: true },
] as const

for (const { nome, caso, tirar, codigo, ...resto } of CASOS) {
  const perder = 'perder' in resto
  test(`regressão 0.6.32 (${nome}): paredes, porta e ficha aparecem na tela do jogador`, async ({ page: mestre, browser, baseURL }) => {
    test.skip(process.env.PROVA_REG !== '1', 'só a prova da regressão da 0.6.32 (PROVA_REG=1)')
    test.setTimeout(300_000)
    mestre.setDefaultTimeout(15_000)
    mestre.setDefaultNavigationTimeout(180_000)
    if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
    const chave = `map_reg_0632_${nome.replace(/-/g, '_')}`
    const aventura = `TESTE-CLAUDE Regressao 0632 ${nome}`
    const rede = await mestreAbreAMesa(mestre, { arquivos: disco(caso, chave, aventura, `scene_reg_${nome.replace(/-/g, '_')}`), aventura, codigo, guardaAsGravacoes: false })
    const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: `c-bia-${nome}`, nome: BIA, viewport: TELA, espera: ESPERA })
    const erros: string[] = []
    jogadora.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`))
    jogadora.on('console', (m) => {
      if (m.type() === 'error') erros.push(`console: ${m.text()}`)
    })
    jogadora.setDefaultTimeout(15_000)
    await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
    await mestreAtribui(mestre, BIA, FICHA)
    await esconderColunaDireita(mestre)
    await afastarAteCaber(jogadora, [{ x: -120, y: 300 }, { x: PAREDE_LESTE + 20, y: 300 }])
    await jogadora.waitForTimeout(DEPOIS_DE_CABER_MS)
    if (perder) {
      await perderOContexto(jogadora)
      await jogadora.waitForTimeout(DEPOIS_DE_CABER_MS)
      await afastarAteCaber(jogadora, [{ x: -120, y: 300 }, { x: PAREDE_LESTE + 20, y: 300 }])
      await jogadora.waitForTimeout(DEPOIS_DE_CABER_MS)
    }
    if (tirar) {
      await mestreTiraOCano(mestre)
      await jogadora.waitForTimeout(DEPOIS_DE_CABER_MS)
    }
    const png = await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/${process.env.PROVA_REG_NOME ?? 'jogador'}-${nome}.png` })

    // A ficha: verde vivo no centro dela.
    const ficha = await pixelsEm(jogadora, png, await naTelaDoJogador(jogadora, FICHA_EM), 3)
    // Verde dominante (o tema do ambiente pode tingir a ficha): nem chão, nem névoa, nem parede são assim.
    const fichaVisivel = ficha.some((p) => p.g > VERDE_DA_FICHA.g / 2 && p.g - p.r > 60 && p.g - p.b > 60)
    // A parede de cima e a porta: o traço tem de mudar a cor do chão ao lado (sem parede, é o chão liso de ponta a ponta).
    const chaoPerto = media(await pixelsEm(jogadora, png, await naTelaDoJogador(jogadora, { x: 200, y: 140 }), 2))
    const naParede = await pixelsEm(jogadora, png, await naTelaDoJogador(jogadora, { x: 200, y: 100 }), 2)
    const chaoPertoDaPorta = media(await pixelsEm(jogadora, png, await naTelaDoJogador(jogadora, { x: 360, y: 300 }), 2))
    const naPorta = await pixelsEm(jogadora, png, await naTelaDoJogador(jogadora, { x: PAREDE_LESTE, y: 300 }), 2)
    const paredeVisivel = naParede.some((p) => distancia(p, chaoPerto) > 60)
    const portaVisivel = naPorta.some((p) => distancia(p, chaoPertoDaPorta) > 60)
    console.log(JSON.stringify({ nome, fichaVisivel, paredeVisivel, portaVisivel, chaoPerto, naParede: media(naParede), naPorta: media(naPorta), erros: erros.slice(0, 5) }))
    expect({ fichaVisivel, paredeVisivel, portaVisivel }).toEqual({ fichaVisivel: true, paredeVisivel: true, portaVisivel: true })
  })
}
