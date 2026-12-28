/**
 * A CASA PELA TELA DELA (28/12/2026): o salto, o "anda até a casa" e a troca de lugar que a tela da jogadora mostra livres, mas que não a
 * tirariam do lugar por algo fora da tela dela, não saem: nada é gasto, e a frase é uma só, seja o que for. O que ela vê segue a regra de
 * sempre: o golpe sai e a linha diz que não chegou. O "pelo chão" que anda parte do caminho também sai.
 */
import { distanciaEmCasas } from '../../../lib/batalha/area'
import type { PedidoDeAcao } from '../../../lib/batalha/combate'
import { tecnicaDaArma } from '../../../lib/batalha/doGolpe/tecnicaPedida'
import { armaDoPedido, ctxDoItem } from '../../../lib/batalha/doGolpe/contexto'
import type { ContextoDoGolpe } from '../../../lib/batalha/golpe'
import { tecnicaPorId } from '../../../lib/batalha/leituraDaFicha'
import { cartaoMontado } from '../../../lib/batalha/mecanica/leitura'
import { moverDoGolpe } from '../../../lib/batalha/mecanicasAMao'
import type { MesaDaBatalha } from '../../../lib/batalha/mesa'
import type { TelaDoPedido } from '../../../lib/batalha/ponte'
import type { ResultadoDoPortao } from '../../../lib/batalha/requisitos/portao'
import { casasDaMuralha } from '../../../lib/batalha/zona'
import type { CartaoDaFicha } from '../../../lib/personagem'

export const MOTIVO_DA_CASA = 'Não dá para chegar lá agora. Nada foi gasto.'

/** O cartão montado que o pedido lança (a técnica, ou a arma com peças); `null` = o golpe não leva ninguém a lugar nenhum. */
function cartaoQueMove(ctx: ContextoDoGolpe, pedido: PedidoDeAcao): CartaoDaFicha | null {
  const { personagem, sistema } = ctx
  if (personagem === null || sistema === null) return null
  if (pedido.tipo === 'habilidade') {
    const cartao = tecnicaPorId(personagem, sistema, pedido.cartaoId)?.cartao
    return cartao !== undefined && cartaoMontado(cartao) ? cartao : null
  }
  const arma = pedido.tipo === 'atacar' ? (armaDoPedido(ctx, pedido.armaId) ?? null) : null
  return arma !== null && cartaoMontado(arma) ? (tecnicaDaArma(personagem, sistema, arma)?.cartao ?? null) : null
}

/** Por que o pedido da jogadora não sai por causa da casa; `null` = sai. Sem `tela` (o mestre, o NPC dele) ou sem mapa, nunca segura. */
export function motivoDaCasaDela(mesa: MesaDaBatalha, sceneKey: string, daCarta: ContextoDoGolpe, pedidoDeQuemAge: PedidoDeAcao, tela: TelaDoPedido | undefined): string | null {
  if (tela === undefined || mesa.soNaTelaDela === undefined || mesa.posicaoDoToken === undefined) return null
  const doItem = pedidoDeQuemAge.tipo === 'item' ? ctxDoItem(daCarta, pedidoDeQuemAge) : null
  if (typeof doItem === 'string') return null
  const ctx = doItem?.ctx ?? daCarta
  const pedido = doItem?.uso.pedido ?? pedidoDeQuemAge
  const cartao = cartaoQueMove(ctx, pedido)
  const mover = cartao === null ? undefined : moverDoGolpe(cartao, pedido.tipo === 'habilidade' ? pedido.respostas : undefined)
  if (mover === undefined) return null
  const quemUsa = ctx.carta.tokenId
  const deQuemUsa = mesa.posicaoDoToken(sceneKey, quemUsa)?.casa ?? null
  if (deQuemUsa === null) return null
  const { casas } = mover
  const muralha = casasDaMuralha(ctx.turnos.zonas)
  if (mover.ate === 'casa') {
    const ponto = pedido.tipo === 'habilidade' ? pedido.ponto : undefined
    if (ponto === undefined || distanciaEmCasas(deQuemUsa, ponto) > casas) return null
    return mesa.soNaTelaDela(sceneKey, quemUsa, { de: ponto, rumo: mover.pelo === 'chao' ? 'ate' : 'salto', casas, muralha }, tela) ? MOTIVO_DA_CASA : null
  }
  const alvo = mover.ate === 'troca' && (pedido.tipo === 'habilidade' || pedido.tipo === 'atacar') ? pedido.alvos[0]?.tokenId : undefined
  if (alvo === undefined) return null
  // A troca são dois saltos: o dela para a casa do alvo, e o dele para a casa que ela deixou.
  const [ida, volta] = [{ de: alvo, rumo: 'salto', casas, muralha }, { de: deQuemUsa, rumo: 'salto', casas, muralha }] as const
  return mesa.soNaTelaDela(sceneKey, quemUsa, ida, tela) || mesa.soNaTelaDela(sceneKey, alvo, volta, tela, quemUsa) ? MOTIVO_DA_CASA : null
}

/**
 * A tela de uma jogadora com o mapa de `tokenId` guardado, para quando a ficha que mede não está nela: o pedido que espera a ajuda (ela
 * pode ter saído da mesa) e o invocado longe da vista. O mapa do mestre faria o golpe não sair por uma parede que ela não vê; sem mapa
 * nenhum, a área pegaria quem está atrás da que ela vê.
 */
export function comATelaDaHora(tela: TelaDoPedido, tokenId: string): TelaDoPedido {
  const daHora = tela.mapaDoAlcance(tokenId)
  return { ...tela, mapaDoAlcance: (id) => tela.mapaDoAlcance(id) ?? daHora }
}

/** O portão só espera o dado, o sim do aliado ou o do mestre: o resto do pedido ainda pode valer. */
export const soFaltaResposta = ({ tipo }: ResultadoDoPortao): boolean => tipo === 'teste' || tipo === 'perguntaAoAliado' || tipo === 'perguntaAoMestre'
