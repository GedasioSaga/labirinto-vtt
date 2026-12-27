/**
 * "SÓ ANDA NA ÁGUA" (26/12/2026): o bote nasce assim, e o mestre solta ou prende qualquer veículo no cartão dele
 * (`TokenVehicle.soNaAgua`). Vale para o passo de quem joga; o arrasto do mestre não pergunta. Pura.
 */
import { aguaNoPiso } from '../../lib/agua/regra'
import { pisoDe } from '../../lib/pisos'
import { vehicleOf } from '../../lib/vehicle'
import type { Agua, MapData, Prop, RegionPoint, Token } from '../../types/map'
import type { EscondidosDoPasso } from '../movimento/paredes'

/**
 * O que o recorte nunca entrega a quem joga (`escondidosDosJogadores`): não segura o veículo, não o faz boiar nem muda onde ela
 * desce, porque a diferença contaria que existe (0.6.39). Vazio = quem pergunta é o mestre, ou a tela dela, que já não o tem.
 */
export interface EscondidosDoVeiculo extends EscondidosDoPasso {
  agua?: (agua: Agua, p: RegionPoint) => boolean
  ponte?: (prop: Prop) => boolean
}

/** Até onde o meio do veículo passa da beira, em casas: a margem torta não o segura na casa que é quase toda água. */
const FOLGA_DA_MARGEM = 0.4
/** De quanto em quanto, em casas, o trajeto é conferido. */
const AMOSTRA_DO_TRAJETO = 0.25
const EM_VOLTA = [0, 1, 2, 3, 4, 5, 6, 7].map((oitavo) => [Math.cos((oitavo * Math.PI) / 4), Math.sin((oitavo * Math.PI) / 4)] as const)

/**
 * Onde o meio do veículo boia. `null` = ele anda em qualquer lugar: não é preso à água, ou o piso não tem água nenhuma (ali a
 * água é só desenho, e não dá para saber onde ela está). `sobra`: quanto a mais, em casas, ele pode passar da beira (`QuemPergunta.sobra`).
 */
export function ondeBoia(map: MapData, veiculo: Token, { agua }: EscondidosDoVeiculo = {}, soNaAgua = vehicleOf(veiculo)?.soNaAgua === true, sobra = 0): ((p: RegionPoint) => boolean) | null {
  if (!soNaAgua) return null
  const naAgua = aguaNoPiso(map, pisoDe(veiculo), agua)
  if (naAgua === null) return null
  const folgas = sobra === 0 ? [FOLGA_DA_MARGEM * map.grid] : [FOLGA_DA_MARGEM * map.grid, (FOLGA_DA_MARGEM + sobra) * map.grid]
  return (p) => naAgua(p) || folgas.some((folga) => EM_VOLTA.some(([x, y]) => naAgua({ x: p.x + x * folga, y: p.y + y * folga })))
}

/**
 * O primeiro ponto em terra no caminho do veículo até `para`; `null` = ele pode ir. Quem conta é o meio dele: a proa sobe na
 * margem, e quem vai a bordo desce em terra. O caminho todo é na água, e a ponte por cima não o segura. Já em terra (o mestre o
 * pôs ali, a comporta secou o rio), só anda se for para chegar à água.
 */
export function terraNoCaminho(map: MapData, veiculo: Token, para: RegionPoint, escondidos: EscondidosDoVeiculo): RegionPoint | null {
  const boia = ondeBoia(map, veiculo, escondidos)
  if (boia === null) return null
  if (!boia(veiculo)) return boia(para) ? null : para
  const passos = Math.max(1, Math.ceil(Math.hypot(para.x - veiculo.x, para.y - veiculo.y) / (AMOSTRA_DO_TRAJETO * map.grid)))
  const caminho = Array.from({ length: passos }, (_, i) => (i + 1) / passos).map((t) => ({ x: veiculo.x + (para.x - veiculo.x) * t, y: veiculo.y + (para.y - veiculo.y) * t }))
  return caminho.find((p) => !boia(p)) ?? null
}
