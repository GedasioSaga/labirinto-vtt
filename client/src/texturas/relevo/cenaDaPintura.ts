/**
 * O RELEVO PARA PINTAR: a mesma forma no editor e na tela da jogadora, com as listas da malha já prontas (o pintor não refaz a
 * conta da altura). Diz também o que mudou de uma para outra, para repintar só aquele pedaço. Pura.
 */
import type { MedidaDaMalha } from '../../regras/caverna/malha'
import { alargar, juntar } from '../../regras/caverna/ruido'
import type { Caixa, Ponto } from '../../regras/cidade/contas'
import { temPosta } from '../../regras/relevo/plantasNaMalha'
import { LADO_VIVO, cadaPedaco, juntos, todosVivos, type BlocosVivos } from '../../regras/relevo/vivos'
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
  /** As árvores, o mato e as pedras de cada célula, com o chão em volta das formas (`regras/relevo/plantasNaMalha.ts`). Ausente = todas seguem a `cara`. */
  readonly plantas?: Uint16Array
  /** Só na tela da jogadora: 1 = ela já viu. */
  readonly conhecido: Uint8Array | null
  readonly lances: readonly LanceParaPintar[]
  readonly pontes: readonly PonteParaPintar[]
  readonly cara: CaraDaPintura
  /** De que altura a névoa conta. */
  readonly nevoaDe: number
  /** Os blocos em que alguma destas listas tem algum valor; ausente = todos. Fora deles tudo é zero. */
  readonly vivos?: BlocosVivos
}

/** O que o pintor lê: a cena sem o que só serve para saber o que mandar a ele. */
export type CenaDoPintor = Omit<RelevoParaPintar, 'vivos'>

const DO_FIO = ['H', 'tinta', 'rocha', 'beira', 'face', 'agua', 'parada', 'pass', 'mato', 'conhecido'] as const // as const: os nomes são os das listas da cena
/** As listas de uma célula cada, que vão ao worker em blocos. */
export type ListaDoFio = (typeof DO_FIO)[number]
export const listasDoFio = ({ conhecido }: Pick<RelevoParaPintar, 'conhecido'>): readonly ListaDoFio[] => (conhecido === null ? DO_FIO.slice(0, -1) : DO_FIO)

/** Os números dos blocos em que pode haver alguma coisa, fileira por fileira. */
export const blocosDaCena = (cena: RelevoParaPintar): number[] => [...(cena.vivos ?? todosVivos(cena)).vivo].flatMap((v, b) => (v === 1 ? [b] : []))

/** Quanto a pintura passa de onde o chão muda de altura, em quadrados: a sombra mais comprida e a copa da árvore. */
export const ALCANCE_DA_PINTURA = 16
const BLOCO = 16
type Lista = 'H' | 'tinta' | 'rocha' | 'beira' | 'mato' | 'parada' | 'agua'
const LISTAS: readonly Lista[] = ['H', 'tinta', 'rocha', 'beira', 'mato', 'parada', 'agua']

const emCaixa = ({ a, b, largura }: Pick<LanceParaPintar, 'a' | 'b' | 'largura'>): Caixa => alargar([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])], largura / 2 + 1)

/** Onde há o que pintar, em quadrados; `null` = em lugar nenhum. */
export function caixaDoRelevo(cena: RelevoParaPintar): Caixa | null {
  const { L, A, H, tinta, pontes, plantas } = cena
  let [i0, j0, i1, j1] = [L, A, -1, -1]
  cadaPedaco(cena.vivos ?? todosVivos(cena), (de, ate) => {
    const j = Math.floor(de / L)
    for (let q = de; q < ate; q += 1) {
      // A árvore que o mestre pôs em chão plano, longe de toda pedra, também se pinta.
      if (H[q] === 0 && tinta[q] === 0 && (plantas === undefined || !temPosta(plantas[q]))) continue
      const i = q - j * L
      if (i < i0) i0 = i
      if (i > i1) i1 = i
      if (j < j0) j0 = j
      j1 = j
    }
  })
  const caixa: Caixa | null = i1 < 0 ? null : alargar([i0 / 2, j0 / 2, (i1 + 1) / 2, (j1 + 1) / 2], ALCANCE_DA_PINTURA)
  return pontes.reduce((soma, p) => juntar(soma, emCaixa(p)), caixa)
}

export interface MudouNoRelevo {
  /** Onde mudou, em quadrados. */
  readonly sujas: readonly Caixa[]
  /** Mudou a aparência: a altura é a mesma, e a pintura inteira é outra. */
  readonly cara: boolean
  /** Os blocos em que alguma lista mudou, também a pedra e a passagem que passam um pouco do lugar da mudança: são os que vão ao pintor. */
  readonly blocos: readonly number[]
}

function difere(a: ArrayLike<number>, b: ArrayLike<number>, L: number, i0: number, j0: number, i1: number, j1: number): boolean {
  if (a === b) return false
  for (let j = j0; j < j1; j += 1) for (let q = j * L + i0; q < j * L + i1; q += 1) if (a[q] !== b[q]) return true
  return false
}

/** As plantas de lugar só existem no andar que as usa: a lista que falta vale zero em toda célula. */
function plantasDiferem(a: Uint16Array | undefined, b: Uint16Array | undefined, ...onde: readonly [L: number, i0: number, j0: number, i1: number, j1: number]): boolean {
  if (a !== undefined && b !== undefined) return difere(a, b, ...onde)
  const so = a ?? b
  if (so === undefined) return false
  const [L, i0, j0, i1, j1] = onde
  for (let j = j0; j < j1; j += 1) for (let q = j * L + i0; q < j * L + i1; q += 1) if (so[q] !== 0) return true
  return false
}

const VAZIA = new Uint8Array(0)

/** O que mudou entre duas cenas; `null` = é outro mapa, tudo se refaz. */
export function oQueMudou(antes: RelevoParaPintar, depois: RelevoParaPintar): MudouNoRelevo | null {
  if (antes.L !== depois.L || antes.A !== depois.A || antes.grade !== depois.grade || (antes.conhecido === null) !== (depois.conhecido === null)) return null
  const sujas: Caixa[] = []
  const { L, A } = depois
  const [sabia, sabe] = [antes.conhecido ?? VAZIA, depois.conhecido ?? VAZIA]
  const { colunas, vivo } = antes.vivos === undefined || depois.vivos === undefined ? todosVivos(depois) : juntos(antes.vivos, depois.vivos)
  const mudou = new Uint8Array(vivo.length)
  for (let b = 0; b < vivo.length; b += 1) {
    if (vivo[b] === 0) continue
    const [i, j] = [(b % colunas) * LADO_VIVO, Math.floor(b / colunas) * LADO_VIVO]
    const [i1, j1] = [Math.min(L, i + LADO_VIVO), Math.min(A, j + LADO_VIVO)]
    if (LISTAS.some((k) => difere(antes[k], depois[k], L, i, j, i1, j1)) || difere(antes.face, depois.face, L, i, j, i1, j1) || difere(antes.pass, depois.pass, L, i, j, i1, j1) || difere(sabia, sabe, L, i, j, i1, j1) || plantasDiferem(antes.plantas, depois.plantas, L, i, j, i1, j1)) mudou[b] = 1
  }
  for (let j = 0; j < A; j += BLOCO) {
    for (let i = 0; i < L; i += BLOCO) {
      if (mudou[Math.floor(j / LADO_VIVO) * colunas + Math.floor(i / LADO_VIVO)] === 0) continue
      const [i1, j1] = [Math.min(L, i + BLOCO), Math.min(A, j + BLOCO)]
      if (LISTAS.some((k) => difere(antes[k], depois[k], L, i, j, i1, j1)) || difere(sabia, sabe, L, i, j, i1, j1) || plantasDiferem(antes.plantas, depois.plantas, L, i, j, i1, j1)) sujas.push([i / 2, j / 2, i1 / 2, j1 / 2])
    }
  }
  const [velhos, novos] = [[...antes.lances, ...antes.pontes], [...depois.lances, ...depois.pontes]]
  const [doVelho, doNovo] = [new Set(velhos.map((f) => JSON.stringify(f))), new Set(novos.map((f) => JSON.stringify(f)))]
  sujas.push(...velhos.filter((f) => !doNovo.has(JSON.stringify(f))).map(emCaixa), ...novos.filter((f) => !doVelho.has(JSON.stringify(f))).map(emCaixa))
  const cara = JSON.stringify(antes.cara) !== JSON.stringify(depois.cara) || (depois.cara.nevoa > 0 && antes.nevoaDe !== depois.nevoaDe)
  return { sujas, cara, blocos: [...mudou].flatMap((v, b) => (v === 1 ? [b] : [])) }
}

export const nadaMudou = ({ sujas, cara, blocos }: MudouNoRelevo): boolean => !cara && sujas.length === 0 && blocos.length === 0
