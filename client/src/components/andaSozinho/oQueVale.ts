import { readTokenPatrol } from '../../lib/npcPatrol'
import type { Token, TokenPatrol, TokenWatch } from '../../types/map'
import type { VidaDaFicha } from '../../types/mapa/vida'
import { patrolSummary } from '../TokenPatrolControls'
import { ROTULO_DO_CARTAO as O_DIA_DELE, NOME_DO_JEITO } from '../vida/rotulosDaVida'

/**
 * O QUE VALE NA FICHA QUE ANDA SOZINHA. A patrulha, a rotina e o dia dele convivem na mesma ficha; com o dia dele, os
 * relógios pulam as outras duas (`lib/vida/naFicha.ts`), que ficam guardadas e voltam quando ele sai. Aqui só se lê isso:
 * nada liga nem apaga nada.
 */

/** Os três jeitos de a ficha andar sozinha, na ordem do cartão. */
export type Andar = 'patrulha' | 'rotina' | 'dia'

/**
 * Como está cada um: `parada` = tem rota e espera o "Patrulhar sozinha"; `espera` = a rotina com a patrulha andando na frente,
 * que só manda na próxima troca do Estado do mundo; `guardada` = o dia dele está na frente.
 */
export type Marca = 'vale' | 'andando' | 'parada' | 'espera' | 'guardada'

export interface ComoAFichaAnda {
  /** A rota lida (`readTokenPatrol`); `null` = sem rota. */
  rota: TokenPatrol | null
  patrulhando: boolean
  /** Quantos postos a rotina tem; `null` = sem rotina. Sem posto ela não leva a ficha a lugar nenhum. */
  postosDaRotina: number | null
  rotinaAndando: boolean
  vida: VidaDaFicha | undefined
}

/** Lê a ficha para o cartão, aberto e fechado: o que anda agora é da sessão, e vem das lojas. */
export function comoAFichaAnda(token: Token, patrulhando: boolean, rotinaAndando: boolean): ComoAFichaAnda {
  return { rota: readTokenPatrol(token.patrulha), patrulhando, postosDaRotina: token.rotina?.postos.length ?? null, rotinaAndando, vida: token.vida }
}

const temPosto = ({ postosDaRotina }: Pick<ComoAFichaAnda, 'postosDaRotina'>): boolean => postosDaRotina !== null && postosDaRotina > 0

/**
 * A linha que o cartão abre: a que vale agora; sem nenhuma, a que tem algo começado; sem nada, a patrulha. A rotina com
 * posto vence a rota parada: a rota espera o "Patrulhar sozinha", e a rotina leva a ficha já na próxima troca do estado.
 */
export function escolhaInicial(como: ComoAFichaAnda): Andar {
  if (como.vida !== undefined) return 'dia'
  if (como.patrulhando) return 'patrulha'
  if (como.rotinaAndando || temPosto(como)) return 'rotina'
  return como.rota === null && como.postosDaRotina !== null ? 'rotina' : 'patrulha'
}

/** A marca da linha; `null` = nada gravado nela. */
export function marcaDe(andar: Andar, como: ComoAFichaAnda): Marca | null {
  const { rota, patrulhando, rotinaAndando, vida } = como
  if (andar === 'dia') return vida === undefined ? null : 'vale'
  if (andar === 'patrulha' ? rota === null : !temPosto(como)) return null
  if (vida !== undefined) return 'guardada'
  if (andar === 'patrulha') return patrulhando ? 'andando' : 'parada'
  if (rotinaAndando) return 'andando'
  // Só uma linha diz "agora": com a patrulha andando, a rotina espera a troca do estado (e aí larga a patrulha).
  return patrulhando ? 'espera' : 'vale'
}

/** O resumo do cartão fechado: o que vale agora e, no fim, a vigia. */
export function resumoDoCartao(como: ComoAFichaAnda, vigia: TokenWatch | null): { resumo: string; ligado: boolean } {
  const anda = comoAnda(como)
  if (anda === null) return vigia === null ? { resumo: 'Não anda nem vigia', ligado: false } : { resumo: 'Só vigia', ligado: true }
  return { resumo: vigia === null ? anda : `${anda} · vigia`, ligado: true }
}

function comoAnda(como: ComoAFichaAnda): string | null {
  const { rota, patrulhando, vida } = como
  if (vida !== undefined) return vida.jeito === undefined ? O_DIA_DELE : `${O_DIA_DELE}: ${NOME_DO_JEITO[vida.jeito]}`
  if (escolhaInicial(como) === 'rotina') return temPosto(como) ? 'Rotina pelo estado do mundo' : null
  if (patrulhando) return 'Patrulhando'
  return rota === null ? null : patrolSummary(rota)
}
