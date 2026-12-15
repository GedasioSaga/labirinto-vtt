// PROVA DA ARTE DA GENTE (R1.3 da rotina de NPC, volta 3 do conselho, 15/12/2026). Só roda com `LAB_PROVA_GENTE=1`,
// sobre o build com a sonda que o `scripts/medir-desempenho.cjs` deixa em `LAB_DES_DIST`:
//   LAB_PROVA_GENTE=1 LAB_DES_DIST=<dist> npx playwright test -c playwright.desempenho.config.ts desempenho/prova-gente-r13.spec.ts
// Sai em docs/design/imersao/rotina-no-programa/:
// - roupa-do-lugar.png: 7 salas de pedra, uma por lugar, lido pelo mapa (objetos do catálogo, nome da sala ou padrão),
//   4 figurantes em cada, 37,4 px por casa, cada sala ampliada 2x por vizinho mais próximo;
// - detalhe-do-boneco.png: 3 bonecos ampliados 8x (a luz no peito, a sombra da cabeça);
// - folha-do-passo.png: 12 quadros a cada 60 ms de um boneco só, no protótipo e no programa, ampliados 4x, e embaixo
//   o quadro de ~308 ms do protótipo ao lado do quadro do programa com o maior pender (o ângulo no rótulo);
// - lado-a-lado.png: a tela da jogadora num pátio de pedra com tochas, de dia e de noite, ao lado da tela do jogador
//   do protótipo (`docs/design/imersao/rotina/index.html`), no mesmo zoom.
// Toda ampliação é por vizinho mais próximo (`imageSmoothingEnabled = false`).
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { buildRoomFromDraft } from '../src/lib/drawingFactory'
import { serializeMap } from '../src/lib/mapFile'
import { addDoorOnWall, addRoom, addToken, createEmptyMap } from '../src/lib/mapFactory'
import { desenhoDasAreas, lugarPeloNome, lugarPelosObjetos } from '../src/lib/vida/gente/lugar'
import type { AreaDeGente, Light, MapData, Prop } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from '../e2e/helpers/lanDeMentira'

const LIGADA = process.env.LAB_PROVA_GENTE === '1'
const RAIZ = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..')
const SAIDA = resolve(RAIZ, 'docs', 'design', 'imersao', 'rotina-no-programa')
const PROTOTIPO = pathToFileURL(resolve(RAIZ, 'docs', 'design', 'imersao', 'rotina', 'index.html')).href
const G = 64
/** Px por casa nas fotos (o mesmo da volta 1). */
const CASA_ALVO_PX = 37.4
const TELA = { width: 1600, height: 900 }
const PASTA = 'C:/appdata/maps/map_gente'
const AVENTURA = 'Mesa da gente'
const CENA = 'scene_gente'

// ---------------------------------------------------------------- os mapas

interface Sala {
  id: string
  nome: string
  x0: number
  y0: number
  x1: number
  y1: number
  objetos: Mobilia[]
}

/** Um objeto do catálogo de 1 casa, bem dentro da sala (x e y valem como canto ou como meio). */
type Mobilia = NonNullable<Prop['mobilia']>
const objeto = (mobilia: Mobilia, col: number, lin: number, i: number): Prop => ({ id: `${mobilia}-${i}`, src: '', x: col * G + 8, y: lin * G + 8, width: G - 16, height: G - 16, linkedMapPath: null, mobilia })

function mapaBase(largura: number, altura: number, visao: number, periodo: 'dia' | 'noite'): MapData {
  const map = createEmptyMap(CENA, AVENTURA, largura, altura, G)
  return {
    ...map,
    background: { type: 'color', src: '#1f1d1a' },
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: (largura * G) / 2, cy: (altura * G) / 2, w: largura * G, h: altura * G }, op: 'add', modifiers: {}, fillColor: '#4a4338' }],
    fog: { mode: 'per-token', revealed: [] },
    visionCells: visao,
    periodoFixo: periodo,
  }
}

/** As salas com parede, o chão de lajotas (balde na região da sala) e os objetos. */
function comSalas(base: MapData, salas: readonly Sala[], porta: boolean): MapData {
  let map = base
  for (const s of salas) {
    const paredes: [string, string, string, string] = [`${s.id}-cima`, `${s.id}-direita`, `${s.id}-baixo`, `${s.id}-esquerda`]
    const montada = buildRoomFromDraft(s.id, paredes, { x: s.x0 * G, y: s.y0 * G }, { x: s.x1 * G, y: s.y1 * G }, '#8d8470', undefined, s.nome)
    map = addRoom(map, montada.region, montada.walls)
    if (porta) map = addDoorOnWall(map, paredes[2], { x: ((s.x0 + s.x1) / 2) * G, y: s.y1 * G }, G, 'double')
  }
  const texturas = salas.map((s) => ({ id: `lajotas-${s.id}`, tipo: 'balde' as const, textura: 'lajotas', forca: 1, alvo: { tipo: 'regiao' as const, id: s.id } }))
  const props = salas.flatMap((s) => s.objetos.map((m, i) => objeto(m, i === 0 ? s.x0 + 1 : s.x1 - 2, s.y0 + 1, i)))
  return { ...map, texturas, props }
}

/** As 7 salas da roupa do lugar: 4 em cima, 3 embaixo, 8 x 7 casas. */
const SALAS_DOS_LUGARES: readonly Sala[] = [
  { id: 's-praca', nome: 'Praça', x0: 2, y0: 2, x1: 10, y1: 9, objetos: [] },
  { id: 's-cais', nome: 'Cais velho', x0: 12, y0: 2, x1: 20, y1: 9, objetos: [] },
  { id: 's-a', nome: 'Sala A', x0: 22, y0: 2, x1: 30, y1: 9, objetos: ['bigorna', 'fornalha'] },
  { id: 's-b', nome: 'Sala B', x0: 32, y0: 2, x1: 40, y1: 9, objetos: ['altar', 'braseiro'] },
  { id: 's-quartel', nome: 'Quartel', x0: 7, y0: 11, x1: 15, y1: 18, objetos: [] },
  { id: 's-trono', nome: 'Salão do trono', x0: 17, y0: 11, x1: 25, y1: 18, objetos: [] },
  { id: 's-c', nome: 'Sala C', x0: 27, y0: 11, x1: 35, y1: 18, objetos: ['feno', 'arado'] },
]

function mapaDosLugares(): MapData {
  const areas: AreaDeGente[] = SALAS_DOS_LUGARES.map((s) => ({ id: `gente-${s.id}`, sala: s.id, quantidade: 4 }))
  return { ...comSalas(mapaBase(42, 20, 30, 'dia'), SALAS_DOS_LUGARES, false), gente: areas }
}

/** Como cada sala foi lida (a mesma conta do app): objetos, nome ou padrão. */
function leituras(map: MapData): Array<{ sala: Sala; lugar: string; como: string }> {
  const desenhos = desenhoDasAreas(map)
  return SALAS_DOS_LUGARES.map((sala) => {
    const lugar = desenhos.get(`gente-${sala.id}`)?.lugar ?? '?'
    const regiao = map.regions.find((r) => r.id === sala.id)
    const pelosObjetos = regiao === undefined ? null : lugarPelosObjetos(regiao, map.props)
    const como = pelosObjetos !== null ? `objetos: ${sala.objetos.join(' + ')}` : lugarPeloNome(sala.nome) !== null ? `nome: "${sala.nome}"` : 'padrão'
    return { sala, lugar, como }
  })
}

/**
 * O pátio de pedra com tochas: 36 figurantes, a vista da Ana de 9 casas (metade à noite). A Ana fica a 3,5 casas da
 * parede de cima, com uma tocha de pé a 2 casas dela e uma de parede, para a parede e o fogo caberem na vista.
 */
const PATIO: Sala = { id: 's-patio', nome: 'Pátio', x0: 4, y0: 3, x1: 40, y1: 25, objetos: [] }
const ANA = { clientId: 'c-ana', nome: 'Ana', ficha: 'Ficha Ana', tokenId: 'tok-ana', personagemId: 'p-ana' }
const ANA_EM = { x: 20 * G + G / 2, y: 6 * G + G / 2 }

function mapaDoPatio(periodo: 'dia' | 'noite'): MapData {
  let map = comSalas(mapaBase(44, 28, 9, periodo), [PATIO], true)
  const lugares: Array<[Mobilia, number, number]> = [
    ['tochaDePe', 22, 6],
    ['tochaDeParede', 17, 3],
    ['tochaDePe', 31, 19],
  ]
  const tochas: Light[] = lugares.map(([, c, l], i) => ({ id: `tocha-${i + 1}`, x: c * G + G / 2, y: l * G + G / 2, radius: 4 * G, color: '#ffb347', intensity: 0.9, ritmo: { tipo: 'crepita' } }))
  const fogos = lugares.map(([m, c, l], i) => objeto(m, c, l, i))
  map = { ...map, lights: tochas, props: [...(map.props ?? []), ...fogos], gente: [{ id: 'gente-patio', sala: PATIO.id, quantidade: 36 }] }
  return addToken(map, { id: ANA.tokenId, characterId: ANA.personagemId, name: ANA.ficha, x: ANA_EM.x, y: ANA_EM.y, size: 1, image: null, color: '#3cff00' })
}

function disco(map: MapData): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const aventura = { version: 1, id: 'adv_gente', name: AVENTURA, startSceneId: CENA, scenes: [{ id: CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [{ id: ANA.personagemId, tipo: 'jogador', nome: ANA.ficha, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }] }
  return { [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2), 'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }), [`${PASTA}/map.json`]: serializeMap(map) }
}

// ---------------------------------------------------------------- a página do programa

interface NoDaSonda {
  visible: boolean
  rotation: number
  position: { x: number; y: number }
  getGlobalPosition: () => { x: number; y: number }
  children: NoDaSonda[]
}
interface AppNaSonda {
  stage: { children: Array<{ scale: { x: number }; toGlobal: (p: { x: number; y: number }) => { x: number; y: number } }> }
  canvas: HTMLCanvasElement
  screen: { width: number; height: number }
  render: () => void
}
type Lado = 'Mestre' | 'Jogador'
interface JanelaDoPrograma {
  __labSonda?: { appMestre?: AppNaSonda; vidaMestre?: { container: NoDaSonda }; appJogador?: AppNaSonda; vidaJogador?: { container: NoDaSonda } }
}

async function esperarAGente(page: Page, lado: Lado, minimo: number): Promise<void> {
  await page.waitForFunction(
    ({ lado, minimo }) => ((window as unknown as JanelaDoPrograma).__labSonda?.[`vida${lado}`]?.container.children[2]?.children.filter((s) => s.visible).length ?? 0) >= minimo, // as: a sonda pendura no window
    { lado, minimo },
    { timeout: 60_000 },
  )
}

async function escala(page: Page, lado: Lado, ponto: { x: number; y: number }): Promise<{ x: number; y: number; px: number; w: number; h: number }> {
  return page.evaluate(
    ({ lado, ponto }) => {
      const app = (window as unknown as JanelaDoPrograma).__labSonda?.[`app${lado}`] // as: a sonda pendura no window
      const mundo = app?.stage.children[0]
      if (app === undefined || mundo === undefined) throw new Error(`sem app${lado} na sonda`)
      const g = mundo.toGlobal(ponto)
      return { x: g.x, y: g.y, px: mundo.scale.x * 64, w: app.screen.width, h: app.screen.height }
    },
    { lado, ponto },
  )
}

/** O ponto do mundo no meio da tela (arrasto com o botão do meio, só no mestre) e a roda até a casa ter o alvo. */
async function enquadrar(page: Page, lado: Lado, ponto: { x: number; y: number }): Promise<number> {
  for (let i = 0; i < (lado === 'Mestre' ? 8 : 0); i++) {
    const c = await escala(page, lado, ponto)
    const dx = Math.max(-c.w * 0.4, Math.min(c.w * 0.4, c.w / 2 - c.x))
    const dy = Math.max(-c.h * 0.4, Math.min(c.h * 0.4, c.h / 2 - c.y))
    if (Math.hypot(dx, dy) < 20) break
    await page.mouse.move(c.w / 2 - dx / 2, c.h / 2 - dy / 2)
    await page.mouse.down({ button: 'middle' })
    await page.mouse.move(c.w / 2 + dx / 2, c.h / 2 + dy / 2, { steps: 12 })
    await page.mouse.up({ button: 'middle' })
    await page.waitForTimeout(150)
  }
  for (let i = 0; i < 60; i++) {
    const c = await escala(page, lado, ponto)
    if (Math.abs(c.px - CASA_ALVO_PX) < 2) break
    await page.mouse.move(c.w / 2, c.h / 2)
    await page.mouse.wheel(0, c.px < CASA_ALVO_PX ? -40 : 40)
    await page.waitForTimeout(80)
  }
  return (await escala(page, lado, ponto)).px
}

async function abrirOMestre(browser: Browser, baseURL: string, map: MapData) {
  const ctx = await browser.newContext({ baseURL, viewport: TELA, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const rede = await mestreAbreAMesa(page, { arquivos: disco(map), aventura: AVENTURA, codigo: 'GENT13', guardaAsGravacoes: false })
  return { ctx, page, rede }
}

// ---------------------------------------------------------------- as folhas (desenhadas na página)

interface Quadro {
  titulo: string
  png: string
}

/** Junta quadros numa folha (`colunas` por linha), com o título em cima de cada um e o rodapé. */
async function folha(page: Page, quadros: readonly Quadro[], colunas: number, rodape: string): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ quadros, colunas, rodape }) => {
      const imgs = await Promise.all(
        quadros.map(async (q) => {
          const img = new Image()
          img.src = `data:image/png;base64,${q.png}`
          await img.decode()
          return img
        }),
      )
      const largura = Math.max(...imgs.map((i) => i.width))
      const altura = Math.max(...imgs.map((i) => i.height))
      const faixa = 28
      const tela = document.createElement('canvas')
      tela.width = colunas * (largura + 10) + 10
      tela.height = Math.ceil(imgs.length / colunas) * (altura + faixa + 6) + 44
      const ctx = tela.getContext('2d')
      if (ctx === null) return ''
      ctx.fillStyle = '#151515'
      ctx.fillRect(0, 0, tela.width, tela.height)
      ctx.font = '15px sans-serif'
      imgs.forEach((img, i) => {
        const x = 10 + (i % colunas) * (largura + 10)
        const y = 8 + Math.floor(i / colunas) * (altura + faixa + 6)
        ctx.fillStyle = '#f0f0f0'
        ctx.fillText(quadros[i]?.titulo ?? '', x, y + 16)
        ctx.drawImage(img, x, y + faixa)
      })
      ctx.fillStyle = '#b8b8b8'
      ctx.fillText(rodape, 10, tela.height - 14)
      return tela.toDataURL('image/png').split(',')[1] ?? ''
    },
    { quadros: quadros.map((q) => ({ ...q })), colunas, rodape },
  )
  return Buffer.from(base64, 'base64')
}

/** Recortes do canvas do programa (retângulos em px da tela), cada um ampliado `vezes` por vizinho mais próximo. */
async function recortesDoPrograma(page: Page, lado: Lado, retangulos: Array<{ x: number; y: number; w: number; h: number }>, vezes: number): Promise<string[]> {
  return page.evaluate(
    ({ lado, retangulos, vezes }) => {
      const app = (window as unknown as JanelaDoPrograma).__labSonda?.[`app${lado}`] // as: a sonda pendura no window
      if (app === undefined) return []
      app.render()
      const res = app.canvas.width / app.screen.width
      return retangulos.map((r) => {
        const tela = document.createElement('canvas')
        tela.width = Math.round(r.w * vezes)
        tela.height = Math.round(r.h * vezes)
        const ctx = tela.getContext('2d')
        if (ctx === null) return ''
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(app.canvas, r.x * res, r.y * res, r.w * res, r.h * res, 0, 0, tela.width, tela.height)
        return tela.toDataURL('image/png').split(',')[1] ?? ''
      })
    },
    { lado, retangulos, vezes },
  )
}

/**
 * Folha do passo do programa: um boneco que anda, longe do meio das salas (onde mora o nome), 12 quadros a cada 60 ms.
 * Cada quadro guarda uma região larga; no fim, o recorte de cada quadro sai no meio da reta entre a 1ª e a última
 * posição (o deslize), então o pender e o subir do boneco aparecem, e não são cancelados pelo recorte.
 */
async function passoDoPrograma(page: Page, centrosDasSalas: Array<{ x: number; y: number }>): Promise<Array<{ png: string; giro: number; t: number }>> {
  return page.evaluate(
    async ({ centros }) => {
      const sonda = (window as unknown as JanelaDoPrograma).__labSonda // as: a sonda pendura no window
      const app = sonda?.appMestre
      const pessoas = sonda?.vidaMestre?.container.children[2]?.children ?? []
      if (app === undefined) return []
      const casa = app.stage.children[0]?.scale.x ?? 1
      const px = casa * 64
      const antes = pessoas.map((s) => ({ ...s.position }))
      await new Promise((ok) => setTimeout(ok, 150))
      let escolhido = -1
      let melhor = -1
      pessoas.forEach((s, i) => {
        const a = antes[i]
        if (!s.visible || a === undefined || Math.hypot(s.position.x - a.x, s.position.y - a.y) < 0.5) return
        // Quem já balança (giro fora de zero) vence: um boneco que só termina o deslize não mostra o passo.
        const longe = Math.min(...centros.map((c) => Math.hypot(s.position.x - c.x, s.position.y - c.y))) + (Math.abs(s.rotation) > 1e-3 ? 1e6 : 0)
        if (longe > melhor) {
          melhor = longe
          escolhido = i
        }
      })
      const s = pessoas[escolhido]
      if (s === undefined) return []
      const res = app.canvas.width / app.screen.width
      const larga = Math.round(px * 3)
      const guardados: Array<{ img: HTMLCanvasElement; x: number; y: number; ox: number; oy: number; t: number; giro: number }> = []
      let maiorGiro = 0
      const t0 = performance.now()
      for (let i = 0; i < 12; i++) {
        if (i > 0) await new Promise((ok) => setTimeout(ok, Math.max(0, t0 + i * 60 - performance.now())))
        app.render()
        const g = s.getGlobalPosition()
        const c = document.createElement('canvas')
        c.width = larga
        c.height = larga
        // Cópia em pixel inteiro e sem suavizar: a origem fracionária com a suavização ligada borrava o recorte (volta 3).
        const ox = Math.round(g.x - larga / 2)
        const oy = Math.round(g.y - larga / 2)
        const copia = c.getContext('2d')
        if (copia !== null) {
          copia.imageSmoothingEnabled = false
          copia.drawImage(app.canvas, ox * res, oy * res, larga * res, larga * res, 0, 0, larga, larga)
        }
        guardados.push({ img: c, x: g.x, y: g.y, ox, oy, t: Math.round(performance.now() - t0), giro: s.rotation })
        for (const o of pessoas) if (o.visible) maiorGiro = Math.max(maiorGiro, Math.abs(o.rotation))
      }
      ;(window as unknown as { __maiorGiro?: number }).__maiorGiro = maiorGiro // as: a prova pendura no window
      const primeiro = guardados[0]
      const ultimo = guardados[guardados.length - 1]
      if (primeiro === undefined || ultimo === undefined) return []
      const lado = Math.round(px * 1.6)
      const vezes = 4
      return guardados.map((q, i) => {
        const k = i / (guardados.length - 1)
        const cx = primeiro.x + (ultimo.x - primeiro.x) * k
        const cy = primeiro.y + (ultimo.y - primeiro.y) * k
        const sx = Math.round(cx - q.ox - lado / 2)
        const sy = Math.round(cy - q.oy - lado * 0.6)
        const tela = document.createElement('canvas')
        tela.width = lado * vezes
        tela.height = lado * vezes + 20
        const ctx = tela.getContext('2d')
        if (ctx === null) return { png: '', giro: q.giro, t: q.t }
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(q.img, sx, sy, lado, lado, 0, 0, lado * vezes, lado * vezes)
        ctx.fillStyle = '#151515'
        ctx.fillRect(0, lado * vezes, tela.width, 20)
        ctx.fillStyle = '#f0f0f0'
        ctx.font = '14px sans-serif'
        ctx.fillText(`${q.t} ms, ${q.giro.toFixed(3)} rad`, 6, lado * vezes + 15)
        return { png: tela.toDataURL('image/png').split(',')[1] ?? '', giro: q.giro, t: q.t }
      })
    },
    { centros: centrosDasSalas },
  )
}

// ---------------------------------------------------------------- o protótipo

interface FiguranteDoPrototipo {
  x: number
  y: number
  est: string
}
interface CameraDoPrototipo {
  x: number
  y: number
  e: number
  ax: number | null
  tela: (x: number, y: number) => [number, number]
}
interface JanelaDoPrototipo {
  App?: { m?: { fig: FiguranteDoPrototipo[]; periodo: string } }
  Mestre?: { canvas: HTMLCanvasElement; cam: CameraDoPrototipo; limparCache: () => void }
  TelaDoJogador?: { canvas: HTMLCanvasElement; cam: CameraDoPrototipo; limpar: () => void }
}

async function abrirOPrototipo(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ viewport: TELA, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  await page.goto(PROTOTIPO)
  await page.waitForFunction(() => ((window as unknown as JanelaDoPrototipo).App?.m?.fig.length ?? 0) > 10, undefined, { timeout: 30_000 }) // as: o protótipo pendura no window
  await page.waitForTimeout(3000)
  return page
}

/** A tela do jogador do protótipo no período, com a casa do programa, recortada no meio. */
async function jogadorDoPrototipo(page: Page, periodo: 'D' | 'N', casaPx: number, r: { w: number; h: number }): Promise<string> {
  return page.evaluate(
    async ({ periodo, casaPx, r }) => {
      const w = window as unknown as JanelaDoPrototipo // as: o protótipo pendura no window
      const m = w.App?.m
      const jog = w.TelaDoJogador
      if (m === undefined || jog === undefined) return ''
      m.periodo = periodo
      w.Mestre?.limparCache()
      jog.limpar()
      jog.cam.ax = null
      jog.cam.e = casaPx
      await new Promise((ok) => setTimeout(ok, 1500))
      const origem = jog.canvas
      const res = origem.width / origem.getBoundingClientRect().width
      const ww = Math.min(r.w, origem.width / res)
      const hh = Math.min(r.h, origem.height / res)
      const tela = document.createElement('canvas')
      tela.width = r.w
      tela.height = r.h
      const ctx = tela.getContext('2d')
      if (ctx === null) return ''
      ctx.fillStyle = '#151515'
      ctx.fillRect(0, 0, r.w, r.h)
      ctx.drawImage(origem, ((origem.width / res - ww) / 2) * res, ((origem.height / res - hh) / 2) * res, ww * res, hh * res, (r.w - ww) / 2, (r.h - hh) / 2, ww, hh)
      return tela.toDataURL('image/png').split(',')[1] ?? ''
    },
    { periodo, casaPx, r },
  )
}

/** Folha do passo do protótipo: um figurante que anda, na tela do mestre, recorte no lugar dele (sem o balanço). */
async function passoDoPrototipo(page: Page, casaPx: number): Promise<Array<{ png: string; t: number }>> {
  return page.evaluate(
    async ({ casaPx }) => {
      const w = window as unknown as JanelaDoPrototipo // as: o protótipo pendura no window
      const m = w.App?.m
      const mestre = w.Mestre
      if (m === undefined || mestre === undefined) return []
      m.periodo = 'D'
      mestre.limparCache()
      const f = m.fig.find((g) => g.est === 'anda') ?? m.fig[0]
      if (f === undefined) return []
      mestre.cam.ax = null
      mestre.cam.e = casaPx
      mestre.cam.x = f.x
      mestre.cam.y = f.y
      await new Promise((ok) => setTimeout(ok, 400))
      const origem = mestre.canvas
      const res = origem.width / origem.getBoundingClientRect().width
      const lado = Math.round(casaPx * 1.6)
      const vezes = 4
      const saida: Array<{ png: string; t: number }> = []
      const t0 = performance.now()
      for (let i = 0; i < 12; i++) {
        if (i > 0) await new Promise((ok) => setTimeout(ok, Math.max(0, t0 + i * 60 - performance.now())))
        await new Promise((ok) => requestAnimationFrame(ok))
        const [sx, sy] = mestre.cam.tela(f.x, f.y)
        const tela = document.createElement('canvas')
        tela.width = lado * vezes
        tela.height = lado * vezes + 20
        const ctx = tela.getContext('2d')
        if (ctx === null) return []
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(origem, (sx - lado / 2) * res, (sy - lado * 0.6) * res, lado * res, lado * res, 0, 0, lado * vezes, lado * vezes)
        ctx.fillStyle = '#151515'
        ctx.fillRect(0, lado * vezes, tela.width, 20)
        ctx.fillStyle = '#f0f0f0'
        ctx.font = '14px sans-serif'
        const t = Math.round(performance.now() - t0)
        ctx.fillText(`${t} ms`, 6, lado * vezes + 15)
        saida.push({ png: tela.toDataURL('image/png').split(',')[1] ?? '', t })
      }
      return saida
    },
    { casaPx },
  )
}

// ---------------------------------------------------------------- a prova

const salvar = (nome: string, png: Buffer): void => {
  mkdirSync(SAIDA, { recursive: true })
  writeFileSync(resolve(SAIDA, nome), png)
}

test('R1.3 volta 3: roupa do lugar, detalhe, folha do passo e a jogadora ao lado do protótipo', async ({ browser, baseURL }) => {
  test.skip(!LIGADA, 'só com LAB_PROVA_GENTE=1')
  test.setTimeout(12 * 60_000)
  if (baseURL === undefined) throw new Error('sem baseURL')

  // 1. Roupa do lugar, detalhe e o passo do programa: o mapa das 7 salas, de dia, na tela do mestre.
  const lugares = mapaDosLugares()
  const lidas = leituras(lugares)
  console.log(`[prova] lugares lidos: ${JSON.stringify(lidas.map((l) => [l.sala.nome, l.lugar, l.como]))}`)
  const mestre = await abrirOMestre(browser, baseURL, lugares)
  await esperarAGente(mestre.page, 'Mestre', 26)
  const casa = await enquadrar(mestre.page, 'Mestre', { x: 21 * G, y: 10 * G })
  await mestre.page.waitForTimeout(2500)
  const carimbo = await mestre.page.evaluate(() => (window as unknown as { __labSonda?: { vidaMestre?: { ladoDoCarimbo: number } } }).__labSonda?.vidaMestre?.ladoDoCarimbo ?? 0) // as: a sonda pendura no window
  console.log(`[prova] carimbo do boneco: ${carimbo} px na tela, a ${casa.toFixed(1)} px por casa (0,9 casa = ${(0.9 * casa).toFixed(1)} px)`)
  const retangulos = []
  for (const { sala } of lidas) {
    const a = await escala(mestre.page, 'Mestre', { x: sala.x0 * G, y: sala.y0 * G })
    const b = await escala(mestre.page, 'Mestre', { x: sala.x1 * G, y: sala.y1 * G })
    retangulos.push({ x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y })
  }
  const salas = await recortesDoPrograma(mestre.page, 'Mestre', retangulos, 2)
  salvar('roupa-do-lugar.png', await folha(mestre.page, salas.map((png, i) => ({ titulo: `${lidas[i]?.lugar ?? '?'} (lido por ${lidas[i]?.como ?? '?'})`, png })), 4, `Roupa do lugar, de dia, tela do mestre, ${casa.toFixed(1)} px por casa, cada sala ampliada 2x por vizinho mais próximo. O lugar é lido do mapa (lib/vida/gente/lugar.ts).`))

  // Detalhe: um boneco da cidade, um do templo e um militar, 8x.
  const detalhes = await mestre.page.evaluate(
    ({ salasDoDetalhe }) => {
      const sonda = (window as unknown as JanelaDoPrograma).__labSonda // as: a sonda pendura no window
      const pessoas = sonda?.vidaMestre?.container.children[2]?.children ?? []
      return salasDoDetalhe.map((s) => {
        const meio = { x: ((s.x0 + s.x1) / 2) * 64, y: ((s.y0 + s.y1) / 2) * 64 }
        const dentro = pessoas.filter((p) => p.visible && p.position.x > s.x0 * 64 && p.position.x < s.x1 * 64 && p.position.y > s.y0 * 64 && p.position.y < s.y1 * 64)
        dentro.sort((a, b) => Math.hypot(b.position.x - meio.x, b.position.y - meio.y) - Math.hypot(a.position.x - meio.x, a.position.y - meio.y))
        const g = dentro[0]?.getGlobalPosition()
        return g === undefined ? null : { x: g.x, y: g.y }
      })
    },
    { salasDoDetalhe: [0, 3, 4].map((i) => SALAS_DOS_LUGARES[i] as Sala) },
  )
  const lado = Math.round(casa * 1.3)
  const quadrados = detalhes.filter((d): d is { x: number; y: number } => d !== null).map((d) => ({ x: d.x - lado / 2, y: d.y - lado * 0.62, w: lado, h: lado }))
  const ampliados = await recortesDoPrograma(mestre.page, 'Mestre', quadrados, 8)
  salvar('detalhe-do-boneco.png', await folha(mestre.page, ampliados.map((png, i) => ({ titulo: ['cidade', 'templo', 'militar'][i] ?? '', png })), 3, `Bonecos do programa ampliados 8x por vizinho mais próximo (${casa.toFixed(1)} px por casa): a luz no peito vem de cima, a cabeça faz sombra no ombro.`))

  // O passo do programa, longe dos nomes das salas.
  const centros = SALAS_DOS_LUGARES.map((s) => ({ x: ((s.x0 + s.x1) / 2) * G, y: ((s.y0 + s.y1) / 2) * G }))
  const passoProg = await passoDoPrograma(mestre.page, centros)
  const maiorGiro = await mestre.page.evaluate(() => (window as unknown as { __maiorGiro?: number }).__maiorGiro ?? 0) // as: a prova pendura no window
  console.log(`[prova] maior giro de todos os bonecos na tela nos 12 quadros: ${maiorGiro.toFixed(3)} rad`)
  await mestre.ctx.close()

  // 2. O protótipo: o passo e a tela do jogador de dia e de noite.
  const proto = await abrirOPrototipo(browser)
  const passoProto = await passoDoPrototipo(proto, casa)
  // O quadro de ~308 ms do protótipo (o pender que o conselho viu) ao lado do quadro do programa com o maior giro.
  const doProto = passoProto.reduce((a, b) => (Math.abs(b.t - 308) < Math.abs(a.t - 308) ? b : a), passoProto[0] ?? { png: '', t: 0 })
  const doProg = passoProg.reduce((a, b) => (Math.abs(b.giro) > Math.abs(a.giro) ? b : a), passoProg[0] ?? { png: '', giro: 0, t: 0 })
  console.log(`[prova] pender: protótipo ${doProto.t} ms; programa ${doProg.t} ms com ${doProg.giro.toFixed(3)} rad (balanço até 0,07 mais o pender de lado até 0,04)`)
  const quadrosDoPasso: Quadro[] = [
    ...passoProto.map((q, i) => ({ titulo: i === 0 ? 'protótipo aprovado' : '', png: q.png })),
    ...passoProg.map((q, i) => ({ titulo: i === 0 ? 'programa (R1.3)' : '', png: q.png })),
    { titulo: `protótipo, ${doProto.t} ms`, png: doProto.png },
    { titulo: `programa, maior pender`, png: doProg.png },
  ]
  salvar('folha-do-passo.png', await folha(proto, quadrosDoPasso, 12, `O passo: 12 quadros a cada ~60 ms de um boneco só (protótipo em cima, programa no meio; o ângulo do corpo no rótulo), ${casa.toFixed(1)} px por casa, ampliados 4x por vizinho mais próximo. Embaixo, lado a lado: o quadro de ~308 ms do protótipo e o de maior giro do programa (o mesmo balanço, 0,07 rad e 0,03 casa; o programa ainda pende até 0,04 rad para o lado em que anda).`))
  const RECORTE = { w: 640, h: 420 }
  const protoDia = await jogadorDoPrototipo(proto, 'D', casa, RECORTE)
  const protoNoite = await jogadorDoPrototipo(proto, 'N', casa, RECORTE)

  // 3. A jogadora no pátio de pedra com tochas, de dia e de noite.
  const daJogadora: string[] = []
  for (const periodo of ['dia', 'noite'] as const) {
    const m = await abrirOMestre(browser, baseURL, mapaDoPatio(periodo))
    await esperarAGente(m.page, 'Mestre', 20)
    const ana = await jogadoraEntra(browser, baseURL, m.rede, { clientId: ANA.clientId, nome: ANA.nome, viewport: TELA, espera: 20_000 })
    await mestreAtribui(m.page, ANA.nome, ANA.ficha)
    await esperarAGente(ana, 'Jogador', 6)
    const c = await enquadrar(ana, 'Jogador', ANA_EM)
    await ana.waitForTimeout(2000)
    const meio = await escala(ana, 'Jogador', ANA_EM)
    const [png] = await recortesDoPrograma(ana, 'Jogador', [{ x: meio.x - RECORTE.w / 2, y: meio.y - RECORTE.h / 2, w: RECORTE.w, h: RECORTE.h }], 1)
    daJogadora.push(png ?? '')
    console.log(`[prova] jogadora ${periodo}: ${c.toFixed(1)} px por casa`)
    await fecharAsJogadoras()
    await m.ctx.close()
  }
  salvar(
    'lado-a-lado.png',
    await folha(
      proto,
      [
        { titulo: 'Dia: tela do jogador do protótipo', png: protoDia },
        { titulo: 'Dia: tela da jogadora no programa (R1.3)', png: daJogadora[0] ?? '' },
        { titulo: 'Noite: tela do jogador do protótipo', png: protoNoite },
        { titulo: 'Noite: tela da jogadora no programa (R1.3)', png: daJogadora[1] ?? '' },
      ],
      2,
      `Mesmo zoom (${casa.toFixed(1)} px por casa). Programa: pátio de lajotas com 3 tochas, 36 figurantes, a vista da Ana de 9 casas (metade à noite), a Ana a 3,5 casas da parede e uma tocha de pé a 2 casas dela.`,
    ),
  )
})

// O atlas da gente é pintado no tamanho da tela e refeito quando o tamanho muda (volta 3): o zoom de dentro para fora,
// com as 7 roupas na tela (7 atlas por troca), não pode dar tarefa de 200 ms. Metade dos passos da roda para 220 ms,
// mais que a espera do zoom (150 ms), então o atlas é repintado nesses degraus.
test('R1.3 volta 3: o zoom de dentro para fora com a gente na tela não trava', async ({ browser, baseURL }) => {
  test.skip(!LIGADA, 'só com LAB_PROVA_GENTE=1')
  test.setTimeout(5 * 60_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  const mestre = await abrirOMestre(browser, baseURL, mapaDosLugares())
  await esperarAGente(mestre.page, 'Mestre', 26)
  const ponto = { x: 21 * G, y: 10 * G }
  await enquadrar(mestre.page, 'Mestre', ponto)
  const meio = await escala(mestre.page, 'Mestre', ponto)
  await mestre.page.mouse.move(meio.w / 2, meio.h / 2)
  for (let i = 0; i < 40 && (await escala(mestre.page, 'Mestre', ponto)).px < 110; i++) {
    await mestre.page.mouse.wheel(0, -40)
    await mestre.page.waitForTimeout(60)
  }
  await mestre.page.waitForTimeout(1000)
  const lerSonda = () =>
    mestre.page.evaluate(() => {
      const vida = (window as unknown as { __labSonda?: { vidaMestre?: { ladoDoCarimbo: number; trocasDeCarimbo: number } } }).__labSonda?.vidaMestre // as: a sonda pendura no window
      return { lado: vida?.ladoDoCarimbo ?? 0, trocas: vida?.trocasDeCarimbo ?? 0 }
    })
  const antes = await lerSonda()
  await mestre.page.evaluate(() => {
    const w = window as unknown as { __tarefas?: number[] } // as: a prova pendura no window
    w.__tarefas = []
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) w.__tarefas?.push(e.duration)
    }).observe({ type: 'longtask' })
  })
  const casas: number[] = []
  for (let i = 0; i < 60; i++) {
    const px = (await escala(mestre.page, 'Mestre', ponto)).px
    casas.push(px)
    if (px < 16) break
    await mestre.page.mouse.wheel(0, 40)
    await mestre.page.waitForTimeout(i % 2 === 0 ? 220 : 60)
  }
  await mestre.page.waitForTimeout(600)
  const depois = await lerSonda()
  const tarefas = await mestre.page.evaluate(() => (window as unknown as { __tarefas?: number[] }).__tarefas ?? []) // as: a prova pendura no window
  const maior = Math.max(0, ...tarefas)
  console.log(
    `[prova] zoom de dentro para fora: ${casas.length} passos da roda, de ${casas[0]?.toFixed(1)} a ${casas.at(-1)?.toFixed(1)} px por casa; carimbo de ${antes.lado} a ${depois.lado} px, ${depois.trocas - antes.trocas} trocas; ${tarefas.length} tarefas de 50 ms ou mais, a maior ${maior.toFixed(0)} ms`,
  )
  await mestre.ctx.close()
  expect(depois.trocas - antes.trocas).toBeGreaterThan(3)
  expect(maior).toBeLessThan(200)
})
