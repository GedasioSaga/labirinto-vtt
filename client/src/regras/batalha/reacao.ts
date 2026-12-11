/**
 * REAÇÃO COM TÉCNICA: O QUE A CAIXA OFERECE E O QUE O HOST ACEITA (Fase 2, item 6 da arrumação:
 * docs/planos/arrumacao-2026-12/FASE-2-MAPA.md §6). Uma regra só:
 * - a caixa REAÇÃO do jogador monta as técnicas de quem reage, o alvo ou quem rebate de perto (`por`), por
 *   `tecnicasDaReacao`;
 * - o portão do host (`portaDaReacaoComTecnica`, stores/batalha/golpe.ts) recusa por quem reage com as mesmas leituras
 *   (`motivoDeQuemReage`, `saidasTiradasDeQuemReage`).
 * O que depende do pedido (o custo que a tela confirma, a saída escolhida) o host confere em `motivoDaReacaoComTecnica`.
 *
 * Puro: sem React, Pixi, Tauri, rede nem store.
 */

import type { CombateDoPersonagem, SaidaDaReacao } from '../../lib/batalha/combate'
import { motivoDoBloqueioNosSelos, naoReageDosSelos, saidasTiradas, type SeloComARegra } from '../../lib/batalha/condicoes'
import { reacoesDoJogador, reacoesParaOAlvo, reacoesPorPerto, reacoesSemAsSaidasTiradas, type AlvoQueReage, type ReacaoComTecnica } from '../../lib/batalha/reacaoComTecnica'
import type { ContextoDosRequisitos } from '../../lib/batalha/requisitos/contexto'
import { motivoDoPortao, portaoDosRequisitos } from '../../lib/batalha/requisitos/portao'
import type { AutorDaAcao } from '../../lib/batalha/turnos'
import type { CartaoDaFicha, Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'

/**
 * Por que quem reage não usa técnica nenhuma agora, pelos selos DELE: o "Não pode reagir" (Atordoado, Paralisado) e
 * depois o "Não pode usar técnica" (Silenciado), na ordem do host. `null` = pode.
 */
export function motivoDeQuemReage(selosDeQuemReage: readonly SeloComARegra[] | undefined): string | null {
  return naoReageDosSelos(selosDeQuemReage) ?? motivoDoBloqueioNosSelos(selosDeQuemReage, 'naoTecnica')
}

/** As saídas que quem reage não dá agora: as que os selos dele tiram (Aéreo, a criada "Não desvia") e as que quem atacou tira (a raça). */
export function saidasTiradasDeQuemReage(selosDeQuemReage: readonly SeloComARegra[] | undefined, peloAtacante: readonly SaidaDaReacao[]): SaidaDaReacao[] {
  return [...new Set([...saidasTiradas(selosDeQuemReage), ...peloAtacante])]
}

/** Uma técnica de reação como a caixa a lê. */
interface TecnicaNaCaixa {
  cartao: CartaoDaFicha
  motivo: string | null
}

/**
 * Rework das condições (D10, PENDENCIAS nº 12): com o bloqueio de quem reage, cada técnica fica cinza com o motivo, o
 * MESMO texto do host que recusa. `motivo` nulo = a lista como veio. A técnica já apagada fica com o motivo dela.
 */
export function reacoesComOBloqueio<T extends TecnicaNaCaixa>(reacoes: readonly T[], motivo: string | null): T[] {
  if (motivo === null) return [...reacoes]
  return reacoes.map((reacao) => (reacao.motivo !== null ? reacao : { ...reacao, motivo }))
}

/**
 * REQUISITOS G: a técnica de reação cujo requisito não vale fica cinza com o motivo, pelo MESMO portão do host na reação
 * (`naReacao`; sem respostas e sem forçar: o que pergunta, espera alguém ou rola não dá na reação). `ctx` ausente = a
 * lista como veio.
 */
export function reacoesComOsRequisitos<T extends TecnicaNaCaixa>(reacoes: readonly T[], ctx: ContextoDosRequisitos | undefined): T[] {
  if (ctx === undefined) return [...reacoes]
  const naReacao: ContextoDosRequisitos = { ...ctx, naReacao: true }
  return reacoes.map((reacao) => {
    if (reacao.motivo !== null || reacao.cartao.requisitos === undefined) return reacao
    const motivo = motivoDoPortao(portaoDosRequisitos(reacao.cartao.requisitos, 'usar', naReacao, {}, false))
    return motivo === null ? reacao : { ...reacao, motivo }
  })
}

/** Quem reage na caixa: o alvo do golpe, ou quem rebate de perto no lugar dele (o Aplauso). */
export interface QuemReageNaCaixa {
  /** O alvo como o golpe o tem, ou como o recorte o traz (o jogador só recebe alvo que reage). */
  alvo: AlvoQueReage
  personagem: Personagem
  sistema: SistemaDeRpg
  combate: CombateDoPersonagem | undefined
  /** O golpe é Overload: só a técnica Overload defende. */
  overload: boolean
  /** O golpe é Surpresa: só a técnica que vale contra ela defende. */
  surpresa: boolean
  /** Rebate de perto no lugar do alvo: só a técnica que rebate, e só rebatendo. */
  dePerto: boolean
  /** Quem pede: o jogador não usa a técnica que só o mestre usa. */
  quemPede: AutorDaAcao['tipo']
  /** Os selos de quem reage, com a regra de cada um (na tela do jogador, a carta dele com a regra da criada). */
  selos: readonly SeloComARegra[] | undefined
  /** As saídas que quem atacou tira (a raça que não deixa desviar). */
  tiradasPeloAtacante: readonly SaidaDaReacao[]
  /** O retrato dos requisitos de quem reage; ausente = sem conferir requisito. */
  requisitos: ContextoDosRequisitos | undefined
}

/**
 * As técnicas de reação que a caixa oferece a quem reage, cada uma acesa ou cinza com o motivo do host: contra Overload
 * e Surpresa, a que só o mestre usa (ao jogador), os requisitos na reação, as saídas tiradas (a técnica que fica sem
 * nenhuma apaga) e o "Não pode reagir" e o "Não pode usar técnica" de quem reage. O alvo e quem rebate de perto passam
 * pelas mesmas conferências.
 */
export function tecnicasDaReacao(quem: QuemReageNaCaixa): ReacaoComTecnica[] {
  const { alvo, personagem, sistema, combate } = quem
  const daFicha = quem.dePerto ? reacoesPorPerto(alvo, personagem, sistema, combate, quem.surpresa) : reacoesParaOAlvo(alvo, personagem, sistema, combate, quem.overload, quem.surpresa)
  const vistas = quem.quemPede === 'jogador' ? reacoesDoJogador(daFicha) : daFicha
  const comOsRequisitos = reacoesComOsRequisitos(vistas, quem.requisitos)
  const semAsTiradas = reacoesSemAsSaidasTiradas(comOsRequisitos, saidasTiradasDeQuemReage(quem.selos, quem.tiradasPeloAtacante))
  return reacoesComOBloqueio(semAsTiradas, motivoDeQuemReage(quem.selos))
}
