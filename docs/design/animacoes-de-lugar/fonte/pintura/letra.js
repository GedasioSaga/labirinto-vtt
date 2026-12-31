// A LETRA VIRA TEXTURA: a cobertura, a distância até a borda e a marca da linha de baixo. O olhar.py faz a mesma conta com as mesmas medidas.
import { prende } from '../conta/curvas.js'

const LONGE = 1e9
/** Distância ao quadrado numa fila, pela parábola mais baixa em cada ponto: uma passada só, por mais longa que seja a fila. */
function distanciaNaFila(f, n, v, z, d) {
  let k = 0
  v[0] = 0
  z[0] = -LONGE
  z[1] = LONGE
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]) }
    v[++k] = q
    z[k] = s
    z[k + 1] = LONGE
  }
  k = 0
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]] }
}
function distancia(dentro, w, h) {
  const maior = Math.max(w, h)
  const [f, d, z, v] = [new Float64Array(maior), new Float64Array(maior), new Float64Array(maior + 1), new Int32Array(maior)]
  const g = new Float32Array(w * h)
  for (let i = 0; i < g.length; i++) g[i] = dentro(i) ? LONGE : 0
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; distanciaNaFila(f, h, v, z, d); for (let y = 0; y < h; y++) g[y * w + x] = d[y] }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; distanciaNaFila(f, w, v, z, d); for (let x = 0; x < w; x++) g[y * w + x] = Math.sqrt(d[x]) }
  return g
}

const tipo = (l, px) => `${l.estilo ?? 'normal'} ${l.peso ?? 400} ${px}px ${l.fonte}`
/** A letra vem do computador de quem joga; aqui só se espera ela chegar. */
export const fonteDaLetra = (l) => (l && typeof document !== 'undefined' && document.fonts ? document.fonts.load(tipo(l, 40), l.nome).catch(() => {}) : Promise.resolve())

export function escreverLetra(l, telinha) {
  const { w, h } = l
  const tem = l.linha !== ''
  const escrever = (texto, y, alto, largo) => {
    const c = telinha(w, h).getContext('2d', { willReadFrequently: true })
    c.textAlign = 'center'
    c.textBaseline = 'alphabetic'
    let px = alto
    c.font = tipo(l, px)
    const largura = c.measureText(texto).width
    if (largura > largo) { px *= largo / largura; c.font = tipo(l, px) }
    const m = c.measureText(texto)
    const [sobe, desce] = [m.actualBoundingBoxAscent ?? px * 0.7, m.actualBoundingBoxDescent ?? px * 0.2]
    c.fillStyle = '#fff'
    c.fillText(texto, w / 2, y + (sobe - desce) / 2)
    return c.getImageData(0, 0, w, h).data
  }
  const nome = escrever(l.nome, h * (tem ? 0.39 : 0.5), h * (tem ? 0.62 : 0.8) * (l.corpo ?? 1), w * (l.largo ?? 0.88))
  const linha = tem ? escrever(l.linha, h * 0.77, h * 0.2, w * Math.min(0.86, l.largo ?? 0.86)) : null
  const cobre = new Uint8Array(w * h)
  for (let i = 0; i < cobre.length; i++) cobre[i] = Math.max(nome[i * 4 + 3], linha ? linha[i * 4 + 3] : 0)
  const [de, fo] = [distancia((i) => cobre[i] > 127, w, h), distancia((i) => cobre[i] <= 127, w, h)]
  const dados = new Uint8Array(w * h * 4)
  for (let i = 0; i < cobre.length; i++) {
    dados[i * 4] = cobre[i]
    dados[i * 4 + 1] = prende(0.5 + (de[i] - fo[i]) / (2 * l.alcance)) * 255
    dados[i * 4 + 2] = linha ? linha[i * 4 + 3] : 0
    dados[i * 4 + 3] = 255
  }
  return dados
}
