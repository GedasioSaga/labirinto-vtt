/** Fatia da store do mapa: as fichas (pôr, mover, levar junto, condições, aura, rotina, patrulha, veículo). */
import type { MapData } from '../../types/map'
import * as mapFactory from '../../lib/mapFactory'
import { comSelecaoNoPiso, ehPiso, type ItemParaPiso } from '../../lib/pisos'
import { comRotina } from '../../lib/rotinaDoNpc'
import { applyPatrolOp, setPassosDoPonto, setPatrolConfig } from '../../lib/npcPatrol'
import { toggleTokenCondition as toggleConditionOnMap } from '../../lib/tokenConditions'
import { alternarCondicaoPropria, tirarCondicaoPropriaDasFichas, trocarCondicaoPropriaNasFichas } from '../../lib/condicoesProprias'
import { mudarFichaNoMapa } from '../../lib/prazoDaCondicao'
import { mapaComAsLigacoes } from '../../lib/ligarFicha'
import { mapaComAura } from '../../lib/auras'
import { mapaComFormaVisivel } from '../../lib/formaVisivel'
import { attachCarried, releaseCarried } from '../../lib/carry'
import { boardVehicle, comMotorista, comTripulacaoContada, leaveVehicle, passengerIdsOf, setVehicleSeats as setVehicleSeatsOnMap, vehicleCarrying } from '../../lib/vehicle'
import { comComando } from '../../lib/veiculo/comando'
import { trazerABordo } from '../../lib/veiculo/trazerABordo'
import { type MapStoreState } from './estado'
import { type ContextoDaStore } from './contexto'
import { seguraPorGenteDentro } from './genteDentroDoVeiculo'
import { emOrdemDeQuemLeva, moveTokenExplaining } from './moverFicha'

export function criarFatiaDasFichas(ctx: ContextoDaStore) {
  const { set, get, withHistory, passoSeMudou } = ctx
  return {
    addToken: (token) => withHistory((map) => mapFactory.addToken(map, token)),
    removeToken: (id) => {
      if (seguraPorGenteDentro(get().map, [{ kind: 'token', id }], () => get().removeToken(id))) return
      withHistory((map) => mapFactory.removeToken(map, id))
    },
    setTokenPosition: (id, x, y) => withHistory((map) => mapFactory.setTokenPosition(map, id, x, y)),
    setTokenPositions: (positions) => {
      const ordered = emOrdemDeQuemLeva(get().map, positions)
      if (ordered.length === 0) return
      withHistory((m) => ordered.reduce((acc, p) => mapFactory.setTokenPosition(acc, p.id, p.x, p.y), m))
    },
    levarFichasParaPerto: (positions, piso) => {
      if (!ehPiso(piso)) return
      const ordered = emOrdemDeQuemLeva(get().map, positions)
      if (ordered.length === 0) return
      const fichas: ItemParaPiso[] = ordered.map((p) => ({ kind: 'token', id: p.id }))
      withHistory((m) => ordered.reduce((acc, p) => mapFactory.setTokenPosition(acc, p.id, p.x, p.y), comSelecaoNoPiso(m, fichas, piso)), undefined, piso)
      if (get().pisoAtivo !== piso) set({ pisoAtivo: piso, pendingParentRoomId: null })
    },
    carryToken: (carriedId, carrierId) => {
      const { map } = get()
      const next = attachCarried(map, carriedId, carrierId)
      if (next !== map) withHistory(() => next)
    },
    releaseCarriedToken: (carriedId) => {
      const { map } = get()
      const next = releaseCarried(map, carriedId)
      if (next !== map) withHistory(() => next)
    },
    setTokenPositionsLive: (positions) => {
      const { map } = get()
      const present = positions.filter((p) => map.tokens.some((t) => t.id === p.id))
      if (present.length === 0) return
      set({ map: present.reduce((acc, p) => mapFactory.setTokenPosition(acc, p.id, p.x, p.y), map) })
    },
    moveToken: (id, targetX, targetY) => {
      const { map } = get()
      const token = map.tokens.find((t) => t.id === id)
      if (!token) return
      // Mesma explicação de moveTokenLive (abaixo). Recusa não mexe no mapa,
      // então também não empurra histórico: Ctrl+Z não ganha um passo que não
      // mudou nada (antes, `withHistory` rodava mesmo com o token parado).
      const next = moveTokenExplaining(map, token, targetX, targetY)
      if (next !== map) withHistory(() => next)
    },
    setTokenImage: (id, image, imageData = null) => withHistory((map) => mapFactory.setTokenImage(map, id, image, imageData)),
    renameToken: (id, name) => withHistory((map) => mapFactory.renameToken(map, id, name), `token-name:${id}`),
    updateToken: (id, patch) => withHistory((map) => ({
      ...map,
      tokens: map.tokens.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    })),
    ligarFichasAosTokens: (mudancas) => passoSeMudou((map) => mapaComAsLigacoes(map, mudancas)),
    religarFichasEmTodoOHistorico: (mudancas) => {
      if (mudancas.length === 0) return
      const religar = (map: MapData) => mapaComAsLigacoes(map, mudancas)
      set((state) => ({ map: religar(state.map), past: state.past.map(religar), future: state.future.map(religar) }))
    },
    setTokenAura: (id, tipo) => passoSeMudou((map) => mapaComAura(map, id, tipo)),
    setTokenFormaVisivel: (id, formaId) => passoSeMudou((map) => mapaComFormaVisivel(map, id, formaId)),
    toggleTokenCondition: (id, condition) => {
      const next = toggleConditionOnMap(get().map, id, condition)
      if (next !== get().map) withHistory(() => next)
    },
    alternarCondicaoPropria: (id, condicao) => {
      const next = alternarCondicaoPropria(get().map, id, condicao)
      if (next !== get().map) withHistory(() => next)
    },
    mudarCondicoesDaFicha: (id, mudar) => passoSeMudou((map) => mudarFichaNoMapa(map, id, mudar)),
    trocarCondicaoPropriaNasFichas: (condicao) => {
      const next = trocarCondicaoPropriaNasFichas(get().map, condicao)
      if (next !== get().map) withHistory(() => next)
    },
    tirarCondicaoPropriaDasFichas: (condicaoId) => {
      const next = tirarCondicaoPropriaDasFichas(get().map, condicaoId)
      if (next !== get().map) withHistory(() => next)
    },
    setTokenRotina: (id, rotina) => withHistory((map) => ({
      ...map,
      tokens: map.tokens.map((t) => (t.id === id ? comRotina(t, rotina) : t)),
    })),
    patrolAction: (id, op) => {
      const next = applyPatrolOp(get().map, id, op)
      if (next !== get().map) withHistory(() => next)
    },
    setPatrolConfig: (id, config) => {
      const next = setPatrolConfig(get().map, id, config)
      if (next !== get().map) withHistory(() => next)
    },
    setPatrolPassos: (id, indice, passos) => {
      const next = setPassosDoPonto(get().map, id, indice, passos)
      if (next !== get().map) withHistory(() => next)
    },
    setVehicleSeats: (id, lugares) => {
      const next = setVehicleSeatsOnMap(get().map, id, lugares)
      if (next !== get().map) withHistory(() => next)
    },
    setVehiclePassenger: (vehicleId, tokenId, aBordo) => {
      const { map } = get()
      if (!aBordo) {
        const next = vehicleCarrying(map, tokenId)?.id === vehicleId ? leaveVehicle(map, tokenId) : map
        if (next !== map) withHistory(() => next)
        return true
      }
      const result = boardVehicle(map, vehicleId, tokenId)
      if (!result.ok) return false
      if (result.map !== map) withHistory(() => result.map)
      return true
    },
    trazerParaOVeiculo: (vehicleId, tokenId) => {
      const { map } = get()
      const result = trazerABordo(map, vehicleId, tokenId)
      if (!result.ok) return false
      if (result.map !== map) withHistory(() => result.map)
      return true
    },
    contarTripulacao: (vehicleId, conta) => {
      const next = comTripulacaoContada(get().map, vehicleId, conta)
      if (next !== get().map) withHistory(() => next)
    },
    darOVolante: (vehicleId, tokenId) => {
      const { map } = get()
      if (tokenId !== null && !passengerIdsOf(map, vehicleId).includes(tokenId)) return false
      const next = comMotorista(map, vehicleId, tokenId)
      if (next !== map) withHistory(() => next)
      return true
    },
    darComando: (propId, liga) => {
      const next = comComando(get().map, propId, liga)
      if (next !== get().map) withHistory(() => next)
    },
  } satisfies Partial<MapStoreState>
}
