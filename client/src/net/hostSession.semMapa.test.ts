import { expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { createHostSession, type HostWorld } from './hostSession'

/** D2 (24/12/2026): o mestre apagou o mapa em jogo. Quem jogava espera, sabendo por quê, em vez de ver um mapa vazio no escuro. */
it('sem mapa aberto, quem jogava vai à espera com o motivo, uma vez; ao abrir outro, a tela volta', () => {
  const ficha = { id: 'tk', name: 'Ana', x: 96, y: 96, size: 1, image: null, characterId: null }
  const cais: HostWorld = { open: { sceneId: null, name: 'Cais', map: { ...createEmptyMap('m', 'Cais', 20, 12, 64), tokens: [ficha] } }, background: [] }
  const s = createHostSession({ code: 'PR12AB', visionRadius: 600, now: () => 1 })
  const entrou = s.joinWithAccount('c-ana', { code: 'PR12AB', conta: { id: 'conta-ana', nome: 'ana' } }, cais).outbound.map((o) => o.msg)
  const welcome = entrou.find((msg) => msg.type === 'welcome')
  s.assignToken(welcome?.type === 'welcome' ? welcome.playerId : '', 'tk')
  expect(s.broadcast(cais).outbound.map((o) => o.msg.type)).toContain('snapshot')

  const nenhum: HostWorld = { open: { sceneId: null, name: '', map: createEmptyMap('map_local', '', 30, 20, 64) }, background: [], semMapa: true }
  expect(s.broadcast(nenhum).outbound.map((o) => o.msg)).toEqual([{ type: 'lobby.waiting', motivo: 'sem-mapa' }])
  expect(s.broadcast(nenhum).outbound).toEqual([])
  expect(s.broadcast(cais).outbound.map((o) => o.msg.type)).toContain('snapshot')
})
