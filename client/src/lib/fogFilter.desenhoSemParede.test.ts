/**
 * O DESENHO NÃO CONTA QUE TEM PAREDE (0.6.39): ele sai pela lista do que vai, como a porta e a luz já saíam. Antes ia
 * inteiro, e o navegador do jogador lia em `paredes` que o contorno barra a passagem, mesmo com a parede invisível.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from './mapFactory'
import { filterMapForPlayer } from './fogFilter'
import type { Drawing, MapData, Token } from '../types/map'

const HEROI: Token = { id: 'heroi', characterId: null, name: 'Heroi', x: 400, y: 400, size: 1, image: null }

function recorte(patch: Partial<MapData>): MapData {
  const map: MapData = { ...createEmptyMap('m', 'M', 20, 20, 50), tokens: [HEROI], ...patch }
  return filterMapForPlayer(map, 'p1', { p1: ['heroi'] }, 600).map
}

describe('o desenho não conta que tem parede', () => {
  it('parede ao redor, cadeado e alças do editor ficam no mestre; o que se vê vai inteiro', () => {
    const paredes = { ativo: true, invisivel: true, cor: '#ff0000', passagem: 'bloqueia' as const }
    const circulo: Drawing = { id: 'circulo', kind: 'circle', cx: 400, cy: 400, radius: 80, color: '#123456', width: 4, filled: true, fillAlpha: 0.5 }
    const poligono: Drawing = { id: 'poligono', kind: 'polygon', points: [{ x: 300, y: 300 }, { x: 360, y: 300 }, { x: 330, y: 360 }], color: '#654321', width: 2, filled: false, fillAlpha: 1 }
    const tracejado: Drawing = { id: 'linha', kind: 'line', x1: 420, y1: 420, x2: 480, y2: 420, color: '#00ff00', width: 3, cap: 'butt', dash: 'dashed' }
    const letreiro: Drawing = { id: 'texto', kind: 'text', x: 380, y: 450, text: 'Saida', color: '#ffffff', fontSize: 18, fontFamily: 'serif' }

    const { drawings } = recorte({
      drawings: [{ ...circulo, paredes, locked: true }, { ...poligono, paredes: { ...paredes, ativo: false }, pontosChave: [0, 2] }, { ...tracejado, paredes }, letreiro],
    })

    expect(drawings).toEqual([circulo, poligono, tracejado, letreiro])
  })
})
