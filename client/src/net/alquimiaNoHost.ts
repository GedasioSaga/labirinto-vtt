import type { ItemParaDar } from '../lib/items'
import { itemParaDar } from '../lib/itemParaDar'
import type { MinigameAlquimia } from '../minigames/alquimia/tipos'
import { etapasDaMistura, FORMAS_DO_FRASCO, type FormaDoFrasco, type IngredienteNaMesa } from '../regras/alquimia/bancadaLivre'
import type { AlquimiaDoGrupo } from '../regras/alquimia/grupo'
import { anotarNoCaderno, cadernoNaTela } from '../regras/alquimia/livre/caderno'
import { falhaDaMistura, fazDoFrasco, frascoDaMistura, misturar } from '../regras/alquimia/livre/misturar'
import { faltaPara, frascoDoPreparo, mochilaDepoisDoPreparo, NOTA_SEM_JOGAR, purezaDe, qualidadeDe, quantosNaMochila, receitasDaMesa, rendimentoDe, segundosNoMinimo, trocarPorFrasco } from '../regras/alquimia/preparo'
import { RECEITAS, type EtapaDoPreparo, type ReceitaDaAlquimia } from '../regras/alquimia/tabela'
import { JOGOS_DE_CONVITE } from '../regras/convite/vidaDoConvite'
import type { CarriedItem } from '../types/map'
import { criarConviteDoMinijogo } from './conviteDoMinijogo'
import type {
  AlquimiaCadernoMessage,
  AlquimiaFimMessage,
  AlquimiaFrascoMessage,
  AlquimiaHostMessage,
  AlquimiaMesaMessage,
  AlquimiaMotivoDaRecusa,
  AlquimiaPrepararMessage,
  AlquimiaPreparoMessage,
  AlquimiaSairMessage,
} from './protocoloDaAlquimia'

/**
 * MESA DE ALQUIMIA, lado do mestre (docs/design/alquimia/ENCAIXE.md): a bancada aberta de cada jogador, o número do preparo e o
 * que ele vale. Puro e síncrono como a `hostSession`, que o monta, confere a mesa (tipo, visão, distância, pausa, batalha) e
 * encaminha as mensagens.
 *
 * O preparo roda no aparelho dela, e NADA se gasta enquanto isso. No fim, o mestre confere a posse outra vez, calcula a qualidade
 * pelas notas, tira os ingredientes e põe o frasco numa mudança só. O número vale uma vez: o `fim` repetido ouve o mesmo
 * desfecho, sem gastar nem entregar de novo. Largar, cair, recarregar a página e virar borra não gastam nada.
 *
 * NA MESA LIVRE (25/12/2026) o pedido traz a mistura. A página recebe só o número do preparo; o que a mistura faz é contado aqui, no
 * fim, com os números do mestre daquela hora, e sai no frasco. Toda mistura feita vale: a mão que falhou também gasta e entrega (um
 * cheiro), e a página do caderno se abre para o grupo.
 *
 * Cada um tem a sua bancada: duas pessoas na mesma mesa não disputam nada. O mestre não chama nem encerra; desligou a mesa, a
 * próxima ação é recusada.
 */

/** Uma mensagem da alquimia para uma conexão (cabe em `Outbound` da sessão). */
export interface SaidaDaAlquimia {
  clientId: string
  msg: AlquimiaHostMessage
}

export type AlquimiaStatus = 'convidada' | 'preparando' | 'terminou' | 'saiu'

/** O que a sessão confere e passa a cada ação: a mesa como está AGORA no mapa e a mochila da ficha encostada nela. */
export interface MesaNaHora {
  minigame: MinigameAlquimia
  mochila: readonly CarriedItem[]
  /** O frasco como está no Acervo do mestre; `null` = o mestre apagou, e vale o de fábrica. */
  frascoDoMestre(itemId: string): ItemParaDar | null
}

/** O que a ação muda. `mochila` ausente = a ficha fica como está. */
export interface FeitoDaAlquimia {
  outbound: SaidaDaAlquimia[]
  mochila?: CarriedItem[]
  /** MISTURA LIVRE: o caderno do grupo com a página nova. Ausente = nada mudou nele. */
  grupo?: AlquimiaDoGrupo
}

/** O que o MESTRE lê de cada bancada aberta. Nunca vai pela rede. */
export interface AlquimiaAoVivo {
  sessao: string
  pinId: string
  playerId: string
  status: AlquimiaStatus
}

export interface ContextoDaAlquimia {
  /** A conexão do jogador AGORA; `null` = fora do ar ou esquecido. */
  conexaoDe(playerId: string): string | null
  randomId(): string
  /** Em milissegundos. */
  agora(): number
  /** O nome que vai assinado na página do caderno. */
  nomeDe(playerId: string): string
  /** O caderno do grupo e os números do mestre, da campanha aberta. */
  grupo(): AlquimiaDoGrupo | undefined
  /**
   * A imagem do frasco nesta forma e cor (`null` = a cor natural da forma), se já ficou pronta. Pedir também manda desenhar: a
   * sessão não espera desenho nenhum.
   */
  desenhoDoFrasco(forma: FormaDoFrasco, cor: string | null): string | null
}

/** O que está sendo preparado: a receita da mesa, ou o que ela pôs na mesa Livre. */
type OQue = { receita: ReceitaDaAlquimia } | { mistura: IngredienteNaMesa[] }
type Preparo = OQue & { id: string; etapas: readonly EtapaDoPreparo[]; desde: number }

interface Bancada {
  playerId: string
  sessao: string
  pinId: string
  status: AlquimiaStatus
  /** A mesa como ela a abriu: é o que a conexão nova ouve de novo. */
  aberta: AlquimiaMesaMessage
  /** O último clique em "Preparar" que valeu. */
  vez: number
  preparo: Preparo | null
  /** O que saiu do último preparo, para repetir a quem não ouviu. */
  desfecho: AlquimiaFrascoMessage | null
  /** O preparo que ela jogou e deu o último desfecho: se o Lobby recusar a ficha, é ele que se entrega de novo. */
  jogado: Preparo | null
}

export interface AlquimiaNoHost {
  /** "Usar a mesa": a bancada abre só para quem pediu. Quem já tinha outra aberta troca. */
  pedir(pinId: string, minigame: MinigameAlquimia, playerId: string, tokenId: string): SaidaDaAlquimia[]
  /** O pino e a ficha da bancada aberta, para a sessão conferir antes de agir; `null` = mensagem de bancada que não existe mais. */
  abertaDe(playerId: string, sessao: string): { pinId: string; tokenId: string } | null
  preparar(playerId: string, msg: AlquimiaPrepararMessage, mesa: MesaNaHora): FeitoDaAlquimia
  fim(playerId: string, msg: AlquimiaFimMessage, mesa: MesaNaHora): FeitoDaAlquimia
  sair(playerId: string, msg: AlquimiaSairMessage): SaidaDaAlquimia[]
  /** A sessão recusou (longe, batalha, pausa…): o preparo que corria se perde, sem gastar. */
  recusar(playerId: string, motivo: AlquimiaMotivoDaRecusa): SaidaDaAlquimia[]
  /**
   * O Lobby não aceitou a ficha com o frasco: o desfecho não aconteceu, e o preparo repetido não o ouve de novo. O preparo que ela
   * jogou volta a valer com o mesmo número, e o mesmo `fim` o entrega; sem jogo, ela só prepara outra vez.
   */
  naoGravou(playerId: string): SaidaDaAlquimia[]
  /** A conexão do jogador é nova (entrou, voltou, abriu outra aba): a bancada de novo, ou o desfecho que ela não ouviu. */
  entrou(playerId: string): SaidaDaAlquimia[]
  caiu(playerId: string): void
  esquecer(playerId: string): void
  aoVivo(): AlquimiaAoVivo[]
  /** O caderno a quem joga e ainda tem o de antes, na mesa ou longe dela: vai junto de cada difusão. */
  cadernosQueMudaram(jogando: readonly string[]): SaidaDaAlquimia[]
}

/** A vida da bancada anda pela regra do convite: abrir é ser convidada, e o "Preparar" já é o jogo. */
const { acontece } = criarConviteDoMinijogo<AlquimiaStatus>(JOGOS_DE_CONVITE.alquimia, {
  convidada: 'convidada',
  jogando: 'preparando',
  terminou: 'terminou',
  recusou: 'saiu',
  saiu: 'saiu',
})

const falta = (mochila: readonly CarriedItem[], ingredientes: readonly string[]): boolean => ingredientes.some((id) => quantosNaMochila(mochila, id) === 0)

const UM_SEGUNDO_MS = 1000
const NADA: FeitoDaAlquimia = { outbound: [] }

export function criarAlquimiaNoHost(ctx: ContextoDaAlquimia): AlquimiaNoHost {
  /** Uma por jogador: a de agora ou a última. */
  const bancadas = new Map<string, Bancada>()
  /** O caderno que a conexão de cada um já tem. A conexão nova é uma página limpa. */
  const cadernos = new Map<string, { clientId: string | null; grupo: AlquimiaDoGrupo | undefined }>()

  const para = (playerId: string, msg: AlquimiaHostMessage): SaidaDaAlquimia[] => {
    const clientId = ctx.conexaoDe(playerId)
    return clientId === null ? [] : [{ clientId, msg }]
  }

  const recusada = (b: Bancada, motivo: AlquimiaMotivoDaRecusa): SaidaDaAlquimia[] => para(b.playerId, { type: 'alquimia.recusado', pinId: b.pinId, motivo })

  const bancadaDe = (playerId: string, sessao: string): Bancada | null => {
    const b = bancadas.get(playerId)
    return b !== undefined && b.sessao === sessao && b.status !== 'saiu' ? b : null
  }

  /** O preparo de agora acabou sem frasco: ela volta à bancada, e nada foi gasto. */
  const largar = (b: Bancada): void => {
    acontece(b, 'repetir')
    b.preparo = null
  }

  /** A mistura livre feita: gasta, entrega e abre a página. */
  const terminarMistura = (b: Bancada, id: string, mistura: IngredienteNaMesa[], notas: readonly number[], mesa: MesaNaHora): FeitoDaAlquimia => {
    const pureza = purezaDe(notas)
    const qualidade = qualidadeDe(pureza).id
    const antes = ctx.grupo()
    const feito = qualidade === 'borra' ? falhaDaMistura('cheiro', mistura, antes?.ajustes) : misturar(mistura, antes?.ajustes)
    const daMao = qualidade === 'borra' ? 'fraca' : qualidade
    const doDono = RECEITAS.find(({ itemId }) => itemId === feito.itemId)
    const frasco = doDono === undefined
      ? itemParaDar(frascoDaMistura(feito, daMao, ctx.desenhoDoFrasco(feito.forma, feito.cor) ?? ctx.desenhoDoFrasco(feito.forma, null)), [])
      : frascoDoPreparo(doDono, daMao, mesa.frascoDoMestre(doDono.itemId))
    const ingredientes = mistura.map((posta) => posta.id)
    const gasto = trocarPorFrasco(mesa.mochila, ingredientes, frasco, feito.tipo === 'ruim' ? 1 : rendimentoDe(daMao), ctx.randomId())
    if (gasto === null) {
      largar(b)
      return { outbound: recusada(b, falta(mesa.mochila, ingredientes) ? 'falta' : 'cheia') }
    }
    const { grupo, nova } = anotarNoCaderno(antes, feito, ctx.nomeDe(b.playerId), mistura)
    acontece(b, 'terminar')
    b.preparo = null
    b.desfecho = {
      type: 'alquimia.frasco', sessao: b.sessao, preparo: id, qualidade, pureza, frascos: gasto.frascos,
      livre: { nome: frasco.nome, faz: fazDoFrasco(feito, daMao), forma: feito.forma, cor: feito.cor, tipo: feito.tipo, ...(nova ? { nova } : {}) },
    }
    return { outbound: para(b.playerId, b.desfecho), mochila: gasto.mochila, ...(grupo === antes ? {} : { grupo }) }
  }

  /** Deu o frasco (ou borra). O `null` do gasto é a pilha no teto ou o ingrediente que saiu da mochila no meio. */
  const terminar = (b: Bancada, preparo: Preparo, notas: readonly number[], mesa: MesaNaHora): FeitoDaAlquimia => {
    if ('mistura' in preparo) return terminarMistura(b, preparo.id, preparo.mistura, notas, mesa)
    const { receita } = preparo
    const pureza = purezaDe(notas)
    const qualidade = qualidadeDe(pureza).id
    const gasto = qualidade === 'borra' ? null : mochilaDepoisDoPreparo(mesa.mochila, receita, qualidade, mesa.frascoDoMestre(receita.itemId), ctx.randomId())
    if (qualidade !== 'borra' && gasto === null) {
      largar(b)
      return { outbound: recusada(b, faltaPara(mesa.mochila, receita).length > 0 ? 'falta' : 'cheia') }
    }
    acontece(b, 'terminar')
    b.preparo = null
    b.desfecho = { type: 'alquimia.frasco', sessao: b.sessao, preparo: preparo.id, receita: receita.id, qualidade, pureza, frascos: gasto?.frascos ?? 0 }
    return { outbound: para(b.playerId, b.desfecho), ...(gasto === null ? {} : { mochila: gasto.mochila }) }
  }

  const mensagemDoPreparo = (b: Bancada, preparo: Preparo): AlquimiaPreparoMessage => ({
    type: 'alquimia.preparo', sessao: b.sessao, preparo: preparo.id, ...('mistura' in preparo ? { mistura: preparo.mistura } : { receita: preparo.receita.id }),
  })

  /** O que ela pediu, conferido na mesa e na mochila de agora; ou por que não. */
  const oQuePediu = ({ receita: receitaId, mistura }: AlquimiaPrepararMessage, { minigame, mochila }: MesaNaHora): OQue | AlquimiaMotivoDaRecusa => {
    if (mistura !== undefined) return minigame.livre !== true ? 'indisponivel' : falta(mochila, mistura.map(({ id }) => id)) ? 'falta' : { mistura }
    const receita = receitasDaMesa(minigame.receitas).find((candidata) => candidata.id === receitaId)
    return receita === undefined ? 'indisponivel' : faltaPara(mochila, receita).length > 0 ? 'falta' : { receita }
  }

  /** A mesa como a conexão nova a ouve: o caderno é o de agora. */
  const comOCaderno = (b: Bancada): AlquimiaMesaMessage => {
    if (b.aberta.caderno === undefined) return b.aberta
    const grupo = ctx.grupo()
    cadernos.set(b.playerId, { clientId: ctx.conexaoDe(b.playerId), grupo })
    return { ...b.aberta, caderno: cadernoNaTela(grupo) }
  }

  return {
    pedir(pinId, minigame, playerId, tokenId) {
      const sessao = ctx.randomId()
      const aberta: AlquimiaMesaMessage = {
        type: 'alquimia.mesa', sessao, pinId, tokenId,
        npc: minigame.npc, fala: minigame.fala, dificuldade: minigame.dificuldade, jogarOPreparo: minigame.jogarOPreparo,
        ...(minigame.receitas === undefined ? {} : { receitas: [...minigame.receitas] }),
        ...(minigame.livre === true ? { caderno: { paginas: [], faltam: {} } } : {}),
      }
      // A cor natural de cada forma fica pronta antes: é o que vale se a cor desta mistura não der tempo.
      if (minigame.livre === true) for (const forma of FORMAS_DO_FRASCO) ctx.desenhoDoFrasco(forma, null)
      const b: Bancada = { playerId, sessao, pinId, status: 'convidada', aberta, vez: 0, preparo: null, desfecho: null, jogado: null }
      bancadas.set(playerId, b)
      return para(playerId, comOCaderno(b))
    },

    abertaDe(playerId, sessao) {
      const b = bancadaDe(playerId, sessao)
      return b === null ? null : { pinId: b.aberta.pinId, tokenId: b.aberta.tokenId }
    },

    preparar(playerId, msg, mesa) {
      const b = bancadaDe(playerId, msg.sessao)
      if (b === null || msg.vez < b.vez) return NADA
      // O mesmo clique outra vez (dois toques, o Pronto repetido na volta da queda): a mesma resposta, sem outro preparo.
      if (msg.vez === b.vez) {
        if (b.preparo !== null) return { outbound: para(playerId, mensagemDoPreparo(b, b.preparo)) }
        if (b.status === 'terminou') return { outbound: b.desfecho === null ? [] : para(playerId, b.desfecho) }
      }
      const oQue = oQuePediu(msg, mesa)
      if (typeof oQue === 'string') return { outbound: recusada(b, oQue) }
      // "Preparar de novo": do frasco pronto, ou no lugar do preparo que ela largou.
      acontece(b, b.status === 'terminou' ? 'chamar' : 'repetir')
      if (!acontece(b, 'aprontar')) return NADA
      const preparo: Preparo = { ...oQue, id: ctx.randomId(), etapas: 'mistura' in oQue ? etapasDaMistura(oQue.mistura) : oQue.receita.preparo, desde: ctx.agora() }
      b.vez = msg.vez
      b.preparo = preparo
      b.jogado = null
      if (!mesa.minigame.jogarOPreparo) return terminar(b, preparo, preparo.etapas.map(() => NOTA_SEM_JOGAR), mesa)
      if ('mistura' in preparo) {
        const { forma, cor } = misturar(preparo.mistura, ctx.grupo()?.ajustes)
        ctx.desenhoDoFrasco(forma, cor)
      }
      return { outbound: para(playerId, mensagemDoPreparo(b, preparo)) }
    },

    fim(playerId, msg, mesa) {
      const b = bancadaDe(playerId, msg.sessao)
      if (b === null) return NADA
      if (b.desfecho?.preparo === msg.preparo) return { outbound: para(playerId, b.desfecho) }
      const { preparo } = b
      if (preparo === null || preparo.id !== msg.preparo || b.status !== 'preparando') return NADA
      const jogou = (ctx.agora() - preparo.desde) / UM_SEGUNDO_MS
      if (msg.notas.length !== preparo.etapas.length || jogou < segundosNoMinimo({ preparo: preparo.etapas })) {
        largar(b)
        return { outbound: recusada(b, 'cedo') }
      }
      const feito = terminar(b, preparo, msg.notas, mesa)
      b.jogado = feito.mochila === undefined ? null : preparo
      return feito
    },

    sair(playerId, msg) {
      const b = bancadaDe(playerId, msg.sessao)
      if (b !== null) bancadas.delete(playerId)
      return []
    },

    recusar(playerId, motivo) {
      const b = bancadas.get(playerId)
      if (b === undefined) return []
      largar(b)
      return recusada(b, motivo)
    },

    naoGravou(playerId) {
      const b = bancadas.get(playerId)
      if (b === undefined) return []
      b.desfecho = null
      if (b.jogado !== null) {
        acontece(b, 'chamar')
        acontece(b, 'aprontar')
        b.preparo = b.jogado
        b.jogado = null
      }
      return para(playerId, { type: 'alquimia.recusado', pinId: b.pinId, motivo: 'indisponivel', fichaRecusada: true })
    },

    entrou(playerId) {
      // A página dela começou do zero: o caderno que já foi não conta.
      cadernos.delete(playerId)
      const b = bancadas.get(playerId)
      if (b === undefined) return []
      // Outra aba entrou no lugar sem a antiga cair: o preparo era da outra.
      if (acontece(b, 'cair')) b.preparo = null
      if (b.status === 'terminou') return b.desfecho === null ? [] : para(playerId, b.desfecho)
      return para(playerId, { ...comOCaderno(b), volta: true })
    },

    caiu(playerId) {
      const b = bancadas.get(playerId)
      if (b !== undefined && acontece(b, 'cair')) b.preparo = null
    },

    esquecer(playerId) {
      cadernos.delete(playerId)
      bancadas.delete(playerId)
    },

    cadernosQueMudaram(jogando) {
      const grupo = ctx.grupo()
      const atrasados = jogando.filter((playerId) => {
        const clientId = ctx.conexaoDe(playerId), tem = cadernos.get(playerId)
        // Sem página nenhuma, quem ainda não tem caderno não ouve falar dele.
        return clientId !== null && (tem?.clientId === clientId ? tem.grupo !== grupo : (grupo?.paginas.length ?? 0) > 0)
      })
      if (atrasados.length === 0) return []
      const caderno = cadernoNaTela(grupo)
      return atrasados.flatMap((playerId) => {
        cadernos.set(playerId, { clientId: ctx.conexaoDe(playerId), grupo })
        const b = bancadas.get(playerId)
        const naMesa = b?.aberta.caderno !== undefined && b.status !== 'saiu' ? { sessao: b.sessao } : {}
        const msg: AlquimiaCadernoMessage = { type: 'alquimia.caderno', ...naMesa, caderno }
        return para(playerId, msg)
      })
    },

    aoVivo: () => [...bancadas.values()].map(({ sessao, pinId, playerId, status }) => ({ sessao, pinId, playerId, status })),
  }
}
