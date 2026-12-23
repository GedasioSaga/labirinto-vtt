/**
 * A PEDRA E A LANTERNA (23/12/2026, a tela da jogadora na Furtividade): o que ela pede e o que o mestre responde, só a
 * ela. Aditivo: a página antiga não tem os botões; o mestre antigo recusa (`error invalid_message`) e nem chega a
 * oferecê-los (`FurtividadeNoFio.pd` e `la`).
 *
 * SEGREDO: a recusa sai do que ELA já vê (a visão e as paredes do recorte dela), nunca do mapa do mestre: a pedra
 * barrada pela parede da sala secreta responde igual à barrada por uma parede qualquer, e nada diz se um guarda ouviu.
 */
import { ehNumeroFinito, ehTextoAte } from '../lib/fio/validar'
import type { Ponto } from '../lib/vida/tipos'
import { REQ_ID_MAX_LENGTH } from './protocolo/limitesDoProtocolo'

export interface FurtivaPedraMessage {
  type: 'furtiva.pedra'
  tokenId: string
  /** Onde a pedra cai, em px do mundo. */
  x: number
  y: number
}

export interface FurtivaLanternaMessage {
  type: 'furtiva.lanterna'
  tokenId: string
  acesa: boolean
}

export type FurtividadePlayerMessage = FurtivaPedraMessage | FurtivaLanternaMessage

/** Por que a pedra não saiu. `indisponivel`: a opção desligou, a cena pausou ou a ficha está presa. */
export const RECUSAS_DA_PEDRA = ['longe', 'parede', 'naoVe', 'espera', 'indisponivel'] as const
export type RecusaDaPedra = (typeof RECUSAS_DA_PEDRA)[number]

export type FurtividadeHostMessage =
  | { type: 'furtiva.pedraFoi'; de: [x: number, y: number]; para: [x: number, y: number]; esperaS: number }
  | { type: 'furtiva.pedraNao'; porque: RecusaDaPedra; faltaS?: number }

/** O que a sessão pede a quem guarda a furtividade viva (no app, `stores/vidaStore.ts`; no teste, a janela de teste). */
export interface AcoesDaFurtividade {
  jogarPedra(tokenId: string, alvo: Ponto, opcoes: { sceneId?: string; jogadoresQueOuviram: readonly string[] }): { ok: true; esperaS: number } | { ok: false; porque: string; faltaMs?: number }
  acenderLanterna(tokenId: string, acesa: boolean): void
}

export function parseFurtividadePlayerMessage(value: Record<string, unknown>): FurtividadePlayerMessage | null {
  const { type, tokenId } = value
  if (!ehTextoAte(tokenId, 1, REQ_ID_MAX_LENGTH)) return null
  if (type === 'furtiva.lanterna') return typeof value.acesa === 'boolean' ? { type, tokenId, acesa: value.acesa } : null
  if (type !== 'furtiva.pedra' || !ehNumeroFinito(value.x) || !ehNumeroFinito(value.y)) return null
  return { type, tokenId, x: value.x, y: value.y }
}

function lerPonto(valor: unknown): [number, number] | null {
  return Array.isArray(valor) && valor.length === 2 && ehNumeroFinito(valor[0]) && ehNumeroFinito(valor[1]) ? [valor[0], valor[1]] : null
}

/** A resposta do mestre na página; torta = `null` (a tela segue sem o voo nem o recado). */
export function parseFurtividadeHostMessage(value: Record<string, unknown>): FurtividadeHostMessage | null {
  if (value.type === 'furtiva.pedraFoi') {
    const de = lerPonto(value.de)
    const para = lerPonto(value.para)
    if (de === null || para === null || !ehNumeroFinito(value.esperaS) || value.esperaS < 0) return null
    return { type: 'furtiva.pedraFoi', de, para, esperaS: value.esperaS }
  }
  if (value.type !== 'furtiva.pedraNao') return null
  const porque = RECUSAS_DA_PEDRA.find((r) => r === value.porque)
  if (porque === undefined) return null
  return { type: 'furtiva.pedraNao', porque, ...(ehNumeroFinito(value.faltaS) && value.faltaS > 0 ? { faltaS: value.faltaS } : {}) }
}
