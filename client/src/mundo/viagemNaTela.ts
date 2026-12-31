/** O GRUPO E A RÉGUA NO MAPA: a bandeira, o caminho pontilhado e o passo da viagem. Só mostra; quem anda de verdade é `regras/mundo/viagem.ts`. */
import { movimentoReduzido } from '../lib/movimento'
import { comprimento } from '../regras/mundo/base'
import { MODOS } from '../regras/mundo/caminhos'
import { pontoEm } from '../regras/mundo/viagem'
import type { ModoDeViagem, PontoDoMundo } from '../types/mapa/mundo'
import type { Camada } from './vista'

const MS_POR_DIA = 420, ANDA_NO_MINIMO = 900, ANDA_NO_MAXIMO = 7000
/** De quanto em quanto do caminho o papel abre mais um pedaço, em `u`. */
const PASSO_DO_PAPEL = 26

export interface PasseioDoGrupo { pts: ArrayLike<number>; modo: ModoDeViagem; dura: number }
export const duracaoDoPasseio = (dias: number): number => Math.min(ANDA_NO_MAXIMO, Math.max(ANDA_NO_MINIMO, dias * MS_POR_DIA))

export interface ReguaNoMapa { a: PontoDoMundo; b: PontoDoMundo | null; caminho: ArrayLike<number> | null }
interface Andando extends PasseioDoGrupo { t0: number; total: number; passou: number; aoAbrir: (feito: number) => void; aoChegar: () => void }

export interface GrupoNoMapa {
  camada: Camada
  porGrupo: (p: PontoDoMundo | null) => void
  porCaminho: (pts: ArrayLike<number> | null) => void
  porRegua: (r: ReguaNoMapa | null) => void
  /** `aoAbrir`: quanto do caminho já passou, de 26 em 26 `u`. Com movimento reduzido chega na hora. */
  andar: (p: PasseioDoGrupo, aoAbrir: (feito: number) => void, aoChegar: () => void) => void
  andando: () => boolean
  /** Corta o passo onde estiver: o que vale é o que está gravado. */
  parar: () => void
}
export function criarGrupoNoMapa(pedirQuadro: () => void): GrupoNoMapa {
  let grupo: PontoDoMundo | null = null, caminho: ArrayLike<number> | null = null, regua: ReguaNoMapa | null = null, anda: Andando | null = null
  return {
    camada: (g, { agora, um }) => {
      g.lineCap = 'round'; g.lineJoin = 'round'
      if (regua) desenharRegua(g, regua, um)
      if (caminho) riscar(g, caminho, '#ffd27a', 2.6 * um, [8 * um, 6 * um])
      if (!grupo) return false
      let { x, y } = grupo, salto = 0
      if (anda) {
        const t = Math.min(1, Math.max(0, (agora - anda.t0) / anda.dura)), d = anda.total * t
        ;[x, y] = pontoEm(anda.pts, d)
        salto = MODOS[anda.modo].chao === 'terra' ? Math.abs(Math.sin(t * anda.dura / 130)) * 3 : 0
        if (t < 1 && d - anda.passou > PASSO_DO_PAPEL) { anda.passou = d; anda.aoAbrir(d) }
        if (t >= 1) { const { aoChegar } = anda; anda = null; queueMicrotask(aoChegar) }
      }
      bandeira(g, x, y - salto * um, um)
      return anda !== null
    },
    porGrupo: (p) => { grupo = p; pedirQuadro() },
    porCaminho: (pts) => { caminho = pts; pedirQuadro() },
    porRegua: (r) => { regua = r; pedirQuadro() },
    andar: (p, aoAbrir, aoChegar) => {
      if (movimentoReduzido()) { anda = null; aoChegar(); return }
      anda = { ...p, t0: performance.now(), total: comprimento(p.pts), passou: 0, aoAbrir, aoChegar }
      pedirQuadro()
    },
    andando: () => anda !== null,
    parar: () => { anda = null; pedirQuadro() },
  }
}

function desenharRegua(g: CanvasRenderingContext2D, { a, b, caminho }: ReguaNoMapa, um: number): void {
  if (b) {
    if (caminho) riscar(g, caminho, '#ffe2a0', 2.4 * um, [7 * um, 5 * um])
    riscar(g, [a.x, a.y, b.x, b.y], 'rgba(255,255,255,0.85)', 1.4 * um, [])
  }
  for (const p of [a, b]) if (p) { g.fillStyle = '#e0a44a'; g.strokeStyle = '#1c1608'; g.lineWidth = 1.6 * um; g.beginPath(); g.arc(p.x, p.y, 5 * um, 0, 6.29); g.fill(); g.stroke() }
}
function riscar(g: CanvasRenderingContext2D, pts: ArrayLike<number>, cor: string, l: number, traco: number[]): void {
  g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
  g.strokeStyle = 'rgba(20,12,8,0.55)'; g.lineWidth = l * 1.9; g.setLineDash([]); g.stroke(); g.strokeStyle = cor; g.lineWidth = l; g.setLineDash(traco); g.stroke(); g.setLineDash([])
}
/** O marcador do grupo: bandeira de latão num pé redondo, sempre do mesmo tamanho na tela. */
function bandeira(g: CanvasRenderingContext2D, x: number, y: number, um: number): void {
  g.save(); g.translate(x, y); g.scale(um, um)
  g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.ellipse(2, 2, 11, 5, 0, 0, 6.29); g.fill()
  g.fillStyle = '#3b2413'; g.strokeStyle = '#1a0f08'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(0, 0, 9, 4.4, 0, 0, 6.29); g.fill(); g.stroke(); g.fillStyle = '#c98d3a'; g.beginPath(); g.ellipse(0, -1.6, 6.4, 3, 0, 0, 6.29); g.fill()
  g.strokeStyle = '#1a0f08'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -2); g.lineTo(0, -36); g.stroke(); g.strokeStyle = '#e8c274'; g.lineWidth = 2; g.stroke()
  g.fillStyle = '#b3342b'; g.strokeStyle = '#1a0f08'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(1, -36); g.quadraticCurveTo(11, -40, 23, -34); g.lineTo(18, -28); g.lineTo(23, -21); g.quadraticCurveTo(11, -26, 1, -21); g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,214,170,0.35)'; g.beginPath(); g.moveTo(1.6, -35); g.quadraticCurveTo(10, -38, 20, -33.6); g.lineTo(18, -31); g.quadraticCurveTo(10, -34, 1.6, -31); g.fill()
  g.restore()
}
