/**
 * O MATO POR ÁGUA no recorte do jogador (24/12/2026): a escolha é do mestre e não vai na rede, e a do rio secreto não muda uma
 * peça da jogadora. Nem a do rio que ela vê conta que há outro por perto.
 */
import { expect, it } from 'vitest'
import { lerBloco, pecasDasBordas } from '../regras/bordas/pecas'
import type { Agua, MapData, Token } from '../types/map'
import type { MatoDaBeira } from '../types/mapa/bordas'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'

const G = 64
const ponto = (x: number, y: number) => ({ x: x * G, y: y * G })
const ANA: Token = { id: 'ana', characterId: null, name: 'Ana', x: 6 * G, y: 4 * G, size: 1, image: null }
const PROPRIO: MatoDaBeira = { ligado: true, valor: 90, pedras: false, semente: 31337 }

function cena(secreto: MatoDaBeira | null | undefined): MapData {
  const lago: Agua = { id: 'lago', tipo: 'lago', cor: '#3f86a8', pontos: [ponto(6, 6), ponto(10, 5.5), ponto(11, 9), ponto(6, 9.5)], mato: PROPRIO }
  const rio: Agua = { id: 'rio', tipo: 'rio', cor: '#3f86a8', largura: 1.5, secret: true, pontos: [ponto(3, -1), ponto(4, 5), ponto(3, 13)], ...(secreto ? { mato: secreto } : {}) }
  return {
    ...createEmptyMap('m-mato', 'Campo', 24, 12, G),
    bordas: { beira: { ligado: true, valor: 100 }, pintada: { ligado: false, valor: 40, semente: 4444 } },
    tokens: [ANA],
    aguas: secreto === undefined ? [lago] : [lago, rio],
    floor: [{ id: 'trilha', op: 'add', material: 'terra', borda: 0.4, soPintura: true, nome: 'Atalho', modifiers: {}, shape: { kind: 'corridor', points: [{ ...ponto(0, 2), width: G }, { ...ponto(24, 2), width: G }] }, mato: PROPRIO }],
    drawings: [{ id: 'caminho', kind: 'path', points: [ponto(9, 0), ponto(9, 5)], color: '#8a6a45', width: G, mato: PROPRIO }],
  }
}

it('a escolha de cada água e trilha fica no mestre, e a do rio secreto não muda uma peça da jogadora', () => {
  const vista = (m: MapData) => filterMapForPlayer(m, 'p1', { p1: ['ana'] }, 9 * G).map
  const pecas = (m: MapData) => (m.bordasVistas ?? []).flatMap((b) => lerBloco(b, G))
  const semRio = vista(cena(undefined))
  expect(pecas(semRio).length).toBeGreaterThan(10)
  for (const secreto of [null, { ligado: false, valor: 60 }, { ligado: true, valor: 100, capim: false as const, semente: 5 }]) {
    expect(pecas(vista(cena(secreto)))).toEqual(pecas(semRio))
  }
  expect(pecasDasBordas(cena(null)), 'no mestre, a escolha do rio secreto muda o mato').not.toEqual(pecasDasBordas(cena({ ligado: false, valor: 60 })))
  const dela = vista(cena(PROPRIO))
  expect([dela.aguas?.length, dela.floor.length, dela.drawings.length], 'ela recebe o lago e as duas trilhas').toEqual([1, 1, 1])
  expect(JSON.stringify(dela)).not.toMatch(/"mato"|"semente"|"pintada"|"nome":"Atalho"/)
})
