import { describe, expect, it } from 'vitest'
import { alcancaPino, ALCANCE_DE_TOQUE_CASAS, raioDaFicha } from './alcance'
import { createEmptyMap } from '../lib/mapFactory'
import { alcancePeloObjeto } from '../lib/obstaculosDeObjeto'
import type { AlcancePeloObjeto, PontoDoAlcance } from '../lib/tipoDoAlcancePeloObjeto'
import type { MapData, Stair, Token } from '../types/map'

/**
 * A régua única do "encostado". A tabela foi caracterizada contra as três
 * cópias antigas (antes: `tokenReachesPin` de `lib/items.ts` e de
 * `lib/doorReach.ts`, `tokenAlcancaPino` de `lib/ferrolho.ts`), que davam
 * estas mesmas respostas e passavam ao objeto o mesmo alcance.
 */

type Ficha = Pick<Token, 'x' | 'y' | 'size' | 'piso'>
interface Caso {
  nome: string
  ficha: Ficha
  ponto: PontoDoAlcance
  grid: number
  objeto?: 'sim' | 'nao' | 'escada'
  alcanca: boolean
}

const PINO = { x: 200, y: 200 }
const ESCADA = { x: 300, y: 450 }

function mapaComEscada(): MapData {
  const escada: Stair = { id: 'escada', shape: 'straight', direction: 'up', segments: [{ x1: ESCADA.x, y1: ESCADA.y, x2: ESCADA.x, y2: 50 }], stepWidth: 50 }
  return { ...createEmptyMap('m', 'Torre', 40, 10, 50), stairs: [escada] }
}

const casos: Caso[] = [
  { nome: 'encostado exato, tamanho 1', ficha: { x: 275, y: 200, size: 1 }, ponto: PINO, grid: 50, alcanca: true },
  { nome: 'um pixel fora, tamanho 1', ficha: { x: 276, y: 200, size: 1 }, ponto: PINO, grid: 50, alcanca: false },
  { nome: 'encostado exato, tamanho 2', ficha: { x: 200, y: 300, size: 2 }, ponto: PINO, grid: 50, alcanca: true },
  { nome: 'um pixel fora, tamanho 2', ficha: { x: 200, y: 301, size: 2 }, ponto: PINO, grid: 50, alcanca: false },
  { nome: 'diagonal na borda, grade 70', ficha: { x: 200 + 105 / Math.SQRT2, y: 200 - 105 / Math.SQRT2, size: 1 }, ponto: PINO, grid: 70, alcanca: true },
  { nome: 'em cima do pino, tamanho 0.5, piso 2', ficha: { x: 200, y: 200, size: 0.5, piso: 2 }, ponto: PINO, grid: 50, alcanca: true },
  { nome: 'longe, objeto ausente', ficha: { x: 500, y: 200, size: 1 }, ponto: PINO, grid: 50, alcanca: false },
  { nome: 'longe, objeto diz sim', ficha: { x: 500, y: 200, size: 1 }, ponto: PINO, grid: 50, objeto: 'sim', alcanca: true },
  { nome: 'longe, objeto diz não', ficha: { x: 500, y: 200, size: 2, piso: 1 }, ponto: PINO, grid: 50, objeto: 'nao', alcanca: false },
  { nome: 'pino de escada, na ponta de cima', ficha: { x: ESCADA.x, y: 80, size: 1 }, ponto: { ...ESCADA, escadaId: 'escada' }, grid: 50, objeto: 'escada', alcanca: true },
  { nome: 'pino de escada, longe da escada', ficha: { x: ESCADA.x + 200, y: 80, size: 1 }, ponto: { ...ESCADA, escadaId: 'escada' }, grid: 50, objeto: 'escada', alcanca: false },
  { nome: 'pino comum na boca da escada, na ponta de cima', ficha: { x: ESCADA.x, y: 80, size: 1 }, ponto: ESCADA, grid: 50, objeto: 'escada', alcanca: false },
]

/** O objeto de mentira anota o que recebeu: a ficha, o ponto e o alcance (raio + uma casa). */
function objetoQueAnota(caso: Caso, anotado: unknown[]): AlcancePeloObjeto | undefined {
  if (caso.objeto === undefined) return undefined
  const real = caso.objeto === 'escada' ? alcancePeloObjeto(mapaComEscada()) : undefined
  return (ficha, ponto, alcance) => {
    anotado.push([ficha, ponto, alcance])
    if (real !== undefined) return real(ficha, ponto, alcance)
    return caso.objeto === 'sim'
  }
}

describe('regras/alcance: alcancaPino', () => {
  it.each(casos)('$nome', (caso) => {
    const anotado: unknown[] = []
    expect(alcancaPino(caso.ficha, caso.ponto, caso.grid, objetoQueAnota(caso, anotado))).toBe(caso.alcanca)
    const perto = Math.hypot(caso.ficha.x - caso.ponto.x, caso.ficha.y - caso.ponto.y) <= raioDaFicha(caso.ficha, caso.grid) + caso.grid
    // O objeto só é perguntado quando a distância não basta, e recebe o mesmo alcance.
    expect(anotado).toEqual(caso.objeto === undefined || perto ? [] : [[caso.ficha, caso.ponto, raioDaFicha(caso.ficha, caso.grid) + caso.grid]])
  })

  it('raioDaFicha e a folga de toque', () => {
    expect(ALCANCE_DE_TOQUE_CASAS).toBe(1)
    expect([0.5, 1, 2, 3].map((size) => raioDaFicha({ size }, 50))).toEqual([12.5, 25, 50, 75])
  })
})
