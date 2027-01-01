/**
 * O PERIGO, O GATILHO E A PORTA POR ATRAVESSAR que vão com o recorte: as três listas de `PlayerMapView` que se contam das salas e das
 * portas que saíram nele. O contorno é sempre o da Sala como ela foi (`regioes`), nunca o do mapa do mestre.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`).
 */
import type { HazardKind, MapData, Region, RegionPoint, Token, Wall } from '../../types/map'
import { triggersWithRegions, type PlayerAreaTrigger } from '../areaTriggers'
import { isPointExplored, type Exploration } from '../exploration'
import { pointInRing } from '../floorContour'
import { hazardRooms, hazardsOf, type PlayerHazard } from '../hazards'
import { DOOR_EXPLORED_PROBE_CELLS, doorSamples, interiorSamples } from './amostras'

const copia = (pontos: readonly RegionPoint[]): RegionPoint[] => pontos.map((p) => ({ x: p.x, y: p.y }))

interface SalasDoRecorte {
  readonly map: MapData
  /** As Salas como saíram no recorte. */
  readonly regioes: readonly Region[]
  /** A Sala que o mestre esconde, de camada escondida ou debaixo de teto fechado. */
  readonly escondidaPeloMestre: (sala: Region) => boolean
}

/**
 * ZONA DE PERIGO. Primeiro, a sala tomada que o MESTRE esconde fica de fora
 * de tudo — desenho e aviso:
 * - Sala escondida por ele (`regionHiddenByMaster`) ou de camada escondida;
 * - silhueta de teto fechado (o fogo de dentro não se vê da rua).
 * A sala que mora na zona oculta já saiu do mapa; a que só encosta nela segue
 * a regra de qualquer sala (sumir dali o fogo é que denunciaria a zona).
 *
 * Do resto, o DESENHO (`hazards`) sai quando a própria Sala saiu no recorte e
 * alguma amostra do interior está na visão AGORA — regra das entidades que
 * se movem — ou a ficha dele está LÁ DENTRO: a fumaça encolhe a visão a 2
 * casas, e ela sumia da tela assim que a ficha saía do meio do salão
 * (14/12/2026). E `hazardsHere` lista o perigo das salas onde está uma ficha do
 * jogador, visível ou não: na fumaça a visão encolhe e pode não alcançar
 * amostra nenhuma de um salão, mas quem está dentro sabe que está. Esse
 * campo é do host (decide o aviso) e não vai pela rede.
 */
export function perigosDoRecorte(
  { map, regioes, escondidaPeloMestre }: SalasDoRecorte,
  olhosNoChao: readonly Token[],
  aVista: (amostras: readonly RegionPoint[]) => boolean,
): { hazards: PlayerHazard[]; hazardsHere: { tokenId: string; kind: HazardKind }[] } {
  const comoFoi = new Map(regioes.map((r) => [r.id, r.points]))
  const hazards: PlayerHazard[] = []
  const hazardsHere: { tokenId: string; kind: HazardKind }[] = []
  for (const hazard of hazardsOf(map)) {
    for (const room of hazardRooms(map, hazard)) {
      if (escondidaPeloMestre(room)) continue
      const dentro = olhosNoChao.filter((t) => pointInRing({ x: t.x, y: t.y }, room.points))
      for (const t of dentro) hazardsHere.push({ tokenId: t.id, kind: hazard.kind })
      const contorno = comoFoi.get(room.id)
      if (contorno === undefined || (dentro.length === 0 && !aVista(interiorSamples(room.points, room.points)))) continue
      hazards.push({ kind: hazard.kind, points: copia(contorno), ...(hazard.cor === undefined ? {} : { cor: hazard.cor }) })
    }
  }
  return { hazards, hazardsHere }
}

/**
 * GATILHO DE ÁREA. Não revelado não sai de jeito nenhum. Revelado sai só
 * com a MESMA exclusão do perigo (sala escondida pelo mestre ou de camada
 * escondida, silhueta de teto fechado) e só se a região saiu neste recorte —
 * o jogador já conhece a área, então a marca não conta nada do que a névoa esconde.
 */
export function gatilhosDoRecorte({ map, regioes, escondidaPeloMestre }: SalasDoRecorte): PlayerAreaTrigger[] {
  const comoFoi = new Map(regioes.map((r) => [r.id, r.points]))
  return triggersWithRegions(map).flatMap(({ trigger, region }) => {
    const contorno = comoFoi.get(region.id)
    return !trigger.revealed || contorno === undefined || escondidaPeloMestre(region) ? [] : [{ kind: trigger.kind, points: copia(contorno) }]
  })
}

/** O que a tela dela mostra de cada lado da porta. */
interface TelaDela {
  readonly explored: Exploration | undefined
  readonly inClosedRoof: (p: RegionPoint) => boolean
  /** A visão ENVIADA, o pincel de revelar e o cômodo lembrado. */
  readonly naTela: (p: RegionPoint) => boolean
}

/**
 * PORTAS POR ATRAVESSAR. Só porta que saiu no recorte (a secreta já virou
 * parede antes). As amostras são as do explorado da porta (1,5 célula
 * de cada lado, `DOOR_EXPLORED_PROBE_CELLS`): caem numa célula que não cruza
 * a parede, a mesma régua que decide se a porta sai.
 *
 * Um lado conta como conhecido pelo que a TELA DELE mostra, e só por isso:
 * a visão ENVIADA (`sentVision`, sem as paredes da sala secreta, com o
 * pincel), o explorado e o cômodo lembrado; fora do teto fechado (que chega
 * desenhado: a silhueta).
 * Nada de `inHiddenPlace`/`inSecretRoom`/`inUnseenComodo`, nem da visão da
 * autoridade: são do host, e a sala secreta atrás da porta aberta — que a
 * visão enviada mostra como vista — viraria o único sinal, no fio e na
 * tela, de que o mestre esconde algo ali.
 */
export function portasPorAtravessarDoRecorte(paredes: readonly Wall[], grid: number, { explored, inClosedRoof, naTela }: TelaDela): string[] {
  const sonda = (explored?.cell ?? grid) * DOOR_EXPLORED_PROBE_CELLS
  // O explorado CRU (sem a negação da sala secreta de `isPointExploredOpen`): a memória marca a
  // sala secreta fechada como chão vazio (N3), e é assim que a tela dele a mostra.
  const conhecido = (p: RegionPoint): boolean => !inClosedRoof(p) && (naTela(p) || (explored !== undefined && isPointExplored(explored, p)))
  return paredes
    .filter((w) => {
      if (w.door === null || w.door.secret === true) return false
      const lados = doorSamples(w, sonda).slice(1)
      // Porta sem comprimento não tem lados: nada a marcar.
      return lados.length === 2 && !lados.every(conhecido)
    })
    .map((w) => w.id)
}
