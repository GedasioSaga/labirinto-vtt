/**
 * A VIAGEM NO FIO (27/12/2026): o que a cena de dentro do veículo sente enquanto ele anda. Só vai a quem está lá dentro, e só
 * depois da primeira andada. Nunca leva qual veículo é, onde está, para onde vai, quanto andou nem quem dirige: a frente é a
 * do desenho do mapa de dentro, e o ritmo só diz devagar ou rápido. Sem `viagem` = parou. Página antiga ignora o tipo.
 */
import { isRecord } from '../lib/fio/validar'
import type { FrenteDaViagem, ViagemDaCena } from '../regras/veiculo/viagem'

export interface FundoDaViagemHostMessage {
  readonly type: 'fundo.viagem'
  readonly viagem?: ViagemDaCena
}

const ehBarra = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 100
const ehFrente = (v: unknown): v is FrenteDaViagem => v === 'direita' || v === 'esquerda' || v === 'cima' || v === 'baixo'

/** `null` = não é esta mensagem. Viagem torta lê como parada: o fundo quieto é o mais seguro. */
export function parseFundoDaViagem(data: Record<string, unknown>): FundoDaViagemHostMessage | null {
  if (data.type !== 'fundo.viagem') return null
  const v = data.viagem
  if (!isRecord(v) || (v.ritmo !== 1 && v.ritmo !== 2) || !ehFrente(v.frente) || !ehBarra(v.fundo) || !ehBarra(v.balanco) || !ehBarra(v.som)) return { type: 'fundo.viagem' }
  return { type: 'fundo.viagem', viagem: { ritmo: v.ritmo, frente: v.frente, fundo: v.fundo, balanco: v.balanco, som: v.som } }
}
