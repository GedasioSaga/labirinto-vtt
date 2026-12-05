import { create } from 'zustand'
import type { LeitorDeEtiqueta } from '../lib/batalha/conjuntoDeEtiquetas'

/**
 * AS FONTES DO CONJUNTO DE ETIQUETAS (pedido de 04/12/2026, docs/design/kit-magnetico/PLANO.md "Etiquetas para
 * escolher") que o seletor de etiquetas (`components/SugestoesDeEtiqueta.tsx`) lê. Puro, sem disco nem Tauri, como o
 * `acervoDaFichaStore`: a ficha também abre no site do Lobby e no jogador, onde tudo aqui fica vazio e o seletor mostra
 * só a embutida e as da própria ficha. No app do mestre, `ligarOConjuntoDeEtiquetas` (`stores/etiquetasCriadasStore.ts`)
 * põe aqui as técnicas e condições que leem etiqueta, as etiquetas das fichas e dos itens e o catálogo do mestre.
 */

/** O que o "+ Nova etiqueta" e o apagar do seletor chamam no catálogo do mestre. */
export interface AcoesDoCatalogoDeEtiquetas {
  /** Guarda no catálogo; `false` = nome torto, repetida (sem acento nem caixa) ou catálogo cheio. */
  criar: (nome: string) => boolean
  /** Tira do catálogo (o seletor só oferece a que nada usa). */
  apagar: (nome: string) => void
}

interface ConjuntoDeEtiquetasState {
  leitores: readonly LeitorDeEtiqueta[]
  usadas: readonly string[]
  criadas: readonly string[]
  /** `null` = sem catálogo (o Lobby, o jogador): criar só põe no campo, e nada se apaga. */
  catalogo: AcoesDoCatalogoDeEtiquetas | null
}

export const useConjuntoDeEtiquetasStore = create<ConjuntoDeEtiquetasState>()(() => ({ leitores: [], usadas: [], criadas: [], catalogo: null }))
