import type { GestoDoBairro } from './gestos'
import { contaDoGesto } from './noMapa'
import type { CenaDaCidade } from './terreno'

/**
 * O WEB WORKER DA CIDADE (P30): encher um bairro grande leva quase um segundo, e aqui ele não segura a tela. Um só, aberto
 * no primeiro gesto (`stores/cidade/fazerACidade.ts`). O molde é `components/interior/plantas.worker.ts`.
 */
export interface PedidoDaCidade {
  readonly numero: number
  readonly cena: CenaDaCidade
  readonly gesto: GestoDoBairro
}

self.addEventListener('message', (evento: MessageEvent<PedidoDaCidade>) => {
  const { numero, cena, gesto } = evento.data
  self.postMessage({ numero, resposta: contaDoGesto(cena, gesto) })
})
