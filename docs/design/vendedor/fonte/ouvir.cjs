// O som sem ouvir: gera cada um igual à página, grava em .wav, mede volume, pico, estalo e corte, e desenha a onda.
// Rodar da raiz do repositório: node docs/design/vendedor/fonte/ouvir.cjs <pasta>. Medir não é ouvir: os .wav ficam lá para isso.
const fs = require('node:fs')
const path = require('node:path')

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..')
const daRaiz = (n) => require(path.join(RAIZ, 'node_modules', n))
const PASTA = process.argv[2]
/** Acima disto a ponta do som estala. */
const DEGRAU = 0.02
const PICO = 0.95

const modulo = { exports: {} }
new Function('module', 'exports', daRaiz('esbuild').buildSync({ entryPoints: [path.join(__dirname, 'tela', 'som.js')], bundle: true, write: false, format: 'cjs', platform: 'node' }).outputFiles[0].text)(modulo, modulo.exports)
const { SONS, TAXA } = modulo.exports

/** Filtro de segunda ordem, para pesar o som como o ouvido pesa (norma de volume BS.1770). */
function filtro(x, [b0, b1, b2, a1, a2]) {
  const y = new Float64Array(x.length)
  for (let i = 0; i < x.length; i++) y[i] = b0 * x[i] + b1 * (x[i - 1] ?? 0) + b2 * (x[i - 2] ?? 0) - a1 * (y[i - 1] ?? 0) - a2 * (y[i - 2] ?? 0)
  return y
}
function coeficientes(tipo, f, q, ganho) {
  const k = Math.tan((Math.PI * f) / TAXA)
  const n = 1 + k / q + k * k
  if (tipo === 'passaAlta') return [1, -2, 1, (2 * (k * k - 1)) / n, (1 - k / q + k * k) / n]
  const v = 10 ** (ganho / 20)
  const vb = v ** 0.4996667741545416
  return [(v + (vb * k) / q + k * k) / n, (2 * (k * k - v)) / n, (v - (vb * k) / q + k * k) / n, (2 * (k * k - 1)) / n, (1 - k / q + k * k) / n]
}
function lufs(x) {
  const y = filtro(filtro(x, coeficientes('prateleira', 1681.974450955533, 0.7071752369554196, 3.999843853973347)), coeficientes('passaAlta', 38.13547087602444, 0.5003270373238773))
  return -0.691 + 10 * Math.log10(y.reduce((s, v) => s + v * v, 0) / y.length)
}
function wav(x) {
  const b = Buffer.alloc(44 + x.length * 2)
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(TAXA, 24); b.writeUInt32LE(TAXA * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40)
  x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2))
  return b
}

const vao = new Float32Array(TAXA * 0.45)
const tudo = []
const linhas = []
let ruim = false
Object.entries(SONS).forEach(([nome, som], i) => {
  const x = typeof som === 'function' ? som() : som
  const pico = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
  const [entra, sai] = [Math.abs(x[0]), Math.abs(x.at(-1))]
  const defeito = pico > PICO ? 'pico alto' : entra > DEGRAU ? 'estala no começo' : sai > DEGRAU ? 'cortado no fim' : ''
  if (defeito) ruim = true
  process.stdout.write(`${nome.padEnd(9)} ${(x.length / TAXA).toFixed(2)} s  ${lufs(x).toFixed(1)} LUFS  pico ${pico.toFixed(2)}  ${defeito || 'ok'}\n`)
  const y = 40 + i * 74
  let d = ''
  for (let c = 0; c < 700; c++) { const p = x.subarray(Math.floor((c / 700) * TAXA * 0.9), Math.floor(((c + 1) / 700) * TAXA * 0.9)); const a = p.reduce((m, v) => Math.max(m, Math.abs(v)), 0); d += `M${170 + c} ${y - a * 32}V${y + a * 32}` }
  linhas.push(`<text x="14" y="${y + 6}" fill="#eceae4">${nome}</text><path d="${d}" stroke="#e0a44a" stroke-width="1.2"/>`)
  tudo.push(x, vao)
})
const junto = new Float32Array(tudo.reduce((s, x) => s + x.length, 0))
let em = 0
for (const x of tudo) { junto.set(x, em); em += x.length }
fs.writeFileSync(path.join(PASTA, 'sons.wav'), wav(junto))
const alto = 40 + linhas.length * 74
daRaiz('sharp')(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${alto}" font-family="Segoe UI" font-size="18"><rect width="100%" height="100%" fill="#120f0b"/>${linhas.join('')}<text x="170" y="${alto - 12}" fill="#a9a7a0">0 s</text><text x="840" y="${alto - 12}" fill="#a9a7a0">0,9 s</text></svg>`)).jpeg({ quality: 88 }).toFile(path.join(PASTA, 'sons.jpg'))
process.exitCode = ruim ? 1 : 0
