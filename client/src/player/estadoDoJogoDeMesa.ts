import { maiuscula } from '../minigames/mesa/comum'
import type { JogoDeMesaConviteMessage, JogoDeMesaEstadoMessage, JogoDeMesaHostMessage, JogoDeMesaMesaMessage } from '../net/protocoloDoJogoDeMesa'

/**
 * JOGOS DE MESA no cliente do jogador (docs/design/jogos-de-mesa/PLANO.md,
 * fatia F6): o que chegou do host, como estado puro. A conexão guarda o
 * resultado em `PlayerState.jogoDeMesa`; a tela desenha a escolha ("Jogar
 * nesta mesa"), os convites e a janela da partida em cima disto.
 *
 * `jogoDeMesa.recusado` não passa por aqui: vira um aviso que some sozinho,
 * na conexão, como a recusa da pesca.
 */

export interface JogoDeMesaDoJogador {
  /** A oferta da mesa tocada (`jogoDeMesa.mesa`): abre a escolha do jogo, ou "Assistir". */
  mesa?: Omit<JogoDeMesaMesaMessage, 'type'>
  /** Convites abertos, o próprio (lugar 0, para cancelar) inclusive. */
  convites: Omit<JogoDeMesaConviteMessage, 'type'>[]
  /** A partida na tela (jogando ou assistindo): o último `jogoDeMesa.estado`. */
  partida?: JogoDeMesaEstadoMessage
  /** Sobe quando chega uma partida nova: a janela remonta (e reabre se estava minimizada). */
  aberturas: number
  /** Texto curto para o aviso quieto (convite fechado, partida encerrada pelo mestre). */
  aviso?: string
}

const VAZIO: JogoDeMesaDoJogador = { convites: [], aberturas: 0 }

function semTipo<T extends { type: string }>(msg: T): Omit<T, 'type'> {
  const { type: _tipo, ...resto } = msg
  return resto
}

export function receberJogoDeMesa(atual: JogoDeMesaDoJogador | undefined, msg: JogoDeMesaHostMessage): JogoDeMesaDoJogador {
  const j = atual ?? VAZIO
  switch (msg.type) {
    case 'jogoDeMesa.mesa':
      return { ...j, mesa: semTipo(msg), aviso: undefined }
    case 'jogoDeMesa.convite': {
      const convites = [...j.convites.filter((c) => c.convite !== msg.convite), semTipo(msg)]
      // O desafio saiu: a escolha deste jogador fecha e o cartão dele (Cancelar) aparece.
      return { ...j, convites, mesa: msg.lugar === 0 ? undefined : j.mesa }
    }
    case 'jogoDeMesa.conviteFechado':
      // O mestre repete o fechamento a cada volta de queda: sem o convite na tela, não há cartão nem aviso.
      if (!j.convites.some((c) => c.convite === msg.convite)) return j
      return { ...j, convites: j.convites.filter((c) => c.convite !== msg.convite), aviso: msg.motivo }
    case 'jogoDeMesa.estado': {
      const nova = j.partida?.partida !== msg.partida
      // A mesa que ela só olha nunca toma a janela da partida em que ela tem lugar.
      if (nova && msg.lugar === null && temLugarNoJogo(j.partida)) return j
      return {
        ...j,
        partida: msg,
        // A partida nasce do convite com o mesmo id: o cartão fecha.
        convites: j.convites.filter((c) => c.convite !== msg.partida),
        mesa: nova ? undefined : j.mesa,
        aberturas: nova ? j.aberturas + 1 : j.aberturas,
      }
    }
    case 'jogoDeMesa.fim': {
      if (j.partida?.partida !== msg.partida) return j
      const partida: JogoDeMesaEstadoMessage = { ...j.partida, vez: null, lances: undefined }
      if ('resultado' in msg) return { ...j, partida: { ...partida, resultado: msg.resultado } }
      return { ...j, partida, aviso: `${maiuscula(msg.motivo)}.` }
    }
    case 'jogoDeMesa.recusado':
      return j
  }
}

/** A partida da tela ainda corre e é dela. */
function temLugarNoJogo(partida: JogoDeMesaEstadoMessage | undefined): boolean {
  return partida !== undefined && partida.lugar !== null && partida.vez !== null && partida.resultado === undefined
}

/** Fecha a janela da partida (Fechar, ou depois de desistir/sair). */
export function fecharPartidaDeMesa(j: JogoDeMesaDoJogador): JogoDeMesaDoJogador {
  return { ...j, partida: undefined }
}
