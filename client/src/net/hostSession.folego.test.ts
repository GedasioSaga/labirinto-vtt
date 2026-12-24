/**
 * O FÔLEGO DA FURTIVIDADE NO MESTRE (23/12/2026): a ficha da jogadora anda no máximo as casas da cena a cada tanto de
 * segundos, mesmo com vários passos na mesma rajada. O arrasto do mestre não gasta nem é segurado. Desligado, a resposta
 * do passo sai como sempre saiu.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { FurtividadeNoFio } from '../regras/vida/furtividade'
import { useMapStore } from '../stores/mapStore'
import type { MapData } from '../types/map'
import type { FurtividadeDaCena } from '../types/mapa/furtividade'
import { createHostSession, type HostWorld } from './hostSession'

const CASA = 50
const LINHA = 125

function mesa(furtividade: FurtividadeDaCena, tela: FurtividadeNoFio | undefined, regua: MapData['measurementMode'] = 'chessboard') {
  const relogio = { agora: 0 }
  let map: MapData = {
    ...createEmptyMap('patio', 'Pátio', 60, 20, CASA),
    measurementMode: regua,
    tokens: [{ id: 'lara', characterId: null, name: 'Lara', x: LINHA, y: LINHA, size: 1, image: null }],
    vidaDaCena: { furtividade },
  }
  const mundo = (): HostWorld => ({ open: { sceneId: null, name: 'Pátio', map, ...(tela === undefined ? {} : { furtiva: new Map([['lara', tela]]) }) }, background: [] })
  const sessao = createHostSession({ code: 'AB12CD', visionRadius: 3000, now: () => relogio.agora, randomId: () => 'id-1' })
  const welcome = sessao.handleMessage('c1', { type: 'join', code: 'AB12CD', name: 'Bia' }, mundo()).outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  sessao.assignToken(welcome.playerId, 'lara')
  return {
    relogio,
    /** Pede `casas` para a direita (e `descer` para baixo) e devolve a resposta; o passo aceito entra no mapa. */
    pedir(casas: number, descer = 0) {
      const de = map.tokens[0] ?? { x: 0, y: 0 }
      const r = sessao.handleMessage('c1', { type: 'token.move', reqId: 'r', tokenId: 'lara', x: de.x + casas * CASA, y: de.y + descer * CASA }, mundo())
      const foi = r.applyMove
      if (foi !== undefined) map = { ...map, tokens: map.tokens.map((t) => ({ ...t, x: foi.x, y: foi.y })) }
      return r.outbound[0]?.msg
    },
    arrastoDoMestre(x: number) {
      useMapStore.setState({ map })
      useMapStore.getState().moveTokenLive('lara', x, LINHA)
      map = useMapStore.getState().map
      return map.tokens[0]?.x
    },
  }
}

it('vários passos seguidos param no fôlego e ele volta com o tempo; o mestre arrasta livre; desligado, a resposta de sempre', () => {
  const m = mesa({ ligada: true }, { fo: [5, 3], t: 'lara' })
  expect(m.pedir(2)).toEqual({ type: 'token.move.accepted', reqId: 'r', x: 225, y: LINHA, folego: [[2, 3000]] })
  m.relogio.agora = 1000
  expect(m.pedir(2)).toMatchObject({ x: 325, folego: [[2, 2000], [2, 3000]] })
  // Pediu 2, tinha 1: para no limite. Daí em diante nenhuma rajada anda mais.
  expect(m.pedir(2)).toMatchObject({ type: 'token.move.accepted', x: 375 })
  for (let i = 0; i < 20; i += 1) expect(m.pedir(i % 2 === 0 ? 1 : 0.02)).toMatchObject({ type: 'token.move.rejected', reason: 'locked' })

  // O mestre leva a ficha 20 casas adiante sem gastar nem devolver o fôlego dela.
  expect(m.arrastoDoMestre(1375)).toBe(1375)
  expect(m.pedir(1)).toMatchObject({ type: 'token.move.rejected' })
  // Os 2 primeiros voltam aos 3 s, e só eles.
  m.relogio.agora = 3000
  expect(m.pedir(4)).toMatchObject({ type: 'token.move.accepted', x: 1475 })

  const livre = { type: 'token.move.accepted', reqId: 'r', x: LINHA + 30 * CASA, y: LINHA }
  expect(mesa({ ligada: false }, undefined).pedir(30)).toEqual(livre)
  expect(mesa({ ligada: true, folego: { ligado: false, casas: 5, segundos: 3 } }, { a: 0 }).pedir(30)).toEqual(livre)
})

it('o fôlego conta casas pela régua do mapa: na diagonal do tabuleiro ela anda as 5, e só a régua reta para antes', () => {
  const tabuleiro = mesa({ ligada: true }, { fo: [5, 3], t: 'lara' })
  expect(tabuleiro.pedir(7, 7)).toEqual({ type: 'token.move.accepted', reqId: 'r', x: LINHA + 5 * CASA, y: LINHA + 5 * CASA, folego: [[5, 3000]] })
  expect(tabuleiro.pedir(1, 1)).toMatchObject({ type: 'token.move.rejected', reason: 'locked' })
  // 5 casas em linha reta são 3,53 em cada eixo.
  expect(mesa({ ligada: true }, { fo: [5, 3], t: 'lara' }, 'euclidean').pedir(7, 7)).toMatchObject({ x: LINHA + 176, y: LINHA + 176 })
})
