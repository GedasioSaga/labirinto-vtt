/**
 * O TRABALHADOR QUE PINTA as peças vistas de cima (22/12/2026, item 16), no molde de `texturas/ladrilhos.worker.ts`:
 * recebe o pedido, pinta com a mesma conta da página e devolve os pixels por transferência. Um pedido por vez: a ordem
 * é da fila da página (`arteDosPintados.ts`).
 *
 * `self` e `postMessage` são os do trabalhador (o tsconfig do client só traz a lib DOM, onde `self` é a janela; as
 * chamadas usadas aqui têm a mesma forma nos dois).
 */
import type { PedidoDePintura, RespostaDaPintura } from './arteDosPintados'
import { desenhoDoTipo } from './indice'
import { pintarNoQuadro } from './pintarNoQuadro'

const LADO_MAXIMO = 2048

function responder(resposta: RespostaDaPintura, transferir: Transferable[] = []): void {
  self.postMessage(resposta, { transfer: transferir })
}

function ehPedido(valor: unknown): valor is PedidoDePintura {
  if (typeof valor !== 'object' || valor === null) return false
  if (!('pedido' in valor && 'id' in valor && 'variante' in valor && 'lado' in valor)) return false
  const { pedido, id, variante, lado } = valor
  return Number.isSafeInteger(pedido) && typeof id === 'string' && Number.isSafeInteger(variante) && typeof lado === 'number' && Number.isSafeInteger(lado) && lado > 0 && lado <= LADO_MAXIMO
}

function pintar(pedido: PedidoDePintura): Uint8ClampedArray | null {
  const peca = desenhoDoTipo(pedido.id)
  if (peca === undefined) return null
  const passos = pintarNoQuadro(peca, pedido.variante, pedido.lado)
  for (;;) {
    const passo = passos.next()
    if (passo.done === true) return passo.value
  }
}

self.addEventListener('message', (evento) => {
  const pedido: unknown = evento.data
  if (!ehPedido(pedido)) return
  let pixels: Uint8ClampedArray | null = null
  try {
    pixels = pintar(pedido)
  } catch (erro) {
    console.warn('[carimbos] o desenho falhou', pedido.id, erro)
  }
  if (pixels === null) responder({ tipo: 'erro', pedido: pedido.pedido })
  else responder({ tipo: 'pintada', pedido: pedido.pedido, pixels }, pixels.buffer instanceof ArrayBuffer ? [pixels.buffer] : [])
})

// Carregou: a página para de contar o tempo de espera e abre os outros, se a fila pedir.
responder({ tipo: 'pronto' })
