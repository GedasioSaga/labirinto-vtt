/**
 * O PUNHADO de coisa miúda (não é carimbo): onde cada grão, folha ou torrão cai. A coisa miúda é desenhada em punhado,
 * nunca uma por uma: o mestre solta um carimbo e ele já vem espalhado, mais junto num lado e rareando para o outro.
 *
 * O que cai de verdade se junta em NINHOS, com um maior no meio e a miudeza em volta. Espalhado por igual, com o mesmo
 * vão entre todos, o punhado lia como semente plantada.
 */
import { hash } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'

export interface Grao {
  readonly x: number
  readonly y: number
  readonly raio: number
  /** O número dele no sorteio, para a cor, o giro e a forma. */
  readonly numero: number
}

export interface Punhado {
  readonly quantos: number
  readonly semente: number
  readonly raioMenor: number
  readonly raioMaior: number
  /** O vão mínimo entre dois grãos (px); negativo deixa um cair em cima do outro. */
  readonly vao: number
  /** Em quantos ninhos eles se juntam. */
  readonly ninhos: number
  /** Até onde o grão rola do ninho dele (px). */
  readonly alcance: number
  /** Do sorteio (`a` = quão longe do lado cheio, `b` = o lado) para o centro do ninho no quadro. */
  readonly lugar: (a: number, b: number) => Ponto
  /** Ninguém cai além deste raio, a partir do meio do quadro (px). */
  readonly limite: number
}

/** Quantas vezes tenta achar lugar para cada grão antes de desistir dele. */
const TENTATIVAS = 14
/** Quanto pesa o ninho da ponta rala; o do lado cheio pesa 1. */
const PESO_NA_PONTA = 0.22

export function espalharPunhado(o: Punhado): Grao[] {
  const ninhos = Array.from({ length: o.ninhos }, (_, i) => {
    const a = (i + 0.2 + 0.6 * hash(i, 11, o.semente)) / o.ninhos
    const [x, y] = o.lugar(a, hash(i, 12, o.semente))
    return { a, x, y, peso: 1 - (1 - PESO_NA_PONTA) * a }
  })
  const pesoTotal = ninhos.reduce((s, n) => s + n.peso, 0)
  const graos: Grao[] = []
  for (let i = 0; i < o.quantos; i += 1) {
    // O primeiro grão de cada ninho é o maior dele e cai no meio.
    const primeiro = i < ninhos.length
    let fatia = hash(i, 13, o.semente) * pesoTotal
    const ninho = primeiro ? ninhos[i] : (ninhos.find((n) => (fatia -= n.peso) <= 0) ?? ninhos[0])
    for (let t = 0; t < TENTATIVAS; t += 1) {
      const n = i * TENTATIVAS + t
      const rumo = hash(n, 1, o.semente) * Math.PI * 2
      const rolou = primeiro ? 0.25 * hash(n, 2, o.semente) : 0.16 + 0.84 * Math.pow(hash(n, 2, o.semente), 1.25)
      const x = ninho.x + Math.cos(rumo) * rolou * o.alcance
      const y = ninho.y + Math.sin(rumo) * rolou * o.alcance
      const tamanho = primeiro ? 0.62 + 0.38 * hash(n, 3, o.semente) : 0.75 * Math.pow(hash(n, 3, o.semente), 2) * (1 - 0.5 * rolou)
      const raio = o.raioMenor + (o.raioMaior - o.raioMenor) * tamanho * (1 - 0.35 * ninho.a)
      if (Math.hypot(x, y) + raio * 1.3 > o.limite) continue
      if (graos.some((g) => Math.hypot(g.x - x, g.y - y) < g.raio + raio + o.vao)) continue
      graos.push({ x, y, raio, numero: i })
      break
    }
  }
  return graos
}
