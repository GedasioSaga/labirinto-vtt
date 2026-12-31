import type { SomDoObjeto } from './objetos'
import type { Prop } from '../map'
import type { BancasNaSala } from './bancasDaFeira'

/**
 * OS ENFEITES DA FESTA E A ARRUMAÇÃO GUARDADA (30/12/2026): quais objetos do mapa a festa pôs em cada lugar, e o que a festa e a feira
 * desligadas guardam para voltar como o mestre as deixou. Os enfeites são objetos de verdade em `MapData.props`, como as bancas. Só do mestre:
 * NUNCA sai no recorte do jogador (`fica` em `lib/nevoa/pacoteDoRecorte.ts`): ele vê o palco e as luzes à vista, como qualquer objeto.
 */

/** O que cada peça é na festa. `roda` = o que fica no meio dela (a fogueira ou o mastro). */
export const PAPEIS_DA_FESTA = ['palco', 'tambores', 'roda', 'bandeirinhas', 'lanternas'] as const
export type PapelNaFesta = (typeof PAPEIS_DA_FESTA)[number]

export const RODAS_DA_FESTA = ['fogueira', 'mastro', 'nada'] as const
export type RodaDaFesta = (typeof RODAS_DA_FESTA)[number]

/** O que o cartão pedia quando as peças foram postas: só o que mudou se refaz, e a que o mestre apagou não volta. */
export interface EnfeitesPedidos {
  palco: boolean
  roda: RodaDaFesta
  bandeirinhas: number
  lanternas: number
  /** Quantos tocam em cima do palco. Não é peça: mora aqui para o passo da gente saber quantos sobem. */
  musicos: number
}

/** Onde uma peça estava quando a chave dela no cartão a tirou. O giro em graus; a largura só serve ao varal. */
export interface LugarDaPeca {
  papel: Exclude<PapelNaFesta, 'tambores'>
  x: number
  y: number
  giro: number
  largura: number
}

export interface FestaNoLugar {
  /** O id da Sala ou o da rua pintada (`AreaDeGente.sala`). */
  sala: string
  /** Os objetos postos, com o papel de cada um. O papel pedido que não está aqui não coube. */
  pecas: { papel: PapelNaFesta; id: string }[]
  pedidas: EnfeitesPedidos
  /** A cor das luzes e a música do cartão que as peças têm: mudar no cartão as troca; o que o mestre mudou na ficha da peça fica até lá. */
  cor?: string
  musica?: SomDoObjeto
  /** A festa tira da praça da cidade o que está onde o palco e a roda ficam (`EnfeitesDaFesta.limpa`), e devolve quando acaba. */
  limpa?: true
  /** O que as chaves do cartão tiraram: ligada de novo, cada peça volta para onde estava. Ausente = nada. */
  sairam?: LugarDaPeca[]
  /** Quantas vezes o mestre pediu "Arrumar de novo": cada vez é outro sorteio. Ausente = 0. */
  vez?: number
}

/** O que saiu com o evento e volta com ele, no mesmo lugar. O objeto que o mestre apagou não está em `props`, só no registro. */
export type ArrumacaoGuardada =
  | { evento: 'feira'; sala: string; props: Prop[]; feira: BancasNaSala }
  | { evento: 'festa'; sala: string; props: Prop[]; festa: FestaNoLugar }
