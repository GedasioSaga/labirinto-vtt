/** OS FUNDOS DAS CASAS no pintor da cidade: o pátio calçado, a tira de roça e a mureta entre os lotes. */
import { DIRECAO_DA_SOMBRA } from '../../lib/sombra'
import type { PecaDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import { caixaDosPontos, cantosDoRetangulo, comprimento, distanciaAoTrecho, entre, mistura, suave, type Ponto } from '../../regras/cidade/contas'
import type { ChaoDaRua } from '../../regras/cidade/ruas'
import type { Azulejo } from './pintor'
import type { FerramentasDoPintor } from './pintorDaMuralha'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
/** O claro e o escuro das leiras de cada planta: o trigo, a verdura, a terra arada e o pasto. */
const TINTAS_DA_ROCA: readonly (readonly [claro: readonly [number, number, number], escuro: readonly [number, number, number]])[] = [
  [[178, 158, 104], [156, 134, 84]], [[130, 154, 92], [112, 138, 80]], [[150, 122, 90], [130, 102, 72]], [[146, 164, 100], [132, 152, 92]],
]
export const PEDRA_DA_MURETA = [168, 162, 150] as const // as const: os três canais
const SEBE = [92, 128, 74] as const // as const: os três canais

/** As lajotas do programa são quase brancas, e a pedra da rua sai apagada: o protótipo acerta a luz de cada chão. */
export const LUZ_DO_CHAO: Readonly<Record<ChaoDaRua, number>> = { 'terra-batida': 0.9, cascalho: 0.98, paralelepipedo: 1.1, lajotas: 0.82 }
/** A beira nítida de um chão: nunca menos que isto, em casas. */
export const BEIRA_NITIDA = 0.05

export interface FerramentasDosFundos extends Pick<FerramentasDoPintor, 'cadaPixel' | 'por' | 'escurecer' | 'ruido'> {
  readonly pedaco: (id: ChaoDaRua, T: Azulejo) => Uint8ClampedArray
  /** A laje da cidade branca; ela pergunta a cada pátio se a cidade é assim agora. */
  readonly branco: () => boolean
  readonly porLaje: (q: number, x: number, y: number, d: number, passo: number, grande: boolean, cobre: number) => void
}

export interface PintorDosFundos {
  readonly patio: (T: Azulejo, e: Extract<PecaDoQuintal, { tipo: 'patio' }>) => void
  readonly roca: (T: Azulejo, e: Extract<PecaDoQuintal, { tipo: 'roca' }>) => void
  readonly mureta: (T: Azulejo, e: Extract<PecaDoQuintal, { tipo: 'mureta' }>) => void
}

export function criarPintorDosFundos({ cadaPixel, por, escurecer, ruido, pedaco, branco, porLaje }: FerramentasDosFundos): PintorDosFundos {
  function pintarPatio(T: Azulejo, e: Extract<PecaDoQuintal, { tipo: 'patio' }>): void {
    const qual: ChaoDaRua = e.jeito % 2 === 1 ? 'lajotas' : 'cascalho'
    const luzDoChao = LUZ_DO_CHAO[qual]
    const nitido = Math.max(T.passo * 0.7, BEIRA_NITIDA)
    const tinta = branco() ? null : pedaco(qual, T)
    cadaPixel(T, [e.x - e.raio - 1, e.y - e.raio - 1, e.x + e.raio + 1, e.y + e.raio + 1], (q, x, y) => {
      const a = Math.atan2(y - e.y, x - e.x)
      // A beira come o chão aos poucos: régua no chão é cara de computador.
      const d = comprimento(x - e.x, y - e.y) - e.raio * (0.94 + 0.1 * Math.sin(a * 3 + e.jeito)) + ruido(x * 1.1, y * 1.1) * 0.16 + ruido(x * 5, y * 5) * 0.1
      const cobre = 1 - suave(-nitido, nitido, d)
      if (cobre <= 0) return
      if (tinta === null) {
        porLaje(q, x, y, d, T.passo, qual === 'lajotas', cobre)
        return
      }
      const luz = luzDoChao * (1 - 0.2 * suave(-0.38, -0.02, d)) * (1 + 0.05 * suave(0.5, 1.6, -d)) * (1 + ruido(x * 0.6, y * 0.6) * 0.09)
      const o = q * 4
      por(q, tinta[o] * luz + 3, tinta[o + 1] * luz, tinta[o + 2] * luz - 4, cobre)
    })
  }

  /** Um pedaço de tira de roça, com as leiras atravessadas nela. */
  function pintarRoca(T: Azulejo, e: Extract<PecaDoQuintal, { tipo: 'roca' }>): void {
    const [ux, uy] = [Math.cos(e.giro), Math.sin(e.giro)]
    const [claro, escuro] = TINTAS_DA_ROCA[e.planta]
    const [w, d] = [e.frente / 2, e.fundo / 2]
    // De longe as leiras viram um tom só: sem isto elas cintilam.
    const longe = entre(T.passo * 3 - 0.4, 0, 1)
    cadaPixel(T, caixaDosPontos(cantosDoRetangulo(e.x, e.y, e.giro, e.frente, e.fundo), 0.5), (q, x, y) => {
      const u = (x - e.x) * ux + (y - e.y) * uy
      const v = (y - e.y) * ux - (x - e.x) * uy
      const naEmenda = v * e.metade + d
      if (naEmenda < 0) return
      const cobre = suave(-0.1, 0.35, Math.min(w - Math.abs(u), d - v * e.metade) + ruido(x * 0.9, y * 0.9) * 0.5)
      if (cobre <= 0) return
      const leira = (0.5 + 0.5 * Math.cos((y * ux - x * uy) * 7.4 + ruido(x, y) * 1.5)) * (1 - longe) + 0.5 * longe
      const luz = 0.97 + ruido(x * 0.4, y * 0.4) * 0.16 + ruido(x * 5, y * 5) * 0.12
      por(q, mistura(escuro[0], claro[0], leira) * luz, mistura(escuro[1], claro[1], leira) * luz, mistura(escuro[2], claro[2], leira) * luz, cobre * 0.92)
    })
  }

  /** Mureta de pedra ou sebe entre os lotes. */
  function pintarMureta(T: Azulejo, e: Extract<PecaDoQuintal, { tipo: 'mureta' }>): void {
    const [ux, uy] = [Math.cos(e.giro), Math.sin(e.giro)]
    const l = e.comp
    const a: Ponto = [e.x - (ux * l) / 2, e.y - (uy * l) / 2]
    const b: Ponto = [e.x + (ux * l) / 2, e.y + (uy * l) / 2]
    const r = e.sebe ? 0.34 : 0.2
    const tinta = e.sebe ? SEBE : PEDRA_DA_MURETA
    cadaPixel(T, caixaDosPontos([a, b], 0.9), (q, x, y) => {
      const s = (x - a[0]) * ux + (y - a[1]) * uy
      const v = (y - a[1]) * ux - (x - a[0]) * uy
      const incha = e.sebe ? ruido(s * 2.6, l) * 0.22 : 0
      const longe = comprimento(v, Math.max(0, -s, s - l))
      const f = (1 - suave(r - 0.05, r + 0.16, distanciaAoTrecho(x - SX * 0.22, y - SY * 0.22, a[0], a[1], b[0], b[1]))) * 0.3
      if (f > 0) escurecer(q, f)
      const cobre = 1 - suave(r + incha - T.passo * 0.7, r + incha + T.passo * 0.7, longe)
      if (cobre <= 0) return
      const junta = e.sebe ? 1 : 1 - 0.2 * suave(0.36, 0.5, Math.abs(((s / 0.62) % 1) - 0.5))
      const luz = (1 - ((v * (ux * SY - uy * SX)) / r) * 0.16 + ruido(x * 5, y * 5) * 0.22) * junta
      por(q, tinta[0] * luz, tinta[1] * luz, tinta[2] * luz, cobre)
    })
  }

  return { patio: pintarPatio, roca: pintarRoca, mureta: pintarMureta }
}
