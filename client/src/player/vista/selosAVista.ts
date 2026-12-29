/** O SELO DO BAÚ, DA CAIXA, DO BARRIL E DO COFRE na tela do jogador: uma conta só para o desenho e para o toque (28/12/2026). */
import { visiblePins, visibleProps } from '../../lib/layers'
import { pinSizeScale } from '../../lib/pins'
import { selosDosObjetos, type SeloDoObjeto } from '../../pixi/selosDosObjetos'
import type { MapData, Prop, RegionPoint } from '../../types/map'
import { folhagemFechada } from './copasNaCena'

/** O que a conta lê do recorte de agora. */
interface RecorteDeAgora {
  readonly map: MapData
  readonly vision: readonly (readonly RegionPoint[])[]
  readonly ownTokens: readonly string[]
}

interface SelosAVista {
  /** Os objetos das camadas à mostra que a copa fechada não esconde: o selo mora por cima de tudo, e o do escondido o entregava (item 20). */
  readonly objetos: readonly Prop[]
  readonly selos: readonly SeloDoObjeto[]
  /** O fator de tela dos pinos com que os selos saem. */
  readonly k: number
}

export function selosAVista({ map, vision, ownTokens }: RecorteDeAgora, cameraScale: number): SelosAVista {
  const k = pinSizeScale(cameraScale)
  const naFolhagem = folhagemFechada(map, ownTokens, vision)
  const props = visibleProps(map.props, map.hiddenLayers)
  const objetos = naFolhagem === null ? props : props.filter((p) => !naFolhagem(p))
  return { objetos, selos: selosDosObjetos(objetos, vision, k, { vistaDosMoveis: map.vistaDosMoveis, estiloVisual: map.estiloVisual, props, pinos: visiblePins(map.pins ?? [], map.hiddenLayers) }), k }
}
