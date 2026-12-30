/** AS PLACAS DO RELEVO: um texto curto numa plaquinha, do mesmo tamanho na tela em qualquer zoom. Só o editor desenha. */
import { Container, Graphics, Text } from 'pixi.js'
import { DEFAULT_TEXT_FONT_FAMILY } from '../../lib/drawingFactory'
import { LATAO } from '../bairro/riscos'

export interface Placa {
  /** Em px do mundo. */
  readonly x: number
  readonly y: number
  readonly texto: string
  readonly cor?: number
  /** Quantos px da tela acima do ponto. */
  readonly acima?: number
}

const LETRA_PX = 13
const ALTURA_PX = 23
const DO_LADO_PX = 8
/** Largura de uma letra quando o Pixi não consegue medir (sem canvas 2D). */
const POR_LETRA = 0.6
const FUNDO = 0x17130e
const CLARO = 0xeceae4

interface PlacaNoPalco {
  readonly no: Container
  readonly fundo: Graphics
  readonly texto: Text
}

function larguraDo(texto: Text): number {
  try {
    const { width } = texto.getLocalBounds()
    if (Number.isFinite(width) && width > 0) return width
  } catch {
    // Sem canvas 2D para medir: vale a conta pelas letras.
  }
  return texto.text.length * LETRA_PX * POR_LETRA
}

export interface Placas {
  readonly camada: Container
  /** Troca todas. `escala` é a da câmera. */
  mostrar: (placas: readonly Placa[], escala: number) => void
}

export function criarPlacas(): Placas {
  const camada = new Container({ label: 'placasDoRelevo' })
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  const prontas: PlacaNoPalco[] = []

  function nova(): PlacaNoPalco {
    const p = {
      no: new Container(),
      fundo: new Graphics(),
      texto: new Text({ text: '', anchor: 0.5, resolution: Math.max(2, globalThis.devicePixelRatio || 1), style: { fontFamily: DEFAULT_TEXT_FONT_FAMILY, fontSize: LETRA_PX, fontWeight: '600', fill: 0xffffff } }),
    }
    p.no.addChild(p.fundo, p.texto)
    camada.addChild(p.no)
    prontas.push(p)
    return p
  }

  return {
    camada,
    mostrar(placas, escala) {
      placas.forEach(({ x, y, texto, cor = CLARO, acima = 0 }, i) => {
        const p = prontas[i] ?? nova()
        // Escrever e medir de novo só quando o texto muda: a mesma placa atrás do mouse não custa nada.
        if (p.texto.text !== texto) {
          p.texto.text = texto
          const w = larguraDo(p.texto) + DO_LADO_PX * 2
          p.fundo.clear()
          p.fundo.roundRect(-w / 2, -ALTURA_PX / 2, w, ALTURA_PX, 7).fill({ color: FUNDO, alpha: 0.94 }).stroke({ width: 1, color: LATAO, alpha: 0.45 })
        }
        p.texto.tint = cor
        p.no.position.set(x, y - acima / escala)
        p.no.scale.set(1 / escala)
        p.no.visible = true
      })
      for (const sobra of prontas.slice(placas.length)) sobra.no.visible = false
    },
  }
}
