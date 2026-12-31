// A RÉGUA DO SOM: força percebida (LUFS, com a curva K e os dois cortes da norma BS.1770). Medir não é ouvir.
import { TAXA, type Pista } from './instrumentos'

const DB = (x: number): number => 10 * Math.log10(Math.max(1e-12, x))

/** As duas etapas da curva K a 48 kHz: o realce dos agudos e o corte do que é grave demais. */
const ETAPAS = [
  { b: [1.53512485958697, -2.69169618940638, 1.19839281085285], a: [-1.69065929318241, 0.73248077421585] },
  { b: [1, -2, 1], a: [-1.99004745483398, 0.99007225036621] },
]
function passar(x: Pista, { b, a }: { b: number[]; a: number[] }): Pista {
  const y = new Float32Array(x.length)
  let [x1, x2, y1, y2] = [0, 0, 0, 0]
  for (let i = 0; i < x.length; i++) { const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v }
  return y
}
export function forcaPercebida(lados: readonly Pista[]): number {
  const pesados = lados.map((l) => ETAPAS.reduce<Pista>(passar, l))
  const [bloco, passo] = [0.4 * TAXA, 0.1 * TAXA]
  const forcas: number[] = []
  for (let i = 0; i + bloco <= lados[0].length; i += passo) {
    let soma = 0
    for (const l of pesados) { let s = 0; for (let k = i; k < i + bloco; k++) s += l[k] * l[k]; soma += s / bloco }
    forcas.push(soma)
  }
  const media = (v: readonly number[]): number => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length)
  const lufs = (x: number): number => DB(x) - 0.691
  const ouvidos = forcas.filter((f) => lufs(f) > -70)
  const corte = lufs(media(ouvidos)) - 10
  return lufs(media(ouvidos.filter((f) => lufs(f) > corte)))
}
