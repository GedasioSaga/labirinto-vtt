/**
 * O MANTO DE NEVE do desabamento de pedra (`../pedraDesabada.ts`), visto de cima: uma neve só na crista, que passa de uma
 * pedra para a outra e enche os vãos, com a beira em línguas. A receita é a do rochedo com neve
 * (`carimbos/pintados/_pedrasComNeve.ts`), com o monte inteiro no lugar da pedra.
 *
 * A neve não para na face a prumo: ali a pedra escura fica à mostra, e é isso que diz que embaixo há um monte de pedras,
 * e não um lençol. Uma almofada de neve em cada pedra, como era antes, lia como azulejo.
 */
import { fazerNeve, pincelada, type Neve } from '../../../../carimbos/pintados/_pedrasComNeve'
import { LUZ_X, LUZ_Y } from '../../../../carimbos/pintados/_folha'
import type { Caixa, Forma } from '../formas'
import type { Face } from '../pedraPartida'

/** Uma pedra do monte, como a neve a vê: na tela, da de baixo para a de cima. */
export interface PedraDebaixoDaNeve {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly forma: Forma
  readonly faces: readonly Face[]
}

export interface PedidoDoManto {
  /** O monte, na tela: a altura (1 na crista) e quantos px o ponto está fora do monte encolhido a `parte`. */
  readonly alto: (x: number, y: number) => number
  readonly fora: (parte: number, x: number, y: number) => number
  readonly caixa: Caixa
  readonly pedras: readonly PedraDebaixoDaNeve[]
}

/** O passo da malha, em px, e o tamanho de monte a partir do qual ele cresce. */
const PASSO = 1.5
const LADO_DO_PASSO = 170
/** Até que parte do monte, a partir da crista, a neve chega. */
const PARTE_COBERTA = 0.72
/** Pedra menor que isto (px) some inteira embaixo da neve; a maior mostra a face que está na sombra. */
const RAIO_QUE_APARECE = 13
/** O tom (-1 a 1) abaixo do qual a face está na sombra. */
const NA_SOMBRA = 0.14
/**
 * Até quantos px abaixo da quina a face na sombra fica nua. Dali para o pé a neve da pedra vizinha encosta nela de novo:
 * nua inteira, a face da pedra maior rachava o manto em duas pernas.
 */
const DESCE_NUA = 13
/**
 * O relevo que a neve veste, de 0 a 1 (`fazerNeve` chama de tampo o que passa de 0,9): a pedra faz calombo, e a face nua
 * é um degrau para baixo, em que a neve não assenta.
 */
const CHAO_DA_NEVE = 0.92
const CALOMBO = 0.08
const FACE_NUA = 0.87
/** A altura da maior pedra, em px, e quantos px o relevo inteiro vale na luz da neve. */
const PEDRA_MAIS_ALTA = 19
const RELEVO = 44
const GRAU = Math.PI / 180
const CAMPOS = 4
const ALTO = 2

/** Tira o serrilhado do relevo: a média de cada ponto com os oito vizinhos. */
function amaciar(campo: Float32Array, W: number, H: number): Float32Array {
  const liso = campo.slice()
  for (let j = 1; j < H - 1; j += 1) for (let i = 1; i < W - 1; i += 1) {
    let soma = 0
    for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) soma += campo[(j + b) * W + i + a]
    liso[j * W + i] = soma / 9
  }
  return liso
}

export function mantoDeNeve({ alto, fora, caixa: [x0, y0, x1, y1], pedras }: PedidoDoManto): Neve {
  const passo = PASSO * Math.max(1, Math.max(x1 - x0, y1 - y0) / LADO_DO_PASSO)
  const W = Math.ceil((x1 - x0) / passo) + 1
  const H = Math.ceil((y1 - y0) / passo) + 1
  const relevo = new Float32Array(W * H).fill(CHAO_DA_NEVE)
  for (const p of pedras) {
    const [a0, b0, a1, b1] = p.forma.b
    for (let j = Math.max(0, Math.floor((b0 - y0) / passo)); j < Math.min(H, (b1 - y0) / passo); j += 1) {
      for (let i = Math.max(0, Math.floor((a0 - x0) / passo)); i < Math.min(W, (a1 - x0) / passo); i += 1) {
        const [x, y] = [x0 + i * passo, y0 + j * passo]
        if (p.forma.d(x, y) > 0) continue
        let naSombra = Infinity
        let naLuz = Infinity
        for (const f of p.faces) {
          const aqui = f.c + f.gx * (x - p.x) + f.gy * (y - p.y)
          if (f.tom < NA_SOMBRA) naSombra = Math.min(naSombra, aqui)
          else naLuz = Math.min(naLuz, aqui)
        }
        const desce = naLuz - naSombra
        const nua = p.raio > RAIO_QUE_APARECE && desce > 0 && desce < DESCE_NUA
        relevo[j * W + i] = nua ? FACE_NUA : CHAO_DA_NEVE + CALOMBO * Math.min(1, Math.max(0, Math.min(naLuz, naSombra) / PEDRA_MAIS_ALTA))
      }
    }
  }
  const macio = amaciar(relevo, W, H)
  const pinta = new Float32Array(W * H * CAMPOS)
  const longe = new Float32Array(W * H)
  for (let j = 0, o = 0; j < H; j += 1) for (let i = 0; i < W; i += 1, o += 1) {
    longe[o] = fora(1, x0 + i * passo, y0 + j * passo)
    pinta[o * CAMPOS + ALTO] = macio[o]
  }
  const rumo = -50 * GRAU
  const lobos = pincelada(rumo, 48, 30, 41)
  const rasgo = pincelada(rumo, 22, 11, 63)
  const recorte = pincelada(rumo, 60, 20, 87)
  const onda = pincelada(rumo, 74, 30, 105)
  const meio = Math.min(x1 - x0, y1 - y0) / 2
  return fazerNeve({
    // A neve só lê a malha: o resto da pedra não existe, porque aqui quem está embaixo é o monte inteiro.
    pedra: { malha: { x0, y0, passo, W, H, longe, pinta }, forma: { b: [x0, y0, x1, y1], d: (x, y) => fora(1, x, y) }, pedra: { x: 0, y: 0, cantos: [], giro: 0, alto: 1, saia: 0, redondo: 0, macio: 0, pende: [0, 0], treme: 0, numero: 0 } },
    folga: 0,
    rolo: 6,
    roloDoPe: 3,
    estufa: [26, 3.2],
    daPedra: RELEVO,
    ilha: 60,
    furo: 26,
    onda: (x, y) => onda(x, y) * 6,
    recorte: (x, y, dentro) => dentro - 17 + recorte(x, y) * 26,
    sombra: 0,
    redonda: 1.6,
    capa: (x, y, quina) => {
      // Do lado da luz a neve desce um pouco mais: é onde ela se amontoa.
      const naLuz = Math.max(0, (x * LUZ_X + y * LUZ_Y) / meio)
      const doMonte = -fora(PARTE_COBERTA, x, y) + naLuz * 5 + lobos(x, y) * 11 + rasgo(x, y) * 11
      return Math.min(doMonte, quina + 1.6 + rasgo(x, y) * 5 + Math.max(0, alto(x, y) - 0.8) * 8)
    },
    pe: () => -99,
  })
}
