/**
 * O RELEVO PARA PINTAR: a mesma forma no editor e na tela da jogadora, com as listas da malha já prontas (o pintor não refaz a
 * conta da altura). Diz também o que mudou de uma para outra, para repintar só aquele pedaço. Pura.
 */
import type { MedidaDaMalha } from '../../regras/caverna/malha'
import { alargar, juntar } from '../../regras/caverna/ruido'
import type { Caixa, Ponto } from '../../regras/cidade/contas'
import type { CaraDoRelevo } from '../../types/mapa/relevo'

/** Escada ou rampa. */
export interface LanceParaPintar {
  readonly que: 'escada' | 'rampa'
  readonly a: Ponto
  readonly b: Ponto
  readonly largura: number
  readonly za: number
  readonly zb: number
}

export interface PonteParaPintar {
  readonly id: string
  readonly que: 'pedra' | 'corda'
  readonly a: Ponto
  readonly b: Ponto
  readonly largura: number
  readonly za: number
  readonly zb: number
  /** A ponta de verdade da ponte está neste pedaço. */
  readonly comeca: boolean
  readonly acaba: boolean
}

/** Chão junto da parede de uma sala, onde a pedra do vizinho estaria se a parede não a segurasse. */
export const PAROU_AQUI = 1
/** O resto do chão da sala: a rocha que parou na parede também não escurece ali. */
export const NA_SALA = 2

export type CaraDaPintura = Pick<CaraDoRelevo, 'sombra' | 'beiraClara' | 'mato' | 'arvores' | 'pedras' | 'nevoa' | 'corDaPedra'>

export interface RelevoParaPintar extends MedidaDaMalha {
  /** Px de mundo por quadrado. */
  readonly grade: number
  readonly H: Int8Array
  /** O chão de cada célula: `tintaDe(plano, material)`. */
  readonly tinta: Uint8Array
  /** O material da pedra de cada célula. */
  readonly rocha: Uint8Array
  readonly beira: Uint8Array
  readonly face: Uint8Array
  /** 1 = rio ou lago do relevo: a água de verdade aparece ali, e a pedra não a cobre. */
  readonly agua: Uint8Array
  /** `PAROU_AQUI`, `NA_SALA` ou 0. */
  readonly parada: Uint8Array
  /** O número da passagem em cada célula, como na malha. */
  readonly pass: Int16Array
  /** O material de onde nasce mato e pedra solta; 0 = ali não nasce nada. */
  readonly mato: Uint8Array
  /** Só na tela da jogadora: 1 = ela já viu. */
  readonly conhecido: Uint8Array | null
  readonly lances: readonly LanceParaPintar[]
  readonly pontes: readonly PonteParaPintar[]
  readonly cara: CaraDaPintura
  /** De que altura a névoa conta. */
  readonly nevoaDe: number
}

/** Quanto a pintura passa de onde o chão muda de altura, em quadrados: a sombra mais comprida e a copa da árvore. */
export const ALCANCE_DA_PINTURA = 16
const BLOCO = 16
type Lista = 'H' | 'tinta' | 'rocha' | 'beira' | 'mato' | 'parada' | 'agua'
const LISTAS: readonly Lista[] = ['H', 'tinta', 'rocha', 'beira', 'mato', 'parada', 'agua']

const emCaixa = ({ a, b, largura }: Pick<LanceParaPintar, 'a' | 'b' | 'largura'>): Caixa => alargar([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])], largura / 2 + 1)

/** Onde há o que pintar, em quadrados; `null` = em lugar nenhum. */
export function caixaDoRelevo({ L, A, H, tinta, pontes }: RelevoParaPintar): Caixa | null {
  let [i0, j0, i1, j1] = [L, A, -1, -1]
  for (let j = 0, q = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1, q += 1) {
      if (H[q] === 0 && tinta[q] === 0) continue
      if (i < i0) i0 = i
      if (i > i1) i1 = i
      if (j < j0) j0 = j
      j1 = j
    }
  }
  const caixa: Caixa | null = i1 < 0 ? null : alargar([i0 / 2, j0 / 2, (i1 + 1) / 2, (j1 + 1) / 2], ALCANCE_DA_PINTURA)
  return pontes.reduce((soma, p) => juntar(soma, emCaixa(p)), caixa)
}

export interface MudouNoRelevo {
  /** Onde mudou, em quadrados. */
  readonly sujas: readonly Caixa[]
  /** Mudou a aparência: a altura é a mesma, e a pintura inteira é outra. */
  readonly cara: boolean
}

function difere(a: ArrayLike<number>, b: ArrayLike<number>, L: number, i0: number, j0: number, i1: number, j1: number): boolean {
  if (a === b) return false
  for (let j = j0; j < j1; j += 1) for (let q = j * L + i0; q < j * L + i1; q += 1) if (a[q] !== b[q]) return true
  return false
}

const VAZIA = new Uint8Array(0)

/** O que mudou entre duas cenas; `null` = é outro mapa, tudo se refaz. */
export function oQueMudou(antes: RelevoParaPintar, depois: RelevoParaPintar): MudouNoRelevo | null {
  if (antes.L !== depois.L || antes.A !== depois.A || antes.grade !== depois.grade || (antes.conhecido === null) !== (depois.conhecido === null)) return null
  const sujas: Caixa[] = []
  const { L, A } = depois
  const [sabia, sabe] = [antes.conhecido ?? VAZIA, depois.conhecido ?? VAZIA]
  for (let j = 0; j < A; j += BLOCO) {
    for (let i = 0; i < L; i += BLOCO) {
      const [i1, j1] = [Math.min(L, i + BLOCO), Math.min(A, j + BLOCO)]
      if (LISTAS.some((k) => difere(antes[k], depois[k], L, i, j, i1, j1)) || difere(sabia, sabe, L, i, j, i1, j1)) sujas.push([i / 2, j / 2, i1 / 2, j1 / 2])
    }
  }
  const [velhos, novos] = [[...antes.lances, ...antes.pontes], [...depois.lances, ...depois.pontes]]
  const [doVelho, doNovo] = [new Set(velhos.map((f) => JSON.stringify(f))), new Set(novos.map((f) => JSON.stringify(f)))]
  sujas.push(...velhos.filter((f) => !doNovo.has(JSON.stringify(f))).map(emCaixa), ...novos.filter((f) => !doVelho.has(JSON.stringify(f))).map(emCaixa))
  const cara = JSON.stringify(antes.cara) !== JSON.stringify(depois.cara) || (depois.cara.nevoa > 0 && antes.nevoaDe !== depois.nevoaDe)
  return { sujas, cara }
}

export const nadaMudou = ({ sujas, cara }: MudouNoRelevo): boolean => !cara && sujas.length === 0
