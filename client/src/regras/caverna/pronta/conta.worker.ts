import type { MapData } from '../../../types/map'
import { fazerAPronta, type PedidoDaCaverna, type ProntaFeita } from './fazer'

/**
 * O WEB WORKER DA CAVERNA PRONTA: a caverna inteira leva de meio a três segundos, e aqui ela não segura a tela. Um só, aberto no primeiro
 * clique (`stores/cavernaPronta.ts`). O molde é `regras/cidade/conta.worker.ts`.
 */
export interface PedidoAoFio {
  readonly numero: number
  readonly map: MapData
  readonly pedido: PedidoDaCaverna
}
export interface VoltaDoFio {
  readonly numero: number
  readonly feita: ProntaFeita
}

self.addEventListener('message', ({ data: { numero, map, pedido } }: MessageEvent<PedidoAoFio>) => {
  self.postMessage({ numero, feita: fazerAPronta(map, pedido, () => crypto.randomUUID()) } satisfies VoltaDoFio)
})
