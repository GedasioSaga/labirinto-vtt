/**
 * Fatia da store da aventura: as LIGAÇÕES de viagem — o pino que leva a outra
 * cena (ou a outro ponto da mesma), as saídas dele, a mão única, trancar dos
 * dois lados, atravessar, e a escada que liga andares. A cena aberta muda pelo
 * `useMapStore`; a de fundo, por `updateBackgroundScene`.
 */
import type { ExitPassage, MapData, Pin, PinDestination, PinPassage } from '../../types/map'
import {
  buildingOfStair,
  buildPartnerStair,
  buildStairPin,
  floorSideOf,
  newFloorName,
  stairMouth,
  stairPinOf,
  withBuildingContour,
  withGridOf,
} from '../../lib/stairTravel'
import { passageOf } from '../../lib/pins'
import type { Point } from '../../pixi/world'
import * as mapFactory from '../../lib/mapFactory'
import { foraDoChaoLivre, type OffFloor } from '../../lib/offFloor'
import {
  addExit,
  arrivalPoint,
  extrasFollowingMain,
  isArrivalOnly,
  isExitPassage,
  linkWithinScene,
  nearbyArrivalPoint,
  pinFocusPoint,
  renameExit,
  resolvePinTravel,
  SAIDA_PRINCIPAL,
  sameDestination,
  setArrivalOnly,
  setExitDestination,
  setExitPassage,
  travelExitOf,
  travelExitsOf,
  unlinkWithinScene,
  type ExitPatch,
} from '../../lib/pinTravel'
import { useMapStore } from '../mapStore'
import { useToastStore } from '../toastStore'
import { sceneLookup } from './seletores'
import { withEmptyScene } from './cenaQueNasce'
import type { AdventureState } from './estado'
import type { ContextoDaAventura } from './contexto'

/** O que gravar no pino para ligar a saída `exitId` (`null` = uma saída nova) a `destino`. */
function exitPatchFor(pin: Pin, exitId: string | null, destino: PinDestination): ExitPatch {
  if (exitId === null) return addExit(pin, newExitId(), destino)
  return setExitDestination(pin, exitId, destino)
}

/** Id da saída nova ("+ Outra saída"). */
function newExitId(): string {
  return `saida_${crypto.randomUUID().slice(0, 8)}`
}

/**
 * Liga a escada `stairId` da cena aberta a `sceneId`: nasce lá a escada par,
 * com a boca em `mouthIn(mapa de lá)`, e o pino invisível de cada uma. Devolve
 * o id da escada par, ou `null` quando não liga (escada ou cena que não há).
 */
function linkStairAt(
  get: () => AdventureState,
  stairId: string,
  sceneId: string,
  passagem: PinPassage,
  mouthIn: (map: MapData) => Point,
): string | null {
  const { activeSceneId, cache } = get()
  const live = useMapStore.getState().map
  const stair = live.stairs.find((s) => s.id === stairId)
  const slot = cache[sceneId]
  if (stair === undefined || activeSceneId === null || sceneId === activeSceneId) return null
  if (slot === undefined || slot.status !== 'ok') return null
  const partnerStair = buildPartnerStair(crypto.randomUUID(), stair, mouthIn(slot.map))
  const partnerPin = partnerStair === null ? null : buildStairPin(crypto.randomUUID(), partnerStair, passagem)
  const ownPin = buildStairPin(crypto.randomUUID(), stair, passagem)
  if (partnerStair === null || partnerPin === null || ownPin === null) return null
  // O par nasce SEM destino: quem grava a volta é o guardião, quando a ida é
  // gravada logo abaixo — o mesmo caminho de `linkPinToNewArrival`.
  get().updateBackgroundScene(sceneId, (map) => mapFactory.addPin(mapFactory.addStair(map, partnerStair), partnerPin))
  const destino: PinDestination = { sceneId, pinId: partnerPin.id }
  const existing = stairPinOf(live, stairId)
  if (existing === undefined) useMapStore.getState().addPin({ ...ownPin, destino })
  else useMapStore.getState().updatePin(existing.id, { destino, passagem })
  return partnerStair.id
}

export function criarFatiaDasLigacoes(ctx: ContextoDaAventura) {
  const { set, get } = ctx
  return {
    linkPinToNewArrival: (pinId, sceneId, exitId = SAIDA_PRINCIPAL) => {
      const { activeSceneId, cache } = get()
      const live = useMapStore.getState().map
      const pin = live.pins.find((p) => p.id === pinId)
      if (pin === undefined || pin.kind !== 'viagem' || activeSceneId === null) return null
      if (sceneId === activeSceneId) {
        // ATALHO NA MESMA CENA: a chegada nasce ao lado do pino, e a chegada e
        // as duas pontas da ligação entram num passo só do desfazer.
        const chegada = mapFactory.buildPin(crypto.randomUUID(), nearbyArrivalPoint(live, pin), 'viagem')
        const comChegada = mapFactory.addPin(live, chegada)
        const ligado = linkWithinScene(comChegada, activeSceneId, pinId, exitId, chegada.id, newExitId())
        if (ligado === comChegada) return null
        useMapStore.getState().replacePins(ligado.pins)
        return chegada.id
      }
      const slot = cache[sceneId]
      if (slot === undefined || slot.status !== 'ok') return null
      // A chegada nasce SEM destino: quem grava a volta é o guardião, quando a
      // ida é gravada logo abaixo — o mesmo caminho do desfazer e do refazer.
      const arrival = mapFactory.buildPin(crypto.randomUUID(), arrivalPoint(slot.map), 'viagem')
      get().updateBackgroundScene(sceneId, (map) => mapFactory.addPin(map, arrival))
      useMapStore.getState().updatePin(pinId, exitPatchFor(pin, exitId, { sceneId, pinId: arrival.id }))
      return arrival.id
    },

    // A escada par nasce com a boca no centro livre do outro andar, para o
    // mestre achar e arrastar — o mesmo lugar da chegada de um pino novo.
    linkStairToFloor: (stairId, sceneId, passagem) => linkStairAt(get, stairId, sceneId, passagem, arrivalPoint),

    createFloorFromStair: (stairId, passagem, trazerParedes = true) => {
      const state = get()
      const live = useMapStore.getState().map
      const stair = live.stairs.find((s) => s.id === stairId)
      const mouth = stair === undefined ? null : stairMouth(stair)
      // Só dentro de uma aventura: é ela que tem "outro andar" (a seção nem aparece no mapa solto).
      if (stair === undefined || mouth === null || state.adventure === null || state.activeSceneId === null) return null
      const building = buildingOfStair(live, stair)
      const openName = state.adventure.scenes.find((entry) => entry.id === state.activeSceneId)?.name ?? live.name
      const base = building?.room !== undefined && building.room.name.trim().length > 0 ? building.room.name : openName
      // FORA DO CHÃO: o andar novo herda o que VALE na cena de onde a escada sai. Cena de antes, sem o
      // campo, vale bloqueado: o andar dela nasce bloqueado (e não livre, como a cena criada do zero).
      const herdado: OffFloor = foraDoChaoLivre(live) ? 'free' : 'blocked'
      const nome = newFloorName(base, floorSideOf(stair.direction), state.adventure.scenes.map((entry) => entry.name), openName)
      const { id, patch } = withEmptyScene(state, live, nome, null, true, herdado)
      set(patch)
      // Caça 12/11 (E13, decisão 17): o andar nasce numa lista que pode estar fechada; o aviso diz onde ele está.
      useToastStore.getState().push('info', `Andar criado: ${nome}. Ele está na aba Cenas.`)
      // Pedido de 07/12/2026 ("Ele herda e pergunta"): a grade vem como a deste andar,
      // e o contorno do prédio só se o mestre deixou "Trazer as paredes do prédio" ligado.
      get().updateBackgroundScene(id, (map) => {
        const comGrade = withGridOf(map, live)
        return trazerParedes && building !== null ? withBuildingContour(comGrade, live, building, () => crypto.randomUUID()) : comGrade
      })
      // A escada par no MESMO ponto: o contorno é o mesmo, então quem sobe chega onde estava.
      // Sem `switchScene`: o mestre continua no andar dele, com a escada no painel.
      return linkStairAt(get, stairId, id, passagem, () => mouth) === null ? null : id
    },

    unlinkStair: (stairId) => {
      const pin = stairPinOf(useMapStore.getState().map, stairId)
      if (pin !== undefined) useMapStore.getState().removePin(pin.id)
    },

    setStairPassage: (stairId, passagem) => {
      const pin = stairPinOf(useMapStore.getState().map, stairId)
      if (pin !== undefined) useMapStore.getState().updatePin(pin.id, { passagem })
    },

    linkPinToExisting: (pinId, sceneId, partnerId, exitId = SAIDA_PRINCIPAL) => {
      const { activeSceneId, cache } = get()
      const live = useMapStore.getState().map
      const pin = live.pins.find((p) => p.id === pinId)
      if (pin === undefined || pin.kind !== 'viagem' || activeSceneId === null) return false
      if (sceneId === activeSceneId) {
        // ATALHO NA MESMA CENA: as duas pontas no mapa aberto, num passo só.
        const ligado = linkWithinScene(live, activeSceneId, pinId, exitId, partnerId, newExitId())
        if (ligado === live) return false
        useMapStore.getState().replacePins(ligado.pins)
        return true
      }
      const slot = cache[sceneId]
      if (slot === undefined || slot.status !== 'ok') return false
      const partner = slot.map.pins.find((p) => p.id === partnerId)
      if (partner === undefined || partner.kind !== 'viagem') return false
      const destino: PinDestination = { sceneId, pinId: partnerId }
      // Um par, uma volta: outro pino DESTA cena (ou outra saída deste mesmo)
      // que chegava no mesmo par perde a ligação antes — senão dois caminhos
      // daqui levariam ao lugar que só traz um de volta.
      for (const other of live.pins) {
        for (const saida of travelExitsOf(other)) {
          if (!sameDestination(saida.destino, destino)) continue
          if (other.id === pinId && saida.id === exitId) continue
          const atual = useMapStore.getState().map.pins.find((p) => p.id === other.id)
          if (atual !== undefined) useMapStore.getState().updatePin(other.id, setExitDestination(atual, saida.id, null))
        }
      }
      const atual = useMapStore.getState().map.pins.find((p) => p.id === pinId)
      if (atual === undefined) return false
      // A saída desta ligação pode ter mudado de id acima (a principal
      // desligada e uma extra subindo no lugar): quem ainda não existe vira nova.
      const alvo = exitId !== null && exitId !== SAIDA_PRINCIPAL && !(atual.saidas ?? []).some((s) => s.id === exitId) ? null : exitId
      useMapStore.getState().updatePin(pinId, exitPatchFor(atual, alvo, destino))
      return true
    },

    unlinkPin: (pinId, exitId = SAIDA_PRINCIPAL) => {
      const live = useMapStore.getState().map
      const pin = live.pins.find((p) => p.id === pinId)
      if (pin === undefined) return
      const activeSceneId = get().activeSceneId
      if (activeSceneId !== null && travelExitOf(pin, exitId)?.destino.sceneId === activeSceneId) {
        // ATALHO NA MESMA CENA: o par mora aqui, e perde a volta no mesmo passo.
        useMapStore.getState().replacePins(unlinkWithinScene(live, activeSceneId, pinId, exitId).pins)
        return
      }
      useMapStore.getState().updatePin(pinId, setExitDestination(pin, exitId, null))
    },

    renamePinExit: (pinId, exitId, rotulo) => {
      const pin = useMapStore.getState().map.pins.find((p) => p.id === pinId)
      if (pin === undefined) return
      useMapStore.getState().updatePin(pinId, renameExit(pin, exitId, rotulo))
    },

    setPinOneWay: (pinId, exitId, on) => {
      const live = useMapStore.getState().map
      const pin = live.pins.find((p) => p.id === pinId)
      if (pin === undefined) return false
      const travel = resolvePinTravel(pin, get().activeSceneId, sceneLookup(get(), live), exitId)
      if (travel.status !== 'ligado') return false
      if (on && travelExitsOf(travel.partner).length > 1) return false
      const partnerId = travel.partner.id
      if (travel.sameScene === true) {
        // O par mora no mapa aberto: a marca entra no desfazer desta cena.
        useMapStore.getState().replacePins(setArrivalOnly(live, partnerId, on).pins)
        return true
      }
      get().updateBackgroundScene(travel.sceneId, (map) => setArrivalOnly(map, partnerId, on))
      return true
    },

    setPassageBothSides: (pinId, trancar) => {
      const live = useMapStore.getState().map
      const pin = live.pins.find((p) => p.id === pinId)
      if (pin === undefined) return false
      const { activeSceneId } = get()
      if (activeSceneId === null) return false
      const lookup = sceneLookup(get(), live)
      const pares = travelExitsOf(pin).flatMap((saida) => {
        const travel = resolvePinTravel(pin, activeSceneId, lookup, saida.id)
        return travel.status === 'ligado' ? [{ sceneId: travel.sceneId, pinId: travel.partner.id }] : []
      })
      if (pares.length === 0) return false
      const passagem: ExitPassage = trancar ? 'trancada' : 'pede'
      // Trancar leva o motivo deste lado ("Desabou") ao outro: o que fechou a
      // passagem fechou as duas pontas. Destrancar não mexe no motivo, que fica
      // guardado para a próxima vez, como no painel.
      const patchDoPar = trancar ? { passagem, motivo: pin.motivo } : { passagem }
      // MODO POR SAÍDA: a volta do par pode ser uma extra com modo próprio; ela
      // passa a seguir a principal que acabou de ser gravada. As outras saídas
      // do par (que levam a outro lugar) ficam como estão.
      const aqui: PinDestination = { sceneId: activeSceneId, pinId }
      const voltaParaCa = (saida: { destino: PinDestination }): boolean => sameDestination(saida.destino, aqui)
      const doPar = (map: MapData, parId: string): MapData => {
        const par = map.pins.find((p) => p.id === parId)
        if (par === undefined) return map
        const voltas = travelExitsOf(par).filter(voltaParaCa)
        if (voltas.length > 0 && voltas.every((saida) => saida.id !== SAIDA_PRINCIPAL)) {
          // A principal do par leva a OUTRO lugar: o modo e o motivo dela
          // (a porta da Cripta trancada porque "Desabou") não são desta
          // ligação. Só as extras que voltam para cá mudam.
          const comVoltas = voltas.reduce((atual: Pin, saida) => ({ ...atual, ...setExitPassage(atual, saida.id, passagem) }), par)
          return mapFactory.updatePin(map, parId, { saidas: comVoltas.saidas })
        }
        // A volta é a principal: o modo do pino muda. As extras do par sem modo
        // próprio que levam a OUTRO lugar seguiam esse modo; ganham o antigo por
        // escrito, como em `promoteExtraExit`, para o Túnel não trancar junto.
        const modoAntigo = passageOf(par)
        const semVolta = extrasFollowingMain(par, voltaParaCa) ?? par.saidas ?? []
        const guardaModo = modoAntigo !== passagem && isExitPassage(modoAntigo)
        const saidas = semVolta.map((saida) =>
          guardaModo && !voltaParaCa(saida) && !isExitPassage(saida.passagem) ? { ...saida, passagem: modoAntigo } : saida,
        )
        const mudou = saidas.some((saida, i) => saida !== par.saidas?.[i])
        return mapFactory.updatePin(map, parId, mudou ? { ...patchDoPar, saidas } : patchDoPar)
      }
      for (const par of pares) get().updateBackgroundScene(par.sceneId, (map) => doPar(map, par.pinId))
      // Deste lado, o pino inteiro: nenhuma extra fica aberta (ou trancada) por conta própria.
      const saidas = extrasFollowingMain(pin)
      useMapStore.getState().updatePin(pinId, saidas === undefined ? { passagem } : { passagem, saidas })
      return true
    },

    travelThroughPin: (pinId, exitId = SAIDA_PRINCIPAL) => {
      const live = useMapStore.getState().map
      const pin = live.pins.find((p) => p.id === pinId)
      if (pin === undefined) return false
      // Chegada oculta não leva de volta, nem para o mestre: o clique nela só
      // a seleciona, como o de um marcador.
      if (isArrivalOnly(pin)) return false
      const travel = resolvePinTravel(pin, get().activeSceneId, sceneLookup(get(), live), exitId)
      if (travel.status !== 'ligado') return false
      // Atalho na mesma cena: sem troca de cena, a câmera vai até o par.
      if (travel.sameScene === true) get().goToPoint(null, pinFocusPoint(travel.partner))
      else if (!get().switchScene(travel.sceneId, pinFocusPoint(travel.partner))) return false
      // O par aberto no painel: é ele que diz "leva de volta a …" e é nele que
      // o próximo clique atravessa de volta.
      useMapStore.getState().setSelectedPin(travel.partner.id)
      return true
    },
  } satisfies Partial<AdventureState>
}
