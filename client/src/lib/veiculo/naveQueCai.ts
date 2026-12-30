/**
 * A NAVE QUE CAI (30/12/2026): trocar a versão para "Destruído" com ela no ar derruba também quem está a bordo e o que está no gancho, no mesmo
 * passo do Ctrl+Z. Cada ficha chega ao chão ao lado dos destroços, Caída, com quem ela levava no colo; a carga fica ao lado do casco. No chão
 * ninguém cai: só a carga, que não tem mais gancho, sai de cima. A vida é do mestre (`stores/avisoDaQueda.ts`).
 */
import type { MapData, RegionPoint, Token } from '../../types/map'
import { dentroDoMapa } from '../../regras/bordaDoMapa'
import { comVersaoDoVeiculo } from '../../regras/veiculo/aparencia'
import { estaCaido } from '../../regras/veiculo/caido'
import { lugarNoCorpo, medidasDoCorpo, pontoDoCorpo, temCorpo, type FichaComCorpo } from '../../regras/veiculo/corpo'
import { cargaComoCorpo, comCargaSolta, ganchoDe } from '../../regras/veiculo/guindaste'
import { estaNoAr } from '../../regras/veiculo/noAr'
import { porQueNaoPousa } from '../../regras/veiculo/pouso'
import { carriedBy } from '../carry'
import { gatherSpots } from '../gatherParty'
import { setTokenPosition } from '../mapFactory'
import { mapaDoPiso, pisoDe } from '../pisos'
import { tokenSizeInSquares } from '../tokenSize'
import type { ChaoDoPassageiro } from '../travessiaDaFicha'
import { passengerIdsOf } from '../vehicle'
import { comACondicaoDaQueda, descerDoVeiculo } from './descerDoVeiculo'

/** Entre os destroços e a carga, em casas. */
const FOLGA_DA_CARGA = 0.4

/** Quem está em cima dele e quem essas fichas levam no colo. */
export const quemVaiABordo = (map: MapData, vehicleId: string): string[] => [
  ...new Set(passengerIdsOf(map, vehicleId).flatMap((id) => [id, ...carriedBy(map, id).map((levada) => levada.id)])),
]

/** Ao lado do casco, na altura do gancho primeiro: o 1º lugar em que a carga cabe no chão ou, sem nenhum, o 1º dentro do mapa. */
function ondeACargaCai(map: MapData, nave: Token & FichaComCorpo): RegionPoint | null {
  const carga = cargaComoCorpo(nave, map.grid)
  if (carga === null) return null
  const { comprimento, largura } = medidasDoCorpo(nave, map.grid)
  const daCarga = medidasDoCorpo(carga, map.grid)
  const longe = Math.hypot(daCarga.comprimento, daCarga.largura) / 2 + FOLGA_DA_CARGA * map.grid
  const { frente } = lugarNoCorpo(nave, ganchoDe(nave, map.grid))
  const giro = nave.rotation ?? 0
  const dosLados = [frente, 0, -frente].flatMap((ao) => [1, -1].map((lado) => pontoDoCorpo(nave, giro, ao, lado * (largura / 2 + longe))))
  const dasPontas = [1, -1].map((ponta) => pontoDoCorpo(nave, giro, ponta * (comprimento / 2 + longe), 0))
  const noMapa = [...dosLados, ...dasPontas].filter((p) => dentroDoMapa(map, p))
  return noMapa.find((p) => porQueNaoPousa(map, { ...carga, ...p }) === null) ?? noMapa[0] ?? null
}

/** Quem ia no colo veio na mesma distância de quem a levava, talvez em cima de outra que já caiu: vai para a casa livre mais perto dali. */
function naCasaLivre(map: MapData, nave: Token, levadaId: string, chaoDe: ChaoDoPassageiro): MapData {
  const levada = map.tokens.find((t) => t.id === levadaId)
  if (levada === undefined) return map
  const chao = chaoDe(levadaId, map, { x: levada.x, y: levada.y, piso: levada.piso })
  const naTela = chao === null ? map : { ...chao.mapa, tokens: [...chao.mapa.tokens.filter((t) => t.id !== nave.id), nave] }
  const [casa] = gatherSpots(mapaDoPiso(naTela, pisoDe(levada)), levada, [tokenSizeInSquares(levada)], new Set([levadaId]))
  return casa === null ? map : setTokenPosition(map, levadaId, casa.x, casa.y)
}

/** O veículo em outra versão, com o que a queda leva junto quando ela é "Destruído". `chaoDe`: a tela da dona de cada ficha, como no "Descer". */
export function comVersaoEQueda(map: MapData, vehicleId: string, versao: string, chaoDe: ChaoDoPassageiro = () => null): MapData {
  const antes = map.tokens.find((t) => t.id === vehicleId)
  const trocado = comVersaoDoVeiculo(map, vehicleId, versao)
  const nave = trocado.tokens.find((t) => t.id === vehicleId)
  if (trocado === map || antes === undefined || nave === undefined || !temCorpo(nave) || !estaCaido(nave)) return trocado
  const lugar = ondeACargaCai(trocado, nave)
  const semCarga = comCargaSolta(trocado, vehicleId, (_map, carga) => ({ ...carga, ...lugar }))
  if (!estaNoAr(antes)) return semCarga
  return passengerIdsOf(map, vehicleId).reduce((agora, id) => {
    const levadas = carriedBy(agora, id).map((levada) => levada.id)
    const noChao = levadas.reduce((mapa, levada) => naCasaLivre(mapa, nave, levada, chaoDe), descerDoVeiculo(agora, vehicleId, id, chaoDe))
    return [id, ...levadas].reduce(comACondicaoDaQueda, noChao)
  }, semCarga)
}
