import { create } from 'zustand'
import type { NaoTocouNaMesa } from '../lib/sons/aoVivo/naoTocouNaMesa'

/**
 * OS SONS NA MESA (24/12/2026): se a sala está aberta e em que telas o último toque de cada som não soou. É o que a
 * página Sons mostra ("Sala fechada: só você ouve", "Não tocou para 1"). No app quem grava é a própria página, sempre
 * montada, a partir da ponte; na janela dos sons, o espelho (`sonsJanela/fioDaJanela.ts`). Só na memória.
 */
export interface SonsNaMesa {
  salaAberta: boolean
  naoTocou: NaoTocouNaMesa
}

export const SONS_SEM_MESA: SonsNaMesa = { salaAberta: false, naoTocou: {} }

export const useSonsNaMesaStore = create<SonsNaMesa>(() => SONS_SEM_MESA)
