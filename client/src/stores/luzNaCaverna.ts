import { avisarCamadaOculta, avisarCamadaTravada } from '../lib/avisoCamadaTravada'
import { isLayerLocked, isLayerVisible } from '../lib/layers'
import { criarLuz } from '../regras/caverna/luzDaCaverna'
import type { LayerId, RegionPoint } from '../types/map'
import { useFerramentaDaCaverna } from './ferramentaDaCaverna'
import { useMapStore } from './mapStore'

/** A luz da caverna é um objeto: mora na camada deles. */
const CAMADA_DA_LUZ: LayerId = 'objetos'

/**
 * O clique do modo Luz da Caverna: a luz do cartão nasce ali e fica escolhida, para o cartão mudar a que acabou de sair. Camada travada ou
 * escondida avisa e não põe, como na ferramenta Objetos (`mobiliaNoPonto.ts`). `false` = não pôs.
 */
export function porLuzNaCaverna(ponto: RegionPoint, novoId: () => string = () => crypto.randomUUID()): boolean {
  const { map, pisoAtivo, addProp } = useMapStore.getState()
  if (isLayerLocked(map.lockedLayers, CAMADA_DA_LUZ)) {
    avisarCamadaTravada(CAMADA_DA_LUZ)
    return false
  }
  if (!isLayerVisible(map.hiddenLayers, CAMADA_DA_LUZ)) {
    avisarCamadaOculta(CAMADA_DA_LUZ)
    return false
  }
  const { tipoDeLuz, luzes, tocar } = useFerramentaDaCaverna.getState()
  const luz = criarLuz(tipoDeLuz, luzes[tipoDeLuz], ponto, map, pisoAtivo, novoId())
  addProp(luz)
  tocar({ que: 'luz', id: luz.id })
  return true
}
