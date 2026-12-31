/** O OBREIRO: faz fora da página o que demora (o terreno inteiro e a cidade grande) e devolve o estado com o campo da água pronto. */
import { campoPronto, campoDoEstado } from '../../cidades/fonte/agua.js'
import { cidadeGrande, terrenoVazio } from './terreno.js'

self.onmessage = ({ data }) => {
  try {
    const estado = data.grande ? cidadeGrande() : terrenoVazio()
    campoDoEstado(estado)
    self.postMessage({ pedido: data.pedido, estado, campo: campoPronto(estado) })
  } catch (erro) {
    self.postMessage({ pedido: data.pedido, erro: String(erro.message) })
  }
}
