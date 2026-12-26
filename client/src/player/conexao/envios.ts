/** O que sai para o mestre: `send` e os `enviar*` dos minigames (cada um passa antes pela mesma conferência do host), mais a vista do puzzle que chega. Saiu da closure de `createPlayerConnection`. */
import { type DancaPlayerMessage, parseDancaPlayerMessage } from '../../net/protocoloDaDanca'
import { type ObjetoPlayerMessage, parseObjetoPlayerMessage } from '../../net/protocoloDoObjeto'
import { type DocumentoPlayerMessage, parseDocumentoPlayerMessage } from '../../net/protocoloDoDocumento'
import { type PuzzlePlayerMessage, parsePuzzlePlayerMessage, type PuzzleHostMessage } from '../../net/protocoloDoPuzzle'
import { paredeDoSelo } from '../../lib/fechaduras/fechadura'
import { respostaDaFechadura } from '../fechadura/respostaDaFechadura'
import { estatuaDoSelo } from '../../puzzles/estatuas/estatuasQueAndam'
import { avisoDaEstatua } from '../puzzle/estatuaNoMapa'
import { PUZZLE_RECUSA_AVISO_MS } from './partesDoEstado'
import { type JogoDeMesaPlayerMessage, parseJogoDeMesaPlayerMessage } from '../../net/protocoloDoJogoDeMesa'
import { type AlquimiaPlayerMessage, parseAlquimiaPlayerMessage } from '../../net/protocoloDaAlquimia'
import { type CassinoPlayerMessage, parseCassinoPlayerMessage } from '../../net/protocoloDoCassino'
import { type PescaPlayerMessage, parsePescaPlayerMessage } from '../../net/protocoloDaPesca'
import { type FogoPlayerMessage, parseFogoPlayerMessage } from '../../net/protocoloDoFogo'
import { type BolhaPlayerMessage, parseBolhaPlayerMessage } from '../../net/protocoloDaBolha'
import { type AlavancaPlayerMessage, parseAlavancaPlayerMessage } from '../../net/protocoloDaAlavanca'
import { type TiroPlayerMessage, parseTiroPlayerMessage } from '../../net/protocoloDoTiro'
import { type PlayerMessage, type SomFalhouMessage, type CutsceneProntaMessage, type CutsceneCarregandoMessage, type CutsceneVideoDoJogador, PLAYER_MESSAGE_MAX_BYTES } from '../../net/protocol'
import type { SomTocouMessage } from '../../net/protocoloDoSomDoLugar'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import type { CampanhaPlayerMessage } from '../../net/campanha/protocoloDaCampanha'
import type { ImagemDoChatPlayerMessage } from '../../net/protocoloDaImagemDoChat'
import { SOCKET_OPEN, utf8 } from './prazos'
import type { PlayerState } from './estado'
import type { VariaveisDaConexao } from './variaveis'

/** O que criarEnvios usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDosEnvios extends Pick<VariaveisDaConexao, 'nextNoticeId' | 'state' | 'puzzleQueSaiu' | 'socket'> {
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly isTable: boolean
  /** O objeto que ela acaba de acionar: o aviso da resposta fala dele. */
  readonly lembrarAcionado: (propId: string | null) => void
}

export function criarEnvios(ctx: ContextoDosEnvios) {
  /**
   * DANÇA: o lote e o placar passam pela MESMA conferência do host antes de
   * sair — o que ele recusaria calado não gasta a cota de mensagens do servidor.
   */
  function enviarDanca(message: DancaPlayerMessage): boolean {
    const conferida = parseDancaPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /** PESCA: a mesma conferência do host antes de sair, como a dança. */
  /** BAÚ, CAIXA E BARRIL: a mesma conferência do host antes de sair. */
  function enviarObjeto(message: ObjetoPlayerMessage): boolean {
    const conferida = parseObjetoPlayerMessage(message)
    if (conferida?.type === 'objeto.acionar') ctx.lembrarAcionado(conferida.propId)
    return conferida !== null && send(conferida)
  }

  /** DOCUMENTOS: a mesma conferência do host antes de sair. */
  function enviarDocumento(message: DocumentoPlayerMessage): boolean {
    const conferida = parseDocumentoPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /** PUZZLES: a mesma conferência do host antes de sair. */
  function enviarPuzzle(message: PuzzlePlayerMessage): boolean {
    const conferida = parsePuzzlePlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /**
   * PUZZLES: o que o host mandou. A vista abre a tela (a primeira, ou a que o
   * host reenviou depois do F5) ou a atualiza; recusa, castigo, desfecho e
   * fechado só valem para o puzzle aberto. A recusa sem puzzle aberto (o
   * "Examinar" de longe) vira aviso que some sozinho.
   */
  function receberPuzzle(msg: PuzzleHostMessage): void {
    // FECHADURAS: o selo `fechadura:<wallId>` é a porta trancada, não um puzzle aberto.
    const paredeDaFechadura = msg.type === 'puzzle.vista' ? null : paredeDoSelo(msg.desafioId)
    if (paredeDaFechadura !== null) {
      const resposta = respostaDaFechadura(paredeDaFechadura, msg)
      if (resposta !== null) ctx.setState({ fechaduraResposta: { id: ctx.nextNoticeId++, ...resposta } })
      return
    }
    // ESTÁTUAS NO MAPA (01/12): o selo `estatuas:<propId>` é o empurrão no mapa; a resposta vira um aviso que some sozinho.
    if (msg.type !== 'puzzle.vista' && estatuaDoSelo(msg.desafioId) !== null) {
      const aviso = avisoDaEstatua(msg)
      if (aviso === null) return
      const id = ctx.nextNoticeId++
      ctx.setState({ estatuaAviso: { id, ...aviso } })
      setTimeout(() => {
        if (ctx.state.estatuaAviso?.id === id) ctx.setState({ estatuaAviso: undefined })
      }, aviso.tipo === 'resolvido' ? PUZZLE_RECUSA_AVISO_MS * 2 : PUZZLE_RECUSA_AVISO_MS)
      return
    }
    const aberto = ctx.state.puzzle
    if (msg.type === 'puzzle.vista') {
      const vista = msg.vista
      if (vista.desafioId === ctx.puzzleQueSaiu) return
      if (aberto !== undefined && aberto.desafioId === vista.desafioId && aberto.fechado === null) {
        // Zerado pelo mestre: o cartão de antes não vale mais, e o próximo desfecho é outro.
        ctx.setState({ puzzle: { ...aberto, vista, resolvido: vista.resolvido ? aberto.resolvido : null } })
        return
      }
      ctx.setState({ puzzle: { desafioId: vista.desafioId, vista, recusa: null, castigo: null, resolvido: null, fechado: null }, puzzleRecusado: undefined })
      return
    }
    const desteAberto = aberto !== undefined && aberto.desafioId === msg.desafioId ? aberto : undefined
    switch (msg.type) {
      case 'puzzle.recusado': {
        const id = ctx.nextNoticeId++
        if (desteAberto !== undefined && desteAberto.fechado === null) {
          ctx.setState({ puzzle: { ...desteAberto, recusa: { id, motivo: msg.motivo } } })
          return
        }
        if (aberto !== undefined) return
        ctx.setState({ puzzleRecusado: { id, desafioId: msg.desafioId, motivo: msg.motivo } })
        setTimeout(() => {
          // Só apaga o próprio aviso: uma recusa nova no meio tem o seu tempo.
          if (ctx.state.puzzleRecusado?.id === id) ctx.setState({ puzzleRecusado: undefined })
        }, PUZZLE_RECUSA_AVISO_MS)
        return
      }
      case 'puzzle.castigo':
        if (desteAberto !== undefined) ctx.setState({ puzzle: { ...desteAberto, castigo: { id: ctx.nextNoticeId++, erro: msg.erro, castigo: msg.castigo } } })
        return
      case 'puzzle.resolvido': {
        // Já com o cartão deste desfecho: é o mestre repetindo na volta de uma queda.
        if (desteAberto === undefined || (desteAberto.resolvido !== null && desteAberto.vista.resolvido)) return
        const { type: _tipo, desafioId: _desafio, ...resolvido } = msg
        ctx.setState({ puzzle: { ...desteAberto, resolvido } })
        return
      }
      case 'puzzle.fechado':
        if (desteAberto !== undefined) ctx.setState({ puzzle: { ...desteAberto, fechado: msg.motivo } })
        return
    }
  }

  /** JOGOS DE MESA: a mesma conferência do host antes de sair, como a pesca. */
  function enviarJogoDeMesa(message: JogoDeMesaPlayerMessage): boolean {
    const conferida = parseJogoDeMesaPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /** MESA DE ALQUIMIA: a mesma conferência do host antes de sair, como a pesca. */
  function enviarAlquimia(message: AlquimiaPlayerMessage): boolean {
    const conferida = parseAlquimiaPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  function enviarCassino(message: CassinoPlayerMessage): boolean {
    const conferida = parseCassinoPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  function enviarPesca(message: PescaPlayerMessage): boolean {
    const conferida = parsePescaPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /** FOGO: a mesma conferência do host antes de sair, como a dança. */
  function enviarFogo(message: FogoPlayerMessage): boolean {
    const conferida = parseFogoPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /** BOLHA: a mesma conferência do host antes de sair, como o fogo. */
  function enviarBolha(message: BolhaPlayerMessage): boolean {
    const conferida = parseBolhaPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /** ALAVANCA: a mesma conferência do host antes de sair, como a bolha. */
  function enviarAlavanca(message: AlavancaPlayerMessage): boolean {
    const conferida = parseAlavancaPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  /** TIRO: a mesma conferência do host antes de sair, como a pesca. */
  function enviarTiro(message: TiroPlayerMessage): boolean {
    const conferida = parseTiroPlayerMessage(message)
    return conferida !== null && send(conferida)
  }

  function send(message: PlayerMessage | SomFalhouMessage | SomTocouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage | CampanhaPlayerMessage | ImagemDoChatPlayerMessage): boolean {
    // Tela da mesa só olha: nenhum pedido sai dela, nem se o mestre errar e der uma ficha a ela.
    // A exceção é o `som.falhou` (a TV toca os sons, decisão de 23/10) e o `som.tocou`, que o desfaz: o mestre precisa saber que ela não soou.
    // E o `cutscene.pronta` e o `cutscene.carregando` (09/11): a TV também toca a abertura, e a mesa espera por ela para largar.
    const daTela = message.type === 'join' || message.type === 'ping' || message.type === 'som.falhou' || message.type === 'som.tocou' || message.type === 'cutscene.pronta' || message.type === 'cutscene.carregando' || message.type.startsWith('cutscene.video.')
    if (ctx.isTable && !daTela) return false
    if (!ctx.socket || ctx.socket.readyState !== SOCKET_OPEN) return false
    const texto = JSON.stringify(message)
    // O servidor fecha o socket de quem manda acima do teto: melhor a mensagem
    // não sair (quem chamou recebe `false`) do que o jogador cair da mesa.
    // `length * 3` é teto de bytes em UTF-8; só as grandes pagam o encode.
    if (texto.length * 3 > PLAYER_MESSAGE_MAX_BYTES && utf8.encode(texto).length > PLAYER_MESSAGE_MAX_BYTES) return false
    ctx.socket.send(texto)
    return true
  }

  return { enviarDanca, enviarObjeto, enviarDocumento, enviarPuzzle, receberPuzzle, enviarJogoDeMesa, enviarAlquimia, enviarCassino, enviarPesca, enviarFogo, enviarBolha, enviarAlavanca, enviarTiro, send }
}
