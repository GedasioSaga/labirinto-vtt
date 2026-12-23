/**
 * ESTANTE DE BIBLIOTECA, de meio de sala, vista de cima (22/12/2026, item 16 do goal, família "Estantes que emendam"):
 * a estante de duas caras que faz os corredores da biblioteca. O TAMPO de madeira escura, com dois filetes de moldura em
 * volta e as tábuas no comprimento, e, nos quatro lados, a franja de LOMBADAS saindo por baixo dele, com um poste em
 * cada quina. A `estanteDeLivros` é de parede e tem livro num lado só; esta se olha de qualquer lado.
 *
 * ONDE SE USA: em fileiras, com corredor de 1,5 a 2 casas, faz a biblioteca inteira. Vai de 4 a 12 casas por 0,9 a 1,8:
 * estica ganhando livro e montante, sem deformar lombada nem moldura. Mais comprida de pé, o veio e as tábuas viram.
 *
 * A 25% DE ZOOM sobram a tábua escura com um fio claro em volta e a franja de riscos coloridos: é a franja nos quatro
 * lados que a separa de uma mesa.
 *
 * Sem livro esquecido em cima: numa biblioteca vão dez iguais, lado a lado, e o mesmo livro no mesmo lugar em todas
 * lia como carimbo. O que muda uma da outra são as versões, em `versoes/estanteIlhaVersoes.ts`.
 *
 * Material: `madeira`.
 */
import {
  crescida, ESCURO_DA_ESTANTE, FRANJA, arrumar, madeiraDaEstante, poste, SOMBRA_DO_TAMPO, sombraDaEstante, texturaDaFileira, texturaDoTampoDeIlha,
  trechosNaParede, vaoComLivros, type Livro, type MadeiraDaEstante, type Prateleira,
} from './apoioDasEstantes'
import { liso, type Risco } from './apoioDosLivrosEPapeis'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixa, type Forma, type Ponto } from './formas'
import type { Cena } from './motor'

/** Os quatro lados da estante, na ordem em que se dá a volta: o de cima, o da direita, o de baixo e o da esquerda. */
export type Lado = 0 | 1 | 2 | 3
export const LADOS: readonly Lado[] = [0, 1, 2, 3]

export interface Ilha {
  /** Os meios lados do corpo inteiro (px). */
  readonly hw: number
  readonly hh: number
  /** A largura da franja de livros (px). */
  readonly franja: number
  readonly m: MadeiraDaEstante
}

/** O corpo que enche a pegada; mais rasa que meia casa, a franja afina junto. */
export function ilhaNaPegada(c: ContextoDoMovel, folga = 0): Ilha {
  const [hw, hh] = [c.hw - folga, c.hh - folga]
  return { hw, hh, franja: Math.min(FRANJA, Math.min(hw, hh) * 0.34), m: madeiraDaEstante(c.m.madeira) }
}

/** As pontas da linha do tampo de um lado, com a franja à direita de quem anda por ela. */
function linhaDoLado({ hw, hh, franja }: Ilha, lado: Lado): readonly [Ponto, Ponto] {
  const [a, b] = [hw - franja, hh - franja]
  if (lado === 0) return [[a, -b], [-a, -b]]
  if (lado === 1) return [[a, b], [a, -b]]
  if (lado === 2) return [[-a, b], [a, b]]
  return [[-a, -b], [-a, b]]
}

export interface FileiraDaIlha {
  readonly livros: (prateleira: Prateleira) => readonly Livro[]
  /** Que pedaço do lado tem prateleira, em px a contar da ponta dele (ausente = inteiro). */
  readonly de?: number
  readonly ate?: number
  readonly pele?: Risco
  /** O contorno da fileira que não acaba inteira. */
  readonly forma?: (inteira: Forma) => Forma
}

/** Quanto a fileira entra debaixo do poste (px): o chanfro da ponta dela não aparece. */
const DEBAIXO_DO_POSTE = 1.5

/** A franja de livros de um lado, de poste a poste. */
export function fileiraDaIlha(c: ContextoDoMovel, cena: Cena, ilha: Ilha, lado: Lado, q: FileiraDaIlha): void {
  const [p0, p1] = linhaDoLado(ilha, lado)
  const inteiro = Math.hypot(p1[0] - p0[0], p1[1] - p0[1])
  const [de, ate] = [q.de ?? 0, q.ate ?? inteiro]
  const [trecho] = trechosNaParede([p0, p1], c.giro)
  const prateleira: Prateleira = { comprida: ate - de, pontas: [0, 0] }
  const textura = texturaDaFileira({ trecho, ao: de, tampo: 0, franja: ilha.franja, comprida: ate - de, livros: q.livros(prateleira), m: ilha.m, pele: q.pele })
  const faixa = trecho.faixa(-1, ilha.franja)
  const [q0, q1] = [trecho.em(de > 0 ? de : -DEBAIXO_DO_POSTE, -1), trecho.em(ate < inteiro ? ate : inteiro + DEBAIXO_DO_POSTE, ilha.franja)]
  const corte = caixa(Math.min(q0[0], q1[0]), Math.min(q0[1], q1[1]), Math.max(q0[0], q1[0]), Math.max(q0[1], q1[1]))
  const inteira = q.de === undefined && q.ate === undefined ? faixa : corte
  cena.partes.push(c.peca(q.forma?.(inteira) ?? inteira, liso(ilha.m.gola), { tabua: 0, bisel: 0.8, contorno: 0.16, textura }))
}

/** O poste de uma quina: de que lado ele fica em x e em y. */
export function posteDaIlha(c: ContextoDoMovel, cena: Cena, { hw, hh, franja, m }: Ilha, sx: -1 | 1, sy: -1 | 1, pele?: Risco): void {
  const [x, y] = [sx * (hw - franja / 2), sy * (hh - franja / 2)]
  const meio = franja / 2 - 0.3
  poste(c, cena, crescida(caixa(x - meio, y - meio, x + meio, y + meio), 0.3), m, pele)
}

export interface TampoDaIlha {
  readonly forma?: Forma
  readonly envelope?: boolean
  readonly pele?: Risco
}

/**
 * A semente das tábuas do tampo: em nenhuma largura o tom desce do alto para o pé (descendo, o tampo lia como um cocho), e
 * as emendas de topo ficam longe uma da outra.
 */
const SEMENTE_DAS_TABUAS = 509

/** O tampo, com a moldura em volta; `forma` troca o contorno (o corte da desabada), e a madeira continua a mesma. */
export function tampoDaIlha(c: ContextoDoMovel, cena: Cena, { hw, hh, franja, m }: Ilha, q: TampoDaIlha = {}): void {
  const [a, b] = [hw - franja, hh - franja]
  const textura = texturaDoTampoDeIlha({ x: 0, y: 0, a, b, m, giro: c.giro, sem: SEMENTE_DAS_TABUAS, envelope: q.envelope, pele: q.pele })
  cena.partes.push(c.peca(q.forma ?? caixa(-a, -b, a, b, 0.8), liso(m.campo), { tabua: 0, bisel: 1.1, contorno: 0.12, textura, projeta: SOMBRA_DO_TAMPO }))
}

/** A semente dos livros de cada lado: os dois compridos nunca saem iguais. */
export const SEMENTE_DOS_LIVROS = 6100

export interface IlhaInteira {
  readonly cheia?: number
  readonly envelope?: boolean
  readonly pele?: Risco
  readonly sem?: number
}

/** A estante inteira na pegada: a sombra, as quatro fileiras, os postes e o tampo. */
export function porIlha(c: ContextoDoMovel, cena: Cena, q: IlhaInteira = {}): Ilha {
  const ilha = ilhaNaPegada(c)
  cena.corDoPiso = ESCURO_DA_ESTANTE
  sombraDaEstante(c, cena, caixa(-ilha.hw, -ilha.hh, ilha.hw, ilha.hh, 1))
  for (const lado of LADOS) {
    fileiraDaIlha(c, cena, ilha, lado, { livros: (p) => arrumar(p, vaoComLivros((q.sem ?? SEMENTE_DOS_LIVROS) + lado * 211, q.cheia)), pele: q.pele })
  }
  for (const sx of [-1, 1] as const) for (const sy of [-1, 1] as const) posteDaIlha(c, cena, ilha, sx, sy, q.pele)
  tampoDaIlha(c, cena, ilha, { envelope: q.envelope, pele: q.pele })
  return ilha
}

export const montarEstanteIlha: MontarMovel = (c, cena) => {
  porIlha(c, cena)
}
