/**
 * A LUZ E A ROCHA (29/12/2026). A tocha posta perto da beira encosta nela, virada para a pedra, e a chama fica do lado aberto. A luz cujo
 * meio caiu dentro da rocha nasce no aberto mais perto: sem isto ela clareava só o miolo da pedra. A mesma conta vale para o desenho, para o
 * que a jogadora enxerga e para "na luz ou no escuro". Pura.
 */
import { normalizeRotation, withoutRotationNoise } from '../../lib/roomRotation'
import type { Prop, RegionPoint } from '../../types/map'
import { beiraMaisPerto, rochaNoPonto, type MapaComCaverna } from './paredes'

/** A tocha gruda a até esta distância da beira, em quadrados. */
const GRUDA_ATE = 1
/** A luz sai da rocha a até esta distância. Mais fundo que isto, ela fica onde está, tapada. */
const SAI_ATE = 1.5
/** Um fio para fora da linha: em cima dela, a conta do olhar não sabe de que lado está. */
const FIO = 0.08

export const TOCHA_QUE_ENCOSTA = 'tochaDeParede'

/** A tocha de parede presa na beira da rocha, se há uma perto; `null` = nada a fazer. */
export function encostarNaRocha(prop: Prop, map: MapaComCaverna, piso: number): Prop | null {
  if (prop.mobilia !== TOCHA_QUE_ENCOSTA) return null
  const beira = beiraMaisPerto(map, prop, piso, GRUDA_ATE)
  if (beira === null) return null
  const giro = normalizeRotation((Math.atan2(beira.nx, -beira.ny) * 180) / Math.PI)
  const meia = prop.height / 2
  const [x, y] = [withoutRotationNoise(beira.x - beira.nx * meia), withoutRotationNoise(beira.y - beira.ny * meia)]
  if (Math.abs(x - prop.x) < 0.01 && Math.abs(y - prop.y) < 0.01 && Math.abs(giro - normalizeRotation(prop.rotation ?? 0)) < 0.01) return null
  // Numa fresta, o corpo dela cairia na pedra do outro lado: ali ela fica onde a puseram.
  if (rochaNoPonto(map, { x, y }, piso)) return null
  const { rotation: _antes, ...semGiro } = prop
  return giro === 0 ? { ...semGiro, x, y } : { ...prop, x, y, rotation: giro }
}

/** De onde a luz sai: o próprio ponto, ou o aberto mais perto quando ele está dentro da rocha. */
export function foraDaRocha({ x, y }: RegionPoint, map: MapaComCaverna, piso: number): RegionPoint {
  if (!rochaNoPonto(map, { x, y }, piso)) return { x, y }
  const beira = beiraMaisPerto(map, { x, y }, piso, SAI_ATE)
  return beira === null ? { x, y } : { x: beira.x - beira.nx * FIO * beira.grade, y: beira.y - beira.ny * FIO * beira.grade }
}
