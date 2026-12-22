/**
 * GALHOS QUE SAEM DA COPA (22/12/2026): a ponta de galho sem folha que aparece por debaixo da copa e tira dela a cara de
 * bola. Como lê a 25% de zoom: um risco escuro e torto que se abre em forquilha.
 *
 * Vai por baixo da copa, com o pé escondido. Sem giro, o pé fica à esquerda. Por isso o pé some aos poucos em vez de
 * acabar num corte: posto com folga, o corte claro lia como lenha no chão, não como galho da árvore.
 */
import { passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena, Textura } from '../../texturas/meioTermo/moveis/motor'
import { crescer, encosta, girado, madeira, noQuadro, texturaDoGalho, type Braco, type CoresDoGalho, type Galho } from './_arvoresNuas'
import { sorteioDaPeca } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASA = 56

/** A mesma casca das copas abertas. */
const CASCA: CoresDoGalho = { escada: ['#41332d', '#574439', '#755f50', '#957d6a', '#b79f8a'].map(rgb) }
const NO_INVERNO: CoresDoGalho = { escada: ['#3e353a', '#54484e', '#6f6269', '#8c7e86', '#aa9ea5'].map(rgb), neve: { neve: rgb('#e4ecf2'), sombra: rgb('#b4c5d5'), cobre: [0.3, 0.76] } }

/** Uma haste: de onde sai (px, com a copa à esquerda) e como anda. */
interface Haste {
  readonly de: Ponto
  readonly braco: Braco
}

type Sorteio = (i: number, k: number) => number
type Feitio = (semente: number, sorte: Sorteio) => readonly Haste[]

/** O pé do galho, em px do meio do quadro: some debaixo da copa. */
const PE = -47
/** Em quantos px o pé some, e em quantos sai da sombra da copa. */
const SOME = 11
const SAI_DA_SOMBRA = 26

/** Forquilha curta: um pé grosso que logo se abre em dois braços iguais. */
const forquilha: Feitio = (semente, sorte) => [
  {
    de: [PE, 0],
    braco: { rumo: (semente % 2 === 0 ? -1 : 1) * (5 + 9 * sorte(1, 1)), alcance: 88 + 6 * sorte(1, 2), grosso: 7.4, filhas: 1.05, onda: { balanco: 0.62 + 0.14 * sorte(1, 3), quina: semente % 4 === 3 ? 0.8 : 0.15, voltas: 1.15 + 0.25 * sorte(1, 4), fase: (semente % 2 === 0 ? 0.06 : 0.56) + 0.08 * sorte(1, 5) } },
  },
]

/** Galho comprido: anda em cobra até a ponta, com as filhas curtas. */
const comprido: Feitio = (semente, sorte) => [
  {
    de: [PE - 6, 0],
    braco: { rumo: (sorte(1, 1) - 0.5) * 12, alcance: 104 + 4 * sorte(1, 2), grosso: 6.6, filhas: 0.62, onda: { balanco: 0.56 + 0.2 * sorte(1, 3), quina: semente % 3 === 1 ? 0.85 : 0, voltas: 1.5 + 0.45 * sorte(1, 4), fase: sorte(1, 5) } },
  },
]

/** Feixe: três galhos que saem juntos e abrem em leque. */
const feixe: Feitio = (_semente, sorte) =>
  [1, 0, 2].map((i): Haste => ({
    de: [PE + 2 * Math.abs(i - 1), (i - 1) * 8],
    braco: { rumo: (i - 1) * (27 + 7 * sorte(i, 1)) + (sorte(i, 6) - 0.5) * 8, alcance: (i === 1 ? 92 : 78) + 6 * sorte(i, 2), grosso: i === 1 ? 5.2 : 4.4, filhas: 0.6, onda: { balanco: 0.42 + 0.2 * sorte(i, 3), quina: sorte(i, 7) < 0.3 ? 0.8 : 0.1, voltas: 1.2 + 0.4 * sorte(i, 4), fase: sorte(i, 5) } },
  }))

/** Raminhos: cinco ou seis varinhas, cada uma saindo do seu lugar debaixo da copa. */
const raminhos: Feitio = (semente, sorte) => {
  const quantos = 5 + (semente % 2)
  return Array.from({ length: quantos }, (_v, i): Haste => {
    const abre = i / (quantos - 1) - 0.5
    return {
      de: [PE + 14 * Math.abs(abre), abre * 44 + (sorte(i, 8) - 0.5) * 4],
      braco: { rumo: abre * 56 + (sorte(i, 1) - 0.5) * 14, alcance: 90 - 44 * Math.abs(abre) - 22 * sorte(i, 2), grosso: 2.3 + 0.9 * sorte(i, 6), filhas: 0.6, onda: { balanco: 0.36 + 0.24 * sorte(i, 3), quina: 0.1, voltas: 1.1 + 0.4 * sorte(i, 4), fase: sorte(i, 5) } },
    }
  })
}

function porGalhos(c: ContextoDoCarimbo, cena: Cena, j: { readonly feitio: Feitio; readonly cores: CoresDoGalho; readonly casas: number; readonly salto: number }): void {
  cena.corDoPiso = j.cores.escada[0]
  const sorte = sorteioDaPeca(c.semente, 15100 + j.salto)
  const quadro = (j.casas * CASA) / 2 - 0.5
  const feitos: Galho[] = []
  j.feitio(c.semente, sorte).forEach(({ de, braco }, n) => {
    const antes = [...feitos]
    feitos.push(...crescer(de, braco, sorte, n + 1, (g) => noQuadro(g, quadro) && !encosta(g, antes, de, 20, 2.5)))
  })
  const m = madeira(feitos.map((g) => girado(g, c.giro)), 6)
  const casca = texturaDoGalho(m, j.cores)
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const textura: Textura = (u, v, x, y, p, s, escala) => {
    casca(u, v, x, y, p, s, escala)
    const doPe = x * co + y * si - PE + 4
    s[5] *= passoSuave(0, SOME, doPe)
    s[3] -= 0.34 * (1 - passoSuave(SOME * 0.6, SAI_DA_SOMBRA, doPe))
  }
  cena.partes.push(c.peca(m.forma, { classe: 'liso', rgb: j.cores.escada[2] }, { textura, bisel: 1.8, contorno: 0.16, semente: 3 }))
}

const galhos = (id: string, nome: string, casas: number, feitio: Feitio, cores: CoresDoGalho, salto: number): CarimboPintado =>
  carimboPintado({ id, nome, casas, altura: 1, sombra: 'deitada', montar: (c, cena) => porGalhos(c, cena, { feitio, cores, casas, salto }) })

export const carimbo = galhos('galhos-nus', 'Forquilha que sai da copa', 1.8, forquilha, CASCA, 0)
export const longo = galhos('galhos-nus-comprido', 'Galho comprido que sai da copa', 2, comprido, CASCA, 100)
export const emFeixe = galhos('galhos-nus-feixe', 'Feixe de galhos que sai da copa', 1.8, feixe, CASCA, 200)
export const finos = galhos('galhos-nus-raminhos', 'Raminhos que saem da copa', 1.8, raminhos, CASCA, 300)
/** As quatro formas, uma a cada giro: na neve o galho é o que mais aparece. */
export const nevado = galhos('galhos-nus-nevados', 'Galhos com neve que saem da copa', 2, (semente, sorte) => [forquilha, feixe, comprido, raminhos][semente % 4](semente, sorte), NO_INVERNO, 400)

export const paleta: readonly Rgb[] = [...CASCA.escada, ...NO_INVERNO.escada, rgb('#e4ecf2'), rgb('#b4c5d5')]
