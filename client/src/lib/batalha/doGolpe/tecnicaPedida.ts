/**
 * A técnica do pedido: a do cartão (com o que o aliado pagou) e a da arma montada, mais os motivos do
 * Atacar com arma montada e da técnica que divide o dano. Saiu de `golpe.ts` no corte da Fase 3; só a
 * fachada usa daqui.
 */

import type { Personagem, CartaoDaFicha } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { acaoComOverload, armaNaVez, type AcoesDaVez, motivoDaArmaNaVez } from '../acoes'
import type { PedidoDeAcao, CombateDoPersonagem } from '../combate'
import { usoEvoluido } from '../escolhaEEvolucao'
import { type LeituraDoCusto, tecnicaPorId, tecnicasDe, type ArmaDaFicha, balaDaArma } from '../leituraDaFicha'
import { leituraDaTecnica } from '../leituraDaTecnica'
import { golpeDoBonus } from '../bonusDoGolpe'
import { motivoDoTetoDeDano, mecanicaDoCartao } from '../mecanicasAMao'
import { lerTipo } from '../tiposDaHabilidade'
import type { TecnicaPedida, ContextoDoGolpe } from './tipos'
import { bonusDeQuemAge } from './contexto'
import { motivoDoDanoDasPecas } from './pecas'

/** REQUISITOS E (G1 aceito): o custo em SP de quem pede menos o que o aliado paga, nunca abaixo de 0. */
export function comOPagoPeloAliado<T extends { custo: LeituraDoCusto }>(tecnica: T, pago: number): T {
  if (pago <= 0 || tecnica.custo.tipo !== 'valor' || tecnica.custo.recurso !== 'sp') return tecnica
  return { ...tecnica, custo: { ...tecnica.custo, valor: Math.max(0, tecnica.custo.valor - pago) } }
}

/**
 * A técnica do pedido. `evoluidas` (tipos de habilidade F4) = as do combate
 * de quem age: a base evoluída sem link cujo texto diz OVERLOAD vira Overload.
 */
export function tecnicaPedida(personagem: Personagem, sistema: SistemaDeRpg, pedido: Extract<PedidoDeAcao, { tipo: 'habilidade' }>, combate: Pick<CombateDoPersonagem, 'evoluidas' | 'acumuladores'>): TecnicaPedida | null {
  const achada = tecnicaPorId(personagem, sistema, pedido.cartaoId)
  if (achada === null) return null
  const { cartao } = achada
  const todas = tecnicasDe(personagem, sistema)
  // F2 (fatia A): a leitura única. A tela confirma o custo: o número dela vale sobre o da ficha, no recurso que a ficha diz (SP por padrão).
  // L4 (FOR, nº 9b): o custo por fórmula lê o acumulador de quem usa pelo nome.
  const lida = leituraDaTecnica(cartao, { personagem, sistema, evoluidas: combate.evoluidas, todas, custoDaTela: pedido.custo, acumuladores: combate.acumuladores })
  return {
    cartao,
    custo: lida.custo,
    // Conserto das fichas F1 (resposta da May): Overload que não é transformação gasta a Completa.
    acao: acaoComOverload(lida.acaoDaFicha.acao ?? pedido.acao, lida.overload, lida.transformacao),
    tempo: lida.tempo,
    overload: lida.overload,
    transformacao: lida.transformacao,
    tipo: lida.tipo.tipo,
    evoluida: usoEvoluido(cartao, todas, combate.evoluidas),
  }
}

/**
 * Construtor C8: a arma montada como a técnica do golpe (custo, ação, usos e
 * as peças). O Atacar com ela passa pelo mesmo caminho da técnica montada em
 * `lancarGolpe`, e `depoisDaTecnica` conta o uso em `combate.usos[arma.id]`.
 * `null` = arma de texto ou recusada (`podeAgir` já não deixou chegar aqui).
 */
export function tecnicaDaArma(personagem: Personagem, sistema: SistemaDeRpg, arma: ArmaDaFicha): TecnicaPedida | null {
  const lida = armaNaVez(arma, personagem, sistema)
  if (lida.tipo !== 'pecas') return null
  return { cartao: arma, custo: lida.custo, acao: lida.acao, tempo: lida.tempo, overload: false, transformacao: false, tipo: lerTipo(arma).tipo, evoluida: false }
}

/** Construtor C8: por que o Atacar com a arma montada não sai, ou `null`. A tira (`golpesDeAtaque`) mostra o mesmo motivo. */
export function motivoDoAtacarComArmaMontada(ctx: ContextoDoGolpe, pedido: Extract<PedidoDeAcao, { tipo: 'atacar' }>, arma: ArmaDaFicha, combate: CombateDoPersonagem, acoes: AcoesDaVez | null): string | null {
  const { personagem, sistema } = ctx
  if (personagem === null || sistema === null) return 'Ficha sem personagem não usa o efeito da arma'
  const lida = armaNaVez(arma, personagem, sistema)
  if (lida.tipo === 'recusada') return lida.motivo
  if (lida.tipo === 'texto') return null
  const bala = pedido.balaId === undefined ? null : balaDaArma(arma, pedido.balaId)
  const alvosPersonagemIds = pedido.alvos.map((alvo) => ctx.personagemDoToken(alvo.tokenId))
  return (
    motivoDaArmaNaVez(arma, lida, personagem, sistema, combate, acoes) ??
    motivoDoDanoDasPecas(ctx, arma, { personagem, sistema, arma, bala, bonusDaBatalha: bonusDeQuemAge(ctx, golpeDoBonus(null, arma, bala)) }) ??
    // Sem peça de dano (o Boomerang), a recusa diz "acerta um inimigo só", não "dá dano".
    motivoDoTetoDeDano(arma, arma.nome.trim() || 'A arma', alvosPersonagemIds, ctx.aliados ?? new Set<string>(), lida.mecanica.dano !== undefined) ??
    motivoDoDivide(arma, pedido.alvos.length)
  )
}

/** F2 (fatia F, Lua Incandescente): por que os marcados passam do teto da técnica que divide o dano, ou `null`. */
export function motivoDoDivide(cartao: Pick<CartaoDaFicha, 'id' | 'nome' | 'mecanica'>, alvos: number): string | null {
  const teto = mecanicaDoCartao(cartao)?.divide?.teto
  if (teto === undefined || alvos <= teto) return null
  return `${cartao.nome.trim() || 'A técnica'} acerta no máximo ${teto} alvos (o dano é dividido)`
}
