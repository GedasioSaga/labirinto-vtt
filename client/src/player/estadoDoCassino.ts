import type { BingoHostMessage } from '../net/protocoloDoBingo'
import type { KenoHostMessage } from '../net/protocoloDoKeno'
import type { PachinkoHostMessage } from '../net/protocoloDoPachinko'
import { bingoNaVolta, receberBingo, semPedidoDeCartelas, temCartelaDeBingo, type BingoDoJogador } from './estadoDoBingo'
import { kenoNaVolta, receberKeno, semPedido, temCartela, type KenoDoJogador } from './estadoDoKeno'
import { jogouPachinko, pachinkoNaVolta, receberPachinko, type PachinkoDoJogador } from './estadoDoPachinko'
import type { CassinoFestaMessage, CassinoHostMessage, CassinoMaquinaMessage, CassinoMotivoDaRecusa, CassinoVoltarMessage, ContaNaTela, GiroNaTela } from '../net/protocoloDoCassino'

/**
 * O CASSINO no cliente do jogador: a peça aberta, as fichas dela e a última puxada, como estado puro. A tela encena os rolos em
 * cima disto; a conexão só guarda o resultado em `PlayerState.cassino` e manda o que ela faz.
 */

export interface CassinoDoJogador {
  sessao: string
  /** A sessão em que esta tela abriu. O mestre que reabre a mesa troca a sessão, e a tela dela continua a mesma. */
  tela?: string
  /** A peça como o mestre a abriu. */
  convite: Omit<CassinoMaquinaMessage, 'type' | 'conta' | 'vez' | 'ultimo' | 'mudou' | 'de'>
  /** O mestre chamou, e ela ainda não disse se entra. */
  perguntando: boolean
  /** As fichas dela depois de tudo o que já foi pago. A puxada na tela já está nesta conta. */
  conta: ContaNaTela
  /** Quantos gestos já saíram desta peça: vai com o próximo, e o repetido não vale por dois. */
  vez: number
  /** Um gesto saiu e o mestre ainda não respondeu. */
  esperando: boolean
  /** O que o último gesto pediu: a tela sabe se há rolos para parar. */
  pedido?: 'giro' | 'fichas'
  giro?: GiroNaTela
  /** `false` = a puxada é de antes de a página abrir: aparece parada, sem rodar de novo. */
  encenar: boolean
  /** O gesto não valeu, com a peça aberta; `id` novo a cada vez. */
  recusa?: RecusaNaTela & { id: number }
  /** Só no painel de keno: a rodada, a cartela dela e o sorteio. */
  keno?: KenoDoJogador
  /** Só no globo de bingo: a rodada como o mestre a mostra. */
  bingo?: BingoDoJogador
  /** Só na máquina de pachinko: a foto da mesa e os trechos que o mestre mandou. */
  pachinko?: PachinkoDoJogador
}

/** `reaberta`: o pedido é de uma mesa de antes, e as fichas na tela já são as de agora. */
export interface RecusaNaTela {
  motivo: MotivoNaTela
  reaberta?: true
}

/**
 * O que o mestre recusou; `perdido`: a conexão caiu antes de o gesto chegar a ele; `semResposta`: ele não disse nada a tempo, e
 * pode ter contado; `reaberta`: a mesa é outra, e o que vale são as fichas que ela trouxe.
 */
export type MotivoNaTela = CassinoMotivoDaRecusa | 'perdido' | 'semResposta' | 'reaberta'

/** Uma máquina que ela vê vai festejar no mapa. */
export type FestaNoMapa = Omit<CassinoFestaMessage, 'type'> & { id: number }

/** Quanto o aviso fica no mapa: a peça que nem abriu, e a que a batalha fechou (a abertura da batalha pode cobrir o começo). */
export const CASSINO_RECUSA_AVISO_MS = 4000
export const CASSINO_BATALHA_AVISO_MS = 9000
/** Sem resposta depois disto, o mesmo gesto sai de novo: pelo número dele, o mestre não cobra duas vezes. */
export const CASSINO_REPETE_MS = 5000
/** E depois disto os rolos param sozinhos e a tela avisa. Uma resposta atrasada ainda vale: eles giram de novo, e param nela. */
export const CASSINO_DESISTE_MS = 12_000

/** A mesa é outra: o último giro pode já estar nas fichas que ela trouxe, então não se diz que nada foi gasto. */
function oQueFazerNaMesaReaberta(motivo: MotivoNaTela): string {
  switch (motivo) {
    case 'longe':
      return 'Chegue mais perto para jogar.'
    case 'batalha':
      return 'Dá para jogar quando a batalha acabar.'
    case 'pausa':
      return 'A cena está em pausa: espere ele retomar.'
    case 'sumiu':
      return 'Esta peça não está mais no mapa: pode sair.'
    default:
      return 'Tente de novo daqui a pouco.'
  }
}

/** Por que não valeu, e o que fazer. Só onde o texto diz é certo que nada foi gasto. */
export function textoDaRecusaDoCassino({ motivo, reaberta }: RecusaNaTela): string {
  if (reaberta === true) return `O mestre reabriu a mesa. Suas fichas estão guardadas. ${oQueFazerNaMesaReaberta(motivo)}`
  switch (motivo) {
    case 'longe':
      return 'Chegue mais perto para jogar. Nada foi gasto.'
    case 'batalha':
      return 'Não dá para jogar no meio da batalha. Nada foi gasto.'
    case 'fichas':
      return 'Faltam fichas para isso.'
    case 'moedas':
      return 'As moedas da bolsa não dão.'
    case 'aposta':
      return 'O mestre mudou a aposta desta máquina. Escolha de novo e gire. Nada foi gasto.'
    case 'pausa':
      return 'O mestre pausou a cena. Espere ele retomar. Nada foi gasto.'
    case 'sumiu':
      return 'O mestre tirou esta peça do mapa. Suas fichas estão guardadas: pode sair.'
    case 'rodada':
      return 'Suas fichas estão em outro jogo que ainda corre. Espere ele acabar.'
    case 'perdido':
      return 'A conexão caiu antes de o pedido chegar ao mestre. Nada foi cobrado: pode tentar de novo.'
    case 'semResposta':
      return 'O mestre não respondeu. Tente de novo: o mesmo pedido nunca é cobrado duas vezes.'
    case 'reaberta':
      return 'O mestre reabriu a mesa. Valem as fichas que estão na tela: pode continuar.'
    case 'indisponivel':
      return 'O mestre não aceitou agora. Nada foi gasto: tente de novo.'
  }
}

const recusada = (atual: CassinoDoJogador, motivo: MotivoNaTela): Pick<CassinoDoJogador, 'esperando' | 'recusa'> => ({ esperando: false, recusa: { id: (atual.recusa?.id ?? 0) + 1, motivo } })

/** O tempo passou sem resposta. O próximo gesto leva o MESMO número: se o mestre já contou este, ele só repete o que respondeu. */
export const pararDeEsperar = (atual: CassinoDoJogador): CassinoDoJogador => ({ ...atual, ...recusada(atual, 'semResposta'), vez: atual.vez - 1 })

/** A peça de novo na tela que já a mostrava: o que dizer do que estava no ar. `null` = nada mudou para ela. */
function oQueHouveNaVolta(mesma: CassinoDoJogador, { sessao, conta, vez }: CassinoMaquinaMessage): MotivoNaTela | null {
  const semResposta = mesma.recusa?.motivo === 'semResposta'
  if (sessao !== mesma.sessao) return mesma.esperando || semResposta || conta.saldo !== mesma.conta.saldo || temCartela(mesma.keno) || temCartelaDeBingo(mesma.bingo) || jogouPachinko(mesma.pachinko) ? 'reaberta' : null
  const pedido = mesma.esperando ? mesma.vez : semResposta ? mesma.vez + 1 : 0
  return vez < pedido ? 'perdido' : null
}

/** "Estou nesta peça": sai quando ela aceita o convite, e outra vez a cada conexão nova. O aceite que a queda comeu chega na volta. */
export const estouNaPeca = ({ sessao, vez, convite: { pinId, tokenId } }: CassinoDoJogador): CassinoVoltarMessage => ({ type: 'cassino.voltar', sessao, vez, pinId, tokenId })

/** O que a rodada esperava do mestre, no keno ou no bingo, deixou de esperar. */
const semPedidos = ({ keno, bingo }: CassinoDoJogador): Pick<CassinoDoJogador, 'keno' | 'bingo'> => ({ ...(keno === undefined ? {} : { keno: semPedido(keno) }), ...(bingo === undefined ? {} : { bingo: semPedidoDeCartelas(bingo) }) })

/** O pedido de cartela ficou sem resposta. Ele nunca leva número: repetido, só troca a cartela de antes. */
export const desistirDaCartela = (atual: CassinoDoJogador): CassinoDoJogador => ({ ...atual, ...recusada(atual, 'semResposta'), esperando: atual.esperando, ...semPedidos(atual) })

/** A mensagem do keno aplicada ao estado. As fichas já são as do fim da rodada: quem espera a última bola é a tela. */
export function receberDoKeno(atual: CassinoDoJogador | undefined, msg: KenoHostMessage, agora: number): CassinoDoJogador | undefined {
  if (atual === undefined || atual.sessao !== msg.sessao) return atual
  const { recusa, ...semRecusa } = atual
  // A cartela que a tela dava por perdida está na mesa, ou já jogou: "o pedido não chegou" deixou de ser verdade.
  const chegou = msg.minha !== undefined && atual.keno?.mesa?.minha === undefined && atual.keno?.sorteio?.rodada !== msg.rodada
  const achada = chegou && (recusa?.motivo === 'semResposta' || recusa?.motivo === 'perdido')
  return { ...(achada ? semRecusa : atual), keno: receberKeno(atual.keno, msg, agora), ...(msg.type === 'keno.sorteio' && msg.conta !== undefined ? { conta: msg.conta } : {}) }
}

/** A foto do bingo aplicada ao estado. As fichas de depois da rodada vêm junto do resultado. */
export function receberDoBingo(atual: CassinoDoJogador | undefined, msg: BingoHostMessage, agora: number): CassinoDoJogador | undefined {
  if (atual === undefined || atual.sessao !== msg.sessao) return atual
  const { recusa, ...semRecusa } = atual
  // A cartela que a tela dava por perdida está na mesa: "o pedido não chegou" deixou de ser verdade.
  const achada = msg.mesa.minhas !== undefined && atual.bingo?.mesa?.minhas === undefined && (recusa?.motivo === 'semResposta' || recusa?.motivo === 'perdido')
  return { ...(achada ? semRecusa : atual), bingo: receberBingo(atual.bingo, msg, agora), ...(msg.conta === undefined ? {} : { conta: msg.conta }) }
}

/** O pachinko aplicado ao estado. As fichas de `conta` são as do mapa do mestre: as que a tela mostra são as da cena, bola a bola. */
export function receberDoPachinko(atual: CassinoDoJogador | undefined, msg: PachinkoHostMessage): CassinoDoJogador | undefined {
  if (atual === undefined || atual.sessao !== msg.sessao) return atual
  const { recusa: _recusa, ...semRecusa } = atual
  // A bola saiu: o que o mestre tinha recusado antes já não vale.
  const saiu = msg.type === 'pachinko.trecho' && msg.forca !== null
  return { ...(saiu ? semRecusa : atual), pachinko: receberPachinko(atual.pachinko, msg), ...(msg.type === 'pachinko.pago' ? { conta: msg.conta } : {}) }
}

/** A mensagem do cassino aplicada ao estado. O que não é da peça que está na tela é atrasado, e cai. */
export function receberCassino(atual: CassinoDoJogador | undefined, msg: Exclude<CassinoHostMessage, { type: 'cassino.festa' }>): CassinoDoJogador | undefined {
  if (msg.type === 'cassino.maquina') {
    const { type: _type, conta, vez, ultimo, mudou, de, ...convite } = msg
    if (mudou === true) return atual?.sessao === msg.sessao ? { ...atual, convite, conta } : atual
    const mesma = msg.volta === true && (atual?.sessao === msg.sessao || (de !== undefined && atual?.sessao === de)) && atual.convite.peca === msg.peca ? atual : undefined
    // Caiu com a puxada no ar: o mestre já a pagou, e os rolos param agora. Página nova: o resultado aparece parado.
    const novo = ultimo !== undefined && ultimo.vez !== mesma?.giro?.vez
    const giro = ultimo ?? mesma?.giro
    // Caiu com o pedido no ar e o mestre não o tem: os rolos param onde estavam, e a tela diz por quê.
    const motivo = mesma === undefined ? null : oQueHouveNaVolta(mesma, msg)
    return {
      sessao: msg.sessao, ...(mesma === undefined ? {} : { tela: mesma.tela ?? mesma.sessao }), convite, conta, vez: Math.max(vez, mesma?.vez ?? 0), esperando: false,
      perguntando: msg.convite === true && mesma?.perguntando !== false,
      encenar: novo ? mesma !== undefined : (mesma?.encenar ?? false),
      ...(giro === undefined ? {} : { giro }),
      ...(msg.peca === 'keno' ? { keno: kenoNaVolta(mesma?.keno, mesma?.sessao === msg.sessao) } : {}),
      ...(msg.peca === 'bingo' ? { bingo: bingoNaVolta(mesma?.bingo, mesma?.sessao === msg.sessao) } : {}),
      ...(msg.peca === 'pachinko' ? { pachinko: pachinkoNaVolta(mesma?.pachinko) } : {}),
      ...(mesma === undefined || motivo === null ? {} : recusada(mesma, motivo)),
    }
  }
  if (msg.type === 'cassino.recusado') {
    if (atual?.convite.pinId !== msg.pinId) return atual
    const { esperando, recusa } = recusada(atual, msg.motivo)
    return { ...atual, esperando, ...semPedidos(atual), ...(msg.conta === undefined ? {} : { conta: msg.conta }), ...(recusa === undefined ? {} : { recusa: { ...recusa, ...(msg.reaberta === true ? { reaberta: true as const } : {}) } }) }
  }
  if (atual === undefined || atual.sessao !== msg.sessao) return atual
  const { recusa: _recusa, ...resto } = atual
  // A conta também muda sem ela pedir (a aposta de outra faz o prêmio crescer): só a resposta ao gesto dela traz `vez`.
  if (msg.type === 'cassino.conta') {
    if (msg.vez === undefined) return { ...atual, conta: msg.conta }
    const respondeu = msg.vez >= atual.vez
    // Ela girou com o número de uma troca de fichas que o mestre já tinha contado: ele repete a troca, e este giro não valeu.
    const semGiro = atual.esperando && respondeu && atual.pedido === 'giro'
    return { ...resto, conta: msg.conta, vez: Math.max(atual.vez, msg.vez), esperando: atual.esperando && !respondeu, ...(semGiro ? recusada(atual, 'indisponivel') : {}) }
  }
  const vez = Math.max(atual.vez, msg.vez)
  // A mesma puxada outra vez (a resposta repetida): já está na tela.
  if (atual.giro?.vez === msg.vez) return { ...resto, vez, esperando: false }
  const { type: _type, sessao: _sessao, conta, ...giro } = msg
  return { ...resto, conta, giro, vez, encenar: true, esperando: false }
}
