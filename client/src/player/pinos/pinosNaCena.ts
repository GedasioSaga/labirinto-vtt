/**
 * OS PINOS NOVOS NA TELA DELA: pinta a vista do recorte pela camada comum (`pixi/pinos/camadaDePinos.ts`), chama atenção para o pino que ela nunca
 * teve na tela e responde o que está debaixo do dedo. Pino de antes (sem `estilo`) não passa por aqui.
 */
import { visiblePins } from '../../lib/layers'
import type { CamadaDePinos } from '../../pixi/pinos/camadaDePinos'
import { MAX_SCALE, zoomToScale, type Point } from '../../pixi/world'
import { temEstilo, vistaDaJogadora } from '../../regras/pinos/vista'
import type { MapData, Pin } from '../../types/map'
import type { Scene } from '../vista/cena'
import { applyCamera } from '../vista/cameraDaCena'

/** A cor da onda do pino que acabou de aparecer: a do ponto de novo. */
const COR_DO_NOVO = '#ffd27a'
const APROXIMA_O_MONTE = 1.9

/** O que esta tela já mostrou, por cena: o pino novo só crava na frente dela se chegar depois. */
const mostrados = new WeakMap<CamadaDePinos, { mapa: string; ids: Set<string> }>()

export const pinosDeAntes = (pins: Pin[]): Pin[] => (pins.some(temEstilo) ? pins.filter((pin) => pin.estilo === undefined) : pins)

/** Pinta os novos e devolve os de antes. */
export function pintarPinosNovos(scene: Scene, map: Pick<MapData, 'id' | 'grid' | 'fiosVistos'>, pins: Pin[]): Pin[] {
  const { pinosNovos: camada } = scene
  if (camada.no.parent !== scene.pins) scene.pins.addChild(camada.no)
  const novos = pins.filter(temEstilo)
  camada.mostrar(vistaDaJogadora(map, novos), map.grid)
  const antes = mostrados.get(camada)
  if (antes?.mapa !== map.id) {
    mostrados.set(camada, { mapa: map.id, ids: new Set(novos.map(({ id }) => id)) })
    return pinosDeAntes(pins)
  }
  for (const pin of novos) {
    if (antes.ids.has(pin.id)) continue
    antes.ids.add(pin.id)
    if (pin.naMesa?.estado !== 'novo') continue
    camada.animar(pin.id, 'crava')
    camada.onda(pin, COR_DO_NOVO)
  }
  return pinosDeAntes(pins)
}

/** O pino novo debaixo do ponto do mundo, se a camada dele está à vista. */
export function pinoNovoNoPonto(scene: Scene, map: Pick<MapData, 'pins' | 'hiddenLayers'>, ponto: Point): string | null {
  const id = scene.pinosNovos.pinoEm(ponto)
  return id !== null && visiblePins(map.pins ?? [], map.hiddenLayers).some((pin) => pin.id === id) ? id : null
}

/** O toque no monte: abre em leque ou aproxima. `true` = o toque parou aqui. */
export function tocarNosPinos(scene: Scene, screenX: number, screenY: number): boolean {
  return scene.pinosNovos.tocar(scene.world.toLocal({ x: screenX, y: screenY }), () => {
    const { scale } = scene.camera
    if (scale >= MAX_SCALE * 0.98) return false
    scene.camera = zoomToScale(scene.camera, { x: screenX, y: screenY }, Math.min(MAX_SCALE, scale * APROXIMA_O_MONTE))
    applyCamera(scene)
    return true
  })
}
