/** O leitor das mensagens do mestre sobre a entrada na sala (boas-vindas, espera) e a troca de cena. Saiu do switch de `despacharMensagem` em `createPlayerConnection`. */
import { estouNaPeca } from '../estadoDoCassino'
import { esquecerDeixadas } from '../estadoDoJogoDeMesa'
import type { TransicaoEscolhida } from '../../transicoes/catalogo'
import { isRoomName } from '../../net/protocol'
import type { ObjetoPlayerMessage } from '../../net/protocoloDoObjeto'
import type { CassinoPlayerMessage } from '../../net/protocoloDoCassino'
import { parseArrivalText } from '../../lib/arrivalText'
import { receberCriadasDasFichas } from '../../lib/condicoes/recebidasDoMestre'
import type { TravelNotice } from './avisos'
import { type ChatUnread, EMPTY_CHAT_LOG, NO_CHAT_UNREAD } from './chatECorreio'
import type { ProntosDados } from './conviteNaTela'
import type { PlayerState } from './estado'
import { largarOsJogosDaMesaDeAntes } from './jogosDaMesaDeAntes'
import { travelPhaseOfSceneChange, NO_ROUTE, SENHA_NAO_CHEGOU } from './prazos'
import type { StorageLike, PlayerConnectionOptions } from './opcoes'
import { writeResume } from './memoriaDoAparelho'
import type { ReceivedView } from './leitoresDaVista'

/** O que criarDespachoDaEntrada usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDoDespachoDaEntrada {
  readonly code: PlayerConnectionOptions['code']
  readonly isTable: boolean
  readonly storage: StorageLike | null
  pendingPin: Extract<PlayerConnectionOptions['conta'], { pin: string }> | null
  pendingBilhete: string | null
  readonly state: PlayerState
  received: ReceivedView | null
  chatUnreadBeforeWelcome: ChatUnread
  mesa: string | null
  readonly prontosDados: ProntosDados
  readonly clearSignalTimers: () => void
  nextNoticeId: number
  readonly clearMapSharedTimer: () => void
  arrivalFromMapId: string | null
  arrivalTokenId: string | null
  readonly clearDoorNotice: () => void
  readonly clearMoveNotice: () => void
  readonly clearHazardNotice: () => void
  readonly clearHideTimer: () => void
  readonly clearSecretCheckNotice: () => void
  readonly dropQueuedSecretChecks: () => void
  readonly clearPassageOpenedTimer: () => void
  readonly NO_PASSAGE_WATCH: Pick<PlayerState, 'passageWatch' | 'passageOpened'>
  readonly clearSharedRouteTimer: () => void
  readonly clearPeekTimer: () => void
  transicaoDoPedido: TransicaoEscolhida | undefined
  readonly transicaoATocar: (escolha: TransicaoEscolhida) => NonNullable<PlayerState['transicao']>
  readonly clearTravelTimer: () => void
  readonly showTravelAnswer: (notice: TravelNotice) => void
  readonly clearItemTimer: () => void
  readonly perderEnvioDePersonagem: () => void
  readonly perderAjustes: () => void
  readonly esquecerBatalha: () => void
  readonly falharLivro: () => void
  readonly clearCompraTimer: () => void
  readonly forgetTrade: () => void
  readonly clearCallTimer: () => void
  readonly forgetPointActions: () => void
  readonly forgetWaitingRequests: () => void
  readonly clearLeverTimer: () => void
  readonly clearNoiseTimer: () => void
  readonly clearLockTimer: () => void
  readonly clearMarkTimer: () => void
  readonly myNotesDirty: boolean
  readonly scheduleMyNotes: (atLeastMs: number) => void
  readonly forgetMyNotes: () => void
  readonly clearTokenAction: () => void
  readonly clearWaitEndedTimer: () => void
  readonly clearLaserTimer: () => void
  readonly clearPlayerLasers: () => void
  readonly resetOwnLaser: () => void
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly enviarObjeto: (message: ObjetoPlayerMessage) => boolean
  readonly enviarCassino: (message: CassinoPlayerMessage) => boolean
  readonly clearReconnectTimers: () => void
  readonly stopWalk: () => void
  readonly forgetSceneLocals: () => void
}

export function criarDespachoDaEntrada(ctx: ContextoDoDespachoDaEntrada) {
  /** As mensagens do mestre sobre a entrada na sala (boas-vindas, espera) e a troca de cena. */
  function despacharEntradaECena(data: Record<string, unknown>): void {
    switch (data.type) {
      case 'welcome':
        // Só mestre antigo (que não conhece a tela da mesa) manda `welcome` a
        // ela: a tela não vira jogador por isso, e a espera vem logo atrás.
        if (ctx.isTable) return
        if (typeof data.playerId !== 'string' || typeof data.resumeToken !== 'string') return
        writeResume(ctx.storage, { code: ctx.code, token: data.resumeToken })
        // CONTAS: entrou — o PIN não vai mais; a volta de queda usa o aparelho (ou o resume).
        ctx.pendingPin = null
        ctx.pendingBilhete = null
        // O mestre aceitou (de novo): fim da volta automática, se havia uma.
        ctx.clearReconnectTimers()
        // A MESA REABERTA: antes de repetir pedido ou pronto de um jogo que esta mesa não tem.
        if (typeof data.mesa === 'string') {
          if (ctx.mesa !== null && ctx.mesa !== data.mesa) largarOsJogosDaMesaDeAntes(ctx)
          ctx.mesa = data.mesa
        }
        // Outro playerId: o mestre disse "É ela" e a "Ana (2)" virou a Ana. O
        // host esqueceu os pedidos da "Ana (2)"; a espera deles mentiria para sempre.
        if (ctx.state.playerId !== undefined && ctx.state.playerId !== data.playerId) ctx.forgetWaitingRequests()
        // MINHAS NOTAS: outra pessoa nesta tela não herda as notas da anterior (o host manda as dela, se houver).
        // A mesma pessoa de volta, com a lista mudada fora do ar, manda a dela: o host só manda a guardada se tiver nota.
        if (ctx.state.playerId !== undefined && ctx.state.playerId !== data.playerId) ctx.forgetMyNotes()
        else if (ctx.myNotesDirty) ctx.scheduleMyNotes(0)
        // O pedido de ficha morre no host com a queda: a espera dele mentiria para sempre.
        // A lista de fichas livres também: o host conta o que mandou POR CONEXÃO,
        // e a desta começa vazia; a velha mostraria como livre a ficha de outro.
        // O chat idem: as duas listas recomeçam vazias e o host só manda a
        // história que tem linha. As marcas esperam a história do canal delas.
        ctx.chatUnreadBeforeWelcome = ctx.state.chatUnread ?? NO_CHAT_UNREAD
        ctx.setState({
          playerId: data.playerId,
          status: ctx.state.status === 'playing' ? 'playing' : 'waiting',
          reconnecting: undefined,
          seatClaim: undefined,
          seatOptions: undefined,
          chat: EMPTY_CHAT_LOG,
          chatUnread: undefined,
          // SUSSURRO e CAMPANHA: de quem se sentou antes nesta aba; a sessão manda de novo o que é dela.
          sussurros: undefined,
          sussurroEnvio: undefined,
          sussurrosNaoLidos: undefined,
          campanha: undefined,
          jogoDeMesa: esquecerDeixadas(ctx.state.jogoDeMesa),
          // IMAGEM NO CHAT: a que estava indo segue na volta de queda. Outra pessoa neste aparelho não a herda.
          ...(data.playerId === ctx.state.playerId ? {} : { imagensDoChat: undefined }),
          // CHAT: o nome da sala ("Ana (2)") é o que as menções do host usam.
          ...(isRoomName(data.name) ? { selfName: data.name } : {}),
        })
        // LOJA: o "Quero" também morre no host com a queda — esperando, travaria os botões para sempre.
        if (ctx.state.compra?.phase === 'sent') {
          ctx.clearCompraTimer()
          ctx.setState({ compra: undefined })
        }
        if (ctx.state.balcao !== undefined) ctx.setState({ balcao: undefined })
        // TROCA: a oferta também morre no host com a queda — o cartão ofereceria o que ninguém espera.
        ctx.forgetTrade()
        // FICHA DE PERSONAGEM: o pedido que estava no ar não terá resposta; a tela continua com o rascunho.
        ctx.perderEnvioDePersonagem()
        // LINHA 6 DO LABORATÓRIO: o host conta as criadas que mandou POR CONEXÃO e só manda a lista que tem alguma.
        receberCriadasDasFichas([])
        // AJUSTE RÁPIDO: idem, e a ficha otimista volta ao que a mesa tem.
        ctx.perderAjustes()
        // LIVRO DE REGRAS: idem — as partes que faltavam morreram com a conexão.
        ctx.falharLivro()
        // BAÚ, CAIXA E BARRIL: o host guarda o objeto em jogo na queda; a vitória sem resposta sai de novo.
        {
          const objeto = ctx.state.objeto
          if (objeto?.venceuEnviado && objeto.desfecho === null && objeto.recusa === null) {
            // A senha não sai de novo sozinha: se a primeira chegou errada, contaria dois erros. Ela digita outra vez, e a
            // certa que já tinha aberto devolve o mesmo desfecho.
            if (objeto.trancado !== undefined) ctx.setState({ objeto: { ...objeto, venceuEnviado: false, senhaRecusada: { id: ctx.nextNoticeId++, texto: SENHA_NAO_CHEGOU } } })
            else ctx.enviarObjeto({ type: 'objeto.venceu', sessao: objeto.sessao, propId: objeto.propId })
          }
        }
        // CASSINO: se o mestre fechou o programa e reabriu a mesa, ele não sabe que ela está na máquina. Dito já, a peça volta
        // antes de ela puxar. O convite que ela ainda não aceitou não é uma peça aberta.
        {
          const cassino = ctx.state.cassino
          if (cassino !== undefined && !cassino.perguntando) ctx.enviarCassino(estouNaPeca(cassino))
        }
        return
      case 'lobby.waiting':
        ctx.arrivalFromMapId = null
        ctx.arrivalTokenId = null
        ctx.forgetTrade()
        ctx.clearSignalTimers()
        ctx.clearLaserTimer()
        ctx.clearPlayerLasers()
        ctx.resetOwnLaser()
        ctx.clearDoorNotice()
        ctx.clearMoveNotice()
        ctx.clearTravelTimer()
        ctx.clearPassageOpenedTimer()
        ctx.clearItemTimer()
        ctx.clearCompraTimer()
        ctx.clearLeverTimer()
        ctx.clearHazardNotice()
        ctx.clearCallTimer()
        ctx.clearHideTimer()
        ctx.forgetPointActions()
        ctx.clearNoiseTimer()
        ctx.clearSecretCheckNotice()
        ctx.dropQueuedSecretChecks()
        ctx.clearMapSharedTimer()
        ctx.clearLockTimer()
        ctx.clearMarkTimer()
        ctx.clearTokenAction()
        ctx.clearWaitEndedTimer()
        ctx.clearSharedRouteTimer()
        // BATALHA F1: sem cena, sem ordem dos turnos.
        ctx.esquecerBatalha()
        // O teste secreto sai junto: sem mapa não há cartão; o host manda de novo, logo depois do próximo mapa, o que ele ainda não respondeu.
        // Da espera só se sai por snapshot inteiro: patch nenhum parte dela.
        ctx.received = null
        ctx.setState({
          item: undefined,
          // Sem ficha, não há "Quero" que chegue: o host também o esqueceu com a ficha.
          compra: undefined,
          balcao: undefined,
          lever: undefined,
          // Sem ficha, não há o que esconder: a espera e a recusa saem.
          hide: undefined,
          // Sem cena, nenhum alarme de cena vale; o host manda de novo se ele voltar a uma.
          alarm: undefined,
          // Idem o texto de chegada: é da cena que ele deixou.
          arrival: undefined,
          status: 'waiting',
          semMapa: data.motivo === 'sem-mapa' ? true : undefined,
          map: undefined,
          objetosLembrados: undefined,
          vision: undefined,
          explored: undefined,
          ownTokens: undefined,
          partyTokens: undefined,
          elsewhere: undefined,
          concealed: undefined,
          peek: undefined,
          glimpses: undefined,
          // Os lugares ficam (são do jogador); só "onde estou agora" sai.
          sceneName: undefined,
          place: undefined,
          destinations: undefined,
          hazards: undefined,
          hazardNotice: undefined,
          gatilhos: undefined,
          andares: undefined,
          luz: undefined,
          porAtravessar: undefined,
          olhares: undefined,
          ondas: undefined,
          gente: undefined,
          avisosDaVida: undefined,
          batalha: undefined,
          caminhos: undefined,
          batalhaIniciada: undefined,
          signals: undefined,
          laser: undefined,
          doorNotice: undefined,
          doorRequest: undefined,
          moveNotice: undefined,
          travel: undefined,
          volante: undefined,
          loja: undefined,
          avisoDaLoja: undefined,
          leiloes: undefined,
          noise: undefined,
          ecos: undefined,
          secretCheck: undefined,
          secretCheckNotice: undefined,
          playerLasers: undefined,
          shownClue: undefined,
          shownPin: undefined,
          cluePeers: undefined,
          clueShow: undefined,
          call: undefined,
          pointNotice: undefined,
          mapPeers: undefined,
          mapShare: undefined,
          mapShared: undefined,
          lockAnswer: undefined,
          markPlace: undefined,
          tokenAction: undefined,
          actedOn: undefined,
          doorReply: undefined,
          wait: undefined,
          waitEnded: undefined,
          waitingTokens: undefined,
          letterPeers: undefined,
          letterSend: undefined,
          // Sem ficha não há chat: o envio no ar sai junto (a recusa que vier
          // depois não acha quem a espera, e não aparece quando a ficha voltar).
          chatSend: undefined,
          // Sem mapa, a espiada pelo pino também sai.
          pinPeek: undefined,
          ...ctx.NO_PASSAGE_WATCH,
          ...NO_ROUTE,
        })
        ctx.clearPeekTimer()
        return
      case 'scene.changed':
        // O mestre deixou passar. Tudo o que era da cena de antes perde o
        // sentido: movimento ainda sem resposta (o `x`/`y` dele é do outro
        // mapa e seria reaplicado em cima do novo), sinais e laser. O mapa
        // novo vem no snapshot logo atrás.
        if (ctx.state.status !== 'playing') return
        ctx.arrivalFromMapId = ctx.state.map?.id ?? null
        ctx.arrivalTokenId = typeof data.tokenId === 'string' ? data.tokenId : null
        ctx.forgetSceneLocals()
        ctx.stopWalk()
        // BATALHA F1: a ordem era da cena de antes; a da cena nova (ou o `null`) vem logo atrás do snapshot.
        ctx.esquecerBatalha()
        ctx.clearPassageOpenedTimer()
        ctx.clearHazardNotice()
        // O ruído era da cena de antes: a direção dele não vale no mapa novo.
        ctx.clearNoiseTimer()
        ctx.clearLockTimer()
        ctx.clearMarkTimer()
        ctx.clearSharedRouteTimer()
        // A porta tocada ficou na cena de antes: o "Trancada" e os botões dele perdem o sentido.
        // O ponto do toque longo era da cena de antes: a época vira.
        // A lista de "Mostrar meu mapa a…" era de quem estava na cena de antes; a fechadura e a marca também.
        // As marcas de "me avise" também: o id do pino era de lá. E o caminho
        // de um colega e a lista da régua (os pontos eram do mapa de lá).
        // O cartão que o mestre mostrou era da cena de antes: fecha junto.
        ctx.setState({ shownPin: undefined, doorRequest: undefined, hazardNotice: undefined, noise: undefined, ecos: undefined, mapPeers: undefined, mapShare: undefined, lockAnswer: undefined, markPlace: undefined, sceneEpoch: ctx.state.sceneEpoch + 1, ...ctx.NO_PASSAGE_WATCH, ...NO_ROUTE })
        {
          // TEXTO DE CHEGADA: o da cena nova, ou nenhum — o cartão da cena de
          // antes não fica aberto por cima de outro lugar.
          const chegada = parseArrivalText(data.chegada)
          ctx.setState({ arrival: chegada === null ? undefined : { id: ctx.nextNoticeId++, text: chegada } })
        }
        // A espiada era do pino de lá: atravessou, ela perde o sentido.
        ctx.clearPeekTimer()
        ctx.setState({ pinPeek: undefined })
        // Levado pelo mestre, "Você chegou" mentiria: ele não pediu para ir.
        // Reunido pelo mestre: outro aviso, porque ele não foi levado sozinho.
        // A bordo do veículo que outro jogador dirigiu: nem um nem outro.
        {
          const fase = travelPhaseOfSceneChange(data.by)
          ctx.showTravelAnswer({ id: ctx.nextNoticeId++, phase: fase })
          // TRANSIÇÃO ESPECIAL: só na chegada pedida pelo próprio jogador. O mapa novo vem no snapshot logo atrás.
          if (fase === 'arrived' && ctx.transicaoDoPedido !== undefined) ctx.setState({ transicao: ctx.transicaoATocar(ctx.transicaoDoPedido) })
          ctx.transicaoDoPedido = undefined
        }
        return
    }
  }

  return { despacharEntradaECena }
}
