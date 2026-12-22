/**
 * TUFO DE CAPIM (22/12/2026): a moitinha rente vista de cima, para quina de muro, junta de laje, meio-fio e beira de
 * trilha. Como lê a 25% de zoom: um tufinho verde torto, de miolo claro e volta escura.
 *
 * As lâminas são finas e curvas e cada uma sai do pé DELA, espalhado no meio da moita: todas de um ponto só faziam uma
 * estrela de agave. Vão em três camadas, a de fora escura e comprida, a do meio, e a de cima clara e curta, e um lado é
 * sempre mais cheio: o mestre põe metade em cima da borda e metade caindo para fora. É rente ao chão: a sombrinha é
 * pintada aqui, o programa não faz outra.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { elipseGirada, type Forma } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { formaDaFolha, porFolha, sorteioDaPeca, tomDaEscada, VOLTA, type Folha } from './_folha'
import { carimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 0.7
const RAIO = (CASAS * 56) / 2

const VERDES: readonly Rgb[] = ['#3f7442', '#4c8547', '#5f994f', '#76a959', '#90ba6c', '#a6c77f'].map(rgb)

/** Um dos oito tufos: a planta dele (roda, quina ou beira), o tamanho e quantas lâminas tem. */
interface Tufo {
  readonly planta: 'roda' | 'quina' | 'beira'
  readonly tamanho: number
  readonly laminas: number
}

const TUFOS: readonly Tufo[] = [
  { planta: 'roda', tamanho: 1, laminas: 66 },
  { planta: 'roda', tamanho: 0.82, laminas: 50 },
  { planta: 'quina', tamanho: 1, laminas: 46 },
  { planta: 'roda', tamanho: 0.94, laminas: 70 },
  { planta: 'beira', tamanho: 1, laminas: 74 },
  { planta: 'roda', tamanho: 0.64, laminas: 38 },
  { planta: 'quina', tamanho: 0.92, laminas: 52 },
  { planta: 'beira', tamanho: 0.9, laminas: 60 },
]

/** As camadas, de baixo para cima: a parte das lâminas, o comprimento (fração do raio), a largura (px) e o tom. */
const CAMADAS = [
  { parte: 0.4, comprimento: 0.84, largura: 2.1, tom: 0.7 },
  { parte: 0.34, comprimento: 0.7, largura: 2, tom: 2.2 },
  { parte: 0.26, comprimento: 0.5, largura: 1.8, tom: 3.8 },
] as const

/** Quanto a lâmina da moita redonda começa antes do meio (fração do raio). */
const RECUO = 0.13

interface Pe {
  readonly x: number
  readonly y: number
  readonly rumo: number
  /** Quanto a lâmina daquele lado cresce. */
  readonly folego: number
}

/** De onde sai a lâmina `t` (0 a 1) e para onde ela vai, no referencial do tufo (o lado cheio é +x). */
function peDaLamina(planta: Tufo['planta'], t: number, h1: number, h2: number, fora: number): Pe {
  if (planta === 'quina') {
    // O pé fica no canto e o leque abre 100 graus para dentro.
    const rumo = (t - 0.5) * 1.75 + (h1 - 0.5) * 0.4
    const longe = 0.3 * h2 * fora
    return { x: -0.66 + Math.cos(rumo) * longe, y: Math.sin(rumo) * longe, rumo, folego: 1.5 + 0.5 * Math.cos(rumo * 1.6) }
  }
  if (planta === 'beira') {
    // Uma fila de pés ao longo da beira, com as lâminas caindo para os dois lados, mais para +x.
    const y = (t * 2 - 1) * 0.62
    const paraFora = h1 < 0.68 ? 0 : Math.PI
    return { x: (h2 - 0.5) * 0.16, y, rumo: paraFora + (h2 - 0.5) * 1.1 + y * (paraFora === 0 ? 0.9 : -0.9), folego: paraFora === 0 ? 0.78 : 0.6 }
  }
  const lugar = t * VOLTA + (h1 - 0.5) * 0.5
  const longe = 0.22 * Math.sqrt(h2) * fora
  const rumo = lugar + (h1 - 0.5) * 0.8
  // A lâmina começa do outro lado do meio: saindo já de fora, a moita ficava com um buraco no centro.
  return { x: -0.08 + Math.cos(lugar) * longe - Math.cos(rumo) * RECUO, y: Math.sin(lugar) * longe * 0.9 - Math.sin(rumo) * RECUO, rumo, folego: 0.86 + 0.2 * Math.cos(lugar) }
}

/** A massa do pé, por baixo das lâminas: nenhum tufo deixa ver o chão no meio. */
function massaDoPe(planta: Tufo['planta'], raio: number, giro: number): Forma {
  const [x, rx, ry] = planta === 'quina' ? [-0.56, 0.16, 0.16] : planta === 'beira' ? [0, 0.12, 0.6] : [-0.08, 0.26, 0.24]
  return elipseGirada(Math.cos(giro) * x * raio, Math.sin(giro) * x * raio, rx * raio, ry * raio, giro)
}

function montar(c: ContextoDoCarimbo, cena: Cena): void {
  const tufo = TUFOS[c.semente % TUFOS.length]
  const raio = RAIO * tufo.tamanho * 0.97
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  cena.corDoPiso = PISO_DA_FOLHA
  cena.partes.push(c.peca(massaDoPe(tufo.planta, raio, c.giro), { classe: 'folha', rgb: VERDES[0] }, { bisel: 0, contorno: 0, suave: 1.5 }))
  CAMADAS.forEach((camada, k) => {
    const sorte = sorteioDaPeca(c.semente, 6100 + k * 17)
    const n = Math.max(3, Math.round(tufo.laminas * camada.parte))
    for (let i = 0; i < n; i += 1) {
      const pe = peDaLamina(tufo.planta, tufo.planta === 'roda' ? i / n : (i + 0.5) / n, sorte(i, 1), sorte(i, 2), 1 - k * 0.25)
      const x = pe.x * raio
      const y = pe.y * raio
      // A ponta nunca passa do raio: a lâmina comprida demais encurta.
      const sobra = raio * 0.97 - Math.hypot(x, y) * Math.max(0, Math.cos(Math.atan2(y, x) - pe.rumo))
      const comprimento = Math.min(sobra, camada.comprimento * raio * pe.folego * (0.74 + 0.42 * sorte(i, 3)))
      const f: Folha = {
        x: x * co - y * si,
        y: x * si + y * co,
        rumo: c.giro + pe.rumo,
        comprimento,
        largura: camada.largura * (0.8 + 0.35 * sorte(i, 4)),
        curva: (sorte(i, 5) - 0.5) * 1.15,
        bojo: 0.5,
        cheia: 0,
      }
      if (k < 2) cena.sombras.push({ forma: formaDaFolha(f), z: 3.4 - k, suave: 1.3, forca: 0.22 })
      porFolha(c, cena, f, tomDaEscada(VERDES, camada.tom + (sorte(i, 6) - 0.5) * 1.2), {
        bisel: 0.5,
        contorno: 0.1,
        dobra: 0.08,
        nervura: 0,
        semente: 100 + k * 40 + i,
        projeta: { dist: 1.1, forca: 0.24, suave: 0.8 },
      })
    }
  })
}

export const carimbo = carimboPintado({ id: 'tufo-de-capim', nome: 'Tufo de capim', casas: CASAS, altura: 0, sombra: 'nenhuma', montar })

export const paleta: readonly Rgb[] = VERDES
