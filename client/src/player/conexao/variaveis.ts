import type { RegionPoint } from '../../types/map'
import type { TransicaoEscolhida } from '../../transicoes/catalogo'
import type { BaixaDoVideo } from '../baixarVideoDaCutscene'
import type { ChegadaDoLivro } from '../../net/protocoloDoLivro'
import type { MedidaCompartilhada } from '../../lib/batalha/ferramentasDoJogador'
import type { PersonalNote } from '../../lib/minhasNotas'
import type { PointActionKind } from '../../lib/pointActions'
import type { FogoParaOJogo } from '../estadoDoFogo'
import type { AlavancaVivoMessage } from '../../net/protocoloDaAlavanca'
import type { SomHostMessage, SomTocarMessage } from '../../net/protocol'
import { type ChatUnread, NO_CHAT_UNREAD } from './chatECorreio'
import type { ProntosDados } from './conviteNaTela'
import type { PlayerState } from './estado'
import type { SocketLike, PlayerConnectionOptions } from './opcoes'
import type { ReceivedView } from './leitoresDaVista'
import type { Walk, PendingMove } from './ajudantesDoEstado'

/**
 * As variáveis da closure de `createPlayerConnection`, num objeto só (Fase 3, rodada 2).
 * Antes eram `let`/`const` soltos na closure e entravam no `contexto` por getter e setter;
 * agora são campos do próprio `ctx`: a closure lê e escreve `ctx.<campo>`, e as fábricas de
 * `conexao/` também (o mesmo objeto, então sempre o valor de agora). Os valores iniciais são
 * os de antes, na mesma ordem.
 */
export interface VariaveisDaConexao {
  /** CONTAS: o PIN da primeira entrada, só até o mestre aceitar — volta de queda não o manda de novo. */
  pendingPin: Extract<PlayerConnectionOptions['conta'], { pin: string }> | null
  /** ENTRAR PELO LOBBY: o bilhete, só até o mestre aceitar — usado uma vez, não vale na volta de queda. */
  pendingBilhete: string | null
  listeners: Set<() => void>
  /** SONS AO VIVO: quem ouve os `som.*` do mestre (a F5 toca). */
  ouvintesDosSons: Set<(msg: SomHostMessage) => void>
  /**
   * SONS AO VIVO: os loops vivos, por instância (no máximo `MAX_LOOPS`, como o
   * motor). O mestre conta o `som.tocar` como entregue e não reenvia: quem
   * assinar `ouvirSons` depois (a F5 que monta a tela, ou remonta) recebe daqui,
   * no ponto de agora. Efeito curto é evento: não se guarda.
   */
  loopsVivos: Map<string, { msg: SomTocarMessage; recebidoEm: number }>
  /**
   * SONS AO VIVO (F5): a chave que o servidor da sala deu a ESTE socket no
   * primeiro frame (`midia.chave`), a prova da conexão em `/sons/<id>`. Fora do
   * estado de propósito (a tela lê o estado, e um log poderia imprimi-lo); some
   * com o socket e nos fins de sessão. Nunca vai para log, aviso nem `som.falhou`.
   */
  chaveDaMidia: string | null
  /** CUTSCENE EM VÍDEO: a baixa do vídeo em curso nesta tela (uma por vez). */
  baixaDoVideo: BaixaDoVideo | null
  pending: Map<string, PendingMove>
  /**
   * CHAT com mestre antigo: `reqId` do envio que estava no ar quando chegou um
   * `invalid_message` junto com outro pedido. O erro podia ser de qualquer um
   * dos dois; quem decide é `failChatLeftAlone`. `null` = nada esperando.
   */
  chatInvalidReqId: string | null
  walk: Walk | null
  state: PlayerState
  // A última tela do mestre, sem o otimista (ver `ReceivedView`); `null` = nenhuma.
  received: ReceivedView | null
  lastResyncAt: number
  /** TELA RECUSADA: a última vez que esta tela disse ao mestre que descartou um snapshot (`VIEW_REJECTED_MIN_INTERVAL_MS`). */
  lastViewRejectedAt: number
  /**
   * VOLTO JÁ: o jogador apertou "Voltar" com o socket caído. A retomada chega
   * com o host ainda o vendo fora (`away: true`); este é o sinal de pedir a
   * volta em vez de mostrar a tela de ausente de novo.
   */
  wantsBack: boolean
  /**
   * CHAT: as marcas de antes do último `welcome`, por canal. A conexão nova
   * começa as listas vazias e o host só manda a história que tem linha: a
   * marca volta com a primeira história do canal dela, se a mensagem estiver
   * lá, e morre com ela se não estiver.
   */
  chatUnreadBeforeWelcome: ChatUnread
  /** De que abertura da sala é esta página (`welcome.mesa`). `null` = ainda nenhuma, ou mestre antigo. */
  mesa: string | null
  socket: SocketLike | null
  pingTimer: ReturnType<typeof setInterval> | null
  /** Quando chegou a última mensagem do host no socket atual (relógio do aparelho). */
  lastHeardAt: number
  /**
   * Desde quando a aba está de novo à vista e o silêncio volta a contar. O que
   * se passou com a aba oculta não prova nada: o timer do ping estava preso.
   */
  watchingSince: number
  /** Confirmação de vida depois de a tela acender (`WAKE_PROBE_MS`). */
  wakeProbeTimer: ReturnType<typeof setTimeout> | null
  /** Quando o timer do ping rodou pela última vez: atrasado demais = a página travou (`PING_ATRASADO_MS`). */
  ultimoTiqueDoPing: number
  /** Um minigame Godot está ligando o motor nesta página (`motorCarregando`): o ping sai com `motor: true`. */
  motorLigando: boolean
  /** Quantos tiques do ping em dia faltam para a página contar como livre do motor que ligou (`TIQUES_ATE_O_MOTOR_SOSSEGAR`). */
  tiquesAteSossegar: number
  nextReqId: number
  signalTimers: Map<string, ReturnType<typeof setTimeout>>
  nextSignalId: number
  // Aviso da porta e aviso do movimento dividem o mesmo lugar na tela e o
  // mesmo relógio: um novo toma o lugar do outro, nunca aparecem sobrepostos.
  doorNoticeTimer: ReturnType<typeof setTimeout> | null
  nextNoticeId: number
  // Fase 8: os "Usar" esperando o `item.usar.result`, pelo reqId.
  usosPendentes: Map<string, (motivo: string | null) => void>
  // E5a: os pedidos da mochila (equipar, recarregar, dar, largar) esperando o `mochila.resultado`, pelo reqId.
  pedidosDaMochila: Map<string, (motivo: string | null) => void>
  // N1 da troca com NPC: o pedido ao NPC à espera da PRIMEIRA resposta do host (`aguarda` ou `invalido`).
  pedidosDaTroca: Map<string, (motivo: string | null) => void>
  // Ficou da F3 dos itens: o "Dar a…"/"Pagar a…" já reenviado depois de um `dar.devagar`, pelo pedido, com a hora do reenvio.
  reenviosDoDar: Map<string, number>
  /** PUZZLES: o puzzle de onde ele acabou de sair; a vista dele que ainda estava a caminho não reabre a tela. */
  puzzleQueSaiu: string | null
  /** MINIJOGOS DE CONVITE: a tela que ela fechou, a sessão pelo pino. O mestre pode não saber, e na volta da queda repete o convite. */
  telasQueFechou: Map<string, string>
  /** MINIJOGOS DE CONVITE: o último Pronto que ela deu em cada jogo, e como dá-lo de novo: na queda ele pode não ter chegado ao mestre. */
  prontosDados: ProntosDados
  /** PESCA: `performance.now()` do último `pesca.vivo` que saiu (no máximo 4 por segundo). */
  ultimoVivoDaPesca: number
  /** TIRO: `performance.now()` do último `tiro.vivo` que saiu (no máximo 4 por segundo). */
  ultimoVivoDoTiro: number
  /** FOGO: quem ouve as entradas dos colegas (a tela do jogo aberta). */
  ouvintesDoFogo: Set<(msg: FogoParaOJogo) => void>
  /** ALAVANCA: quem ouve a ponte de cada instante (a tela da alavanca aberta). */
  ouvintesDaAlavanca: Set<(msg: AlavancaVivoMessage) => void>
  mapSharedTimer: ReturnType<typeof setTimeout> | null
  /**
   * O id do mapa em que o jogador estava quando chegou o `scene.changed`, até
   * o snapshot seguinte. `null` = nenhuma chegada à espera. Ver `arrivalFocus`.
   */
  arrivalFromMapId: string | null
  /** A ficha que o `scene.changed` disse que atravessou (só no atalho), até o snapshot seguinte. */
  arrivalTokenId: string | null
  /** COMPARTILHAR COM O MESTRE: a última medida mandada (JSON) e a que espera a janela de envio. */
  medidaEnviada: string | null
  medidaEsperando: { medida: MedidaCompartilhada | null } | null
  medidaTimer: ReturnType<typeof setTimeout> | null
  /**
   * Pedidos de teste secreto que chegaram com outro cartão aberto. O host
   * espera a resposta de cada um, então nenhum pode sumir: o próximo entra
   * quando o da tela fecha. O host já limita quantos testes existem.
   */
  queuedSecretChecks: Array<{ id: string; label: string }>
  peekTimer: ReturnType<typeof setTimeout> | null
  travelTimer: ReturnType<typeof setTimeout> | null
  /** TRANSIÇÃO ESPECIAL do pino do último pedido de passagem; toca se a chegada for dele. */
  transicaoDoPedido: TransicaoEscolhida | undefined
  /**
   * TRANSIÇÃO ESPECIAL: solta quem espera o mapa da travessia em curso
   * (`esperarMapaDaTransicao`); `true` = o mapa chegou e já está no estado.
   */
  soltarMapaDaTransicao: ((mapaChegou: boolean) => void) | null
  // LIVRO DE REGRAS: as partes do pedido no ar (`null` = nenhum) e o prazo dele (LIVRO_PRAZO_MS).
  chegadaDoLivro: ChegadaDoLivro | null
  livroTimer: ReturnType<typeof setTimeout> | null
  /**
   * Ações enviadas que o host ainda não respondeu nem recusou, da mais antiga
   * à mais nova. O host deixa várias esperando o mestre ao mesmo tempo
   * (`MAX_PENDING_POINT_ACTIONS_PER_PLAYER`): sem esta lista, a resposta de
   * uma apagaria a espera das outras.
   */
  waitingPointActions: PointActionKind[]
  lockTimer: ReturnType<typeof setTimeout> | null
  markTimer: ReturnType<typeof setTimeout> | null
  /** O número do último `ping` numerado (`n`): o `pong` que o traz de volta prova que o mestre leu tudo o que saiu antes dele. */
  numeroDoPing: number
  // MINHAS NOTAS: a lista da tela mudou e o host ainda não disse que a guardou (o envio não prova: o navegador o aceita com o fio morto).
  myNotesDirty: boolean
  /** MINHAS NOTAS: quando a lista saiu pela última vez, para o intervalo entre dois envios. */
  myNotesSentAt: number
  /** MINHAS NOTAS: a lista mandada nesta conexão e o número do ping cujo `pong` a confirma; `null` = nada no ar. */
  notasNoAr: { lista: readonly PersonalNote[]; ping: number } | null
  /**
   * MINHAS NOTAS: esta conexão é uma volta, e a lista que o mestre guarda ainda não chegou (ela vem atrás do mapa, que
   * demora). Até lá nada sai daqui: a do mestre, mais velha, chegaria depois e apagaria a da tela.
   */
  notasDaEntradaPorLer: boolean
  /** `reqId` do pedido de ação que espera o mestre; `null` = nenhum. Só a resposta com ele vale. */
  pendingActionReqId: string | null
  /** Pontos do PRÓPRIO laser à espera da janela de envio (mesmo throttle do laser do mestre, `hostBridge`). */
  ownLaserBuffer: RegionPoint[]
  ownLaserTimer: ReturnType<typeof setTimeout> | null
  /** Saiu algum ponto desde o último `off`: sem isso cada toque solto viraria um `off` à toa. */
  ownLaserSent: boolean
  /** Próxima tentativa agendada, virada do "Reconectar" e prazo da tentativa no ar. */
  retryTimer: ReturnType<typeof setTimeout> | null
  manualTimer: ReturnType<typeof setTimeout> | null
  attemptTimer: ReturnType<typeof setTimeout> | null
}

export function criarVariaveis(options: PlayerConnectionOptions): VariaveisDaConexao {
  return {
    pendingPin: options.conta === undefined || options.conta === 'aparelho' || 'bilhete' in options.conta ? null : options.conta,
    pendingBilhete: typeof options.conta === 'object' && 'bilhete' in options.conta ? options.conta.bilhete : null,
    listeners: new Set<() => void>(),
    ouvintesDosSons: new Set<(msg: SomHostMessage) => void>(),
    loopsVivos: new Map<string, { msg: SomTocarMessage; recebidoEm: number }>(),
    chaveDaMidia: null,
    baixaDoVideo: null,
    pending: new Map<string, PendingMove>(),
    chatInvalidReqId: null,
    walk: null,
    state: { status: 'connecting', rev: -1, sceneEpoch: 0 },
    received: null,
    lastResyncAt: Number.NEGATIVE_INFINITY,
    lastViewRejectedAt: Number.NEGATIVE_INFINITY,
    wantsBack: false,
    chatUnreadBeforeWelcome: NO_CHAT_UNREAD,
    mesa: null,
    socket: null,
    pingTimer: null,
    lastHeardAt: 0,
    watchingSince: 0,
    wakeProbeTimer: null,
    ultimoTiqueDoPing: 0,
    motorLigando: false,
    tiquesAteSossegar: 0,
    nextReqId: 1,
    signalTimers: new Map<string, ReturnType<typeof setTimeout>>(),
    nextSignalId: 1,
    doorNoticeTimer: null,
    nextNoticeId: 1,
    usosPendentes: new Map<string, (motivo: string | null) => void>(),
    pedidosDaMochila: new Map<string, (motivo: string | null) => void>(),
    pedidosDaTroca: new Map<string, (motivo: string | null) => void>(),
    reenviosDoDar: new Map<string, number>(),
    puzzleQueSaiu: null,
    telasQueFechou: new Map<string, string>(),
    prontosDados: new Map(),
    ultimoVivoDaPesca: Number.NEGATIVE_INFINITY,
    ultimoVivoDoTiro: Number.NEGATIVE_INFINITY,
    ouvintesDoFogo: new Set<(msg: FogoParaOJogo) => void>(),
    ouvintesDaAlavanca: new Set<(msg: AlavancaVivoMessage) => void>(),
    mapSharedTimer: null,
    arrivalFromMapId: null,
    arrivalTokenId: null,
    medidaEnviada: null,
    medidaEsperando: null,
    medidaTimer: null,
    queuedSecretChecks: [],
    peekTimer: null,
    travelTimer: null,
    transicaoDoPedido: undefined,
    soltarMapaDaTransicao: null,
    chegadaDoLivro: null,
    livroTimer: null,
    waitingPointActions: [],
    lockTimer: null,
    markTimer: null,
    numeroDoPing: 0,
    myNotesDirty: false,
    myNotesSentAt: -Infinity,
    notasNoAr: null,
    notasDaEntradaPorLer: false,
    pendingActionReqId: null,
    ownLaserBuffer: [],
    ownLaserTimer: null,
    ownLaserSent: false,
    retryTimer: null,
    manualTimer: null,
    attemptTimer: null,
  }
}
