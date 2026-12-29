/** Os pedidos da batalha (o modelo da mesa e o DBT): passar a vez, desfazer, agir, reagir, armas, carga, mira, passiva, evolução, invocação, marca, ajuste, ajuda e companheiros. Saiu do objeto que `createPlayerConnection` devolve. */
import type { PlayerMessage, SomFalhouMessage, CutsceneCarregandoMessage, CutsceneProntaMessage, CutsceneVideoDoJogador } from '../../net/protocol'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import {
  parseBatalhaAgir,
  parseBatalhaArmas,
  parseBatalhaDano,
  parseBatalhaMira,
  parseBatalhaEvoluir,
  parseBatalhaAjustar,
  parseBatalhaContador,
  parseBatalhaCompanions,
  parseBatalhaAjuda,
  parseBatalhaInvocar,
  parseBatalhaMarcar,
  parseBatalhaPassiva,
  parseBatalhaQueda,
  parseBatalhaReagir,
  parseBatalhaRecarregar,
  parseBatalhaZerarCarga,
  type BatalhaAcaoPlayerMessage,
  type BatalhaDesfazerMessage,
  type BatalhaPassarMessage,
  type BatalhaPlayerMessage,
} from '../../net/protocoloDaBatalha'
import type { PlayerState } from './estado'
import type { PlayerConnection } from './contrato'

/** O que criarPedidosDaBatalha usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDaBatalha {
  readonly state: PlayerState
  nextReqId: number
  readonly pedirNaBatalha: (chave: string, mensagem: BatalhaPlayerMessage | BatalhaAcaoPlayerMessage) => boolean
  readonly pedirNaBatalhaDBT: (chave: string, valor: unknown) => boolean
  readonly chaveDoPedido: (prefixo: string, pedido: unknown) => string
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
}

/** Os métodos de `PlayerConnection` que criarPedidosDaBatalha monta. */
export type PedidosDaBatalha = Pick<
  PlayerConnection,
  | 'passarVezNaBatalha'
  | 'desfazerNaBatalha'
  | 'agirNaBatalha'
  | 'agirComInvocadoNaBatalha'
  | 'reagirNaBatalha'
  | 'darDanoEmMim'
  | 'escolherArmasNaBatalha'
  | 'mirarNaBatalha'
  | 'zerarCargaNaBatalha'
  | 'recarregarNaBatalha'
  | 'passivaNaBatalha'
  | 'evoluirNaBatalha'
  | 'invocarNaBatalha'
  | 'marcarNaBatalha'
  | 'ajustarNaBatalha'
  | 'ajudaNaBatalha'
  | 'quedaNaBatalha'
  | 'escolherCompanionsNaBatalha'
  | 'ganharContadorNaBatalha'
  | 'declararNaBatalhaDBT'
  | 'agirNaBatalhaDBT'
  | 'responderNaBatalhaDBT'
  | 'passarVezNaBatalhaDBT'
  | 'desfazerNaBatalhaDBT'
>

export function criarPedidosDaBatalha(ctx: ContextoDaBatalha): PedidosDaBatalha {
  return {
    passarVezNaBatalha(cartaId, rodada) {
      const estado = ctx.state.batalhaEstado
      // A mesma conferência do host, antes de sair: o botão que ficou na tela depois da vez andar não manda nada.
      // G1 (L2): a vez do bando que ele comanda também é dele para passar.
      const dele = estado !== undefined && (estado.minhaVez || estado.comando?.cartaId === cartaId)
      if (ctx.state.status !== 'playing' || estado === undefined || !dele || estado.vez !== cartaId || estado.rodada !== rodada) return false
      const mensagem: BatalhaPassarMessage = { type: 'batalha.passar', reqId: `b${ctx.nextReqId++}`, cartaId, rodada }
      return ctx.pedirNaBatalha(`passar|${cartaId}|${rodada}`, mensagem)
    },
    desfazerNaBatalha(linhaId) {
      const linha = ctx.state.batalhaEstado?.registro.find((candidata) => candidata.id === linhaId)
      if (ctx.state.status !== 'playing' || linha === undefined || !linha.podeDesfazer || linha.desfeita !== undefined) return false
      const mensagem: BatalhaDesfazerMessage = { type: 'batalha.desfazer', reqId: `b${ctx.nextReqId++}`, linhaId }
      return ctx.pedirNaBatalha(`desfazer|${linhaId}`, mensagem)
    },
    // BATALHA F2: cada pedido passa pelo MESMO parser do host antes de sair (pedido torto não sai) e
    // pela conferência que o recorte deixa fazer aqui; posse, vez e regra o host e a store conferem de novo.
    agirNaBatalha(vez, pedido) {
      const estado = ctx.state.batalhaEstado
      if (ctx.state.status !== 'playing' || estado === undefined) return false
      if (vez === null) {
        // Fora da vez, só o contra-ataque que ele ganhou (Q6) e ainda não usou.
        const contraDe = pedido.tipo === 'concentrar' ? undefined : pedido.contraDe
        if (contraDe === undefined || !(estado.contras ?? []).some((contra) => contra.golpeId === contraDe)) return false
      } else if (!estado.minhaVez || estado.vez !== vez.cartaId || estado.rodada !== vez.rodada) return false
      const mensagem = parseBatalhaAgir({ type: 'batalha.agir', reqId: `b${ctx.nextReqId++}`, vez, pedido })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(ctx.chaveDoPedido('agir', [mensagem.vez, mensagem.pedido]), mensagem)
    },
    // G1 (L2): o invocado que ele comanda age na vez do bando (o mesmo `batalha.agir`, com `invocado`); o host confere de novo.
    agirComInvocadoNaBatalha(vez, tokenId, pedido) {
      const estado = ctx.state.batalhaEstado
      const comando = estado?.comando
      if (ctx.state.status !== 'playing' || estado === undefined || comando === undefined) return false
      if (estado.vez !== vez.cartaId || comando.cartaId !== vez.cartaId || estado.rodada !== vez.rodada || !comando.membros.some((membro) => membro.tokenId === tokenId)) return false
      const mensagem = parseBatalhaAgir({ type: 'batalha.agir', reqId: `b${ctx.nextReqId++}`, vez, pedido, invocado: tokenId })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(ctx.chaveDoPedido('agir', [mensagem.vez, tokenId, mensagem.pedido]), mensagem)
    },
    reagirNaBatalha(pedido) {
      const estado = ctx.state.batalhaEstado
      if (ctx.state.status !== 'playing' || estado === undefined) return false
      // Golpe esperando: só a caixa REAÇÃO dele (esse golpe nessa ficha). Reação livre (`rolar` sem golpe): só ficha dele.
      if (pedido.golpeId === null) {
        if (!(ctx.state.ownTokens ?? []).includes(pedido.tokenId)) return false
      } else if (!(estado.reacoes ?? []).some((reacao) => reacao.golpeId === pedido.golpeId && reacao.tokenId === pedido.tokenId)) return false
      const mensagem = parseBatalhaReagir({ type: 'batalha.reagir', reqId: `b${ctx.nextReqId++}`, pedido })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(ctx.chaveDoPedido('reagir', mensagem.pedido), mensagem)
    },
    darDanoEmMim(tokenId, valor) {
      if (ctx.state.status !== 'playing' || ctx.state.batalhaEstado === undefined || !(ctx.state.ownTokens ?? []).includes(tokenId)) return false
      const mensagem = parseBatalhaDano({ type: 'batalha.dano', reqId: `b${ctx.nextReqId++}`, tokenId, valor })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(`dano|${tokenId}|${valor}`, mensagem)
    },
    escolherArmasNaBatalha(personagemId, armas) {
      const estado = ctx.state.batalhaEstado
      if (ctx.state.status !== 'playing' || estado === undefined || !(estado.meus ?? []).some((meu) => meu.personagemId === personagemId)) return false
      const mensagem = parseBatalhaArmas({ type: 'batalha.armas', reqId: `b${ctx.nextReqId++}`, personagemId, armas })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(ctx.chaveDoPedido('armas', [personagemId, mensagem.armas]), mensagem)
    },
    mirarNaBatalha(msg) {
      // Fechar sai sempre que há conexão (a mira presa na tela dos outros seria pior); abrir, só com a faixa na tela.
      if (!('off' in msg) && (ctx.state.status !== 'playing' || ctx.state.batalhaEstado === undefined)) return false
      const mensagem = parseBatalhaMira(msg)
      return mensagem !== null && ctx.send(mensagem)
    },
    zerarCargaNaBatalha(personagemId) {
      const estado = ctx.state.batalhaEstado
      if (ctx.state.status !== 'playing' || estado === undefined || !(estado.meus ?? []).some((meu) => meu.personagemId === personagemId && meu.carga > 0)) return false
      const mensagem = parseBatalhaZerarCarga({ type: 'batalha.zerarCarga', reqId: `b${ctx.nextReqId++}`, personagemId })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(`zerarCarga|${personagemId}`, mensagem)
    },
    recarregarNaBatalha(vez, armaId, balaId) {
      const estado = ctx.state.batalhaEstado
      if (ctx.state.status !== 'playing' || estado === undefined || !estado.minhaVez || estado.vez !== vez.cartaId || estado.rodada !== vez.rodada) return false
      const mensagem = parseBatalhaRecarregar({ type: 'batalha.recarregar', reqId: `b${ctx.nextReqId++}`, vez, armaId, balaId })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(`recarregar|${vez.cartaId}|${vez.rodada}|${armaId}|${balaId}`, mensagem)
    },
    passivaNaBatalha(pedido) {
      const estado = ctx.state.batalhaEstado
      if (ctx.state.status !== 'playing' || estado === undefined || !(ctx.state.ownTokens ?? []).includes(pedido.tokenId)) return false
      // Responder ao lembrete só com ele esperando (o host confere de novo).
      if (pedido.tipo === 'lembrete' && !(estado.meus ?? []).some((meu) => (meu.lembretes ?? []).some((lembrete) => lembrete.cartaoId === pedido.cartaoId))) return false
      const mensagem = parseBatalhaPassiva({ type: 'batalha.passiva', reqId: `b${ctx.nextReqId++}`, pedido })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(ctx.chaveDoPedido('passiva', mensagem.pedido), mensagem)
    },
    evoluirNaBatalha(pedido) {
      const estado = ctx.state.batalhaEstado
      if (ctx.state.status !== 'playing' || estado === undefined || !(ctx.state.ownTokens ?? []).includes(pedido.tokenId)) return false
      // Já evoluída nesta batalha não sai de novo (o host confere de novo).
      if ((estado.meus ?? []).some((meu) => (meu.evoluidas ?? []).includes(pedido.cartaoId))) return false
      const mensagem = parseBatalhaEvoluir({ type: 'batalha.evoluir', reqId: `b${ctx.nextReqId++}`, pedido })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(ctx.chaveDoPedido('evoluir', mensagem.pedido), mensagem)
    },
    invocarNaBatalha(pedido) {
      const estado = ctx.state.batalhaEstado
      if (ctx.state.status !== 'playing' || estado === undefined || !(ctx.state.ownTokens ?? []).includes(pedido.tokenId)) return false
      const mensagem = parseBatalhaInvocar({ type: 'batalha.invocar', reqId: `b${ctx.nextReqId++}`, pedido })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(ctx.chaveDoPedido('invocar', mensagem.pedido), mensagem)
    },
    marcarNaBatalha(pedido) {
      if (ctx.state.status !== 'playing' || ctx.state.batalhaEstado === undefined) return false
      const mensagem = parseBatalhaMarcar({ type: 'batalha.marcar', reqId: `b${ctx.nextReqId++}`, pedido })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(ctx.chaveDoPedido('marcar', mensagem.pedido), mensagem)
    },
    ajustarNaBatalha(pedido) {
      if (ctx.state.status !== 'playing' || ctx.state.batalhaEstado === undefined || !(ctx.state.ownTokens ?? []).includes(pedido.tokenId)) return false
      const mensagem = parseBatalhaAjustar({ type: 'batalha.ajustar', reqId: `b${ctx.nextReqId++}`, pedido })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(ctx.chaveDoPedido('ajustar', mensagem.pedido), mensagem)
    },
    ajudaNaBatalha(pedido) {
      if (ctx.state.status !== 'playing' || ctx.state.batalhaEstado === undefined) return false
      const mensagem = parseBatalhaAjuda({ type: 'batalha.ajuda', reqId: `b${ctx.nextReqId++}`, pedido })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(`ajuda:${mensagem.pedido.tipo}:${mensagem.pedido.ajudaId}`, mensagem)
    },
    quedaNaBatalha(pedido) {
      if (ctx.state.status !== 'playing' || ctx.state.batalhaEstado === undefined) return false
      const mensagem = parseBatalhaQueda({ type: 'batalha.queda', reqId: `b${ctx.nextReqId++}`, pedido })
      if (mensagem === null) return false
      // Uma resposta por queda: o segundo clique, antes de o estado novo chegar, não manda outra.
      return ctx.pedirNaBatalha(`queda:${mensagem.pedido.tokenId}`, mensagem)
    },
    escolherCompanionsNaBatalha(donoPersonagemId, escolhidos) {
      if (ctx.state.status !== 'playing' || ctx.state.batalhaEstado === undefined) return false
      const mensagem = parseBatalhaCompanions({ type: 'batalha.companions', reqId: `b${ctx.nextReqId++}`, donoPersonagemId, escolhidos: [...escolhidos] })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(`companions:${donoPersonagemId}`, mensagem)
    },
    ganharContadorNaBatalha(tokenId, cartaoId) {
      if (ctx.state.status !== 'playing' || ctx.state.batalhaEstado === undefined || !(ctx.state.ownTokens ?? []).includes(tokenId)) return false
      const mensagem = parseBatalhaContador({ type: 'batalha.contador', reqId: `b${ctx.nextReqId++}`, pedido: { tipo: 'ganhar', tokenId, cartaoId } })
      if (mensagem === null) return false
      return ctx.pedirNaBatalha(ctx.chaveDoPedido('contador', mensagem.pedido), mensagem)
    },
    // BATALHA DBT: a mesma conferência que a vista deixa fazer aqui; posse, vez e regra o host confere de novo.
    declararNaBatalhaDBT(combatenteId, transformacaoId) {
      const estado = ctx.state.batalhaDBTEstado
      const declaracao = estado?.declaracoes.find((candidata) => candidata.combatenteId === combatenteId)
      if (ctx.state.status !== 'playing' || declaracao === undefined) return false
      if (transformacaoId !== null && !declaracao.formas.some((forma) => forma.id === transformacaoId)) return false
      return ctx.pedirNaBatalhaDBT(`declarar|${combatenteId}`, { type: 'batalhaDBT.declarar', reqId: `d${ctx.nextReqId++}`, combatenteId, transformacaoId })
    },
    agirNaBatalhaDBT(combatenteId, opcao, alvos, extras) {
      const meu = ctx.state.batalhaDBTEstado?.meus.find((candidato) => candidato.tokenId === combatenteId)
      const vez = meu?.vez ?? null
      if (ctx.state.status !== 'playing' || meu === undefined || vez === null) return false
      const escolhida = meu.acoes.find((candidata) => candidata.chave === opcao)
      if (escolhida === undefined || escolhida.bloqueio !== null) return false
      const pedido = { type: 'batalhaDBT.agir', reqId: `d${ctx.nextReqId++}`, combatenteId, vez, opcao, alvos: [...alvos], ...(extras === undefined ? {} : { extras }) }
      return ctx.pedirNaBatalhaDBT(ctx.chaveDoPedido('agir', [combatenteId, vez, opcao, alvos, extras ?? null]), pedido)
    },
    responderNaBatalhaDBT(pendenciaId, combatenteId, opcao, extra) {
      const pendencia = ctx.state.batalhaDBTEstado?.pendencias.find((candidata) => candidata.id === pendenciaId && candidata.combatenteId === combatenteId)
      if (ctx.state.status !== 'playing' || pendencia === undefined || !pendencia.ativa) return false
      const escolhida = pendencia.opcoes.find((candidata) => candidata.chave === opcao)
      if (escolhida === undefined || escolhida.bloqueio !== null) return false
      const pedido = {
        type: 'batalhaDBT.responder',
        reqId: `d${ctx.nextReqId++}`,
        pendenciaId,
        combatenteId,
        opcao,
        ...(extra?.aposta === undefined || escolhida.pede !== 'aposta' ? {} : { aposta: extra.aposta }),
        ...(extra?.atributo === undefined || escolhida.pede !== 'atributo' ? {} : { atributo: extra.atributo }),
      }
      return ctx.pedirNaBatalhaDBT(ctx.chaveDoPedido('responder', [pendenciaId, combatenteId]), pedido)
    },
    passarVezNaBatalhaDBT(combatenteId) {
      const vez = ctx.state.batalhaDBTEstado?.meus.find((candidato) => candidato.tokenId === combatenteId)?.vez ?? null
      if (ctx.state.status !== 'playing' || vez === null) return false
      return ctx.pedirNaBatalhaDBT(`passar|${combatenteId}|${vez.rodada}|${vez.turno}`, { type: 'batalhaDBT.passar', reqId: `d${ctx.nextReqId++}`, vez: { combatenteId, ...vez } })
    },
    desfazerNaBatalhaDBT(linhaId) {
      const linha = ctx.state.batalhaDBTEstado?.registro.find((candidata) => candidata.id === linhaId)
      if (ctx.state.status !== 'playing' || linha === undefined || !linha.podeDesfazer || linha.desfeita) return false
      return ctx.pedirNaBatalhaDBT(`desfazer|${linhaId}`, { type: 'batalhaDBT.desfazer', reqId: `d${ctx.nextReqId++}`, linhaId })
    }
  }
}
