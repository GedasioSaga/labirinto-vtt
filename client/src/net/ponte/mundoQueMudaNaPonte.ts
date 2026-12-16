/**
 * O MUNDO QUE MUDA (ideia 8, protótipo `docs/design/imersao/mundo/`): o jogador acionou um gatilho (pino de alavanca
 * ou objeto) ligado a um estado da aventura. Com "Perguntar antes" ligado, vira uma linha na caixa "Pedidos" com
 * Deixar e Recusar; desligado, muda na hora e o aviso traz Desfazer. Quem lê a ligação e muda o mundo é o app
 * (`HostBridgeDeps.previaDoMundo`, `mudarOMundo`, `desfazerMudancaDoMundo`); aqui só a conversa com o mestre.
 *
 * Puxar de novo enquanto o mestre decide não abre outro pedido: o pedido continua um só, e o Deixar recalcula com o
 * mundo daquela hora (a alavanca termina como o puxão aprovado, não ao contrário).
 */
import type { ToastSink } from '../avisosDaPonte'
import type { GatilhoDoMundo } from '../../types/map'
import type { HostSession, PedidoDoMundo } from '../hostSession'
import type { HostBridgeDeps } from './tiposDaPonte'

/** O que o mestre lê antes de decidir. `null` = nada mudaria (gasto, já no valor, estado apagado). */
export interface PreviaDoMundo {
  perguntar: boolean
  /** O gatilho como o mestre o chama: "Chave geral", "a roda de válvula". */
  nome: string
  /** "Energia: Ligada → Desligada". Só do mestre. */
  mudanca: string
}

/** A mudança que valeu, para o Desfazer devolver o mundo e a ligação juntos. */
export interface MudancaDoMundoFeita {
  pedido: PedidoDoMundo
  estadoId: string
  valor: string
  antes: string
  nome: string
  mudanca: string
  /** A ligação antes da mudança: o Desfazer devolve o valor de antes guardado nela. */
  gatilhoAntes: GatilhoDoMundo
}

export interface ContextoDoMundoQueMuda {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  broadcastNow: () => void
}

/** Quanto o aviso "mudou na hora" fica, com o Desfazer. */
const AVISO_DA_MUDANCA_MS = 12_000

const chaveDoGatilho = (pedido: PedidoDoMundo) => `${pedido.sceneId ?? ''}|${pedido.origem.tipo}|${pedido.origem.id}`

export function criarMundoQueMudaNaPonte(ctx: ContextoDoMundoQueMuda) {
  const { deps, toastSink, lerSessao, broadcastNow } = ctx
  /** Os pedidos à espera do mestre, um por gatilho: chave → id da linha na caixa. */
  const abertos = new Map<string, string>()

  /** As fichas dos jogadores ficam onde estão: a rotina do estado não as leva ao posto (como o painel do mestre). */
  const fichasDosJogadores = (): ReadonlySet<string> => new Set((lerSessao()?.listPlayers() ?? []).flatMap((p) => p.tokenIds))

  const desfazer = (feita: MudancaDoMundoFeita) => {
    deps.desfazerMudancaDoMundo?.(feita, fichasDosJogadores())
    broadcastNow()
    toastSink.push('info', `Desfeito: ${feita.mudanca.replace(' → ', ' ← ')}. Os jogadores veem o mundo como era.`)
  }

  const aplicar = (pedido: PedidoDoMundo, naHora: boolean) => {
    const feita = deps.mudarOMundo?.(pedido, fichasDosJogadores()) ?? null
    if (feita === null) return
    broadcastNow()
    const onde = pedido.sceneName === undefined ? '' : ` (${pedido.sceneName})`
    const texto = naHora ? `${pedido.playerName} puxou ${feita.nome}${onde}: ${feita.mudanca}. Mudou na hora.` : `${feita.mudanca}. Cada jogador vê só o que a ficha dele vê.`
    toastSink.push('info', texto, AVISO_DA_MUDANCA_MS, { actions: [{ label: 'Desfazer', run: () => desfazer(feita) }] })
  }

  const fechar = (chave: string) => {
    const toastId = abertos.get(chave)
    abertos.delete(chave)
    if (toastId !== undefined) toastSink.dismiss(toastId)
  }

  /** O pedido que a sessão devolveu (`HostResult.mudarOMundo`). */
  const pedirMudancaDoMundo = (pedido: PedidoDoMundo) => {
    const chave = chaveDoGatilho(pedido)
    if (abertos.has(chave)) return
    const previa = deps.previaDoMundo?.(pedido) ?? null
    if (previa === null) return
    if (!previa.perguntar) {
      aplicar(pedido, true)
      return
    }
    const onde = pedido.sceneName === undefined ? '' : ` em ${pedido.sceneName}`
    const toastId = toastSink.push('instrucao', `${pedido.playerName} puxou ${previa.nome}${onde}. Deixar mudar? ${previa.mudanca}`, null, {
      actions: [
        { label: 'Deixar', run: () => { fechar(chave); aplicar(pedido, false) }, emLote: true },
        { label: 'Recusar', run: () => fechar(chave) },
      ],
      onDismiss: () => fechar(chave),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    abertos.set(chave, toastId)
  }

  return { pedirMudancaDoMundo }
}
