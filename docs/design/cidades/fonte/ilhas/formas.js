/**
 * AS FORMAS DE ILHA: a beira em cada rumo, a água de dentro (lagoa, baía) e por onde passa a rua principal. A natural é a
 * que o arquipélago sempre teve; as outras medem a beira pelo rumo verdadeiro, senão a ponte erraria a ilha comprida.
 */
import { comprimento, entre, sorte } from '../contas.js'

const VOLTA = Math.PI * 2
export const FORMAS = [['natural', 'Natural'], ['redonda', 'Redonda'], ['comprida', 'Comprida'], ['recortada', 'Recortada'], ['lua', 'Meia-lua'], ['atol', 'Atol']]
/** Largura de terra que a rua da ilha em anel precisa dos dois lados para ter casas, com a areia. */
const FAIXA_COM_CASAS = 21
/** Daqui para cima cabem casas dos dois lados da rua do anel. */
const FAIXA_LARGA = 23

export const afasta = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))

/** Uma ilha natural: centro, raios e a beira em cada direção, com ondas que não se repetem. */
export function fazerIlha(semente, k, x, y, rx, ry) {
  const q = (v) => sorte(semente, 31, k, v)
  const beira = (a, f = 1, folga = 0) => {
    const onda = 1 + (q(1) - 0.5) * 0.3 * Math.sin(2 * a + q(2) * VOLTA) + (q(3) - 0.5) * 0.24 * Math.sin(3 * a + q(4) * VOLTA) + (q(5) - 0.5) * 0.16 * Math.sin(5 * a + q(6) * VOLTA)
    return [x + Math.cos(a) * (rx * onda * f + folga), y + Math.sin(a) * (ry * onda * f + folga)]
  }
  const r = Math.min(rx, ry)
  return { k, x, y, r, forma: 'natural', giro: 0, beira, contorno: (n, f, folga) => Array.from({ length: n }, (_, i) => beira((i / n) * VOLTA, f, folga)), largo: () => r, porta: (a) => a, meio: () => [x, y], aguas: [], espinha: null, miolo: [x, y], oca: false }
}

/** A beira de cada forma, em quadrados do centro, no rumo `t` contado do giro da ilha; `dentro` é a beira da água do meio. */
const DESENHOS = {
  redonda: (r, q) => ({ fora: (t) => r * (1 + 0.035 * Math.sin(3 * t + q(1) * VOLTA) + 0.02 * Math.sin(5 * t + q(2) * VOLTA)) }),
  comprida: (r, q) => {
    const [a, b] = [r * (1.5 + q(1) * 0.14), r * (0.66 + q(2) * 0.08)]
    return { comprida: a, fora: (t) => ((a * b) / Math.sqrt((b * Math.cos(t)) ** 2 + (a * Math.sin(t)) ** 2)) * (1 + 0.05 * Math.sin(3 * t + q(3) * VOLTA) + 0.03 * Math.sin(5 * t + q(4) * VOLTA)) }
  },
  recortada: (r, q) => {
    const n = 4 + Math.floor(q(1) * 3)
    const baias = Array.from({ length: n }, (_, k) => [((k + 0.25 + q(10 + k) * 0.5) / n) * VOLTA, 0.2 + q(20 + k) * 0.2, 0.17 + q(30 + k) * 0.13])
    return { fora: (t) => r * 1.13 * (1 + 0.07 * Math.sin(2 * t + q(2) * VOLTA)) * (1 - Math.max(...baias.map(([a, funda, larga]) => funda * Math.exp(-((afasta(t, a) / larga) ** 2))))) }
  },
  lua: (r, q) => {
    const R = r * 1.14
    const [c, baia] = [R * 0.52, R * 0.63]
    return { dentro: (t) => c * Math.cos(t) + Math.sqrt(baia * baia - (c * Math.sin(t)) ** 2), agua: { c, baia }, fora: (t) => R * (1 + 0.03 * Math.sin(3 * t + q(1) * VOLTA) + 0.02 * Math.sin(5 * t + q(2) * VOLTA)) }
  },
  atol: (r, q) => {
    const R = r * 1.16
    const lagoa = R * entre(1 - FAIXA_COM_CASAS / R, 0.3, 0.6)
    const volta = (t) => 1 + 0.05 * Math.sin(2 * t + q(1) * VOLTA) + 0.03 * Math.sin(3 * t + q(2) * VOLTA)
    return { dentro: (t) => lagoa * volta(t), canal: Math.max(2.2, r * 0.07), fora: (t) => R * volta(t) }
  },
}

/** Uma ilha de qualquer forma, com a mesma boca da natural. `giro` é o rumo da ponta, da baía ou do canal. */
export function ilhaDaForma({ forma, semente, k, x, y, rx, ry = rx, giro = sorte(semente, 39, k, 0) * VOLTA }) {
  if (!DESENHOS[forma]) return fazerIlha(semente, k, x, y, rx, ry)
  const q = (v) => sorte(semente, 39, k, v)
  const r = (rx + ry) / 2
  const { fora, dentro = null, comprida, agua, canal } = DESENHOS[forma](r, q)
  const em = (a, d) => [x + Math.cos(a) * d, y + Math.sin(a) * d]
  const beira = (a, f = 1, folga = 0) => em(a, fora(a - giro) * f + folga)
  const terra = (a) => fora(a - giro) - (dentro ? Math.max(0, dentro(a - giro)) : 0)
  const oca = dentro !== null
  /** Na ilha em anel, até onde a terra é larga o bastante a partir do lado cheio, que fica de costas para a água. */
  let abre = Math.PI
  if (oca) {
    const menor = canal ? 0 : Math.min(9, terra(giro + Math.PI) * 0.45)
    const livre = canal ? Math.PI - Math.asin(Math.min(0.9, (canal + 5) / (r * 0.85))) : Math.PI
    abre = 0
    while (abre < livre && terra(giro + Math.PI + abre) > menor && terra(giro + Math.PI - abre) > menor) abre += 0.05
  }
  const cheio = giro + Math.PI
  const porta = (a) => (afasta(a, cheio) <= abre ? a : cheio + Math.sign(Math.sin(a - cheio) || 1) * abre)
  // Em terra estreita a rua corre junto da água de dentro: sobra uma fila de casas do lado de fora.
  const meio = (a) => (oca ? em(a, dentro(a - giro) + terra(a) * (terra(a) < FAIXA_LARGA ? 0.27 : 0.5)) : [x, y])
  const aguas = []
  if (agua) {
    const [cx, cy] = em(giro, agua.c)
    aguas.push({ jeito: 'contorno', p: Array.from({ length: 22 }, (_, i) => [cx + Math.cos((i / 22) * VOLTA) * agua.baia, cy + Math.sin((i / 22) * VOLTA) * agua.baia]) })
  }
  if (canal) {
    aguas.push({ jeito: 'contorno', p: Array.from({ length: 20 }, (_, i) => em((i / 20) * VOLTA, dentro((i / 20) * VOLTA - giro))) })
    aguas.push({ jeito: 'pincel', tamanho: canal * 2, p: [em(giro, dentro(0) * 0.6), em(giro, (dentro(0) + fora(0)) / 2), em(giro, fora(0) + canal)] })
  }
  let espinha = null
  if (oca) {
    const n = Math.max(4, Math.round((2 * abre * r) / 9))
    espinha = Array.from({ length: n + 1 }, (_, i) => meio(cheio - abre * 0.93 + (2 * abre * 0.93 * i) / n))
  } else if (comprida) espinha = [-0.74, -0.38, 0, 0.38, 0.74].map((f, i) => {
    const [u, v] = em(giro, comprida * f)
    const torce = (q(40 + i) - 0.5) * r * 0.16
    return [u - Math.sin(giro) * torce, v + Math.cos(giro) * torce]
  })
  const contorno = (n, f, folga) => {
    const pontos = Math.max(n, oca || forma === 'recortada' ? 34 : 22)
    return Array.from({ length: pontos }, (_, i) => beira((i / pontos) * VOLTA, f, folga))
  }
  return { k, x, y, r, forma, giro, beira, contorno, largo: (a) => fora(a - giro), porta, meio, aguas, espinha, miolo: oca ? meio(cheio) : [x, y], oca, cheio, abre, dentro: (a, folga = 0) => em(a, dentro(a - giro) + folga), terra }
}

/** O ponto mais longe do centro: por ele se sabe se outra ilha está perto o bastante para medir de verdade. */
export function alcanceDaIlha(ilha) {
  return Math.max(...ilha.contorno(24, 1).map(([x, y]) => comprimento(x - ilha.x, y - ilha.y)))
}
