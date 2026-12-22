import { pintarPedaco, type ChaoDaTextura } from './chaoNoMundo'
import type { RecadoAosPedacos, RespostaDosPedacos } from './pedacosNoWorker'

/**
 * O WEB WORKER DOS PEDAÇOS DO CHÃO (goal de 22/12/2026, bug 104): pinta o
 * pedaço com a mesma conta da página (`pintarPedaco`) e devolve os bytes por
 * transferência. Guarda os chãos que a página mandou (o ladrilho e os números
 * dele) até ela dizer que esqueceu: os mips de cada ladrilho ficam aqui.
 *
 * `self` e `postMessage` são os do worker (o tsconfig do client só traz a lib
 * DOM), como em `texturas/ladrilhos.worker.ts`. Quem fala com ele é só
 * `pedacosNoWorker.ts`, do mesmo pacote: a mensagem é o tipo de lá.
 */
const chaos = new Map<number, ChaoDaTextura>()

function responder(resposta: RespostaDosPedacos, transferir?: ArrayBufferLike): void {
  if (transferir instanceof ArrayBuffer) self.postMessage(resposta, { transfer: [transferir] })
  else self.postMessage(resposta)
}

self.addEventListener('message', (evento: MessageEvent<RecadoAosPedacos>) => {
  const recado = evento.data
  if (recado.tipo === 'chao') {
    chaos.set(recado.numero, recado.chao)
    return
  }
  if (recado.tipo === 'esquecer') {
    chaos.delete(recado.numero)
    return
  }
  const chao = chaos.get(recado.numero)
  try {
    if (chao === undefined) throw new Error('chão desconhecido')
    const pixels = pintarPedaco(chao, recado.pedaco)
    responder({ tipo: 'pedaco', pedido: recado.pedido, pixels }, pixels.buffer)
  } catch {
    responder({ tipo: 'erro', pedido: recado.pedido })
  }
})

// Carregou: a página para de contar o tempo de espera.
responder({ tipo: 'pronto' })
