/**
 * A IMAGEM QUE O MESTRE MOSTROU (28/12/2026) na conexão: a linha dele que chegou ao vivo com `abrir` entra na fila da página
 * (`imagemMostrada/`), que a abre grande ou avisa. A linha fica no chat de qualquer jeito.
 */
import type { ImagemDoChat } from '../../regras/imagemDoChat'
import type { PlayerState } from './estado'

export interface ImagemMostrada {
  /** O id da linha do chat. */
  id: string
  imagem: ImagemDoChat
  /** Quem mandou, como a linha o chama. */
  de: string
}

/** Muitas seguidas com um cartão aberto: ficam as mais novas, e as outras ela vê no chat. */
const MOSTRADAS_MAX = 20

/** O pedaço do estado com a imagem na fila; vazio quando ela não abre: linha comum, espera ou "Volto já" (ela vê no chat). */
export function aImagemAbre(state: PlayerState, abrir: true | undefined, linha: { id: string; imagem?: ImagemDoChat; de: string }): Pick<PlayerState, 'imagensMostradas'> {
  const { id, imagem, de } = linha
  if (abrir === undefined || imagem === undefined || state.status !== 'playing' || state.away === true) return {}
  return { imagensMostradas: [...(state.imagensMostradas ?? []), { id, imagem, de }].slice(-MOSTRADAS_MAX) }
}

/** Ela já viu, o prazo do aviso venceu, ou o mestre apagou a linha: a imagem sai da fila, e a que está aberta fecha. */
export function semAImagem(state: PlayerState, id: string): Pick<PlayerState, 'imagensMostradas'> {
  const fila = state.imagensMostradas
  return fila?.some((uma) => uma.id === id) === true ? { imagensMostradas: fila.filter((uma) => uma.id !== id) } : {}
}
