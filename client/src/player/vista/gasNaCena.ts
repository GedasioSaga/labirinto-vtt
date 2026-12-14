/** O GÁS DA SALA DA FICHA na cena do jogador (`pixi/gasDoPerigo.ts`): onde ele entra na pilha e o nome da sala por cima dele. */
import { Container } from 'pixi.js'
import type { MapData, Region, RegionPoint } from '../../types/map'
import type { OlharDaVisao } from '../../lib/fogFilter'
import { pointInRing } from '../../lib/floorContour'
import type { PlayerHazard } from '../../lib/hazards'
import { createRoomNamesRenderer, roomLabelPosition, type LabelObstacle, type RoomNamesRenderer } from '../../pixi/drawRoomNames'
import { ehGas, olhosNaSala, type PerigosDasSalas } from '../../pixi/gasDoPerigo'
import type { GasNaPenumbra, MapaDePenumbra } from '../../pixi/mapaDePenumbra'
import type { Scene } from './cena'

/** A etiqueta por cima do gás: apagada, como o resto do lembrado, mas legível. */
const ALFA_DO_NOME_NO_GAS = 0.78

export interface NomesNoGas {
  container: Container
  renderer: RoomNamesRenderer
}

/**
 * O gás da sala da ficha vai na faixa da penumbra, ACIMA dela (embaixo, a borda
 * redonda do alcance recortava o gás numa bola) e ainda sob o nunca visto. Com
 * ele fechado, a etiqueta da sala sumia: ela se repete por cima, apagada.
 */
export function porGasNaPenumbra(camada: Container, perigos: PerigosDasSalas, penumbra: MapaDePenumbra | null): NomesNoGas {
  const container = new Container()
  if (penumbra !== null) perigos.usarPenumbra(penumbra.campos)
  container.label = 'nomesNoGas'
  container.eventMode = 'none'
  container.interactiveChildren = false
  container.alpha = ALFA_DO_NOME_NO_GAS
  camada.addChild(perigos.daSala, container)
  return { container, renderer: createRoomNamesRenderer() }
}

/** A memória de `gasDaPenumbra`: os mesmos perigos e olhares devolvem a mesma referência, e a penumbra não se refaz. */
export interface GasNaPenumbraMemo {
  perigos: readonly PlayerHazard[]
  olhares: readonly OlharDaVisao[] | undefined
  gas: GasNaPenumbra | undefined
}

/** As salas com gás em que o jogador tem ficha, e essas fichas: ali quem escurece é o gás, e não a borda do alcance. */
export function gasDaPenumbra(scene: Scene, perigos: readonly PlayerHazard[], olhares: readonly OlharDaVisao[] | undefined): GasNaPenumbra | undefined {
  const memo = scene.gasDaPenumbra
  if (memo !== null && memo.perigos === perigos && memo.olhares === olhares) return memo.gas
  const salas: RegionPoint[][] = []
  const fichas = new Set<OlharDaVisao>()
  for (const perigo of olhares === undefined ? [] : perigos) {
    const dentro = ehGas(perigo) ? (olhares ?? []).filter((o) => olhosNaSala(perigo, [o]).length > 0) : []
    if (dentro.length === 0) continue
    salas.push(perigo.points)
    for (const o of dentro) fichas.add(o)
  }
  const gas = salas.length === 0 ? undefined : { salas, fichas: [...fichas] }
  scene.gasDaPenumbra = { perigos, olhares, gas }
  return gas
}

/** As etiquetas das salas com gás, por cima dele (nenhuma = nada desenhado). */
export function redrawNomesNoGas(scene: Scene, map: MapData, regioes: Region[], perigos: readonly PlayerHazard[], obstaculos: readonly LabelObstacle[]): void {
  const salas = scene.penumbra === null ? [] : perigos.filter(ehGas)
  const comGas = salas.length === 0 ? [] : regioes.filter((r) => salas.some((s) => pointInRing(roomLabelPosition(r), s.points)))
  scene.nomesNoGas.renderer.draw(scene.nomesNoGas.container, comGas, map.grid, scene.camera.scale, obstaculos)
}
