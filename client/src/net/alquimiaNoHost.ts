import type { ItemParaDar } from '../lib/items'
import type { MinigameAlquimia } from '../minigames/alquimia/tipos'
import { faltaPara, mochilaDepoisDoPreparo, NOTA_SEM_JOGAR, purezaDe, qualidadeDe, receitasDaMesa, segundosNoMinimo } from '../regras/alquimia/preparo'
import type { ReceitaDaAlquimia } from '../regras/alquimia/tabela'
import { JOGOS_DE_CONVITE } from '../regras/convite/vidaDoConvite'
import type { CarriedItem } from '../types/map'
import { criarConviteDoMinijogo } from './conviteDoMinijogo'
import type {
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
}

interface Bancada {
  playerId: string
  sessao: string
  pinId: string
  status: AlquimiaStatus
  /** A mesa como ela a abriu: é o que a conexão nova ouve de novo. */
  aberta: AlquimiaMesaMessage
  /** O último clique em "Preparar" que valeu. */
  vez: number
  preparo: { id: string; receita: ReceitaDaAlquimia; desde: number } | null
  /** O que saiu do último preparo, para repetir a quem não ouviu. */
  desfecho: AlquimiaFrascoMessage | null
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
  /** A conexão do jogador é nova (entrou, voltou, abriu outra aba): a bancada de novo, ou o desfecho que ela não ouviu. */
  entrou(playerId: string): SaidaDaAlquimia[]
  caiu(playerId: string): void
  esquecer(playerId: string): void
  aoVivo(): AlquimiaAoVivo[]
}

/** A vida da bancada anda pela regra do convite: abrir é ser convidada, e o "Preparar" já é o jogo. */
const { acontece } = criarConviteDoMinijogo<AlquimiaStatus>(JOGOS_DE_CONVITE.alquimia, {
  convidada: 'convidada',
  jogando: 'preparando',
  terminou: 'terminou',
  recusou: 'saiu',
  saiu: 'saiu',
})

const UM_SEGUNDO_MS = 1000
const NADA: FeitoDaAlquimia = { outbound: [] }

export function criarAlquimiaNoHost(ctx: ContextoDaAlquimia): AlquimiaNoHost {
  /** Uma por jogador: a de agora ou a última. */
  const bancadas = new Map<string, Bancada>()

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

  /** Deu o frasco (ou borra). O `null` do gasto é a pilha no teto ou o ingrediente que saiu da mochila no meio. */
  const terminar = (b: Bancada, preparo: NonNullable<Bancada['preparo']>, notas: readonly number[], mesa: MesaNaHora): FeitoDaAlquimia => {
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

  const mensagemDoPreparo = (b: Bancada, preparo: NonNullable<Bancada['preparo']>): AlquimiaPreparoMessage => ({
    type: 'alquimia.preparo', sessao: b.sessao, preparo: preparo.id, receita: preparo.receita.id,
  })

  return {
    pedir(pinId, minigame, playerId, tokenId) {
      const sessao = ctx.randomId()
      const aberta: AlquimiaMesaMessage = {
        type: 'alquimia.mesa', sessao, pinId, tokenId,
        npc: minigame.npc, fala: minigame.fala, dificuldade: minigame.dificuldade, jogarOPreparo: minigame.jogarOPreparo,
        ...(minigame.receitas === undefined ? {} : { receitas: [...minigame.receitas] }),
      }
      bancadas.set(playerId, { playerId, sessao, pinId, status: 'convidada', aberta, vez: 0, preparo: null, desfecho: null })
      return para(playerId, aberta)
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
      const receita = receitasDaMesa(mesa.minigame.receitas).find((candidata) => candidata.id === msg.receita)
      if (receita === undefined) return { outbound: recusada(b, 'indisponivel') }
      if (faltaPara(mesa.mochila, receita).length > 0) return { outbound: recusada(b, 'falta') }
      // "Preparar de novo": do frasco pronto, ou no lugar do preparo que ela largou.
      acontece(b, b.status === 'terminou' ? 'chamar' : 'repetir')
      if (!acontece(b, 'aprontar')) return NADA
      const preparo = { id: ctx.randomId(), receita, desde: ctx.agora() }
      b.vez = msg.vez
      b.preparo = preparo
      if (!mesa.minigame.jogarOPreparo) return terminar(b, preparo, receita.preparo.map(() => NOTA_SEM_JOGAR), mesa)
      return { outbound: para(playerId, mensagemDoPreparo(b, preparo)) }
    },

    fim(playerId, msg, mesa) {
      const b = bancadaDe(playerId, msg.sessao)
      if (b === null) return NADA
      if (b.desfecho?.preparo === msg.preparo) return { outbound: para(playerId, b.desfecho) }
      const { preparo } = b
      if (preparo === null || preparo.id !== msg.preparo || b.status !== 'preparando') return NADA
      const jogou = (ctx.agora() - preparo.desde) / UM_SEGUNDO_MS
      if (msg.notas.length !== preparo.receita.preparo.length || jogou < segundosNoMinimo(preparo.receita)) {
        largar(b)
        return { outbound: recusada(b, 'cedo') }
      }
      return terminar(b, preparo, msg.notas, mesa)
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

    entrou(playerId) {
      const b = bancadas.get(playerId)
      if (b === undefined) return []
      // Outra aba entrou no lugar sem a antiga cair: o preparo era da outra.
      if (acontece(b, 'cair')) b.preparo = null
      if (b.status === 'terminou') return b.desfecho === null ? [] : para(playerId, b.desfecho)
      return para(playerId, { ...b.aberta, volta: true })
    },

    caiu(playerId) {
      const b = bancadas.get(playerId)
      if (b !== undefined && acontece(b, 'cair')) b.preparo = null
    },

    esquecer(playerId) {
      bancadas.delete(playerId)
    },

    aoVivo: () => [...bancadas.values()].map(({ sessao, pinId, playerId, status }) => ({ sessao, pinId, playerId, status })),
  }
}
