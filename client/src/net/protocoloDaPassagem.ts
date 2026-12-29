/**
 * A GRADE, A JAULA E O PORTÃO QUE ABREM E FECHAM (ideia 8 do dono, 26/12/2026): o fio. A página só sabe que a peça se move com a mão
 * (`Prop.passagemNaTela.toca`) e pede; o mestre confere tudo de novo (`sessao/passagemNaSessao.ts`). A tranca, a chave e quem mais
 * a move nunca saem no recorte: "Está trancado" é só a resposta de quem tentou. Página antiga ignora; o mestre antigo não manda a marca.
 */
import { ehTextoAte, isRecord } from '../lib/fio/validar'

const ID_MAX = 200

/** `abrir` diz o que ela quer, e não "troque": dois toques seguidos não desfazem um ao outro. */
export type PassagemPlayerMessage = { type: 'passagem.mover'; propId: string; abrir: boolean }

const RECUSAS = ['trancado', 'quebrado', 'longe', 'parado', 'pausa', 'ocupado', 'indisponivel'] as const
export type RecusaNaPassagem = (typeof RECUSAS)[number]

/** Só a recusa responde: a peça que se moveu chega no recorte de todas. */
export type PassagemHostMessage = { type: 'passagem.recusado'; propId: string; motivo: RecusaNaPassagem }

export function parsePassagemPlayerMessage({ type, propId, abrir }: Record<string, unknown>): PassagemPlayerMessage | null {
  return type === 'passagem.mover' && ehTextoAte(propId, 1, ID_MAX) && typeof abrir === 'boolean' ? { type, propId, abrir } : null
}

export function parsePassagemHostMessage(data: unknown): PassagemHostMessage | null {
  if (!isRecord(data) || data.type !== 'passagem.recusado' || !ehTextoAte(data.propId, 1, ID_MAX)) return null
  const motivo = RECUSAS.find((um) => um === data.motivo)
  return motivo === undefined ? null : { type: 'passagem.recusado', propId: data.propId, motivo }
}
