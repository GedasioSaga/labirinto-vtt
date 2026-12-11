/** Os pedidos no ar e as respostas deles: aviso de item, envio da ficha de personagem, ajuste rápido e pedidos da batalha (o modelo da mesa e o DBT). Saiu da closure de `createPlayerConnection`. */
import {
  PLAYER_MESSAGE_MAX_BYTES,
  type PlayerMessage,
  type SomFalhouMessage,
  type CutsceneCarregandoMessage,
  type CutsceneProntaMessage,
  type CutsceneVideoDoJogador,
} from '../../net/protocol'
import { PERSONAGEM_AJUSTES_MAX, type PersonagemAjustarMessage } from '../../net/protocoloDoPersonagem'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import type { BatalhaAcaoPlayerMessage, BatalhaPlayerMessage } from '../../net/protocoloDaBatalha'
import type { EfeitoParaJogador } from '../../lib/batalha/vistaDoJogador'
import { receberCondicoesDoMestre } from '../../lib/condicoes/recebidasDoMestre'
import { parseBatalhaDBTPlayerMessage, type BatalhaDBTPlayerMessage } from '../../net/protocoloDaBatalhaDBT'
import { EFEITOS_DBT_GUARDADOS, type EfeitoDBT } from '../../lib/dbt/batalha/tipos'
import { EFEITOS_POR_MENSAGEM } from '../../lib/batalha/combate'
import type { ItemNotice } from './itensETrocas'
import {
  type EnvioDePersonagem,
  ENVIO_DE_PERSONAGEM_PRAZO_MS,
  type AjustePendente,
  AJUSTE_JUNTAR_MS,
  AJUSTE_INTERVALO_MS,
  PEDIDO_DE_BATALHA_PRAZO_MS,
  SEM_RESPOSTA_DA_MESA,
  textoDaRecusaDaBatalha,
  PREFIXO_DO_PEDIDO_DBT,
} from './partesDoEstado'
import type { PlayerState } from './estado'
import { ITEM_NOTICE_TTL_MS, utf8 } from './prazos'

/** O que criarPedidosNoAr usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDosPedidosNoAr {
  readonly state: PlayerState
  nextReqId: number
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
}

export function criarPedidosNoAr(ctx: ContextoDosPedidosNoAr) {
  let itemTimer: ReturnType<typeof setTimeout> | null = null

  function clearItemTimer(): void {
    if (itemTimer !== null) clearTimeout(itemTimer)
    itemTimer = null
  }

  /**
   * Aviso do item. "Enviado" espera a resposta; o resto some sozinho e deixa
   * na tela o `depois` (a espera que ele cobriu), ou nada.
   */
  function showItemNotice(notice: ItemNotice, depois?: ItemNotice): void {
    clearItemTimer()
    ctx.setState({ item: notice })
    // O pedido ao NPC espera o mestre sem prazo, como o "Pegar": a resposta dele troca o aviso.
    if (notice.phase === 'sent' || notice.phase === 'npc_pedido') return
    itemTimer = setTimeout(() => {
      itemTimer = null
      ctx.setState({ item: depois })
    }, ITEM_NOTICE_TTL_MS)
  }

  // FICHA DE PERSONAGEM: o prazo do envio no ar (ENVIO_DE_PERSONAGEM_PRAZO_MS).
  let envioDePersonagemTimer: ReturnType<typeof setTimeout> | null = null

  let proximoEnvioDePersonagem = 1

  function clearEnvioDePersonagemTimer(): void {
    if (envioDePersonagemTimer !== null) clearTimeout(envioDePersonagemTimer)
    envioDePersonagemTimer = null
  }

  /** Um envio da ficha no ar: a tela espera; sem resposta no prazo, ele falha (a tela deixa tentar de novo). */
  function comecarEnvioDePersonagem(tipo: EnvioDePersonagem['tipo'], personagemId: string | null, pendentes: string[]): void {
    clearEnvioDePersonagemTimer()
    const id = proximoEnvioDePersonagem++
    ctx.setState({ envioDePersonagem: { id, tipo, personagemId, pendentes, falhou: false } })
    envioDePersonagemTimer = setTimeout(() => {
      envioDePersonagemTimer = null
      const atual = ctx.state.envioDePersonagem
      if (atual !== undefined && atual.id === id && atual.pendentes.length > 0) ctx.setState({ envioDePersonagem: { ...atual, pendentes: [], falhou: true } })
    }, ENVIO_DE_PERSONAGEM_PRAZO_MS)
  }

  /** O envio no ar não vai ter resposta (a conexão caiu: o host esquece o que estava pela metade). */
  function perderEnvioDePersonagem(): void {
    const atual = ctx.state.envioDePersonagem
    if (atual === undefined || atual.pendentes.length === 0) return
    clearEnvioDePersonagemTimer()
    ctx.setState({ envioDePersonagem: { ...atual, pendentes: [], falhou: true } })
  }

  /** `personagem.resultado`: um pedido do envio no ar respondeu. Resposta de envio que já acabou (ou de outro) não muda nada. */
  function responderEnvioDePersonagem(reqId: string, ok: boolean, criado: string | undefined): void {
    const atual = ctx.state.envioDePersonagem
    if (atual === undefined || !atual.pendentes.includes(reqId)) return
    const pendentes = atual.pendentes.filter((pendente) => pendente !== reqId)
    if (pendentes.length === 0) clearEnvioDePersonagemTimer()
    const personagemId = atual.tipo === 'criar' && criado !== undefined ? criado : atual.personagemId
    ctx.setState({ envioDePersonagem: { ...atual, pendentes, personagemId, falhou: atual.falhou || !ok } })
  }

  /** A mensagem cabe no teto do servidor? A mesma conta do `send`, para o "Salvar" partir antes de o `send` recusar. */
  function cabeNoTeto(mensagem: PlayerMessage): boolean {
    const texto = JSON.stringify(mensagem)
    return texto.length * 3 <= PLAYER_MESSAGE_MAX_BYTES || utf8.encode(texto).length <= PLAYER_MESSAGE_MAX_BYTES
  }

  const envioDePersonagemNoAr = (): boolean => (ctx.state.envioDePersonagem?.pendentes.length ?? 0) > 0

  // AJUSTE RÁPIDO: a fila juntada (uma entrada por parte mexida: vale o último
  // valor), os pedidos no ar com o prazo de cada um, e o relógio do envio.
  const filaDeAjustes = new Map<string, AjustePendente>()

  const ajustesNoAr = new Map<string, { ajustes: AjustePendente[]; prazo: ReturnType<typeof setTimeout> }>()

  let ajusteTimer: ReturnType<typeof setTimeout> | null = null

  let ultimoEnvioDeAjuste = -Infinity

  /** A ficha otimista: os no ar primeiro (saíram antes), depois a fila. `falhou` ausente = o aviso fica como está. */
  function publicarAjustes(falhou?: boolean): void {
    // Conserto das fichas F1 (bug 5): o que já saiu pode ter chegado à mesa (a ficha nova vem antes da resposta); por
    // cima dela vale o valor como saiu, senão a diferença contaria duas vezes até a resposta. Só a fila, que a mesa
    // ainda não viu, vai pela diferença (o golpe que entrou no meio aparece na hora).
    const noAr = [...ajustesNoAr.values()].flatMap((enviado) => enviado.ajustes).map(({ de: _de, ...comoSaiu }) => comoSaiu)
    const ajustesPendentes = [...noAr, ...filaDeAjustes.values()]
    ctx.setState(falhou === undefined ? { ajustesPendentes } : { ajustesPendentes, ajusteFalhou: falhou })
  }

  function agendarAjustes(): void {
    if (ajusteTimer !== null) clearTimeout(ajusteTimer)
    ajusteTimer = setTimeout(enviarAjustes, Math.max(AJUSTE_JUNTAR_MS, ultimoEnvioDeAjuste + AJUSTE_INTERVALO_MS - Date.now()))
  }

  /** A fila vai à mesa: um pedido por personagem (fatiado no teto do pedido), cada um com o prazo dele. */
  function enviarAjustes(): void {
    ajusteTimer = null
    const porPersonagem = new Map<string, AjustePendente[]>()
    for (const ajuste of filaDeAjustes.values()) porPersonagem.set(ajuste.personagemId, [...(porPersonagem.get(ajuste.personagemId) ?? []), ajuste])
    filaDeAjustes.clear()
    let falhou = false
    for (const [personagemId, todos] of porPersonagem) {
      for (let inicio = 0; inicio < todos.length; inicio += PERSONAGEM_AJUSTES_MAX) {
        const ajustes = todos.slice(inicio, inicio + PERSONAGEM_AJUSTES_MAX)
        const mensagem: PersonagemAjustarMessage = {
          type: 'personagem.ajustar',
          reqId: `a${ctx.nextReqId++}`,
          personagemId,
          ajustes: ajustes.map(({ parte, chave, valor, de }) => (de === undefined ? { parte, chave, valor } : { parte, chave, valor, de })),
        }
        if (!ctx.send(mensagem)) {
          falhou = true
          continue
        }
        const prazo = setTimeout(() => {
          if (ajustesNoAr.delete(mensagem.reqId)) publicarAjustes(true)
        }, ENVIO_DE_PERSONAGEM_PRAZO_MS)
        ajustesNoAr.set(mensagem.reqId, { ajustes, prazo })
      }
    }
    ultimoEnvioDeAjuste = Date.now()
    // O que não saiu sai da ficha otimista: ela volta ao que a mesa tem, e o aviso diz.
    publicarAjustes(falhou ? true : undefined)
  }

  /** `personagem.resultado` de um ajuste: a ficha que a mesa mandou (antes da resposta) já tem o valor; o otimista sai. */
  function responderAjuste(reqId: string, ok: boolean): boolean {
    const noAr = ajustesNoAr.get(reqId)
    if (noAr === undefined) return false
    clearTimeout(noAr.prazo)
    ajustesNoAr.delete(reqId)
    publicarAjustes(!ok)
    return true
  }

  /** A conexão caiu (ou fechou): nada da fila nem do ar vai ter resposta. */
  function perderAjustes(): void {
    if (ajusteTimer !== null) clearTimeout(ajusteTimer)
    ajusteTimer = null
    for (const { prazo } of ajustesNoAr.values()) clearTimeout(prazo)
    const havia = filaDeAjustes.size + ajustesNoAr.size > 0
    filaDeAjustes.clear()
    ajustesNoAr.clear()
    if (havia) publicarAjustes(true)
  }

  // BATALHA F1: os pedidos no ar, pelo reqId, com a chave do que pedem
  // (`passar|carta|rodada` ou `desfazer|linha`) e o prazo de cada um.
  const pedidosDeBatalha = new Map<string, { chave: string; prazo: ReturnType<typeof setTimeout> }>()

  /** O pedido sai, a menos que o MESMO já esteja no ar: aí conta como saído (o host responderia `ok: false` ao segundo). */
  function pedirNaBatalha(chave: string, mensagem: BatalhaPlayerMessage | BatalhaAcaoPlayerMessage): boolean {
    for (const noAr of pedidosDeBatalha.values()) if (noAr.chave === chave) return true
    if (!ctx.send(mensagem)) return false
    const prazo = setTimeout(() => {
      pedidosDeBatalha.delete(mensagem.reqId)
      // Conserto das fichas F1 (bug 1): sem resposta no prazo, o jogador sabe que o clique não valeu (o DBT tem a tela dele).
      if (!chave.startsWith(PREFIXO_DO_PEDIDO_DBT)) avisarRecusaDaBatalha(SEM_RESPOSTA_DA_MESA)
    }, PEDIDO_DE_BATALHA_PRAZO_MS)
    pedidosDeBatalha.set(mensagem.reqId, { chave, prazo })
    return true
  }

  // Conserto das fichas F1 (bug 1): cada aviso novo tem id novo, para a tela mostrar de novo o mesmo texto.
  let avisosDaBatalha = 0

  function avisarRecusaDaBatalha(texto: string): void {
    avisosDaBatalha += 1
    ctx.setState({ recusaDaBatalha: { id: avisosDaBatalha, texto } })
  }

  /**
   * `batalha.resultado`: o pedido sai do ar. O efeito (a vez que andou, a linha riscada) chega no `batalha.estado`.
   * Conserto das fichas F1 (bug 1): a recusa de um pedido dele vira aviso na tela, com o motivo do host.
   */
  function responderPedidoDeBatalha(reqId: string, ok = true, motivo?: string): void {
    const noAr = pedidosDeBatalha.get(reqId)
    if (noAr === undefined) return
    clearTimeout(noAr.prazo)
    pedidosDeBatalha.delete(reqId)
    // O DBT mostra a recusa dele (`batalhaDBTRecusa`).
    if (!ok && !noAr.chave.startsWith(PREFIXO_DO_PEDIDO_DBT)) avisarRecusaDaBatalha(textoDaRecusaDaBatalha(motivo))
  }

  /**
   * A cena de antes, a espera ou a queda: nada no ar terá resposta, e a faixa
   * de antes mentiria (a vez anda sem ele ver). O host manda o recorte de novo
   * quando ele voltar a uma cena em batalha.
   */
  function esquecerBatalha(): void {
    for (const { prazo } of pedidosDeBatalha.values()) clearTimeout(prazo)
    pedidosDeBatalha.clear()
    if (ctx.state.batalhaEstado !== undefined || ctx.state.aliados !== undefined || ctx.state.batalhaEfeitos !== undefined || ctx.state.recusaDaBatalha !== undefined || ctx.state.mirasDaMesa !== undefined) {
      ctx.setState({ batalhaEstado: undefined, aliados: undefined, batalhaEfeitos: undefined, recusaDaBatalha: undefined, mirasDaMesa: undefined })
    }
    // LC-2 (i): as criadas do mestre saem do seletor junto com o recorte.
    receberCondicoesDoMestre([])
    // BATALHA DBT: a faixa Dragon Ball também mentiria na cena nova.
    esquecerBatalhaDBT()
  }

  /** BATALHA DBT: os pedidos DBT no ar (chave `dbt|...`) e o recorte saem; os do One Piece ficam. */
  function esquecerBatalhaDBT(): void {
    for (const [reqId, noAr] of pedidosDeBatalha) {
      if (!noAr.chave.startsWith(PREFIXO_DO_PEDIDO_DBT)) continue
      clearTimeout(noAr.prazo)
      pedidosDeBatalha.delete(reqId)
    }
    if (ctx.state.batalhaDBTEstado !== undefined || ctx.state.batalhaDBTAliados !== undefined || ctx.state.batalhaDBTEfeitos !== undefined || ctx.state.batalhaDBTRecusa !== undefined) {
      ctx.setState({ batalhaDBTEstado: undefined, batalhaDBTAliados: undefined, batalhaDBTEfeitos: undefined, batalhaDBTRecusa: undefined })
    }
  }

  /** BATALHA DBT: o pedido passa pelo MESMO parser do host antes de sair (torto não sai) e pelo mesmo mapa de pedidos no ar. */
  function pedirNaBatalhaDBT(chave: string, valor: unknown): boolean {
    const mensagem: BatalhaDBTPlayerMessage | null = parseBatalhaDBTPlayerMessage(valor)
    if (mensagem === null) return false
    const comPrefixo = `${PREFIXO_DO_PEDIDO_DBT}${chave}`
    for (const noAr of pedidosDeBatalha.values()) if (noAr.chave === comPrefixo) return true
    if (!ctx.send(mensagem)) return false
    const prazo = setTimeout(() => {
      pedidosDeBatalha.delete(mensagem.reqId)
      // Sem resposta no prazo, o jogador sabe que o clique não valeu (como no One Piece): antes o pedido
      // expirava calado e, nesse meio tempo, o clique repetido nem saía (a mesma chave já estava no ar).
      if (ctx.state.status === 'playing' && ctx.state.batalhaDBTEstado !== undefined) ctx.setState({ batalhaDBTRecusa: { id: (ctx.state.batalhaDBTRecusa?.id ?? 0) + 1, motivo: SEM_RESPOSTA_DA_MESA } })
    }, PEDIDO_DE_BATALHA_PRAZO_MS)
    pedidosDeBatalha.set(mensagem.reqId, { chave: comPrefixo, prazo })
    return true
  }

  /** BATALHA DBT: os efeitos novos no fim da fila (o que tinha `seq` igual ou maior que o primeiro novo sai). */
  function receberEfeitosDBT(novos: readonly EfeitoDBT[]): void {
    const primeiro = novos[0]
    if (primeiro === undefined) return
    const antes = (ctx.state.batalhaDBTEfeitos ?? []).filter((efeito) => efeito.seq < primeiro.seq)
    ctx.setState({ batalhaDBTEfeitos: [...antes, ...novos].slice(-EFEITOS_DBT_GUARDADOS) })
  }

  /**
   * BATALHA F2: os efeitos novos entram no fim da fila. O que já estava com
   * `seq` igual ou maior que o primeiro novo sai (reenvio, ou uma batalha nova
   * que recomeçou o `seq`); a fila guarda as `EFEITOS_POR_MENSAGEM` mais novas.
   */
  function receberEfeitos(novos: readonly EfeitoParaJogador[]): void {
    const primeiro = novos[0]
    if (primeiro === undefined) return
    const antes = (ctx.state.batalhaEfeitos ?? []).filter((efeito) => efeito.seq < primeiro.seq)
    ctx.setState({ batalhaEfeitos: [...antes, ...novos].slice(-EFEITOS_POR_MENSAGEM) })
  }

  /** A chave de um pedido de ação/reação no ar: o mesmo pedido (clique duplo) não sai duas vezes. */
  function chaveDoPedido(prefixo: string, pedido: unknown): string {
    return `${prefixo}|${JSON.stringify(pedido)}`
  }

  return {
    clearItemTimer,
    showItemNotice,
    clearEnvioDePersonagemTimer,
    comecarEnvioDePersonagem,
    perderEnvioDePersonagem,
    responderEnvioDePersonagem,
    cabeNoTeto,
    envioDePersonagemNoAr,
    filaDeAjustes,
    publicarAjustes,
    agendarAjustes,
    responderAjuste,
    perderAjustes,
    pedirNaBatalha,
    responderPedidoDeBatalha,
    esquecerBatalha,
    esquecerBatalhaDBT,
    pedirNaBatalhaDBT,
    receberEfeitosDBT,
    receberEfeitos,
    chaveDoPedido,
  }
}
