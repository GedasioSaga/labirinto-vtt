/**
 * O PERFIL DA 3/4 (fatia MT11), tirado de `tresQuartos.ts` na Fase 3 da arrumação (11/12/2026) sem mudar nada: o
 * modo (derivado ou em pé), os campos de cada perfil, o tom da frente, a beirada padrão do tampo, a força da sombra de
 * baixo e os dois perfis de base que a tabela usa.
 */
import { G } from '../contexto'

/** A frente recebe menos luz que o tampo: o `FRENTE` do protótipo (`objetos.js:654`). */
export const TOM_DA_FRENTE = 0.74
/** Espessura padrão da beirada de um tampo solto (px do protótipo): a tábua grossa do tampo da mesa. */
export const ESPESSURA_DO_TAMPO = 0.06 * G
/** Força do contato da base com o chão na 3/4 (a sombra de baixo, firme, no pé). */
export const FORCA_DA_SOMBRA_DE_BAIXO = 0.34
/** A sombra de baixo das pilhas de troncos e de feno, mais forte: quase toda ela fica debaixo da pilha. */
export const FORCA_DA_SOMBRA_DAS_PILHAS = 0.38

export type ModoDoTresQuartos = 'derivado' | 'em-pe'

export interface PerfilDoTresQuartos {
  readonly modo: ModoDoTresQuartos
  /** Quanto sobe a peça que não está em cima de nenhuma estrutura (px do protótipo): a lenha da fogueira. */
  readonly alturaSolta?: number
  /** Espessura da beirada de cada tampo solto (px do protótipo). */
  readonly espessura?: number
  /** Poste de ferro no meio (o lampião), com este raio (px do protótipo), do chão ao tampo mais alto. */
  readonly poste?: number
  /**
   * A sombra sobe junto com as peças soltas (`alturaSolta`): a mesa posta,
   * cuja sombra cai no tampo da mesa, e não no chão debaixo dela.
   */
  readonly sombrasSobem?: boolean
  /** Força da sombra de baixo do móvel em pé, no lugar de `FORCA_DA_SOMBRA_DE_BAIXO` (as pilhas baixas e largas). */
  readonly forcaDaSombraDeBaixo?: number
  /**
   * A 3/4 é desenhada pelo PRÓPRIO montador (lê `c.vista`): a cena chega pronta e passa sem mudança. A montanha
   * (16/11/2026): a 3/4 dela é o relevo projetado, liso; de tampos empilhados ela saía em degraus e levava 7,9 s.
   */
  readonly propria?: true
}

/**
 * Quanto a MESA POSTA (os Pratos) sobe na 3/4, em px do protótipo: entre o
 * tampo da mesa (0,5 casa) e o do balcão (0,62), a menos de 4 px de cada um.
 */
export const ALTURA_DA_MESA_POSTA = 0.56 * G

export const DERIVADO: PerfilDoTresQuartos = { modo: 'derivado' }
export const EM_PE: PerfilDoTresQuartos = { modo: 'em-pe' }
