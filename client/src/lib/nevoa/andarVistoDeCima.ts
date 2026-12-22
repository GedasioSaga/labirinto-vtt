/**
 * O ANDAR VISTO DE CIMA (a abertura "Olhar para baixo", `regras/olharParaBaixo.ts`): a planta e as fichas do andar de
 * baixo sem o que o recorte de sempre esconde. A abertura lia o mapa cru, e o NPC da sala secreta, da zona oculta ou de
 * outro piso aparecia nela (bug de 22/12/2026).
 *
 * As peças do corte são as do `recorteDoGrupo` (`lib/fogFilter.ts`): o térreo (como todo andar em que ninguém dela
 * está), a camada que os jogadores não veem, a zona oculta como chão e a sala secreta fechada, com a porta secreta e a
 * borda disfarçadas de parede. O teto de construção não entra: a abertura é o furo nele. A névoa também não: ver um
 * andar que ela não conhece é para isso que a abertura serve.
 *
 * Quem chama: `net/vistaDoPredioNoHost.ts` (o fio dela) e `components/vista/ContornoDaAberturaNoMapa.tsx` (a miniatura
 * do mestre, que mostra o que qualquer jogador veria: sem zona revelada só a um nem sala descoberta).
 */
import type { MapData, Wall } from '../../types/map'
import { contextoDeCamadas } from '../camadas/consulta'
import { mapaDoPiso } from '../pisos'
import { pointInPolygonInclusive } from '../roomNesting'
import { wallSamples } from './amostras'
import { comCamadaApagadaOcultaDoJogador } from './escondidoDosJogadores'
import { faseDasSalasSecretas } from './faseDasSalasSecretas'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { disguisedSecretBorderWalls, mergeSecretDoorSeams, secretDoorAsWall } from './paredesDaPortaSecreta'
import { isUsablePolygon, strictlyInside } from './salaSecreta'
import { mapaSemOQueMoraNaZona } from './zonaComoChao'

const NENHUMA: ReadonlySet<string> = new Set()

export interface QuemOlhaDeCima {
  /** As fichas de jogador: seguem à vista dentro da zona oculta, como no recorte (0.6.39). */
  fichasDeJogador?: ReadonlySet<string>
  /** "Revelar para…": a zona que o mestre abriu só a ela. */
  zonaReveladaAEla?: (zoneId: string) => boolean
  /** As salas secretas deste andar que ela já achou. */
  salasDescobertas?: ReadonlySet<string>
}

export function andarVistoDeCima(andar: MapData, quem: QuemOlhaDeCima = {}): Pick<MapData, 'regions' | 'walls' | 'tokens'> {
  const comAZona = comCamadaApagadaOcultaDoJogador(mapaDoPiso(andar, 0))
  const zonas = faseDasZonasOcultas({ map: comAZona, revealedToPlayer: quem.zonaReveladaAEla ?? (() => false) })
  const map =
    zonas.zones.length === 0
      ? comAZona
      : mapaSemOQueMoraNaZona({ map: comAZona, mapaInteiro: comAZona, remembered: undefined, zonas, fichasQueFicam: quem.fichasDeJogador ?? NENHUMA }).map
  // Ninguém dela está lá: só o que ela já descobriu abre.
  const { secretRooms, secretRoomIds, inSecretRoom, playerRegions } = faseDasSalasSecretas({
    cegas: new Set(),
    discoveredSecretRooms: quem.salasDescobertas,
    limitesDaVisao: new Map(),
    map,
    olhoDeCima: true,
    ownTokens: [],
    radiusByToken: new Map(),
  })
  const camadas = contextoDeCamadas(map)

  const portasSecretas = new Set(map.walls.filter((w) => w.door?.secret === true).map((w) => w.id))
  const lisas = portasSecretas.size > 0 ? map.walls.map(secretDoorAsWall) : map.walls
  const disfarce = disguisedSecretBorderWalls(lisas, secretRoomIds, playerRegions)
  const conhecidas = mergeSecretDoorSeams(disfarce.size === 0 ? lisas : lisas.flatMap((w) => disfarce.get(w) ?? [w]), portasSecretas)
  const fechadas = secretRooms.filter((r) => isUsablePolygon(r.points))
  /** A parede da sala secreta fechada, ou a solta lá dentro sem o vínculo dela. */
  const daSalaSecreta = (w: Wall): boolean =>
    (w.regionId !== undefined && secretRoomIds.has(w.regionId)) ||
    fechadas.some((r) => {
      const amostras = wallSamples(w)
      return amostras.every((p) => pointInPolygonInclusive(p, r.points)) && amostras.some((p) => strictlyInside(r.points, p))
    })

  return {
    regions: map.regions.filter((r) => !secretRoomIds.has(r.id) && camadas.jogadorVeItem('regiao', r)),
    walls: conhecidas.filter((w) => w.hidden !== true && !daSalaSecreta(w) && camadas.jogadorVeItem('parede', w)),
    tokens: map.tokens.filter((t) => t.hidden !== true && t.secret !== true && camadas.jogadorVeItem('ficha', t) && !inSecretRoom({ x: t.x, y: t.y })),
  }
}
