/** O que o mestre respondeu a um gesto dela. `vez` cresce a cada resposta, para a tela assentar cada uma uma vez só. */
export type RespostaDaLoja = { vez: number; pedido?: string } & (
  | { t: 'mesa' }
  | { t: 'selo'; saldo: number; poupou: number; levou: number; vendeu: number }
  | { t: 'nao'; texto: string }
)
