/**
 * O AVISTAMENTO QUE NÃO DEIXA MARCA (28/12/2026): o fio. A ficha que sai da tela da jogadora vira o contorno "há 2 s"
 * (`player/lastSeen.ts`), feito só na página. A que saiu porque o mestre a esconde (oculta, na zona, na sala secreta que ela não
 * achou) não pode virar: o contorno parado na beira diria por onde ela entrou. O recado vai logo ANTES da tela em que ela já não
 * está, com os ids que a página ainda conhece. A página antiga o ignora e desenha o contorno, como era.
 */
import { ehTextoAte, isRecord } from '../lib/fio/validar'

const ID_MAX = 200
/** Uma tela inteira de fichas cabe com folga; o resto é mensagem estragada. */
const FICHAS_MAX = 2000

export type AvistamentoHostMessage = { type: 'ficha.semMarca'; tokenIds: string[] }

export function parseAvistamentoHostMessage(data: unknown): AvistamentoHostMessage | null {
  if (!isRecord(data) || data.type !== 'ficha.semMarca' || !Array.isArray(data.tokenIds)) return null
  const tokenIds = data.tokenIds.slice(0, FICHAS_MAX).filter((id: unknown): id is string => ehTextoAte(id, 1, ID_MAX))
  return tokenIds.length === 0 ? null : { type: 'ficha.semMarca', tokenIds }
}
