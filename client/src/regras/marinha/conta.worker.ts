import type { EscolhasDaBase } from '../../types/mapa/marinha'
import type { PlantaDaBase } from './obra'
import { plantaDaBase } from './planta'

/** O WEB WORKER DAS BASES DA MARINHA: a planta da ilha leva meio segundo, e aqui ela não segura a tela. Só ele é aberto no primeiro pedido. */
export interface PedidoDaBase {
  readonly numero: number
  readonly escolhas: EscolhasDaBase
}
export interface VoltaDaBase {
  readonly numero: number
  readonly planta: PlantaDaBase
}

self.addEventListener('message', (evento: MessageEvent<PedidoDaBase>) => {
  const { numero, escolhas } = evento.data
  self.postMessage({ numero, planta: plantaDaBase(escolhas) } satisfies VoltaDaBase)
})
