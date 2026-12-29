/**
 * A ESTAÇÃO NOVA (29/12/2026): o nome de fábrica não repete, e na linha com ponta ela fica onde a plataforma cabe inteira: o trem para com o
 * meio dele na marca, e perto demais da ponta ele parava longe dela.
 */
import { describe, expect, it } from 'vitest'
import { pontasNoPercurso, posicionar, sDentroDaLinha } from '../regras/ferrovia/composicao'
import { paradasDoPercurso } from '../regras/ferrovia/estacao'
import { percursoDoTrem } from '../regras/ferrovia/percurso'
import { passoDoTrem, tremParado, type EstadoDoTrem } from '../regras/ferrovia/trem'
import type { Trilho } from '../types/mapa/ferrovia'
import type { Trem } from '../types/mapa/trens'
import { longeDaPonta, nomeDaProximaEstacao } from './estacoesNosTrilhos'

const G = 50
const reta = (id: string, de: number, ate: number): Trilho => ({ id, tipo: 'metro', bitola: 1.1, pontos: Array.from({ length: Math.abs(ate - de) + 1 }, (_, i) => ({ x: (de + (ate > de ? i : -i)) * G, y: 5 * G })) })
const estacao = (trilho: string, pos: number, plataforma?: number) => ({ trilho, pos, lado: 1 as const, ...(plataforma === undefined ? {} : { plataforma }) })
const metro = (carros: number, trilho = 'l'): Trem => ({
  id: 'm',
  trilho,
  pos: 60,
  sentido: 1,
  velocidade: 6,
  vagoes: Array.from({ length: carros }, (_, i) => ({ id: `v${i}`, tipo: i === 0 ? 'metroPonta' : i === carros - 1 ? 'metroCauda' : 'metro' })),
})

describe('a estação nova', () => {
  it('ganha o maior número mais um, mesmo com uma apagada no meio e com nomes escolhidos pelo mestre', () => {
    const com = (...nomes: string[]): string => nomeDaProximaEstacao(nomes.map((nome) => ({ nome })))
    expect([com(), com('Estação 1', 'Estação 3'), com('Central', 'Estação 2', 'Estação 10 Norte'), nomeDaProximaEstacao(undefined)]).toEqual(['Estação 1', 'Estação 4', 'Estação 3', 'Estação 1'])
  })

  it('perto da ponta, vai para onde a plataforma cabe; no meio, na volta e na linha emendada, fica', () => {
    const linha = [reta('l', 0, 80)]
    const casa = (trilhos: Trilho[], e: ReturnType<typeof estacao>): [string, number, number] | null => {
      const la = longeDaPonta(e, { trilhos, grid: G })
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

  it('conta também o maior trem da linha: posta a três casas da ponta, ele para com o meio na marca', () => {
    const trilhos = [reta('l', 0, 120), reta('outra', 0, 120)]
    const percurso = percursoDoTrem(trilhos, 'l', G)
    if (percurso === null) throw new Error('sem percurso')
    /** Onde a estação fica, e a quantas casas da marca o meio do trem para. */
    const posta = (trem: Trem, plataforma?: number): [pos: number, longe: number] => {
      const pedida = estacao('l', 3, plataforma)
      const nela = { id: 'e', nome: 'Central', esperaS: 5, ...pedida, ...longeDaPonta(pedida, { trilhos, trens: [trem], grid: G })?.onde }
      const paradas = paradasDoPercurso(percurso, trilhos, [nela], G)
      let estado: EstadoDoTrem = { ...tremParado(sDentroDaLinha(percurso, trem.vagoes, 60 * G, -1, G), -1), marcha: 2 }
      for (let tique = 0; tique < 1000 && estado.naEstacao === null; tique += 1) estado = passoDoTrem(estado, { vagoes: trem.vagoes, velocidade: 6, paradas }, percurso, 0.2, null, G).estado
      const { nariz, cauda } = pontasNoPercurso(posicionar(percurso, trem.vagoes, estado.s, estado.rumo, G), estado.rumo)
      return [Math.round(nela.pos * 10) / 10, Math.round((Math.abs((nariz + cauda) / 2 - paradas[0].s) / G) * 10) / 10]
    }
    // Três, cinco e oito carros têm 26, 44 e 71 casas; a plataforma de fábrica, 26.
    expect([posta(metro(3)), posta(metro(5)), posta(metro(8)), posta(metro(3), 8)]).toEqual([[13.5, 0], [22.5, 0], [36, 0], [13.5, 0]])
    // O trem de outra linha e o que não cabe nesta não param ali.
    const comEste = (trem: Trem, linhas = trilhos): number | undefined => longeDaPonta(estacao('l', 3), { trilhos: linhas, trens: [trem], grid: G })?.casas
    expect([comEste(metro(8, 'outra')), comEste(metro(8), [reta('l', 0, 60)])]).toEqual([14, 14])
  })
})
