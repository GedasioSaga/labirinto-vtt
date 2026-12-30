import type { GestoDaCidade } from './gestos'
import { contaDoGesto, type RespostaDaCidade } from './noMapa'
import { criarAtendente, type PedidoDaObra } from './pronta/atender'
import type { LevaDaObra } from './pronta/obra'
import type { CenaDaCidade } from './terreno'

/**
 * O WEB WORKER DA CIDADE (P30): encher um bairro grande leva quase um segundo, e aqui ele não segura a tela. Um só, aberto
 * no primeiro gesto (`stores/cidade/fioDaConta.ts`). O molde é `components/interior/plantas.worker.ts`. A cena vem em texto: a cidade
 * de 10.000 casas copiada como objeto segurava a página pelo dobro do tempo. A CIDADE PRONTA (P35) nasce em levas, a pedido da página.
 */
export interface PedidoDaCidade {
  readonly numero: number
  /** O `cenaEmTexto` do mapa. */
  readonly cena: string
  readonly gesto: GestoDaCidade
}

export type VoltaDaConta = { readonly numero: number; readonly resposta: RespostaDaCidade } | { readonly numero: number; readonly leva: LevaDaObra }

const atender = criarAtendente(() => performance.now())

self.addEventListener('message', (evento: MessageEvent<PedidoDaCidade | PedidoDaObra>) => {
  const pedido = evento.data
  if ('obra' in pedido) {
    const leva = atender(pedido)
    if (leva !== null) self.postMessage({ numero: pedido.numero, leva } satisfies VoltaDaConta)
    return
  }
  // O texto é o `cenaEmTexto` que a página acabou de montar.
  const cena = JSON.parse(pedido.cena) as CenaDaCidade
  self.postMessage({ numero: pedido.numero, resposta: contaDoGesto(cena, pedido.gesto) } satisfies VoltaDaConta)
})
