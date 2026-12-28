/**
 * O MUNDO QUE MUDA (ideia 8, protótipo `docs/design/imersao/mundo/`): o jogador acionou um gatilho (pino de alavanca
 * ou objeto) ligado a um estado da aventura. Com "Perguntar antes" ligado, vira uma linha na caixa "Pedidos" com
 * Deixar e Recusar; desligado, muda na hora e o aviso traz Desfazer. Quem lê a ligação e muda o mundo é o app
 * (`HostBridgeDeps.previaDoMundo`, `mudarOMundo`, `desfazerMudancaDoMundo`); aqui só a conversa com o mestre.
 *
 * Puxar de novo enquanto o mestre decide não abre outro pedido: o pedido continua um só, e o Deixar recalcula com o
 * mundo daquela hora (a alavanca termina como o puxão aprovado, não ao contrário).
 *
 * Volta 2 do conselho: o pedido diz quantas coisas mudam, com "Ver a lista" (a mesma linha, aberta no lugar) e quem
 * fica presa; a mudança manda o recado de quem viu ou ouviu (`HostSession.recadosDoMundo`), e o Desfazer o recolhe.
 */
import type { ToastSink } from '../avisosDaPonte'
import type { GatilhoDoMundo } from '../../types/map'
import type { HostMapSource, HostResult, HostSession, PedidoDoMundo } from '../hostSession'
import type { EcoNaPonte } from './ecoNaPonte'
import type { HostBridgeDeps } from './tiposDaPonte'

/** O que o mestre lê antes de decidir. `null` = nada mudaria (gasto, já no valor, estado apagado). */
export interface PreviaDoMundo {
  perguntar: boolean
  /** O gatilho como o mestre o chama: "Chave geral", "a roda de válvula". */
  nome: string
  /** "Energia: Ligada → Desligada". Só do mestre. */
  mudanca: string
  /** Quantas coisas mudam em todas as cenas carregadas (a conta do painel de estados). */
  quantas: number
  /** "Ver a lista": uma linha por coisa, com a cena na frente quando há mais de uma. Vem dos estados da aventura. */
  lista: string[]
  /** "Lara fica presa na Cozinha": a ficha de jogador que a troca prende (foto 4 do protótipo). */
  presos: string[]
}

/** A mudança que valeu, para o Desfazer devolver o mundo e a ligação juntos. */
export interface MudancaDoMundoFeita {
  pedido: PedidoDoMundo
  estadoId: string
  antes: string
  nome: string
  mudanca: string
  /** A ligação antes da mudança: o Desfazer devolve o valor de antes guardado nela. */
  gatilhoAntes: GatilhoDoMundo
  /** O aviso de que dá para usar já tinha sumido antes deste puxão: o Desfazer não o traz de volta. */
  avisoJaUsado: boolean
}

export interface ContextoDoMundoQueMuda {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  broadcastNow: () => void
  /** O painel Grupo relê a lista: o "Pedindo" mudou. */
  notifyPlayersIfChanged: () => void
  /** O mundo servido agora: o de antes da troca fica guardado para a sessão saber o que mudou. */
  world: () => HostMapSource
  dispatch: (result: HostResult) => Promise<void>
  ecoDaPonte: EcoNaPonte
}

/** Quanto o aviso "mudou na hora" fica, com o Desfazer. */
const AVISO_DA_MUDANCA_MS = 12_000

const chaveDoGatilho = (pedido: PedidoDoMundo) => `${pedido.sceneId ?? ''}|${pedido.origem.tipo}|${pedido.origem.id}`

const quantasMudam = (n: number) => (n === 1 ? '1 coisa muda' : `${n} coisas mudam`)

/** O texto da linha em Pedidos: quem puxou, a pergunta, a conta, quem fica presa e, aberta, a lista. */
function textoDoPedido(pedido: PedidoDoMundo, previa: PreviaDoMundo, comLista: boolean): string {
  const onde = pedido.sceneName === undefined ? '' : ` em ${pedido.sceneName}`
  const presos = previa.presos.map((linha) => ` ${linha}.`).join('')
  const lista = comLista && previa.lista.length > 0 ? ` A lista: ${previa.lista.join(' · ')}.` : ''
  return `${pedido.playerName} puxou ${previa.nome}${onde}. Deixar mudar? ${previa.mudanca} · ${quantasMudam(previa.quantas)}.${presos}${lista}`
}

export function criarMundoQueMudaNaPonte(ctx: ContextoDoMundoQueMuda) {
  const { deps, toastSink, lerSessao, broadcastNow, notifyPlayersIfChanged, world, dispatch, ecoDaPonte } = ctx
  /** Os pedidos à espera do mestre, um por gatilho: chave → id da linha na caixa. */
  const abertos = new Map<string, string>()

  /** As fichas dos jogadores ficam onde estão: a rotina do estado não as leva ao posto (como o painel do mestre). */
  const fichasDosJogadores = (): ReadonlySet<string> => new Set((lerSessao()?.listPlayers() ?? []).flatMap((p) => p.tokenIds))

  const desfazer = (feita: MudancaDoMundoFeita, idDosRecados: string | null) => {
    deps.desfazerMudancaDoMundo?.(feita, fichasDosJogadores())
    broadcastNow()
    const sessao = lerSessao()
    if (idDosRecados !== null && sessao !== null) void dispatch(sessao.recolherRecadosDoMundo(idDosRecados))
    toastSink.push('info', `Desfeito: ${feita.mudanca.replace(' → ', ' ← ')}, da ${feita.pedido.playerName}. Os recados dessa mudança saíram da tela deles.`)
  }

  const aplicar = (pedido: PedidoDoMundo, naHora: boolean) => {
    const antes = world()
    const pedidoDeEco = ecoDaPonte.pedidoDe(pedido.origem, pedido.sceneId)
    const feita = deps.mudarOMundo?.(pedido, fichasDosJogadores()) ?? null
    if (feita === null) return
    // Os recados saem ANTES do broadcast: a luz de antes de cada jogadora é a da última vista mandada.
    const eco = ecoDaPonte.preparar(pedidoDeEco)
    const sessao = lerSessao()
    const recados = sessao === null ? null : sessao.recadosDoMundo(antes, world(), deps.percebemDoMundo?.(), eco.receberam)
    broadcastNow()
    eco.soltar()
    ecoDaPonte.frase({ playerId: pedido.playerId }, pedidoDeEco)
    if (recados !== null && recados.outbound.length > 0) void dispatch(recados)
    const onde = pedido.sceneName === undefined ? '' : ` (${pedido.sceneName})`
    const deQuem = `${feita.mudanca}, da ${pedido.playerName}`
    const texto = naHora ? `${pedido.playerName} puxou ${feita.nome}${onde}. ${deQuem}. Mudou na hora.` : `${deQuem}. Cada jogadora recebeu só o que a ficha dela percebe.`
    const idDosRecados = recados?.idDosRecados ?? null
    toastSink.push('info', texto, AVISO_DA_MUDANCA_MS, { actions: [{ label: 'Desfazer', run: () => desfazer(feita, idDosRecados) }] })
  }

  /** O pedido entra e sai do "Pedindo" do Grupo junto com a linha da caixa. */
  const contarNoGrupo = (chave: string, playerId: string | null) => {
    lerSessao()?.pedidoNaCaixa(`mundo|${chave}`, playerId)
    notifyPlayersIfChanged()
  }

  const fechar = (chave: string) => {
    const toastId = abertos.get(chave)
    abertos.delete(chave)
    contarNoGrupo(chave, null)
    if (toastId !== undefined) toastSink.dismiss(toastId)
  }

  /** A linha do pedido em Pedidos; "Ver a lista" a troca no lugar (mesma chave, mesmo id), aberta ou fechada. */
  const mostrarPedido = (pedido: PedidoDoMundo, previa: PreviaDoMundo, comLista: boolean): string => {
    const chave = chaveDoGatilho(pedido)
    const verLista = comLista ? 'Fechar a lista' : `Ver a lista (${previa.quantas})`
    return toastSink.push('instrucao', textoDoPedido(pedido, previa, comLista), null, {
      actions: [
        { label: 'Deixar', run: () => { fechar(chave); aplicar(pedido, false) }, emLote: true },
        { label: 'Recusar', run: () => fechar(chave) },
        ...(previa.lista.length === 0 ? [] : [{ label: verLista, run: () => { mostrarPedido(pedido, previa, !comLista) }, mantem: true }]),
      ],
      onDismiss: () => fechar(chave),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
      chave: `mundo|${chave}`,
    })
  }

  /** O pedido que a sessão devolveu (`HostResult.mudarOMundo`). */
  const pedirMudancaDoMundo = (pedido: PedidoDoMundo) => {
    const chave = chaveDoGatilho(pedido)
    if (abertos.has(chave)) return
    const previa = deps.previaDoMundo?.(pedido, fichasDosJogadores()) ?? null
    if (previa === null) return
    if (!previa.perguntar) {
      aplicar(pedido, true)
      return
    }
    abertos.set(chave, mostrarPedido(pedido, previa, false))
    contarNoGrupo(chave, pedido.playerId)
  }

  return { pedirMudancaDoMundo }
}
