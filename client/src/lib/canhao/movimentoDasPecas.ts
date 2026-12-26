/**
 * A PEÇA ACOMPANHA A MIRA E O TIRO (26/12/2026): vira para onde ela mira, recua no disparo, segura e volta. Só com o que a
 * tela já tem: a peça se acha pela boca (`origem`), que só chega a quem vê o canhão. A pose vai para `pecaViva.ts`, e o
 * Pixi de cada tela a desenha.
 */
import { bocaDoCanhao, frenteDaPeca, type Ponto } from '../../regras/canhao'
import type { Prop } from '../../types/map'
import type { ModeloDoCanhao } from '../../types/mapa/objetos'
import type { TiroNaTela } from './desenhoDoTiro'
import { porPose, temArteRecuada } from './pecaViva'
import { duracaoDoCoice, estaRecuada, recuoDaPeca, voltaCurta } from './pesoDoCanhao'

/** A boca da peça e a do tiro são a mesma conta: a sobra é só do arredondamento do fio. */
const MESMA_BOCA_PX = 2
/** Construção não vira: o torreão, a casamata e o colosso pintado de frente ficam parados, e só o tubo recua. */
const NAO_VIRA: ReadonlySet<string> = new Set(['torreaoComCanhao', 'canhaoDeCasamata', 'canhaoColossalDeFrente'])
/** Em quanto tempo a peça chega ao rumo, em s: na mão, atrás do tiro de outro e na volta ao lugar. */
const SEGUE_S = { mao: 0.04, tiro: 0.045, volta: 0.22 } as const
/** Depois da queda, a peça de quem atirou de longe ainda fica virada isto, em s. */
const FICA_VIRADA_S = 0.5
const PARADA_RAD = 0.002

export const rumoAte = (de: Ponto, ate: Ponto): number => Math.atan2(ate.y - de.y, ate.x - de.x)

export function girarEmVolta(p: Ponto, centro: Ponto, giro: number): Ponto {
  if (giro === 0) return p
  const c = Math.cos(giro)
  const s = Math.sin(giro)
  const x = p.x - centro.x
  const y = p.y - centro.y
  return { x: centro.x + x * c - y * s, y: centro.y + x * s + y * c }
}

export function acharPeca(pecas: readonly Prop[], origem: Ponto | undefined): Prop | undefined {
  if (origem === undefined) return undefined
  return pecas.find((p) => {
    if (p.mobilia === undefined) return false
    const boca = bocaDoCanhao(p)
    return Math.abs(boca.x - origem.x) <= MESMA_BOCA_PX && Math.abs(boca.y - origem.y) <= MESMA_BOCA_PX
  })
}

/** Quanto a peça vira para o cano olhar para `ate`. */
export function giroPara(peca: Prop, ate: Ponto): number {
  return peca.mobilia !== undefined && NAO_VIRA.has(peca.mobilia) ? 0 : voltaCurta(rumoAte(peca, ate) - frenteDaPeca(peca))
}

/** Onde as balas vão, na média: o leque e a rajada abrem em volta do rumo. */
export function meioDasBalas(tiro: Pick<TiroNaTela, 'quedas' | 'saidas'>): Ponto | null {
  const todas = [...tiro.quedas, ...(tiro.saidas ?? [])]
  if (todas.length === 0) return null
  return { x: todas.reduce((s, p) => s + p.x, 0) / todas.length, y: todas.reduce((s, p) => s + p.y, 0) / todas.length }
}

export interface PecaQueAtirou {
  readonly peca: Prop
  readonly modelo: ModeloDoCanhao
  readonly giro: number
  /** Há quantos segundos atirou, e quanto a bala voa. */
  readonly t: number
  readonly voo: number
  /** A força do coice que o mestre deu. */
  readonly coice: number
}

export interface MovimentoDasPecas {
  /** Um quadro. `naMao` = a peça que esta tela mira, já no rumo dela. Devolve o que desenhou, para a prova. */
  passo(dt: number, naMao: { readonly peca: Prop; readonly giro: number } | null, tiros: readonly PecaQueAtirou[], grid: number, calmo: boolean): void
  /** Quanto a peça está virada e recuada agora (px do mundo). */
  de(id: string): { readonly giro: number; readonly recuo: number }
  temVivas(): boolean
  soltar(): void
}

export function criarMovimentoDasPecas(): MovimentoDasPecas {
  const vivas = new Map<string, { giro: number; recuo: number }>()
  return {
    passo(dt, naMao, tiros, grid, calmo) {
      const quem = new Map<string, Prop>()
      if (naMao !== null) quem.set(naMao.peca.id, naMao.peca)
      for (const { peca } of tiros) quem.set(peca.id, peca)
      for (const id of new Set([...quem.keys(), ...vivas.keys()])) {
        const peca = quem.get(id)
        const viva = vivas.get(id) ?? { giro: 0, recuo: 0 }
        const dela = tiros.filter((t) => t.peca.id === id)
        const mira = naMao?.peca.id === id ? naMao.giro : null
        const alheio = dela.filter((t) => t.t < t.voo + FICA_VIRADA_S).at(-1)
        const quer = mira ?? alheio?.giro ?? 0
        const segue = mira !== null ? SEGUE_S.mao : alheio !== undefined ? SEGUE_S.tiro : SEGUE_S.volta
        viva.giro = voltaCurta(viva.giro + voltaCurta(quer - viva.giro) * (1 - Math.exp(-dt / segue)))
        viva.recuo = calmo ? 0 : Math.max(0, ...dela.map((t) => recuoDaPeca(t.modelo, t.t) * t.coice)) * grid
        const recuada = dela.some((t) => t.coice > 0 && temArteRecuada(t.modelo) && estaRecuada(t.modelo, t.t))
        const mexendo = mira !== null || dela.some((t) => t.t < duracaoDoCoice(t.modelo)) || Math.abs(viva.giro) > PARADA_RAD
        if (!mexendo || peca === undefined && dela.length === 0 && Math.abs(viva.giro) <= PARADA_RAD) {
          vivas.delete(id)
          porPose(id, null)
          continue
        }
        vivas.set(id, viva)
        const frente = peca === undefined ? 0 : frenteDaPeca(peca) + viva.giro
        const recuo = peca?.mobilia !== undefined && NAO_VIRA.has(peca.mobilia) ? 0 : viva.recuo
        porPose(id, { giro: viva.giro, dx: -Math.cos(frente) * recuo, dy: -Math.sin(frente) * recuo, recuada })
      }
    },
    de: (id) => vivas.get(id) ?? { giro: 0, recuo: 0 },
    temVivas: () => vivas.size > 0,
    soltar() {
      for (const id of vivas.keys()) porPose(id, null)
      vivas.clear()
    },
  }
}
