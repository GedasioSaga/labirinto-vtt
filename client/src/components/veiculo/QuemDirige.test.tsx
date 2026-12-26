/** O cartão "Quem dirige" diz o mesmo que as jogadoras leem (26/12/2026): com o jogador fora da mesa, o lugar está vago para elas. */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it } from 'vitest'
import type { PlayerInfo } from '../../net/hostSession'
import type { VeiculoNoPainel } from '../../stores/aventura/fatiaDoMapaDeDentro'
import { useDonosDasFichasStore } from '../../stores/donosDasFichasStore'
import type { Token } from '../../types/map'
import { QuemDirige } from './QuemDirige'

afterEach(() => useDonosDasFichasStore.getState().clear())

it('quem dirigia caiu ou está no Volto já: o cartão diz que o lugar está livre para os outros, e volta atrás quando ele volta', () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  const ficha = (id: string): Token => ({ id, characterId: null, name: id, x: 0, y: 0, size: 1, image: null })
  const painel: VeiculoNoPainel = {
    lotacao: { lugares: 4, porFora: [ficha('rute')], dentro: [], ocupados: 1 },
    nomeDaCena: () => '', dentro: null, portaPerdida: false, jogadoresDentro: 0, dirige: 'rute', ehDeJogador: () => true, comandos: 0, cenas: [],
  }
  const ana: PlayerInfo = { clientId: 'c1', playerId: 'p1', name: 'Ana', status: 'playing', connected: true, tokenIds: ['rute'], visionRadius: 300, visionFactor: 1 }
  const caixa = document.createElement('div')
  const raiz = createRoot(caixa)
  act(() => raiz.render(<QuemDirige token={ficha('navio')} painel={painel} />))
  const chega = (mudou: Partial<PlayerInfo>): string => {
    act(() => useDonosDasFichasStore.getState().setFromPlayers([{ ...ana, ...mudou }]))
    return caixa.textContent ?? ''
  }
  expect(chega({})).toContain('É o jogador dessa ficha que move o veículo.')
  expect(chega({ connected: false, clientId: null })).toContain('para os outros, ninguém dirige')
  expect(chega({ away: true })).toContain('para os outros, ninguém dirige')
  expect(chega({})).toContain('É o jogador dessa ficha que move o veículo.')
  act(() => raiz.unmount())
})
