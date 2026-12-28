/** O leitor das mensagens do mestre sobre os minigames, o jogo de mesa, o objeto, o documento e o puzzle. Saiu do switch de `despacharMensagem` em `createPlayerConnection`. */
import { parseDancaHostMessage, type DancaPlayerMessage } from '../../net/protocoloDaDanca'
import { receberDanca } from '../estadoDaDanca'
import { parseFogoHostMessage, type FogoPlayerMessage } from '../../net/protocoloDoFogo'
import { FOGO_RECUSA_AVISO_MS, receberFogo, type FogoParaOJogo } from '../estadoDoFogo'
import { parseBolhaHostMessage, type BolhaPlayerMessage } from '../../net/protocoloDaBolha'
import { parseAlavancaHostMessage, type AlavancaPlayerMessage, type AlavancaVivoMessage } from '../../net/protocoloDaAlavanca'
import { ALAVANCA_RECUSA_AVISO_MS, receberAlavanca } from '../estadoDaAlavanca'
import { BOLHA_RECUSA_AVISO_MS, receberBolha } from '../estadoDaBolha'
import { parseObjetoHostMessage, textoDaRecusaDoObjeto } from '../../net/protocoloDoObjeto'
import { parsePuzzleHostMessage, type PuzzleHostMessage } from '../../net/protocoloDoPuzzle'
import { parseDocumentoHostMessage } from '../../net/protocoloDoDocumento'
import { parseAlquimiaHostMessage, type AlquimiaPlayerMessage } from '../../net/protocoloDaAlquimia'
import { ALQUIMIA_RECUSA_AVISO_MS, receberAlquimia } from '../estadoDaAlquimia'
import { parseCassinoHostMessage, type CassinoPlayerMessage } from '../../net/protocoloDoCassino'
import { parseBingoHostMessage } from '../../net/protocoloDoBingo'
import { parseKenoHostMessage } from '../../net/protocoloDoKeno'
import { parsePachinkoHostMessage } from '../../net/protocoloDoPachinko'
import { CASSINO_RECUSA_AVISO_MS, receberCassino, receberDoBingo, receberDoKeno, receberDoPachinko, textoDaRecusaDoCassino } from '../estadoDoCassino'
import { festaNoMapaMs } from '../../regras/cassino/festa'
import { avisarNoMapaDoCassino } from './avisoDoCassino'
import { parsePescaHostMessage, type PescaPlayerMessage } from '../../net/protocoloDaPesca'
import { parseJogoDeMesaHostMessage } from '../../net/protocoloDoJogoDeMesa'
import { receberJogoDeMesa } from '../estadoDoJogoDeMesa'
import { PESCA_RECUSA_AVISO_MS, receberPesca } from '../estadoDaPesca'
import { parseTiroHostMessage, type TiroPlayerMessage } from '../../net/protocoloDoTiro'
import { receberTiro, TIRO_RECUSA_AVISO_MS } from '../estadoDoTiro'
import { conviteAbreNaTela, type ProntosDados } from './conviteNaTela'
import { OBJETO_RECUSA_AVISO_MS, DOCUMENTO_RECUSA_AVISO_MS } from './partesDoEstado'
import type { PlayerState } from './estado'

/** No fogo, na bolha e na alavanca cada chamada é uma sessão nova: o convite de uma sessão que a página já viu só pode ser o da volta. */
const SESSAO_POR_CHAMADA = true

/** O que criarDespachoDosMinigames usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDoDespachoDosMinigames {
  readonly isTable: boolean
  readonly state: PlayerState
  nextNoticeId: number
  readonly telasQueFechou: Map<string, string>
  readonly prontosDados: ProntosDados
  readonly ouvintesDoFogo: Set<(msg: FogoParaOJogo) => void>
  readonly ouvintesDaAlavanca: Set<(msg: AlavancaVivoMessage) => void>
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly receberPuzzle: (msg: PuzzleHostMessage) => void
  readonly enviarDanca: (message: DancaPlayerMessage) => boolean
  readonly enviarFogo: (message: FogoPlayerMessage) => boolean
  readonly enviarBolha: (message: BolhaPlayerMessage) => boolean
  readonly enviarAlavanca: (message: AlavancaPlayerMessage) => boolean
  readonly enviarAlquimia: (message: AlquimiaPlayerMessage) => boolean
  readonly enviarCassino: (message: CassinoPlayerMessage) => boolean
  readonly enviarPesca: (message: PescaPlayerMessage) => boolean
  readonly enviarTiro: (message: TiroPlayerMessage) => boolean
}

export function criarDespachoDosMinigames(ctx: ContextoDoDespachoDosMinigames) {
  /** As mensagens do mestre sobre os minigames, o jogo de mesa, o objeto, o documento e o puzzle. */
  function despacharMinigames(data: Record<string, unknown>): void {
    switch (data.type) {
      case 'danca.convite':
      case 'danca.estado':
      case 'danca.comecar':
      case 'danca.pausa':
      case 'danca.retoma':
      case 'danca.encerra':
      case 'danca.colegas':
      case 'danca.desfecho': {
        // A tela da mesa só olha: a dança é de quem o mestre chamou.
        if (ctx.isTable) return
        const msg = parseDancaHostMessage(data)
        if (msg === null) return
        if (msg.type === 'danca.convite') {
          const sabe = { repetido: msg.volta === true, mestreATemPronta: msg.pronto !== undefined }
          if (!conviteAbreNaTela(ctx, 'danca', { sessao: msg.sessao, convite: msg }, sabe, () => ctx.enviarDanca({ type: 'danca.desistir', sessao: msg.sessao }))) return
        }
        const danca = receberDanca(ctx.state.danca, msg, performance.now())
        if (danca !== ctx.state.danca) ctx.setState({ danca })
        return
      }
      case 'fogo.convite':
      case 'fogo.estado':
      case 'fogo.comecar':
      case 'fogo.entradas':
      case 'fogo.sair':
      case 'fogo.pausa':
      case 'fogo.retoma':
      case 'fogo.encerra':
      case 'fogo.desfecho':
      case 'fogo.recusado': {
        // A tela da mesa só olha: o fogo é de quem o mestre chamou.
        if (ctx.isTable) return
        const msg = parseFogoHostMessage(data)
        if (msg === null) return
        if (msg.type === 'fogo.convite') {
          const sabe = { repetido: SESSAO_POR_CHAMADA, mestreATemPronta: msg.pronto !== undefined }
          if (!conviteAbreNaTela(ctx, 'fogo', { sessao: msg.sessao, convite: msg }, sabe, () => ctx.enviarFogo({ type: 'fogo.desistir', sessao: msg.sessao, motivo: 'recusou' }))) return
        }
        if (msg.type === 'fogo.recusado') {
          if (ctx.state.status !== 'playing') return
          const id = ctx.nextNoticeId++
          ctx.setState({ fogoRecusado: { id, pinId: msg.pinId, motivo: msg.motivo } })
          setTimeout(() => {
            if (ctx.state.fogoRecusado?.id === id) ctx.setState({ fogoRecusado: undefined })
          }, FOGO_RECUSA_AVISO_MS)
          return
        }
        if (msg.type === 'fogo.entradas' || msg.type === 'fogo.sair') {
          // Só a sessão que está na tela: a de antes é atrasada e cai.
          if (ctx.state.fogo?.sessao !== msg.sessao) return
          for (const ouvinte of ctx.ouvintesDoFogo) ouvinte(msg)
          return
        }
        const fogo = receberFogo(ctx.state.fogo, msg)
        if (fogo !== ctx.state.fogo) ctx.setState({ fogo })
        return
      }
      case 'bolha.convite':
      case 'bolha.estado':
      case 'bolha.comecar':
      case 'bolha.pausa':
      case 'bolha.retoma':
      case 'bolha.encerra':
      case 'bolha.desfecho':
      case 'bolha.recusado': {
        // A tela da mesa só olha: a bolha é de quem o mestre chamou.
        if (ctx.isTable) return
        const msg = parseBolhaHostMessage(data)
        if (msg === null) return
        if (msg.type === 'bolha.convite') {
          const sabe = { repetido: SESSAO_POR_CHAMADA, mestreATemPronta: msg.pronto === true }
          if (!conviteAbreNaTela(ctx, 'bolha', { sessao: msg.sessao, convite: msg }, sabe, () => ctx.enviarBolha({ type: 'bolha.desistir', sessao: msg.sessao, motivo: 'recusou' }))) return
        }
        if (msg.type === 'bolha.recusado') {
          if (ctx.state.status !== 'playing') return
          const id = ctx.nextNoticeId++
          ctx.setState({ bolhaRecusado: { id, pinId: msg.pinId, motivo: msg.motivo } })
          setTimeout(() => {
            if (ctx.state.bolhaRecusado?.id === id) ctx.setState({ bolhaRecusado: undefined })
          }, BOLHA_RECUSA_AVISO_MS)
          return
        }
        const bolha = receberBolha(ctx.state.bolha, msg)
        if (bolha !== ctx.state.bolha) ctx.setState({ bolha })
        return
      }
      case 'alavanca.convite':
      case 'alavanca.estado':
      case 'alavanca.comecar':
      case 'alavanca.vivo':
      case 'alavanca.fim':
      case 'alavanca.encerra':
      case 'alavanca.recusado': {
        // A tela da mesa só olha: a alavanca é de quem o mestre chamou.
        if (ctx.isTable) return
        const msg = parseAlavancaHostMessage(data)
        if (msg === null) return
        if (msg.type === 'alavanca.convite') {
          const sabe = { repetido: SESSAO_POR_CHAMADA, mestreATemPronta: msg.pronto === true }
          if (!conviteAbreNaTela(ctx, 'alavanca', { sessao: msg.sessao, convite: msg }, sabe, () => ctx.enviarAlavanca({ type: 'alavanca.desistir', sessao: msg.sessao }))) return
        }
        if (msg.type === 'alavanca.recusado') {
          if (ctx.state.status !== 'playing') return
          const id = ctx.nextNoticeId++
          ctx.setState({ alavancaRecusado: { id, pinId: msg.pinId, motivo: msg.motivo } })
          setTimeout(() => {
            if (ctx.state.alavancaRecusado?.id === id) ctx.setState({ alavancaRecusado: undefined })
          }, ALAVANCA_RECUSA_AVISO_MS)
          return
        }
        if (msg.type === 'alavanca.vivo') {
          // Só a sessão que está na tela: a de antes é atrasada e cai.
          if (ctx.state.alavanca?.sessao !== msg.sessao) return
          for (const ouvinte of ctx.ouvintesDaAlavanca) ouvinte(msg)
          return
        }
        const alavanca = receberAlavanca(ctx.state.alavanca, msg)
        if (alavanca !== ctx.state.alavanca) ctx.setState({ alavanca })
        return
      }
      case 'jogoDeMesa.mesa':
      case 'jogoDeMesa.recusado':
      case 'jogoDeMesa.convite':
      case 'jogoDeMesa.conviteFechado':
      case 'jogoDeMesa.estado':
      case 'jogoDeMesa.fim': {
        // A tela da mesa (TV) fica de fora na primeira entrega (PLANO.md, P5).
        if (ctx.isTable) return
        const msg = parseJogoDeMesaHostMessage(data)
        if (msg === null || ctx.state.status !== 'playing') return
        if (msg.type === 'jogoDeMesa.recusado') {
          const id = ctx.nextNoticeId++
          ctx.setState({ jogoDeMesaRecusada: { id, propId: msg.propId, motivo: msg.motivo } })
          setTimeout(() => {
            if (ctx.state.jogoDeMesaRecusada?.id === id) ctx.setState({ jogoDeMesaRecusada: undefined })
          }, PESCA_RECUSA_AVISO_MS)
          return
        }
        ctx.setState({ jogoDeMesa: receberJogoDeMesa(ctx.state.jogoDeMesa, msg) })
        return
      }
      case 'alquimia.mesa':
      case 'alquimia.preparo':
      case 'alquimia.frasco':
      case 'alquimia.caderno':
      case 'alquimia.recusado': {
        // A tela da mesa só olha: a bancada é de quem encostou.
        if (ctx.isTable) return
        const msg = parseAlquimiaHostMessage(data)
        if (msg === null) return
        // Antes de olhar o mapa: na mesa que reabre, o caderno pode chegar antes de o mestre abrir um mapa, e só vai uma vez.
        if ('caderno' in msg && msg.caderno !== undefined) ctx.setState({ cadernoDeAlquimia: msg.caderno })
        if (ctx.state.status !== 'playing') return
        const aberta = ctx.state.alquimia
        if (msg.type === 'alquimia.mesa') {
          const sabe = { repetido: msg.volta === true, mestreATemPronta: false }
          if (!conviteAbreNaTela(ctx, 'alquimia', { sessao: msg.sessao, convite: msg }, sabe, () => ctx.enviarAlquimia({ type: 'alquimia.sair', sessao: msg.sessao }))) return
        } else if (msg.type !== 'alquimia.caderno') {
          // O mestre respondeu ao "Preparar": não há mais Pronto a repetir na volta de uma queda.
          ctx.prontosDados.delete('alquimia')
        }
        if (msg.type === 'alquimia.recusado' && aberta?.convite.pinId !== msg.pinId) {
          const id = ctx.nextNoticeId++
          ctx.setState({ alquimiaRecusada: { id, pinId: msg.pinId, motivo: msg.motivo } })
          setTimeout(() => {
            // Só apaga o próprio aviso: uma recusa nova no meio tem o seu tempo.
            if (ctx.state.alquimiaRecusada?.id === id) ctx.setState({ alquimiaRecusada: undefined })
          }, ALQUIMIA_RECUSA_AVISO_MS)
          return
        }
        const alquimia = receberAlquimia(aberta, msg)
        if (alquimia !== aberta) ctx.setState({ alquimia, alquimiaRecusada: undefined })
        return
      }
      case 'cassino.maquina':
      case 'cassino.giro':
      case 'cassino.conta':
      case 'cassino.recusado':
      case 'cassino.festa': {
        // A tela da mesa só olha: a máquina é de quem encostou, ou de quem o mestre chamou.
        if (ctx.isTable || ctx.state.status !== 'playing') return
        const msg = parseCassinoHostMessage(data)
        if (msg === null) return
        if (msg.type === 'cassino.festa') {
          const { type: _type, ...festa } = msg
          const id = ctx.nextNoticeId++
          ctx.setState({ festasDoCassino: [...(ctx.state.festasDoCassino ?? []), { ...festa, id }] })
          setTimeout(() => {
            const restam = ctx.state.festasDoCassino?.filter((outra) => outra.id !== id) ?? []
            ctx.setState({ festasDoCassino: restam.length === 0 ? undefined : restam })
          }, festa.emMs + festaNoMapaMs(festa.tamanho))
          return
        }
        const aberta = ctx.state.cassino
        if (msg.type === 'cassino.maquina' && msg.mudou !== true) {
          const sabe = { repetido: msg.volta === true, mestreATemPronta: false }
          if (!conviteAbreNaTela(ctx, 'cassino', { sessao: msg.sessao, convite: msg }, sabe, () => ctx.enviarCassino({ type: 'cassino.sair', sessao: msg.sessao }))) return
        }
        if (msg.type === 'cassino.recusado' && aberta?.convite.pinId !== msg.pinId) {
          avisarNoMapaDoCassino(ctx, textoDaRecusaDoCassino(msg), CASSINO_RECUSA_AVISO_MS)
          return
        }
        // Outra levou o que a mesa juntou: a placa dela só desce quando os rolos da outra pararem, senão ela sabe do prêmio antes.
        const poteDeAntes = aberta?.conta.pote
        if (msg.type === 'cassino.conta' && msg.poteEmMs !== undefined && poteDeAntes !== undefined) {
          const { pote } = msg.conta
          setTimeout(() => {
            const agora = ctx.state.cassino
            if (agora?.sessao === msg.sessao && agora.conta.pote === poteDeAntes) ctx.setState({ cassino: { ...agora, conta: { ...agora.conta, pote } } })
          }, msg.poteEmMs)
          msg.conta = { ...msg.conta, pote: poteDeAntes }
        }
        const cassino = receberCassino(aberta, msg)
        if (cassino !== aberta) ctx.setState({ cassino, avisoDoCassino: undefined })
        return
      }
      case 'keno.mesa':
      case 'keno.sorteio': {
        const msg = ctx.isTable || ctx.state.status !== 'playing' ? null : parseKenoHostMessage(data)
        const aberta = ctx.state.cassino
        const cassino = msg === null ? aberta : receberDoKeno(aberta, msg, performance.now())
        if (cassino !== aberta) ctx.setState({ cassino })
        return
      }
      case 'bingo.mesa': {
        const msg = ctx.isTable || ctx.state.status !== 'playing' ? null : parseBingoHostMessage(data)
        const aberta = ctx.state.cassino
        const cassino = msg === null ? aberta : receberDoBingo(aberta, msg, performance.now())
        if (cassino !== aberta) ctx.setState({ cassino })
        return
      }
      case 'pachinko.mesa':
      case 'pachinko.trecho':
      case 'pachinko.pago': {
        const msg = ctx.isTable || ctx.state.status !== 'playing' ? null : parsePachinkoHostMessage(data)
        const aberta = ctx.state.cassino
        const cassino = msg === null ? aberta : receberDoPachinko(aberta, msg)
        if (cassino !== aberta) ctx.setState({ cassino })
        return
      }
      case 'pesca.convite':
      case 'pesca.estado':
      case 'pesca.pausa':
      case 'pesca.retoma':
      case 'pesca.encerra':
      case 'pesca.recusado': {
        // A tela da mesa só olha: a pesca é de quem entrou nela.
        if (ctx.isTable) return
        const msg = parsePescaHostMessage(data)
        if (msg === null) return
        if (msg.type === 'pesca.convite') {
          const sabe = { repetido: msg.volta === true, mestreATemPronta: false }
          if (!conviteAbreNaTela(ctx, 'pesca', { sessao: msg.sessao, convite: msg }, sabe, () => ctx.enviarPesca({ type: 'pesca.fim', sessao: msg.sessao, cesto: [] }))) return
        }
        if (msg.type === 'pesca.recusado') {
          if (ctx.state.status !== 'playing') return
          const id = ctx.nextNoticeId++
          ctx.setState({ pescaRecusada: { id, pinId: msg.pinId, motivo: msg.motivo } })
          setTimeout(() => {
            // Só apaga o próprio aviso: uma recusa nova no meio tem o seu tempo.
            if (ctx.state.pescaRecusada?.id === id) ctx.setState({ pescaRecusada: undefined })
          }, PESCA_RECUSA_AVISO_MS)
          return
        }
        const pesca = receberPesca(ctx.state.pesca, msg, performance.now())
        if (pesca !== ctx.state.pesca) ctx.setState({ pesca })
        return
      }
      case 'objeto.jogo':
      case 'objeto.desfecho':
      case 'objeto.recusado': {
        // A tela da mesa só olha: o objeto é de quem encostou.
        if (ctx.isTable) return
        const msg = parseObjetoHostMessage(data)
        if (msg === null || ctx.state.status !== 'playing') return
        if (msg.type === 'objeto.recusado') {
          const objetoAberto = ctx.state.objeto
          // Recusa da vitória (alguém abriu antes): a tela do jogo mostra; a do pedido vira aviso.
          if (objetoAberto !== undefined && objetoAberto.propId === msg.propId && objetoAberto.venceuEnviado) {
            // A senha errada (ou travada), e a ficha que saiu de perto ou está parada, não fecham nada: a tela dela diz e deixa tentar de novo.
            const daParaTentarDeNovo = msg.motivo === 'senha_errada' || msg.motivo === 'trancado' || msg.motivo === 'longe' || msg.motivo === 'congelado'
            if (objetoAberto.trancado !== undefined && daParaTentarDeNovo) {
              ctx.setState({ objeto: { ...objetoAberto, venceuEnviado: false, senhaRecusada: { id: ctx.nextNoticeId++, texto: msg.texto ?? textoDaRecusaDoObjeto(msg.motivo) } } })
              return
            }
            ctx.setState({ objeto: { ...objetoAberto, recusa: msg.motivo, ...(msg.texto === undefined ? {} : { recusaTexto: msg.texto }) } })
            return
          }
          const id = ctx.nextNoticeId++
          ctx.setState({ objetoRecusado: { id, propId: msg.propId, motivo: msg.motivo, ...(msg.texto === undefined ? {} : { texto: msg.texto }) } })
          setTimeout(() => {
            if (ctx.state.objetoRecusado?.id === id) ctx.setState({ objetoRecusado: undefined })
          }, OBJETO_RECUSA_AVISO_MS)
          return
        }
        if (msg.type === 'objeto.jogo') {
          const { sessao, propId, jogo, nome, semente, dificuldade, trancado } = msg
          ctx.setState({ objeto: { sessao, propId, jogo, nome, semente, dificuldade, venceuEnviado: false, desfecho: null, recusa: null, ...(trancado === undefined ? {} : { trancado }) }, objetoRecusado: undefined })
          return
        }
        const emJogo = ctx.state.objeto
        if (emJogo === undefined || emJogo.sessao !== msg.sessao) return
        ctx.setState({ objeto: { ...emJogo, desfecho: msg.desfecho } })
        return
      }
      case 'documento.conteudo':
      case 'documento.recusado': {
        // A tela da mesa só olha: quem lê é quem encostou.
        if (ctx.isTable) return
        const msg = parseDocumentoHostMessage(data)
        if (msg === null || ctx.state.status !== 'playing') return
        const id = ctx.nextNoticeId++
        if (msg.type === 'documento.conteudo') {
          const { documento, guardado, noMapaId } = msg
          ctx.setState({ documento: noMapaId === undefined ? { id, documento, guardado } : { id, documento, guardado, noMapaId }, documentoRecusado: undefined })
          return
        }
        ctx.setState({ documentoRecusado: { id, motivo: msg.motivo } })
        setTimeout(() => {
          // Só apaga o próprio aviso: uma recusa nova no meio tem o seu tempo.
          if (ctx.state.documentoRecusado?.id === id) ctx.setState({ documentoRecusado: undefined })
        }, DOCUMENTO_RECUSA_AVISO_MS)
        return
      }
      case 'puzzle.vista':
      case 'puzzle.recusado':
      case 'puzzle.castigo':
      case 'puzzle.resolvido':
      case 'puzzle.fechado': {
        // A tela da mesa só olha: o puzzle é de quem encostou.
        if (ctx.isTable) return
        const msg = parsePuzzleHostMessage(data)
        if (msg === null || ctx.state.status !== 'playing') return
        ctx.receberPuzzle(msg)
        return
      }
      case 'tiro.convite':
      case 'tiro.estado':
      case 'tiro.inicio':
      case 'tiro.pausa':
      case 'tiro.retoma':
      case 'tiro.encerra':
      case 'tiro.recusado': {
        // A tela da mesa só olha: a barraca é de quem entrou nela.
        if (ctx.isTable) return
        const msg = parseTiroHostMessage(data)
        if (msg === null) return
        if (msg.type === 'tiro.convite') {
          const sabe = { repetido: msg.volta === true, mestreATemPronta: false }
          if (!conviteAbreNaTela(ctx, 'tiro', { sessao: msg.sessao, convite: msg }, sabe, () => ctx.enviarTiro({ type: 'tiro.desistir', sessao: msg.sessao }))) return
        }
        if (msg.type === 'tiro.recusado') {
          if (ctx.state.status !== 'playing') return
          const id = ctx.nextNoticeId++
          ctx.setState({ tiroRecusado: { id, pinId: msg.pinId, motivo: msg.motivo } })
          setTimeout(() => {
            if (ctx.state.tiroRecusado?.id === id) ctx.setState({ tiroRecusado: undefined })
          }, TIRO_RECUSA_AVISO_MS)
          return
        }
        const tiro = receberTiro(ctx.state.tiro, msg, performance.now())
        if (tiro !== ctx.state.tiro) ctx.setState({ tiro })
        return
      }
    }
  }

  return { despacharMinigames }
}
