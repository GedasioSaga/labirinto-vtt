import type { MapData, RegionPoint, Token } from '../../types/map'
import { carriedBy } from '../carry'
import { disembarkSpotDoMestre, type ChaoDaReuniao } from '../gatherParty'
import { setTokenPosition } from '../mapFactory'
import { embaixoParaQuemJoga, escondidosDosJogadores, objetoEscondidoDosJogadores } from '../nevoa/escondidoDosJogadores'
import { mapaDoPiso, pisoDe } from '../pisos'
import type { ChaoDoPassageiro } from '../travessiaDaFicha'
import { leaveVehicle, vehicleCarrying } from '../vehicle'
import { deOndeDesce } from '../../regras/veiculo/embarque'
import { estaNoAr } from '../../regras/veiculo/noAr'
import { ondeAssenta } from '../../regras/veiculo/pouso'

/** A torre que a dona da ficha não vê não é de onde ela desce. */
function semOsObjetosEscondidos(map: MapData): MapData {
  const escondido = objetoEscondidoDosJogadores(map)
  return { ...map, props: map.props.filter((p) => !escondido(p)) }
}

/** Quem pulou do veículo no ar chega ao chão Caído. O dano é do mestre. Já caída, ou fora do mapa: o mesmo mapa. */
export function comACondicaoDaQueda(map: MapData, tokenId: string): MapData {
  const ficha = map.tokens.find((t) => t.id === tokenId)
  if (ficha === undefined || ficha.conditions?.includes('caido') === true) return map
  return { ...map, tokens: map.tokens.map((t) => (t === ficha ? { ...t, conditions: [...(t.conditions ?? []), 'caido' as const] } : t)) }
}

/**
 * A casa em que ela assenta vindo do ar, em volta de `meio`. `chao`: o mapa como a dona dela o tem na tela, com as fichas de lá: nada que ela não vê
 * a desvia, e ela não cai na sala que não achou nem no vão sem saída. `null` = ficha sem dona, o mapa inteiro.
 */
export function ondeElaAssenta(map: MapData, chao: ChaoDaReuniao | null, veiculo: Token, ficha: Token, meio: RegionPoint, vistas = chao?.mapa.tokens): RegionPoint | null {
  if (chao === null) return ondeAssenta(map, veiculo, ficha, meio)
  // Quem está no ar sai do mapa inteiro: o da dona não tem a lista de quem embarcou.
  const dela: MapData = { ...chao.mapa, tokens: map.tokens }
  // Da casa para ela mesma nada corta: sobra a sala secreta fechada.
  return ondeAssenta(dela, veiculo, ficha, meio, { ocupantes: vistas, ...embaixoParaQuemJoga(dela, pisoDe(veiculo)), fechada: (casa) => chao.cortada(casa, casa) || chao.presa?.(casa) === true })
}

/**
 * QUEM ELA LEVA NO COLO desce do ar junto e assenta ao lado dela; se ela caiu, caiu também. `antes`: o mapa com as duas no ar; `depois`: ela já no
 * chão. O chão é o da dona de quem desceu: é a tela dela que veria a outra se desviar.
 */
export function comQuemElaLeva(antes: MapData, depois: MapData, tokenId: string, caiu: boolean, chaoDe: ChaoDoPassageiro = () => null): MapData {
  const veiculo = vehicleCarrying(antes, tokenId)
  const ela = depois.tokens.find((t) => t.id === tokenId)
  if (veiculo === null || ela === undefined || !estaNoAr(veiculo)) return depois
  return carriedBy(antes, tokenId).reduce((map, levada) => {
    const onde = { x: ela.x, y: ela.y, piso: ela.piso }
    const chao = chaoDe(tokenId, map, onde) ?? chaoDe(levada.id, map, onde)
    const { x, y } = ondeElaAssenta(map, chao, veiculo, levada, onde) ?? ela
    return setTokenPosition(caiu ? comACondicaoDaQueda(map, levada.id) : map, levada.id, x, y)
  }, depois)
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
    const { por, meio } = deOndeDesce(map, veiculo, quem)
    const { x, y } = ondeElaAssenta(map, chao, veiculo, quem, chao === null ? meio : deOndeDesce(semOsObjetosEscondidos(chao.mapa), veiculo, quem).meio) ?? quem
    const noChao = setTokenPosition(por === null ? comACondicaoDaQueda(fora, tokenId) : fora, tokenId, x, y)
    return comQuemElaLeva(map, noChao, tokenId, por === null, chaoDe)
  }
  const naTela = chao === null ? map : { ...chao.mapa, tokens: [...chao.mapa.tokens.filter((t) => t.id !== vehicleId), veiculo] }
  const andar = mapaDoPiso(naTela, pisoDe(quem))
  const { x, y } = chao === null ? disembarkSpotDoMestre(andar, veiculo, quem) : disembarkSpotDoMestre(andar, veiculo, quem, escondidosDosJogadores(andar), (casa) => !chao.cortada(quem, casa))
  return setTokenPosition(fora, tokenId, x, y)
}
