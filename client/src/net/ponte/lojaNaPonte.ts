/**
 * A LOJA NA PONTE (30/12/2026): leva ao app quem está em cada loja, põe na Caixa do mestre a oferta (ou a compra) que espera por ele, e aplica
 * o que ele responde (`net/sessao/lojaNaSessao.ts`). Conta também os dois minutos de quem caiu com algo na bandeja.
 */
import type { GestoDoMestre } from '../../regras/loja/agir'
import type { LojaAoVivo, PessoaAoVivo } from '../../regras/loja/aoVivo'
import type { EscritaDoMestre } from '../../regras/loja/doMestreNoLivro'
import type { ToastSink } from '../avisosDaPonte'
import type { AppliedItems, HostResult, HostSession, HostWorld } from '../hostSession'
import type { GestoDoLeilao } from '../sessao/leilaoNaLoja'
import type { HostBridge, HostBridgeDeps } from './tiposDaPonte'

export interface ContextoDaLojaNaPonte {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  world: () => HostWorld
  /** O relógio da sessão: a espera de quem caiu é contada nele. */
  clock: () => number
  dispatch: (result: HostResult) => Promise<void>
  completeItems: (result: HostResult, change: AppliedItems) => boolean
}

const emMoedas = (valor: number): string => valor.toLocaleString('pt-BR')

/** O que espera o mestre, em uma linha; `null` = nada espera. */
function pedidoDe(pessoa: PessoaAoVivo, loja: LojaAoVivo): string | null {
  const { nome, negocio, pagando } = pessoa
  if (negocio?.espera != null) return `${nome} oferece ${emMoedas(negocio.espera.valor)} em ${loja.nome}. A loja pede ${emMoedas(negocio.pedido)}.`
  if (pagando === null) return null
  if (pagando.fiado === true) return `${nome} quer pendurar ${emMoedas(pagando.saldo)} em ${loja.nome}.`
  return pagando.saldo >= 0 ? `${nome} quer fechar a conta em ${loja.nome}: ${emMoedas(pagando.saldo)}.` : `${nome} quer vender em ${loja.nome} por ${emMoedas(-pagando.saldo)}.`
}

export function criarLojaNaPonte({ deps, toastSink, lerSessao, world, clock, dispatch, completeItems }: ContextoDaLojaNaPonte): { acertarLojas: () => void; metodosDaLoja: Pick<HostBridge, 'responderNaLoja' | 'bilheteNaLoja' | 'desfazerNaLoja' | 'leilaoNaLoja' | 'livroNaLoja'> } {
  /** O pedido de cada jogadora na Caixa. */
  const avisos = new Map<string, { texto: string; toastId: string }>()
  let vista = -1
  let relogio: ReturnType<typeof setTimeout> | null = null

  const concluir = (result: HostResult & { erro?: string }): string | null => {
    let erro = result.erro ?? null
    if (result.applyItems === undefined) void dispatch(result)
    else if (!completeItems(result, result.applyItems)) erro = 'Não deu para gravar. Nada mudou.'
    acertarLojas()
    return erro
  }

  const responder = (playerId: string, gesto: GestoDoMestre): string | null => {
    const session = lerSessao()
    return session === null ? 'A sala está fechada.' : concluir(session.mestreNaLoja(playerId, gesto, world()))
  }

  /** Pela Caixa não há tela aberta para mostrar o porquê: ele vira aviso. */
  const pelaCaixa = (playerId: string, gesto: GestoDoMestre): void => {
    const erro = avisos.has(playerId) ? responder(playerId, gesto) : null
    if (erro !== null) toastSink.push('info', erro)
  }

  function acertarRelogio(): void {
    const vence = lerSessao()?.vencimentoDasLojas() ?? null
    if (relogio !== null) clearTimeout(relogio)
    relogio = vence === null ? null : setTimeout(vencer, Math.max(0, vence - clock()))
  }
  /** Sem isto, a bandeja de quem caiu só voltaria à vitrine quando alguém mexesse no mapa, e o martelo nunca bateria. A batida grava a venda. */
  function vencer(): void {
    relogio = null
    const session = lerSessao()
    if (session === null) return
    concluir(session.soltarQuemCaiu(world()))
    acertarRelogio()
  }

  /** O fiado que vence e a encomenda que chegou: aviso ao mestre, e recado à dona. A sessão diz cada um uma vez. */
  function contarNovidades(session: HostSession): void {
    for (const { aviso, para, recado } of session.novidadesDasLojas(world())) {
      if (aviso !== '') toastSink.push('info', aviso, null, { grupo: 'Loja', sempreEmCaixa: true })
      for (const playerId of para) void dispatch({ outbound: session.playerNote(playerId, recado, world()).outbound })
    }
  }

  /** O painel e a Caixa do jeito das lojas de agora. Só refaz quando a sessão diz que algo mudou. */
  function acertarLojas(): void {
    const session = lerSessao()
    if (session !== null) contarNovidades(session)
    const versao = session?.versaoDasLojas() ?? -1
    if (versao === vista) return
    vista = versao
    acertarRelogio()
    const lojas = session === null ? [] : session.lojasAoVivo(world())
    deps.onLojasChange?.(lojas)
    const pedidos = new Map(lojas.flatMap((loja) => loja.pessoas.flatMap((pessoa): [string, string][] => {
      const texto = pedidoDe(pessoa, loja)
      return texto === null ? [] : [[pessoa.playerId, texto]]
    })))
    for (const [playerId, { texto, toastId }] of [...avisos]) {
      if (pedidos.get(playerId) === texto) continue
      avisos.delete(playerId)
      toastSink.dismiss(toastId)
    }
    for (const [playerId, texto] of pedidos) {
      if (avisos.has(playerId)) continue
      const toastId = toastSink.push('instrucao', texto, null, {
        actions: [
          { label: 'Aceitar', run: () => pelaCaixa(playerId, { t: 'aceita' }) },
          { label: 'Recusar', run: () => pelaCaixa(playerId, { t: 'recusa' }) },
        ],
        onDismiss: () => pelaCaixa(playerId, { t: 'recusa' }),
        grupo: 'Pedidos',
        sempreEmCaixa: true,
      })
      avisos.set(playerId, { texto, toastId })
    }
  }

  return {
    acertarLojas,
    metodosDaLoja: {
      responderNaLoja: responder,
      bilheteNaLoja(pinId, texto) {
        const session = lerSessao()
        if (session !== null) concluir(session.bilheteNaLoja(pinId, texto, world()))
      },
      desfazerNaLoja(vendaId) {
        const session = lerSessao()
        return session === null ? 'A sala está fechada.' : concluir(session.desfazerNaLoja(vendaId, world()))
      },
      leilaoNaLoja(pinId, gesto: GestoDoLeilao) {
        const session = lerSessao()
        return session === null ? 'Abra a sala para levar uma peça ao martelo.' : concluir(session.leilaoNaLoja(pinId, gesto, world()))
      },
      livroNaLoja(pinId, gesto: EscritaDoMestre) {
        const session = lerSessao()
        return session === null ? 'A sala está fechada.' : concluir(session.livroNaLoja(pinId, gesto, world()))
      },
    },
  }
}
