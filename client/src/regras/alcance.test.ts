import { describe, expect, it } from 'vitest'
import { alcancaPino, ALCANCE_DE_TOQUE_CASAS, raioDaFicha } from './alcance'
import { createEmptyMap } from '../lib/mapFactory'
import { alcancePeloObjeto } from '../lib/obstaculosDeObjeto'
import type { AlcancePeloObjeto, PontoDoAlcance } from '../lib/tipoDoAlcancePeloObjeto'
import type { MapData, Prop, Stair, Token } from '../types/map'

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
  objeto?: 'sim' | 'nao' | 'escada' | 'ilha' | 'ilhaNaParede'
  alcanca: boolean
}

const PINO = { x: 200, y: 200 }
const ESCADA = { x: 300, y: 450 }

function mapaComEscada(): MapData {
  const escada: Stair = { id: 'escada', shape: 'straight', direction: 'up', segments: [{ x1: ESCADA.x, y1: ESCADA.y, x2: ESCADA.x, y2: 50 }], stepWidth: 50 }
  return { ...createEmptyMap('m', 'Torre', 40, 10, 50), stairs: [escada] }
}

/** A ilha de caça-níqueis, 3 por 2 casas, que não barra a ficha: o selo do desafio está no centro dela. */
const ILHA = { x: 500, y: 500 }
function mapaComIlha(): MapData {
  const ilha: Prop = { id: 'ilha', src: '', ...ILHA, width: 150, height: 100, linkedMapPath: null, mobilia: 'ilhaDeCacaNiqueis' }
  return { ...createEmptyMap('m', 'Cassino', 40, 40, 50), props: [ilha] }
}
/** A mesma ilha encostada, por trás, na parede que separa o salão da sala ao lado. */
function mapaComIlhaNaParede(): MapData {
  return { ...mapaComIlha(), walls: [{ id: 'parede', x1: 0, y1: ILHA.y - 50, x2: 2000, y2: ILHA.y - 50, blocksMove: true, blocksLight: true, door: null }] }
}
/** As catorze casas em volta da ilha: três por lado comprido, duas por lado curto e as quatro quinas. */
const EM_VOLTA_DA_ILHA = [-100, -50, 0, 50, 100].flatMap((dx) => [-75, 75].map((dy) => ({ x: ILHA.x + dx, y: ILHA.y + dy }))).concat([-100, 100].flatMap((dx) => [-25, 25].map((dy) => ({ x: ILHA.x + dx, y: ILHA.y + dy }))))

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
  ...EM_VOLTA_DA_ILHA.map((lugar): Caso => ({ nome: `ilha: encostado em ${lugar.x - ILHA.x}, ${lugar.y - ILHA.y}`, ficha: { ...lugar, size: 1 }, ponto: { ...ILHA, objetoId: 'ilha' }, grid: 50, objeto: 'ilha', alcanca: true })),
  { nome: 'ilha: uma casa e meia longe da beira', ficha: { x: ILHA.x + 151, y: ILHA.y, size: 1 }, ponto: { ...ILHA, objetoId: 'ilha' }, grid: 50, objeto: 'ilha', alcanca: false },
  { nome: 'ilha: encostado, mas noutro piso', ficha: { x: ILHA.x + 100, y: ILHA.y, size: 1, piso: 1 }, ponto: { ...ILHA, objetoId: 'ilha' }, grid: 50, objeto: 'ilha', alcanca: false },
  { nome: 'ilha encostada na parede: do outro lado dela', ficha: { x: ILHA.x + 50, y: ILHA.y - 75, size: 1 }, ponto: { ...ILHA, objetoId: 'ilha' }, grid: 50, objeto: 'ilhaNaParede', alcanca: false },
  { nome: 'ilha encostada na parede: do lado, na sala dela', ficha: { x: ILHA.x + 100, y: ILHA.y - 25, size: 1 }, ponto: { ...ILHA, objetoId: 'ilha' }, grid: 50, objeto: 'ilhaNaParede', alcanca: true },
  { nome: 'ilha que não veio no recorte não conta', ficha: { x: ILHA.x + 100, y: ILHA.y, size: 1 }, ponto: { ...ILHA, objetoId: 'outra' }, grid: 50, objeto: 'ilha', alcanca: false },
  { nome: 'pino comum na boca da escada, na ponta de cima', ficha: { x: ESCADA.x, y: 80, size: 1 }, ponto: ESCADA, grid: 50, objeto: 'escada', alcanca: false },
]

const MAPAS: Partial<Record<NonNullable<Caso['objeto']>, () => MapData>> = { escada: mapaComEscada, ilha: mapaComIlha, ilhaNaParede: mapaComIlhaNaParede }

/** O objeto de mentira anota o que recebeu: a ficha, o ponto e o alcance (raio + uma casa). */
function objetoQueAnota(caso: Caso, anotado: unknown[]): AlcancePeloObjeto | undefined {
  if (caso.objeto === undefined) return undefined
  const mapa = MAPAS[caso.objeto]?.()
  const real = mapa === undefined ? undefined : alcancePeloObjeto(mapa)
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
