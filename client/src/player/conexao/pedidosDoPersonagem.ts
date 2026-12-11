/** FICHA DE PERSONAGEM: criar, salvar, o ajuste rápido e o pedido do livro de regras. Saiu do objeto que `createPlayerConnection` devolve. */
import type { PlayerMessage, SomFalhouMessage, CutsceneCarregandoMessage, CutsceneProntaMessage, CutsceneVideoDoJogador } from '../../net/protocol'
import type { PersonagemCriarMessage } from '../../net/protocoloDoPersonagem'
import { mensagensDoSalvar } from '../../net/edicaoDoPersonagem'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import type { ChegadaDoLivro, LivroPedirMessage } from '../../net/protocoloDoLivro'
import { type EnvioDePersonagem, type AjustePendente, LIVRO_PRAZO_MS } from './partesDoEstado'
import type { PlayerState } from './estado'
import { SOCKET_OPEN } from './prazos'
import type { SocketLike } from './opcoes'
import type { PlayerConnection } from './contrato'

/** O que criarPedidosDoPersonagem usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDoPersonagem {
  readonly state: PlayerState
  readonly socket: SocketLike | null
  nextReqId: number
  readonly comecarEnvioDePersonagem: (tipo: EnvioDePersonagem['tipo'], personagemId: string | null, pendentes: string[]) => void
  readonly cabeNoTeto: (mensagem: PlayerMessage) => boolean
  readonly envioDePersonagemNoAr: () => boolean
  readonly filaDeAjustes: Map<string, AjustePendente>
  readonly publicarAjustes: (falhou?: boolean) => void
  readonly agendarAjustes: () => void
  chegadaDoLivro: ChegadaDoLivro | null
  livroTimer: ReturnType<typeof setTimeout> | null
  readonly clearLivroTimer: () => void
  readonly falharLivro: () => void
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
}

/** Os métodos de `PlayerConnection` que criarPedidosDoPersonagem monta. */
export type PedidosDoPersonagem = Pick<
  PlayerConnection,
  | 'criarPersonagem'
  | 'salvarPersonagem'
  | 'ajustarPersonagem'
  | 'pedirLivro'
>

export function criarPedidosDoPersonagem(ctx: ContextoDoPersonagem): PedidosDoPersonagem {
  return {
    criarPersonagem(tokenId) {
      if (ctx.state.status !== 'playing' || ctx.envioDePersonagemNoAr()) return false
      const mensagem: PersonagemCriarMessage = { type: 'personagem.criar', reqId: `p${ctx.nextReqId++}`, tokenId }
      if (!ctx.send(mensagem)) return false
      ctx.comecarEnvioDePersonagem('criar', null, [mensagem.reqId])
      return true
    },

    salvarPersonagem(base, rascunho) {
      if (ctx.state.status !== 'playing') return { ok: false, erro: 'A ficha só salva com você na mesa.' }
      if (ctx.envioDePersonagemNoAr()) return { ok: false, erro: 'Ainda esperando a mesa responder o último envio.' }
      // Conserto das fichas F1 (bug 6): a aba inteira sai por cima da ficha que a mesa mandou por último (a base do host),
      // com o que o mestre mudou desde que a edição abriu; sem isso, o Salvar desfazia a mudança dele na mesma aba.
      const recebida = ctx.state.personagens?.personagens.find((personagem) => personagem.id === base.id)
      const pacote = mensagensDoSalvar(base, rascunho, { novoReqId: () => `p${ctx.nextReqId++}`, cabe: ctx.cabeNoTeto }, recebida)
      if (!pacote.ok) return pacote
      if (pacote.mensagens.length === 0) return { ok: true, nada: true }
      // Todas ou nenhuma: o socket que cai no meio deixaria a ficha meio salva sem a tela saber qual meio.
      if (ctx.socket === null || ctx.socket.readyState !== SOCKET_OPEN) return { ok: false, erro: 'Sem conexão com a mesa agora. Tente de novo quando ela voltar.' }
      const enviados = pacote.mensagens.filter((mensagem) => ctx.send(mensagem))
      ctx.comecarEnvioDePersonagem('salvar', base.id, enviados.map((mensagem) => mensagem.reqId))
      // Alguma não saiu: o envio nasce falho (a tela fica com o rascunho); o que saiu ainda responde, e não muda isso.
      const comecado = ctx.state.envioDePersonagem
      if (enviados.length < pacote.mensagens.length && comecado !== undefined) ctx.setState({ envioDePersonagem: { ...comecado, falhou: true } })
      return { ok: true, nada: false }
    },
    ajustarPersonagem(personagemId, ajuste) {
      // Sem conexão agora, o clique não entra: mostrar o valor e desfazer depois seria pior que avisar já.
      if (ctx.state.status !== 'playing' || ctx.socket === null || ctx.socket.readyState !== SOCKET_OPEN) return false
      const chave = `${personagemId}|${ajuste.parte}|${ajuste.chave}`
      // Conserto das fichas F1 (bug 5): de onde ele partiu é o do PRIMEIRO clique desta parte na fila (o que via antes
      // de mexer); a mesa aplica a diferença se a ficha mudou no meio (um golpe), em vez de apagar o golpe. O clique
      // seguinte soma só o passo DELE (o valor e o `de` dele vêm da tela, que já mostra o golpe que chegou no meio): o
      // valor dele por cima do `de` do primeiro contaria o golpe de novo a cada clique. Clique sem `de` vale como veio.
      const naFila = ctx.filaDeAjustes.get(chave)
      const juntado = naFila === undefined || ajuste.de === undefined ? ajuste : { valor: naFila.valor + (ajuste.valor - ajuste.de), de: naFila.de }
      const { valor, de } = juntado
      // Sai e entra de novo: a fila fica na ORDEM do último clique de cada parte
      // (o máximo que subiu antes da cura tem de chegar antes dela).
      ctx.filaDeAjustes.delete(chave)
      ctx.filaDeAjustes.set(chave, { personagemId, parte: ajuste.parte, chave: ajuste.chave, valor, ...(de === undefined ? {} : { de }) })
      ctx.agendarAjustes()
      ctx.publicarAjustes(false)
      return true
    },
    pedirLivro() {
      const sistema = ctx.state.sistemaDeRpg
      if (sistema === undefined || sistema === null || ctx.state.resumoDoLivro === undefined) return false
      const atual = ctx.state.livroDeRegras
      if (atual !== undefined && atual.estado !== 'falhou') return true
      const mensagem: LivroPedirMessage = { type: 'livro.pedir', reqId: `l${ctx.nextReqId++}`, sistemaId: sistema.id }
      if (!ctx.send(mensagem)) {
        ctx.setState({ livroDeRegras: { estado: 'falhou' } })
        return false
      }
      ctx.chegadaDoLivro = { reqId: mensagem.reqId, total: null, partes: [] }
      ctx.setState({ livroDeRegras: { estado: 'chegando' } })
      ctx.clearLivroTimer()
      ctx.livroTimer = setTimeout(() => {
        ctx.livroTimer = null
        ctx.falharLivro()
      }, LIVRO_PRAZO_MS)
      return true
    }
  }
}
