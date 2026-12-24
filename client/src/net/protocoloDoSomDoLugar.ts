/**
 * O SOM DO YOUTUBE DE UM LUGAR no fio, do jogador ao mestre (23/12/2026): `som.tocou` diz que o vídeo de uma sala ou de um
 * objeto, que tinha falhado nesta tela (o `som.falhou` com a instância `lugar-<vídeo>`), tocou. Sai só depois de uma
 * falha: quem ouve bem não manda nada. Como o `som.falhou`, a ponte do mestre lê antes da sessão, que nunca a vê; o
 * mestre que não a conhece a ignora.
 */
import { isRecord } from '../lib/fio/validar'
import { videoDaInstanciaDoLugar } from '../lib/sons/youtube/refDoYoutube'

export interface SomTocouMessage {
  type: 'som.tocou'
  instancia: string
}

/** Valida o `som.tocou`: só a instância de um lugar, com o id de vídeo na forma. */
export function parseSomTocou(value: unknown): SomTocouMessage | null {
  if (!isRecord(value) || value.type !== 'som.tocou' || typeof value.instancia !== 'string') return null
  return videoDaInstanciaDoLugar(value.instancia) === null ? null : { type: 'som.tocou', instancia: value.instancia }
}
