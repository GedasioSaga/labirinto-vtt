/**
 * O QUE A LINHA DO TEMPO MOSTRA AO ABRIR, pedido por outra página do Prelúdio
 * (o bloco "Na linha do tempo" do verbete): um evento, ou o formulário de um
 * evento novo já com o verbete dentro. Vale para a próxima abertura e uma vez
 * só: voltar à linha pelo "‹" não abre o formulário de novo.
 */
export type PedidoNaLinha = { readonly t: 'evento'; readonly eventoId: string; readonly campanha: string } | { readonly t: 'novo'; readonly verbeteId: string; readonly campanha: string }

let pedido: PedidoNaLinha | null = null

export function pedirNaLinha(novo: PedidoNaLinha | null): void {
  pedido = novo
}

export function pedidoNaLinha(): PedidoNaLinha | null {
  return pedido
}
