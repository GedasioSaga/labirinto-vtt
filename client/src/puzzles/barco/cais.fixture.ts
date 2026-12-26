import { novoDesafio } from '../../lib/desafios'
import { createEmptyMap } from '../../lib/mapFactory'
import { vehicleOf } from '../../lib/vehicle'
import type { MapData, Token } from '../../types/map'
import type { MelhoriaDoBarco } from '../tipos'
import { barcoPadrao, itemDoMaterial, materialPronto } from './barco'

/** O cais dos testes do puzzle do barco: o barco com duas a bordo, outro barco vazio e um puzzle de Melhorar com quatro melhorias. */
export const GRADE = 40
export const PASSO = 3
export const LUGARES = 18
export const EFEITOS: readonly { id: MelhoriaDoBarco; valor: number }[] = [
  { id: 'velaMaior', valor: 2 },
  { id: 'porao', valor: 5 },
  { id: 'lanterna', valor: 4 },
  { id: 'figura', valor: 0 },
]
export const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null })

export function cais(): MapData {
  const base = novoDesafio('d1', 'puzzle', { tipo: 'ponto', x: 200, y: 200 })
  if (base.minigame.jogo !== 'puzzle') throw new Error('esperava puzzle')
  const melhorias = EFEITOS.map(({ id, valor }) => ({ id, valor, efeito: true, materiais: [materialPronto('lona', 1)] }))
  const futuro = { ...barcoPadrao(), modo: 'melhorar' as const, melhorias, quantas: 0 }
  return {
    ...createEmptyMap('mapa', 'Cais', 40, 30, GRADE),
    movement: { maxStepCells: PASSO },
    tokens: [
      { ...ficha('barco', 220, 200), veiculo: { lugares: LUGARES, passageiros: ['ana', 'bia'] } },
      { ...ficha('outro', 420, 200), veiculo: { lugares: 2 } },
      { ...ficha('ana', 220, 200), mochila: [{ id: 'lona', nome: 'Lona', itemId: itemDoMaterial('lona'), quantidade: 1 }] },
      ficha('bia', 220, 200),
    ],
    desafios: [{ ...base, minigame: { ...base.minigame, puzzle: { ...base.minigame.puzzle, encaixes: [], troca: null, futuro } } }],
  }
}

export const barco = (map: MapData, id = 'barco') => {
  const token = map.tokens.find((outro) => outro.id === id)
  return token === undefined ? null : vehicleOf(token)
}
