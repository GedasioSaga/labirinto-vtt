/**
 * As cegas (a aposta obrigatória de cada mão) e as regras que quem convida escolhe. Elas sobem por número de mãos, e
 * não por relógio: ninguém é punido por pensar.
 */

import type { OpcaoDoJogo, OpcoesDaPartida } from '../../../lib/jogosDeMesa/contrato.ts'

export interface Cegas {
  menor: number
  maior: number
}

const ESCADA: readonly Cegas[] = [
  { menor: 10, maior: 20 },
  { menor: 15, maior: 30 },
  { menor: 25, maior: 50 },
  { menor: 40, maior: 80 },
  { menor: 60, maior: 120 },
  { menor: 100, maior: 200 },
  { menor: 150, maior: 300 },
  { menor: 200, maior: 400 },
  { menor: 300, maior: 600 },
  { menor: 500, maior: 1000 },
  { menor: 800, maior: 1600 },
  { menor: 1200, maior: 2400 },
]

export const MAOS_POR_CEGA = [4, 6, 10] as const
/** `null` = sem limite. */
export const TEMPOS_DE_PENSAR_MS = [15_000, 30_000, 60_000, null] as const
export const PILHAS = [1000, 2000, 5000] as const

export const OPCOES_DO_POQUER: readonly OpcaoDoJogo[] = [
  { id: 'nivel', nome: 'Os robôs', dica: 'Quanto eles sabem jogar. O baralho é o mesmo em todos os níveis.', escolhas: ['Amigável', 'Normal', 'Cassino', 'Impiedoso'], padrao: 2 },
  { id: 'ritmo', nome: 'As cegas sobem', dica: 'A aposta obrigatória cresce. Subindo antes, a partida acaba antes.', escolhas: ['A cada 4 mãos', 'A cada 6 mãos', 'A cada 10 mãos'], padrao: 1 },
  { id: 'tempo', nome: 'Tempo para pensar', dica: 'Acabou o tempo, a mesa passa por você, ou larga a mão se houver aposta a pagar.', escolhas: ['15 segundos', '30 segundos', '60 segundos', 'Sem limite'], padrao: 1 },
  { id: 'pilha', nome: 'Fichas de cada um', dica: 'Todos começam com a mesma pilha. Quem perde a dele sai do torneio.', escolhas: ['1.000', '2.000', '5.000'], padrao: 1 },
]

const maosPorCega = (opcoes: OpcoesDaPartida): number => MAOS_POR_CEGA[opcoes.ritmo ?? 1] ?? 6
export const pilhaInicial = (opcoes: OpcoesDaPartida): number => PILHAS[opcoes.pilha ?? 1] ?? 2000
export function tempoDePensar(opcoes: OpcoesDaPartida): number | null {
  const tempo = TEMPOS_DE_PENSAR_MS[opcoes.tempo ?? 1]
  return tempo === undefined ? 30_000 : tempo
}

/** As cegas da mão `mao` (a primeira é a 1). Passada a escada, cada degrau dobra o anterior. */
export function cegasDaMao(mao: number, opcoes: OpcoesDaPartida): Cegas {
  const degrau = Math.floor((mao - 1) / maosPorCega(opcoes))
  const ultimo = ESCADA.length - 1
  const base = ESCADA[Math.min(degrau, ultimo)]
  const vezes = 2 ** Math.max(0, degrau - ultimo)
  return { menor: base.menor * vezes, maior: base.maior * vezes }
}

/** Quantas mãos faltam para as cegas subirem, contando a de agora. */
export function maosAteSubir(mao: number, opcoes: OpcoesDaPartida): number {
  const porCega = maosPorCega(opcoes)
  return porCega - ((mao - 1) % porCega)
}
