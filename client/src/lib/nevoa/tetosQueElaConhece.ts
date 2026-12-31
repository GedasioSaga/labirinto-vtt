/**
 * OS TETOS QUE ELA CONHECE (31/12/2026). A casa que o mestre põe longe dela só cobre o que ela já viu quando ela a vê: até lá, o chão,
 * a parede, o desenho, a tinta e o móvel de antes seguem na tela dela. Conhecida é a casa que está na lembrança, inteira ou por uma
 * parede, ou que o olhar dela alcança agora. O prédio de monumento (P57) não é sala: quem diz se ela o viu é `tetosQueElaNaoViu`.
 *
 * Vale só para o que ela já tem: a peça que ela nunca viu e mora numa casa dessas continua escondida, como em qualquer casa fechada. E
 * só para a memória e o pacote: a visão, as fichas e as luzes seguem com todos os tetos (`faseDasParedesTetosEVisao.ts`). Sem lembrança
 * da planta (a TV, a mesa retomada), ou com todas as casas conhecidas, voltam as mesmas respostas, e isto não custa nada.
 */
import type { FloorPiece, MapData, Region, RegionPoint, Wall } from '../../types/map'
import { pointOnPolygonBorder, subtreeIds } from '../roomNesting'
import { contourSamples, interiorSamples, mostly, wallSamples } from './amostras'
import { type BoxedRing, type ClosedRoof, inAnyRing, porBloco } from './caixas'
import { chaoSobOTeto } from './chaoSobOTeto'
import type { PlanMemory } from './tiposDaVista'

type NoPonto = (p: RegionPoint) => boolean

/** As respostas de escondido pelo teto, com a conta de `faseDasParedesTetosEVisao.ts`. */
export interface EscondidoPeloTeto {
  readonly closedRoofIds: Set<string>
  readonly underRoofIds: Set<string>
  readonly hiddenFloorIds: Set<string>
  readonly swallowedByClosedRoof: (r: Region) => boolean
  readonly interiorRoofOf: (w: Wall) => ClosedRoof | undefined
  readonly chaoDeFora: (f: FloorPiece) => readonly FloorPiece[]
  readonly inClosedRoof: NoPonto
  readonly roofHides: NoPonto
  readonly inRoomHiddenFromPlayer: NoPonto
}

export interface OQueElaSabeDosTetos {
  readonly map: MapData
  readonly remembered: PlanMemory | undefined
  readonly closedRoofs: readonly ClosedRoof[]
  /** Os dos monumentos que ela não tinha visto como estão até agora (`tetosDosMonumentos.ts`). */
  readonly naoVistos: ReadonlySet<ClosedRoof>
  readonly rings: readonly BoxedRing[]
  readonly inRoof: (roof: ClosedRoof, p: RegionPoint) => boolean
  readonly inBrushReveal: NoPonto
  readonly inSecretRoom: NoPonto
  readonly secretRoomRings: readonly BoxedRing[]
}

export function tetosQueElaConhece(tetos: EscondidoPeloTeto, { map, remembered, closedRoofs, naoVistos, rings, inRoof, inBrushReveal, inSecretRoom, secretRoomRings }: OQueElaSabeDosTetos): EscondidoPeloTeto {
  if (remembered === undefined) return tetos
  // A casa que mudou de lugar é nova onde está agora.
  const lembrada = (roof: ClosedRoof): boolean | undefined => {
    if (roof.predio !== undefined) return !naoVistos.has(roof)
    const { id, points } = roof
    const antes = remembered.regions.get(id)?.points
    return antes === undefined ? undefined : antes === points || (antes.length === points.length && antes.every((p, i) => p.x === points[i].x && p.y === points[i].y))
  }
  if (closedRoofs.every((roof) => lembrada(roof) === true)) return tetos
  const casasDasParedes = new Set([...remembered.walls.values()].map((w) => w.regionId))
  const alcanca = (roof: ClosedRoof): boolean =>
    contourSamples(roof.points).some((p) => inAnyRing(rings, p) || inBrushReveal(p)) ||
    rings.some((b) => b.maxX >= roof.minX && b.minX <= roof.maxX && b.maxY >= roof.minY && b.minY <= roof.maxY && b.ring.some((p) => inRoof(roof, p)))
  const conhecidos = closedRoofs.filter((roof) => (lembrada(roof) ?? casasDasParedes.has(roof.id)) || alcanca(roof))
  if (conhecidos.length === closedRoofs.length) return tetos

  const perto = porBloco(conhecidos)
  const sobConhecido: NoPonto = (p) => perto(p).some((roof) => inRoof(roof, p))
  const dentroDosConhecidos = new Set(conhecidos.flatMap((roof) => [...subtreeIds(map.regions, roof.id)].filter((id) => id !== roof.id)))
  const engolida = (r: Region): boolean => conhecidos.some((roof) => roof.id !== r.id && mostly(interiorSamples(r.points, r.points), (p) => inRoof(roof, p)))
  const chao = chaoSobOTeto({ tetos: conhecidos, sobTeto: sobConhecido, segredos: secretRoomRings, emSegredo: (p) => inAnyRing(secretRoomRings, p), grid: map.grid })
  const pecas = new Map(map.floor.map((f) => [f.id, f]))
  const roofHides: NoPonto = (p) => tetos.roofHides(p) && sobConhecido(p)
  return {
    closedRoofIds: new Set(conhecidos.map(({ id }) => id)),
    underRoofIds: new Set([...tetos.underRoofIds].filter((id) => dentroDosConhecidos.has(id) || !remembered.regions.has(id))),
    hiddenFloorIds: new Set(
      [...tetos.hiddenFloorIds].filter((id) => {
        const peca = pecas.get(id)
        return peca === undefined || !remembered.floor.has(id) || chao.escondida(peca)
      }),
    ),
    swallowedByClosedRoof: (r) => tetos.swallowedByClosedRoof(r) && (!remembered.regions.has(r.id) || engolida(r)),
    interiorRoofOf: (w) => {
      const roof = tetos.interiorRoofOf(w)
      if (roof === undefined || !remembered.walls.has(w.id) || conhecidos.includes(roof)) return roof
      const amostras = wallSamples(w)
      return conhecidos.find((outro) => amostras.every((p) => inRoof(outro, p)) && amostras.some((p) => !pointOnPolygonBorder(p, outro.points)))
    },
    chaoDeFora: (f) => (remembered.floor.has(f.id) ? chao.deFora(f) : tetos.chaoDeFora(f)),
    inClosedRoof: (p) => tetos.inClosedRoof(p) && sobConhecido(p),
    roofHides,
    inRoomHiddenFromPlayer: (p) => inSecretRoom(p) || roofHides(p),
  }
}
