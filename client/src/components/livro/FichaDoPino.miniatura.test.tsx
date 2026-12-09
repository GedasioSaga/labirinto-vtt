import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FichaDoPino, type FichaDoPinoProps } from './FichaDoPino'

/**
 * MINIATURA NO PAINEL (pedido de 09/12/2026: "nos pinos de imagem, coloque
 * para aparecer a miniatura da imagem"). Com imagem escolhida, a área de
 * soltar mostra a própria imagem: o mestre vê QUAL é, sem abrir o cartão.
 */

const IMAGEM = 'data:image/webp;base64,UklGRhwAAABXRUJQVlA4TBAAAAAvAAAAEAcQERGIiP4HAA=='

describe('FichaDoPino: miniatura da imagem escolhida', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    window.localStorage.clear()
  })

  function render(extra: Partial<FichaDoPinoProps>): void {
    const props: FichaDoPinoProps = {
      pinId: 'pin-1',
      kind: 'exclamacao',
      onKindChange: () => {},
      description: 'Baú',
      onDescriptionChange: () => {},
      locked: false,
      onLockedChange: () => {},
      marco: false,
      onMarcoChange: () => {},
      lerDePerto: null,
      onLerDePertoChange: () => {},
      image: null,
      onChooseImage: () => {},
      onImageBlob: () => {},
      onClearImage: () => {},
      iconChoice: null,
      quemVe: null,
      ...extra,
    }
    act(() => root.render(<FichaDoPino {...props} />))
  }

  it('pino com imagem mostra a miniatura dentro da área de soltar, que continua recebendo outra', () => {
    render({ image: IMAGEM })
    const area = container.querySelector('[data-cola-imagem]')
    const miniatura = area?.querySelector('img')
    expect(miniatura?.getAttribute('src')).toBe(IMAGEM)

    // Sem imagem, a área volta a ser só o convite de soltar.
    render({ image: null })
    expect(container.querySelector('[data-cola-imagem] img')).toBeNull()
  })
})
