/**
 * PUXAR A TELA (22/12/2026, item 33): o mestre leva a tela de quem joga na cena aberta até um ponto. Vai só o ponto (o mesmo
 * que o laser já manda) e quantas casas mostrar: nunca o que há nele, a cena nem quem mais foi puxado. A névoa não muda.
 */
import { ehNumeroFinito, ehTextoAte } from '../lib/fio/validar'
import { REQ_ID_MAX_LENGTH } from './protocolo/limitesDoProtocolo'

export interface TelaPuxarMessage {
  type: 'tela.puxar'
  id: string
  x: number
  y: number
  /** Quantas casas cabem no lado menor da tela. Ausente = o zoom de agora. */
  casas?: number
}

/** Bem além do maior mapa: só barra número absurdo, que jogaria a câmera para longe. */
const PONTO_MAX = 1_000_000
export const CASAS_DA_PUXADA = { minimo: 6, maximo: 60 } as const // as const: os limites são literais, como `LADO_DA_CASA`

const ehCoordenada = (valor: unknown): valor is number => ehNumeroFinito(valor) && Math.abs(valor) <= PONTO_MAX

/** `casas` fora da faixa sai sozinha: a puxada vale, sem mexer no zoom. */
export function parseTelaPuxar(data: Record<string, unknown>): TelaPuxarMessage | null {
  const { id, x, y, casas } = data
  if (data.type !== 'tela.puxar' || !ehTextoAte(id, 1, REQ_ID_MAX_LENGTH) || !ehCoordenada(x) || !ehCoordenada(y)) return null
  const mostra = ehNumeroFinito(casas) && casas >= CASAS_DA_PUXADA.minimo && casas <= CASAS_DA_PUXADA.maximo
  return { type: 'tela.puxar', id, x, y, ...(mostra ? { casas } : {}) }
}
