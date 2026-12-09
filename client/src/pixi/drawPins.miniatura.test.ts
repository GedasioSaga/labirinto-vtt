import { describe, expect, it } from 'vitest'
import { BufferImageSource, Container, Graphics, Text, Texture } from 'pixi.js'
import type { Pin } from '../types/map'
import { createPinsRenderer, type PinsRendererOptions } from './drawPins'

/**
 * MINIATURA NO PINO (pedido de 09/12/2026, escolha do dono: "Painel + pino do
 * mestre"). No mapa do MESTRE, o pino com imagem mostra a imagem recortada na
 * cabeça, no lugar do "!". Na tela do jogador (o renderer sem miniaturas) e na
 * prévia "Ver como jogador" (miniaturas desligadas), o "!" de sempre: o
 * jogador não vê a imagem antes de abrir o pino.
 */

const IMAGEM = 'data:image/webp;base64,UklGRhwAAABXRUJQVlA4TBAAAAAvAAAAEAcQERGIiP4HAA=='
const PINO: Pin = { id: 'p', x: 100, y: 200, kind: 'exclamacao', description: '', image: IMAGEM }

/** Uma textura de verdade, larga (a imagem é recortada no círculo, sem esticar). */
const TEXTURA = new Texture({ source: new BufferImageSource({ resource: new Uint8Array(40 * 20 * 4), width: 40, height: 20 }) })

interface Desenho {
  /** O glifo "!" à vista. */
  glifo: boolean
  /** Alguma forma do pino pintada com a textura da imagem. */
  miniatura: boolean
}

function desenhar(container: Container, renderer: ReturnType<typeof createPinsRenderer>): Desenho {
  renderer.draw(container, [PINO], null)
  const graphics = container.children.find((child): child is Graphics => child instanceof Graphics)
  if (!graphics) throw new Error('o renderer não pôs o Graphics dos pinos no container')
  const glifo = container.children.some((child) => child instanceof Text && child.visible && child.text === '!')
  const miniatura = graphics.context.instructions.some((instrucao) => instrucao.action === 'fill' && instrucao.data.style.texture === TEXTURA)
  return { glifo, miniatura }
}

describe('drawPins: miniatura da imagem no pino', () => {
  it('o mestre vê a imagem na cabeça; o jogador e o "Ver como jogador" veem o "!"', async () => {
    let repintes = 0
    let ligadas = true
    const doMestre: PinsRendererOptions = {
      showNames: true,
      miniaturas: { ligadas: () => ligadas, aoCarregar: () => repintes++, carregar: () => Promise.resolve(TEXTURA) },
    }
    const mestre = createPinsRenderer(doMestre)
    const noMestre = new Container()

    // Primeiro desenho: a imagem ainda carregando, o "!" segura o lugar.
    expect(desenhar(noMestre, mestre)).toEqual({ glifo: true, miniatura: false })
    await Promise.resolve()
    await Promise.resolve()
    expect(repintes).toBe(1)
    expect(desenhar(noMestre, mestre)).toEqual({ glifo: false, miniatura: true })

    // "Ver como jogador": a prévia desliga a miniatura sem esquecer a textura.
    ligadas = false
    expect(desenhar(noMestre, mestre)).toEqual({ glifo: true, miniatura: false })

    // Tela do jogador: o renderer sem miniaturas desenha o "!" mesmo com a imagem no pino.
    expect(desenhar(new Container(), createPinsRenderer())).toEqual({ glifo: true, miniatura: false })
  })
})
