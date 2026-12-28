/**
 * AS RUAS DE UMA CIDADE, conta pura: um plano direito, de (u, v), entortado de leve para virar o mapa. No plano direito uma avenida
 * corta o mundo ao meio e o resto se parte em cortes sucessivos, sempre o lado maior e quase nunca no meio: saem ruas largas e
 * estreitas, esquinas em T e nenhum quarteirão igual ao outro. No mapa as ruas fazem curva, porque o plano está entortado.
 *
 * As medidas são em casas contadas do MEIO do mapa, e a raiz dos cortes é sempre a mesma: a cidade não muda com o tamanho do mapa, e um
 * mapa pequeno mostra o miolo da grande. Quem desenha é `cidade.ts`.
 */
import { suave } from '../pincel'
import { ruido, sorte, type Caixa } from './plano'

const { abs, floor, hypot, max, min } = Math

const RAIZ = 4096
const MEIA_AVENIDA = 2.6
/** Da beira da rua até onde a casa pode começar. */
export const CALCADA = 0.75
/** Quanto uma casa do plano pode sair do lugar no mapa: a sobra de quem procura quarteirões por uma caixa do mapa. */
export const TORCE_ATE = 18

/** O deslocamento macio: nada no meio do mapa, onde fica o veículo, e inteiro a 70 casas dele. */
function desvio(a: number, b: number): readonly [number, number] {
  const quanto = suave(8, 70, hypot(a, b))
  if (quanto === 0) return [0, 0]
  const em = (s: number): number => (12 * (ruido(a / 70 + 5.3, b / 70 + s, 800) - 0.5) + 24 * (ruido(a / 170 + s, b / 170 + 2.1, 801) - 0.5)) * quanto
  return [em(11.7), em(47.2)]
}

/** Do mapa para o plano direito. */
export function entortar(a: number, b: number): readonly [number, number] {
  const [x, y] = desvio(a, b)
  return [a + x, b + y]
}

/** Do plano direito para o mapa, chegando perto a cada volta. */
export function voltar(u: number, v: number): readonly [number, number] {
  let [a, b] = [u, v]
  for (let i = 0; i < 8; i += 1) {
    const [x, y] = desvio(a, b)
    a = u - x
    b = v - y
  }
  return [a, b]
}

export interface Quarteirao {
  /** Sempre o mesmo para o mesmo quarteirão, em qualquer mapa. */
  readonly semente: number
  /** De beira de rua a beira de rua. */
  readonly u0: number
  readonly v0: number
  readonly u1: number
  readonly v1: number
  /** Meia largura da rua de cada lado: esquerda, em cima, direita, embaixo. */
  readonly ruas: readonly [number, number, number, number]
}

const meiaDaRua = (cortado: number): number => (cortado > 160 ? 1.9 : cortado > 70 ? 1.5 : cortado > 38 ? 1.05 : 0.8)

/** Os quarteirões que tocam a caixa `z`, em casas do plano direito contadas do meio. */
export function repartir(z: Caixa): readonly Quarteirao[] {
  const saida: Quarteirao[] = []
  const partir = (u0: number, v0: number, u1: number, v1: number, ruas: Quarteirao['ruas'], semente: number): void => {
    if (u1 < z.x || u0 > z.x + z.w || v1 < z.y || v0 > z.y + z.h) return
    const [w, h] = [u1 - u0, v1 - v0]
    const maior = max(w, h)
    const [i, j] = [semente & 4095, floor(semente / 4096) & 4095]
    // Perto do meio os quarteirões são menores.
    if (maior < 17 + 7 * suave(40, 200, hypot((u0 + u1) / 2, (v0 + v1) / 2)) + sorte(i, j, 802) * 11) {
      saida.push({ semente, u0: u0 + ruas[0], v0: v0 + ruas[1], u1: u1 - ruas[2], v1: v1 - ruas[3], ruas })
      return
    }
    const meia = meiaDaRua(maior)
    const onde = 0.38 + sorte(i, j, 803) * 0.24
    const filho = (qual: number): number => (Math.imul(semente ^ (qual * 0x5bd1), 0x01000193) >>> 0) % 16777213
    if (w >= h) {
      const u = u0 + w * onde
      partir(u0, v0, u, v1, [ruas[0], ruas[1], meia, ruas[3]], filho(1))
      partir(u, v0, u1, v1, [meia, ruas[1], ruas[2], ruas[3]], filho(2))
    } else {
      const v = v0 + h * onde
      partir(u0, v0, u1, v, [ruas[0], ruas[1], ruas[2], meia], filho(3))
      partir(u0, v, u1, v1, [ruas[0], meia, ruas[2], ruas[3]], filho(4))
    }
  }
  partir(-RAIZ, -RAIZ, RAIZ, 0, [0, 0, 0, MEIA_AVENIDA], 11)
  partir(-RAIZ, 0, RAIZ, RAIZ, [0, MEIA_AVENIDA, 0, 0], 29)
  return saida
}

/** Uma casa no plano direito: o canto, a largura e a altura. `frente` = o lado da rua, na ordem de `ruas`. */
export interface Casa {
  readonly u: number
  readonly v: number
  readonly w: number
  readonly h: number
  readonly frente: 0 | 1 | 2 | 3
  readonly n: number
}

/** O fundo de uma fileira de casas, e o lado do quarteirão que só comporta uma fileira. */
const FUNDO_DA_CASA = 5
const SO_UMA_FILEIRA = 6.4

/** As casas de um quarteirão: fileiras de frente para a rua, com o quintal no meio, larguras diferentes e uma ou outra falha. */
export function casasDoQuarteirao(q: Quarteirao): readonly Casa[] {
  const saida: Casa[] = []
  const [a0, b0, a1, b1] = [q.u0 + CALCADA, q.v0 + CALCADA, q.u1 - CALCADA, q.v1 - CALCADA]
  const [w, h] = [a1 - a0, b1 - b0]
  if (w < 3 || h < 3) return saida
  const i0 = q.semente % 65521
  /** Uma fileira de `de` a `ate`, ao longo de u (`deitada`) ou de v, a partir da linha da frente e para dentro. */
  const fileira = (de: number, ate: number, fundo: number, frente: Casa['frente']): void => {
    const deitada = frente === 1 || frente === 3
    const larguras: number[] = []
    let soma = 0
    for (let k = 0; soma < ate - de - 1.6 && k < 40; k += 1) {
      const larg = 3.1 + sorte(i0, k + frente * 50, 804) ** 1.3 * 3.6
      larguras.push(larg)
      soma += larg
    }
    const estica = (ate - de) / soma
    let onde = de
    for (const [k, larga] of larguras.entries()) {
      const larg = larga * estica
      const s = (m: number): number => sorte(i0 + k, frente * 50 + k, m)
      const [recuo, vao] = [s(805) * 0.35, 0.08 + (s(806) > 0.8 ? s(807) * 0.8 : 0)]
      const prof = fundo * (0.72 + s(808) * 0.28) - recuo
      const n = k + frente * 50
      if (s(809) > 0.06) {
        const [ini, comp] = [onde + vao, larg - vao * 2]
        if (deitada) saida.push({ u: ini, v: frente === 1 ? b0 + recuo : b1 - recuo - prof, w: comp, h: prof, frente, n })
        else saida.push({ u: frente === 0 ? a0 + recuo : a1 - recuo - prof, v: ini, w: prof, h: comp, frente, n })
      }
      onde += larg
    }
  }
  // Estreito demais para duas fileiras: uma só, de parede a parede.
  const deitado = w >= h
  const curto = min(w, h)
  if (curto < SO_UMA_FILEIRA) {
    if (deitado) fileira(a0, a1, curto, 3)
    else fileira(b0, b1, curto, 2)
    return saida
  }
  // Daí em diante são duas, de costas uma para a outra, e o quintal entre elas cresce com o quarteirão.
  const fundo = min(FUNDO_DA_CASA, (curto - max(0.4, (curto - SO_UMA_FILEIRA) * 0.4)) / 2)
  if (deitado) {
    fileira(a0, a1, fundo, 1)
    fileira(a0, a1, fundo, 3)
    if (h - fundo * 2 > 6.4) { fileira(b0 + fundo + 0.5, b1 - fundo - 0.5, fundo, 0); fileira(b0 + fundo + 0.5, b1 - fundo - 0.5, fundo, 2) }
  } else {
    fileira(b0, b1, fundo, 0)
    fileira(b0, b1, fundo, 2)
    if (w - fundo * 2 > 6.4) { fileira(a0 + fundo + 0.5, a1 - fundo - 0.5, fundo, 1); fileira(a0 + fundo + 0.5, a1 - fundo - 0.5, fundo, 3) }
  }
  return saida
}

/** O quarteirão mais perto de um ponto do plano direito. */
export const quarteiraoPerto = (u: number, v: number, menos?: Quarteirao): Quarteirao => {
  const longe = (q: Quarteirao): number => hypot((q.u0 + q.u1) / 2 - u, (q.v0 + q.v1) / 2 - v)
  return repartir({ x: u - 40, y: v - 40, w: 80, h: 80 }).filter((q) => q.semente !== menos?.semente).reduce((a, b) => (longe(b) < longe(a) ? b : a))
}

/** Quanto do quarteirão já é campo: a cidade rareia longe do meio. */
export const campoEm = (a: number, b: number): number => suave(150, 320, hypot(a, b) + abs(a - b) * 0.1)
