import { describe, expect, it } from 'vitest'
import type { Poca } from '../types/mapa/pocas'
import { avisoDaPisada, efeitosLimpos, pocaPisada } from './pocas'
import { lerPocas } from '../lib/doMapFile/pocasDoArquivo'

const GRADE = 50
const oleo: Poca = { id: 'oleo', x: 500, y: 500, raio: 1, liquido: 'oleo', efeitos: { escorrega: { ligado: true, valor: 2 }, dano: { ligado: false, valor: 9 } } }
const agua: Poca = { id: 'agua', x: 800, y: 500, raio: 1, liquido: 'agua' }
const emCima: Poca = { id: 'em-cima', x: 200, y: 200, raio: 1, liquido: 'acido', piso: 1, efeitos: { avisaAoPisar: true } }

describe('Poças: a regra', () => {
  it('avisa só quem ENTRA na poça com efeito ligado, no piso dela; ficar dentro ou poça sem efeito não avisa', () => {
    const pocas = [oleo, agua, emCima]
    expect(pocaPisada({ x: 400, y: 400 }, { x: 510, y: 490 }, pocas, GRADE, 0)?.id).toBe('oleo')
    expect(pocaPisada({ x: 505, y: 495 }, { x: 520, y: 480 }, pocas, GRADE, 0)).toBeNull()
    expect(pocaPisada({ x: 700, y: 500 }, { x: 800, y: 500 }, pocas, GRADE, 0)).toBeNull()
    expect(pocaPisada({ x: 100, y: 100 }, { x: 200, y: 200 }, pocas, GRADE, 0)).toBeNull()
    expect(pocaPisada({ x: 100, y: 100 }, { x: 200, y: 200 }, pocas, GRADE, 1)?.id).toBe('em-cima')
    // O aviso diz só os efeitos ligados: o dano desligado guarda o valor e não aparece.
    expect(avisoDaPisada('Ana', oleo)).toBe('Ana pisou na poça de óleo: escorrega 2 casas.')
    expect(avisoDaPisada(' ', emCima)).toBe('Uma ficha pisou na poça de ácido.')
  })

  it('o arquivo: sem o campo, nada; a poça torta sai e o campo torto de uma poça boa sai só ele', () => {
    expect(lerPocas(undefined)).toBeUndefined()
    expect(lerPocas([])).toBeUndefined()
    const lidas = lerPocas([
      { id: 'boa', x: 10, y: 20, raio: 9, liquido: 'sangue', cor: 'vermelho', piso: 2, efeitos: { dano: { ligado: true, valor: 500 }, escorrega: 'sim' } },
      { id: 'boa', x: 0, y: 0, raio: 1, liquido: 'agua' },
      { id: 'sem-liquido', x: 0, y: 0, raio: 1, liquido: 'mel' },
      { id: 'sem-raio', x: 0, y: 0, liquido: 'agua' },
    ])
    expect(lidas).toEqual([{ id: 'boa', x: 10, y: 20, raio: 3, liquido: 'sangue', piso: 2, efeitos: { dano: { ligado: true, valor: 99 } } }])
  })

  it('efeitos limpos: "Avisa ao pisar" desligado e o efeito ausente saem; o desligado com valor guardado fica', () => {
    expect(efeitosLimpos({ avisaAoPisar: false, escorrega: undefined, dano: { ligado: false, valor: 3 } })).toStrictEqual({ dano: { ligado: false, valor: 3 } })
    expect(efeitosLimpos({ avisaAoPisar: false })).toStrictEqual({})
  })
})
