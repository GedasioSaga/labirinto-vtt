/**
 * "SÓ ANDA NA ÁGUA" (26/12/2026): o bote nasce assim, e o mestre solta ou prende qualquer veículo no cartão dele
 * (`TokenVehicle.soNaAgua`). Vale para o passo de quem joga; o arrasto do mestre não pergunta. Pura.
 */
import { aguaNoPiso } from '../../lib/agua/regra'
import { pisoDe } from '../../lib/pisos'
import { vehicleOf } from '../../lib/vehicle'
import type { MapData, RegionPoint, Token } from '../../types/map'

/** Até onde o meio do veículo passa da beira, em casas: a margem torta não o segura na casa que é quase toda água. */
const FOLGA_DA_MARGEM = 0.4
/** De quanto em quanto, em casas, o trajeto é conferido. */
const AMOSTRA_DO_TRAJETO = 0.25
const EM_VOLTA = [0, 1, 2, 3, 4, 5, 6, 7].map((oitavo) => [Math.cos((oitavo * Math.PI) / 4), Math.sin((oitavo * Math.PI) / 4)] as const)

/**
 * O veículo pode ir a `para`? Quem conta é o meio dele: a proa sobe na margem, e quem vai a bordo desce em terra. O caminho todo
 * é na água, e a ponte por cima não o segura. Já em terra (o mestre o pôs ali, a comporta secou o rio), só anda se for para
 * chegar à água. Piso sem água nenhuma: anda, porque ali a água é só desenho e não dá para saber onde ela está.
 */
export function andaNaAgua(map: MapData, veiculo: Token, para: RegionPoint): boolean {
  if (vehicleOf(veiculo)?.soNaAgua !== true) return true
  const naAgua = aguaNoPiso(map, pisoDe(veiculo))
  if (naAgua === null) return true
  const folga = FOLGA_DA_MARGEM * map.grid
  const boia = (p: RegionPoint): boolean => naAgua(p) || EM_VOLTA.some(([x, y]) => naAgua({ x: p.x + x * folga, y: p.y + y * folga }))
  if (!boia(para)) return false
  if (!boia(veiculo)) return true
  const passos = Math.ceil(Math.hypot(para.x - veiculo.x, para.y - veiculo.y) / (AMOSTRA_DO_TRAJETO * map.grid))
  return Array.from({ length: Math.max(0, passos - 1) }, (_, i) => (i + 1) / passos).every((t) => boia({ x: veiculo.x + (para.x - veiculo.x) * t, y: veiculo.y + (para.y - veiculo.y) * t }))
}
