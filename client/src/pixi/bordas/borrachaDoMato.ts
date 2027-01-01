/** O GESTO DA BORRACHA DO MATO (01/01/2027, `regras/bordas/semMato.ts`): o mato some, ou volta, debaixo do pincel. Um passe é um Ctrl+Z. */
import { Graphics } from 'pixi.js'
import { lugaresDoPasse } from '../../regras/bordas/semMato'
import { guardarABorracha, RAIO_DA_BORRACHA, useBorrachaDoMato } from '../../stores/borrachaDoMato'
import { useMapStore } from '../../stores/mapStore'
import type { RegionPoint } from '../../types/map'
import { LATAO } from '../bairro/riscos'

const TRACO_PX = 1.5
const ALFA_DO_ARO = 0.14

export interface GestoDaBorrachaDoMato {
  /** O aro do pincel, que segue o ponteiro. */
  readonly aro: Graphics
  naMao: () => boolean
  emGesto: () => boolean
  /** `true` = a borracha está na mão e começou a passar. */
  pegar: (p: RegionPoint) => boolean
  mover: (p: RegionPoint) => void
  soltar: () => void
  pairar: (p: RegionPoint) => void
  destruir: () => void
}

export function criarBorrachaDoMato(): GestoDaBorrachaDoMato {
  const aro = new Graphics()
  let ultimo: RegionPoint | null = null
  let passes = 0

  const naMao = (): boolean => useBorrachaDoMato.getState().passe !== null
  function desenhar(): void {
    aro.clear()
    if (!naMao()) return
    const { map, camera } = useMapStore.getState()
    aro.circle(0, 0, RAIO_DA_BORRACHA[useBorrachaDoMato.getState().tamanho] * map.grid).fill({ color: LATAO, alpha: ALFA_DO_ARO }).stroke({ width: TRACO_PX / camera.scale, color: LATAO })
  }
  function passar(de: RegionPoint, ate: RegionPoint): void {
    const { passe, tamanho } = useBorrachaDoMato.getState()
    const { map, passarABorrachaDoMato } = useMapStore.getState()
    if (passe !== null) passarABorrachaDoMato(lugaresDoPasse(de, ate, RAIO_DA_BORRACHA[tamanho], map.grid), passe, `mato-${passes}`)
  }

  const pararDeOuvirABorracha = useBorrachaDoMato.subscribe((_agora, antes) => {
    // Ela nasce fora do mapa até o ponteiro passar por ele.
    if (antes.passe === null) aro.visible = false
    desenhar()
  })
  const pararDeOuvirOMapa = useMapStore.subscribe((s, antes) => {
    if (s.activeTool !== antes.activeTool || s.map.id !== antes.map.id) guardarABorracha()
    else if (s.camera.scale !== antes.camera.scale && naMao()) desenhar()
  })

  return {
    aro,
    naMao,
    emGesto: () => ultimo !== null,
    pegar(p) {
      if (!naMao()) return false
      passes += 1
      ultimo = { x: p.x, y: p.y }
      passar(ultimo, ultimo)
      return true
    },
    mover(p) {
      if (ultimo === null) return
      const agora = { x: p.x, y: p.y }
      aro.position.copyFrom(agora)
      passar(ultimo, agora)
      ultimo = agora
    },
    soltar() {
      ultimo = null
    },
    pairar(p) {
      if (!naMao()) return
      aro.visible = true
      aro.position.set(p.x, p.y)
    },
    destruir() {
      pararDeOuvirABorracha()
      pararDeOuvirOMapa()
      guardarABorracha()
    },
  }
}
