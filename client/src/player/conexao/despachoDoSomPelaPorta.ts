/**
 * SOM PELA PORTA (ideia 7): o leitor do `somPelaPorta` do mestre. Guarda a lista inteira do que ela ouve agora; quem
 * toca é `player/sonsDosObjetosDoJogador.ts` (o mesmo tocador dos sons dos objetos, com o corte do agudo) e quem
 * escreve a frase embaixo da tela é `pagina/SonsPelaPorta.tsx`.
 */
import { parseSomPelaPortaHostMessage } from '../../net/protocoloDoSomPelaPorta'
import type { PlayerState } from './estado'

export interface ContextoDoDespachoDoSomPelaPorta {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
}

export function criarDespachoDoSomPelaPorta(ctx: ContextoDoDespachoDoSomPelaPorta) {
  function despacharSomPelaPorta(data: Record<string, unknown>): void {
    // Só quem joga tem a mesa; o host também só manda a quem joga.
    if (ctx.state.status !== 'playing') return
    const msg = parseSomPelaPortaHostMessage(data)
    if (msg === null) return
    ctx.setState({ somPelaPorta: msg.lista })
  }
  return { despacharSomPelaPorta }
}
