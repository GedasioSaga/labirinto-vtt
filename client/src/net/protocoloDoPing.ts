/**
 * O PING COM TEMPO (22/12/2026, item 38): o `ping` que a página já manda a cada volta ganha o número dele e a última ida e
 * volta medida. O mestre devolve o número no `pong` e guarda o tempo só para a tela dele: nada disso volta aos jogadores.
 */
import { ehNumeroFinito } from '../lib/fio/validar'
import type { PingMessage } from './protocolo/mensagensDoJogador'

/** O número do ping recomeça antes disto; acima é lixo. */
export const NUMERO_DO_PING_MAX = 1_000_000_000
/** Uma ida e volta de mais de um minuto não é medida: a conexão já caiu. */
export const TEMPO_DO_PING_MAX_MS = 60_000

function inteiroDeZeroA(maximo: number, valor: unknown): valor is number {
  return ehNumeroFinito(valor) && Number.isInteger(valor) && valor >= 0 && valor <= maximo
}

/** O número de um `ping` ou de um `pong`; torto = ausente. */
export function lerNumeroDoPing(valor: unknown): number | undefined {
  return inteiroDeZeroA(NUMERO_DO_PING_MAX, valor) ? valor : undefined
}

/** `n` ou `ms` torto sai sozinho: o ping é a prova de vida da conexão e nunca cai por um campo a mais. */
export function parsePing(value: Record<string, unknown>): PingMessage {
  const n = lerNumeroDoPing(value.n)
  return {
    type: 'ping',
    ...(value.away === true ? { away: true } : {}),
    ...(value.motor === true ? { motor: true } : {}),
    ...(n === undefined ? {} : { n }),
    ...(inteiroDeZeroA(TEMPO_DO_PING_MAX_MS, value.ms) ? { ms: value.ms } : {}),
  }
}
