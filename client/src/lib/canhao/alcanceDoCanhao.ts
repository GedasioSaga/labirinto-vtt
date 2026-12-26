/**
 * ATÉ ONDE O CANHÃO ALCANÇA, desenhado no chão (`docs/design/imersao/canhao/mira.js:27-160`): a mancha de latão com a
 * grade da casa, o miolo riscado onde ele não atira, o que fica atrás das paredes que ESTA tela conhece mais escuro, e a
 * beira de cada especialidade (a régua do canhão de muralha, as setas do morteiro, a engrenagem do gigante...).
 *
 * Segredo: a sombra das paredes sai da mesma conta da bala (`distanciaAteQuemSegura`), só com o que a tela já conhece. No
 * escuro ela sai lisa, e não conta que há uma parede ali.
 */
import type { CanhaoResolvido, Ponto } from '../../regras/canhao'
import { distanciaAteQuemSegura, type TrechoDoTiro } from '../../regras/muretaDoCanhao'
import type { ModeloDoCanhao } from '../../types/mapa/objetos'
import { BRASA, LATAO, naTela, risco, VOLTA, type Camera } from './tintaDoCanhao'

type Pincel = CanvasRenderingContext2D

export interface AlcanceNaTela {
  readonly canhao: CanhaoResolvido
  readonly origem: Ponto
  readonly frente: number
  readonly paredes?: readonly TrechoDoTiro[]
}

interface Beira {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly fora: number
  readonly dentro: number
  readonly meia: number
  readonly frente: number
  readonly min: number
  readonly max: number
  readonly t: number
}

const raio = (k: Pincel, x: number, y: number, a: number, de: number, ate: number): void => {
  k.moveTo(x + Math.cos(a) * de, y + Math.sin(a) * de)
  k.lineTo(x + Math.cos(a) * ate, y + Math.sin(a) * ate)
}
const FOGO_DA_BEIRA = '#f39a55'
const LADOS = [-1, 1] as const

const BEIRAS: Readonly<Record<ModeloDoCanhao, (c: Pincel, o: Beira) => void>> = {
  // A régua comprida: dois lados e um risco a cada duas casas.
  muralha(c, o) {
    risco(c, LATAO, 2, (k) => k.arc(o.x, o.y, o.fora, o.frente - o.meia, o.frente + o.meia))
    risco(c, LATAO, 1.4, (k) => { for (const s of LADOS) raio(k, o.x, o.y, o.frente + s * o.meia, o.dentro, o.fora) }, 0.85)
    risco(c, LATAO, 1.2, (k) => {
      for (let d = Math.ceil(o.min / 2) * 2; d < o.max; d += 2) {
        if (d <= 0) continue
        for (const s of LADOS) {
          const a = o.frente + s * o.meia
          const r = (o.fora * d) / o.max
          const da = (d % 4 === 0 ? 9 : 5) / r
          k.moveTo(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r)
          k.lineTo(o.x + Math.cos(a - s * da) * r, o.y + Math.sin(a - s * da) * r)
        }
      }
    }, 0.85)
  },
  // Anel duplo com setas caindo para dentro.
  morteiro(c, o) {
    risco(c, LATAO, 2, (k) => k.arc(o.x, o.y, o.fora, 0, VOLTA))
    risco(c, LATAO, 1, (k) => k.arc(o.x, o.y, Math.max(o.fora - 6, 1), 0, VOLTA), 0.6)
    risco(c, LATAO, 1.6, (k) => {
      const r = Math.max(o.fora - 13, 1)
      const p = (a: number, da: number, dr: number): [number, number] => [o.x + Math.cos(a + da / r) * (r + dr), o.y + Math.sin(a + da / r) * (r + dr)]
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * VOLTA
        k.moveTo(...p(a, -4, 3))
        k.lineTo(...p(a, 0, -3))
        k.lineTo(...p(a, 4, 3))
      }
    }, 0.8)
  },
  orgao(c, o) {
    risco(c, LATAO, 2, (k) => k.arc(o.x, o.y, o.fora, o.frente - o.meia, o.frente + o.meia))
    risco(c, LATAO, 1.3, (k) => { for (const s of LADOS) raio(k, o.x, o.y, o.frente + s * o.meia, o.dentro, o.fora) }, 0.8)
  },
  // A volta inteira com dois ponteiros rodando.
  antiaereo(c, o) {
    risco(c, LATAO, 1.6, (k) => k.arc(o.x, o.y, o.fora, 0, VOLTA))
    const g = o.t * 0.7
    risco(c, LATAO, 4, (k) => {
      for (const s of [0, Math.PI]) {
        k.moveTo(o.x + Math.cos(g + s) * o.fora, o.y + Math.sin(g + s) * o.fora)
        k.arc(o.x, o.y, o.fora, g + s, g + s + 0.16)
      }
    })
    risco(c, LATAO, 1, (k) => { for (let i = 0; i < 36; i++) raio(k, o.x, o.y, (i / 36) * VOLTA, o.fora - (i % 3 === 0 ? 9 : 5), o.fora) }, 0.65)
  },
  // A beira é labareda.
  jato(c, o) {
    risco(c, FOGO_DA_BEIRA, 2.2, (k) => {
      for (let i = 0; i <= 60; i++) {
        const a = o.frente - o.meia + (o.meia * 2 * i) / 60
        const r = o.fora - 5 + Math.sin(a * 26 + o.t * 5) * 4 + Math.sin(a * 11 - o.t * 3) * 3
        if (i === 0) k.moveTo(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r)
        else k.lineTo(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r)
      }
    })
    risco(c, FOGO_DA_BEIRA, 1.3, (k) => { for (const s of LADOS) raio(k, o.x, o.y, o.frente + s * o.meia, o.dentro, o.fora - 6) }, 0.8)
  },
  // Dentes de engrenagem.
  gigante(c, o) {
    risco(c, LATAO, 3.4, (k) => k.arc(o.x, o.y, o.fora, o.frente - o.meia, o.frente + o.meia))
    risco(c, LATAO, 1.4, (k) => k.arc(o.x, o.y, Math.max(o.fora - 11, 1), o.frente - o.meia, o.frente + o.meia), 0.7)
    risco(c, LATAO, 5, (k) => {
      const n = Math.max(1, Math.round((o.meia * 2) / 0.07))
      for (let i = 0; i <= n; i++) raio(k, o.x, o.y, o.frente - o.meia + (o.meia * 2 * i) / n, o.fora - 9, o.fora - 2)
    }, 0.75)
    risco(c, LATAO, 1.4, (k) => { for (const s of LADOS) raio(k, o.x, o.y, o.frente + s * o.meia, o.dentro, o.fora) }, 0.7)
  },
}
/** As duas beiras que se mexem ficam fora do desenho guardado. */
const VIVAS: ReadonlySet<ModeloDoCanhao> = new Set<ModeloDoCanhao>(['antiaereo', 'jato'])

function contorno(c: Pincel, x: number, y: number, o: { readonly dentro: number; readonly fora: number; readonly frente: number; readonly meia: number; readonly cheio: boolean }): void {
  if (o.cheio) {
    c.arc(x, y, o.fora, 0, VOLTA)
    c.moveTo(x + o.dentro, y)
    c.arc(x, y, o.dentro, 0, VOLTA, true)
    return
  }
  c.arc(x, y, o.fora, o.frente - o.meia, o.frente + o.meia)
  c.arc(x, y, o.dentro, o.frente + o.meia, o.frente - o.meia, true)
  c.closePath()
}

/** Quantos raios contam o que a parede tapa: um a cada ~1,5 grau. */
const PASSO_DOS_RAIOS = Math.PI / 120

/** A conta das paredes só refaz quando a peça ou as paredes mudam: abrir a vista não a repete a cada quadro. */
const livres = new WeakMap<readonly TrechoDoTiro[], { readonly chave: string; readonly pontos: readonly Ponto[] | null }>()

function ateOnde(a: AlcanceNaTela, meia: number, grid: number): readonly Ponto[] | null {
  if (a.paredes === undefined) return null
  const { modelo, min, max, abertura, paraNaParede } = a.canhao
  const chave = [a.origem.x, a.origem.y, a.frente, modelo, min, max, abertura, paraNaParede, grid].join()
  const pronto = livres.get(a.paredes)
  if (pronto?.chave === chave) return pronto.pontos
  const pontos = contarAteOnde(a, meia, grid)
  livres.set(a.paredes, { chave, pontos })
  return pontos
}

/** Até onde a bala chega em cada rumo, em px do mundo: a beira do que está livre. `null` = nada tapa. */
function contarAteOnde(a: AlcanceNaTela, meia: number, grid: number): readonly Ponto[] | null {
  const { canhao, origem, frente, paredes } = a
  if (paredes === undefined || paredes.length === 0 || canhao.forma === 'arco' || !canhao.paraNaParede) return null
  const longe = canhao.max * grid
  const n = Math.max(8, Math.ceil((meia * 2) / PASSO_DOS_RAIOS))
  let tapa = false
  const pontos = Array.from({ length: n + 1 }, (_, i) => {
    const rumo = frente - meia + (meia * 2 * i) / n
    const ate = { x: origem.x + Math.cos(rumo) * longe, y: origem.y + Math.sin(rumo) * longe }
    const d = distanciaAteQuemSegura(origem, ate, paredes, grid)
    if (d === null) return ate
    tapa = true
    return { x: origem.x + Math.cos(rumo) * d, y: origem.y + Math.sin(rumo) * d }
  })
  return tapa ? pontos : null
}

/** O que muda o desenho guardado: a conta das paredes entra pela soma dos cantos delas. */
function assinatura(a: AlcanceNaTela, cam: Camera, w: number, h: number, dpr: number): string {
  let soma = 0
  for (const p of a.paredes ?? []) soma += p.x1 + p.y1 * 3 + p.x2 * 7 + p.y2 * 13 + (p.porta === true ? 1 : 0) + (p.jaFora === true ? 2 : 0) + (p.daPeca === true ? 4 : 0)
  const { modelo, min, max, abertura, paraNaParede } = a.canhao
  return [cam.x, cam.y, cam.escala, w, h, dpr, a.origem.x, a.origem.y, a.frente, modelo, min, max, abertura, paraNaParede, a.paredes?.length ?? 0, soma].join()
}

function fundo(c: Pincel, cam: Camera, a: AlcanceNaTela, grid: number, cresce: number): void {
  const { canhao, origem, frente } = a
  const { x, y } = naTela(cam, origem)
  const z = grid * cam.escala
  const cheio = canhao.abertura >= 359
  const meia = cheio ? Math.PI : (canhao.abertura * Math.PI) / 360
  const fora = canhao.max * z * cresce
  const dentro = canhao.min * z * cresce
  c.save()
  c.save()
  c.beginPath()
  contorno(c, x, y, { dentro, fora, frente, meia, cheio })
  c.clip('evenodd')
  const g = c.createRadialGradient(x, y, dentro, x, y, Math.max(fora, dentro + 1))
  const [perto, longe] = canhao.forma === 'jato' ? ['rgba(240,121,60,0.34)', 'rgba(240,121,60,0.1)'] : canhao.forma === 'leque' ? ['rgba(243,186,102,0.4)', 'rgba(243,186,102,0.07)'] : ['rgba(243,186,102,0.05)', 'rgba(243,186,102,0.16)']
  g.addColorStop(0, perto)
  g.addColorStop(1, longe)
  c.fillStyle = g
  c.fillRect(x - fora, y - fora, fora * 2, fora * 2)
  // A grade da casa, como no alcance dos golpes.
  c.strokeStyle = 'rgba(243,186,102,0.13)'
  c.lineWidth = 1
  c.beginPath()
  const alcance = canhao.max * grid
  for (let i = Math.floor((origem.x - alcance) / grid); i <= (origem.x + alcance) / grid; i++) {
    const gx = Math.round(cam.x + i * z) + 0.5
    c.moveTo(gx, y - fora)
    c.lineTo(gx, y + fora)
  }
  for (let i = Math.floor((origem.y - alcance) / grid); i <= (origem.y + alcance) / grid; i++) {
    const gy = Math.round(cam.y + i * z) + 0.5
    c.moveTo(x - fora, gy)
    c.lineTo(x + fora, gy)
  }
  c.stroke()
  const livre = ateOnde(a, meia, grid)
  if (livre !== null) {
    c.beginPath()
    contorno(c, x, y, { dentro: 0, fora: fora * 1.02, frente, meia, cheio })
    if (!cheio) c.moveTo(x, y)
    livre.forEach((p, i) => {
      const q = naTela(cam, p)
      if (i === 0 && cheio) c.moveTo(q.x, q.y)
      else c.lineTo(q.x, q.y)
    })
    c.closePath()
    c.fillStyle = 'rgba(14,13,16,0.46)'
    c.fill('evenodd')
  }
  c.restore()
  // O miolo morto: riscado, não se atira ali.
  if (canhao.min >= 2) {
    c.save()
    c.beginPath()
    if (cheio) c.arc(x, y, dentro, 0, VOLTA)
    else {
      c.moveTo(x, y)
      c.arc(x, y, dentro, frente - meia, frente + meia)
      c.closePath()
    }
    c.clip()
    c.strokeStyle = 'rgba(240,121,108,0.28)'
    c.lineWidth = 1.5
    c.beginPath()
    for (let i = -dentro * 2; i < dentro * 2; i += 11) {
      c.moveTo(x + i, y - dentro)
      c.lineTo(x + i + dentro * 2, y + dentro)
    }
    c.stroke()
    c.restore()
    c.setLineDash([6, 5])
    risco(c, BRASA, 1.5, (k) => { if (cheio) k.arc(x, y, dentro, 0, VOLTA); else k.arc(x, y, dentro, frente - meia, frente + meia) }, 0.8)
    c.setLineDash([])
  }
  if (!VIVAS.has(canhao.modelo)) beira(c, cam, a, grid, cresce, 0)
  c.restore()
}

function beira(c: Pincel, cam: Camera, a: AlcanceNaTela, grid: number, cresce: number, t: number): void {
  const { canhao, frente } = a
  const { x, y } = naTela(cam, a.origem)
  const z = grid * cam.escala
  const meia = canhao.abertura >= 359 ? Math.PI : (canhao.abertura * Math.PI) / 360
  BEIRAS[canhao.modelo](c, { x, y, z, fora: canhao.max * z * cresce, dentro: canhao.min * z * cresce, meia, frente, min: canhao.min, max: canhao.max, t })
}

/** O desenho parado, guardado: com a câmera quieta, o quadro só copia a imagem. */
interface Guardado {
  chave: string
  antes: string
  readonly tela: HTMLCanvasElement
}
const guardados = new WeakMap<Pincel, Guardado>()

/** `cresce` (0 a 1) abre o alcance quando a peça é pega; `forca` o apaga enquanto a bala está no ar. */
export function desenharAlcance(c: Pincel, cam: Camera, a: AlcanceNaTela, grid: number, ajuste: { readonly cresce: number; readonly forca: number; readonly t: number }): void {
  if (ajuste.forca <= 0.01) return
  c.save()
  c.globalAlpha = ajuste.forca
  if (typeof document === 'undefined' || ajuste.cresce < 1) fundo(c, cam, a, grid, ajuste.cresce)
  else {
    const { width, height } = c.canvas
    const dpr = c.getTransform().a || 1
    const chave = assinatura(a, cam, width, height, dpr)
    let g = guardados.get(c)
    if (g === undefined) guardados.set(c, (g = { chave: '', antes: '', tela: document.createElement('canvas') }))
    if (g.chave !== chave && g.antes === chave) {
      g.tela.width = width
      g.tela.height = height
      const k = g.tela.getContext('2d')
      if (k !== null) {
        k.setTransform(dpr, 0, 0, dpr, 0, 0)
        fundo(k, cam, a, grid, 1)
        g.chave = chave
      }
    }
    g.antes = chave
    if (g.chave === chave) c.drawImage(g.tela, 0, 0, width / dpr, height / dpr)
    else fundo(c, cam, a, grid, 1)
  }
  if (VIVAS.has(a.canhao.modelo)) beira(c, cam, a, grid, ajuste.cresce, ajuste.t)
  c.restore()
}
