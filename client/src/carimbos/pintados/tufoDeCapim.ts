/**
 * TUFO DE CAPIM (22/12/2026): a moitinha rente vista de cima, para quina de muro, junta de laje, meio-fio e beira de
 * trilha. Como lê a 25% de zoom: um tufinho verde torto, de miolo claro e volta escura.
 *
 * Um lado é sempre mais cheio: o mestre põe metade em cima da borda e metade caindo para fora. É rente ao chão: a
 * sombrinha é pintada aqui, o programa não faz outra. A lâmina e a moita estão em `_capimETufos.ts`.
 *
 * O tufo comprido, de beira, é uma fila de moitas pequenas e tortas. Já foi uma fila só de lâminas caindo para os dois
 * lados: a 64 px virava uma escadinha de riscos.
 *
 * O de quina e o de junta são outros carimbos porque têm lado certo. Misturados com os redondos, eles só saíam virados
 * para dois dos quatro cantos, e a junta caía torta na laje, que nunca gira.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { PISO_DA_FOLHA, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { ateABeira, ateOQuadro, porMoitas, type Moita } from './_capimETufos'
import { porFolha, sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56
const CASAS = 0.7
const CASAS_DA_QUINA = 0.9
const CASAS_DA_JUNTA = 1
const RETO = Math.PI / 2

const VERDES: readonly Rgb[] = ['#3f7442', '#4c8547', '#5f994f', '#76a959', '#90ba6c', '#a6c77f'].map(rgb)
const OLIVAS: readonly Rgb[] = ['#43602f', '#517235', '#66883e', '#809a4c', '#99ae5f', '#b1c178'].map(rgb)

/** Uma moita do desenho, antes do giro: o lugar e o raio são frações do meio lado do quadro. */
interface Posta extends Omit<Moita, 'rumo'> {
  /** Quanto o lado cheio dela foge do rumo do carimbo. */
  readonly vira: number
}

/** Os oito tufos. O lado cheio é +x. */
const TUFOS: readonly { readonly moitas: readonly Posta[]; readonly soltas?: boolean }[] = [
  { moitas: [{ x: -0.08, y: 0, raio: 0.9, laminas: 66, vira: 0, abre: VOLTA }] },
  { moitas: [{ x: -0.26, y: -0.12, raio: 0.62, laminas: 42, vira: 0.5, abre: VOLTA }, { x: 0.4, y: 0.3, raio: 0.42, laminas: 26, vira: 0.4, abre: VOLTA }] },
  { moitas: [{ x: -0.36, y: 0.02, raio: 1.12, laminas: 58, vira: 0, abre: 4.4 }], soltas: true },
  { moitas: [{ x: -0.44, y: -0.28, raio: 0.66, laminas: 9, vira: -0.5, abre: 2.4 }, { x: 0.3, y: -0.3, raio: 0.52, laminas: 8, vira: 0.3, abre: 2.4 }, { x: -0.04, y: 0.36, raio: 0.7, laminas: 10, vira: 1, abre: 2.4 }] },
  { moitas: [{ x: -0.06, y: -0.52, raio: 0.42, laminas: 24, vira: -0.6, abre: VOLTA }, { x: 0.08, y: 0, raio: 0.52, laminas: 30, vira: 0.1, abre: VOLTA }, { x: -0.04, y: 0.54, raio: 0.38, laminas: 22, vira: 0.7, abre: VOLTA }] },
  { moitas: [{ x: -0.04, y: 0, raio: 0.58, laminas: 40, vira: 0, abre: VOLTA }] },
  { moitas: [{ x: -0.34, y: -0.04, raio: 1, laminas: 46, vira: 0.1, abre: 3.6 }, { x: -0.4, y: 0.34, raio: 0.44, laminas: 20, vira: 1.6, abre: 4 }], soltas: true },
  { moitas: [{ x: 0, y: -0.46, raio: 0.46, laminas: 26, vira: -0.3, abre: VOLTA }, { x: -0.1, y: 0.14, raio: 0.38, laminas: 20, vira: 0, abre: VOLTA }, { x: 0.08, y: 0.6, raio: 0.36, laminas: 18, vira: 0.4, abre: VOLTA }] },
]

/** As folhas que caíram do lado cheio: o lugar (frações do meio lado, antes do giro), o rumo e o comprimento (px). */
const SOLTAS = [[0.8, -0.34, 1.9, 5.4], [0.86, 0.3, -0.7, 4.6], [0.5, 0.74, 0.4, 5]] as const

function porFolhasSoltas(c: ContextoDoCarimbo, cena: Cena, verdes: readonly Rgb[], raio: number): void {
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const sorte = sorteioDaPeca(c.semente, 6200)
  SOLTAS.forEach(([x, y, vira, comprimento], i) => {
    const rumo = c.giro + vira + (sorte(i, 1) - 0.5)
    const px = (x * co - y * si) * raio - Math.cos(rumo) * comprimento * 0.5
    const py = (x * si + y * co) * raio - Math.sin(rumo) * comprimento * 0.5
    porFolha(c, cena, { x: px, y: py, rumo, comprimento, largura: 2.1, curva: (sorte(i, 2) - 0.5) * 0.7, bojo: 0.2, cheia: 0.1 }, tomDaEscada(verdes, 1.8 + 1.4 * sorte(i, 3)), {
      bisel: 0.5,
      contorno: 0.1,
      nervura: 0,
      semente: 300 + i,
      projeta: { dist: 1.1, forca: 0.24, suave: 0.8 },
    })
  })
}

function tufo(id: string, nome: string, verdes: readonly Rgb[]): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    const { moitas, soltas = false } = TUFOS[c.semente % TUFOS.length]
    const raio = (CASAS * PX) / 2
    const co = Math.cos(c.giro)
    const si = Math.sin(c.giro)
    cena.corDoPiso = PISO_DA_FOLHA
    porMoitas(c, cena, verdes, moitas.map((m) => ({ ...m, x: (m.x * co - m.y * si) * raio, y: (m.x * si + m.y * co) * raio, raio: m.raio * raio, rumo: c.giro + m.vira })), (x, y, r) => ateABeira(x, y, r, raio * 0.98))
    if (soltas) porFolhasSoltas(c, cena, verdes, raio)
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 0, sombra: 'nenhuma', montar })
}

/** Uma moita encostada: `anda` ao longo do muro, em frações do lado do quadro, e o raio dela na mesma medida. */
type Encostada = readonly [anda: number, raio: number]

/** No canto: a moita grande na quina e as menores que correm por um muro (`anda` > 0) e pelo outro (< 0). */
const NO_CANTO: readonly Encostada[] = [[0, 0.46], [0.13, 0.42], [-0.12, 0.42], [0.27, 0.34], [-0.25, 0.31], [0.41, 0.26], [-0.37, 0.21], [0.55, 0.17], [-0.48, 0.13]]
/** Na parede reta, do meio dela para os lados. */
const NA_PAREDE: readonly Encostada[] = [[-0.41, 0.16], [-0.3, 0.24], [-0.17, 0.36], [-0.06, 0.25], [0.07, 0.31], [0.17, 0.39], [0.29, 0.23], [0.4, 0.18]]
/** Quantas lâminas tem a moita encostada, por fração do lado que o raio dela mede. */
const LAMINAS_POR_RAIO = 52
/** O quanto o pé fica para fora do muro, e a abertura da moita encostada: nenhuma lâmina entra na parede. */
const FOLGA_DO_MURO = 0.035
const ABRE_NO_MURO = 2.3
const ABRE_NA_QUINA = 1.7

/**
 * O tufo de lado certo. Como na teia de canto, nos giros de 90 graus ele nasce no canto exato do quadro e abre para
 * dentro dos dois muros; nos do meio (45, 135...) nasce no meio do lado, ao pé da parede reta.
 */
function montarQuina(c: ContextoDoCarimbo, cena: Cena): void {
  const lado = CASAS_DA_QUINA * PX
  const noCanto = c.semente % 2 === 0
  // Um desenho em cada dois troca o lado que corre mais.
  const troca = c.semente % 4 < 2 ? 1 : -1
  // Sem giro, o canto é o de cima à esquerda e o tufo abre para baixo à direita: a mesma régua da teia de canto.
  const meio = Math.PI / 4 + c.giro
  // Do meio do quadro ao canto é meia diagonal; ao pé da parede, meio lado.
  const recuo = noCanto ? Math.SQRT1_2 : 0.5
  const sorte = sorteioDaPeca(c.semente, 6500)
  const moitas = (noCanto ? NO_CANTO : NA_PAREDE).map(([anda, tamanho], i): Moita => {
    const s = anda === 0 ? 0 : anda * troca + (sorte(i, 1) - 0.5) * 0.06
    const sinal = Math.sign(s)
    const naQuina = noCanto && s === 0
    const raio = tamanho * (0.86 + 0.28 * sorte(i, 2))
    // Para onde o muro corre e para onde fica a sala. No canto são dois muros, um de cada lado da diagonal.
    const corre = noCanto ? meio + sinal * (Math.PI / 4) : meio + RETO
    const dentro = noCanto ? corre - sinal * RETO : meio
    const passo = noCanto ? Math.abs(s) : s
    const solta = naQuina ? FOLGA_DO_MURO * Math.SQRT2 : FOLGA_DO_MURO
    return {
      x: (Math.cos(corre) * passo + Math.cos(dentro) * solta - Math.cos(meio) * recuo) * lado,
      y: (Math.sin(corre) * passo + Math.sin(dentro) * solta - Math.sin(meio) * recuo) * lado,
      raio: raio * lado,
      laminas: Math.round(LAMINAS_POR_RAIO * raio),
      // Longe da quina a moita se deita para fora dela.
      rumo: dentro + sinal * (noCanto ? 0.38 : 0.12) + (sorte(i, 3) - 0.5) * 0.4,
      abre: naQuina ? ABRE_NA_QUINA : ABRE_NO_MURO,
    }
  })
  cena.corDoPiso = PISO_DA_FOLHA
  porMoitas(c, cena, VERDES, moitas, (x, y, r) => ateOQuadro(x, y, r, lado / 2))
}

/** Os braços de cada desenho da junta, em quartos de volta: a cruz, a fresta reta e o T, que é a junta do tijolo. */
const BRACOS: readonly (readonly number[])[] = [[0, 1, 2, 3], [0, 2], [0, 1, 2, 3], [0, 2], [0, 1, 2], [0, 2], [1, 2, 3], [0, 2]]
/** Quão longe vai cada braço, em frações do meio lado do quadro: iguais, liam como flor. */
const VAI_ATE = [0.94, 0.72, 0.84, 0.6] as const
const MOITAS_DO_BRACO = 4
/** A chance de faltar uma moita no braço: a fresta cheia de ponta a ponta lia como guirlanda. */
const FALHA_NO_BRACO = 0.22

/**
 * O capinzinho da fresta: moitas miúdas com o pé na linha da junta, a maior no meio. A laje do programa nunca gira, então
 * o carimbo cai no giro reto mais perto.
 */
function montarJunta(c: ContextoDoCarimbo, cena: Cena): void {
  const meio = (CASAS_DA_JUNTA * PX) / 2
  const reto = Math.round(c.giro / RETO) * RETO
  const sorte = sorteioDaPeca(c.semente, 6400)
  const bracos = BRACOS[c.semente % BRACOS.length]
  const moitas: Moita[] = bracos.flatMap((b) =>
    Array.from({ length: MOITAS_DO_BRACO }, (_, k) => k).filter((k) => k === 0 || sorte(b * 9 + k, 4) >= FALHA_NO_BRACO).map((k): Moita => {
      const eixo = reto + b * RETO
      const anda = ((k + 0.75 + (sorte(b * 9 + k, 1) - 0.5) * 0.7) / MOITAS_DO_BRACO) * VAI_ATE[(b + c.semente) % VAI_ATE.length] * meio
      const deLado = (sorte(b * 9 + k, 2) - 0.5) * 1.4
      return {
        x: Math.cos(eixo) * anda - Math.sin(eixo) * deLado,
        y: Math.sin(eixo) * anda + Math.cos(eixo) * deLado,
        raio: (10.4 - 1.3 * k) * (0.6 + 0.6 * sorte(b * 9 + k, 3)),
        laminas: 11,
        rumo: eixo,
        abre: VOLTA,
      }
    }),
  )
  cena.corDoPiso = PISO_DA_FOLHA
  porMoitas(c, cena, VERDES, [...moitas, { x: 0, y: 0, raio: bracos.length > 2 ? 13.5 : 10.5, laminas: 28, rumo: reto, abre: VOLTA }], (x, y, r) => ateOQuadro(x, y, r, meio))
}

export const carimbo = tufo('tufo-de-capim', 'Tufo de capim', VERDES)
/** O mesmo tufo em oliva, para o mato mais seco e o pé de muro velho. */
export const oliva = tufo('tufo-de-capim-oliva', 'Tufo de capim oliva', OLIVAS)
/** O de lado certo: canto nos giros de 90 graus, pé de parede nos do meio. */
export const quina = carimboPintado({ id: 'tufo-de-capim-de-quina', nome: 'Capim de quina', casas: CASAS_DA_QUINA, altura: 0, sombra: 'nenhuma', montar: montarQuina })
/** O de piso de laje: a cruz e o T nos giros de 90 graus, a fresta reta nos do meio. */
export const junta = carimboPintado({ id: 'tufo-de-capim-na-junta', nome: 'Capim na junta', casas: CASAS_DA_JUNTA, altura: 0, sombra: 'nenhuma', montar: montarJunta })

export const paleta: readonly Rgb[] = [...VERDES, ...OLIVAS]
