import type { TokenPatrol, TokenWatch } from '../../types/map'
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

/** Como está cada um: `parada` = tem rota e espera o "Patrulhar sozinha"; `guardada` = o dia dele está na frente. */
export type Marca = 'vale' | 'andando' | 'parada' | 'guardada'

export interface ComoAFichaAnda {
  /** A rota lida (`readTokenPatrol`); `null` = sem rota. */
  rota: TokenPatrol | null
  patrulhando: boolean
  temRotina: boolean
  rotinaAndando: boolean
  vida: VidaDaFicha | undefined
}

/** A linha que o cartão abre: a que vale agora; sem nenhuma, a patrulha. */
export function escolhaInicial({ rota, patrulhando, temRotina, rotinaAndando, vida }: ComoAFichaAnda): Andar {
  if (vida !== undefined) return 'dia'
  if (patrulhando) return 'patrulha'
  if (rotinaAndando) return 'rotina'
  if (rota === null && temRotina) return 'rotina'
  return 'patrulha'
}

/** A marca da linha; `null` = nada gravado nela. */
export function marcaDe(andar: Andar, { rota, patrulhando, temRotina, rotinaAndando, vida }: ComoAFichaAnda): Marca | null {
  if (andar === 'dia') return vida === undefined ? null : 'vale'
  if (andar === 'patrulha' ? rota === null : !temRotina) return null
  if (vida !== undefined) return 'guardada'
  if (andar === 'patrulha') return patrulhando ? 'andando' : 'parada'
  return rotinaAndando ? 'andando' : 'vale'
}

/** O resumo do cartão fechado: o que vale agora e, no fim, a vigia. */
export function resumoDoCartao(como: ComoAFichaAnda, vigia: TokenWatch | null): { resumo: string; ligado: boolean } {
  const anda = comoAnda(como)
  if (anda === null) return vigia === null ? { resumo: 'Não anda nem vigia', ligado: false } : { resumo: 'Só vigia', ligado: true }
  return { resumo: vigia === null ? anda : `${anda} · vigia`, ligado: true }
}

function comoAnda(como: ComoAFichaAnda): string | null {
  const { rota, patrulhando, temRotina, vida } = como
  if (vida !== undefined) return vida.jeito === undefined ? O_DIA_DELE : `${O_DIA_DELE}: ${NOME_DO_JEITO[vida.jeito]}`
  if (escolhaInicial(como) === 'rotina') return temRotina ? 'Rotina pelo estado do mundo' : null
  if (patrulhando) return 'Patrulhando'
  return rota === null ? null : patrolSummary(rota)
}
