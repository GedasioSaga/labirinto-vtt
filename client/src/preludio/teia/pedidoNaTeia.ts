/** Quem a Teia mostra no centro ao abrir ("Ver na Teia", na página do verbete). Vale para a próxima abertura, uma vez só. */
let pedido: string | null = null

export function pedirNaTeia(verbeteId: string | null): void {
  pedido = verbeteId
}

export function pedidoNaTeia(): string | null {
  return pedido
}
