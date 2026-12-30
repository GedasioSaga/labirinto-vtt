import type { MapData } from '../../types/map'
import { disembarkSpotDoMestre } from '../gatherParty'
import { setTokenPosition } from '../mapFactory'
import { escondidosDosJogadores } from '../nevoa/escondidoDosJogadores'
import { mapaDoPiso, pisoDe } from '../pisos'
import type { ChaoDoPassageiro } from '../travessiaDaFicha'
import { leaveVehicle } from '../vehicle'
import { porOndeDesce } from '../../regras/veiculo/embarque'
import { estaNoAr } from '../../regras/veiculo/noAr'
import { ondeAssenta } from '../../regras/veiculo/pouso'

/** Quem pulou do veículo no ar chega ao chão Caído. O dano é do mestre. Já caída, ou fora do mapa: o mesmo mapa. */
export function comACondicaoDaQueda(map: MapData, tokenId: string): MapData {
  const ficha = map.tokens.find((t) => t.id === tokenId)
  if (ficha === undefined || ficha.conditions?.includes('caido') === true) return map
  return { ...map, tokens: map.tokens.map((t) => (t === ficha ? { ...t, conditions: [...(t.conditions ?? []), 'caido' as const] } : t)) }
}

/**
 * O MESTRE TIRA A FICHA DO VEÍCULO. No que tem corpo (o bote, o carro, V3 de 26/12/2026) ela vai para a casa livre ao lado, como
 * no "Descer" de quem joga: parada em cima do banco, ela pareceria ainda a bordo. Sem terra firme por perto, vai para a água
 * assim mesmo: quem manda é ele. No veículo de disco, fica onde está, como antes.
 *
 * `chaoDe`: o mapa como a dona da ficha o tem na tela, a mesma conta do "Descer" dela (`fichaNaSessao.ts`). O que ela não vê não a
 * desvia; o próprio veículo sempre conta. `null` = ficha sem dona, o mapa inteiro.
 *
 * NO AR (29/12/2026): ela desce pela escada ou pela torre; sem nenhuma das duas, cai, e fica Caída. Quem pergunta antes é o cartão.
 */
export function descerDoVeiculo(map: MapData, vehicleId: string, tokenId: string, chaoDe: ChaoDoPassageiro = () => null): MapData {
  const veiculo = map.tokens.find((t) => t.id === vehicleId)
  const quem = map.tokens.find((t) => t.id === tokenId)
  const fora = leaveVehicle(map, tokenId)
  if (fora === map || veiculo?.corpo === undefined || quem === undefined) return fora
  const chao = chaoDe(tokenId, map, { x: quem.x, y: quem.y, piso: quem.piso })
  if (estaNoAr(veiculo)) {
    const por = porOndeDesce(map, veiculo)
    const { x, y } = ondeAssenta(map, veiculo, quem, por, { salaFechada: () => chao !== null }) ?? quem
    return setTokenPosition(por === null ? comACondicaoDaQueda(fora, tokenId) : fora, tokenId, x, y)
  }
  const naTela = chao === null ? map : { ...chao.mapa, tokens: [...chao.mapa.tokens.filter((t) => t.id !== vehicleId), veiculo] }
  const andar = mapaDoPiso(naTela, pisoDe(quem))
  const { x, y } = chao === null ? disembarkSpotDoMestre(andar, veiculo, quem) : disembarkSpotDoMestre(andar, veiculo, quem, escondidosDosJogadores(andar), (casa) => !chao.cortada(quem, casa))
  return setTokenPosition(fora, tokenId, x, y)
}
