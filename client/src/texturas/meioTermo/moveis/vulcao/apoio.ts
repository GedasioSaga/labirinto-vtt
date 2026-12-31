/**
 * O QUE AS PEÇAS DO VULCÃO TÊM EM COMUM (30/12/2026): a lava em placas de crosta com o fogo por baixo, a brasa que aparece na junta da
 * pedra, a poça com a beira de pedra e a cinza que se junta no pé das coisas. Na obra em fatias de `../apoioDaLoja.ts`: px de 56 por casa,
 * a origem no meio da peça e o y para baixo. A rocha é a de `../apoioDoSubsolo.ts`.
 *
 * A lava nunca é uma faixa lisa: são placas escuras, cada uma com o lombo dela, e o claro só aparece nas rachas, mais larga onde é mais
 * quente. Desligada na ficha (`apagada`), a mesma peça sai com a crosta fechada e fria.
 */
import { hash, limitar01, misturar, passoSuave, type Rgb } from '../../../ruido'
import type { EscadaDaPedra } from '../../../../carimbos/pintados/_pedrasSoltas'
import { LUZ_X, LUZ_Y } from '../../../../carimbos/pintados/_folha'
import type { Obra, Pincel } from '../apoioDaLoja'
import { puxar } from '../apoioDaTransmissao'
import { porRocha, tonsDaPedra, type PorCimaDaRocha } from '../apoioDoSubsolo'
import type { ContextoDoMovel } from '../contexto'
import type { Forma } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import { naTela } from '../pilhaDeFatias'

export const LAVA_FUNDA: Rgb = [0x86, 0x28, 0x18]
export const LAVA_VIVA: Rgb = [0xe0, 0x66, 0x26]
export const LAVA_CLARA: Rgb = [0xff, 0xcc, 0x6e]
const CROSTA: Rgb = [0x33, 0x2a, 0x2b]
const CROSTA_CLARA: Rgb = [0x5e, 0x50, 0x4e]
export const JUNTA_FRIA: Rgb = [0x1e, 0x1a, 0x1c]
export const CINZA: Rgb = [0x74, 0x6e, 0x6d]
export const CINZA_CLARA: Rgb = [0x9a, 0x92, 0x8d]
export const CARVAO_DE_MADEIRA: Rgb = [0x3a, 0x34, 0x34]

/** Quanto do basalto entra na pedra do mestre: a cor dele ainda aparece, e a peça não fica clara ao lado da lava. */
const PUXA_PARA_O_BASALTO = 0.42
const BASALTO: EscadaDaPedra = [[0x1f, 0x1b, 0x1e], [0x36, 0x30, 0x34], [0x52, 0x49, 0x4e], [0x70, 0x66, 0x69], [0x93, 0x88, 0x88]]

/** A escada da pedra do mestre, puxada para o basalto. */
export function pedraDoVulcao(m: MaterialDaPeca, quanto = PUXA_PARA_O_BASALTO): EscadaDaPedra {
  const tons = tonsDaPedra(m)
  const tom = (i: number): Rgb => misturar(tons[i], BASALTO[i], quanto)
  return [tom(0), tom(1), tom(2), tom(3), tom(4)]
}

/** A lava está acesa nesta pintura? */
export const acesaEm = ({ apagada }: ContextoDoMovel): boolean => apagada !== true

/**
 * Põe em `s` o fogo na força `g` (0 = nada, 1 = o miolo da racha): o vinho na beira, o laranja no meio e o amarelo só no mais quente. Fria, a
 * racha é só um vão escuro.
 */
export function pintarFogo(s: Float32Array, g: number, quente: number, acesa: boolean): void {
  if (g <= 0) return
  if (!acesa) {
    puxar(s, JUNTA_FRIA, passoSuave(0.1, 0.55, g) * 0.8)
    return
  }
  puxar(s, LAVA_FUNDA, passoSuave(0, 0.24, g) * 0.9)
  puxar(s, LAVA_VIVA, passoSuave(0.18, 0.5, g))
  puxar(s, LAVA_CLARA, passoSuave(0.48, 0.95, g) * (0.3 + 0.7 * quente))
  const luz = passoSuave(0.06, 0.4, g)
  s[3] *= 1 - luz * 0.85
  s[4] = Math.max(s[4], luz * 0.92)
}

interface DaLava {
  /** A distância entre os meios de duas placas, em px. */
  readonly passo: number
  readonly n: number
  /** Quão quente é o ponto, de 0 (a crosta quase fechada) a 1 (derretida). */
  readonly calor: (x: number, y: number) => number
  readonly acesa: boolean
  /** O quarto de volta da peça: a luz fica no canto certo da tela. */
  readonly q: number
  /** As placas esticadas no rumo x: a lava que corre. */
  readonly estica?: number
}

/** A lava em placas: a crosta escura com lombo e as rachas acesas entre elas. */
export function lavaEmPlacas({ passo, n, calor, acesa, q, estica = 1 }: DaLava): Pincel {
  return (x, y, s) => {
    const u = (x / estica + ruido(x * 0.045 + n, y * 0.06) * passo * 1.1) / passo
    const v = (y + ruido(x * 0.06, y * 0.045 + n) * passo * 1.1) / passo
    const [ci, cj] = [Math.floor(u), Math.floor(v)]
    let perto = Infinity
    let segundo = Infinity
    let dx = 0
    let dy = 0
    let qual = 0
    for (let j = cj - 1; j <= cj + 1; j += 1) {
      for (let i = ci - 1; i <= ci + 1; i += 1) {
        const px = i + 0.5 + (hash(i, j, 6100 + n) - 0.5) * 0.8 - u
        const py = j + 0.5 + (hash(i, j, 6200 + n) - 0.5) * 0.8 - v
        const d = px * px + py * py
        if (d < perto) {
          segundo = perto
          perto = d
          dx = -px
          dy = -py
          qual = hash(i, j, 6300 + n)
        } else if (d < segundo) segundo = d
      }
    }
    const racha = ((Math.sqrt(segundo) - Math.sqrt(perto)) / 2) * passo
    // Fria, a crosta fechou: sobra só o risco da junta.
    const quente = limitar01(calor(x, y) + (qual - 0.5) * 0.3 + ruido(x * 0.09 + n, y * 0.09) * 0.36) * (acesa ? 1 : 0.4)
    // Cada placa tem o tom e o lombo dela, com a luz de cima à esquerda da tela.
    puxar(s, misturar(CROSTA, CROSTA_CLARA, limitar01(0.3 + (qual - 0.5) * 0.7 + ruido(x * 0.32, y * 0.32 + n) * 0.7)), 1)
    const [nx, ny] = naTela(dx, dy, q)
    s[3] = (nx * LUZ_X + ny * LUZ_Y) * 0.62 + ruido(x * 0.7, y * 0.7) * 0.1
    const larga = 0.7 + passo * 0.36 * quente * quente
    pintarFogo(s, 1 - racha / (larga * 1.5), quente, acesa)
    // A crosta encostada na racha já esquenta.
    if (acesa) puxar(s, LAVA_FUNDA, 0.5 * quente * limitar01(1 - racha / (larga * 4)))
  }
}

/** A brasa nas rachas de uma rocha em pé: mais no pé que no alto. `quanto` = 0 a 1. */
export function brasaNaRocha(n: number, quanto: number, acesa: boolean): PorCimaDaRocha {
  return (x, y, s, sobe) => {
    const veio = Math.abs(ruido(x * 0.075 + n, y * 0.075) + ruido(x * 0.19, y * 0.19 + n) * 0.42)
    const larga = 0.036 + 0.075 * quanto * (1.15 - sobe * 0.7)
    pintarFogo(s, (1 - veio / larga) * Math.min(1, quanto * 1.6), 0.5 + quanto * 0.4, acesa)
  }
}

/** Uma poça de lava com a beira de pedra: a rocha baixa em volta e, dentro dela, as placas. `dentro` é a forma do líquido. */
export function porPoca(o: Obra, q: number, fora: Forma, dentro: Forma, escada: EscadaDaPedra, { passo, n, calor, acesa }: Omit<DaLava, 'q'>): void {
  porRocha(o, q, {
    forma: fora, alto: 7, saia: 7, escada, semente: n, miudo: 2.4, forca: 0.9, sombra: 0.2,
    // O clarão da lava na pedra de dentro da beira.
    porCima: (x, y, s) => { if (acesa) puxar(s, LAVA_VIVA, 0.55 * passoSuave(9, 0, dentro.d(x, y))) },
  })
  const placas = lavaEmPlacas({ passo, n, calor, acesa, q })
  o.chapa(dentro, 6.6, CROSTA, n + 1, {
    camada: 2, contorno: 0.5, bisel: 0,
    pincel: (x, y, s, z, topo) => {
      placas(x, y, s, z, topo)
      // A beira de pedra faz sombra no líquido, do lado de cima e da esquerda.
      const [sx, sy] = naTela(1, 0, -q)
      const [tx, ty] = naTela(0, 1, -q)
      const sombra = passoSuave(-3.4, 1, dentro.d(x - 2.6 * sx - 3 * tx, y - 2.6 * sy - 3 * ty))
      s[3] -= sombra * 0.3
      s[4] *= 1 - sombra * 0.35
    },
  })
}

/** A cinza que se juntou: um monte baixo e fofo, sem contorno, que some na beira. */
export function porCinza(o: Obra, q: number, forma: Forma, n: number, { z = 0.3, camada = 1, alfa = 0.92, tom = 0 }: { z?: number; camada?: number; alfa?: number; tom?: number } = {}): void {
  o.chapa(forma, z, CINZA, n, {
    camada, contorno: 0, bisel: 0,
    pincel: (x, y, s) => {
      const beira = passoSuave(1.5, -9, forma.d(x, y) + ruido(x * 0.08 + n, y * 0.08) * 7)
      s[5] = alfa * beira
      if (s[5] <= 0) return
      const onda = ruido(x * 0.04 + n, y * 0.05) + ruido(x * 0.1, y * 0.1 + n) * 0.4
      puxar(s, CINZA_CLARA, limitar01(0.5 + onda * 0.6 + tom))
      // O volume do monte: a beira do lado da luz clareia, a outra fica na sombra; por cima, só um ondulado fraco e o grão.
      const gx = forma.d(x + 3, y) - forma.d(x - 3, y)
      const gy = forma.d(x, y + 3) - forma.d(x, y - 3)
      const [nx, ny] = naTela(gx, gy, q)
      s[3] += (nx * LUZ_X + ny * LUZ_Y) * 0.026 * passoSuave(-22, -2, forma.d(x, y)) + ruido(x * 0.055 + n, y * 0.07) * 0.16 + ruido(x * 0.7, y * 0.7) * 0.09
    },
  })
}

/** A parede de pedra lavrada vista de cima: blocos de `largo` px em fiadas de `alto` px, cada um com o tom dele e a junta escura. */
export const fiadas = (alto: number, largo: number, n: number): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const linha = Math.floor(y / alto)
  const daLinha = y - linha * alto
  const u = x + (linha % 2 === 0 ? 0 : largo / 2) + (hash(linha, 0, 6400 + n) - 0.5) * 5
  const bloco = Math.floor(u / largo)
  const naJunta = Math.min(daLinha, alto - daLinha, u - bloco * largo, (bloco + 1) * largo - u)
  s[3] += (hash(bloco, linha, 6410 + n) - 0.5) * 0.2 + ruido(x * 0.3 + n, y * 0.3) * 0.16
  if (naJunta < 1.5) s[3] -= 0.34 * (1 - naJunta / 1.5)
}
