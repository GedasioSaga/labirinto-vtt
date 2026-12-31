/** O QUE FICA FORA DOS MUROS: a favela encostada nos portões, a vila do outro lado da ponte, as aldeias e a estrada de cada uma. */
import { amostrar, comprimento } from '../contas.js'
import { linhaDaRua } from '../ruas.js'
import { recortar } from './contorno.js'
import { emRoda, espalhar } from './tracados.js'

const VOLTA = Math.PI * 2
/** O caminho de terra das aldeias e da favela. */
const [ESTRADA, VIELA] = [{ largura: 2.4, chao: 'terra-batida' }, { largura: 1.8, chao: 'terra-batida' }]

const roda = (x, y, r, onda, n = 15) => Array.from({ length: n }, (_, k) => {
  const a = (k / n) * VOLTA
  return [x + Math.cos(a) * r * onda(a, k), y + Math.sin(a) * r * onda(a, k)]
})

/**
 * `dentro(x, y)`: quanto o ponto está dentro da cidade; `seco`: quanto falta até a água; `vias`: as ruas que já nasceram.
 * Devolve os lotes de casas, já recortados, com a cara de cada um.
 */
export function arredores({ plano, jeito, q, h, dentro, seco, vias, ruas }) {
  const { L, A } = plano
  const lotes = []
  const naBorda = (x, y) => Math.min(x, y, L - x, A - y)
  const livre = (x, y) => Math.min(-dentro(x, y), seco(x, y))
  const guardar = (p, cara) => { for (const v of recortar(p, (x, y) => Math.min(-dentro(x, y) - 5.5, seco(x, y) - 5, naBorda(x, y) - 2))) lotes.push({ p: v, cara }) }

  for (const [k, v] of plano.vilas.entries()) {
    const f = (x, y) => Math.min(v.r - comprimento(x - v.x, y - v.y), seco(x, y) - 6, naBorda(x, y) - 3)
    const traca = emRoda({ x: v.x, y: v.y, de: 12, ate: v.r - 5, q: (i) => q(i + 900), angulos: [0, 1, 2, 3, 4].map((i) => v.rumo + (i / 5) * VOLTA), passo: 24 })
    for (const { avenida: _avenida, sai: _sai, p, ...rua } of traca.ruas) vias.por(p, rua, { corte: f })
    guardar(roda(v.x, v.y, v.r + 7, (a) => 1 + 0.06 * Math.sin(a * 3 + q(910 + k) * 9)), { paleta: 'barro', aperto: 1, torto: 0.4, tamanho: 0.1 })
  }

  // ---------------------------------------------------- a favela
  const fora = ruas().flatMap((r) => amostrar(linhaDaRua(r), 6)).filter(([x, y]) => naBorda(x, y) > 26 && livre(x, y) > 23 && dentro(x, y) > -44)
  for (const [k, [x, y]] of espalhar(fora, jeito.favela ?? 0, () => true).entries()) {
    const r = 25 + h(920 + k) * 8
    const giro = q(925 + k) * VOLTA
    const f = (px, py) => Math.min(r - comprimento(px - x, py - y), livre(px, py) - 7, naBorda(px, py) - 3)
    for (let i = 0; i < 5; i += 1) {
      const a = giro + (i / 5) * VOLTA + q(930 + k * 7 + i) * 0.5
      const torce = q(940 + k * 7 + i) * 1.3
      vias.por([[x, y], [x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4], [x + Math.cos(a + torce) * r * 0.95, y + Math.sin(a + torce) * r * 0.95]], VIELA, { corte: f })
    }
    vias.por([...roda(x, y, r * 0.6, (a, i) => 1 + q(950 + k * 17 + i) * 0.4), [x + r * 0.6, y]], VIELA, { corte: f })
    guardar(roda(x, y, r + 5, (a, i) => 1 + q(960 + k * 17 + i) * 0.35), { paleta: k % 2 ? 'palha' : 'barro', aperto: 1, torto: 1, tamanho: 0, becos: 0.9 })
  }

  // ---------------------------------------------------- as aldeias
  const passo = 13
  const comFolga = (folga, moldura) => {
    const campo = []
    for (let y = moldura; y < A - moldura; y += passo) for (let x = moldura; x < L - moldura; x += passo) if (livre(x, y) > folga) campo.push([x + q(x + y) * 8, y + q(x - y) * 8])
    return campo
  }
  // Na península sobra pouco chão fora dos muros: a aldeia chega mais perto deles.
  const longe = comFolga(38, 24)
  const campo = longe.length ? longe : comFolga(22, 15)
  const jaPostos = [...plano.vilas.map((v) => [v.x, v.y])]
  for (const [k, [x, y]] of espalhar(campo, jeito.aldeias ?? plano.aldeias ?? 3, () => true, jaPostos).entries()) {
    const caminho = estradaAte(x, y, k)
    if (!caminho || !vias.por(caminho, ESTRADA, { inteira: true })) continue
    const rumo = Math.atan2(caminho[1][1] - y, caminho[1][0] - x) + Math.PI / 2
    const r = 13 + h(970 + k) * 5
    vias.por([[x - Math.cos(rumo) * r, y - Math.sin(rumo) * r], [x, y], [x + Math.cos(rumo + 0.3) * r, y + Math.sin(rumo + 0.3) * r]], VIELA, { inteira: true })
    guardar(roda(x, y, r + 3, (a, i) => 1 + q(980 + k * 17 + i) * 0.3), { paleta: ['palha', 'barro', 'vinho', 'palha', 'musgo'][k % 5], aperto: 0.62, torto: 0.8, tamanho: 0.15 })
  }
  return lotes

  /** Da aldeia até a rua de fora mais perto, sem entrar na cidade nem na água; sem nenhuma à mão, até a beira do mapa. */
  function estradaAte(x, y, k) {
    const limpo = (a, b) => amostrar([a, b], 4).slice(1, -1).every(([px, py]) => livre(px, py) > 7)
    const nasRuas = ruas().flatMap((r) => (r.feitio || r.praca !== undefined ? [] : amostrar(linhaDaRua(r), 6))).filter(([px, py]) => livre(px, py) > 7)
    const naMoldura = [[x, -3], [x, A + 3], [-3, y], [L + 3, y]]
    const perto = (lista) => lista.map((p) => ({ p, d: comprimento(p[0] - x, p[1] - y) })).sort((a, b) => a.d - b.d).find(({ p, d }) => d > 12 && limpo([x, y], p))
    const alvo = perto(nasRuas) || perto(naMoldura)
    if (!alvo) return null
    const [bx, by] = alvo.p
    const desvio = q(990 + k) * alvo.d * 0.25
    const meio = [(x + bx) / 2 - ((by - y) / alvo.d) * desvio, (y + by) / 2 + ((bx - x) / alvo.d) * desvio]
    return limpo([x, y], meio) && limpo(meio, alvo.p) ? [[x, y], meio, alvo.p] : [[x, y], [(x + bx) / 2, (y + by) / 2], alvo.p]
  }
}
