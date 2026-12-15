import { describe, expect, it } from 'vitest'
import { Graphics, Texture } from 'pixi.js'
import { drawStairs } from './drawStairs'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { ehEscadaDeBueiro } from '../lib/escadaDeBueiro'
import type { Stair } from '../types/map'

/**
 * ESCADA DE BUEIRO (mecânica 3a, 14/12/2026) NA LEITURA: o bueiro é só um
 * feitio da escada reta (`feitio: 'bueiro'` com `shape: 'straight'`). O mapa
 * antigo, sem o feitio, abre com a escada reta desenhada IGUAL a antes do
 * bueiro existir; o feitio que esta versão não conhece também desenha a reta;
 * e o bueiro sem o campo (o que o app antigo enxerga) é a mesma reta de antes.
 */

const RETA = { id: 'reta', shape: 'straight', direction: 'down', segments: [{ x1: 100, y1: 100, x2: 100, y2: 228 }], stepWidth: 64 }
const SOBE = { id: 'sobe', shape: 'straight', direction: 'up', segments: [{ x1: 300, y1: 100, x2: 428, y2: 100 }], stepWidth: 64 }

/** O `map.json` como uma versão anterior grava: o mapa vazio de hoje com as escadas cruas. */
function arquivo(stairs: readonly Record<string, unknown>[]): string {
  const base: Record<string, unknown> = JSON.parse(serializeMap(createEmptyMap('m-velho', 'Esgoto', 20, 20, 64)))
  return JSON.stringify({ ...base, stairs })
}

/** As instruções do Graphics numa palavra (mesma receita de `drawStairs.material.test.ts`). */
function impressaoDigital(g: Graphics): string {
  const linhas = g.context.instructions.map((instrucao) => {
    if (instrucao.action === 'texture') return 'texture'
    const { style, path } = instrucao.data
    const estilo = [style.color, style.alpha, 'width' in style ? style.width : '', style.texture === Texture.WHITE ? 'branca' : 'textura']
    const passos = path.instructions.map((p) => `${p.action}:${JSON.stringify(p.data, (_k, v: unknown) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v))}`)
    return `${instrucao.action}|${estilo.join(',')}|${passos.join(';')}`
  })
  let hash = 0x811c9dc5
  for (const ch of linhas.join('\n')) {
    hash ^= ch.charCodeAt(0)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return `${linhas.length}:${hash.toString(16)}`
}

/** O desenho das escadas, com a reta selecionada, em três zooms. */
function digitais(stairs: Stair[]): string[] {
  const g = new Graphics()
  return [1, 0.4, 2.5].map((zoom) => {
    drawStairs(g, stairs, 'reta', zoom, 1)
    return impressaoDigital(g)
  })
}

// Gravado com o código de antes do bueiro (14/12/2026): qualquer mudança no desenho da reta quebra aqui.
const DIGITAIS_DE_ANTES = ['9:6379e30', '9:98b8a326', '9:1d74c043']

describe('escada de bueiro: leitura', () => {
  it('o mapa antigo abre com a escada reta, desenhada igual; o bueiro abre bueiro e, sem o feitio, é a mesma reta', () => {
    const velho = deserializeMap(arquivo([RETA, SOBE]))
    expect(velho.stairs.map((s) => [s.id, s.shape, s.feitio, ehEscadaDeBueiro(s)])).toEqual([
      ['reta', 'straight', undefined, false],
      ['sobe', 'straight', undefined, false],
    ])
    expect(digitais(velho.stairs)).toEqual(DIGITAIS_DE_ANTES)

    const novo = deserializeMap(arquivo([{ ...RETA, feitio: 'bueiro' }, SOBE]))
    expect(novo.stairs[0]).toMatchObject({ shape: 'straight', feitio: 'bueiro' })
    expect(novo.stairs.map(ehEscadaDeBueiro)).toEqual([true, false])
    expect(digitais(novo.stairs)).not.toEqual(DIGITAIS_DE_ANTES)

    // O que o app antigo enxerga: a escada sem o campo que ele não conhece.
    const semFeitio = novo.stairs.map(({ feitio: _feitio, ...resto }): Stair => resto)
    expect(digitais(semFeitio)).toEqual(DIGITAIS_DE_ANTES)

    // Feitio de uma versão futura: esta desenha a reta de sempre.
    const futuro = deserializeMap(arquivo([{ ...RETA, feitio: 'tampa-de-ouro' }, SOBE]))
    expect(futuro.stairs.map(ehEscadaDeBueiro)).toEqual([false, false])
    expect(digitais(futuro.stairs)).toEqual(DIGITAIS_DE_ANTES)
  })
})
