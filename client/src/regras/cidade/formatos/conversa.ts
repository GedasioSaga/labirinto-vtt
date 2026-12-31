/** O QUE OS PLANOS DIVIDEM: as medidas da vez, os contornos redondos, o rumo da água e os ângulos das avenidas. Puro. */
import type { EscolhasDoFormato } from '../../../types/mapa/formatoDaCidade'
import { comprimento, type Ponto } from '../contas'
import { manchaDoRio, type Conta } from './contorno'
import { beiraDaMargem, respira, type AguaDoPlano } from './plano'
import type { Sorteio, Sorteios } from './sorteio'
import type { Onda } from './tracados'

const VOLTA = Math.PI * 2

/** O que todo plano usa para se desenhar. */
export interface Conversa extends Sorteios {
  readonly L: number
  readonly A: number
  readonly x: number
  readonly y: number
  readonly R: number
  readonly jeito: JeitoDoPlano
  readonly escala: number
  readonly serpente: number
  readonly castelo: number
  /** De onde a roda do meio começa, e a dos outros meios. */
  readonly meio: number
  readonly outroMeio: number
  readonly quadra: number
  readonly meia: number
}

/** As escolhas que o desenho lê: as do formato e as três que a cidade de sempre já tinha. */
export type JeitoDoPlano = EscolhasDoFormato & {
  readonly muralhas: 0 | 1 | 2
  readonly ruasGrandes: number | null
  readonly tracado: 'sorteado' | 'redonda' | 'grade' | 'torta'
}

export const disco = (x: number, y: number, r: number, onda: Onda = () => 1): Conta => (px, py) => {
  const [dx, dy] = [px - x, py - y]
  return r * onda(Math.atan2(dy, dx)) - comprimento(dx, dy)
}
/** Um oval de cantos cheios, na direção `rumo`: a distância conta pelo raio que passa no ponto. */
export function oval([x, y]: Ponto, a: number, b: number, rumo: number, onda: Onda = () => 1, p = 2.6): Conta {
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  return (px, py) => {
    const [dx, dy] = [px - x, py - y]
    const [u, v] = [dx * co + dy * si, dy * co - dx * si]
    const k = (Math.abs(u / a) ** p + Math.abs(v / b) ** p) ** (1 / p) / onda(Math.atan2(v, u))
    const rho = comprimento(dx, dy)
    return k < 1e-6 ? Math.min(a, b) : rho / k - rho
  }
}
export const linhaDe = <T>(n: number, f: (t: number) => T): T[] => Array.from({ length: n + 1 }, (_, k) => f(k / n))
export const voltaDe = (n: number, f: (a: number) => Ponto): Ponto[] => Array.from({ length: n }, (_, k) => f((k / n) * VOLTA))

/** O rumo do rio pelo lado em que ele entra: 0 é da esquerda para a direita. */
export function rumoDoRio({ jeito, q, h }: Conversa): number {
  const sorteado = Math.floor(h(20) * 3)
  const qual = jeito.entra ?? (sorteado === 0 ? 'lado' : sorteado === 1 ? 'cima' : 'diagonal')
  return { lado: 0, cima: Math.PI / 2, diagonal: Math.PI / 4 }[qual] + q(21) * 0.24
}

/** Os ângulos das avenidas, espalhados em volta; `fixos` são os que já têm motivo (uma ponte, o círculo vizinho). */
export function angulosEmVolta(n: number, q: Sorteio, k0: number, fixos: readonly number[] = [], giro = q(k0) * VOLTA): number[] {
  const o = [...fixos]
  const longe = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
  for (let k = 0; k < n; k += 1) {
    const a = giro + ((k + q(k0 + 1 + k) * 0.3) / n) * VOLTA
    if (fixos.every((v) => longe(v, a) > (VOLTA / n) * 0.55)) o.push(a)
  }
  return o
}

/** Um rio pela linha do meio dele. */
export type Rio = AguaDoPlano & { readonly eixo: readonly Ponto[]; readonly meia: number }
export const rioNaLinha = (c: Conversa, eixo: readonly Ponto[], meia: number, k0: number): Rio => ({ tipo: 'rio', eixo, meia, p: manchaDoRio(eixo, respira(meia, c.q, k0)), beira: beiraDaMargem(c.jeito.margem) })

/** De que lado do mapa fica a boca da volta do rio, ou a ponta da península. */
export const bocaPedida = ({ jeito: { entra }, h }: Conversa): number | null =>
  entra === null ? null : { lado: h(20) < 0.5 ? 0 : Math.PI, cima: h(20) < 0.5 ? Math.PI / 2 : -Math.PI / 2, diagonal: Math.PI / 4 + Math.floor(h(20) * 4) * (Math.PI / 2) }[entra]
