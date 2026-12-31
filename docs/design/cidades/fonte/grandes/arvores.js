/** A árvore que uma obra grande planta: a mesma peça que o quintal poria naquela cidade. */
import { arvoreDoSul } from '../branca/vidaBranca.js'
import { curto } from '../contas.js'
import { estiloDe } from '../branca/estiloBranco.js'
import { arvoreDoImperio } from '../imperio/vidaDoImperio.js'

const [COPA_PEQUENA, COPA_GRANDE] = [3.1, 5.5]

export function copaDaCidade(estado) {
  const estilo = estado.estilo ? estiloDe(estado) : null
  return (x, y, raio, h) => {
    const daqui = (estilo && arvoreDoSul(estilo, x, y, raio)) || (estado.monumentos && arvoreDoImperio(estado, x, y, raio, h))
    const nova = daqui || (raio > 1.7 ? { peca: `copa${4 + Math.floor(h * 3)}`, tam: (raio * 2) / COPA_GRANDE } : { peca: `copa${Math.floor(h * 4)}`, tam: (raio * 2) / COPA_PEQUENA })
    return { tipo: 'objeto', peca: nova.peca, x: curto(x), y: curto(y), giro: 0, tam: curto(nova.tam) }
  }
}
