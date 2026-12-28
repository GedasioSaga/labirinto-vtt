/**
 * O alcance na mira: o grupo de alcance do cartão, o golpe fora das casas, o motivo do alcance e o que
 * a mira desenha para cada ação (`alcanceDaMira`). Saiu de `golpe.ts` no corte da Fase 3; a fachada
 * reexporta os públicos, então importe de lá, como sempre.
 */

import type { CartaoDaFicha, Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import type { PedidoDeAcao } from '../combate'
import { idDoCartaoDoItem } from '../itemNaBatalha'
import type { CartaoComAlcance } from '../alcanceDoCartao'
import type { GrupoDoAlcance } from '../alcance/condicoes'
import { type CorDoAlcance, corDoAlcance } from '../alcance/cor'
import { alcanceDoGolpe, mudancasDoAlcanceDeQuemAge, MOTIVO_FORA_DO_ALCANCE } from '../alcance/doGolpe'
import type { FormaDoAlcance } from '../alcance/forma'
import { MAPA_SEM_PAREDES, foraDasCasas, type GolpeNoAlcance, todosForaDasCasas } from '../alcance/quemEntra'
import { tecnicaPorId } from '../leituraDaFicha'
import { danoDaTecnica } from '../leituraDaTecnica'
import { pegadaDaCasa } from '../area'
import { pecasDoCartao } from '../mecanica/leitura'
import { mecanicaDoCartao } from '../mecanicasAMao'
import { lerTipo } from '../tiposDaHabilidade'
import type { ContextoDoGolpe } from './tipos'
import { armaDoPedido, ctxDoItem } from './contexto'

/** O pedido como a conferência do alcance o lê (Atacar, a técnica e a técnica do item). */
type PedidoNoAlcance = Pick<Extract<PedidoDeAcao, { tipo: 'habilidade' }>, 'alvos' | 'ponto' | 'centroId' | 'direcao' | 'foraDoAlcance' | 'contraDe'>

/** Fase C do alcance: de onde vem o golpe, para as condições que valem só em armas, habilidades ou itens. */
export function grupoDoCartao(cartaoId: string): GrupoDoAlcance {
  return cartaoId.startsWith(idDoCartaoDoItem('')) ? 'itens' : 'habilidades'
}

/** O golpe do pedido como a conta das casas o lê; `null` = sem conta: sem mapa, quem usa fora da grade, ou o cartão sem alcance definido. */
function noAlcanceDoPedido(ctx: ContextoDoGolpe, cartao: CartaoComAlcance, grupo: GrupoDoAlcance, pedido: PedidoNoAlcance): GolpeNoAlcance | null {
  const pegadaDe = ctx.pegadaDoToken
  if (pegadaDe === undefined) return null
  const quemUsa = pegadaDe(ctx.carta.tokenId)
  const alcance = quemUsa === null ? null : alcanceDoGolpe(cartao, grupo, mudancasDoAlcanceDeQuemAge(ctx.turnos.selos, ctx.carta.tokenId, ctx.personagem, ctx.sistema))
  if (quemUsa === null || alcance === null) return null
  const centro = pedido.ponto !== undefined ? pegadaDaCasa(pedido.ponto) : pedido.centroId !== undefined ? pegadaDe(pedido.centroId) : null
  // L7d (p): no ataque de oportunidade, quem fugiu (ou chegou) de perto é alcançado da casa de onde saiu (decisão (b) da
  // L7c): fica fora da conta das casas acesas. Os outros alvos do mesmo golpe seguem conferidos.
  const oportunidade = pedido.contraDe === undefined ? undefined : (ctx.turnos.contras ?? []).find((contra) => contra.golpeId === pedido.contraDe && contra.tokenId === ctx.carta.tokenId)?.oportunidade
  const alvos = pedido.alvos.flatMap((alvo) => {
    if (alvo.tokenId === oportunidade) return []
    const ficha = pegadaDe(alvo.tokenId)
    return ficha === null ? [] : [{ tokenId: alvo.tokenId, ficha }]
  })
  const mapa = ctx.mapaDoAlcance?.() ?? MAPA_SEM_PAREDES
  return { forma: alcance.forma, quemUsa, quemUsaTokenId: ctx.carta.tokenId, direcao: pedido.direcao ?? null, mapa, centro, alvos }
}

/**
 * Fase C do alcance (ALCANCE.md §5): o golpe sai das casas acesas de quem usa (a distância e a
 * parede, com as condições dele)? `null` = sem conta (`noAlcanceDoPedido`).
 */
export function golpeForaDasCasas(ctx: ContextoDoGolpe, cartao: CartaoComAlcance, grupo: GrupoDoAlcance, pedido: PedidoNoAlcance): boolean | null {
  const noAlcance = noAlcanceDoPedido(ctx, cartao, grupo, pedido)
  return noAlcance === null ? null : foraDasCasas(noAlcance) !== null
}

/**
 * B34 (28/12/2026): quem está marcado FORA da área num golpe que saiu com "usar mesmo assim". O golpe não pega lá: nem dano,
 * nem condição, nem reação (a mira diz "fora da explosão" pela mesma conta). No golpe de alvo escolhido ninguém sai:
 * confirmar o alvo longe continua valendo nele (22/11/2026, "Avisa e deixa usar"). Sem mapa: ninguém.
 */
export function foraDaAreaNoPedido(ctx: ContextoDoGolpe, pedido: Extract<PedidoDeAcao, { tipo: 'atacar' | 'habilidade' }>): string[] {
  if (pedido.foraDoAlcance !== true) return []
  const { personagem, sistema } = ctx
  const daFicha = pedido.tipo === 'atacar' ? armaDoPedido(ctx, pedido.armaId) : personagem === null || sistema === null ? null : tecnicaPorId(personagem, sistema, pedido.cartaoId)?.cartao
  const cartao = daFicha ?? null
  if (cartao === null || mecanicaDoCartao(cartao)?.area === undefined) return []
  const noAlcance = noAlcanceDoPedido(ctx, cartao, pedido.tipo === 'atacar' ? 'armas' : grupoDoCartao(pedido.cartaoId), pedido)
  return noAlcance === null ? [] : todosForaDasCasas(noAlcance).alvos
}

/** Fase C do alcance: fora das casas acesas sem a confirmação do "usar mesmo assim" é recusado (a mira abre a confirmação). */
export function motivoDoAlcance(ctx: ContextoDoGolpe, cartao: CartaoComAlcance, grupo: GrupoDoAlcance, pedido: PedidoNoAlcance): string | null {
  if (pedido.foraDoAlcance === true) return null
  return golpeForaDasCasas(ctx, cartao, grupo, pedido) === true ? MOTIVO_FORA_DO_ALCANCE : null
}

/**
 * Fase D do alcance (ALCANCE.md §6): o que a mira aberta usa, como o jogador o manda à mesa. Só o
 * id (da arma, da técnica, da vaga): a forma e a cor quem resolve é o host, pelo cartão dele.
 */
export type AcaoDaMira = { tipo: 'atacar'; armaId: string | null } | { tipo: 'habilidade'; cartaoId: string } | { tipo: 'item'; vagaId: string }

/** A mira como a mesa a vê: a forma que vale agora (com as condições de quem usa), a cor e se as casas de quem usa acendem. */
export interface AlcanceDaMira {
  forma: FormaDoAlcance
  cor: CorDoAlcance
  acendeQuemUsa: boolean
}

/** A técnica ajuda (as casas de quem usa acendem): pelas peças ("em si", "nos aliados") ou, de texto, pelo Tipo Buff, como `tecnicaDeAjuda`. */
export function cartaoDeAjuda(cartao: CartaoDaFicha): boolean {
  const pecas = pecasDoCartao(cartao)
  if (pecas !== null) return pecas.alvo.quem === 'si' || pecas.alvo.quem === 'aliados'
  return lerTipo(cartao).tipo === 'buff'
}

/** A forma, a cor e a ajuda de um cartão de técnica (ou do item virado técnica) na mão de `personagem`. */
function alcanceDoCartaoNaMira(ctx: ContextoDoGolpe, personagem: Personagem, sistema: SistemaDeRpg, cartao: CartaoDaFicha, grupo: GrupoDoAlcance): AlcanceDaMira | null {
  const alcance = alcanceDoGolpe(cartao, grupo, mudancasDoAlcanceDeQuemAge(ctx.turnos.selos, ctx.carta.tokenId, ctx.personagem, ctx.sistema))
  if (alcance === null) return null
  const cor = corDoAlcance({ tipo: 'cartao', dano: danoDaTecnica(cartao, { personagem, sistema, arma: null }) })
  return { forma: alcance.forma, cor, acendeQuemUsa: cartaoDeAjuda(cartao) }
}

/**
 * Fase D do alcance: a mira de quem age como as outras telas a desenham, pelo cartão DESTA ficha (o
 * pedido nunca traz a forma). A mesma leitura do `podeAgir` (`alcanceDoGolpe` com as condições de
 * quem usa); `null` = nada acende (sem alcance definido, a Mão nua, ação que a ficha não tem).
 */
export function alcanceDaMira(ctx: ContextoDoGolpe, acao: AcaoDaMira): AlcanceDaMira | null {
  const { personagem, sistema } = ctx
  switch (acao.tipo) {
    case 'atacar': {
      const arma = armaDoPedido(ctx, acao.armaId)
      // A Mão nua não acende na mira de quem usa (`dadosDoMenu`): na mesa também não.
      if (arma === null || arma === undefined) return null
      const alcance = alcanceDoGolpe(arma, 'armas', mudancasDoAlcanceDeQuemAge(ctx.turnos.selos, ctx.carta.tokenId, ctx.personagem, ctx.sistema))
      return alcance === null ? null : { forma: alcance.forma, cor: corDoAlcance({ tipo: 'atacar' }), acendeQuemUsa: false }
    }
    case 'habilidade': {
      if (personagem === null || sistema === null) return null
      const tecnica = tecnicaPorId(personagem, sistema, acao.cartaoId)
      return tecnica === null ? null : alcanceDoCartaoNaMira(ctx, personagem, sistema, tecnica.cartao, grupoDoCartao(tecnica.cartao.id))
    }
    case 'item': {
      const uso = ctxDoItem(ctx, { tipo: 'item', vagaId: acao.vagaId, alvos: [] })
      if (typeof uso === 'string' || sistema === null) return null
      return alcanceDoCartaoNaMira(uso.ctx, uso.uso.quemUsa, sistema, uso.uso.cartao, 'itens')
    }
  }
}
