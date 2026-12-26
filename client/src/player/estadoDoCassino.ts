import type { CassinoFestaMessage, CassinoHostMessage, CassinoMaquinaMessage, CassinoMotivoDaRecusa, ContaNaTela, GiroNaTela } from '../net/protocoloDoCassino'

/**
 * O CASSINO no cliente do jogador: a peça aberta, as fichas dela e a última puxada, como estado puro. A tela encena os rolos em
 * cima disto; a conexão só guarda o resultado em `PlayerState.cassino` e manda o que ela faz.
 */

export interface CassinoDoJogador {
  sessao: string
  /** A peça como o mestre a abriu. */
  convite: Omit<CassinoMaquinaMessage, 'type' | 'conta' | 'vez' | 'ultimo'>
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
  /** O mestre recusou com a peça aberta; `id` novo a cada recusa. */
  recusa?: { id: number; motivo: CassinoMotivoDaRecusa }
}

/** Uma máquina que ela vê vai festejar no mapa. */
export type FestaNoMapa = Omit<CassinoFestaMessage, 'type'> & { id: number }

/** Quanto o aviso da recusa fica na tela, quando a peça nem abriu. */
export const CASSINO_RECUSA_AVISO_MS = 4000
/** Depois do último rolo, quanto a festa fica no mapa. */
export const FESTA_NO_MAPA_MS = 4500

/** O que o mestre recusou. Nada foi gasto em nenhum dos casos. */
export function textoDaRecusaDoCassino(motivo: CassinoMotivoDaRecusa): string {
  switch (motivo) {
    case 'longe':
      return 'Chegue mais perto para jogar. Nada foi gasto.'
    case 'batalha':
      return 'Não dá para jogar no meio da batalha. Nada foi gasto.'
    case 'fichas':
      return 'Faltam fichas para isso.'
    case 'moedas':
      return 'As moedas da bolsa não dão.'
    case 'indisponivel':
      return 'Não dá para usar isto agora. Nada foi gasto.'
  }
}

/** A mensagem do cassino aplicada ao estado. O que não é da peça que está na tela é atrasado, e cai. */
export function receberCassino(atual: CassinoDoJogador | undefined, msg: Exclude<CassinoHostMessage, { type: 'cassino.festa' }>): CassinoDoJogador | undefined {
  if (msg.type === 'cassino.maquina') {
    const { type: _type, conta, vez, ultimo, ...convite } = msg
    const mesma = msg.volta === true && atual?.sessao === msg.sessao ? atual : undefined
    // Caiu com a puxada no ar: o mestre já a pagou, e os rolos param agora. Página nova: o resultado aparece parado.
    const novo = ultimo !== undefined && ultimo.vez !== mesma?.giro?.vez
    const giro = ultimo ?? mesma?.giro
    return {
      sessao: msg.sessao, convite, conta, vez: Math.max(vez, mesma?.vez ?? 0), esperando: false,
      perguntando: msg.convite === true && mesma?.perguntando !== false,
      encenar: novo ? mesma !== undefined : (mesma?.encenar ?? false),
      ...(giro === undefined ? {} : { giro }),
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
