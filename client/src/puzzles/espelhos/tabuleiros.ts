/**
 * OS TABULEIROS DE FÁBRICA DOS ESPELHOS (28/11): cinco grades montadas à mão,
 * da mais curta à mais longa. Cada peça está na casa e no giro do resolvido (o
 * começo gira, e com `mover` também tira de casa, as peças móveis); o teste
 * confere que o resolvido acende todos os olhos e que a busca acha a solução.
 *
 * Coordenadas (coluna, linha) a partir do canto de cima à esquerda. Giro do
 * espelho: 0 —, 1 \, 2 |, 3 /. Lado do lampião: 0 cima, 1 direita, 2 baixo, 3 esquerda.
 */
import type { CorDaLuz, PecaDeLuz, TabuleiroDeFabrica } from '../tipos'

export interface TabuleiroPronto {
  nome: string
  dificuldade: string
  lado: number
  /** As cores fazem parte do enigma: escolher este tabuleiro liga as cores (o mestre pode desligar). */
  cores: boolean
  pecas: PecaDeLuz[]
}

function montar(lado: number, partes: readonly [PecaDeLuz['tipo'], number, number, Partial<PecaDeLuz>?][]): PecaDeLuz[] {
  return partes.map(([tipo, x, y, mudar]) => ({
    tipo,
    casa: y * lado + x,
    giro: 0,
    fixa: tipo !== 'espelho' && tipo !== 'prisma',
    cor: 'branca' as CorDaLuz,
    divide: tipo === 'prisma',
    ...mudar,
  }))
}

const BARRA = { giro: 1 } as const
const SOBE = { giro: 3 } as const

export const TABULEIROS: Readonly<Record<TabuleiroDeFabrica, TabuleiroPronto>> = {
  primeiro: {
    nome: 'Primeiro reflexo',
    dificuldade: 'Fácil',
    lado: 5,
    cores: false,
    pecas: montar(5, [
      ['lampiao', 0, 1, { giro: 1 }],
      ['espelho', 3, 1, BARRA],
      ['espelho', 3, 3, SOBE],
      ['olho', 1, 3],
      ['pedra', 2, 2],
      ['pedra', 4, 4],
    ]),
  },
  colunas: {
    nome: 'Corredor das colunas',
    dificuldade: 'Médio',
    lado: 6,
    cores: false,
    pecas: montar(6, [
      ['lampiao', 0, 0, { giro: 2 }],
      ['espelho', 0, 4, BARRA],
      ['espelho', 4, 4, SOBE],
      ['espelho', 4, 1, BARRA],
      ['espelho', 5, 4, { giro: 1, fixa: true }],
      ['olho', 2, 1],
      ['pedra', 2, 2],
      ['pedra', 3, 3],
      ['pedra', 5, 1],
      ['pedra', 1, 5],
    ]),
  },
  dois: {
    nome: 'Dois olhos',
    dificuldade: 'Médio',
    lado: 7,
    cores: false,
    pecas: montar(7, [
      ['lampiao', 3, 6, { giro: 0 }],
      ['prisma', 3, 4, BARRA],
      ['espelho', 3, 1, SOBE],
      ['espelho', 6, 1, BARRA],
      ['espelho', 0, 4, SOBE],
      ['olho', 6, 4],
      ['olho', 0, 6],
      ['pedra', 1, 1],
      ['pedra', 5, 3],
      ['pedra', 5, 5],
    ]),
  },
  vitral: {
    nome: 'Vitral',
    dificuldade: 'Médio, com cores',
    lado: 7,
    cores: true,
    pecas: montar(7, [
      ['lampiao', 0, 3, { giro: 1 }],
      ['prisma', 3, 3, BARRA],
      ['prisma', 4, 3, { cor: 'vermelha', divide: false, fixa: true }],
      ['prisma', 3, 5, { cor: 'azul', divide: false, fixa: true }],
      ['espelho', 6, 3, SOBE],
      ['espelho', 3, 6, SOBE],
      ['olho', 6, 0, { cor: 'vermelha' }],
      ['olho', 0, 6, { cor: 'azul' }],
      ['pedra', 1, 1],
      ['pedra', 5, 5],
      ['pedra', 1, 5],
      ['pedra', 5, 1],
    ]),
  },
  cripta: {
    nome: 'Cripta do farol',
    dificuldade: 'Difícil',
    lado: 9,
    cores: false,
    pecas: montar(9, [
      ['lampiao', 0, 8, { giro: 0 }],
      ['espelho', 0, 5, SOBE],
      ['prisma', 4, 5, BARRA],
      ['espelho', 8, 5, SOBE],
      ['espelho', 8, 1, BARRA],
      ['espelho', 5, 1, { giro: 3, fixa: true }],
      ['espelho', 4, 7, SOBE],
      ['espelho', 2, 7, BARRA],
      ['olho', 5, 3],
      ['olho', 2, 2],
      ['pedra', 1, 2],
      ['pedra', 3, 3],
      ['pedra', 6, 3],
      ['pedra', 6, 6],
      ['pedra', 7, 7],
      ['pedra', 4, 2],
    ]),
  },
}
