/**
 * O CLARO QUE VEM DE FORA (29/12/2026): no escuro, a luz parada além da borda do mapa ainda clareia o que alcança do lado de
 * dentro, como a do poste na calçada. A luz entra, a fonte não: ela já saiu do mapa do recorte (`mapaAteABorda.ts`), e daqui sai
 * só a área clara, aparada na borda. A sombra é a de verdade: as paredes de lá também a seguram.
 *
 * A luz que a jogadora não receberia (escondida, secreta, apagada, dentro de sala secreta ou sob teto) não clareia, e a tocha
 * presa a uma ficha de fora também não: o claro andando contaria por onde ela vai.
 */
import { anelNaBorda, bordaDoMapa, dentroDaBorda } from '../../regras/bordaDoMapa'
import { areaDaLuz } from '../../regras/luz/formaDaLuz'
import type { MapData, RegionPoint } from '../../types/map'
import type { DarkLight } from '../darkness'
import { pointInRing } from '../floorContour'
import { luzDoCarimbo, luzDoObjeto, luzesDosCarimbos, raioDaLuzDoObjeto, raioDaLuzDosCarimbos } from '../luzDoFogo'
import { mapaDoPiso } from '../pisos'
import { roomHasRoof } from '../roomOps'
import { computeVisibility, type Segment, visionSegments } from '../visibility'
import type { faseDasCamadasEDosOlhos } from './faseDasCamadasEDosOlhos'
import { soLuzesAcesas } from './olhos'
import type { GroupViewer } from './tiposDaVista'

export function clarosDeFora(ctx: {
  /** A cena como o mestre a tem, sem corte nenhum. */
  mapaDoMestre: MapData
  /** O mapa do recorte: o objeto com uma ponta do lado de dentro continua nele, e já clareia por lá. */
  map: MapData
  piso: number
  viewers: readonly GroupViewer[]
  naCamadaDoJogador: ReturnType<typeof faseDasCamadasEDosOlhos>['naCamadaDoJogador']
}): DarkLight[] {
  const { mapaDoMestre, map, piso, viewers, naCamadaDoJogador } = ctx
  const borda = bordaDoMapa(mapaDoMestre)
  const inteiro = mapaDoPiso(soLuzesAcesas(mapaDoMestre, viewers), piso)
  const alem = (p: RegionPoint): boolean => !dentroDaBorda(borda, p)
  const fichas = new Set(mapaDoMestre.tokens.map((t) => t.id))
  const noRecorte = new Set(map.props.map((p) => p.id))

  const luzes: DarkLight[] = naCamadaDoJogador('luz', inteiro.lights)
    .filter((l) => alem(l) && !l.hidden && l.apagada !== true && Number.isFinite(l.radius) && l.radius > 0 && !(l.attachedTokenId !== undefined && fichas.has(l.attachedTokenId)))
    .map((l) => ({ x: l.x, y: l.y, radius: l.radius, forma: l.forma }))
  for (const objeto of naCamadaDoJogador('objeto', inteiro.props)) {
    const luz = noRecorte.has(objeto.id) || objeto.secret === true ? null : luzDoObjeto(objeto)
    if (luz !== null) luzes.push({ x: objeto.x, y: objeto.y, radius: raioDaLuzDoObjeto(objeto, luz, inteiro.grid), capped: true })
  }
  const carimbos = naCamadaDoJogador('carimbo', inteiro.carimbos ?? []).filter((c) => alem(c) && luzDoCarimbo(c.tipo) !== null)
  for (const luz of luzesDosCarimbos(carimbos, inteiro.grid)) luzes.push({ x: luz.x, y: luz.y, radius: raioDaLuzDosCarimbos(luz, inteiro.grid), capped: true })
  if (luzes.length === 0) return []

  const fechadas = inteiro.regions.filter((r) => (r.secret === true || roomHasRoof(r.room)) && r.points.length >= 3)
  let paredes: Segment[] | null = null
  return luzes.flatMap((luz): DarkLight[] => {
    if (fechadas.some((r) => pointInRing(luz, r.points))) return []
    paredes ??= visionSegments(inteiro)
    const area = anelNaBorda(borda, areaDaLuz(luz, computeVisibility(luz, paredes, luz.radius, 'luz')))
    return area.length === 0 ? [] : [{ ...luz, area }]
  })
}
