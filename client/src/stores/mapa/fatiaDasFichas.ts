/** Fatia da store do mapa: as fichas (pôr, mover, levar junto, condições, aura, rotina, patrulha, veículo). */
import type { MapData } from '../../types/map'
import * as mapFactory from '../../lib/mapFactory'
import { comSelecaoNoPiso, ehPiso, pisoDe, type ItemParaPiso } from '../../lib/pisos'
import { selectionOfItem } from '../../lib/selectionModel'
import { comRotina } from '../../lib/rotinaDoNpc'
import { applyPatrolOp, setPassosDoPonto, setPatrolConfig } from '../../lib/npcPatrol'
import { toggleTokenCondition as toggleConditionOnMap } from '../../lib/tokenConditions'
import { alternarCondicaoPropria, tirarCondicaoPropriaDasFichas, trocarCondicaoPropriaNasFichas } from '../../lib/condicoesProprias'
import { mudarFichaNoMapa } from '../../lib/prazoDaCondicao'
import { mapaComAsLigacoes } from '../../lib/ligarFicha'
import { mapaComAura } from '../../lib/auras'
import { mapaComFormaVisivel } from '../../lib/formaVisivel'
import { attachCarried, releaseCarried } from '../../lib/carry'
import { assentarNoCorpo, boardVehicle, comMotorista, comSoNaAgua, comTripulacaoContada, comViagem, comVoo, passengerIdsOf, setVehicleSeats as setVehicleSeatsOnMap, vehicleCarrying } from '../../lib/vehicle'
import { comComando } from '../../lib/veiculo/comando'
import { trazerABordo } from '../../lib/veiculo/trazerABordo'
import { descerDoVeiculo } from '../../lib/veiculo/descerDoVeiculo'
import { comVersaoEQueda } from '../../lib/veiculo/naveQueCai'
import { comCargaSolta, comObjetoNoGuindaste } from '../../regras/veiculo/guindaste'
import { objetoViraVeiculo, porQueNaoVira, porQueNaoVolta, veiculoViraObjeto } from '../../regras/veiculo/conversao'
import { comAparenciaDoVeiculo } from '../../regras/veiculo/aparencia'
import { comNivel } from '../../regras/veiculo/noAr'
import { chaoNaTelaDela } from '../chaoNaTelaDela'
import { chaveDaAparencia } from './chaveDaAparencia'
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
    porImagemNosTokens: (ids, image, imageData) => {
      if (ids.length > 0) withHistory((map) => ids.reduce((acc, id) => mapFactory.setTokenImage(acc, id, image, imageData), map))
    },
    renameToken: (id, name) => withHistory((map) => mapFactory.renameToken(map, id, name), `token-name:${id}`),
    updateToken: (id, patch) => withHistory((map) => {
      const next = { ...map, tokens: map.tokens.map((t) => (t.id === id ? { ...t, ...patch } : t)) }
      // V3 dos veículos: virado ou esticado, o bote leva os bancos junto.
      return 'rotation' in patch || 'size' in patch ? assentarNoCorpo(next, id) : next
    }),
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
        const next = vehicleCarrying(map, tokenId)?.id === vehicleId ? descerDoVeiculo(map, vehicleId, tokenId, chaoNaTelaDela) : map
        if (next !== map) withHistory(() => next)
        return true
      }
      const result = boardVehicle(map, vehicleId, tokenId)
      if (!result.ok) return false
      if (result.map !== map) withHistory(() => result.map)
      return true
    },
    virarVeiculo: (propId) => {
      const { map } = get()
      const prop = map.props.find((p) => p.id === propId)
      const recusa = porQueNaoVira(map, propId)
      if (prop === undefined || recusa !== null) return recusa
      const id = crypto.randomUUID()
      withHistory(() => objetoViraVeiculo(map, propId, id), undefined, pisoDe(prop))
      set({ selectedPinId: null, selection: selectionOfItem({ kind: 'token', id }) })
      return null
    },
    porVeiculo: (prop) => withHistory((map) => objetoViraVeiculo(mapFactory.addProp(map, prop), prop.id, crypto.randomUUID()), undefined, pisoDe(prop)),
    virarObjeto: (tokenId) => {
      const { map } = get()
      const token = map.tokens.find((t) => t.id === tokenId)
      const volta = veiculoViraObjeto(map, tokenId)
      if (token === undefined || volta === null) return porQueNaoVolta(map, tokenId)
      withHistory(() => volta.map, undefined, pisoDe(token))
      set({ selectedPinId: null, selection: selectionOfItem({ kind: 'prop', id: volta.propId }) })
      return null
    },
    mudarLuzesDoVeiculo: (tokenId, mudanca) =>
      passoSeMudou((map) => comAparenciaDoVeiculo(map, tokenId, { luminoso: mudanca }), chaveDaAparencia(tokenId, { luminoso: mudanca })),
    mudarAparenciaDoVeiculo: (tokenId, patch) => passoSeMudou((map) => comAparenciaDoVeiculo(map, tokenId, patch), chaveDaAparencia(tokenId, patch)),
    trocarVersaoDoVeiculo: (tokenId, versao) => passoSeMudou((map) => comVersaoEQueda(map, tokenId, versao, chaoNaTelaDela)),
    mudarAlturaDoVeiculo: (vehicleId, nivel) => passoSeMudou((map) => comNivel(map, vehicleId, nivel)),
    mudarVoo: (vehicleId, mudanca) => passoSeMudou((map) => comVoo(map, vehicleId, mudanca), mudanca.soOMestre !== undefined ? undefined : `veiculo-voo:${Object.keys(mudanca).join()}:${vehicleId}`),
    usarGuindaste: (vehicleId, propId) => passoSeMudou((map) => (propId === null ? comCargaSolta(map, vehicleId) : comObjetoNoGuindaste(map, vehicleId, propId))),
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
    prenderNaAgua: (vehicleId, preso) => {
      const next = comSoNaAgua(get().map, vehicleId, preso)
      if (next !== get().map) withHistory(() => next)
    },
    mudarViagem: (vehicleId, mudanca, juntar) => {
      const next = comViagem(get().map, vehicleId, mudanca)
      if (next !== get().map) withHistory(() => next, juntar)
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
