import { expect, it } from 'vitest'
import type { MapData, Pin, Token } from '../../types/map'
import { createEmptyMap } from '../mapFactory'
import { avisosDeQuemSaiuDaOrdem } from './foraDaOrdem'

const ficha = (id: string, name: string, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name, x: 100, y: 100, size: 1, image: null, ...extra })
const pino = (id: string, destino: Pin['destino'], extra: Partial<Pin> = {}): Pin => ({ id, x: 100, y: 100, kind: 'viagem', description: '', image: null, passagem: 'livre', destino, ...extra })
const cena = (sceneId: string, resto: Partial<MapData>) => ({ sceneId, map: { ...createEmptyMap(sceneId, sceneId, 20, 20, 50), ...resto } })

it('o mestre lê quem saiu da ordem por ir para dentro do veículo, ou de lá para o volante, e quando volta; quem saiu por outro caminho não entra', () => {
  const cenas = [
    cena('mar', {
      tokens: [ficha('navio', 'Andorinha', { veiculo: { lugares: 8, passageiros: ['duda'], motorista: 'duda', entrada: 'porta' } }), ficha('duda', 'Duda')],
      pins: [pino('porta', { sceneId: 'conves', pinId: 'saida' }, { presoA: 'navio' })],
    }),
    cena('conves', { tokens: [ficha('ana', 'Ana'), ficha('bia', 'Bia')], pins: [pino('saida', { sceneId: 'mar', pinId: 'porta' })] }),
    cena('ilha', { tokens: [ficha('caio', 'Caio')] }),
  ]
  expect(avisosDeQuemSaiuDaOrdem(cenas, 'mar', new Set(['bia', 'caio']))).toEqual(['Bia foi para dentro de Andorinha e saiu da ordem da luta. Volta à ordem ao sair.'])
  expect(avisosDeQuemSaiuDaOrdem(cenas, 'mar', new Set(['ana', 'bia']))).toEqual(['Ana e Bia foram para dentro de Andorinha e saíram da ordem da luta. Voltam à ordem ao sair.'])
  expect(avisosDeQuemSaiuDaOrdem(cenas, 'conves', new Set(['duda', 'caio']))).toEqual(['Duda foi para fora de Andorinha e saiu da ordem da luta. Volta à ordem ao voltar para dentro.'])
})
