import type { FerramentaFogo } from '../minigames/fogo/tipos'
import type {
  FogoComecarMessage,
  FogoConviteMessage,
  FogoDaSessaoMessage,
  FogoDesfechoMessage,
  FogoEstadoMessage,
  FogoLotesMessage,
  FogoMotivoDaRecusa,
  FogoMotivoDoFim,
  FogoSairMessage,
} from '../net/protocoloDoFogo'

/**
 * FOGO NA FLORESTA no cliente do jogador: o que chegou do mestre, como estado
 * puro (convite, quem está pronto, o começar, pausa, fim). As entradas dos
 * colegas (10 por segundo) e o `fogo.sair` NÃO entram aqui: vão direto ao
 * jogo pelo canal da conexão (`ouvirFogo`), sem redesenhar a tela inteira.
 */

/** O que vai direto ao jogo, sem passar pelo estado da tela. */
export type FogoParaOJogo = FogoLotesMessage | FogoSairMessage

export interface FogoDoJogador {
  sessao: string
  convite: Omit<FogoConviteMessage, 'type'>
  /** O último `fogo.estado`: a fase e o status e a ferramenta de cada um. Ausente = ainda nenhum. */
  estado?: Omit<FogoEstadoMessage, 'type' | 'sessao'>
  /** A ferramenta que ESTE jogador mandou no Pronto. Fica na volta da conexão com a mesma sessão. */
  pronto?: FerramentaFogo
  /** O "começar": a partida, igual em todos os aparelhos da equipe. */
  comecar?: Omit<FogoComecarMessage, 'type' | 'sessao'>
  pausada: boolean
  /** O `fogo.fim` deste jogador já saiu: nada de entrada nem hash depois dele. */
  fimEnviado: boolean
  encerrada?: FogoMotivoDoFim
  desfecho?: Omit<FogoDesfechoMessage, 'type' | 'sessao'>
}

/**
 * A mensagem do fogo aplicada ao estado. Convite de sessão nova recomeça do
 * zero; o mesmo convite de novo (a volta da conexão) guarda o Pronto, e a
 * página recarregada continua com o que o mestre tem dela. O resto só vale para
 * a sessão que está na tela. Entradas e `sair` não mudam o estado (vão pelo
 * canal): voltam o mesmo objeto.
 */
export function receberFogo(atual: FogoDoJogador | undefined, msg: FogoDaSessaoMessage): FogoDoJogador | undefined {
  if (msg.type === 'fogo.convite') {
    const { type: _type, pronto, ...convite } = msg
    if (atual !== undefined && atual.sessao === msg.sessao) return { ...atual, convite }
    return { sessao: msg.sessao, convite, ...(pronto === undefined ? {} : { pronto }), pausada: false, fimEnviado: false }
  }
  if (atual === undefined || atual.sessao !== msg.sessao) return atual
  switch (msg.type) {
    case 'fogo.estado':
      return { ...atual, estado: { fase: msg.fase, participantes: msg.participantes } }
    case 'fogo.comecar': {
      // Repetido não recomeça: a partida deste aparelho já foi iniciada.
      if (atual.comecar !== undefined) return atual
      const { type: _type, sessao: _sessao, ...comecar } = msg
      return { ...atual, comecar }
    }
    case 'fogo.pausa':
    case 'fogo.retoma': {
      const pausada = msg.type === 'fogo.pausa'
      return atual.comecar === undefined || atual.pausada === pausada ? atual : { ...atual, pausada }
    }
    case 'fogo.encerra':
      return { ...atual, encerrada: msg.motivo }
    case 'fogo.desfecho': {
      const { type: _type, sessao: _sessao, ...desfecho } = msg
      return { ...atual, desfecho }
    }
    case 'fogo.entradas':
    case 'fogo.sair':
      return atual
  }
}

/** Ainda dá para mandar o Pronto: convite aberto, sem começar, sem fim. */
export function fogoAceitaPronto(fogo: FogoDoJogador | undefined): fogo is FogoDoJogador {
  return fogo !== undefined && fogo.comecar === undefined && fogo.encerrada === undefined && fogo.desfecho === undefined && (fogo.estado?.fase ?? 'convite') === 'convite'
}

/**
 * Ainda vale avisar o mestre que este jogador saiu (`fogo.desistir`): nada
 * encerrou o fogo e o fim deste aparelho não saiu (depois dele, o placar
 * mandado é o que vale).
 */
export function fogoAceitaDesistir(fogo: FogoDoJogador | undefined): fogo is FogoDoJogador {
  return fogo !== undefined && fogo.encerrada === undefined && fogo.desfecho === undefined && !fogo.fimEnviado
}

/** Ainda dá para mandar entradas, hash e o fim: a partida começou para ESTE aparelho e nada a encerrou. */
export function fogoEmJogo(fogo: FogoDoJogador | undefined): fogo is FogoDoJogador {
  return fogo !== undefined && fogo.comecar !== undefined && fogo.encerrada === undefined && fogo.desfecho === undefined && !fogo.fimEnviado
}

/** Quanto o aviso da recusa do "Apagar o fogo" fica na tela. */
export const FOGO_RECUSA_AVISO_MS = 4000

/** O aviso curto quando o host não deixou apagar o fogo sozinho (o cartão já fechou). */
export function textoDaRecusaDoFogo(motivo: FogoMotivoDaRecusa): string {
  switch (motivo) {
    case 'longe':
      return 'Chegue mais perto do pino para apagar o fogo.'
    case 'ocupado':
      return 'Já tem um incêndio aceso nesta mesa online. Espere ele acabar.'
    case 'indisponivel':
      return 'Não dá para apagar o fogo aí agora.'
  }
}
