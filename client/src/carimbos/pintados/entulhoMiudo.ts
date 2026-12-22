/**
 * ENTULHO MIÚDO (22/12/2026): pedra partida e reboco no pé da parede, vistos de cima. Como lê a 25% de zoom: uma franja
 * quebrada colada na parede, mais grossa de um lado e sumindo para o chão.
 *
 * Tem LADO CERTO: a parede fica no alto do quadro, a `LADO_DA_PAREDE` casas do meio, e os oito desenhos são o mesmo
 * entulho de pé nos oito rumos. As bordas vivas escolhem desenho e giro separados, então todo desenho serve em todo
 * giro.
 *
 * Os maiores encostam na parede e são escritos à mão; os menores escorrem deles, em ninhos, e acabam em farelo. Os
 * escombros de antes eram um monte de blocos grandes, do mesmo tamanho, no meio do chão.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import type { TonsDaPedra } from '../../texturas/meioTermo/moveis/pedraPartida'
import { sorteioDaPeca, VOLTA } from './_folha'
import { GRAU, girar, porCaco, porPoeira } from './_entulho'
import { espalharPunhado } from './_punhado'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.4
/** A que distância do meio do carimbo fica a linha da parede, em casas. */
export const LADO_DA_PAREDE = 0.41

/** Um pedaço escrito à mão: x, y e raio (px), o rumo (graus) e quanto é comprido. */
type Grande = readonly [number, number, number, number, number]

interface Monte {
  readonly grandes: readonly Grande[]
  /** Os miúdos: quantos, em quantos ninhos, até onde escorrem (px da parede) e a meia largura (px). */
  readonly miudos: number
  readonly ninhos: number
  readonly fundo: number
  readonly meio: number
  /** Quais dos grandes são caco de telha. */
  readonly telhas?: readonly number[]
}

const PAREDE = -LADO_DA_PAREDE * 56

const MONTES: readonly Monte[] = [
  // Cordão, de ponta a ponta.
  { grandes: [[27, -17.5, 4.8, 20, 0.2], [-28, -17, 5.6, 10, 0.25], [-16.5, -14.5, 8.2, 170, 0.18], [18, -14.5, 7.6, 30, 0.12], [-4, -16, 6.4, 5, 0.28], [6.5, -13.5, 9.2, 155, 0.15], [-9, -5, 4.6, 60, 0.2], [14, -3.5, 4, 120, 0.25]], miudos: 40, ninhos: 9, fundo: 25, meio: 30 },
  // Monte de costas estreitas: também serve no canto da sala.
  { grandes: [[-17, -17, 5, 0, 0.2], [18, -16.5, 5.6, 15, 0.2], [-8.5, -13, 9.6, 25, 0.12], [8, -12.5, 10.4, 150, 0.16], [-1, -1.5, 7.4, 70, 0.2], [11, 1.5, 5, 10, 0.2], [-12, 0.5, 4.6, 130, 0.25]], miudos: 40, ninhos: 8, fundo: 38, meio: 20 },
  // Leque de cacos que voaram: cada um aponta para longe da parede.
  { grandes: [[-7, -16.5, 6.4, 0, 0.2], [5.5, -16, 7.4, 170, 0.18], [-1, -7, 5, 88, 0.3], [-14, -6, 4.2, 128, 0.36], [12.5, -5, 4.6, 48, 0.36], [-6, 5, 3.8, 108, 0.38], [8, 6.5, 3.6, 70, 0.4], [-21, 1, 3, 138, 0.42], [21, 3, 3.2, 40, 0.42]], miudos: 32, ninhos: 10, fundo: 42, meio: 25 },
  // Punhado de quatro.
  { grandes: [[13, -16.5, 6.4, 165, 0.16], [-5, -13, 10.2, 20, 0.14], [-19, -17.5, 4.4, 0, 0.25], [6, -2.5, 5.6, 60, 0.25]], miudos: 23, ninhos: 6, fundo: 28, meio: 18 },
  // Monte largo, mais fundo no meio.
  { grandes: [[-27, -18, 4.6, 0, 0.25], [27, -17.5, 5, 5, 0.25], [-16.5, -14.5, 7.8, 15, 0.15], [16, -14, 8.6, 160, 0.15], [-0.5, -11.5, 11.2, 100, 0.1], [-9, 1, 6.4, 40, 0.2], [8, 3, 5.8, 130, 0.2], [-1, 11.5, 4.2, 80, 0.28], [-20, -4.5, 4.2, 100, 0.25], [20, -3, 4.4, 70, 0.25]], miudos: 46, ninhos: 10, fundo: 42, meio: 28 },
  // Com caco de telha no meio da pedra.
  { grandes: [[-22, -17, 5.4, 10, 0.2], [20, -16, 6, 20, 0.2], [-10, -14, 8.4, 160, 0.14], [6, -15, 7.6, 30, 0.34], [-1, -4.5, 5.6, 75, 0.36], [14, -4, 4.8, 140, 0.34], [-14, -1, 4, 40, 0.3]], miudos: 34, ninhos: 8, fundo: 32, meio: 25, telhas: [3, 4, 5] },
  // Cordão falhado: grosso nas pontas, ralo no meio.
  { grandes: [[-29, -17.5, 4.8, 20, 0.2], [-19.5, -14, 8.8, 12, 0.14], [-9, -17.5, 4.4, 0, 0.3], [2, -18, 3.8, 0, 0.3], [12, -16.5, 6, 170, 0.22], [24, -15.5, 7.4, 25, 0.16], [-17, -2.5, 4.4, 90, 0.3], [22, -5.5, 3.8, 60, 0.3]], miudos: 36, ninhos: 9, fundo: 24, meio: 29 },
  // Discreto: só miudeza, quase da cor do piso.
  { grandes: [[-20, -18.5, 3.8, 0, 0.25], [-8, -17.5, 5, 15, 0.2], [6, -18.5, 3.8, 5, 0.3], [17, -18, 4.4, 170, 0.2]], miudos: 36, ninhos: 9, fundo: 22, meio: 26 },
]

function entulho(id: string, nome: string, pedra: readonly TonsDaPedra[], reboco: TonsDaPedra, fundo: Rgb): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = fundo
    const sorte = sorteioDaPeca(c.semente, 4300)
    const monte = MONTES[c.semente % MONTES.length]
    porPoeira(c, cena, PAREDE, monte.meio + 5, monte.fundo + 2, reboco[0], 0.3)
    const miudos = espalharPunhado({
      quantos: monte.miudos,
      ninhos: monte.ninhos,
      alcance: 9,
      semente: 4310 + c.semente,
      raioMenor: 0.9,
      raioMaior: 4.6,
      vao: 0.2,
      limite: CASAS * 28 * 0.98,
      // O lado cheio é a parede: `a` anda dela para o chão, e quanto mais longe, mais no meio.
      lugar: (a, b): Ponto => girar(c.giro, (b * 2 - 1) * monte.meio * (1 - 0.35 * a), PAREDE + 5 + a * (monte.fundo - 6)),
    })
    for (const { x, y, raio, numero } of miudos) {
      const [, dentro] = girar(-c.giro, x, y)
      if (dentro - raio < PAREDE + 0.5) continue
      const tons = sorte(numero, 20) > 0.66 ? reboco : pedra[numero % pedra.length]
      porCaco(c, cena, { x, y, raio, rumo: c.giro + sorte(numero, 21) * VOLTA, comprido: 0.3 * sorte(numero, 22), numero: numero + 40 }, tons, sorte, { z: 0.8 + raio * 0.8 })
    }
    monte.grandes.forEach(([gx, gy, raio, grau, comprido], i) => {
      const [x, y] = girar(c.giro, gx, gy)
      const tons = monte.telhas?.includes(i) === true ? TELHA : i % 4 === 2 ? reboco : pedra[i % pedra.length]
      porCaco(c, cena, { x, y, raio, rumo: c.giro + grau * GRAU, comprido, numero: i }, tons, sorte, { z: 1.4 + raio * 0.5 })
    })
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 0, sombra: 'nenhuma', montar })
}

const tons = (sombra: string, meio: string, luz: string): TonsDaPedra => [rgb(sombra), rgb(meio), rgb(luz)]

const PEDRA: readonly TonsDaPedra[] = [tons('#6e6a62', '#9a968b', '#bfbcaf'), tons('#686862', '#8f8c83', '#b1aea3')]
const ARDOSIA: readonly TonsDaPedra[] = [tons('#5a6468', '#828e90', '#b0baba'), tons('#566064', '#76827f', '#9fa9a8')]
const MARROM: readonly TonsDaPedra[] = [tons('#5f4c39', '#8a7155', '#a68c6c'), tons('#66533f', '#7f684e', '#9a8062')]
const REBOCO = tons('#8a8375', '#b2ab9b', '#cfc9bb')
const REBOCO_DE_BARRO = tons('#7d6a52', '#a8926f', '#c9b48f')
const TELHA = tons('#7e4a3a', '#a8684e', '#be8a70')

export const carimbo = entulho('entulho-miudo', 'Entulho miúdo', PEDRA, REBOCO, [0x45, 0x43, 0x40])
/** O mesmo entulho em ardósia e em pedra parda de caverna. */
export const ardosia = entulho('entulho-miudo-ardosia', 'Entulho miúdo de ardósia', ARDOSIA, REBOCO, [0x40, 0x46, 0x48])
export const marrom = entulho('entulho-miudo-marrom', 'Entulho miúdo pardo', MARROM, REBOCO_DE_BARRO, [0x4c, 0x3c, 0x30])

export const paleta: readonly Rgb[] = [...PEDRA.flat(), ...ARDOSIA.flat(), ...MARROM.flat(), ...REBOCO, ...TELHA]
