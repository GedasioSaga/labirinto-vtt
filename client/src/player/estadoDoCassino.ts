import type { CassinoFestaMessage, CassinoHostMessage, CassinoMaquinaMessage, CassinoMotivoDaRecusa, ContaNaTela, GiroNaTela } from '../net/protocoloDoCassino'

/**
 * O CASSINO no cliente do jogador: a peça aberta, as fichas dela e a última puxada, como estado puro. A tela encena os rolos em
 * cima disto; a conexão só guarda o resultado em `PlayerState.cassino` e manda o que ela faz.
 */

export interface CassinoDoJogador {
  sessao: string
  /** A peça como o mestre a abriu. */
  convite: Omit<CassinoMaquinaMessage, 'type' | 'conta' | 'vez' | 'ultimo' | 'mudou'>
  /** O mestre chamou, e ela ainda não disse se entra. */
  perguntando: boolean
  /** As fichas dela depois de tudo o que já foi pago. A puxada na tela já está nesta conta. */
  conta: ContaNaTela
  /** Quantos gestos já saíram desta peça: vai com o próximo, e o repetido não vale por dois. */
  vez: number
  /** Um gesto saiu e o mestre ainda não respondeu. */
  esperando: boolean
  giro?: GiroNaTela
  /** `false` = a puxada é de antes de a página abrir: aparece parada, sem rodar de novo. */
  encenar: boolean
  /** O gesto não valeu, com a peça aberta; `id` novo a cada vez. */
  recusa?: { id: number; motivo: MotivoNaTela }
}

/** O que o mestre recusou, ou `perdido`: a conexão caiu antes de o gesto chegar a ele. */
export type MotivoNaTela = CassinoMotivoDaRecusa | 'perdido'

/** Uma máquina que ela vê vai festejar no mapa. */
export type FestaNoMapa = Omit<CassinoFestaMessage, 'type'> & { id: number }

/** Quanto o aviso fica no mapa: a peça que nem abriu, e a que a batalha fechou (a abertura da batalha pode cobrir o começo). */
export const CASSINO_RECUSA_AVISO_MS = 4000
export const CASSINO_BATALHA_AVISO_MS = 9000
/** Sem resposta depois disto, o mesmo gesto sai de novo: pelo número dele, o mestre não cobra duas vezes. */
export const CASSINO_REPETE_MS = 5000
/** Depois do último rolo, quanto a festa fica no mapa. */
export const FESTA_NO_MAPA_MS = 4500

/** Por que não valeu, e o que fazer. Nada foi gasto em nenhum dos casos. */
export function textoDaRecusaDoCassino(motivo: MotivoNaTela): string {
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
    case 'perdido':
      return 'A conexão caiu antes de o pedido chegar ao mestre. Nada foi cobrado: pode tentar de novo.'
    case 'indisponivel':
      return 'O mestre não aceitou agora. Nada foi gasto: tente de novo.'
  }
}

/** A mensagem do cassino aplicada ao estado. O que não é da peça que está na tela é atrasado, e cai. */
export function receberCassino(atual: CassinoDoJogador | undefined, msg: Exclude<CassinoHostMessage, { type: 'cassino.festa' }>): CassinoDoJogador | undefined {
  if (msg.type === 'cassino.maquina') {
    const { type: _type, conta, vez, ultimo, mudou, ...convite } = msg
    if (mudou === true) return atual?.sessao === msg.sessao ? { ...atual, convite, conta } : atual
    const mesma = msg.volta === true && atual?.sessao === msg.sessao ? atual : undefined
    // Caiu com a puxada no ar: o mestre já a pagou, e os rolos param agora. Página nova: o resultado aparece parado.
    const novo = ultimo !== undefined && ultimo.vez !== mesma?.giro?.vez
    const giro = ultimo ?? mesma?.giro
    // Caiu com o pedido no ar e o mestre não o tem: nada foi cobrado, e os rolos param onde estavam.
    const perdido = mesma?.esperando === true && vez < mesma.vez
    return {
      sessao: msg.sessao, convite, conta, vez: Math.max(vez, mesma?.vez ?? 0), esperando: false,
      perguntando: msg.convite === true && mesma?.perguntando !== false,
      encenar: novo ? mesma !== undefined : (mesma?.encenar ?? false),
      ...(giro === undefined ? {} : { giro }),
      ...(perdido ? { recusa: { id: (mesma.recusa?.id ?? 0) + 1, motivo: 'perdido' as const } } : {}),
    }
  }
  if (msg.type === 'cassino.recusado') {
    if (atual?.convite.pinId !== msg.pinId) return atual
    return { ...atual, esperando: false, recusa: { id: (atual.recusa?.id ?? 0) + 1, motivo: msg.motivo } }
  }
  if (atual === undefined || atual.sessao !== msg.sessao) return atual
  const { recusa: _recusa, ...resto } = atual
  // A conta também muda sem ela pedir (a aposta de outra faz o prêmio crescer): só a resposta ao gesto dela traz `vez`.
  if (msg.type === 'cassino.conta') return msg.vez === undefined ? { ...atual, conta: msg.conta } : { ...resto, conta: msg.conta, esperando: atual.esperando && msg.vez < atual.vez }
  // A mesma puxada outra vez (a resposta repetida): já está na tela.
  if (atual.giro?.vez === msg.vez) return { ...resto, esperando: false }
  const { type: _type, sessao: _sessao, conta, ...giro } = msg
  return { ...resto, conta, giro, encenar: true, esperando: false }
}
