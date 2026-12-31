// OS INSTRUMENTOS: sino, batida, sopro, corda, rangido e estalo, em conta pura. Cada som escreve numa pista de amostras a partir do segundo `t`.
import { prende, sorteio } from '../motor/curvas'

export const TAXA = 48000
export type Pista = Float32Array
type Curva = (x: number) => number
const DOIS_PI = 2 * Math.PI
const ATE = (pista: Pista, t: number): number => Math.min(pista.length, Math.round(t * TAXA))

/** Tom com harmônicos que some sozinho. `parciais`: [razão, força, quanto dura]. */
export function sino(p: Pista, t: number, base: number, parciais: readonly (readonly number[])[], forca: number, queda: number, ataque = 0.002): void {
  const i0 = ATE(p, t)
  for (const [razao, f, dura] of parciais) {
    const w = (DOIS_PI * base * razao) / TAXA
    const fim = ATE(p, t + queda * dura * 7)
    for (let i = i0; i < fim; i++) { const x = (i - i0) / TAXA; p[i] += Math.sin(w * (i - i0)) * f * forca * Math.min(1, x / ataque) * Math.exp(-x / (queda * dura)) }
  }
}
/** Pancada: um grave que desce e um chiado curto por cima. */
export function batida(p: Pista, t: number, { grave = 90, corpo = 1, chiado = 0.2, queda = 0.05, forca = 0.5, semente = 1, cai = 0.5 }: { grave?: number; corpo?: number; chiado?: number; queda?: number; forca?: number; semente?: number; cai?: number }): void {
  const r = sorteio(semente)
  const i0 = ATE(p, t)
  const fim = ATE(p, t + queda * 12)
  let [baixo, fase] = [0, 0]
  for (let i = i0; i < fim; i++) {
    const x = (i - i0) / TAXA
    baixo += (r() * 2 - 1 - baixo) * chiado
    fase += (grave * (1 - cai * (1 - Math.exp(-x / (queda * 1.5))))) / TAXA
    p[i] += forca * Math.min(1, x * 900) * (baixo * Math.exp(-x / queda) * 1.4 + corpo * Math.sin(DOIS_PI * fase) * Math.exp(-x / (queda * 2.2)))
  }
}
/** Sopro: ruído numa faixa que anda. `volume(x)` e `tom(x)` (em Hz) recebem o andamento de 0 a 1; `largo` é a largura da faixa. */
export function sopro(p: Pista, t: number, dura: number, { forca = 0.4, volume, tom, largo = 0.7, semente = 1 }: { forca?: number; volume: Curva; tom: Curva; largo?: number; semente?: number }): void {
  const r = sorteio(semente)
  const i0 = ATE(p, t)
  const n = Math.round(dura * TAXA)
  let [baixa, faixa, f] = [0, 0, 0.1]
  for (let k = 0; k < n && i0 + k < p.length; k++) {
    const x = k / n
    if (k % 32 === 0) f = 2 * Math.sin((Math.PI * prende(tom(x), 30, TAXA / 7)) / TAXA)
    baixa += f * faixa
    faixa += f * (r() * 2 - 1 - baixa - largo * faixa)
    p[i0 + k] += faixa * forca * volume(x)
  }
}
/** Corda ou coro: tons parados que incham e somem, um pouco desafinados entre si. */
export function corda(p: Pista, t: number, notas: readonly number[], dura: number, forca: number, { ataque = 0.25, brilho = 0.25, treme = 0.12 }: { ataque?: number; brilho?: number; treme?: number } = {}): void {
  const i0 = ATE(p, t)
  const n = Math.round(dura * TAXA)
  for (const [j, f] of notas.entries()) {
    for (const desafina of [0.9985, 1.0016]) {
      const w = (DOIS_PI * f * desafina) / TAXA
      // O tom gira por multiplicação, não por seno a cada amostra: escrever uma corda deixa de pesar.
      const [cg, sg] = [Math.cos(w), Math.sin(w)]
      let [c, s, env] = [Math.cos(j), Math.sin(j), 0]
      for (let k = 0; k < n && i0 + k < p.length; k++) {
        if (k % 16 === 0) { const x = k / TAXA; const alvo = Math.min(1, x / ataque) ** 1.5 * Math.min(1, (dura - x) / (dura * 0.6)) ** 1.6 * (1 - treme + treme * Math.sin(x * 31 + j * 2)); env += (alvo - env) * 0.5 }
        p[i0 + k] += (forca / notas.length) * env * (s + brilho * 2 * s * c + brilho * 0.4 * s * (3 - 4 * s * s)) * 0.5
        const c2 = c * cg - s * sg
        s = s * cg + c * sg
        c = c2
      }
    }
  }
}
/** Dobradiça seca: a madeira prende e solta, cada soltada canta na mesma caixa. `ritmo(x)`: soltadas por segundo. */
export function rangido(p: Pista, t: number, dura: number, { forca = 0.3, ritmo, caixas = [310, 720, 1430], semente = 5, volume = (x) => Math.sin(Math.PI * x) ** 0.6 }: { forca?: number; ritmo: Curva; caixas?: readonly number[]; semente?: number; volume?: Curva }): void {
  const r = sorteio(semente)
  const i0 = ATE(p, t)
  const n = Math.round(dura * TAXA)
  const filtros = caixas.map((f) => ({ c: 2 * Math.cos((DOIS_PI * f) / TAXA) * 0.996, d: 0.996 ** 2, a: 0, b: 0 }))
  let falta = 0
  for (let k = 0; k < n && i0 + k < p.length; k++) {
    const x = k / n
    let empurra = 0
    if (--falta <= 0) { falta = TAXA / (ritmo(x) * (0.82 + 0.36 * r())); empurra = 0.7 + 0.6 * r() }
    let s = 0
    for (const g of filtros) { const y = empurra + g.c * g.a - g.d * g.b; g.b = g.a; g.a = y; s += y }
    p[i0 + k] += s * 0.045 * forca * volume(x)
  }
}
/** Muitos estalinhos sorteados: fogo, cascalho, folha seca, dente de engrenagem ao longe. */
export function estalos(p: Pista, t: number, dura: number, { n = 30, forca = 0.2, tom = [900, 4200], queda = [0.002, 0.012], volume = () => 1, semente = 9 }: { n?: number; forca?: number; tom?: readonly number[]; queda?: readonly number[]; volume?: Curva; semente?: number }): void {
  const r = sorteio(semente)
  for (let j = 0; j < n; j++) {
    const x = r()
    const [f, q, a] = [tom[0] * (tom[1] / tom[0]) ** r(), queda[0] + (queda[1] - queda[0]) * r() ** 2, (0.3 + 0.7 * r() ** 2) * volume(x)]
    const i0 = ATE(p, t + x * dura)
    const fim = Math.min(p.length, i0 + Math.round(q * 7 * TAXA))
    for (let i = i0; i < fim; i++) { const s = (i - i0) / TAXA; p[i] += forca * a * Math.min(1, s * 4000) * Math.exp(-s / q) * (0.6 * Math.sin(DOIS_PI * f * s) + 0.4 * (r() * 2 - 1)) }
  }
}

/** A sala: quatro ecos que se repetem e dois que espalham. `tamanho` de 0 a 1; `desvio` muda um pouco o eco de um ouvido para o outro. */
export function sala(seco: Pista, tamanho: number, quanto: number, desvio: number): Pista {
  const molhado = new Float32Array(seco.length)
  for (const base of [1427, 1609, 1783, 1931]) {
    const d = Math.round((base + desvio) * (0.7 + tamanho))
    const volta = 0.62 + 0.27 * tamanho
    const eco = new Float32Array(d)
    let [i, abafa] = [0, 0]
    for (let k = 0; k < seco.length; k++) { const y = eco[i]; abafa += (y - abafa) * 0.42; eco[i] = seco[k] + abafa * volta; molhado[k] += y * 0.25; i = (i + 1) % d }
  }
  for (const base of [241, 83]) {
    const eco = new Float32Array(base + desvio)
    let i = 0
    for (let k = 0; k < molhado.length; k++) { const y = eco[i]; const x = molhado[k] + y * 0.5; eco[i] = x; molhado[k] = y - x * 0.5; i = (i + 1) % eco.length }
  }
  for (let k = 0; k < molhado.length; k++) molhado[k] = seco[k] * (1 - quanto * 0.35) + molhado[k] * quanto
  return molhado
}
