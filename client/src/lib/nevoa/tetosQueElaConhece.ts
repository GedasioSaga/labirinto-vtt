/**
 * OS TETOS QUE ELA CONHECE (31/12/2026). A casa que o mestre põe longe dela só cobre o que ela já viu quando ela a vê: até lá, o chão,
 * a parede, o desenho, a tinta e o móvel de antes seguem na tela dela. Conhecida é a casa que está na lembrança, inteira ou por uma
 * parede, ou que o olhar dela alcança agora. O prédio de monumento (P57) não é sala: quem diz se ela o viu é `tetosQueElaNaoViu`.
 *
 * E a casa que ela conhece cobre o que cobria quando ela a viu (01/01/2027): a que o mestre aumenta, encolhe, muda de lugar, destelha ou
 * tira longe do olhar dela segue com o telhado de antes, no mesmo lugar, sobre as mesmas coisas.
 *
 * Vale só para o que ela já tem: a peça que ela nunca viu e mora numa casa dessas continua escondida, como em qualquer casa fechada. E
 * só para a memória e o pacote: a visão, as fichas e as luzes seguem com todos os tetos (`faseDasParedesTetosEVisao.ts`). Sem lembrança
 * da planta (a TV, a mesa retomada), ou com todas as casas como ela as conhece, voltam as mesmas respostas, e isto não custa nada.
 */
import type { FloorPiece, MapData, Region, RegionPoint, Wall } from '../../types/map'
import { dentroOuNaBorda } from '../faixasDoPoligono'
import { pieceBounds } from '../floorSdf'
import { NESTING_TOLERANCE, pointOnPolygonBorder, subtreeIds } from '../roomNesting'
import { roomHasRoof } from '../roomOps'
import { contourSamples, interiorSamples, mostly, wallSamples } from './amostras'
import { type BoxedRing, type ClosedRoof, boxOf, inAnyRing, porBloco, ringReachesInto } from './caixas'
import { chaoSobOTeto } from './chaoSobOTeto'
import { chaveDosObjetos } from './cortesDaZona'
import type { ComoElaVe } from './mudouAVista'
import { isUsablePolygon } from './salaSecreta'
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

export interface TetosDela extends EscondidoPeloTeto {
  /** A casa de telhado que o mestre mexeu e que ela vê de algum ponto: a versão que ela recebe. */
  readonly casasMexidas: ReadonlyMap<string, Region>
  /** Diz quais telhados seguem como eram; vazia = nenhum. */
  readonly chaveDosLembrados: string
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
  /** O olhar dela chega a este ponto, sem perguntar o que há em cima dele. */
  readonly olhoChega: NoPonto
  /** Onde estão as fichas dela, no chão. */
  readonly olhos: readonly RegionPoint[]
  readonly comoElaVe: ComoElaVe<Region>
  /** O telhado desta sala está numa camada que os jogadores veem. */
  readonly telhadoAVista: (sala: Region) => boolean
}

const mesmosPontos = (a: readonly RegionPoint[], b: readonly RegionPoint[]): boolean => a === b || (a.length === b.length && a.every((p, i) => p.x === b[i].x && p.y === b[i].y))

const porIdDaLista = new WeakMap<readonly Region[], ReadonlyMap<string, Region>>()
function salasPorId(salas: readonly Region[]): ReadonlyMap<string, Region> {
  const antes = porIdDaLista.get(salas)
  if (antes !== undefined) return antes
  const novas = new Map(salas.map((r) => [r.id, r]))
  porIdDaLista.set(salas, novas)
  return novas
}

interface Lembrados {
  readonly tetos: readonly ClosedRoof[]
  /** Os fechados de agora que dão lugar ao lembrado. */
  readonly trocados: ReadonlySet<string>
  readonly casasMexidas: ReadonlyMap<string, Region>
}

/** Os telhados que, para ela, seguem como eram: os da casa que o mestre mexeu, destelhou ou tirou longe do olhar dela. */
function tetosComoEram({ map, closedRoofs, rings, inSecretRoom, olhoChega, olhos, comoElaVe, telhadoAVista }: OQueElaSabeDosTetos, lembradas: ReadonlyMap<string, Region>): Lembrados {
  const tetos: ClosedRoof[] = []
  const trocados = new Set<string>()
  const casasMexidas = new Map<string, Region>()
  const salas = salasPorId(map.regions)
  let fechados: ReadonlyMap<string, ClosedRoof> | null = null
  for (const era of lembradas.values()) {
    if (!roomHasRoof(era.room) || !telhadoAVista(era)) continue
    const eh = salas.get(era.id)
    const telhada = eh !== undefined && roomHasRoof(eh.room)
    if (eh !== undefined && telhada && mesmosPontos(era.points, eh.points)) continue
    const fechado = (fechados ??= new Map(closedRoofs.map((roof) => [roof.id, roof]))).get(era.id)
    // Aberta com ela dentro, ou escondida pelo mestre: não há telhado para lembrar.
    if (eh !== undefined && (telhada ? fechado === undefined || fechado.broken : eh.hidden === true || eh.secret === true)) continue
    const caixa = boxOf(era.points)
    if (caixa === null || !isUsablePolygon(era.points) || mostly(era.points, inSecretRoom)) continue
    const teto: ClosedRoof = { id: era.id, points: era.points, broken: false, minX: caixa.minX - NESTING_TOLERANCE, minY: caixa.minY - NESTING_TOLERANCE, maxX: caixa.maxX + NESTING_TOLERANCE, maxY: caixa.maxY + NESTING_TOLERANCE }
    const versoes = eh === undefined ? [era] : [era, eh]
    if (fechado !== undefined && eh !== undefined) {
      // A mesma pergunta da lembrança das salas (`faseDaMemoria.ts`): a casa fechada se vê pelo contorno.
      if (versoes.some(({ points }) => contourSamples(points).some(olhoChega))) {
        const dela = comoElaVe(era, eh)
        casasMexidas.set(era.id, dela)
        if (dela.points === eh.points) continue
      }
      trocados.add(era.id)
      tetos.push(teto)
      continue
    }
    const vista = versoes.some(({ points }) =>
      contourSamples(points).some(olhoChega) || interiorSamples(points, points).some(olhoChega) || rings.some(({ ring }) => ringReachesInto(ring, { ...caixa, points }, olhoChega)))
    const dentro = olhos.some((p) => p.x >= caixa.minX && p.x <= caixa.maxX && p.y >= caixa.minY && p.y <= caixa.maxY && dentroOuNaBorda(p, era.points))
    if (!vista && !dentro) tetos.push(teto)
  }
  return { tetos, trocados, casasMexidas }
}

const SEM_CASAS: ReadonlyMap<string, Region> = new Map()

export function tetosQueElaConhece(tetos: EscondidoPeloTeto, sabe: OQueElaSabeDosTetos): TetosDela {
  const { map, remembered, closedRoofs, naoVistos, rings, inRoof, inBrushReveal, inSecretRoom, secretRoomRings } = sabe
  if (remembered === undefined) return { ...tetos, casasMexidas: SEM_CASAS, chaveDosLembrados: '' }
  const { tetos: lembrados, trocados, casasMexidas } = tetosComoEram(sabe, remembered.regions)
  const comoEstao: TetosDela = { ...tetos, casasMexidas, chaveDosLembrados: '' }
  // A casa que mudou de lugar à vista dela é nova onde está agora.
  const lembrada = (roof: ClosedRoof): boolean | undefined => {
    if (roof.predio !== undefined) return !naoVistos.has(roof)
    const antes = remembered.regions.get(roof.id)?.points
    return antes === undefined ? undefined : mesmosPontos(antes, roof.points)
  }
  if (lembrados.length === 0 && closedRoofs.every((roof) => lembrada(roof) === true)) return comoEstao
  const casasDasParedes = new Set([...remembered.walls.values()].map((w) => w.regionId))
  const alcanca = (roof: ClosedRoof): boolean =>
    contourSamples(roof.points).some((p) => inAnyRing(rings, p) || inBrushReveal(p)) ||
    rings.some((b) => b.maxX >= roof.minX && b.minX <= roof.maxX && b.maxY >= roof.minY && b.minY <= roof.maxY && b.ring.some((p) => inRoof(roof, p)))
  const deAgora = closedRoofs.filter((roof) => !trocados.has(roof.id) && ((lembrada(roof) ?? casasDasParedes.has(roof.id)) || alcanca(roof)))
  if (lembrados.length === 0 && deAgora.length === closedRoofs.length) return comoEstao
  const conhecidos = [...deAgora, ...lembrados]

  const sob = (lista: readonly ClosedRoof[]): NoPonto => {
    const perto = porBloco(lista)
    return (p) => perto(p).some((roof) => inRoof(roof, p))
  }
  const [sobConhecido, sobLembrado, sobFechado] = [sob(conhecidos), sob(lembrados), sob(closedRoofs)]
  /** Debaixo do telhado que só ela ainda tem: ali não há vão nem espiada que abra. */
  const soNaLembranca: NoPonto = lembrados.length === 0 ? () => false : (p) => sobLembrado(p) && !sobFechado(p)
  const dentroDosConhecidos = new Set(conhecidos.flatMap((roof) => [...subtreeIds(map.regions, roof.id)].filter((id) => id !== roof.id)))
  const engolida = (r: Region): boolean => conhecidos.some((roof) => roof.id !== r.id && mostly(interiorSamples(r.points, r.points), (p) => inRoof(roof, p)))
  const chao = chaoSobOTeto({ tetos: conhecidos, sobTeto: sobConhecido, segredos: secretRoomRings, emSegredo: (p) => inAnyRing(secretRoomRings, p), grid: map.grid })
  const pecas = new Map(map.floor.map((f) => [f.id, f]))
  const roofHides: NoPonto = (p) => (tetos.roofHides(p) && sobConhecido(p)) || soNaLembranca(p)
  const pertoDosLembrados = (f: FloorPiece): boolean => {
    const b = pieceBounds(f)
    return lembrados.some((roof) => b.maxX >= roof.minX && b.minX <= roof.maxX && b.maxY >= roof.minY && b.minY <= roof.maxY)
  }
  return {
    casasMexidas,
    chaveDosLembrados: lembrados.length === 0 ? '' : chaveDosObjetos(lembrados.map(({ points }) => points)),
    closedRoofIds: new Set(conhecidos.map(({ id }) => id)),
    underRoofIds: new Set([...tetos.underRoofIds].filter((id) => dentroDosConhecidos.has(id) || !remembered.regions.has(id))),
    hiddenFloorIds: new Set([
      ...[...tetos.hiddenFloorIds].filter((id) => {
        const peca = pecas.get(id)
        return peca === undefined || !remembered.floor.has(id) || chao.escondida(peca)
      }),
      ...(lembrados.length === 0 ? [] : [...remembered.floor.values()].filter((f) => pertoDosLembrados(f) && chao.escondida(f)).map(({ id }) => id)),
    ]),
    swallowedByClosedRoof: (r) => (remembered.regions.has(r.id) ? engolida(r) : tetos.swallowedByClosedRoof(r)),
    interiorRoofOf: (w) => {
      const roof = tetos.interiorRoofOf(w)
      if (!remembered.walls.has(w.id) || (roof === undefined && lembrados.length === 0) || (roof !== undefined && deAgora.includes(roof))) return roof
      const amostras = wallSamples(w)
      const dela = (roof === undefined ? lembrados : conhecidos).find((outro) => outro.id !== w.regionId && amostras.every((p) => inRoof(outro, p)) && amostras.some((p) => !pointOnPolygonBorder(p, outro.points)))
      // O vão e a espiada respondem pelo telhado de agora.
      return dela !== undefined && roof?.id === dela.id ? roof : dela
    },
    chaoDeFora: (f) => (remembered.floor.has(f.id) ? chao.deFora(f) : tetos.chaoDeFora(f)),
    inClosedRoof: (p) => (tetos.inClosedRoof(p) && sobConhecido(p)) || soNaLembranca(p),
    roofHides,
    inRoomHiddenFromPlayer: (p) => inSecretRoom(p) || roofHides(p),
  }
}
