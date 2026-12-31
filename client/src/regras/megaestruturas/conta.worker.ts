import type { EscolhasDaMega } from '../../types/mapa/megaestruturas'
import type { PlantaDaMega } from './obra'
import { plantaDaMega } from './planta'

/** O WEB WORKER DAS MEGAESTRUTURAS: a planta da maior delas leva um tempo, e aqui ela não segura a tela. Só ele é aberto no primeiro pedido. */
export interface PedidoDaConta {
  readonly numero: number
  readonly escolhas: EscolhasDaMega
}
export interface VoltaDaConta {
  readonly numero: number
  readonly planta: PlantaDaMega
}

self.addEventListener('message', (evento: MessageEvent<PedidoDaConta>) => {
  const { numero, escolhas } = evento.data
  self.postMessage({ numero, planta: plantaDaMega(escolhas) } satisfies VoltaDaConta)
})
