/** O que a tela do Construtor lê e o mapa não guarda: a seleção, os gestos à espera da conta e o que o último disse. */
import { create } from 'zustand'
import type { Ponto } from '../../regras/cidade/contas'
import type { GestoDoConstrutor } from '../../regras/construtor/gestos'
import type { Escolhido } from '../../regras/construtor/tipos'

/** `quarteirao` = o ponto dentro dele: quarteirão não é registro, sai das ruas em volta. */
export interface SelecaoDoConstrutor {
  readonly itens: readonly Escolhido[]
  readonly quarteirao: Ponto | null
}
export interface RecadoDoConstrutor {
  readonly frase: string
  /** O que segurou o gesto, para a tela apontar. */
  readonly onde: Escolhido | null
}

interface EstadoDoConstrutor {
  readonly selecao: SelecaoDoConstrutor
  /** O NPC solto escolhido: é uma ficha do mapa (`Token.id`), e não um registro da cidade. Escolher outra coisa o larga. */
  readonly npc: string | null
  /** Os gestos já feitos pela mão e ainda na conta, na ordem: é deles que a tela desenha o rascunho. */
  readonly esperando: readonly GestoDoConstrutor[]
  readonly abrindo: boolean
  readonly recado: RecadoDoConstrutor | null
  readonly escolher: (itens: readonly Escolhido[]) => void
  /** Com Shift: entra na seleção, ou sai se já estava. */
  readonly alternar: (item: Escolhido) => void
  readonly escolherQuarteirao: (em: Ponto) => void
  readonly escolherNpc: (ficha: string) => void
  readonly calar: () => void
}

const NADA: SelecaoDoConstrutor = { itens: [], quarteirao: null }
const mesmo = (a: Escolhido) => (b: Escolhido): boolean => a.tabela === b.tabela && a.id === b.id

export const useConstrutorStore = create<EstadoDoConstrutor>()((set) => ({
  selecao: NADA,
  npc: null,
  esperando: [],
  abrindo: false,
  recado: null,
  escolher: (itens) => set({ selecao: itens.length === 0 ? NADA : { itens, quarteirao: null }, npc: null }),
  alternar: (item) => set(({ selecao: { itens } }) => ({ selecao: { itens: itens.some(mesmo(item)) ? itens.filter((i) => !mesmo(item)(i)) : [...itens, item], quarteirao: null }, npc: null })),
  escolherQuarteirao: (em) => set({ selecao: { itens: [], quarteirao: em }, npc: null }),
  escolherNpc: (ficha) => set({ selecao: NADA, npc: ficha }),
  calar: () => set({ recado: null }),
}))
