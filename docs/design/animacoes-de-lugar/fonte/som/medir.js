// A RÉGUA DO SOM: força percebida (LUFS, com a curva K e os dois cortes da norma BS.1770), pico e estalo. Medir não é ouvir.
const TAXA = 48000
const DB = (x) => 10 * Math.log10(Math.max(1e-12, x))

/** As duas etapas da curva K a 48 kHz: o realce dos agudos e o corte do que é grave demais. */
const ETAPAS = [
  { b: [1.53512485958697, -2.69169618940638, 1.19839281085285], a: [-1.69065929318241, 0.73248077421585] },
  { b: [1, -2, 1], a: [-1.99004745483398, 0.99007225036621] },
]
function passar(x, { b, a }) {
  const y = new Float32Array(x.length)
  let [x1, x2, y1, y2] = [0, 0, 0, 0]
  for (let i = 0; i < x.length; i++) { const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v }
  return y
}
export function forcaPercebida(lados) {
  const pesados = lados.map((l) => ETAPAS.reduce(passar, l))
  const [bloco, passo] = [0.4 * TAXA, 0.1 * TAXA]
  const forcas = []
  for (let i = 0; i + bloco <= lados[0].length; i += passo) {
    let soma = 0
    for (const l of pesados) { let s = 0; for (let k = i; k < i + bloco; k++) s += l[k] * l[k]; soma += s / bloco }
    forcas.push(soma)
  }
  const media = (v) => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length)
  const lufs = (x) => DB(x) - 0.691
  const ouvidos = forcas.filter((f) => lufs(f) > -70)
  const corte = lufs(media(ouvidos)) - 10
  return lufs(media(ouvidos.filter((f) => lufs(f) > corte)))
}
export const pico = (lados) => { let m = 0; for (const l of lados) for (const x of l) m = Math.max(m, Math.abs(x)); return m }
/** Estalo: o maior degrau entre duas amostras vizinhas, e o que sobra na primeira e na última. */
export function estalo(lados) {
  let degrau = 0
  for (const l of lados) for (let i = 1; i < l.length; i++) degrau = Math.max(degrau, Math.abs(l[i] - l[i - 1]))
  return { degrau, pontas: Math.max(...lados.flatMap((l) => [Math.abs(l[0]), Math.abs(l.at(-1))])) }
}
