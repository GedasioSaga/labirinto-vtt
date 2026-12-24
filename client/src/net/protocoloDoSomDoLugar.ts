/**
 * O SOM QUE TOCOU DEPOIS DE FALHAR no fio, do jogador ao mestre (23/12/2026): `som.tocou` diz que o vídeo de uma sala ou
 * de um objeto (a instância `lugar-<vídeo>`) ou, desde 24/12/2026, o som da aba Sons que tinha falhado nesta tela tocou.
 * Sai só depois de uma falha: quem ouve bem não manda nada. Como o `som.falhou`, a ponte do mestre lê antes da sessão,
 * que nunca a vê; o mestre que não a conhece a ignora.
 */
import { isRecord } from '../lib/fio/validar'
import { ehInstanciaDeSom } from './protocolo/somNaRede'

export interface SomTocouMessage {
  type: 'som.tocou'
  instancia: string
}

/** Valida o `som.tocou`: a instância na mesma forma do `som.falhou`. */
export function parseSomTocou(value: unknown): SomTocouMessage | null {
  if (!isRecord(value) || value.type !== 'som.tocou' || !ehInstanciaDeSom(value.instancia)) return null
  return { type: 'som.tocou', instancia: value.instancia }
}
