/**
 * O CLARO DAS JANELAS DOS TELHADOS (30/12/2026): o telhado aparece inteiro para a jogadora, mesmo onde a visão dela acaba, e o
 * claro da janela dele também. Fora daquele telhado ele não acende nada, e as outras luzes seguem só no que ela conhece.
 */
import { Container, Graphics, GraphicsContext } from 'pixi.js'
import { describe, expect, it } from 'vitest'
import { AMBIENTE_PADRAO } from '../../lib/periodo'
import type { Light } from '../../types/map'
import { criarMapaDeLuz, tintaDoPeriodo, type QuadroDoMapaDeLuz } from '../mapaDeLuz'

const JANELA: Light = { id: 'janela:casa:0', x: 300, y: 180, radius: 74, color: '#ffc978', intensity: 0.7 }
const LAMPADA: Light = { id: 'lampada', x: 320, y: 150, radius: 100, color: '#ffc978', intensity: 1 }
const CASA = [{ x: 200, y: 100 }, { x: 400, y: 100 }, { x: 400, y: 200 }, { x: 200, y: 200 }]

describe('o claro das janelas dos telhados', () => {
  it('acende o telhado inteiro, só ele, e a lâmpada segue só no que a jogadora conhece', () => {
    let palco = new Container()
    const mapa = criarMapaDeLuz({ render: ({ container }) => void (palco = container) })
    // Ela só conhece a esquerda do mapa: a janela está fora.
    const contexto = new GraphicsContext().rect(0, 0, 250, 300).fill(0xffffff)
    const quadro: QuadroDoMapaDeLuz = {
      tinta: tintaDoPeriodo('noite', AMBIENTE_PADRAO.noite, 1),
      revisao: 1,
      luzes: () => [LAMPADA],
      janelas: { luzes: [JANELA], telhados: [{ pontos: CASA, beiral: 8 }] },
      obstaculos: () => [],
      mapa: { largura: 600, altura: 300 },
      vista: { x: 0, y: 0, escala: 1, largura: 600, altura: 300 },
      fichas: [],
      conhecido: { contexto, revisao: 1 },
    }
    mapa.atualizar(quadro)

    const claro = palco.getChildByLabel('claroDasJanelas', true)
    const telhado = claro?.mask
    if (!(claro instanceof Graphics) || !(telhado instanceof Graphics)) throw new Error('sem o claro das janelas no palco')
    expect(claro.containsPoint(JANELA)).toBe(true)
    // O claro passa do beiral de baixo; o recorte é que o segura no telhado.
    expect([{ x: 300, y: 180 }, { x: 300, y: 206 }, { x: 300, y: 215 }].map((p) => [claro.containsPoint(p), telhado.containsPoint(p)])).toEqual([[true, true], [true, true], [true, false]])
    const noConhecido = palco.children.filter(({ mask }) => mask instanceof Graphics && mask.context === contexto)
    expect(noConhecido, 'a lâmpada, no recorte do que ela conhece').toHaveLength(1)
    expect(claro.parent === noConhecido[0]).toBe(false)

    // Sem janela acesa não sobra claro nem recorte.
    mapa.atualizar({ ...quadro, revisao: 2, janelas: { luzes: [], telhados: [] } })
    expect(claro.containsPoint(JANELA)).toBe(false)
    expect(claro.mask ?? null).toBeNull()
  })
})
