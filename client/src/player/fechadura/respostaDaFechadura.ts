import { textoDaRecusaDoPuzzle, type PuzzleHostMessage } from '../../net/protocoloDoPuzzle'

/**
 * FECHADURAS NO JOGADOR: a resposta do host a uma tentativa de abrir a porta,
 * como a moldura a lê. Chega pelo fio do puzzle com o selo `fechadura:<wallId>`
 * (`net/fechaduraNoHost.ts`): a recusa, o "não abriu" (com o que aconteceu) e o
 * "abriu". O `id` sobe a cada resposta, para a moldura reagir à nova.
 */
export interface RespostaDaFechaduraNoJogador {
  id: number
  wallId: string
  tipo: 'recusado' | 'falhou' | 'abriu'
  texto: string
}

export function respostaDaFechadura(wallId: string, msg: PuzzleHostMessage): Omit<RespostaDaFechaduraNoJogador, 'id'> | null {
  switch (msg.type) {
    case 'puzzle.recusado':
      return { wallId, tipo: 'recusado', texto: textoDaRecusaDoPuzzle(msg.motivo) }
    case 'puzzle.castigo':
      return { wallId, tipo: 'falhou', texto: msg.castigo.texto }
    case 'puzzle.resolvido':
      return { wallId, tipo: 'abriu', texto: msg.texto }
    case 'puzzle.vista':
    case 'puzzle.fechado':
      return null
  }
}
