/**
 * PUXAR A TELA (22/12/2026, item 36): o mestre leva a tela de quem joga na cena aberta até um ponto. Vai só o ponto:
 * nem a cena, nem quem mais foi puxado. Quem está noutra cena, quem ainda espera a ficha e a TV ficam onde estão, e o
 * mestre lê o nome de quem não veio.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Token } from '../types/map'
import { createHostSession, type HostWorld } from './hostSession'

const CODE = 'AB12CD'
const CHAVE_DA_TV = 'chave-da-tv-0123456789abcdef'

function ficha(id: string, x: number, y: number): Token {
  return { id, characterId: null, name: `ficha-${id}`, x, y, size: 1, image: null }
}

function mapa(id: string, nome: string, tokens: Token[]): MapData {
  return { ...createEmptyMap(id, nome, 30, 10, 50), tokens }
}

const MUNDO: HostWorld = {
  open: { sceneId: 's-vila', name: 'Vila', map: mapa('m-vila', 'Vila', [ficha('t-ana', 100, 100), ficha('t-bia', 900, 300)]) },
  background: [{ sceneId: 's-mina', name: 'Mina Funda', map: mapa('m-mina', 'Mina', [ficha('t-caio', 100, 100)]) }],
}

it('a puxada vai só a quem joga na cena aberta, só com o ponto; quem está noutra cena volta pelo nome', () => {
  let n = 0
  const s = createHostSession({ code: CODE, tableKey: CHAVE_DA_TV, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const ids: Record<string, string> = {}
  for (const nome of ['Ana', 'Bia', 'Caio', 'Davi']) {
    const welcome = s.handleMessage(`c-${nome}`, { type: 'join', code: CODE, name: nome }, MUNDO).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error(`esperava o welcome de ${nome}`)
    ids[nome] = welcome.playerId
    // Davi fica esperando a ficha.
    if (nome !== 'Davi') s.assignToken(welcome.playerId, `t-${nome.toLowerCase()}`)
  }
  // A TV entra de verdade: sem ela na sala, a prova de que não recebe nada seria vazia.
  s.handleMessage('c-tv', { type: 'join', code: CODE, name: 'Mesa', role: 'table', tableKey: CHAVE_DA_TV }, MUNDO)

  expect(s.tableScreens()).toBe(1)

  const { outbound, puxados, emOutraCena } = s.puxarTela({ x: 640, y: 250, casas: 12 }, MUNDO)

  expect(outbound.map((o) => o.clientId)).toEqual(['c-Ana', 'c-Bia'])
  // Formato exato: o ponto e o tamanho da vista, nada da cena nem dos outros.
  for (const o of outbound) expect(o.msg).toEqual({ type: 'tela.puxar', id: expect.any(String), x: 640, y: 250, casas: 12 })
  expect(puxados).toEqual([ids.Ana, ids.Bia])
  expect(emOutraCena).toEqual(['Caio'])
  // Sem "Aproximar", o campo não vai: a página fica no zoom dela.
  expect(Object.keys(s.puxarTela({ x: 1, y: 2 }, MUNDO).outbound[0]?.msg ?? {}).sort()).toEqual(['id', 'type', 'x', 'y'])
})
