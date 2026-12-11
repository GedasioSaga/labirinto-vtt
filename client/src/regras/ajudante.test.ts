import { describe, expect, it } from 'vitest'
import { quemPodeIrAFrente } from './ajudante'

/**
 * O "próprias, senão todas". Caracterizada contra a conta que o mestre
 * (`travelCandidates`) e o jogador (antes: `isHelper` em `lib/pinTravelers.ts`)
 * escreviam à mão: `own.length > 0 ? own : mine`.
 */

interface Ficha {
  id: string
  ajudante: boolean
}

const f = (id: string, ajudante = false): Ficha => ({ id, ajudante })
const ehAjudante = (ficha: Ficha): boolean => ficha.ajudante

const casos: { nome: string; fichas: Ficha[]; esperado: string[] }[] = [
  { nome: 'nenhuma ficha', fichas: [], esperado: [] },
  { nome: 'só próprias', fichas: [f('ana'), f('bia')], esperado: ['ana', 'bia'] },
  { nome: 'própria e ajudante: só a própria', fichas: [f('guia', true), f('ana')], esperado: ['ana'] },
  { nome: 'só ajudantes: todos, na ordem', fichas: [f('guia', true), f('carregador', true)], esperado: ['guia', 'carregador'] },
]

describe('regras/ajudante: quemPodeIrAFrente', () => {
  it.each(casos)('$nome', ({ fichas, esperado }) => {
    expect(quemPodeIrAFrente(fichas, ehAjudante).map((ficha) => ficha.id)).toEqual(esperado)
  })

  it('só ajudantes devolve a mesma lista', () => {
    const fichas = [f('guia', true)]
    expect(quemPodeIrAFrente(fichas, ehAjudante)).toBe(fichas)
  })
})
