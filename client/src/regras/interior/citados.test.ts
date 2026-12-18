import { describe, expect, it } from 'vitest'
import { novoDesafio } from '../../lib/desafios'
import { criarMovel } from '../../lib/doMobilia/catalogo'
import { createEmptyMap } from '../../lib/mapFactory'
import { padraoDoJogo } from '../../minigames/registro'
import { estatuasPadrao } from '../../puzzles/estatuas/estatuas'
import type { MapData, Prop, Region, Token, TipoMobilia } from '../../types/map'
import type { Desafio } from '../../types/mapa/desafios'
import type { LinhaDoDia } from '../../types/mapa/diaDaFicha'
import { trocarOsMoveis } from './citados'

// TROCAR SEGURO (PARTE-4, I3, teste 1): uma sala com 6 móveis soltos, 4 citados (o dia de uma ficha, um desafio, uma mesa
// com partida aberta e uma estátua de puzzle). Trocar tira os 2 e deixa os 4 no mesmo x, y e giro, e o aviso lista os 4
// com quem cita.

const GRADE = 64
const SALA: Region = {
  id: 'r-casa',
  tag: 'sala',
  fillColor: '#8a6a44',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Casa' },
  points: [{ x: 0, y: 0 }, { x: 8 * GRADE, y: 0 }, { x: 8 * GRADE, y: 6 * GRADE }, { x: 0, y: 6 * GRADE }],
}

function movel(id: string, tipo: TipoMobilia, coluna: number, linha: number, rotation?: number): Prop {
  const posto = criarMovel(tipo, { x: (coluna + 0.5) * GRADE, y: (linha + 0.5) * GRADE }, GRADE, id)
  return rotation === undefined ? posto : { ...posto, rotation }
}

const linha = (id: string): LinhaDoDia => ({ faz: 'fica', onde: { t: 'movel', id, x: 0, y: 0 } })

function mapaDaCasa(): MapData {
  const bruna: Token = {
    id: 'tok-bruna',
    characterId: null,
    name: 'Bruna',
    x: 7 * GRADE,
    y: 5 * GRADE,
    size: 1,
    image: null,
    color: '#ffaa00',
    vida: { dia: { dia: linha('cadeira'), tarde: { faz: 'passeia', onde: { t: 'sala', id: 'r-casa' } }, noite: { faz: 'dorme', onde: { t: 'ponto', x: 1, y: 1 } } } },
  }
  const cofre: Desafio = { ...novoDesafio('d-cofre', 'alavanca', { tipo: 'objeto', propId: 'alavanca' }), nome: 'Cofre' }
  const puzzle = padraoDoJogo('puzzle')
  const galeria: Desafio = {
    ...novoDesafio('d-galeria', 'puzzle'),
    nome: 'Galeria',
    minigame: { ...puzzle, puzzle: { ...puzzle.puzzle, futuro: { ...estatuasPadrao(7), noMapa: { estatuas: [{ propId: 'estatua', x: 0, y: 0 }], marcas: [] } } } },
  }
  return {
    ...createEmptyMap('m-casa', 'Casa', 10, 8, GRADE),
    regions: [SALA],
    tokens: [bruna],
    desafios: [cofre, galeria],
    props: [
      movel('cadeira', 'cadeira', 1, 1, 90),
      movel('alavanca', 'barril', 3, 1),
      movel('mesa', 'mesa', 5, 3, 180),
      movel('estatua', 'estatua', 6, 1),
      movel('solto-1', 'caixa', 1, 4),
      movel('solto-2', 'bau', 3, 4, 270),
    ],
  }
}

describe('Trocar seguro: o citado fica', () => {
  it('tira os 2 soltos, deixa os 4 citados no mesmo lugar e diz quem cita cada um', () => {
    const antes = mapaDaCasa()
    const troca = trocarOsMoveis(antes, 'r-casa', { mesasComJogo: [{ propId: 'mesa', jogo: 'Xadrez' }] })

    expect([...troca.tirados].sort()).toEqual(['solto-1', 'solto-2'])
    for (const id of ['cadeira', 'alavanca', 'mesa', 'estatua']) {
      const de = antes.props.find((p) => p.id === id)
      const depois = troca.map.props.find((p) => p.id === id)
      expect(depois, id).toBeDefined()
      expect({ x: depois?.x, y: depois?.y, giro: depois?.rotation }).toEqual({ x: de?.x, y: de?.y, giro: de?.rotation })
    }
    const porId = Object.fromEntries(troca.ficaram.map((f) => [f.propId, f.citacoes]))
    expect(porId).toEqual({
      cadeira: [{ tipo: 'dia', ficha: 'Bruna', periodo: 'dia' }],
      alavanca: [{ tipo: 'desafio', desafio: 'Cofre' }],
      mesa: [{ tipo: 'jogoDeMesa', jogo: 'Xadrez' }],
      estatua: [{ tipo: 'estatua', desafio: 'Galeria', papel: 'estatua' }],
    })
  })
})
