import { describe, expect, it, vi } from 'vitest'
import { Container, Text } from 'pixi.js'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { createEmptyMap } from '../../lib/mapFactory'
import { chaveDaVista, createTokenView, paintTokenView, sizeTokenView } from '../../player/vista/fichas'
import type { MapData, Token } from '../../types/map'
import { createTokensRenderer } from '../tokensRenderer'
import { BALAO_DA_FALA_LABEL } from './balaoDaFala'

vi.mock('@tauri-apps/api/core', () => ({
  convertFileSrc: (path: string) => `mocked://${path}`,
}))

// O jsdom não tem canvas para medir o texto: cada letra vale 7 px, na largura em que a frase quebra.
vi.mock('pixi.js', async (importOriginal) => {
  const pixi = await importOriginal<typeof import('pixi.js')>()
  class TextSemMedida extends pixi.Text {
    protected override updateBounds(): void {
      const inteira = this.text.length * 7
      const quebra = this.style.wordWrap ? this.style.wordWrapWidth : inteira
      this._bounds.set(0, 0, Math.min(inteira, quebra), 16 * Math.max(1, Math.ceil(inteira / Math.max(1, quebra))))
    }
  }
  return { ...pixi, Text: TextSemMedida }
})

/**
 * O passo "Falar" da rotina: o NPC chega ao ponto e diz a frase. O campo `fala` viajava até a jogadora e nenhuma tela o
 * desenhava. O balão sai em cima da ficha, no mapa do mestre e no dela, e some quando ela volta a andar (`fala` sai).
 */

const GRID = 64
const FALA = 'Quem vem lá? Diga a senha.'

function ficha(id: string, overrides: Partial<Token> = {}): Token {
  return { id, characterId: null, name: id, x: 100, y: 200, size: 1, image: null, ...overrides }
}

/** O que o balão à vista diz; `null` = sem balão à vista. */
function dito(wrapper: Container | undefined): string | null {
  const balao = wrapper?.children.find((filho) => filho.label === BALAO_DA_FALA_LABEL)
  if (balao === undefined || !balao.visible) return null
  const texto = balao.children.find((filho): filho is Text => filho instanceof Text)
  expect(balao.position.y).toBeLessThan(0)
  return texto?.text ?? null
}

describe('balão da fala da ficha', () => {
  it('no mapa do mestre: aparece com a fala, troca de frase e some quando ela acaba', () => {
    const container = new Container()
    const renderer = createTokensRenderer()
    const desenhar = (tokens: Token[]): number => renderer.draw(container, tokens, GRID)
    desenhar([ficha('guarda', { fala: FALA }), ficha('aira')])
    const guarda = container.children.find((c) => dito(c) !== null)
    expect(dito(guarda)).toBe(FALA)
    // Quem fala vem para a frente: a ficha vizinha não cobre o balão.
    expect(container.children.at(-1)).toBe(guarda)
    expect(desenhar([ficha('guarda', { fala: 'Pode passar.' }), ficha('aira')])).toBe(1)
    expect(dito(guarda)).toBe('Pode passar.')
    desenhar([ficha('guarda'), ficha('aira')])
    expect(container.children.map(dito)).toEqual([null, null])
  })

  it('na tela da jogadora: só a fala da ficha que ela vê, e repinta quando a frase muda', () => {
    const cena: MapData = {
      ...createEmptyMap('m1', 'Portão', 20, 12, GRID),
      tokens: [ficha('bia'), ficha('guarda', { x: 260, fala: FALA }), ficha('espiao', { x: 1200, fala: 'Ela não me viu.' })],
      walls: [{ id: 'w', x1: 640, y1: 0, x2: 640, y2: 768, blocksLight: true, blocksMove: true, door: null }],
    }
    const { map: recorte } = filterMapForPlayer(cena, 'p1', { p1: ['bia'] }, 30 * GRID)
    expect(recorte.tokens.map((t) => t.id).sort()).toEqual(['bia', 'guarda'])
    const noRecorte = recorte.tokens.find((t) => t.id === 'guarda')
    if (noRecorte === undefined) throw new Error('o guarda não chegou à jogadora')

    const view = createTokenView(noRecorte, GRID, false)
    sizeTokenView(view, 1, true)
    expect(dito(view.wrapper)).toBe(FALA)
    // O balão não pega o toque: tocar nele é tocar o mapa.
    expect(view.wrapper.children.find((c) => c.label === BALAO_DA_FALA_LABEL)?.eventMode).toBe('none')
    const { fala: _fala, ...calado } = noRecorte
    expect(chaveDaVista(calado, GRID, false, false, null)).not.toBe(chaveDaVista(noRecorte, GRID, false, false, null))
    paintTokenView(view, calado, GRID, false)
    sizeTokenView(view, 1, true)
    expect(dito(view.wrapper)).toBeNull()
  })
})
