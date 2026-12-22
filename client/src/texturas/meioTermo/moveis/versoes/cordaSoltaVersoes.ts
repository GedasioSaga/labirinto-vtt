/**
 * As VERSÕES da corda solta (22/12/2026, item 16): a 1ª, o S com um laço, é o desenho de `../cordaSolta.ts`.
 *
 * - LAÇADA DUPLA: dois laços de tamanhos diferentes, um por cima da linha e o outro por baixo.
 * - COMPRIDA: a corda que serpenteia, sem laço. Esticada, ganha curvas em vez de abrir as que tem; 4 x 1,2 casas é o
 *   tamanho em que ela rende mais.
 * - ROLINHO: poucas voltas frouxas, feitas na mão e apertadas num ponto pelo fio escuro, com a ponta sobrando.
 * - NÓ DE OITO: o nó aberto no meio, com cada cruzamento por cima e por baixo como no nó de verdade.
 *
 * Em todas, a grossura, os laços e o nó guardam o tamanho quando a peça cresce: só as pernas se alongam.
 */
import { hash } from '../../../ruido'
import { amarrar, type PontoDaCorda } from '../apoioDasCordas'
import { cordaDoChao, largar, pegadaDaCorda } from '../cordaSolta'
import type { MontarMovel } from '../contexto'
import type { Ponto } from '../formas'
import type { VersoesDesenhadas } from '.'

const VOLTA = Math.PI * 2

// ---------- laçada dupla ----------

const lacadaDupla: MontarMovel = (c, cena) => {
  const { k, em } = pegadaDaCorda(c)
  // Cada laço é preso num ponto da pegada; os pontos dele, em volta, são em px.
  const primeiro = (dx: number, dy: number, z = 0): PontoDaCorda => em(-0.36, -0.12, dx, dy, z)
  const segundo = (dx: number, dy: number, z = 0): PontoDaCorda => em(0.38, 0.16, dx, dy, z)
  const corda = cordaDoChao(c, k, [
    em(-0.94, 0.42),
    em(-0.78, 0.62),
    primeiro(-10, 16),
    primeiro(8, 11),
    primeiro(17, -3),
    primeiro(10, -16),
    primeiro(-6, -18, 0.2),
    primeiro(-14, -6, 0.6),
    primeiro(-8, 10, 1),
    primeiro(4, 22, 0.4),
    em(0.04, 0.5),
    segundo(-13, -10, 0.5),
    segundo(-1, -14, 1),
    segundo(11, -9, 0.3),
    segundo(14, 4),
    segundo(3, 13),
    segundo(-8, 4),
    segundo(-6, -13),
    em(0.44, -0.72),
    em(0.7, -0.74),
    em(0.86, -0.42),
  ], 52)
  largar(c, cena, corda, 57)
}

// ---------- comprida ----------

/** Quanto do lado menor uma curva ocupa, o rumo mais virado de cada curva (radianos) e os pontos por curva. */
const LARGURA_DA_CURVA = 0.5
const VIRADA = 1.9
const PONTOS_POR_CURVA = 6
/** Sorteia o tamanho e o tombo de cada curva: nesta, de 1,2 a 8 casas, a corda nunca encosta nela mesma. */
const SORTE_DA_COMPRIDA = 616

/**
 * A corda jogada serpenteia como um rio: é o rumo que vai e volta, e não a altura, e por isso as curvas são gordas e umas
 * tombam para o lado das outras. Numa onda de seno ela lia fita; com as curvas quase iguais, a letra M.
 */
const comprida: MontarMovel = (c, cena) => {
  const { hw, hh, k, em } = pegadaDaCorda(c)
  const curvas = Math.max(3, Math.round(hw / (LARGURA_DA_CURVA * hh)))
  const passos = curvas * PONTOS_POR_CURVA
  let [x, y] = [0, 0]
  let cru: Ponto[] = [[0, 0]]
  for (let i = 0; i < passos; i += 1) {
    const t = (i + 0.5) / PONTOS_POR_CURVA
    const curva = Math.floor(t)
    const daPonta = curva === 0 || curva === curvas - 1 ? 0.8 : 1
    const vira = VIRADA * (0.52 + 0.66 * hash(curva, 1, SORTE_DA_COMPRIDA)) * daPonta
    const rumo = vira * Math.cos(Math.PI * t) + (hash(curva, 3, SORTE_DA_COMPRIDA) - 0.5) * 0.44
    const passo = 0.66 + 0.68 * hash(curva, 2, SORTE_DA_COMPRIDA)
    x += Math.cos(rumo) * passo
    y += Math.sin(rumo) * passo
    cru.push([x, y])
  }
  // Onde uma curva larga encontra uma estreita a corda dobrava: cada ponto anda para o meio dos vizinhos.
  cru = cru.map(([px, py], i): Ponto => (i === 0 || i === passos ? [px, py] : [(cru[i - 1][0] + 2 * px + cru[i + 1][0]) / 4, (cru[i - 1][1] + 2 * py + cru[i + 1][1]) / 4]))
  // Leva a serpente à pegada, com a folga da corda e, à direita, a da ponta desfiada.
  const [xs, ys] = [cru.map((p) => p[0]), cru.map((p) => p[1])]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const [esquerda, direita, meiaAltura] = [-hw / k + 4, hw / k - 13, hh / k - 5]
  const pontos = cru.map(([px, py]) => em(0, 0, esquerda + ((px - x0) / (x1 - x0)) * (direita - esquerda), ((2 * (py - y0)) / (y1 - y0) - 1) * meiaAltura))
  largar(c, cena, cordaDoChao(c, k, pontos, 63), 69)
}

// ---------- rolinho ----------

/** As voltas do rolinho, os pontos de cada uma, o raio do meio (px) e quanto uma volta sobe sobre a outra. */
const VOLTAS_DO_ROLINHO = 4.19
const PONTOS_POR_VOLTA = 9
const RAIO_DO_ROLINHO = 17.5
const COMECO_DO_ROLINHO = -2.1
const SUBIDA_POR_VOLTA = 0.42
/** Largado, o rolo não é redondo: ele achata um tico. */
const ACHATADO = 0.94
/** Onde a amarra aperta o rolo (radianos, na tela), a meia largura do feixe ali e o comprimento dela (px). */
const RUMO_DA_AMARRA = 2.35
const MEIA_AMARRA = 4.7
const COMPRIMENTO_DA_AMARRA = 6.8

const rolinho: MontarMovel = (c, cena) => {
  const { k, em } = pegadaDaCorda(c)
  /** Um ponto do rolo: o ângulo e a distância do meio dele, em px. */
  const noRolo = (a: number, r: number, z = 0): PontoDaCorda => em(-0.42, -0.06, Math.cos(a) * r, Math.sin(a) * r * ACHATADO, z)
  const passos = Math.round(VOLTAS_DO_ROLINHO * PONTOS_POR_VOLTA)
  const pontos = Array.from({ length: passos + 1 }, (_, i) => {
    const volta = i / PONTOS_POR_VOLTA
    const a = COMECO_DO_ROLINHO + volta * VOLTA
    // Perto da amarra as voltas se juntam; do outro lado elas abrem.
    const longe = 0.5 - 0.5 * Math.cos(a - RUMO_DA_AMARRA)
    const qual = Math.floor(volta + 0.35)
    const folga = (hash(qual, 1, 621) - 0.5) * 9.5 * longe + (hash(qual, 2, 621) - 0.5) * 2
    // A ponta de dentro, com a falcaça, espia no vão do rolo.
    const paraDentro = 7.5 * Math.max(0, 1 - volta / 0.34)
    return noRolo(a, RAIO_DO_ROLINHO + folga - paraDentro, volta * SUBIDA_POR_VOLTA)
  })
  // A ponta sai do rolo pela tangente e se larga para a direita.
  pontos.push(em(0.06, 0.02, 0, 0, 0.5), em(0.24, 0.52), em(0.5, 0.68), em(0.72, 0.3), em(0.8, -0.2))
  largar(c, cena, cordaDoChao(c, k, pontos, 71), 76)
  const [antes, depois] = [noRolo(RUMO_DA_AMARRA - 0.1, RAIO_DO_ROLINHO), noRolo(RUMO_DA_AMARRA + 0.1, RAIO_DO_ROLINHO)]
  const passo = Math.hypot(depois[0] - antes[0], depois[1] - antes[1])
  const rumo: Ponto = [(depois[0] - antes[0]) / passo, (depois[1] - antes[1]) / passo]
  amarrar(c, cena, [(antes[0] + depois[0]) / 2, (antes[1] + depois[1]) / 2], rumo, MEIA_AMARRA * k, COMPRIMENTO_DA_AMARRA * k, 80)
}

// ---------- nó de oito ----------

/** O nó: 1 = por cima, 0 = por baixo. Cada cruzamento alterna, e é isso que faz dele um nó e não um rabisco. */
const NO: readonly PontoDaCorda[] = [
  // A perna que chega entra por cima da volta da esquerda e passa por baixo no meio.
  [-24, 1.5, 1],
  [-13, -0.5, 0.5],
  [-4, -5.5, 0],
  [7, -12.5, 0.4],
  // A volta da direita.
  [18, -10.5, 0.7],
  [23.5, 0.5, 1],
  [17.5, 11, 0.6],
  [9, 11.5, 0.3],
  // Atravessa para a esquerda: por baixo de um lado, por cima do outro.
  [4, 5.5, 0],
  [-4, -5.5, 1],
  [-9.5, -12, 0.6],
  // A volta da esquerda.
  [-18.5, -11, 0.3],
  [-24, 0.5, 0],
  [-18, 11, 0.4],
  [-7.5, 12.5, 0.6],
  // E sai pelo meio da volta da direita.
  [4, 5.5, 1],
  [13, 0.8, 0.5],
  [23.5, 0, 0],
]

const noDeOito: MontarMovel = (c, cena) => {
  const { k, em } = pegadaDaCorda(c)
  const corda = cordaDoChao(c, k, [
    em(-0.93, -0.36),
    em(-0.84, 0.16),
    em(-0.64, 0.34),
    ...NO.map(([x, y, z]) => em(0, 0, x, y, z)),
    em(0.58, -0.14),
    em(0.72, -0.46),
    em(0.86, -0.4, -4, 0),
  ], 81)
  largar(c, cena, corda, 87)
}

export const versoesDaCordaSolta: VersoesDesenhadas = { lacadaDupla, comprida, rolinho, noDeOito }
