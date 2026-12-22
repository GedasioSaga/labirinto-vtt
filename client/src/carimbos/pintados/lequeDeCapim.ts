/**
 * LEQUE DE CAPIM (22/12/2026): lâminas que saem de um pé e se deitam para um lado só, para o pé da pedra, do muro e da
 * árvore e para riscar o campo. Como lê a 25% de zoom: uma mãozinha verde aberta, apontando para onde o giro manda.
 *
 * Tem lado certo: sem giro, ele abre para a direita. São três carimbos do mesmo feitio: o marcado; o apagado, quase da cor
 * do chão; e a fileira, para a beira da trilha, que sem giro corre de cima a baixo do quadro e se deita para a direita. É
 * rente ao chão: a sombrinha é pintada aqui, o programa não faz outra.
 *
 * O que não serviu: mancha escura no pé (lia como buraco), lâminas em ordem (leque de papel), a fileira montada pé por pé
 * (centopeia) e a fileira com as costas cortadas retas (capim visto de lado).
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { PISO_DA_FOLHA, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { ateABeira, porLamina, type Lamina, type TintaDaLamina } from './_capimETufos'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 0.7
const CASAS_DA_FILEIRA = 1.6
const PX = 56

interface CoresDoLeque {
  readonly escada: readonly Rgb[]
  readonly fio: Rgb
  readonly seca: Rgb
}

const MARCADO: CoresDoLeque = { escada: ['#35622f', '#427636', '#528b3e', '#6aa14a', '#87b45d', '#a3c574'].map(rgb), fio: rgb('#c2d893'), seca: rgb('#c0b060') }
const APAGADO: CoresDoLeque = { escada: ['#437c45', '#4f8d4a', '#5a9a4f', '#6cab58', '#86bd68', '#9fcd7e'].map(rgb), fio: rgb('#b9dc93'), seca: rgb('#c9c275') }

/** Um pé do desenho: o lugar (frações do raio do quadro, antes do giro), para onde vira e as lâminas dele. */
interface Pe {
  readonly x: number
  readonly y: number
  /** Quanto foge do rumo do carimbo, em radianos. */
  readonly vira: number
  readonly laminas: number
  /** O comprimento da lâmina do meio (fração do raio) e a abertura inteira do leque, em radianos. */
  readonly comprimento: number
  readonly abre: number
}

interface Jeito {
  readonly raio: number
  readonly cores: CoresDoLeque
  readonly largura: number
  readonly alfa: number
  readonly sombra: number
  /** Do tom do pé do leque ao das lâminas de cima. */
  readonly tom: readonly [number, number]
  /** A chance de um pé ter uma lâmina seca: nunca mais de uma. */
  readonly secas: number
}

/** Lâmina mais curta que isto (px) nunca é seca: vira um caroço amarelo. */
const COMPRIMENTO_DA_SECA = 11

interface LaminaPronta {
  readonly forma: Lamina
  readonly tinta: TintaDaLamina
  /** De 0 (embaixo de todas) a 1 (por cima). */
  readonly alta: number
  readonly semente: number
}

/** As lâminas de um pé, com a cor e a altura de cada uma. */
function laminasDoPe(c: ContextoDoCarimbo, jeito: Jeito, pe: Pe, numero: number): LaminaPronta[] {
  const { raio, cores } = jeito
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const px = (pe.x * co - pe.y * si) * raio
  const py = (pe.x * si + pe.y * co) * raio
  const eixo = c.giro + pe.vira
  const sorte = sorteioDaPeca(c.semente, 8600 + numero * 29)
  const n = pe.laminas
  const seca = sorte(0, 5) < jeito.secas ? Math.floor(sorte(1, 5) * n) : -1
  // Quem fica por cima é sorteado: em ordem, as lâminas liam como leque de papel.
  const ordem = Array.from({ length: n }, (_, i) => i).sort((p, q) => sorte(p, 9) - sorte(q, 9))
  return ordem.map((i, k): LaminaPronta => {
    const lugar = n === 1 ? 0 : (i + (sorte(i, 1) - 0.5) * 0.6) / (n - 1) - 0.5
    const rumo = eixo + lugar * pe.abre
    const x = px + (sorte(i, 2) - 0.5) * 2.4 - Math.sin(eixo) * lugar * 3
    const y = py + (sorte(i, 3) - 0.5) * 2.4 + Math.cos(eixo) * lugar * 3
    const quer = pe.comprimento * raio * (1 - lugar * lugar) * (0.72 + 0.34 * sorte(i, 4))
    const comprimento = Math.min(quer, ateABeira(x, y, rumo, raio * 0.97))
    const virada = Math.cos(rumo) * LUZ_X + Math.sin(rumo) * LUZ_Y
    const alta = n === 1 ? 1 : (k + 0.4 * sorte(i, 10)) / n
    const cor = tomDaEscada(cores.escada, jeito.tom[0] + (jeito.tom[1] - jeito.tom[0]) * alta + 0.5 * virada + (sorte(i, 6) - 0.5) * 0.7)
    // A lâmina curta é também mais fina: com a largura das outras ela lia como broto gordo.
    const largura = jeito.largura * (0.82 + 0.34 * sorte(i, 7)) * Math.min(1, 0.5 + comprimento / 30)
    return {
      // Ela cai para fora: sai do pé perto do meio do leque e abre no caminho.
      forma: { x, y, rumo, comprimento, largura, arco: -lugar * 0.3 + (sorte(i, 8) - 0.5) * 0.1, bojo: 0.55 },
      tinta: {
        cor,
        fio: misturar(cor, cores.fio, 0.6),
        forcaDoFio: 0.55,
        dobra: 0.11,
        fundo: cores.escada[0],
        pe: 0.6,
        nasce: 0.24,
        // A seca é verde no pé e amarela dali para a ponta: amarela inteira, lia como casca de banana.
        ...(i === seca && comprimento > COMPRIMENTO_DA_SECA ? { ponta: { cor: cores.seca, desde: 0.22, forca: 0.9 } } : {}),
      },
      alta,
      semente: numero * 60 + i + 2,
    }
  })
}

/** Põe os pés todos de uma vez, com as lâminas misturadas pela altura: pé por pé, a fileira lia como centopeia. */
function porLeques(c: ContextoDoCarimbo, cena: Cena, jeito: Jeito, pes: readonly Pe[]): void {
  cena.corDoPiso = PISO_DA_FOLHA
  const todas = pes.flatMap((pe, numero) => laminasDoPe(c, jeito, pe, numero)).sort((p, q) => p.alta - q.alta)
  for (const l of todas) {
    porLamina(c, cena, l.forma, l.tinta, { semente: l.semente, alto: 2.4 + 1.6 * l.alta, sombra: jeito.sombra, bisel: 0.4, contorno: 0.06, projeta: 0.22 * jeito.alfa, alfa: jeito.alfa })
  }
}

const RAIO = (CASAS * PX) / 2
const JEITO_MARCADO: Jeito = { raio: RAIO, cores: MARCADO, largura: 2.7, alfa: 1, sombra: 0.24, tom: [1.2, 3.6], secas: 0.3 }
const JEITO_APAGADO: Jeito = { raio: RAIO, cores: APAGADO, largura: 2.3, alfa: 0.8, sombra: 0.12, tom: [0.4, 2.4], secas: 0.45 }

const LEQUES: readonly (readonly Pe[])[] = [
  [{ x: -0.62, y: 0, vira: 0, laminas: 8, comprimento: 1.4, abre: 1.9 }],
  [
    { x: -0.5, y: -0.36, vira: -0.1, laminas: 7, comprimento: 1.15, abre: 1.7 },
    { x: -0.3, y: 0.5, vira: 0.25, laminas: 4, comprimento: 0.75, abre: 1.2 },
  ],
  [{ x: -0.6, y: 0.06, vira: -0.06, laminas: 7, comprimento: 1.45, abre: 1.5 }],
  [
    { x: -0.62, y: 0.02, vira: 0, laminas: 6, comprimento: 1.05, abre: 1.6 },
    { x: 0.02, y: -0.5, vira: -0.2, laminas: 4, comprimento: 0.7, abre: 1.2 },
    { x: 0.08, y: 0.46, vira: 0.2, laminas: 4, comprimento: 0.66, abre: 1.2 },
  ],
  [{ x: -0.58, y: -0.04, vira: 0.05, laminas: 9, comprimento: 1.35, abre: 2.2 }],
  [
    { x: -0.5, y: 0.34, vira: 0.12, laminas: 7, comprimento: 1.2, abre: 1.7 },
    { x: -0.34, y: -0.52, vira: -0.3, laminas: 4, comprimento: 0.7, abre: 1.1 },
  ],
  [{ x: -0.5, y: 0, vira: 0.08, laminas: 9, comprimento: 1.3, abre: 2.5 }],
  [
    { x: -0.55, y: 0.1, vira: 0.04, laminas: 8, comprimento: 1.25, abre: 1.8 },
    { x: -0.1, y: -0.58, vira: -0.15, laminas: 3, comprimento: 0.62, abre: 0.9 },
  ],
]

/** Os riscos: de duas a quatro lâminas em V, soltos, em par e em trio. */
const RISCOS: readonly (readonly Pe[])[] = [
  [
    { x: -0.55, y: -0.3, vira: 0, laminas: 3, comprimento: 1, abre: 1 },
    { x: -0.1, y: 0.46, vira: 0.2, laminas: 2, comprimento: 0.7, abre: 0.8 },
  ],
  [{ x: -0.55, y: 0, vira: 0, laminas: 5, comprimento: 1.2, abre: 1.7 }],
  [
    { x: -0.62, y: 0.16, vira: 0.1, laminas: 3, comprimento: 0.85, abre: 1.1 },
    { x: 0.02, y: -0.44, vira: -0.1, laminas: 3, comprimento: 0.72, abre: 1 },
    { x: 0.1, y: 0.5, vira: 0.15, laminas: 2, comprimento: 0.6, abre: 0.8 },
  ],
  [{ x: -0.6, y: 0, vira: 0, laminas: 4, comprimento: 1.25, abre: 1.3 }],
  [
    { x: -0.5, y: 0.34, vira: 0.1, laminas: 4, comprimento: 1, abre: 1.3 },
    { x: -0.05, y: -0.5, vira: -0.2, laminas: 2, comprimento: 0.66, abre: 0.7 },
  ],
  [{ x: -0.55, y: 0.05, vira: -0.05, laminas: 6, comprimento: 1.2, abre: 2 }],
  [
    { x: -0.6, y: -0.2, vira: -0.05, laminas: 3, comprimento: 0.9, abre: 1.1 },
    { x: -0.02, y: 0.4, vira: 0.1, laminas: 3, comprimento: 0.75, abre: 1 },
    { x: 0.3, y: -0.5, vira: -0.1, laminas: 2, comprimento: 0.5, abre: 0.8 },
  ],
  [{ x: -0.5, y: 0, vira: 0, laminas: 2, comprimento: 1.1, abre: 0.7 }],
]

function leque(id: string, nome: string, jeito: Jeito, desenhos: readonly (readonly Pe[])[]): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 0,
    sombra: 'nenhuma',
    montar: (c, cena) => porLeques(c, cena, jeito, desenhos[c.semente % desenhos.length]),
  })
}

/** Quantos pés tem a fileira. */
const PES_DA_FILEIRA = 10
const PES_DE_TRAS = 6

/** A fileira: pés em linha ondulada, uns grandes e uns ralos, todos deitados para o mesmo lado. */
function fila(semente: number): Pe[] {
  const sorte = sorteioDaPeca(semente, 8900)
  const onda = sorte(0, 1) * Math.PI * 2
  const frente = Array.from({ length: PES_DA_FILEIRA }, (_, i): Pe => {
    const y = ((i + 0.5 + (sorte(i, 2) - 0.5) * 0.7) / PES_DA_FILEIRA) * 2 - 1
    const x = 0.09 * Math.sin(y * 4.2 + onda) - 0.2
    // Nas pontas ela míngua: a fileira encosta na outra sem degrau.
    const cheia = (1 - 0.4 * Math.abs(y) ** 3) * (0.72 + 0.4 * sorte(i, 5))
    return { x, y: y * 0.86, vira: (sorte(i, 3) - 0.5) * 0.7 + y * 0.35, laminas: 5 + Math.floor(sorte(i, 4) * 3), comprimento: 0.52 * cheia, abre: 1.3 + 0.7 * sorte(i, 6) }
  })
  // Uns pés miúdos virados para trás: sem eles a fileira tinha um lado cortado a faca e lia como capim visto de lado.
  const costas = Array.from({ length: PES_DE_TRAS }, (_, i): Pe => {
    const y = ((i + 0.3 + 0.5 * sorte(i, 12)) / PES_DE_TRAS) * 2 - 1
    return { x: 0.09 * Math.sin(y * 4.2 + onda) - 0.17, y: y * 0.8, vira: Math.PI + (sorte(i, 13) - 0.5) * 1.2, laminas: 2 + Math.floor(sorte(i, 14) * 2.5), comprimento: 0.24 + 0.1 * sorte(i, 15), abre: 1.2 }
  })
  return [...costas, ...frente]
}

const JEITO_DA_FILEIRA: Jeito = { ...JEITO_MARCADO, raio: (CASAS_DA_FILEIRA * PX) / 2, largura: 2.4, secas: 0.2 }

export const carimbo = leque('leque-de-capim', 'Leque de capim', JEITO_MARCADO, LEQUES)
/** Quase da cor do chão: meio transparente, para riscar o campo sem chamar o olho. */
export const apagado = leque('leque-de-capim-apagado', 'Riscos de capim', JEITO_APAGADO, RISCOS)
export const fileira = carimboPintado({
  id: 'leque-de-capim-fileira',
  nome: 'Fileira de capim',
  casas: CASAS_DA_FILEIRA,
  altura: 0,
  sombra: 'nenhuma',
  montar: (c, cena) => porLeques(c, cena, JEITO_DA_FILEIRA, fila(c.semente)),
})

export const paleta: readonly Rgb[] = [...MARCADO.escada, MARCADO.fio, MARCADO.seca, ...APAGADO.escada, APAGADO.fio, APAGADO.seca]
