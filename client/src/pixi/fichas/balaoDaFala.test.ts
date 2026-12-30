import { describe, expect, it, vi } from 'vitest'
import { Container, Text } from 'pixi.js'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { createEmptyMap } from '../../lib/mapFactory'
import { chaveDaVista, createTokenView, livrarAsMarcasDaTela, paintTokenView, sizeTokenView } from '../../player/vista/fichas'
import type { MapData, Token } from '../../types/map'
import { createTokensRenderer } from '../tokensRenderer'
import { BALAO_DA_FALA_LABEL } from './balaoDaFala'
import { caixaDaMarca } from './lugarDoBalao'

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
      const [largura, altura] = [Math.min(inteira, quebra), 16 * Math.max(1, Math.ceil(inteira / Math.max(1, quebra)))]
      // Contada da âncora, como o Pixi faz: a do balão é o pé do texto.
      const [x, y] = [-this.anchor.x * largura, -this.anchor.y * altura]
      this._bounds.set(x, y, x + largura, y + altura)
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
  // A ponta do bico fica fora do disco de quem fala.
  expect(Math.hypot(balao.position.x, balao.position.y)).toBeGreaterThan(GRID / 2)
  return texto?.text ?? null
}

/** O guarda e a vizinha que fala, a uma casa e meia dele, com o "?" em cima de cada um. */
const RONDA = [ficha('guarda', { x: 300, y: 300, fala: FALA }), ficha('vizinha', { x: 300 + 1.5 * GRID, y: 300 }), ficha('alta', { x: 300, y: 300 - 2 * GRID })]
const MARCADAS = ['guarda', 'vizinha', 'alta']

/** Quem o balão tapa no mapa: a marca (`id`) ou o disco (`disco de id`) de cada uma das `fichas`. */
function tapadas(wrapper: Container, fichas: readonly Token[] = RONDA): string[] {
  const balao = wrapper.children.find((filho) => filho.label === BALAO_DA_FALA_LABEL)
  if (balao?.visible !== true) throw new Error('sem o balão à vista')
  const { x, y, width, height } = balao.getLocalBounds()
  const no = { x1: wrapper.x + balao.x + x * balao.scale.x, y1: wrapper.y + balao.y + y * balao.scale.y, x2: 0, y2: 0 }
  no.x2 = no.x1 + width * balao.scale.x
  // A sombra do papel passa 2 px da ponta do bico: quem não pode tapar é o papel.
  no.y2 = no.y1 + height * balao.scale.y - 2 * balao.scale.y
  return fichas.flatMap((t) => {
    const m = caixaDaMarca(t, GRID)
    const naMarca = m.x1 < no.x2 && m.x2 > no.x1 && m.y1 < no.y2 && m.y2 > no.y1
    const noDisco = Math.hypot(t.x - Math.min(no.x2, Math.max(no.x1, t.x)), t.y - Math.min(no.y2, Math.max(no.y1, t.y))) < (t.size * GRID) / 2
    return [...(naMarca ? [t.id] : []), ...(noDisco ? [`disco de ${t.id}`] : [])]
  })
}

/** A ficha mais perto da ponta do bico. */
function apontada(wrapper: Container, fichas: readonly Token[]): string | undefined {
  const balao = wrapper.children.find((filho) => filho.label === BALAO_DA_FALA_LABEL)
  if (balao === undefined) throw new Error('sem o balão')
  const longe = (t: Token) => Math.hypot(t.x - wrapper.x - balao.x, t.y - wrapper.y - balao.y)
  return [...fichas].sort((a, b) => longe(a) - longe(b))[0]?.id
}

describe('balão da fala da ficha', () => {
  it.each([0.35, 1, 3])('no zoom %d, o balão não tapa a marca de quem fala nem a das vizinhas, no mestre e na jogadora', (zoom) => {
    const container = new Container()
    const renderer = createTokensRenderer()
    renderer.draw(container, RONDA.slice(0, 1), GRID, null, 1)
    const doGuarda = container.children.find((c) => dito(c) !== null)
    if (doGuarda === undefined) throw new Error('sem o guarda')
    renderer.setCameraScale(zoom)
    expect(tapadas(doGuarda), 'sem o aviso das marcas ele tapa').toContain('guarda')
    renderer.draw(container, RONDA, GRID, null, 1)
    renderer.definirMarcasDaVida?.(new Set(MARCADAS))
    expect(tapadas(doGuarda)).toEqual([])

    const views = new Map(RONDA.map((t) => [t.id, createTokenView(t, GRID, false)]))
    for (const t of RONDA) views.get(t.id)?.wrapper.position.set(t.x, t.y)
    livrarAsMarcasDaTela(views, RONDA, GRID, MARCADAS.map((tokenId) => ({ tokenId, sinal: '?' as const })))
    for (const view of views.values()) sizeTokenView(view, zoom, true)
    expect(tapadas(views.get('guarda')?.wrapper ?? container)).toEqual([])
  })

  it('com um vizinho colado em cima, o balão sai de lado, sem tapar ninguém, e o bico aponta para quem fala', () => {
    const colados = [ficha('embaixo', { x: 300, y: 300, fala: FALA }), ficha('emCima', { x: 300, y: 300 - GRID }), ficha('aDireita', { x: 300 + GRID, y: 300 })]
    const container = new Container()
    const renderer = createTokensRenderer()
    renderer.draw(container, colados, GRID, null, 1)
    renderer.setCameraScale(1)
    renderer.definirMarcasDaVida?.(new Set(colados.map((t) => t.id)))
    const views = new Map(colados.map((t) => [t.id, createTokenView(t, GRID, false)]))
    for (const t of colados) views.get(t.id)?.wrapper.position.set(t.x, t.y)
    livrarAsMarcasDaTela(views, colados, GRID, colados.map(({ id: tokenId }) => ({ tokenId, sinal: '?' as const })))
    for (const view of views.values()) sizeTokenView(view, 1, true)
    for (const quemFala of [container.children.find((c) => dito(c) !== null), views.get('embaixo')?.wrapper]) {
      if (quemFala === undefined) throw new Error('sem quem fala')
      expect([tapadas(quemFala, colados), apontada(quemFala, colados)]).toEqual([[], 'embaixo'])
    }
  })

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
