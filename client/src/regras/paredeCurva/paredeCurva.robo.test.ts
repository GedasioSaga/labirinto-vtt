import { describe, expect, it } from 'vitest'
import { isTokenPathClear } from '../../lib/collision'
import { createEmptyMap } from '../../lib/mapFactory'
import { pointInPolygonInclusive } from '../../lib/roomNesting'
import { computeVisibility, visionSegments } from '../../lib/visibility'
import type { MapData, Wall } from '../../types/map'
import { sorteioDaSemente } from '../interior/arranjo'
import { comprimentos, pontoNaLinha, type Ponto } from './conta'
import { apagarTrechoDaCurva, curvarParede, linhaDaParede, pedacosDaParede, porPortaNaCurva } from './noMapa'

/**
 * O ROBÔ DAS 200 CURVAS (31/12/2026), com semente: uma caixa fechada, cortada ao meio por uma curva ao acaso (arco, S ou onda, metade delas com
 * uma porta fechada). Quem está em cima não passa nem vê para baixo, em lugar nenhum da curva, inclusive em cada emenda dos pedaços.
 */
const LADO = 1400
const CURVAS = 200
const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null })

function caixaComCurva(acaso: () => number): MapData {
  const entre = (de: number, ate: number): number => de + acaso() * (ate - de)
  const vazio = createEmptyMap('r', 'Robô', LADO, LADO, 70)
  const [ya, yb] = [entre(450, 950), entre(450, 950)]
  const quantas = 1 + Math.floor(acaso() * 3)
  const alcas = Array.from({ length: quantas }, (_, i) => ({ x: ((i + entre(0.75, 1.25)) * LADO) / (quantas + 1), y: entre(350, 1050) }))
  const walls = [parede('n', 0, 0, LADO, 0), parede('l', LADO, 0, LADO, LADO), parede('s', LADO, LADO, 0, LADO), parede('o', 0, LADO, 0, 0), parede('curva', 0, ya, LADO, yb)]
  const curva = curvarParede({ ...vazio, walls }, 'curva', alcas, { arco: acaso() < 0.3 && quantas === 1 && Math.abs(alcas[0].y - (ya + yb) / 2) < 200 })
  if (acaso() < 0.5) return curva
  const linha = linhaDaParede(pedacosDaParede(curva.walls, 'curva'))
  const s = comprimentos(linha)
  return porPortaNaCurva(curva, 'curva', pontoNaLinha(linha, s, s[s.length - 1] * entre(0.1, 0.9)), 64, { open: false, locked: false, kind: 'normal' })
}

describe('o robô das 200 curvas', () => {
  it('nenhuma ficha atravessa, nenhum raio passa, e o número de pedaços fica dentro do teto', () => {
    const acaso = sorteioDaSemente(31122026)
    let maior = 0
    for (let vez = 0; vez < CURVAS; vez += 1) {
      const map = caixaComCurva(acaso)
      const pedacos = pedacosDaParede(map.walls, 'curva')
      maior = Math.max(maior, pedacos.length)
      const linha = linhaDaParede(pedacos)
      const s = comprimentos(linha)
      const total = s[s.length - 1]
      const vista = computeVisibility({ x: LADO / 2, y: 40 }, visionSegments(map), LADO * 3)
      const lugares = [...s.slice(1, -1), ...Array.from({ length: 40 }, (_, i) => (total * (i + 0.5)) / 40)]
      for (const onde of lugares) {
        const p = pontoNaLinha(linha, s, onde)
        const q = pontoNaLinha(linha, s, Math.min(total, onde + 0.5))
        const d = Math.hypot(q.x - p.x, q.y - p.y) || 1
        // Para baixo da curva: ela vai da esquerda para a direita, e o lado de baixo fica à direita de quem anda nela.
        const n: Ponto = { x: -(q.y - p.y) / d, y: (q.x - p.x) / d }
        const [cima, baixo] = [{ x: p.x - n.x * 12, y: p.y - n.y * 12 }, { x: p.x + n.x * 12, y: p.y + n.y * 12 }]
        expect(isTokenPathClear(cima, baixo, map.walls), `curva ${vez}, passo em ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).toBe(false)
        expect(pointInPolygonInclusive({ x: p.x + n.x * 3, y: p.y + n.y * 3 }, vista), `curva ${vez}, visão em ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).toBe(false)
      }
    }
    expect(maior).toBeLessThanOrEqual(64)
  })

  it('a borracha abre só o trecho tocado: ali passa, e do lado continua fechado', () => {
    const acaso = sorteioDaSemente(7)
    for (let vez = 0; vez < 40; vez += 1) {
      const map = caixaComCurva(acaso)
      const linha = linhaDaParede(pedacosDaParede(map.walls, 'curva'))
      const s = comprimentos(linha)
      const total = s[s.length - 1]
      const liso = pedacosDaParede(map.walls, 'curva').reduce((m, w, i, todos) => (w.door === null && s[i + 1] - s[i] > s[m + 1] - s[m] && todos[m] !== undefined ? i : m), 0)
      const onde = pontoNaLinha(linha, s, (s[liso] + s[liso + 1]) / 2)
      const aberta = apagarTrechoDaCurva(map, 'curva', onde, 20)
      expect(isTokenPathClear({ x: onde.x, y: onde.y - 8 }, { x: onde.x, y: onde.y + 8 }, aberta.walls)).toBe(true)
      const longe = [0.02, 0.5, 0.98].map((f) => pontoNaLinha(linha, s, total * f)).filter((p) => Math.hypot(p.x - onde.x, p.y - onde.y) > 60)
      for (const p of longe) expect(isTokenPathClear({ x: p.x - 2, y: p.y - 300 }, { x: p.x + 2, y: p.y + 300 }, aberta.walls)).toBe(false)
    }
  })
})
