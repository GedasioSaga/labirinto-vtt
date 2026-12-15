import { describe, expect, it } from 'vitest'
import { ADVENTURE_VERSION, parseAdventure, serializeAdventure, type Adventure } from '../../lib/adventure'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import type { MapData, Token } from '../../types/map'
import type { DiaDaFicha, JeitoSalvo } from '../../types/mapa/diaDaFicha'
import { jeitoSalvoDaVida, lerMeusJeitos, rondaDoJeitoSalvo } from './meusJeitos'
import { diaComRonda, rondaComPonto, rondaSemPonto } from './ronda'

/** "Meus jeitos" e o lápis da ronda (R2.4): o jeito guardado na aventura e a ronda desenhada, de ida e volta no arquivo. */

const GRID = 50
const ficha = (id: string, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: 100, y: 100, size: 1, image: null, ...extra })

const DIA_DO_GUARDA: DiaDaFicha = {
  dia: { faz: 'ronda', onde: { t: 'ronda', pontos: [{ x: 100, y: 100 }, { x: 300, y: 100 }] } },
  tarde: { faz: 'ronda', onde: { t: 'ronda', pontos: [{ x: 100, y: 100 }, { x: 300, y: 100 }] } },
  noite: { faz: 'fica', onde: { t: 'ponto', x: 100, y: 100 } },
}

const JEITO_DO_TOME: JeitoSalvo = {
  id: 'jeito_tome',
  nome: 'Guarda do Tomé',
  base: 'guarda',
  faz: { dia: 'ronda', tarde: 'ronda', noite: 'fica' },
  ronda: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }],
  atencao: 'esperto',
  cor: '#3a7d44',
}

function aventura(extra: Partial<Adventure> = {}): Adventure {
  return { version: ADVENTURE_VERSION, id: 'adv', name: 'Forte', startSceneId: 's1', scenes: [{ id: 's1', name: 'Forte', file: 'map.json' }], ...extra }
}

describe('"Meus jeitos" no arquivo da aventura (R2.4)', () => {
  it('o jeito guardado vai e volta igual; a aventura sem a chave volta sem ela', () => {
    const com = parseAdventure(serializeAdventure(aventura({ jeitos: [JEITO_DO_TOME, { id: 'j2', nome: 'Bicho da horta', base: 'bicho', faz: { dia: 'passeia', tarde: 'passeia', noite: 'dorme' }, sempreIgual: true }] })))
    expect(com.jeitos).toEqual([JEITO_DO_TOME, { id: 'j2', nome: 'Bicho da horta', base: 'bicho', faz: { dia: 'passeia', tarde: 'passeia', noite: 'dorme' }, sempreIgual: true }])
    const sem = parseAdventure(serializeAdventure(aventura()))
    expect('jeitos' in sem).toBe(false)
  })

  it('o leitor tolerante: o jeito torto sai, o opcional torto sai sozinho, id repetido fica o primeiro, lista vazia some', () => {
    const lidos = lerMeusJeitos([
      JEITO_DO_TOME,
      { ...JEITO_DO_TOME, nome: 'Outro com o mesmo id' },
      { id: 'sem-base', nome: 'X', faz: { dia: 'ronda', tarde: 'ronda', noite: 'fica' } },
      { id: 'hora-torta', nome: 'Y', base: 'guarda', faz: { dia: 'voa', tarde: 'ronda', noite: 'fica' } },
      { id: 'j3', nome: '  Vendedor  ', base: 'vendedor', faz: { dia: 'atende', tarde: 'atende', noite: 'dorme' }, ronda: [{ x: 'a', y: 1 }], atencao: 'muito', cor: 'vermelho' },
      'lixo',
    ])
    expect(lidos).toEqual([JEITO_DO_TOME, { id: 'j3', nome: 'Vendedor', base: 'vendedor', faz: { dia: 'atende', tarde: 'atende', noite: 'dorme' } }])
    expect(lerMeusJeitos([])).toBeUndefined()
    expect(lerMeusJeitos({ jeitos: 1 })).toBeUndefined()
  })
})

describe('a ronda do lápis (R2.4)', () => {
  it('o clique em cima da linha põe o ponto no meio; longe dela, no fim; apagar tira o ponto', () => {
    const pontos = [{ x: 0, y: 0 }, { x: 400, y: 0 }]
    expect(rondaComPonto(pontos, { x: 200, y: 10 }, GRID)).toEqual({ pontos: [{ x: 0, y: 0 }, { x: 200, y: 10 }, { x: 400, y: 0 }], i: 1 })
    expect(rondaComPonto(pontos, { x: 200, y: 200 }, GRID)).toEqual({ pontos: [...pontos, { x: 200, y: 200 }], i: 2 })
    expect(rondaSemPonto([...pontos, { x: 9, y: 9 }], 1)).toEqual([{ x: 0, y: 0 }, { x: 9, y: 9 }])
  })

  it('a ronda editada vale nas horas de ronda, vai e volta no mapa como do mestre, e vira o jeito guardado em casas', () => {
    const nova = [{ x: 150, y: 150 }, { x: 350, y: 150 }, { x: 350, y: 300 }]
    const dia = diaComRonda(DIA_DO_GUARDA, nova)
    expect(dia.dia.onde).toEqual({ t: 'ronda', pontos: nova, desenhada: true })
    expect(dia.tarde.onde).toEqual({ t: 'ronda', pontos: nova, desenhada: true })
    expect(dia.noite).toBe(DIA_DO_GUARDA.noite)
    // Menos de 2 pontos não muda nada (o leitor recusaria a ronda e levaria o dia inteiro).
    expect(diaComRonda(DIA_DO_GUARDA, [{ x: 1, y: 1 }])).toBe(DIA_DO_GUARDA)

    const vida = { jeito: 'guarda' as const, dia, atencao: 'esperto' as const, cor: '#3a7d44', meuJeito: 'jeito_tome', cone: false }
    const mapa: MapData = { ...createEmptyMap('m', 'Mapa', 20, 20, GRID), tokens: [ficha('guarda', { x: 150, y: 150, vida })] }
    expect(deserializeMap(serializeMap(mapa)).tokens[0].vida).toEqual(vida)

    const salvo = jeitoSalvoDaVida(vida, { x: 150, y: 150 }, GRID, 'j', 'Guarda do Tomé')
    expect(salvo).toEqual({ id: 'j', nome: 'Guarda do Tomé', base: 'guarda', faz: { dia: 'ronda', tarde: 'ronda', noite: 'fica' }, ronda: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }], atencao: 'esperto', cor: '#3a7d44' })
    // Noutro lugar, o mesmo desenho a partir de onde a ficha nova está.
    expect(salvo === null ? null : rondaDoJeitoSalvo(salvo, { x: 500, y: 500 }, GRID)).toEqual([{ x: 500, y: 500 }, { x: 700, y: 500 }, { x: 700, y: 650 }])
  })
})
