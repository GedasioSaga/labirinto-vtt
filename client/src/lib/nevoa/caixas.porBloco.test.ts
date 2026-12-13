/**
 * ÍNDICE POR BLOCO (0.6.39): os tetos fechados perto de um ponto, sem passar
 * por todos os do mapa. Quem fica fora da lista nunca pode conter o ponto: um
 * teto esquecido mostraria o interior do prédio ao jogador.
 */
import { describe, expect, it } from 'vitest'
import type { RegionPoint } from '../../types/map'
import { cacheDoRecorte } from '../cacheDoRecorte'
import { type Box, porBloco } from './caixas'

function sorteio(semente: number): () => number {
  let s = semente
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

const contem = (c: Box, p: RegionPoint): boolean => p.x >= c.minX && p.x <= c.maxX && p.y >= c.minY && p.y <= c.maxY
const caixa = (minX: number, minY: number, w: number, h: number): Box => ({ minX, minY, maxX: minX + w, maxY: minY + h })

describe('porBloco', () => {
  it('a lista do ponto traz todas as caixas que o contêm, na ordem original', () => {
    const sorte = sorteio(13)
    const caixas = [
      ...Array.from({ length: 300 }, () => caixa(sorte() * 8000 - 2000, sorte() * 8000 - 2000, sorte() * 900, sorte() * 900)),
      // Canto em cima da divisa do bloco, e caixas uma dentro da outra.
      caixa(512, 512, 512, 512),
      caixa(600, 600, 10, 10),
      caixa(-512, -512, 512, 512),
    ]
    const perto = porBloco(caixas)
    const provas: RegionPoint[] = Array.from({ length: 3000 }, () => ({ x: sorte() * 9000 - 2500, y: sorte() * 9000 - 2500 }))
    for (const c of caixas) provas.push({ x: c.minX, y: c.minY }, { x: c.maxX, y: c.maxY }, { x: c.maxX, y: c.minY })
    provas.push({ x: 512, y: 512 }, { x: 1024, y: 1024 }, { x: 0, y: 0 }, { x: Number.NaN, y: 0 }, { x: Number.POSITIVE_INFINITY, y: 0 }, { x: 4e7, y: 600 })
    for (const p of provas) expect(perto(p).filter((c) => contem(c, p))).toEqual(caixas.filter((c) => contem(c, p)))
  })

  it('caixa sem fim, longe demais ou grande demais: devolve a lista inteira', () => {
    for (const estranha of [caixa(0, 0, Number.POSITIVE_INFINITY, 10), caixa(1e9, 0, 10, 10), caixa(0, 0, 1e6, 1e6), caixa(Number.NaN, 0, 1, 1)]) {
      const caixas = [...Array.from({ length: 20 }, (_, i) => caixa(i * 100, 0, 50, 50)), estranha]
      expect(porBloco(caixas)({ x: 5, y: 5 })).toBe(caixas)
    }
  })

  it('CUSTO: numa vila de 400 prédios, cada ponto olha poucos; sem o cache, olha todos', () => {
    const vila = Array.from({ length: 400 }, (_, i) => caixa((i % 20) * 400, Math.floor(i / 20) * 400, 300, 300))
    const perto = porBloco(vila)
    const sorte = sorteio(5)
    let olhados = 0
    for (let i = 0; i < 1000; i += 1) olhados += perto({ x: sorte() * 8000, y: sorte() * 8000 }).length
    expect(olhados / 1000).toBeLessThanOrEqual(9)
    cacheDoRecorte.ligado = false
    try {
      expect(porBloco(vila)({ x: 5, y: 5 })).toBe(vila)
    } finally {
      cacheDoRecorte.ligado = true
    }
  })
})
