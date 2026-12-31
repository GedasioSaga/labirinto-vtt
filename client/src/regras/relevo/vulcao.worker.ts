import type { MapData } from '../../types/map'
import type { RelevoNoMapa } from './noMapa'
import { porVulcao, type OndeNasce, type PedidoDoVulcao } from './vulcao'

/**
 * O WEB WORKER DO VULCÃO: achar por onde a lava desce, num mapa cheio, segurava a tela. Um só, aberto no primeiro vulcão
 * (`stores/vulcaoPronto.ts`). O molde é `regras/caverna/pronta/conta.worker.ts`.
 */
export interface VulcaoAoFio {
  readonly numero: number
  readonly map: MapData
  readonly piso: number
  readonly pedido: PedidoDoVulcao
  readonly onde: Pick<OndeNasce, 'lugar' | 'semente'>
}
export interface VulcaoDoFio {
  readonly numero: number
  readonly feito: RelevoNoMapa
}

self.addEventListener('message', ({ data: { numero, map, piso, pedido, onde } }: MessageEvent<VulcaoAoFio>) => {
  self.postMessage({ numero, feito: porVulcao(map, piso, pedido, onde) } satisfies VulcaoDoFio)
})
