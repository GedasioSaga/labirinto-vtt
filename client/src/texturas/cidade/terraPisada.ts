/**
 * A TERRA PISADA da cidade (P30), na conta do pintor dela: quanto do chão virou terra em volta das casas e da rua de terra. No deserto e na
 * areia de ferro a mesma conta diz onde a areia é batida por quem passa. Pura.
 */
import { caixaDosPontos, distanciaAoTrecho, distanciaDaLinha, entre, mistura, suave } from '../../regras/cidade/contas'
import { ruido } from '../../regras/cidade/mar/curvas'
import { cantosDoLugar } from '../../regras/cidade/modelos'
import type { CenaDoPintor } from './pintor'
import type { ObraNoPintor } from './pintorDasObras'

/** Até onde a terra em volta da casa é pisada, em casas da grade. */
const ALCANCE_DA_TERRA = 6.5

export interface TerraPisada {
  readonly x0: number
  readonly y0: number
  readonly L: number
  readonly A: number
  readonly terra: Float32Array
}

export const SEM_TERRA: TerraPisada = { x0: 0, y0: 0, L: 0, A: 0, terra: new Float32Array(0) }

/** Quanto do chão virou terra, por casa da grade: 1 junto da casa e da rua de terra, some em ~6 casas. */
export function terraPisada(cena: CenaDoPintor): TerraPisada {
  // A casa em cima da ponte não tem chão em volta.
  const pontes = (cena.obras ?? []).filter((o) => o.tipo === 'casas')
  const naPonte = (x: number, y: number): boolean => pontes.some(({ linha, largura }) => distanciaDaLinha(linha, x, y) < largura / 2)
  const cantos = cena.casas.flatMap(([x, y, giro, modelo]) => (pontes.length > 0 && naPonte(x, y) ? [] : [cantosDoLugar({ x, y, giro, modelo })]))
  if (cantos.length === 0) return SEM_TERRA
  const caixa = caixaDosPontos(cantos.flat(), ALCANCE_DA_TERRA + 2)
  const [x0, y0] = [Math.floor(caixa[0]), Math.floor(caixa[1])]
  const [L, A] = [Math.ceil(caixa[2]) - x0 + 1, Math.ceil(caixa[3]) - y0 + 1]
  const d = new Float32Array(L * A).fill(20)
  const marcar = (x: number, y: number): void => {
    const [i, j] = [Math.round(x) - x0, Math.round(y) - y0]
    if (i >= 0 && j >= 0 && i < L && j < A) d[j * L + i] = 0
  }
  for (const [a, b, , e] of cantos) {
    for (let u = 0; u <= 1.01; u += 0.16) for (let v = 0; v <= 1.01; v += 0.16) marcar(a[0] + (b[0] - a[0]) * u + (e[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (e[1] - a[1]) * v)
  }
  for (const r of cena.ruas) if (r.terra) for (const [x, y] of r.linha) marcar(x, y)
  const passa = (q: number, v: number, custo: number): void => {
    if (d[v] + custo < d[q]) d[q] = d[v] + custo
  }
  for (let j = 1; j < A; j += 1) for (let i = 1; i < L - 1; i += 1) { const q = j * L + i; passa(q, q - 1, 1); passa(q, q - L, 1); passa(q, q - L - 1, 1.41); passa(q, q - L + 1, 1.41) }
  for (let j = A - 2; j >= 0; j -= 1) for (let i = L - 2; i > 0; i -= 1) { const q = j * L + i; passa(q, q + 1, 1); passa(q, q + L, 1); passa(q, q + L + 1, 1.41); passa(q, q + L - 1, 1.41) }
  const terra = d.map((v) => 1 - suave(0.4, ALCANCE_DA_TERRA, v))
  tirarDoMar(cena.obras ?? [], { x0, y0, L, A, terra })
  return { x0, y0, L, A, terra }
}

/** A terra pisada para na pedra: do cais e do penhasco para fora é água. Na praia a casa já nasce longe dela. */
function tirarDoMar(obras: readonly ObraNoPintor[], { x0, y0, L, A, terra }: TerraPisada): void {
  const daBeira = obras.filter((o) => o.tipo === 'cais' || o.tipo === 'costao')
  if (daBeira.length === 0) return
  const perto = new Float32Array(L * A).fill(ALCANCE_DA_TERRA + 2)
  const fora = new Uint8Array(L * A)
  for (const { linha, mar = 1 } of daBeira) {
    for (let k = 1; k < linha.length; k += 1) {
      const [a, b] = [linha[k - 1], linha[k]]
      const caixa = caixaDosPontos([a, b], ALCANCE_DA_TERRA + 2)
      for (let j = Math.max(0, Math.floor(caixa[1]) - y0); j <= Math.min(A - 1, Math.ceil(caixa[3]) - y0); j += 1) {
        for (let i = Math.max(0, Math.floor(caixa[0]) - x0); i <= Math.min(L - 1, Math.ceil(caixa[2]) - x0); i += 1) {
          const [x, y, q] = [i + x0, j + y0, j * L + i]
          const longe = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1])
          if (longe >= perto[q]) continue
          perto[q] = longe
          fora[q] = ((y - a[1]) * (b[0] - a[0]) - (x - a[0]) * (b[1] - a[1])) * mar > 0 ? 1 : 0
        }
      }
    }
  }
  for (let q = 0; q < fora.length; q += 1) if (fora[q] === 1) terra[q] = 0
}

/** Na areia, de 0 a 1: junto das casas e da rua de terra, em manchas. O pé do muro não é pisado, e o veio de ferrugem chega até ele. */
export function pisadaNaAreia(cena: CenaDoPintor): (x: number, y: number) => number {
  const { x0, y0, L, A, terra } = terraPisada(cena)
  return (x, y) => {
    const [u, v] = [x - x0, y - y0]
    if (L < 2 || u < 0 || v < 0 || u > L - 1 || v > A - 1) return 0
    const [i, j] = [Math.min(Math.floor(u), L - 2), Math.min(Math.floor(v), A - 2)]
    const [k, f] = [j * L + i, u - i]
    const p = mistura(mistura(terra[k], terra[k + 1], f), mistura(terra[k + L], terra[k + L + 1], f), v - j)
    return p > 0.02 ? entre(p + (ruido(x * 0.21, y * 0.21) * 0.9 + ruido(x * 0.83 + 40, y * 0.83) * 0.5) * Math.min(1, p * 2), 0, 1) : 0
  }
}
