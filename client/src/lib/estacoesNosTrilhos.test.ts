/**
 * A ESTAÇÃO NOVA (29/12/2026): o nome de fábrica não repete, e na linha com ponta ela fica onde a plataforma cabe inteira: o trem para com o
 * meio dele na marca, e perto demais da ponta ele parava longe dela.
 */
import { describe, expect, it } from 'vitest'
import type { Trilho } from '../types/mapa/ferrovia'
import { longeDaPonta, nomeDaProximaEstacao } from './estacoesNosTrilhos'

const G = 50
const reta = (id: string, de: number, ate: number): Trilho => ({ id, tipo: 'metro', bitola: 1.1, pontos: Array.from({ length: Math.abs(ate - de) + 1 }, (_, i) => ({ x: (de + (ate > de ? i : -i)) * G, y: 5 * G })) })
const estacao = (trilho: string, pos: number, plataforma?: number) => ({ trilho, pos, lado: 1 as const, ...(plataforma === undefined ? {} : { plataforma }) })

describe('a estação nova', () => {
  it('ganha o maior número mais um, mesmo com uma apagada no meio e com nomes escolhidos pelo mestre', () => {
    const com = (...nomes: string[]): string => nomeDaProximaEstacao(nomes.map((nome) => ({ nome })))
    expect([com(), com('Estação 1', 'Estação 3'), com('Central', 'Estação 2', 'Estação 10 Norte'), nomeDaProximaEstacao(undefined)]).toEqual(['Estação 1', 'Estação 4', 'Estação 3', 'Estação 1'])
  })

  it('perto da ponta, vai para onde a plataforma cabe; no meio, na volta e na linha emendada, fica', () => {
    const linha = [reta('l', 0, 80)]
    const casa = (trilhos: Trilho[], e: ReturnType<typeof estacao>): [string, number, number] | null => {
      const la = longeDaPonta(e, trilhos, G)
      return la === null ? null : [la.onde.trilho, Math.round(la.onde.pos * 10) / 10, la.casas]
    }
    // A de fábrica tem 26 casas: metade dela, e meia casa de folga da ponta.
    expect([casa(linha, estacao('l', 3)), casa(linha, estacao('l', 79)), casa(linha, estacao('l', 40)), casa(linha, estacao('l', 9, 16))]).toEqual([['l', 13.5, 14], ['l', 66.5, 14], null, null])
    // Curta demais para ela: o meio da linha.
    expect(casa([reta('l', 0, 20)], estacao('l', 2))).toEqual(['l', 10, 10])
    // A ponta do trecho não é a ponta da linha.
    const duas = [reta('l', 0, 40), reta('m', 80, 40)]
    expect(casa(duas, estacao('l', 38))).toBeNull()
    expect(casa([reta('l', 0, 10), reta('m', 80, 10)], estacao('l', 2))).toEqual(['m', 66.5, 14])
    const anel: Trilho = { id: 'v', tipo: 'metro', bitola: 1.1, anel: true, pontos: Array.from({ length: 60 }, (_, i) => ({ x: (30 + 20 * Math.cos((i / 60) * 2 * Math.PI)) * G, y: (30 + 20 * Math.sin((i / 60) * 2 * Math.PI)) * G })) }
    expect(casa([anel], estacao('v', 1))).toBeNull()
  })
})
