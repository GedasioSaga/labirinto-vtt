/**
 * A MESA DO PACHINKO: onde estão o arco, os pregos, as paredes e as bocas. É o que se vê pelo vidro, igual em todo nível, e a
 * página dela importa isto. A chance dos três números é do mestre (`casa.ts`). Uma unidade é um milímetro, e o y desce.
 */

export const LARGURA = 480
export const ALTURA = 560
export const RAIO_DA_BOLA = 6
export const RAIO_DO_PREGO = 2.2

/** O trilho redondo de cima. Do centro para baixo ele vira duas paredes retas. */
export const ARCO = { x: 240, y: 245, raio: 236 } as const
/** De onde a bola sobe: rente ao trilho da esquerda. */
export const SAIDA = { x: 10.5, y: 245 } as const
/** O meio da mesa, onde ficam a tela dos números, a boca do meio e o portão da festa. */
const MEIO = 240

export interface Ponto {
  readonly x: number
  readonly y: number
}
export interface Parede {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

/** A tela dos três números: um telhado que separa as bolas, dois lados e a base com um vão no meio. */
export const TELA: readonly Ponto[] = [{ x: 196, y: 330 }, { x: 150, y: 306 }, { x: 150, y: 172 }, { x: 240, y: 146 }, { x: 330, y: 172 }, { x: 330, y: 306 }, { x: 284, y: 330 }]
/** As duas canaletas que levam a bola para a boca do meio. */
export const TRILHOS: readonly Parede[] = [{ x1: 124, y1: 333, x2: 214.1, y2: 386 }, { x1: 400.8, y1: 340.3, x2: 271.8, y2: 389.7 }]
/** Segura a bola forte, que daria a volta no arco inteiro. */
export const AMORTECEDOR: Parede = { x1: 477, y1: 222, x2: 447.7, y2: 252.8 }
const PAREDES: readonly Parede[] = [...TELA.slice(1).map((ponto, i) => ({ x1: TELA[i].x, y1: TELA[i].y, x2: ponto.x, y2: ponto.y })), { x1: 196, y1: 330, x2: 284, y2: 330 }, ...TRILHOS, AMORTECEDOR]

export const BOCAS = ['meio', 'esquerda', 'direita', 'portao'] as const
export type Boca = (typeof BOCAS)[number]
/** `meia` = metade do vão por onde o centro da bola passa. O portão só pega bola aberto. */
export const LUGAR_DA_BOCA: Readonly<Record<Boca, { x: number; y: number; meia: number }>> = {
  meio: { x: MEIO, y: 412, meia: 10.4 },
  esquerda: { x: 96, y: 452, meia: 10 },
  direita: { x: 384, y: 452, meia: 10 },
  portao: { x: MEIO, y: 478, meia: 55 },
}

/** Os dois pregos que guardam a boca do meio: a folga entre eles é do mestre. */
const Y_DOS_PREGOS_DO_MEIO = 398
/** Um prego não nasce mais perto que isto de uma boca, para nenhuma ficar tapada. */
const LONGE_DA_BOCA = 20
const LONGE_DA_PAREDE = RAIO_DA_BOLA * 2 + RAIO_DO_PREGO + 1

/** Distância ao quadrado de um ponto a uma parede. */
export function aoQuadradoDaParede(x: number, y: number, { x1, y1, x2, y2 }: Parede): number {
  const [dx, dy] = [x2 - x1, y2 - y1]
  const t = Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)))
  const [ax, ay] = [x - (x1 + t * dx), y - (y1 + t * dy)]
  return ax * ax + ay * ay
}

function cabe({ x, y }: Ponto): boolean {
  const doArco = (x - ARCO.x) * (x - ARCO.x) + (y - ARCO.y) * (y - ARCO.y)
  if (y < ARCO.y ? doArco > (ARCO.raio - 34) * (ARCO.raio - 34) : x < 26 || x > LARGURA - 26) return false
  if (PAREDES.some((parede) => aoQuadradoDaParede(x, y, parede) < LONGE_DA_PAREDE * LONGE_DA_PAREDE)) return false
  return BOCAS.every((boca) => {
    const lugar = LUGAR_DA_BOCA[boca]
    return Math.abs(y - lugar.y) >= LONGE_DA_BOCA || Math.abs(x - lugar.x) >= lugar.meia + LONGE_DA_BOCA / 2
  })
}

/** Fileiras em quincunce: a de baixo fica no vão da de cima. */
const fileiras = (quantas: number, colunas: number, lugar: (fileira: number, coluna: number, meioPasso: boolean) => Ponto[]): Ponto[] =>
  Array.from({ length: quantas }, (_, fileira) => Array.from({ length: colunas }, (_, coluna) => lugar(fileira, coluna, fileira % 2 === 1))).flat(2)

const PREGOS_DE_SEMPRE: readonly Ponto[] = [
  ...fileiras(3, 10, (f, i, meio) => [{ x: 78 + 36 * i + (meio ? 18 : 0), y: 92 + 24 * f }]),
  ...fileiras(7, 4, (f, i, meio) => {
    const lado = 122 + 34 * i + (meio ? 17 : 0)
    return [{ x: MEIO - lado, y: 196 + 27 * f }, { x: MEIO + lado, y: 196 + 27 * f }]
  }),
  ...fileiras(4, 11, (f, i, meio) => [{ x: 60 + 36 * i + (meio ? 18 : 0), y: 424 + 26 * f }]),
].filter(cabe)

export interface Mesa {
  readonly pregos: readonly Ponto[]
  readonly paredes: readonly Parede[]
  /** Em cada quadrado da mesa, os pregos que uma bola ali pode tocar. */
  readonly perto: readonly (readonly number[])[]
}

const QUADRADO = 24
const COLUNAS = Math.ceil(LARGURA / QUADRADO)
const LINHAS = Math.ceil(ALTURA / QUADRADO) + 1

/** O quadrado da mesa em que este ponto cai. */
export function quadradoDe(x: number, y: number): number {
  const coluna = Math.min(COLUNAS - 1, Math.max(0, Math.floor(x / QUADRADO)))
  return Math.min(LINHAS - 1, Math.max(0, Math.floor(y / QUADRADO))) * COLUNAS + coluna
}

/** O vão livre entre os dois pregos do meio, em milímetros. A `folga` é de cada um até o meio da mesa, em décimos de milímetro. */
export const vaoDaBoca = (folga: number): number => folga / 5 - RAIO_DO_PREGO * 2

const jaMontadas = new Map<number, Mesa>()
/** A mesa com esta folga entre os dois pregos do meio, em décimos de milímetro. Montada uma vez só por folga. */
export function mesaCom(folga: number): Mesa {
  const pronta = jaMontadas.get(folga)
  if (pronta !== undefined) return pronta
  const pregos = [...PREGOS_DE_SEMPRE, { x: MEIO - folga / 10, y: Y_DOS_PREGOS_DO_MEIO }, { x: MEIO + folga / 10, y: Y_DOS_PREGOS_DO_MEIO }]
  const alcance = RAIO_DA_BOLA + RAIO_DO_PREGO
  const perto = Array.from({ length: COLUNAS * LINHAS }, (_, i) => {
    const [x, y] = [(i % COLUNAS) * QUADRADO, Math.floor(i / COLUNAS) * QUADRADO]
    return pregos.flatMap((prego, qual) => (prego.x > x - alcance && prego.x < x + QUADRADO + alcance && prego.y > y - alcance && prego.y < y + QUADRADO + alcance ? [qual] : []))
  })
  const mesa: Mesa = { pregos, paredes: PAREDES, perto }
  jaMontadas.set(folga, mesa)
  return mesa
}
