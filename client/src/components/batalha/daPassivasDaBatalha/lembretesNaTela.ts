import type { LembreteDaPassiva, SeloDaBatalha } from '../../../lib/batalha/combate'
import { ehLembreteDoSangramento, porVezDoLembrete } from '../../../lib/batalha/condicoes'
import { aplicarPassaPeloEscudo, ehLembreteDaSaida, ehSaidaSemOSelo, motivoDaEscolha, saidasPagandoDe, type RecursosDeQuemTenta, type SaidaPagando } from '../../../lib/batalha/condicoesNaVez'
import { ehLembreteDoCustoDaForma, type CustoDaFormaNaTela } from '../../../lib/batalha/custoPorTurno'
import { ehLembreteDaPreparacao } from '../../../lib/batalha/preparacao'
import type { PassivaNaTira } from '../../../lib/batalha/passivas'
import { numeroDoRecurso } from '../../../lib/batalha/recursosDaBatalha'
import type { SaidaParaJogador } from '../../../lib/batalha/vistaDoJogador'
import type { Personagem } from '../../../lib/personagem'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import type { AlvoDaPassiva } from './tipos'

/**
 * OS LEMBRETES NA TELA (corte da Fase 3 de `PassivasDaBatalha.tsx`): junta os lembretes de um dono com as passivas, os
 * custos das formas e as regras da mesa (Sangramento, Preparação, Tentar sair), na forma que a faixa desenha. Contas
 * puras, sem React; o mestre, o jogador e o host (nos testes) leem daqui pela fachada.
 */

export interface LembreteDaPassivaNaTela {
  lembrete: LembreteDaPassiva
  passiva: PassivaNaTira
  /** Os alvos do ponto de vista do dono (para o oponente da passiva). */
  alvos: readonly AlvoDaPassiva[]
  /** "May": o nome do dono, quando a tela mostra lembretes de mais de uma ficha. */
  quem?: string
}

/** Conserto das fichas F1 (P6): o lembrete do custo por turno de uma forma ligada. */
export interface LembreteDoCustoNaTela {
  lembrete: LembreteDaPassiva
  custo: CustoDaFormaNaTela
  quem?: string
}

/** Conserto das fichas F1 (S4): o lembrete de uma regra da mesa (Sangramento, Preparação para a Batalha). */
export interface LembreteDaRegraNaTela {
  lembrete: LembreteDaPassiva
  /** Rework das condições (D8, E5): "saida" = o "Tentar sair" de um selo, na vez de quem o tem. */
  regra: 'sangramento' | 'preparacao' | 'saida'
  quem?: string
  /** F2 (fatia A): o selo que tira por vez (Sangrando 10, Queimando N), com o nome e quanto tira. Ausente = Sangrando, 10. */
  porVez?: { nome: string; dano: number }
  /** E5: o Aplicar passa pelo Escudo (a vida da condição sem "direto"); ausente = a tela não recebeu os selos. */
  peloEscudo?: boolean
  /** E5: o selo do "Tentar sair" e a saída dele (pagar e/ou teste). Ausente = a tela não recebeu os selos (o texto fica geral). */
  saida?: { nome: string; saida: SaidaPagando }
  /** Bug do dono (30/11/2026): na saída "pagar OU teste", por que o "Pagar" fica apagado ("Sem 25 SP para pagar"). Ausente = paga (ou a tela não sabe). */
  semComoPagar?: string
}

/** Bug do dono (30/11/2026): o SP e a vida de agora do dono do lembrete, para o "Pagar" da saída "ou" (`lembretesNaTela`). */
export function recursosParaSair(personagem: Personagem | null | undefined, sistema: SistemaDeRpg | null): RecursosDeQuemTenta | undefined {
  if (personagem === null || personagem === undefined || sistema === null) return undefined
  return { sp: numeroDoRecurso(personagem, sistema, 'sp'), vida: numeroDoRecurso(personagem, sistema, 'hp') }
}

export type LembreteNaTela = LembreteDaPassivaNaTela | LembreteDoCustoNaTela | LembreteDaRegraNaTela

/** S4: o lembrete do Sangramento ou da Preparação na tela; `null` = é de passiva ou de forma. */
export function lembreteDaRegraNaTela(lembrete: LembreteDaPassiva, quem?: string, selos?: readonly SeloDaBatalha[], saidas?: readonly SaidaParaJogador[], recursos?: RecursosDeQuemTenta): LembreteDaRegraNaTela | null {
  const regra = ehLembreteDoSangramento(lembrete) ? 'sangramento' : ehLembreteDaPreparacao(lembrete) ? 'preparacao' : ehLembreteDaSaida(lembrete) ? 'saida' : null
  if (regra === null) return null
  const item: LembreteDaRegraNaTela = quem === undefined ? { lembrete, regra } : { lembrete, regra, quem }
  // F2 (fatia A): o nome e quanto tira vêm do selo (o `cartaoId` do lembrete é o id dele) ou, se ele já saiu no fim da vez, do próprio lembrete; é o mesmo que o Aplicar tira.
  if (regra === 'sangramento') item.porVez = porVezDoLembrete(lembrete, selos)
  // E5: a vida da condição sem "direto" (Queimando, Envenenado) passa pelo Escudo; só se sabe com os selos.
  if (regra === 'sangramento' && selos !== undefined) item.peloEscudo = aplicarPassaPeloEscudo(selos.find((candidato) => candidato.id === lembrete.cartaoId))
  // E5: o selo do "Tentar sair" (o `cartaoId` também é o id dele) e a 1ª saída pagando, a mesma que o host usa.
  const selo = regra === 'saida' ? selos?.find((candidato) => candidato.id === lembrete.cartaoId) : undefined
  const saida = selo === undefined ? undefined : saidasPagandoDe(selo)[0]
  if (selo !== undefined && saida !== undefined) item.saida = { nome: selo.nome, saida }
  // E9: a tela do jogador não tem os selos com a regra; o recorte do dono traz o nome e a mesma saída (`SaidaParaJogador`).
  const doRecorte = regra === 'saida' && item.saida === undefined ? saidas?.find((candidata) => candidata.seloId === lembrete.cartaoId) : undefined
  if (doRecorte !== undefined) item.saida = { nome: doRecorte.nome, saida: doRecorte.saida }
  // Bug do dono (30/11/2026): na "pagar OU teste" o "Pagar" sem o recurso aparece apagado, com o motivo (o host recusa igual).
  if (item.saida !== undefined && item.saida.saida.como === 'ou' && recursos !== undefined) {
    const motivo = motivoDaEscolha(item.saida.saida, 'pagar', recursos)
    if (motivo !== null) item.semComoPagar = motivo
  }
  return item
}

/**
 * Junta os lembretes de um dono com as passivas dele (lembrete de passiva que
 * sumiu da ficha fica de fora). `custos` (P6) = as formas ligadas com custo
 * por turno (`custosDasFormasNaTela`): o lembrete do custo de cada uma.
 */
export function lembretesNaTela(
  lembretes: readonly LembreteDaPassiva[] | undefined,
  passivas: readonly PassivaNaTira[],
  alvos: readonly AlvoDaPassiva[],
  quem?: string,
  custos?: readonly CustoDaFormaNaTela[],
  /** E5: os selos da cena, para o "Tentar sair" dizer qual selo e como sai. Ausente = o texto geral. */
  selos?: readonly SeloDaBatalha[],
  /** E9: na tela do jogador, o selo e a saída de cada "Tentar sair" dele (`CombateParaJogador.saidas`), no lugar dos selos. */
  saidas?: readonly SaidaParaJogador[],
  /** Bug do dono (30/11/2026): o SP e a vida do dono agora, para o "Pagar" da saída "ou" apagar sem o recurso. Ausente = não apaga. */
  recursos?: RecursosDeQuemTenta,
): LembreteNaTela[] {
  const itens: LembreteNaTela[] = []
  for (const lembrete of lembretes ?? []) {
    // Bug da 0.6.20 (print AGR-01): o "Tentar sair" do selo que já saiu some da faixa (o Desfazer que o devolve o traz).
    if (selos !== undefined && ehSaidaSemOSelo(lembrete, selos)) continue
    const daRegra = lembreteDaRegraNaTela(lembrete, quem, selos, saidas, recursos)
    if (daRegra !== null) {
      itens.push(daRegra)
      continue
    }
    if (ehLembreteDoCustoDaForma(lembrete)) {
      const custo = custos?.find((candidato) => candidato.cartaoId === lembrete.cartaoId)
      if (custo !== undefined) itens.push(quem === undefined ? { lembrete, custo } : { lembrete, custo, quem })
      continue
    }
    const passiva = passivas.find((candidata) => candidata.cartao.id === lembrete.cartaoId)
    if (passiva === undefined) continue
    itens.push(quem === undefined ? { lembrete, passiva, alvos } : { lembrete, passiva, alvos, quem })
  }
  return itens
}
