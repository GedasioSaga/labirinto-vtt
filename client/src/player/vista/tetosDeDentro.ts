/**
 * O TELHADO DE QUEM ESTÁ DENTRO (22/12/2026, item 20): a casa em que a ficha está continua coberta no que ela não
 * enxerga. A faixa leva a máscara inversa da visão. VAZIO até a frente E1 encher: a faixa fica escondida.
 */
import { Container, Graphics } from 'pixi.js'

export interface TetosDeDentro {
  /** A faixa inteira. Escondida enquanto não há telhado de dentro. */
  readonly camada: Container
  /** Onde o desenhista dos telhados põe as cópias; leva a máscara inversa `furo`. */
  readonly miolo: Container
  /** A visão de agora: divide a geometria de `visionMask`, sem conta nova por quadro. */
  readonly furo: Graphics
  quantos: number
}

export function criarTetosDeDentro(visionMask: Graphics): TetosDeDentro {
  const camada = new Container()
  camada.label = 'tetosDeDentro'
  camada.eventMode = 'none'
  camada.visible = false
  const miolo = new Container()
  const furo = new Graphics(visionMask.context)
  camada.addChild(miolo, furo)
  return { camada, miolo, furo, quantos: 0 }
}
