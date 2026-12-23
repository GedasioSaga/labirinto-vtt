/**
 * O JEITO DE ANDAR E O CUSTO DO TERRENO (goal de 22/12/2026, item 22), pelo mesmo `validateTokenMove` do host.
 * Cena de 20 x 12 casas de 64 px: a ficha sai da casa (1, 5) e vai em linha reta à casa (11, 5). No meio, na coluna 5,
 * fica UMA coisa por vez.
 */
import { describe, expect, it } from 'vitest'
import { previaDoPassoEmBatalha } from '../../lib/batalha/previaDoPasso'
import { createEmptyMap } from '../../lib/mapFactory'
import { validateTokenMove } from '../../lib/moveValidation'
import { paredesParaAndar } from '../../lib/barranco'
import { TIPOS_MOBILIA, ehMovelQueBarra } from '../../lib/mobilia'
import type { Agua, MapData, Prop, Region, TipoMobilia, Token, Wall } from '../../types/map'
import type { JeitoDeAndar, MovimentoDaFicha } from '../../types/mapa/movimento'
import { alturaDoObjeto } from '../sombra/alturas'
import { alturaDoObjetoQueBarra } from './alturaDoQueBarra'
import { custoDoTrecho } from './custo'
import { alturaDecidida } from './moveisAltos'
import { terrenoDaCena } from './terreno'

const G = 64
const casa = (col: number, lin = 5): { x: number; y: number } => ({ x: (col + 0.5) * G, y: (lin + 0.5) * G })
const SAIDA = casa(1)
const CHEGADA = casa(11)
const POSSE = { ana: ['heroina'] }

function heroina(movimento?: MovimentoDaFicha): Token {
  return { id: 'heroina', characterId: null, name: 'Heroína', ...SAIDA, size: 1, image: null, ...(movimento === undefined ? {} : { movimento }) }
}

/** Faixa de água de `de` a `ate` (colunas, sem a última), da borda de cima à de baixo. */
function agua(de: number, ate: number, extra: Partial<Agua> = {}): Agua {
  return { id: 'agua', tipo: 'lago', reto: true, cor: '#2f6f8f', pontos: [{ x: de * G, y: 0 }, { x: ate * G, y: 0 }, { x: ate * G, y: 12 * G }, { x: de * G, y: 12 * G }], ...extra }
}

function movel(mobilia: TipoMobilia, extra: Partial<Prop> = {}): Prop {
  return { id: mobilia, src: '', ...casa(5), width: G, height: G, linkedMapPath: null, mobilia, ...extra }
}

const PAREDE: Wall = { id: 'p', x1: 5.5 * G, y1: 0, x2: 5.5 * G, y2: 12 * G, blocksLight: true, blocksMove: true, door: null }

const COISAS = {
  aguaRasa: { aguas: [agua(5, 6)] },
  aguaQueBarra: { aguas: [agua(5, 6, { barra: true })] },
  lavaQueBarra: { aguas: [agua(5, 6, { barra: true, liquido: 'lava' })] },
  barranco: { barranco: { quadrado: G, origem: { x: 0, y: 0 }, riscos: [{ id: 'r', pontos: [{ x: 5.5 * G, y: 0 }, { x: 5.5 * G, y: 12 * G }], lado: 1 }], quadrados: [], rampas: [] } },
  abismo: { abismos: [{ id: 'a', pontos: [{ x: 5 * G, y: 2 * G }, { x: 7 * G, y: 2 * G }, { x: 7 * G, y: 9 * G }, { x: 5 * G, y: 9 * G }] }] },
  tonel: { props: [movel('tonelDeAdega', { barraPassagem: true })] },
  movelAlto: { props: [movel('tonelDeAdega', { barraPassagem: true, alturaDaSombra: 1.5 })] },
  torre: { props: [movel('torreDePedra', { barraPassagem: true })] },
  parede: { walls: [PAREDE] },
} satisfies Record<string, Partial<MapData>>
type Coisa = keyof typeof COISAS

function cena(movimento: MovimentoDaFicha | undefined, patch: Partial<MapData>): MapData {
  return { ...createEmptyMap('m', 'M', 20, 12, G), tokens: [heroina(movimento)], ...patch }
}

function andar(map: MapData, para = CHEGADA): string {
  const r = validateTokenMove(map, { playerId: 'ana', tokenId: 'heroina', ...para }, POSSE)
  return r.ok ? (r.x === para.x && r.y === para.y ? 'chega' : `para em ${r.x / G},${r.y / G}`) : r.reason
}

const TABELA: Record<JeitoDeAndar, Record<Coisa, string>> = {
  andar: { aguaRasa: 'chega', aguaQueBarra: 'agua', lavaQueBarra: 'agua', barranco: 'wall', abismo: 'abismo', tonel: 'objeto', movelAlto: 'objeto', torre: 'objeto', parede: 'wall' },
  nadar: { aguaRasa: 'chega', aguaQueBarra: 'chega', lavaQueBarra: 'agua', barranco: 'wall', abismo: 'abismo', tonel: 'objeto', movelAlto: 'objeto', torre: 'objeto', parede: 'wall' },
  escalar: { aguaRasa: 'chega', aguaQueBarra: 'agua', lavaQueBarra: 'agua', barranco: 'chega', abismo: 'abismo', tonel: 'chega', movelAlto: 'objeto', torre: 'objeto', parede: 'wall' },
  voar: { aguaRasa: 'chega', aguaQueBarra: 'chega', lavaQueBarra: 'chega', barranco: 'chega', abismo: 'chega', tonel: 'chega', movelAlto: 'objeto', torre: 'objeto', parede: 'wall' },
}

describe('o jeito de andar', () => {
  it.each(Object.entries(TABELA) as [JeitoDeAndar, Record<Coisa, string>][])('%s: o que segura e o que deixa passar', (jeito, esperado) => {
    const movimento = jeito === 'andar' ? undefined : { jeito }
    const achado = Object.fromEntries(Object.entries(COISAS).map(([coisa, patch]) => [coisa, andar(cena(movimento, patch))]))
    expect(achado).toEqual(esperado)
  })

  it('a altura decide o móvel: quem voa a 2 casas passa do móvel de 1,5; a torre segura até quem voa a 2', () => {
    expect(TIPOS_MOBILIA).toContain('torreDePedra')
    expect(andar(cena({ jeito: 'voar', altura: 2 }, COISAS.movelAlto))).toBe('chega')
    expect(andar(cena({ jeito: 'voar', altura: 2 }, COISAS.torre))).toBe('objeto')
    expect(andar(cena({ jeito: 'voar', altura: 2 }, COISAS.parede))).toBe('wall')
  })
})

describe('o móvel alto', () => {
  it('voar a 1 e escalar não passam por cima de armário, estante, forno nem coluna; a 2 passa do armário, e a sombra deles não muda', () => {
    const altos: TipoMobilia[] = ['armario', 'estanteDeLivros', 'guardaRoupa', 'fornoDePao', 'colunaLisa', 'estatuaDeCavalo']
    const passa = (tipo: TipoMobilia, movimento: MovimentoDaFicha): string => andar(cena(movimento, { props: [movel(tipo, { barraPassagem: true })] }))
    for (const tipo of altos) {
      expect(passa(tipo, { jeito: 'voar', altura: 1 }), `voar a 1 sobre ${tipo}`).toBe('objeto')
      expect(passa(tipo, { jeito: 'escalar' }), `escalar ${tipo}`).toBe('objeto')
      expect(alturaDoObjeto({ mobilia: tipo }), `a sombra de ${tipo}`).toBe(1)
    }
    expect(passa('armario', { jeito: 'voar', altura: 2 })).toBe('chega')
    // O número que o mestre deu à peça ainda manda: o armário tombado, de meia casa, se escala.
    expect(andar(cena({ jeito: 'escalar' }, { props: [movel('armario', { barraPassagem: true, alturaDaSombra: 0.5 })] }))).toBe('chega')
    expect(passa('mesa', { jeito: 'voar', altura: 1 })).toBe('chega')
  })

  it('todo tipo que barra de fábrica tem a altura decidida, segura quem passa abaixo dela, e a sombra dele não muda', () => {
    const barram = TIPOS_MOBILIA.filter((tipo) => ehMovelQueBarra(tipo))
    expect(barram.filter((tipo) => alturaDecidida(tipo) === undefined), 'sem altura em moveisAltos.ts').toEqual([])
    const passa = (tipo: TipoMobilia, movimento?: MovimentoDaFicha): string => andar(cena(movimento, { props: [movel(tipo)] }))
    for (const tipo of barram) {
      const altura = alturaDoObjetoQueBarra({ mobilia: tipo })
      expect(passa(tipo, { jeito: 'voar', altura }), `voar a ${altura} sobre ${tipo}`).toBe('chega')
      expect(passa(tipo, altura > 1 ? { jeito: 'voar', altura: altura - 1 } : undefined), `abaixo de ${tipo}`).toBe('objeto')
      expect(alturaDoObjeto({ mobilia: tipo }), `a sombra de ${tipo}`).toBe(1)
    }
    const alturaDe = (tipos: TipoMobilia[]): number[] => tipos.map((tipo) => alturaDoObjetoQueBarra({ mobilia: tipo }))
    expect(alturaDe(['predioDeJanelas', 'sobradoDeArdosia', 'guindasteDeTorre', 'frontaoDeTemplo', 'estufaDeVidro'])).toEqual([3, 3, 3, 3, 3])
    expect(Math.min(...alturaDe(['muroDeFogo', 'tanqueDeVidro', 'torretaEmDomo', 'destiladorIndustrial', 'mastroDeSinais']))).toBeGreaterThanOrEqual(2)
    // O erro inverso: quem voa a 1 cruza a lava, então cruza também o que é mais baixo que uma pessoa.
    expect(alturaDe(['poco', 'chafariz', 'fossoDeBrasas'])).toEqual([1, 1, 1])
  })
})

describe('terreno custa mais', () => {
  const lama: Region = { id: 'lama', points: [{ x: 5 * G, y: 0 }, { x: 8 * G, y: 0 }, { x: 8 * G, y: 12 * G }, { x: 5 * G, y: 12 * G }], tag: 'lama', fillColor: '#6b4b2a', fillPattern: 'solid', data: {}, custoDeAndar: 3 }
  const custo = (movimento: MovimentoDaFicha | undefined, patch: Partial<MapData>, de = casa(4), para = casa(7)): number => {
    const map = cena(movimento, { ...patch, movement: { terreno: {} } })
    return custoDoTrecho(map, terrenoDaCena(map, heroina(movimento)), de, para)
  }

  it('três casas de água: nadando 3, andando 6; a lama vale o maior, e quem voa não paga nada', () => {
    const rio = { aguas: [agua(5, 8)] }
    expect(custo({ jeito: 'nadar' }, rio)).toBeCloseTo(3)
    expect(custo(undefined, rio)).toBeCloseTo(6)
    expect(custo(undefined, { ...rio, regions: [lama] })).toBeCloseTo(9)
    expect(custo({ jeito: 'voar' }, { ...rio, regions: [lama] })).toBe(3)
    // Nadar em terra pesa; escalar o barranco pesa uma vez só.
    expect(custo({ jeito: 'nadar' }, {}, casa(1), casa(4))).toBeCloseTo(6)
    expect(custo({ jeito: 'escalar' }, COISAS.barranco)).toBeCloseTo(4)
  })

  it('o passo máximo corta pelo custo, fora e dentro da batalha, e a prévia dá o mesmo número', () => {
    const map = cena(undefined, { aguas: [agua(5, 8)], movement: { terreno: {}, maxStepCells: 6 } })
    // Três casas secas até a coluna 4, e a casa e meia de água que os 3 que sobram pagam.
    const solta = validateTokenMove(map, { playerId: 'ana', tokenId: 'heroina', ...CHEGADA }, POSSE)
    expect(solta).toEqual({ ok: true, x: SAIDA.x + 4.5 * G, y: SAIDA.y })
    const passo = validateTokenMove(map, { playerId: 'ana', tokenId: 'heroina', ...casa(6) }, POSSE, { batalha: { paredesDoJogador: paredesParaAndar(map.walls, map, 0) } })
    expect(passo).toEqual({ ok: true, ...casa(5), blocos: 4, custo: 5 })
    const previa = previaDoPassoEmBatalha(map, 'heroina', casa(6))
    expect(previa.ok && { x: previa.x, blocos: previa.blocos, custo: previa.custo }).toEqual({ x: casa(5).x, blocos: 4, custo: 5 })
  })
})
