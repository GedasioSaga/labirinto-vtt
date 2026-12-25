import { receitaPeloId } from '../../regras/alquimia/tabela'

/**
 * A MESA DE ALQUIMIA como minigame (docs/design/alquimia/ENCAIXE.md): o que o mestre configura no desafio da mesa e o que o
 * arquivo do mapa guarda. A tabela de receitas e a regra do preparo moram em `regras/alquimia`.
 */

export type DificuldadeAlquimia = 'facil' | 'normal' | 'dificil'

export const DIFICULDADES_ALQUIMIA: readonly DificuldadeAlquimia[] = ['facil', 'normal', 'dificil']

export const NOME_DA_DIFICULDADE: Readonly<Record<DificuldadeAlquimia, string>> = { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' }

/** Tetos do arquivo do mapa, os mesmos dos outros convites: o nome da mesa (ou de quem cuida dela) e a fala. */
export const NPC_MAX_LENGTH = 40
export const FALA_MAX_LENGTH = 220
/** Mais receitas que isto numa mesa só é lixo no arquivo. */
export const RECEITAS_MAX = 40

export interface MinigameAlquimia {
  jogo: 'alquimia'
  npc: string
  fala: string
  /** Nasce no Fácil: sobra tempo para ler, errar e corrigir. */
  dificuldade: DificuldadeAlquimia
  /** Desligado, a poção sai Boa na hora. */
  jogarOPreparo: boolean
  /**
   * MISTURA LIVRE (25/12/2026): a mesa aceita de uma a três coisas da mochila, e o grupo descobre o que cada mistura faz. Ausente =
   * "Só receitas", a mesa de antes; a mesa já posta num mapa continua assim.
   */
  livre?: true
  /** Só estas receitas nesta mesa. Ausente = todas as da tabela. */
  receitas?: string[]
}

export const MINIGAME_ALQUIMIA_PADRAO: MinigameAlquimia = {
  jogo: 'alquimia',
  npc: 'Mesa de alquimia',
  fala: '',
  dificuldade: 'facil',
  jogarOPreparo: true,
}

/** A mesa que o mestre liga hoje nasce Livre; a do arquivo sem o campo segue em "Só receitas". */
export const MINIGAME_ALQUIMIA_NOVO: MinigameAlquimia = { ...MINIGAME_ALQUIMIA_PADRAO, livre: true }

export function ehDificuldadeAlquimia(valor: unknown): valor is DificuldadeAlquimia {
  return DIFICULDADES_ALQUIMIA.some((dificuldade) => dificuldade === valor)
}

/** A lista do arquivo só com as receitas que a tabela conhece, sem repetir. `undefined` = todas (sem lista, ou a lista não sobrou). */
export function receitasLidas(valor: unknown): string[] | undefined {
  if (!Array.isArray(valor)) return undefined
  const ids = valor.slice(0, RECEITAS_MAX).filter((id): id is string => typeof id === 'string' && receitaPeloId(id) !== null)
  return ids.length === 0 ? undefined : [...new Set(ids)]
}
