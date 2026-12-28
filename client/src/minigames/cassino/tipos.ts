import { FRENTE_DA_MAQUINA, PECAS_DO_CASSINO, type PecaDoCassino } from '../../regras/cassino/maquinas'
import type { OpcoesDoBingo } from '../../regras/cassino/bingo/opcoes'
import { CASSINO_COM_JOGO } from '../../regras/cassino/chave'
import type { PartesDaFesta } from '../../regras/cassino/festa'
import type { NivelDoCassino } from '../../regras/cassino/niveis'
import type { OpcoesDoPachinko } from '../../regras/cassino/pachinko/opcoes'

/**
 * UMA PEÇA DO CASSINO como minigame (`docs/planos/cassino-2026-12-26.md`): o que o mestre configura no desafio preso ao
 * objeto e o que o arquivo do mapa guarda. A tabela e a regra moram em `regras/cassino`; as fichas, em `MapData.cassino`.
 */

/** Tetos do arquivo do mapa, os mesmos dos outros convites. */
export const NPC_MAX_LENGTH = 40
export const FALA_MAX_LENGTH = 220

/** A menor aposta que a máquina aceita; as outras são múltiplos dela. */
export const APOSTAS_MINIMAS = [1, 5, 10, 25] as const
/** O que ela escolhe na máquina, em vezes a aposta mínima. */
export const MULTIPLOS_DA_APOSTA = [1, 2, 5, 10] as const

export { FORCA_CHEIA } from '../../regras/cassino/festa'

export interface MinigameCassino {
  jogo: 'cassino'
  peca: PecaDoCassino
  npc: string
  fala: string
  /** A vantagem da casa nesta máquina. Só do mestre. O balcão não usa. */
  nivel: NivelDoCassino
  apostaMinima: number
  /** O item do Acervo que sai junto com o prêmio grande. Ausente = só fichas. */
  premioItemId?: string
  /** Ausente = 100. */
  som?: number
  festa?: number
  /** A força de cada parte da festa (`regras/cassino/festa.ts`), vezes a da festa. Ausente = 100. */
  partes?: PartesDaFesta
  /** Só no globo de bingo, e só o que foge do padrão. */
  bingo?: OpcoesDoBingo
  /** Só na máquina de pachinko, e só o que foge do padrão. */
  pachinko?: OpcoesDoPachinko
}

export const NOME_DA_PECA: Readonly<Record<PecaDoCassino, string>> = {
  antigo: FRENTE_DA_MAQUINA.antigo.nome,
  moderno: FRENTE_DA_MAQUINA.moderno.nome,
  pirata: FRENTE_DA_MAQUINA.pirata.nome,
  keno: 'Painel de keno',
  bingo: 'Globo de bingo',
  pachinko: 'Máquina de pachinko',
  balcao: 'Balcão de fichas',
}

/** Várias máquinas iguais num objeto só: o jogo é o de uma, e o nome é o do objeto. */
const NOME_DO_GRUPO: Readonly<Record<string, string>> = { ilhaDeCacaNiqueis: 'Ilha de caça-níqueis', fileiraDePachinko: 'Fileira de pachinko' }

/** O nome com que a peça nasce neste objeto. */
export const nomeNoObjeto = (mobilia: string | null | undefined, peca: PecaDoCassino): string => NOME_DO_GRUPO[mobilia ?? ''] ?? NOME_DA_PECA[peca]

/** Quem chama ainda é a própria peça, e não alguém que o mestre pôs. */
export const ehNomeDaPeca = (npc: string | undefined, peca: PecaDoCassino): boolean =>
  npc === NOME_DA_PECA[peca] || Object.entries(NOME_DO_GRUPO).some(([mobilia, nome]) => nome === npc && PECA_DO_OBJETO[mobilia] === peca)

/** O que a peça é, para quem lê: o nome do objeto dela, se ela ainda o traz. */
export const nomeDaPeca = ({ npc, peca }: { npc?: string; peca: PecaDoCassino }): string => (npc !== undefined && ehNomeDaPeca(npc, peca) ? npc : NOME_DA_PECA[peca])

export function cassinoDaPeca(peca: PecaDoCassino, npc: string = NOME_DA_PECA[peca]): MinigameCassino {
  return { jogo: 'cassino', peca, npc, fala: '', nivel: 'cassino', apostaMinima: 1 }
}

export const MINIGAME_CASSINO_PADRAO: MinigameCassino = cassinoDaPeca('antigo')

/** O que cada objeto do catálogo faz no cassino. */
const PECA_DO_OBJETO: Readonly<Record<string, PecaDoCassino>> = {
  cacaNiquelAntigo: 'antigo',
  cacaNiquelModerno: 'moderno',
  ilhaDeCacaNiqueis: 'moderno',
  cacaNiquelPirata: 'pirata',
  painelDeKeno: 'keno',
  globoDeBingo: 'bingo',
  maquinaDePachinko: 'pachinko',
  fileiraDePachinko: 'pachinko',
  balcaoDeFichas: 'balcao',
}

/** A peça do cassino que este objeto já traz escolhida. `null` = não é do cassino, ou o cassino está desligado. */
export function pecaDoObjeto(mobilia: string | null | undefined): PecaDoCassino | null {
  return !CASSINO_COM_JOGO || mobilia === null || mobilia === undefined ? null : (PECA_DO_OBJETO[mobilia] ?? null)
}

export function ehPecaDoCassino(valor: unknown): valor is PecaDoCassino {
  return PECAS_DO_CASSINO.some((peca) => peca === valor)
}
