/**
 * O AQUEDUTO: uma linha que atravessa a cidade por cima das ruas. Os pilares nunca se gravam: saem daqui a cada conta,
 * por isso a rua puxada depois ganha um arco maior por cima dela em vez de um pilar no meio.
 */
import type { AquedutoDoMapa } from '../../../types/mapa/imperio'
import { caixaDosPontos, comprimento, curto, medirLinha, pontoMaisPerto, type Ponto } from '../contas'
import { aguaEm } from '../mar/campo'
import { campoDaCena } from '../mar/campoDaCena'
import { linhaDaMuralha, type CenaDaCidade } from '../terreno'

export interface PilarDoAqueduto { readonly x: number; readonly y: number; readonly giro: number; readonly s: number }
export interface LanceDoAqueduto { readonly x: number; readonly y: number; readonly giro: number; readonly comprido: number }
type CenaDoAqueduto = Pick<CenaDaCidade, 'ruas' | 'muralhas' | 'mar'>

export const LARGURA_DO_AQUEDUTO = 2.2
/** De pilar a pilar, e meio pilar ao longo da linha. */
const [VAO, MEIO_PILAR] = [4.4, 0.75]
const PASSO = 0.25

const feitos = new WeakMap<AquedutoDoMapa, { readonly ruas: CenaDaCidade['ruas']; readonly muralhas: CenaDaCidade['muralhas']; readonly campo: ReturnType<typeof campoDaCena>; readonly pilares: readonly PilarDoAqueduto[] }>()

/** `[{ x, y, giro, s }]`, na ordem da linha. `s` é quanto se andou nela. */
export function pilaresDoAqueduto(cena: CenaDoAqueduto, a: AquedutoDoMapa): readonly PilarDoAqueduto[] {
  const campo = campoDaCena(cena)
  const antes = feitos.get(a)
  if (antes && antes.ruas === cena.ruas && antes.muralhas === cena.muralhas && antes.campo === campo) return antes.pilares
  const caixa = caixaDosPontos(a.p, 4)
  const perto = (linha: readonly Ponto[], folga: number): boolean => {
    const c = caixaDosPontos(linha, folga)
    return c[0] < caixa[2] && c[2] > caixa[0] && c[1] < caixa[3] && c[3] > caixa[1]
  }
  const ruas = cena.ruas.map((r) => ({ linha: r.linha, r: r.largura / 2 + MEIO_PILAR + 0.55 })).filter(({ linha, r }) => perto(linha, r))
  const muros = (cena.muralhas ?? []).map((m) => ({ linha: linhaDaMuralha(m), r: m.largura / 2 + MEIO_PILAR + 0.5 }))
  const barra = [...ruas, ...muros]
  const medida = medirLinha(a.p)
  const n = Math.floor(medida.total / PASSO)
  const livre = Array.from({ length: n + 1 }, (_, k) => {
    const [x, y] = medida.em(k * PASSO)
    return !(campo !== null && aguaEm(campo, x, y) > -MEIO_PILAR - 0.6) && !barra.some(({ linha, r }) => pontoMaisPerto(linha, x, y).d < r)
  })
  const pilares: PilarDoAqueduto[] = []
  const por = (s: number): void => {
    const [x, y] = medida.em(s)
    const [p, q] = [medida.em(Math.max(0, s - 0.5)), medida.em(Math.min(medida.total, s + 0.5))]
    pilares.push({ x: curto(x), y: curto(y), giro: curto(Math.atan2(q[1] - p[1], q[0] - p[0])), s })
  }
  for (let k = 0; k <= n;) {
    if (!livre[k]) {
      k += 1
      continue
    }
    let ate = k
    while (ate < n && livre[ate + 1]) ate += 1
    // Em cada pedaço livre os pilares das pontas encostam na beira do que há ali, e os do meio se repartem por igual.
    const [s0, s1] = [k * PASSO, ate * PASSO]
    const quantos = Math.round((s1 - s0) / VAO)
    if (s1 - s0 < 1.2) por((s0 + s1) / 2)
    else for (let i = 0; i <= Math.max(1, quantos); i += 1) por(s0 + ((s1 - s0) * i) / Math.max(1, quantos))
    k = ate + 1
  }
  feitos.set(a, { ruas: cena.ruas, muralhas: cena.muralhas, campo, pilares })
  return pilares
}

/** Os lances entre um pilar e outro, mais as pontas que passam deles: é o que se vê de cima. */
export function lancesDoAqueduto(cena: CenaDoAqueduto, a: AquedutoDoMapa): LanceDoAqueduto[] {
  const medida = medirLinha(a.p)
  const pilares = pilaresDoAqueduto(cena, a)
  // Na dobra também acaba um lance: senão ele cortaria a quina.
  const dobras = a.p.slice(1, -1).reduce<number[]>((l, p, i) => [...l, (l[i - 1] || 0) + comprimento(p[0] - a.p[i][0], p[1] - a.p[i][1])], [])
  const cortes = [0, ...[...pilares.map((p) => p.s), ...dobras].sort((s, t) => s - t), medida.total].filter((s, i, l) => i === 0 || s - l[i - 1] > 0.3)
  return cortes.slice(1).map((s, i) => {
    const [p, q] = [medida.em(cortes[i]), medida.em(s)]
    return { x: curto((p[0] + q[0]) / 2), y: curto((p[1] + q[1]) / 2), giro: curto(Math.atan2(q[1] - p[1], q[0] - p[0])), comprido: curto(comprimento(q[0] - p[0], q[1] - p[1]) + 0.1) }
  })
}
