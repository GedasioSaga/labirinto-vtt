/**
 * GÁS PINTADO no recorte do jogador (`lib/nevoa/gasParaJogador.ts`): o mestre
 * pintou gás perto da ficha, longe (na névoa), numa sala secreta e um gás
 * "Oculto para jogadores", com a resposta pronta ligada. Sai só a casa que ele
 * conhece, e do gás só o desenho: nem o id do mestre, nem a resposta pronta,
 * nem a marca de segredo.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Region, Token } from '../types/map'
import type { GasDaCena } from '../types/mapa/gas'
import { comPincelada, gasEm, type Casa } from '../regras/gas'
import { createEmptyMap } from './mapFactory'
import { filterMapForPlayer } from './fogFilter'

const RAIO = 300
const CASA = 50
const ANA: Token = { id: 'ana', characterId: null, name: 'Ana', x: 100, y: 100, size: 1, image: null }
const POSSE = { p1: ['ana'] }
const MEDIDA = { casa: CASA, largura: 2000, altura: 500 }

const SALA_SECRETA: Region = {
  id: 'cofre',
  tag: 'region',
  fillColor: '#444444',
  fillPattern: 'solid',
  data: {},
  secret: true,
  room: { shape: 'rect', name: 'Cofre' },
  points: [
    { x: 150, y: 150 },
    { x: 250, y: 150 },
    { x: 250, y: 250 },
    { x: 150, y: 250 },
  ],
}

function pintado(gas: GasDaCena | undefined, casas: Casa[], cor: string): GasDaCena {
  const novo = comPincelada(gas, { casas, modo: 'pincel', cor, piso: 0 }, MEDIDA, () => `gas-do-mestre-${cor}`)
  if (novo === null || novo === undefined) throw new Error('a pincelada não pintou')
  return novo
}

function cena(): MapData {
  // Perto da Ana (casa 2,2), longe na névoa (casa 36,2) e dentro do cofre secreto (casa 4,4): o verde, com a resposta pronta.
  const verde = pintado(undefined, [[2, 2], [36, 2], [4, 4]], '#6fa452')
  // O roxo, oculto para jogadores, colado na Ana.
  const comRoxo = pintado(verde, [[1, 2]], '#8a4fc4')
  const gas: GasDaCena = {
    ...comRoxo,
    gases: comRoxo.gases.map((g) =>
      g.cor === '#8a4fc4' ? { ...g, secret: true } : { ...g, resposta: { ligada: true, tipo: 'condicao', dano: 7, condicao: 'envenenado' } },
    ),
  }
  return { ...createEmptyMap('m-gas', 'Mundo', 40, 10, CASA), tokens: [ANA], regions: [SALA_SECRETA], gas }
}

describe('Gás pintado no recorte do jogador', () => {
  it('sai só a casa que ela conhece, sem a resposta pronta, sem o oculto e sem o cofre secreto', () => {
    const view = filterMapForPlayer(cena(), 'p1', POSSE, RAIO)
    const recebido = view.map.gas
    expect(gasEm(recebido, { x: 125, y: 125 }, 0)?.cor).toBe('#6fa452')
    // A casa na névoa, a do cofre secreto e a do gás oculto não chegam.
    expect(gasEm(recebido, { x: 1825, y: 125 }, 0)).toBeNull()
    expect(gasEm(recebido, { x: 225, y: 225 }, 0)).toBeNull()
    expect(gasEm(recebido, { x: 75, y: 125 }, 0)).toBeNull()
    expect(recebido?.gases).toHaveLength(1)
    const texto = JSON.stringify(view.map)
    for (const segredo of ['gas-do-mestre', 'resposta', 'envenenado', 'secret', '#8a4fc4']) expect(texto).not.toContain(segredo)
  })
})
