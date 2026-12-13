/** O leitor das mensagens do mestre sobre a batalha (o modelo da mesa e o DBT) e as cutscenes. Saiu do switch de `despacharMensagem` em `createPlayerConnection`. */
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import {
  type PlayerMessage,
  type SomFalhouMessage,
  lerBatalhaIniciada,
  lerCutsceneAquecer,
  lerCutsceneTocar,
  type CutsceneCarregandoMessage,
  type CutsceneProntaMessage,
  type CutsceneVideoDoJogador,
  type CutsceneVideoPrepararMessage,
  lerCutsceneVideoOrdem,
  lerCutsceneVideoPreparar,
} from '../../net/protocol'
import {
  parseBatalhaAliados,
  parseBatalhaEfeitos,
  parseBatalhaMiraNaMesa,
  parseBatalhaEstado,
  parseBatalhaResultado,
} from '../../net/protocoloDaBatalha'
import type { EfeitoParaJogador } from '../../lib/batalha/vistaDoJogador'
import { receberCondicoesDoMestre } from '../../lib/condicoes/recebidasDoMestre'
import { parseBatalhaDBTAliados, parseBatalhaDBTEfeitos, parseBatalhaDBTEstado, parseBatalhaDBTResultado } from '../../net/protocoloDaBatalhaDBT'
import type { EfeitoDBT } from '../../lib/dbt/batalha/tipos'
import type { PlayerState } from './estado'

/** O que criarDespachoDaBatalha usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDoDespachoDaBatalha {
  readonly isTable: boolean
  readonly state: PlayerState
  nextNoticeId: number
  readonly responderPedidoDeBatalha: (reqId: string, ok?: boolean, motivo?: string) => void
  readonly esquecerBatalha: () => void
  readonly esquecerBatalhaDBT: () => void
  readonly receberEfeitosDBT: (novos: readonly EfeitoDBT[]) => void
  readonly receberEfeitos: (novos: readonly EfeitoParaJogador[]) => void
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
  readonly soltarCutsceneVideo: () => void
  readonly prepararCutsceneVideo: (pedido: CutsceneVideoPrepararMessage) => void
}

export function criarDespachoDaBatalha(ctx: ContextoDoDespachoDaBatalha) {
  /** As mensagens do mestre sobre a batalha (o modelo da mesa e o DBT) e as cutscenes. */
  function despacharBatalhaECutscene(data: Record<string, unknown>): void {
    switch (data.type) {
      case 'batalha.iniciada': {
        // MODO BATALHA: o pedido de tocar a abertura; campo torto derruba o aviso inteiro.
        const aviso = lerBatalhaIniciada(data)
        if (aviso === null) return
        const abertura = {
          ...(aviso.transicao === undefined ? {} : { transicao: aviso.transicao }),
          ...(aviso.texto === undefined ? {} : { texto: aviso.texto }),
          ...(aviso.preparo === undefined ? {} : { preparo: aviso.preparo }),
          ...(aviso.batidaMs === undefined ? {} : { batidaMs: aviso.batidaMs }),
        }
        // LARGADA COMBINADA: a primeira batida sai daqui, antes de a tela montar: o mestre já sabe
        // que esta tela está viva e carregando, e não a trata como muda. As seguintes saem da tela.
        if (aviso.preparo !== undefined && aviso.batidaMs !== undefined) ctx.send({ type: 'cutscene.carregando', preparo: aviso.preparo })
        ctx.setState({ batalhaIniciada: { id: ctx.nextNoticeId++, ...abertura } })
        return
      }
      case 'cutscene.aquecer': {
        // AQUECER PELA INTENÇÃO: a abertura que o mestre marcou. Só o pedido fica aqui; quem aquece é a tela.
        const pedido = lerCutsceneAquecer(data)
        if (pedido === null || pedido.abertura === ctx.state.aberturaParaAquecer) return
        ctx.setState({ aberturaParaAquecer: pedido.abertura })
        return
      }
      case 'cutscene.video.preparar': {
        // CUTSCENE EM VÍDEO: baixar o vídeo inteiro e avisar o andamento; toca na ordem do mestre (ou já, se ele largou).
        const pedido = lerCutsceneVideoPreparar(data)
        if (pedido !== null) ctx.prepararCutsceneVideo(pedido)
        return
      }
      case 'cutscene.video.tocar':
      case 'cutscene.video.parar': {
        const ordem = lerCutsceneVideoOrdem(data)
        const atual = ctx.state.cutsceneVideo
        if (ordem === null || atual === undefined || atual.exibicao !== ordem.exibicao) return
        if (ordem.type === 'cutscene.video.parar') {
          ctx.soltarCutsceneVideo()
          return
        }
        if (atual.jaLargou) return
        // Ainda baixando (o mestre largou antes): toca do início quando terminar de baixar.
        ctx.setState({ cutsceneVideo: { ...atual, jaLargou: true, ...(atual.url === undefined ? {} : { largouEm: performance.now() }) } })
        return
      }
      case 'cutscene.tocar': {
        // LARGADA COMBINADA: a mesa largou. Só vale para a abertura que esta tela prepara agora, uma vez.
        const ordem = lerCutsceneTocar(data)
        const abertura = ctx.state.batalhaIniciada
        if (ordem === null || abertura === undefined || abertura.preparo !== ordem.preparo || abertura.largouEm !== undefined) return
        ctx.setState({ batalhaIniciada: { ...abertura, largouEm: performance.now() } })
        return
      }
      case 'batalha.estado': {
        // BATALHA F1: a tela da mesa fica sem faixa na F1 (R6 do plano). O opcional torto sai sozinho, com aviso (0.6.39); só o miolo torto recusa o recorte.
        if (ctx.isTable) return
        const msg = parseBatalhaEstado(data)
        if (msg === null) return
        // `null`: a batalha acabou (ou ele saiu da cena dela) — a faixa e os perfis dos aliados saem juntos.
        if (msg.estado === null) ctx.esquecerBatalha()
        // Só com mapa na tela: o recorte fala de fichas que ele tem de ver (o host o manda depois do snapshot).
        else if (ctx.state.status === 'playing') ctx.setState({ batalhaEstado: msg.estado })
        // LC-2 (i) do laboratório (o E6): as criadas do mestre à vista dele vão para o seletor do editor (vazia ao sair).
        receberCondicoesDoMestre(msg.estado?.condicoesCriadas ?? [])
        return
      }
      case 'batalha.aliados': {
        if (ctx.isTable) return
        const msg = parseBatalhaAliados(data)
        if (msg !== null && ctx.state.status === 'playing') ctx.setState({ aliados: msg.personagens })
        return
      }
      case 'batalha.resultado': {
        const msg = parseBatalhaResultado(data)
        if (msg !== null) ctx.responderPedidoDeBatalha(msg.reqId, msg.ok, msg.motivo)
        return
      }
      case 'batalha.efeitos': {
        // BATALHA F2: só com a faixa na tela (a mesa fica sem, como na F1). Campo torto derruba a mensagem inteira.
        if (ctx.isTable) return
        const msg = parseBatalhaEfeitos(data)
        if (msg !== null && ctx.state.status === 'playing' && ctx.state.batalhaEstado !== undefined) ctx.receberEfeitos(msg.efeitos)
        return
      }
      case 'batalha.miraNaMesa': {
        // Fase D do alcance: a mira de outro na mesa. Só com o mapa na tela. O lugar torto (direção, ponto, centro) sai sozinho, com aviso; a forma ou a cor torta derruba a mensagem.
        if (ctx.isTable || ctx.state.status !== 'playing') return
        const msg = parseBatalhaMiraNaMesa(data)
        if (msg === null) return
        const outras = (ctx.state.mirasDaMesa ?? []).filter((mira) => mira.tokenId !== msg.tokenId)
        if ('off' in msg) {
          if (outras.length !== (ctx.state.mirasDaMesa ?? []).length) ctx.setState({ mirasDaMesa: outras.length === 0 ? undefined : outras })
          return
        }
        const { type: _tipo, ...mira } = msg
        ctx.setState({ mirasDaMesa: [...outras, mira] })
        return
      }
      case 'batalhaDBT.estado': {
        // BATALHA DBT: a tela da mesa fica sem faixa, como no One Piece. O opcional torto sai sozinho, com aviso (0.6.39); só o miolo torto recusa o recorte.
        if (ctx.isTable) return
        const msg = parseBatalhaDBTEstado(data)
        if (msg === null) return
        if (msg.estado === null) ctx.esquecerBatalhaDBT()
        else if (ctx.state.status === 'playing') ctx.setState({ batalhaDBTEstado: msg.estado })
        return
      }
      case 'batalhaDBT.aliados': {
        // Antes do recorte: a carta do aliado já acha o personagem dele. Um personagem torto derruba a lista inteira.
        if (ctx.isTable) return
        const msg = parseBatalhaDBTAliados(data)
        if (msg !== null && ctx.state.status === 'playing') ctx.setState({ batalhaDBTAliados: msg.personagens })
        return
      }
      case 'batalhaDBT.resultado': {
        const msg = parseBatalhaDBTResultado(data)
        if (msg === null) return
        ctx.responderPedidoDeBatalha(msg.reqId)
        if (!msg.ok && ctx.state.status === 'playing') ctx.setState({ batalhaDBTRecusa: { id: (ctx.state.batalhaDBTRecusa?.id ?? 0) + 1, motivo: msg.motivo ?? null } })
        return
      }
      case 'batalhaDBT.efeitos': {
        if (ctx.isTable) return
        const msg = parseBatalhaDBTEfeitos(data)
        if (msg !== null && ctx.state.status === 'playing' && ctx.state.batalhaDBTEstado !== undefined) ctx.receberEfeitosDBT(msg.efeitos)
        return
      }
    }
  }

  return { despacharBatalhaECutscene }
}
