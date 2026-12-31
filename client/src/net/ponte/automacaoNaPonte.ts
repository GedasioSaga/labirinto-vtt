/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (e): o toque do jogador que a sessão deixou seguir (`HostResult.automacao`) vira,
 * no mestre, a lista rodando (plano `docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md` §3), no molde do
 * `mundoQueMudaNaPonte.ts`:
 * - "o jogador, sozinho": roda na hora, e o aviso traz Desfazer ("Bia acionou a manivela de válvula: 3 coisas mudaram");
 * - "o jogador, e eu aprovo": uma linha em Pedidos com Deixar e Recusar; o Deixar é o único clique do mestre. Tocar de
 *   novo enquanto o mestre decide não abre outro pedido (um por acionável).
 *
 * Quem lê a lista e mexe no mundo é o app (`HostBridgeDeps.previaDaAutomacao`, `rodarAutomacao`; `doApp/
 * automacaoNoApp.ts`); aqui só a conversa com o mestre e a entrega aos jogadores: a tela nova pelo broadcast de sempre
 * e as frases do efeito Avisar pelo recado só dele (`playerNote`), a quem tocou ou às donas das fichas na sala. O som do
 * aviso vai às mesmas jogadoras pelos Sons ao vivo (`tocarSom`, o `tocarSomAoVivo` da ponte), uma vez. Os passos com
 * atraso e a esteira chamam a mesma entrega (`aoRodar`) quando rodam.
 */
import type { ToastSink } from '../avisosDaPonte'
import type { HostMapSource, HostResult, HostSession, ToqueDaAutomacao } from '../hostSession'
import type { PedidoDeSomAoVivo, RedeDosSons } from '../ponteDosSons'
import type { ParteDosSons } from '../../lib/sons/biblioteca'
import type { FonteDeSomNaRede } from '../protocol'
import type { EfeitoDoPino } from '../../regras/automacao/doPino'
import type { EcoNaPonte, PedidoDeEco } from './ecoNaPonte'
import type { HostBridgeDeps } from './tiposDaPonte'

/**
 * O som do efeito Avisar, já achado na biblioteca do mestre (`doApp/automacaoNoApp.ts`): só o que soa, a fonte como vai
 * à rede, o volume e a parte da aba Sons (Músicas ou Efeitos sonoros). Nunca o nome nem o id da biblioteca.
 */
export interface SomDoAviso {
  fonte: FonteDeSomNaRede
  volume: number
  parte?: ParteDosSons
}

/**
 * Um aviso do efeito Avisar: a quem tocou, ou às donas destas fichas (as que estão na sala do aviso). A frase vazia não
 * vai (o aviso só com o som); `som` ausente = sem som.
 */
export type AvisoDaAutomacao =
  | { para: 'quemTocou'; frase: string; som?: SomDoAviso }
  | { para: 'fichas'; fichas: readonly string[]; frase: string; som?: SomDoAviso }

/** O som do aviso como vai à mesa: um toque de uma vez (nunca loop), com uma instância nova a cada vez. */
export function pedidoDoSomDoAviso(som: SomDoAviso): PedidoDeSomAoVivo {
  return { instancia: `som-${crypto.randomUUID()}`, fonte: som.fonte, volume: som.volume, loop: false, ...(som.parte === undefined ? {} : { parte: som.parte }) }
}

/** O que uma rodada da lista (a de agora, um passo com atraso, uma volta da esteira) deixa para a sala. */
export interface RodadaDaAutomacao {
  avisos: readonly AvisoDaAutomacao[]
  /** O que a frase do pino novo pediu ao pino: mostrar, dar, guardar (`pinosNaPonte.ts`), com o som da biblioteca já achado. */
  pinos?: readonly { efeito: EfeitoDoPino; som?: SomDoAviso }[]
  /** O ECO DO MECANISMO: o que esta rodada moveu faz barulho. Ausente = sem eco, ou nada mudou no mapa. */
  eco?: PedidoDeEco
}

/** O que o mestre lê antes do Deixar. */
export interface PreviaDaAutomacao {
  /** O acionável como o mestre o chama: "Alavanca B", "a manivela de válvula". */
  nome: string
  /** Quantos efeitos rodam (os de agora e os com atraso). */
  quantas: number
}

/** A lista que rodou. `desfazer` roda a volta inteira e cancela o que tinha atraso e ainda não rodou. */
export interface AutomacaoFeita {
  nome: string
  quantas: number
  desfazer: () => void
}

export interface ContextoDaAutomacaoNaPonte {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  broadcastNow: () => void
  /** O painel Grupo relê a lista: o "Pedindo" mudou. */
  notifyPlayersIfChanged: () => void
  world: () => HostMapSource
  dispatch: (result: HostResult) => Promise<void>
  /** O som do aviso pelos Sons ao vivo da ponte (o mesmo da aba Sons). */
  tocarSom: RedeDosSons['tocarSomAoVivo']
  /** O relógio que a lista mexeu, a quem vê (`cronometroNaPonte.ts`; na Visão de jogador a lista do teste não passa pela store). */
  avisarCronometros: () => void
  ecoDaPonte: EcoNaPonte
}

/** Quanto o aviso "mudou na hora" fica, com o Desfazer (o mesmo do mundo que muda). */
const AVISO_DA_AUTOMACAO_MS = 12_000

const chaveDoToque = (toque: ToqueDaAutomacao) => `${toque.sceneId ?? ''}|${toque.origem.tipo}|${toque.origem.id}`

/** "1 coisa mudou" / "3 coisas mudaram", e no presente para o pedido. */
export const mudaram = (n: number) => (n === 1 ? '1 coisa mudou' : `${n} coisas mudaram`)
export const mudam = (n: number) => (n === 1 ? '1 coisa muda' : `${n} coisas mudam`)

export function criarAutomacaoNaPonte(ctx: ContextoDaAutomacaoNaPonte) {
  const { deps, toastSink, lerSessao, broadcastNow, notifyPlayersIfChanged, world, dispatch, tocarSom, avisarCronometros, ecoDaPonte } = ctx
  /** Os pedidos à espera do mestre, um por acionável: chave → id da linha na caixa. */
  const abertos = new Map<string, string>()

  /** As fichas dos jogadores ficam onde estão: a rotina de um estado trocado não as leva ao posto. */
  const fichasDosJogadores = (): ReadonlySet<string> => new Set((lerSessao()?.listPlayers() ?? []).flatMap((p) => p.tokenIds))

  /** A entrega de cada rodada: a tela nova a todos e cada frase e cada som só a quem o aviso vai. */
  const entregar = (quemTocou: string | null) => (rodada: RodadaDaAutomacao) => {
    const eco = ecoDaPonte.preparar(rodada.eco ?? null)
    broadcastNow()
    eco.soltar()
    avisarCronometros()
    const sessao = lerSessao()
    if (sessao === null) return
    const jogadores = sessao.listPlayers()
    for (const aviso of rodada.avisos) {
      const para = aviso.para === 'quemTocou'
        ? (quemTocou === null ? [] : [quemTocou])
        : jogadores.filter((p) => p.tokenIds.some((id) => aviso.fichas.includes(id))).map((p) => p.playerId)
      if (aviso.frase !== '') for (const playerId of para) void dispatch({ outbound: sessao.playerNote(playerId, aviso.frase, world()).outbound })
      if (aviso.som !== undefined && para.length > 0) tocarSom(pedidoDoSomDoAviso(aviso.som), { tipo: 'escolhidos', playerIds: para })
    }
  }

  const aplicar = (toque: ToqueDaAutomacao, naHora: boolean) => {
    const eco = ecoDaPonte.pedidoDe(toque.origem, toque.sceneId)
    const feita = deps.rodarAutomacao?.(toque, fichasDosJogadores(), entregar(toque.playerId)) ?? null
    if (feita === null) return
    ecoDaPonte.frase({ playerId: toque.playerId }, eco)
    const onde = toque.sceneName === undefined ? '' : ` (${toque.sceneName})`
    const texto = naHora
      ? `${toque.playerName} acionou ${feita.nome}${onde}: ${mudaram(feita.quantas)} na hora.`
      : `Deixado: ${feita.nome}${onde}, da ${toque.playerName}. ${mudaram(feita.quantas)}.`
    const desfazer = () => {
      feita.desfazer()
      broadcastNow()
      toastSink.push('info', `Desfeito: ${feita.nome}, da ${toque.playerName}.`)
    }
    toastSink.push('info', texto, AVISO_DA_AUTOMACAO_MS, { actions: [{ label: 'Desfazer', run: desfazer }] })
  }

  /** O pedido entra e sai do "Pedindo" do Grupo junto com a linha da caixa. */
  const contarNoGrupo = (chave: string, playerId: string | null) => {
    lerSessao()?.pedidoNaCaixa(`automacao|${chave}`, playerId)
    notifyPlayersIfChanged()
  }

  const fechar = (chave: string) => {
    const toastId = abertos.get(chave)
    abertos.delete(chave)
    contarNoGrupo(chave, null)
    if (toastId !== undefined) toastSink.dismiss(toastId)
  }

  /** O toque que a sessão devolveu (`HostResult.automacao`). */
  const pedirAutomacao = (toque: ToqueDaAutomacao) => {
    if (!toque.aprovar) {
      aplicar(toque, true)
      return
    }
    const chave = chaveDoToque(toque)
    if (abertos.has(chave)) return
    const previa = deps.previaDaAutomacao?.(toque) ?? null
    if (previa === null) return
    const onde = toque.sceneName === undefined ? '' : ` em ${toque.sceneName}`
    abertos.set(chave, toastSink.push('instrucao', `${toque.playerName} acionou ${previa.nome}${onde}. Deixar? ${mudam(previa.quantas)}.`, null, {
      actions: [
        { label: 'Deixar', run: () => { fechar(chave); aplicar(toque, false) }, emLote: true },
        { label: 'Recusar', run: () => fechar(chave) },
      ],
      onDismiss: () => fechar(chave),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
      chave: `automacao|${chave}`,
    }))
    contarNoGrupo(chave, toque.playerId)
  }

  return { pedirAutomacao, entregar, fichasDosJogadores }
}
