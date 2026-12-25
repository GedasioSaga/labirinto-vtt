import { gerarNaCasa, oQueCabeNaCasa, pedidoDoFio } from './geracaoDasPlantas'

/**
 * O WEB WORKER DAS PLANTAS DA CASA (P7a): o gerador (`gerarPlantas`, de meio a um segundo e meio na casa grande) roda
 * aqui, fora da thread da tela, que segue respondendo. Um worker por tela aberta (`usePlantasDaCasa.ts`), fechado com ela
 * ou quando o mestre pede outro conjunto antes de o de antes chegar. O molde é `lib/treino/lutas.worker.ts`.
 *
 * `self`, `postMessage` e `performance` são os do worker (o tsconfig do client só traz a lib DOM, onde `self` é a
 * janela; as chamadas usadas aqui têm a mesma forma nos dois).
 */
self.addEventListener('message', (evento) => {
  const pedido = pedidoDoFio(evento.data)
  if (pedido === null) self.postMessage({ plantas: [], recusa: 'semArrumacao', ms: 0 })
  else self.postMessage(pedido.oQueCabe === true ? oQueCabeNaCasa(pedido) : gerarNaCasa(pedido, () => performance.now()))
})
