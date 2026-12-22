/**
 * O MAPA COMO A MESA O CONHECE, para contar as bordas vivas da jogadora (22/12/2026, itens 6 e 7).
 *
 * O segredo vazaria pela FALTA: contado com o rio secreto e depois só escondido, sobraria uma faixa sem mato no formato do
 * rio. Então o que o jogador não pode saber sai do mapa ANTES da conta, e o mapa com e sem o segredo dá a mesma lista.
 * A porta secreta vira parede lisa, e a parede da sala secreta, o disfarce que ele já recebe (`paredesDaPortaSecreta.ts`).
 *
 * A lista em que nada saiu volta pela mesma referência: a conta do mestre, já feita, serve para a mesa. Pura.
 */
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { pieceBounds } from '../../lib/floorSdf'
import { disguisedSecretBorderWalls, secretDoorAsWall } from '../../lib/nevoa/paredesDaPortaSecreta'
import type { FloorPiece, MapData, PinceladaDeTextura, Region, RegionPoint, Wall } from '../../types/map'

export interface SegredosDaMesa {
  readonly secretRoomIds: ReadonlySet<string>
  readonly playerRegions: readonly Region[]
  /** A maioria dos pontos mora em sala secreta fechada para ele? */
  readonly moraEmSalaSecreta: (pontos: readonly RegionPoint[]) => boolean
}

const MAPAS_GUARDADOS = 6
const PAREDES_GUARDADAS = 2000

const guardados: { readonly chaves: readonly unknown[]; readonly limpo: MapData }[] = []
const paredesFeitas = new Map<string, Wall>()

function soAs<T>(lista: T[], fica: (item: T) => boolean): T[] {
  const ficam = lista.filter(fica)
  return ficam.length === lista.length ? lista : ficam
}

/** A parede disfarçada nasce de novo a cada recorte: a de mesmo conteúdo volta a mesma, e o bloco não é refeito. */
function aMesma(parede: Wall): Wall {
  const chave = JSON.stringify(parede)
  const antes = paredesFeitas.get(chave)
  if (antes !== undefined) return antes
  if (paredesFeitas.size >= PAREDES_GUARDADAS) paredesFeitas.clear()
  paredesFeitas.set(chave, parede)
  return parede
}

function pontosDoChao(peca: FloorPiece): RegionPoint[] {
  if (peca.shape.kind === 'corridor') return peca.shape.points
  // Por dentro da caixa: os cantos da peça que forra a sala caem em cima do contorno dela.
  const { minX, minY, maxX, maxY } = pieceBounds(peca)
  return [0.25, 0.5, 0.75].flatMap((u) => [0.25, 0.5, 0.75].map((v) => ({ x: minX + (maxX - minX) * u, y: minY + (maxY - minY) * v })))
}

export function limparParaAMesa(map: MapData, { secretRoomIds, playerRegions, moraEmSalaSecreta }: SegredosDaMesa): MapData {
  const camadas = contextoDeCamadas(map)
  const chaves = [
    map.floor, map.texturas, map.regions, map.drawings, map.walls, map.aguas, map.stairs, map.penhascos, map.bordas, map.id, map.grid, map.width, map.height,
    map.hiddenLayers, map.ocultasDoJogador, map.versaoDasCamadas, map.modeloCamadas, [...secretRoomIds].sort().join(), playerRegions.map((r) => r.id).join(),
  ]
  const pronto = guardados.find((g) => g.chaves.every((v, i) => Object.is(v, chaves[i])))
  if (pronto !== undefined) return pronto.limpo

  const veOChao = camadas.jogadorVe('chao')
  const moraNaTextura = (t: PinceladaDeTextura): boolean => (t.tipo === 'pincel' || t.tipo === 'borracha') && moraEmSalaSecreta(t.pontos)
  const disfarces = disguisedSecretBorderWalls(map.walls, secretRoomIds, playerRegions)
  const daSalaSecreta = (w: Wall): boolean => w.regionId !== undefined && secretRoomIds.has(w.regionId)
  const mudaDeCara = (w: Wall): boolean => disfarces.has(w) || daSalaSecreta(w) || w.door?.secret === true || w.hidden === true || !camadas.jogadorVeItem('parede', w)
  const limpo: MapData = {
    ...map,
    floor: soAs(map.floor, (p) => p.hidden !== true && camadas.jogadorVeItem('peca', p) && !moraEmSalaSecreta(pontosDoChao(p))),
    texturas: map.texturas === undefined ? undefined : soAs(map.texturas, (t) => !moraNaTextura(t)),
    regions: soAs(map.regions, (r) => r.hidden !== true && !secretRoomIds.has(r.id)),
    drawings: soAs(map.drawings, (d) => d.secret !== true && camadas.jogadorVeItem('desenho', d) && !(d.kind === 'path' && moraEmSalaSecreta(d.points))),
    walls: !map.walls.some(mudaDeCara)
      ? map.walls
      : map.walls.flatMap((w) => {
          if (w.hidden === true || !camadas.jogadorVeItem('parede', w)) return []
          const disfarce = disfarces.get(w)
          if (disfarce !== undefined) return disfarce.map(aMesma)
          if (daSalaSecreta(w)) return []
          return w.door?.secret === true ? [aMesma(secretDoorAsWall(w))] : [w]
        }),
    aguas: map.aguas === undefined ? undefined : veOChao ? soAs(map.aguas, (a) => a.secret !== true && !moraEmSalaSecreta(a.pontos)) : [],
    stairs: soAs(map.stairs, (s) => s.secret !== true && s.hidden !== true && camadas.jogadorVeItem('escada', s)),
    penhascos: map.penhascos === undefined ? undefined : soAs(map.penhascos, (p) => !moraEmSalaSecreta(p.pontos)),
  }
  guardados.push({ chaves, limpo })
  if (guardados.length > MAPAS_GUARDADOS) guardados.shift()
  return limpo
}
