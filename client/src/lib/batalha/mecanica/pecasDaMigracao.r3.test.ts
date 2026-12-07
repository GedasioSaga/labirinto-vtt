// @vitest-environment node
/**
 * Migração das habilidades, rodada 3 (docs/design/migracao-habilidades/PLANO.md), com fichas inventadas: a Marca que dura até
 * ser usada. A passiva montada com a opção leva a marca SEM turnos (o selo não vence; sai no golpe que a aproveita), a frase
 * diz "até ser usada", a versão é a 15, e a opção sem o "some" é recusada (a marca nunca sairia).
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../fichasDaFatiaB.testkit'
import { tecnica } from '../../laboratorio/personas.testkit'
import { marcaDoCartao } from '../mecanicasAMao'
import { pecasDoCartao } from './leitura'
import { lerMecanica, precisaDaVersao15, type MecanicaV1 } from './modelo'
import type { PecaMarca } from './pecas'
import { fraseDaPeca } from './resumo'

const BASE = ficha('Inventada', { forca: 10, percepcao: 4 }, { hp: 500, sp: 100, escudo: 0 }, {})
const MARCA: PecaMarca = { tipo: 'marca', quando: 'pergunta', paga: 25, teste: '', nome: 'Pintado', vezes: 2, quem: 'todos', some: true, turnos: 2, ateUsada: true }

const passiva = (marca: PecaMarca): MecanicaV1['pecas'] => [marca]
const motivo = (marca: PecaMarca): string => {
  const lida = lerMecanica({ versao: 15, uso: 'passiva', acao: 'livre', custos: [], limite: {}, alvo: { quem: 'si', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], pecas: passiva(marca) })
  return lida.tipo === 'invalida' ? lida.motivo : lida.tipo
}

describe('rodada 3: a Marca que dura até ser usada', () => {
  it('a passiva montada deixa a marca sem turnos, a frase diz "até ser usada", pede a versão 15 e recusa a opção sem o "some"', () => {
    const olho = tecnica('Olho Pintor', BASE, (g): MecanicaV1 => ({ ...g, uso: 'passiva', acao: 'livre', custos: [], limite: {}, dano: undefined, alvo: { quem: 'si', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], pecas: passiva(MARCA) }))
    const pecas = pecasDoCartao(olho)
    expect([
      marcaDoCartao({ id: olho.id, mecanica: olho.mecanica })?.selo.turnos,
      pecas === null ? '' : fraseDaPeca(MARCA, pecas),
      precisaDaVersao15({ pecas: passiva(MARCA) }),
      motivo({ ...MARCA, some: false }).includes('precisa que a marca suma'),
    ]).toEqual([null, expect.stringContaining('até ser usada'), true, true])
  })
})
