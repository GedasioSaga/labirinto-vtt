/**
 * O MAPA COMO A MESA O CONHECE, para contar as bordas vivas da jogadora (22/12/2026, itens 6 e 7).
 *
 * O segredo vazaria pela FALTA: contado com o rio secreto e depois só escondido, sobraria uma faixa sem mato no formato do
 * rio. Então o que o jogador não pode saber sai do mapa ANTES da conta, e o mapa com e sem o segredo dá a mesma lista.
 * A porta secreta vira parede lisa, e a parede da sala secreta, o disfarce que ele já recebe (`paredesDaPortaSecreta.ts`).
 *
 * O QUE SAI é o que o recorte nunca entrega a ela por ser segredo, pela MESMA régua dele, item a item (`lib/fogFilter.ts` e
 * as fases de `lib/nevoa/`). Régua mais frouxa aqui desenha o segredo em mato: o balde de área da sala secreta contava como
 * trilha, e o capim nascia em volta dele. Régua mais dura planta em cima da trilha que ela recebeu.
 *
 * A lista em que nada saiu volta pela mesma referência: a conta do mestre, já feita, serve para a mesa. Pura.
 */
import { curvaGuardada } from '../../lib/agua/forma'
import { moraEm } from '../../lib/agua/recorte'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { dentroOuNaBorda } from '../../lib/faixasDoPoligono'
import { drawingSamplePoints, floorPieceSamples, stairSamples, wallSamples } from '../../lib/nevoa/amostras'
import { boxOf, boxRings, type BoxedRing } from '../../lib/nevoa/caixas'
import { disguisedSecretBorderWalls, secretDoorAsWall } from '../../lib/nevoa/paredesDaPortaSecreta'
import { wallStepSamples } from '../../lib/nevoa/pincelNoChao'
import { secretRoomsOf } from '../../lib/nevoa/salaSecreta'
import { caminhoMoraEm } from '../../lib/penhasco'
import { pointOnPolygonBorder } from '../../lib/roomNesting'
import { areaPassaPorParede } from '../../lib/texturas'
import type { MapData, PinceladaDeTextura, Region, RegionPoint, Wall } from '../../types/map'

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

/** Parede solta (sem `regionId`) dentro da sala secreta fechada, e não só na borda: `insideClosedSecretRoom` do recorte. */
function soltaNaSecreta(parede: Wall, secretas: readonly BoxedRing[]): boolean {
  const pontas = boxOf([{ x: parede.x1, y: parede.y1 }, { x: parede.x2, y: parede.y2 }])
  if (pontas === null) return false
  return secretas.some((sala) => {
    if (pontas.minX < sala.minX || pontas.maxX > sala.maxX || pontas.minY < sala.minY || pontas.maxY > sala.maxY) return false
    const pontos = wallStepSamples(parede) ?? wallSamples(parede)
    return pontos.every((p) => dentroOuNaBorda(p, sala.ring)) && pontos.some((p) => !pointOnPolygonBorder(p, sala.ring))
  })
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
  const secretas = boxRings(secretRoomsOf(map).flatMap((r) => (secretRoomIds.has(r.id) ? [r.points] : [])))
  const naSecreta = (p: RegionPoint): boolean => moraEmSalaSecreta([p])
  const disfarces = disguisedSecretBorderWalls(map.walls, secretRoomIds, playerRegions)
  const daSalaSecreta = (w: Wall): boolean => w.regionId !== undefined && secretRoomIds.has(w.regionId)
  const foraDaVista = (w: Wall): boolean => w.hidden === true || !camadas.jogadorVeItem('parede', w)
  const mudaDeCara = (w: Wall): boolean => disfarces.has(w) || daSalaSecreta(w) || w.door?.secret === true || foraDaVista(w) || soltaNaSecreta(w, secretas)
  // `denunciaSegredo` do recorte: a área que encosta na sala secreta, ou cujo contorno corre numa parede que ela não recebe.
  const paredesEscondidas = map.walls.filter((w) => daSalaSecreta(w) || foraDaVista(w))
  const denuncia = (pontos: readonly RegionPoint[]): boolean =>
    pontos.some((p) => secretas.some((sala) => dentroOuNaBorda(p, sala.ring))) || areaPassaPorParede(pontos, paredesEscondidas, map.grid, map.walls)
  const texturaEscondida = (t: PinceladaDeTextura): boolean => {
    if (t.tipo === 'pincel' || t.tipo === 'borracha') return moraEmSalaSecreta(t.pontos)
    return t.tipo !== 'sala' && t.alvo.tipo === 'area' && denuncia(t.alvo.pontos)
  }
  const limpo: MapData = {
    ...map,
    floor: soAs(map.floor, (p) => p.hidden !== true && camadas.jogadorVeItem('peca', p) && !moraEmSalaSecreta(floorPieceSamples(p))),
    texturas: map.texturas === undefined ? undefined : soAs(map.texturas, (t) => !texturaEscondida(t)),
    regions: soAs(map.regions, (r) => r.hidden !== true && !secretRoomIds.has(r.id) && camadas.jogadorVeItem('regiao', r)),
    drawings: soAs(map.drawings, (d) => d.secret !== true && camadas.jogadorVeItem('desenho', d) && !moraEmSalaSecreta(drawingSamplePoints(d))),
    walls: !map.walls.some(mudaDeCara)
      ? map.walls
      : map.walls.flatMap((w) => {
          if (foraDaVista(w)) return []
          const disfarce = disfarces.get(w)
          if (disfarce !== undefined) return disfarce.map(aMesma)
          if (daSalaSecreta(w) || soltaNaSecreta(w, secretas)) return []
          return w.door?.secret === true ? [aMesma(secretDoorAsWall(w))] : [w]
        }),
    aguas: map.aguas === undefined ? undefined : veOChao ? soAs(map.aguas, (a) => a.secret !== true && !moraEm(curvaGuardada(a, map.grid), naSecreta)) : [],
    stairs: soAs(map.stairs, (s) => s.secret !== true && s.hidden !== true && camadas.jogadorVeItem('escada', s) && !stairSamples(s).some(naSecreta)),
    penhascos: map.penhascos === undefined ? undefined : soAs(map.penhascos, (p) => !caminhoMoraEm(p, naSecreta)),
  }
  guardados.push({ chaves, limpo })
  if (guardados.length > MAPAS_GUARDADOS) guardados.shift()
  return limpo
}
