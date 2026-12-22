/**
 * PEDRA GRANDE DE TOPO LISO (22/12/2026): a pedra gorda, feita para encostar e empilhar. Monta morro, moldura de mapa,
 * costa e muro. Como lê a 25% de zoom: uma almofada clara com a saia escura embaixo e à direita.
 *
 * Oito pedras escritas à mão, todas de três casas: girar troca a pedra. O tampo é quase vazio de propósito, porque é onde
 * a ficha sobe: só a covinha em meia-lua. Quem dá a altura é a saia, estreita do lado da luz e larga do lado da sombra,
 * com duas dobras curtas em que uma camada passa por cima da outra. A sombra jogada no chão é do programa; aqui só o
 * contato do pé.
 *
 * O que não deu certo: com o ombro largo e a luz igual em volta, ela lia como seixo de rio gigante. O ombro estreito e a
 * luz sorteada de cada lado a fizeram rocha.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { dentroDe, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, sorteioDaPeca } from './_folha'
import { ARDOSIA, ARENITO, fazerPedra, girarPonto, GRANITO, semAParteEnterrada, TERRA, texturaDaPedraSolta, tracoQueAfina, type Canto, type Cova, type Dobra, type Enterrada, type EscadaDaPedra, type PinturaDaPedra, type Quebra } from './_pedrasSoltas'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 3

interface Desenho {
  readonly cantos: readonly Canto[]
  readonly quebras: readonly Quebra[]
  readonly covas: readonly Cova[]
  readonly dobras: readonly Dobra[]
  /** A trinca, da beira para dentro, e o galho dela. */
  readonly trinca: readonly (readonly Ponto[])[]
  readonly enterrada?: Enterrada
}

const dobra = (linha: readonly Ponto[], larga = 6, forca = 0.34): Dobra => ({ linha, larga, forca })

const DESENHOS: readonly Desenho[] = [
  // Oval.
  {
    cantos: [[82, 8, 0.8], [68, 42, 1.3], [28, 62, 0.8], [-20, 62, 1.1], [-60, 44, 0.8], [-81, 8, 1.3], [-70, -32, 0.7], [-34, -56, 1.2], [18, -60, 0.8], [62, -40, 1.3]],
    quebras: [[38, 22, 0.1]],
    covas: [{ arco: [[-34, -12], [-26, -25], [-8, -31], [12, -26]], larga: 7, funda: 2.6 }],
    dobras: [dobra([[50, 50], [46, 38], [38, 28], [26, 23]]), dobra([[78, 14], [64, 12], [54, 5]], 5)],
    trinca: [[[-48, 54], [-41, 43], [-44, 33], [-35, 25], [-37, 14], [-28, 6], [-26, -3]]],
  },
  // Feijão.
  {
    cantos: [[80, 0, 0.9], [68, 34, 1.2], [34, 54, 0.8], [-10, 54, 1.1], [-52, 50, 0.8], [-80, 22, 1.2], [-78, -18, 0.8], [-50, -46, 1.2], [-16, -42, 1], [8, -24, 1], [34, -36, 0.8], [64, -30, 1.2]],
    quebras: [[70, 14, 0.1]],
    covas: [{ arco: [[-56, 12], [-56, -4], [-46, -16], [-32, -18]], larga: 7, funda: 2.4 }],
    dobras: [dobra([[8, -26], [10, -10], [4, 4], [-8, 14]], 8, 0.4), dobra([[22, 54], [20, 42], [10, 33]], 6)],
    trinca: [[[-42, 45], [-37, 34], [-38, 24], [-31, 17], [-34, 6]]],
  },
  // Bota.
  {
    cantos: [[82, 20, 0.9], [66, 48, 1.2], [18, 56, 0.8], [-30, 60, 1.2], [-68, 42, 0.8], [-70, -2, 1.1], [-56, -42, 0.8], [-22, -64, 1.2], [14, -50, 1], [20, -18, 1], [54, -10, 0.8]],
    quebras: [[60, 16, 0.1]],
    covas: [{ arco: [[-44, 14], [-36, 26], [-20, 31], [-2, 28]], larga: 7, funda: 2.4 }],
    dobras: [dobra([[20, -22], [12, -8], [10, 6], [16, 18]], 8, 0.4), dobra([[44, 54], [42, 42], [32, 33]], 6)],
    trinca: [[[10, 57], [8, 46], [16, 40], [13, 30], [20, 24]]],
  },
  // Gota.
  {
    cantos: [[84, 14, 0.9], [44, 38, 1.2], [2, 56, 0.8], [-40, 58, 1.2], [-74, 32, 0.8], [-80, -10, 1.2], [-52, -48, 0.8], [-10, -54, 1.2], [36, -32, 0.8], [70, -8, 1.2]],
    quebras: [[30, 14, 0.1]],
    covas: [{ arco: [[18, 18], [4, 24], [-11, 17], [-18, 1]], larga: 7, funda: 2.6 }],
    dobras: [dobra([[-14, 58], [-12, 44], [-20, 33], [-32, 28]], 7), dobra([[24, 48], [22, 36], [12, 28]], 5)],
    trinca: [[[45, -33], [38, -21], [28, -20], [25, -8], [17, -6]]],
  },
  // Comprida.
  {
    cantos: [[83, 2, 0.9], [66, 32, 1.2], [20, 42, 0.8], [-32, 44, 1.2], [-74, 28, 0.8], [-83, -8, 1.2], [-52, -36, 0.8], [-2, -40, 1.2], [46, -36, 0.8], [74, -22, 1.2]],
    quebras: [[20, 24, 0.1]],
    covas: [{ arco: [[44, -6], [38, 6], [22, 12], [6, 8]], larga: 6, funda: 2.2 }],
    dobras: [dobra([[-6, 44], [-4, 30], [-14, 21], [-26, 18]], 7), dobra([[46, 38], [42, 26], [32, 19]], 5)],
    trinca: [[[20, -46], [24, -35], [17, -27], [21, -16], [14, -7], [17, 2]], [[21, -16], [31, -11], [34, -4]]],
  },
  // Meio enterrada: a terra sobe por um lado.
  {
    cantos: [[80, 0, 0.9], [68, 38, 1.2], [26, 56, 0.8], [-24, 58, 1.2], [-66, 40, 0.8], [-82, 2, 1.2], [-62, -38, 0.8], [-20, -60, 1.2], [30, -56, 0.8], [68, -32, 1.2]],
    quebras: [[50, 16, 0.1]],
    covas: [{ arco: [[17, -11], [23, 3], [16, 18], [0, 25]], larga: 7, funda: 2.6 }],
    dobras: [dobra([[76, 18], [62, 16], [52, 6], [48, -6]], 7)],
    trinca: [[[34, 62], [25, 51], [14, 51], [11, 40], [0, 40]]],
    enterrada: [228, 24],
  },
  // De três quinas.
  {
    cantos: [[78, 34, 0.9], [34, 58, 1.2], [-16, 60, 0.8], [-62, 50, 1.2], [-80, 18, 0.8], [-54, -22, 1.2], [-26, -54, 0.8], [6, -66, 1.2], [40, -46, 0.8], [62, -8, 1.2]],
    quebras: [[40, 14, 0.1]],
    covas: [{ arco: [[-2, -30], [13, -22], [20, -6], [15, 10]], larga: 7, funda: 2.4 }],
    dobras: [dobra([[8, 60], [8, 46], [-2, 36], [-14, 34]], 7), dobra([[72, 12], [58, 10], [48, 0]], 5)],
    trinca: [[[-35, -43], [-26, -34], [-28, -28], [-19, -20], [-20, -13]]],
  },
  // Larga, quase redonda.
  {
    cantos: [[78, -10, 0.9], [74, 28, 1.2], [40, 58, 0.8], [-6, 66, 1.2], [-48, 54, 0.8], [-76, 18, 1.2], [-70, -28, 0.8], [-34, -58, 1.2], [14, -66, 0.8], [56, -46, 1.2]],
    quebras: [[30, 20, 0.1]],
    covas: [{ arco: [[-14, -28], [3, -34], [21, -26], [30, -10]], larga: 7, funda: 2.6 }],
    dobras: [dobra([[18, 64], [18, 50], [8, 40], [-6, 37]], 7), dobra([[-54, 50], [-46, 42], [-44, 30]], 5)],
    trinca: [[[-76, -8], [-62, -8], [-54, -13], [-43, -11], [-35, -16]]],
  },
]

/** Os desenhos em que a trinca aparece também na pedra limpa. Na gasta, aparece nos oito. */
const COM_TRINCA: readonly number[] = [0, 4, 7]

/** O verde do musgo, do fundo à ponta que pega luz. */
const MUSGO = [rgb('#47543a'), rgb('#6f7d4b'), rgb('#98a566')] as const
/** De que lado o musgo de cada desenho sobe, em graus na tela: ele procura o lado em que o tampo desce liso até a beira. */
const LADO_DO_MUSGO = [205, 150, 250, 300, 170, 215, 160, 240] as const

/**
 * O musgo da pedra gasta: nasce numa beira e sobe pelo tampo em ilhas de borda mordida. É mais alto que a pedra: a borda
 * dele que olha para a luz clareia, e a outra escurece. Sem isso, ele lia como tinta derramada.
 */
function musgo(qual: number): NonNullable<PinturaDaPedra['acabar']> {
  const rumo = (LADO_DO_MUSGO[qual] * Math.PI) / 180
  const nx = Math.cos(rumo)
  const ny = Math.sin(rumo)
  const r = qual * 13.7
  const ilha = (x: number, y: number): number => (x * nx + y * ny) / 52 + ruido(x * 0.045 + r, y * 0.045) * 1.5 - 0.62
  const mordida = (x: number, y: number): number => ruido(x * 0.12, y * 0.12 + r) * 0.9 + ruido(x * 0.36 + r, y * 0.36) * 0.5
  return (x, y, luz, s) => {
    const perto = ilha(x, y)
    // A mordida soma 0,7 no máximo: longe da ilha nem vale sortear.
    if (perto < -0.7) return
    const q = perto + mordida(x, y)
    if (q <= 0) return
    const lx = x + LUZ_X * 1.7
    const ly = y + LUZ_Y * 1.7
    const vira = Math.max(-1, Math.min(1, (q - ilha(lx, ly) - mordida(lx, ly)) * 3.2))
    const k = Math.max(0, Math.min(2, 0.85 + (luz - 0.5) * 1.5 + vira * 0.55 + ruido(x * 0.8 + r, y * 0.8) * 1.3))
    const [a, b] = k < 1 ? [MUSGO[0], MUSGO[1]] : [MUSGO[1], MUSGO[2]]
    const vai = k < 1 ? k : k - 1
    const cobre = Math.min(1, q / 0.1) * 0.94
    for (let i = 0; i < 3; i += 1) s[i] += (a[i] + (b[i] - a[i]) * vai - s[i]) * cobre
    s[6] *= 1 - cobre
  }
}

/** A trinca: o risco fundo que afina, o galho e, do lado de baixo, a beira que pega luz. */
function porTrinca(c: ContextoDoCarimbo, cena: Cena, linhas: readonly (readonly Ponto[])[], pedra: Forma, escada: EscadaDaPedra): void {
  const dentro: Forma = { b: pedra.b, d: (x, y) => pedra.d(x, y) + 0.5 }
  linhas.forEach((linha, k) => {
    const grosso = k === 0 ? 1.25 : 0.8
    const noLugar = linha.map(([x, y]) => girarPonto(c.giro, x, y))
    cena.partes.push(c.peca(dentroDe(tracoQueAfina(noLugar.map(([x, y]): Ponto => [x + 1.1, y + 0.9]), grosso, 0.3), dentro), { classe: 'liso', rgb: escada[4] }, { bisel: 0, contorno: 0, alfa: 0.5, suave: 0.9, semente: 20 + k }))
    cena.partes.push(c.peca(dentroDe(tracoQueAfina(noLugar, grosso, 0.25), dentro), { classe: 'liso', rgb: escada[0] }, { bisel: 0, contorno: 0, tom: 0.86, alfa: 0.85, suave: 0.6, semente: 30 + k }))
  })
}

function pedra(id: string, nome: string, escada: EscadaDaPedra, gasta = false): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = [0x45, 0x43, 0x40]
    const sorte = sorteioDaPeca(c.semente, 8200)
    const qual = c.semente % DESENHOS.length
    const desenho = DESENHOS[qual]
    const tom = 0.97 + 0.06 * sorte(0, 1)
    const pronta = fazerPedra({
      x: 0,
      y: 0,
      cantos: desenho.cantos,
      giro: c.giro,
      alto: 34,
      saia: 21,
      redondo: 0.36,
      macio: 0.5,
      pende: [0.03, 0.025],
      treme: 1.7,
      quebras: desenho.quebras,
      covas: desenho.covas,
      dobras: desenho.dobras,
      enterrada: desenho.enterrada,
      numero: c.semente + 1,
    })
    cena.sombras.push(contato(semAParteEnterrada(pronta), 0.28))
    cena.partes.push(c.peca(pronta.forma, { classe: 'pedra', pedra: 'granito', rgb: escada[2] }, { bisel: 1.8, contorno: 0.18, tom, semente: 1, textura: texturaDaPedraSolta(pronta, escada, { grao: 0.62, fio: 0.22, pe: 0.16, acabar: gasta ? musgo(qual) : undefined }) }))
    if (gasta || COM_TRINCA.includes(qual)) porTrinca(c, cena, desenho.trinca, pronta.forma, escada)
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 1.2, sombra: 'deitada', montar })
}

export const carimbo = pedra('pedra-grande', 'Pedra grande', GRANITO)
export const ardosia = pedra('pedra-grande-ardosia', 'Pedra grande de ardósia', ARDOSIA)
export const terra = pedra('pedra-grande-terra', 'Pedra grande de terra', TERRA)
/** A mesma pedra em arenito, para deserto, praia e cânion. */
export const areia = pedra('pedra-grande-areia', 'Pedra grande de arenito', ARENITO)
/** Rachada e com musgo, para mata e ruína. */
export const gasta = pedra('pedra-grande-gasta', 'Pedra grande com musgo', GRANITO, true)

export const paleta: readonly Rgb[] = [...GRANITO, ...ARDOSIA, ...TERRA, ...ARENITO, ...MUSGO]
