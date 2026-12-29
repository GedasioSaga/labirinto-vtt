import type { LeverPhase } from './playerConnection'

/**
 * O que o jogador lê depois de puxar a alavanca. Nenhum texto diz qual porta
 * ela move nem se abriu ou fechou: a porta pode estar fora da vista dele, e
 * quem a enxerga vê a mudança no próprio mapa.
 */
const LEVER_NOTICE_TEXT: Record<LeverPhase, string> = {
  pulled: 'Você puxou a alavanca',
  far: 'Chegue mais perto da alavanca',
  stuck: 'A alavanca não se move',
  unavailable: 'Não dá para usar isso agora',
}

/**
 * O mesmo aviso no objeto que não é alavanca (`OBJETOS_QUE_MUDAM_O_MUNDO`): a válvula se gira, a roda se empurra. No
 * painel, o texto não diz qual peça dele.
 */
const TEXTO_DO_OBJETO: Readonly<Record<string, Readonly<Record<Exclude<LeverPhase, 'unavailable'>, string>>>> = {
  painelDeAlavancas: { pulled: 'Você puxou uma alavanca do painel', far: 'Chegue mais perto do painel', stuck: 'As alavancas não se movem' },
  manivelaDeValvula: { pulled: 'Você girou a válvula', far: 'Chegue mais perto da válvula', stuck: 'A válvula não gira' },
  painelDeValvulas: { pulled: 'Você girou uma válvula do painel', far: 'Chegue mais perto do painel', stuck: 'As válvulas não giram' },
  quadroDeDisjuntores: { pulled: 'Você virou um disjuntor', far: 'Chegue mais perto do quadro', stuck: 'Os disjuntores não se movem' },
  detonador: { pulled: 'Você apertou o detonador', far: 'Chegue mais perto do detonador', stuck: 'O detonador não desce' },
  rodaDeEmpurrar: { pulled: 'Você empurrou a roda', far: 'Chegue mais perto da roda', stuck: 'A roda não se move' },
}

/** `objeto`: o tipo do objeto acionado; ausente = o pino Alavanca. */
export function leverNoticeText(phase: LeverPhase, objeto?: string): string {
  const doObjeto = objeto === undefined || phase === 'unavailable' ? undefined : TEXTO_DO_OBJETO[objeto]?.[phase]
  return doObjeto ?? LEVER_NOTICE_TEXT[phase]
}
