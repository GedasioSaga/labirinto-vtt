/**
 * A PEDRA PARTIDA vista de cima (não é móvel): o caco, o bloco cortado e a laje, para o desabamento (`pedraDesabada.ts`) e
 * para os carimbos de entulho (`carimbos/pintados/_entulho.ts`).
 *
 * Tudo aqui é feito de FACES chapadas (planos): em cada ponto manda o plano mais baixo, e o tom é o do lado para onde ele
 * olha, claro para a luz e escuro contra. É a conta da rocha dos carimbos com duas diferenças que o miúdo pede: a quina
 * é VIVA (um fio de largura fixa em px, não em altura) e o tremido acompanha o tamanho. Com o tremido da rocha, o caco de
 * meio palmo perdia as faces e virava bolinha.
 */
import type { Rgb } from '../../ruido'
import { poligono, type Forma, type Ponto } from './formas'
import { desvioDaProjecao, ruido, texturaDaClasse, type Textura } from './motor'

/** De onde vem a luz no chão: o contrário de para onde a sombra cai. */
const SOMBRA = desvioDaProjecao(1)
const LUZ = { x: -SOMBRA.x, y: -SOMBRA.y }

/** Quanto um rumo olha para a luz, de -1 (contra) a 1 (em cheio). */
export function paraALuz(rumo: number): number {
  return Math.cos(rumo) * LUZ.x + Math.sin(rumo) * LUZ.y
}

/** Os três tons da pedra: o da sombra, o do meio e o do tampo na luz. */
export type TonsDaPedra = readonly [Rgb, Rgb, Rgb]

/** Um plano do pedaço: a altura `c + gx·x + gy·y` a partir do meio dele, e o tom que a luz dá a ele (de -1 a 1). */
export interface Face {
  readonly c: number
  readonly gx: number
  readonly gy: number
  readonly tom: number
}

/** A luz dos móveis (`motor.ts`), para o tom de um plano inclinado. */
const LUZ_ALTA = 0.62
const LUZ_NO_CHAO = 0.784
const FORCA_DO_TOM = 1.5
const TOM_DE_NIVEL = 0.5

function face(c: number, gx: number, gy: number): Face {
  const luz = (LUZ_ALTA - (gx * LUZ.x + gy * LUZ.y) * LUZ_NO_CHAO) / Math.hypot(gx, gy, 1)
  return { c, gx, gy, tom: Math.max(-1, Math.min(1, (luz - LUZ_ALTA) * FORCA_DO_TOM + TOM_DE_NIVEL)) }
}

/** A face que passa por (x, y) na altura `z` e cai `queda` px por px para o lado `rumo` (radianos). */
export function faceCaindo(x: number, y: number, z: number, rumo: number, queda: number): Face {
  const cx = Math.cos(rumo) * queda
  const cy = Math.sin(rumo) * queda
  return face(z + cx * x + cy * y, -cx, -cy)
}

/** O tampo, quase de nível: `pendeX` e `pendeY` por px. */
export function tampo(z: number, pendeX: number, pendeY: number): Face {
  return face(z, pendeX, pendeY)
}

/** Meia largura do fio claro da quina, em px do desenho, e a força dele na quina que pega luz em cheio. */
const FIO = 0.85
const LUZ_DO_FIO = 0.15
/** Quanto do grão e do pontilhado da pedra dos móveis fica: com o grão inteiro o caco vira farelo. */
const GRAO = 0.55
const PONTILHADO = 0.35

/** As faces chapadas com a quina viva entre elas e, por cima, o grão da pedra dos móveis. `treme` em px. */
export function texturaDeFaces(x0: number, y0: number, faces: readonly Face[], tons: TonsDaPedra, treme: number): Textura {
  const grao = texturaDaClasse('pedra')
  return (u, v, x, y, p, s, escala) => {
    const n = ruido(x * 0.21 + p.su, y * 0.21 + p.sv)
    const m = ruido(x * 0.21 + 50 + p.sv, y * 0.21 + p.su)
    const px = x - x0 + n * 2 * treme
    const py = y - y0 + m * 2 * treme
    let menor = Infinity
    let segundo = Infinity
    let a = faces[0]
    let b = faces[0]
    for (const f of faces) {
      const z = f.c + f.gx * px + f.gy * py
      if (z < menor) {
        segundo = menor
        b = a
        menor = z
        a = f
      } else if (z < segundo) {
        segundo = z
        b = f
      }
    }
    if (grao !== null) grao(u, v, x, y, p, s, escala)
    s[3] *= GRAO
    s[6] *= PONTILHADO
    const gx = a.gx - b.gx
    const gy = a.gy - b.gy
    // A distância até a quina com a face vizinha, em px do desenho.
    const daQuina = a === b ? FIO : (segundo - menor) / Math.sqrt(gx * gx + gy * gy + 1e-9)
    // No pixel em que a quina passa entram as duas faces: escolhida uma só, ela sai em escada.
    const daVizinha = Math.max(0, 0.5 - daQuina * escala)
    // Cada face tem um nada de mancha: chapada demais ela lê como papel.
    const tom = Math.max(-1, Math.min(1, a.tom + (b.tom - a.tom) * daVizinha + m * 0.34))
    // O `tom` da peça chega já multiplicado na cor que o motor entrega: ele vale para as três cores da face.
    const daPeca = s[1] / p.mat.rgb[1]
    const ponta = tom >= 0 ? tons[2] : tons[0]
    for (let i = 0; i < 3; i += 1) s[i] = (tons[1][i] + (ponta[i] - tons[1][i]) * Math.abs(tom)) * daPeca
    // A quina entre duas faces na luz brilha; entre o tampo e a face escura ela quase some, senão o caco vira azulejo.
    if (daQuina < FIO) s[3] += (1 - daQuina / FIO) * LUZ_DO_FIO * Math.max(0.16, Math.min(1, (a.tom + b.tom) * 0.8))
  }
}

/** Um lado do contorno: para onde olha (radianos) e a que distância do meio passa (px). */
export interface LadoDaPedra {
  readonly rumo: number
  readonly beira: number
}

/** Os lados de um contorno, vistos do ponto (x, y) de dentro dele. */
export function ladosDaPedra(pontos: readonly Ponto[], x: number, y: number): LadoDaPedra[] {
  return pontos.map(([ax, ay], i) => {
    const [bx, by] = pontos[(i + 1) % pontos.length]
    const rumo = Math.atan2(ay - by, ax - bx) + Math.PI / 2
    const beira = (ax - x) * Math.cos(rumo) + (ay - y) * Math.sin(rumo)
    return beira >= 0 ? { rumo, beira } : { rumo: rumo + Math.PI, beira: -beira }
  })
}

/** Até onde, para fora do canto arredondado (px), a distância é a certa; daí em diante basta saber que é longe. */
const FAIXA_DA_SOMBRA = 5

/**
 * A distância até o contorno, barata no convexo (quase toda pedra): por dentro o ponto mais perto está sempre no lado mais
 * perto, e só a faixa de fora, onde o canto arredonda, paga a conta do polígono inteiro. Um monte tem cem pedras, e a
 * distância é a conta que mais se repete nele. `canto` é o raio (px) com que quem chama vai arredondar.
 */
export function contornoDaPedra(pontos: readonly Ponto[], canto: number): Forma {
  const inteiro = poligono(pontos)
  const n = pontos.length
  const area = pontos.reduce((s, [x, y], i) => s + x * pontos[(i + 1) % n][1] - pontos[(i + 1) % n][0] * y, 0)
  // Cada lado como uma reta: para fora dele, a conta é positiva.
  const nx = new Float64Array(n)
  const ny = new Float64Array(n)
  const nc = new Float64Array(n)
  pontos.forEach(([ax, ay], i) => {
    const [bx, by] = pontos[(i + 1) % n]
    const k = Math.sign(area) / (Math.hypot(bx - ax, by - ay) || 1)
    nx[i] = (by - ay) * k
    ny[i] = (ax - bx) * k
    nc[i] = -(nx[i] * ax + ny[i] * ay)
  })
  const foraDosLados = (x: number, y: number): number => {
    let m = -Infinity
    for (let i = 0; i < n; i += 1) {
      const d = nx[i] * x + ny[i] * y + nc[i]
      if (d > m) m = d
    }
    return m
  }
  if (pontos.some(([x, y]) => foraDosLados(x, y) > 1e-6)) return inteiro
  return {
    b: inteiro.b,
    d: (x, y) => {
      const m = foraDosLados(x, y)
      return m < 0 || m > canto + FAIXA_DA_SOMBRA ? m : inteiro.d(x, y)
    },
  }
}

/** O contorno de um bloco ou de uma laje: o polígono com o canto gasto e a beira roída (que só perde pedra). */
export function chapa(pontos: readonly Ponto[], canto: number, roida: number, numero: number): Forma {
  const cx = pontos.reduce((s, p) => s + p[0], 0) / pontos.length
  const cy = pontos.reduce((s, p) => s + p[1], 0) / pontos.length
  const base = contornoDaPedra(
    pontos.map(([x, y]): Ponto => {
      const k = 1 - (canto * 1.3) / (Math.hypot(x - cx, y - cy) || 1)
      return [cx + (x - cx) * k, cy + (y - cy) * k]
    }),
    canto,
  )
  const [x0, y0, x1, y1] = base.b
  const b: Forma['b'] = [x0 - canto, y0 - canto, x1 + canto, y1 + canto]
  // O miúdo tem a beira lisa, e a conta dela sai pela metade.
  if (roida === 0) return { b, d: (x, y) => base.d(x, y) - canto }
  // Longe da beira o roído não muda nem o chanfro nem a sombra: ali a conta dele é pulada.
  const longe = 1.8 + roida * 1.7
  return {
    b,
    d: (x, y) => {
      const d = base.d(x, y) - canto
      if (d > longe || d < -longe) return d
      return d + roida * (0.5 + ruido(x * 0.17 + numero * 7, y * 0.17) * 0.7 + ruido(x * 0.55, y * 0.55 + numero * 3) * 0.4)
    },
  }
}
