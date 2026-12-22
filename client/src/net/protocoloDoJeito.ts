/**
 * O JEITO DE ANDAR (22/12/2026, item 22): a dona troca o jeito da PRÓPRIA ficha, entre os que o mestre deixou
 * (`MovimentoDaFicha.doDono`). Sem resposta própria: a mudança (ou a recusa) volta no recorte. O host confere a posse.
 */
import { ehNumeroFinito, ehTextoAte } from '../lib/fio/validar'
import { FAIXA_DA_ALTURA, JEITOS_ESPECIAIS } from '../regras/movimento/leitura'
import type { JeitoDeAndar } from '../types/mapa/movimento'
import { REQ_ID_MAX_LENGTH } from './protocolo/limitesDoProtocolo'

export interface TokenJeitoMessage {
  type: 'token.jeito'
  tokenId: string
  jeito: JeitoDeAndar
  /** Casas acima do chão. Ausente = a de sempre daquele jeito. */
  altura?: number
}

function lerJeito(valor: unknown): JeitoDeAndar | undefined {
  return valor === 'andar' ? 'andar' : JEITOS_ESPECIAIS.find((jeito) => jeito === valor)
}

/** Qualquer campo torto recusa o pedido inteiro. */
export function parseTokenJeito(value: Record<string, unknown>): TokenJeitoMessage | null {
  const { tokenId, altura } = value
  const jeito = lerJeito(value.jeito)
  if (!ehTextoAte(tokenId, 1, REQ_ID_MAX_LENGTH) || jeito === undefined) return null
  if (altura === undefined) return { type: 'token.jeito', tokenId, jeito }
  if (!ehNumeroFinito(altura) || altura < FAIXA_DA_ALTURA.minimo || altura > FAIXA_DA_ALTURA.maximo) return null
  return { type: 'token.jeito', tokenId, jeito, altura }
}
