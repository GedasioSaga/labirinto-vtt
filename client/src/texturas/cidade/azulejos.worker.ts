import { criarPintor, type AndarDaCidade, type CenaDoPintor } from './pintor'

/**
 * O WEB WORKER DOS AZULEJOS DA CIDADE (P30): a mesma conta do pintor, fora da página. Quem abre e reparte os pedidos é
 * `azulejosNoWorker.ts`.
 */
export type PedidoAoPintor =
  // A cena vai em texto: copiado para os três workers, custa à página um terço do que custava o objeto.
  | { readonly tipo: 'cena'; readonly versao: number; readonly cena: string }
  | { readonly tipo: 'pintar'; readonly chave: string; readonly andar: AndarDaCidade; readonly nivel: number; readonly i: number; readonly j: number }

export interface AzulejoPintado {
  readonly chave: string
  /** A cena em que foi pintado: o de antes da última troca ainda serve de fundo, mas se pede outro. */
  readonly versao: number
  readonly pixels: Uint8Array | null
}

const pintor = criarPintor()
let versao = 0

self.addEventListener('message', (evento: MessageEvent<PedidoAoPintor>) => {
  const p = evento.data
  if (p.tipo === 'cena') {
    versao = p.versao
    // O texto é o `JSON.stringify` da cena que a própria página acabou de montar (`azulejosNoWorker.ts`).
    pintor.trocarCena(JSON.parse(p.cena) as CenaDoPintor)
    return
  }
  const pixels = pintor.pintarAzulejo(p.andar, p.nivel, p.i, p.j)
  self.postMessage({ chave: p.chave, versao, pixels } satisfies AzulejoPintado, { transfer: pixels === null ? [] : [pixels.buffer] })
})
