/** Fatia da store do mapa: o que a sala guarda (nome, teto, cômodo, perigos, gatilhos, escuro, esteira), os pinos, os desafios, os papéis e as zonas ocultas. */
import * as perigo from '../../lib/perigo'
import { adicionarDesafio, atualizarDesafio, removerDesafio } from '../../lib/desafios'
import { comBarcoEmDia } from '../../puzzles/barco/noMapa'
import { comFormaDaZona, paintRevealArea as paintRevealAreaOnMap, paintRevealBrush as paintRevealBrushOnMap } from '../../lib/concealBrush'
import * as mapFactory from '../../lib/mapFactory'
import { mudarTelhado, telhadoDeFabrica, vestirTelhado } from '../../lib/telhado/telhadoDaSala'
import { amarrarAoEstado as amarrarNoMapa } from '../../lib/estadoDoMundo'
import { pullLever } from '../../lib/lever'
import { advanceHazard as advanceHazardOnMap, setRoomHazard as setRoomHazardOnMap, setRoomHazardColor as setRoomHazardColorOnMap } from '../../lib/hazards'
import { setSelectionSecret as setSelectionSecretOnMap } from '../../lib/batchSecret'
import { setRegionTrigger as setRegionTriggerOnMap, setRegionTriggerRevealed as setRegionTriggerRevealedOnMap } from '../../lib/areaTriggers'
import { advanceConveyors as advanceConveyorsOnMap, setRoomConveyor as setRoomConveyorOnMap } from '../../lib/conveyors'
import { setPinCabin as setPinCabinOnMap } from '../../lib/cabins'
import { mapaComPapel, mapaComPapelMudado, mapaSemPapel } from '../../documentos/noMapa'
import { type MapStoreState } from './estado'
import { type ContextoDaStore } from './contexto'
import { seguraPorGenteDentro } from './genteDentroDoVeiculo'
import { chaveDoArrastoDoPino } from './historico'
import { escolhaNoPainel } from './selecao'

export function criarFatiaDasSalasEPinos(ctx: ContextoDaStore) {
  const { set, get, withHistory, passoSeMudou } = ctx
  return {
    setRoomName: (id, name) => withHistory((map) => mapFactory.setRoomName(map, id, name), `room-name:${id}`),
    setRoomLabelOffsetLive: (id, offset) => set((state) => ({ map: mapFactory.setRoomLabelOffset(state.map, id, offset) })),
    // As fábricas abaixo devolvem o mesmo `map` quando nada muda: sem entrada de histórico vazia.
    setRoomNameHiddenFromPlayers: (id, hidden) => {
      if (mapFactory.setRoomNameHiddenFromPlayers(get().map, id, hidden) === get().map) return
      withHistory((map) => mapFactory.setRoomNameHiddenFromPlayers(map, id, hidden))
    },
    setRoomLabelStyle: (id, patch) => {
      if (mapFactory.setRoomLabelStyle(get().map, id, patch) === get().map) return
      // Só o slider e o seletor de cor emendam: liga/desliga é um passo cada.
      const continuous = patch.plate === undefined && patch.vertical === undefined
      const typingKey = continuous ? `room-label-style:${id}:${Object.keys(patch).sort().join(',')}` : undefined
      withHistory((map) => mapFactory.setRoomLabelStyle(map, id, patch), typingKey)
    },
    setRoomRoof: (id, roof) => {
      if (mapFactory.setRoomRoof(get().map, id, roof) === get().map) return
      withHistory((map) => mapFactory.setRoomRoof(map, id, roof))
    },
    setRoomRoofStyle: (id, patch) => {
      if (mapFactory.setRoomRoofStyle(get().map, id, patch) === get().map) return
      // O seletor nativo de cor dispara a cada arraste: "Outra cor…" emenda num passo só de Ctrl+Z.
      const typingKey = patch.modelo === undefined && patch.cor !== undefined && patch.cor !== null ? `room-roof-color:${id}` : undefined
      withHistory((map) => mapFactory.setRoomRoofStyle(map, id, patch), typingKey)
    },
    definirChamine: (id, ligada) => {
      if (mapFactory.definirChamine(get().map, id, ligada) === get().map) return
      withHistory((map) => mapFactory.definirChamine(map, id, ligada))
    },
    mudarTelhado: (id, mudanca) => {
      if (mudarTelhado(get().map, id, mudanca) === get().map) return
      // Só o que se arrasta junta os passos: duas formas escolhidas em seguida são dois Ctrl+Z.
      const arrasta = (['inclinacao', 'beiral', 'neve'] as const).find((campo) => mudanca[campo] !== undefined)
      withHistory((map) => mudarTelhado(map, id, mudanca), arrasta === undefined ? undefined : `telhado:${id}:${arrasta}`)
    },
    vestirTelhado: (id, pronto) => {
      if (vestirTelhado(get().map, id, pronto) === get().map) return
      withHistory((map) => vestirTelhado(map, id, pronto))
    },
    telhadoDeFabrica: (id) => {
      if (telhadoDeFabrica(get().map, id) === get().map) return
      withHistory((map) => telhadoDeFabrica(map, id))
    },
    definirGrade: (id, ligada) => {
      if (mapFactory.definirGrade(get().map, id, ligada) === get().map) return
      withHistory((map) => mapFactory.definirGrade(map, id, ligada))
    },
    definirFeitioDaParede: (id, feitio) => {
      if (mapFactory.definirFeitioDaParede(get().map, id, feitio) === get().map) return
      withHistory((map) => mapFactory.definirFeitioDaParede(map, id, feitio))
    },
    definirMaterialDaParede: (id, material) => {
      if (mapFactory.definirMaterialDaParede(get().map, id, material) === get().map) return
      withHistory((map) => mapFactory.definirMaterialDaParede(map, id, material))
    },
    definirVistaDosMoveis: (vista) => {
      if (mapFactory.definirVistaDosMoveis(get().map, vista) === get().map) return
      withHistory((map) => mapFactory.definirVistaDosMoveis(map, vista))
    },
    definirTresQuartosDosMoveis: (ids, ligada) => {
      if (mapFactory.definirTresQuartosDosMoveis(get().map, ids, ligada) === get().map) return
      withHistory((map) => mapFactory.definirTresQuartosDosMoveis(map, ids, ligada))
    },
    definirManchasDoChao: (ligadas) => {
      if (mapFactory.definirManchasDoChao(get().map, ligadas) === get().map) return
      withHistory((map) => mapFactory.definirManchasDoChao(map, ligadas))
    },
    definirEstiloVisual: (estilo) => {
      // O mesmo estilo devolve o mesmo mapa: sem passo vazio no desfazer.
      if (mapFactory.definirEstiloVisual(get().map, estilo) === get().map) return
      withHistory((map) => mapFactory.definirEstiloVisual(map, estilo))
    },
    setRoomComodo: (id, comodo) => {
      if (mapFactory.setRoomComodo(get().map, id, comodo) === get().map) return
      withHistory((map) => mapFactory.setRoomComodo(map, id, comodo))
    },
    setRoomTexts: (id, patch) => {
      if (mapFactory.setRoomTexts(get().map, id, patch) === get().map) return
      withHistory((map) => mapFactory.setRoomTexts(map, id, patch))
    },
    setRoomFaccao: (id, faccao) => {
      if (mapFactory.setRoomFaccao(get().map, id, faccao) === get().map) return
      withHistory((map) => mapFactory.setRoomFaccao(map, id, faccao), `room-faccao:${id}`)
    },
    setSceneAlerta: (nivel) => {
      if (mapFactory.setSceneAlerta(get().map, nivel) === get().map) return
      withHistory((map) => mapFactory.setSceneAlerta(map, nivel))
    },
    setRoomHazard: (roomId, kind) => {
      // Um id só para as duas chamadas: a conferência e a gravação criam a MESMA zona.
      const id = crypto.randomUUID()
      if (setRoomHazardOnMap(get().map, roomId, kind, () => id) === get().map) return
      withHistory((map) => setRoomHazardOnMap(map, roomId, kind, () => id))
    },
    setRoomHazardColor: (roomId, cor) => {
      if (setRoomHazardColorOnMap(get().map, roomId, cor) === get().map) return
      withHistory((map) => setRoomHazardColorOnMap(map, roomId, cor), `room-hazard-cor:${roomId}`)
    },
    advanceHazard: (hazardId) => {
      if (advanceHazardOnMap(get().map, hazardId) === get().map) return
      withHistory((map) => advanceHazardOnMap(map, hazardId))
    },
    porPerigoNaSala: (salaId, tipo) => {
      const id = `perigo_${crypto.randomUUID()}`
      if (perigo.porPerigoNaSala(get().map, salaId, tipo, id) === get().map) return
      withHistory((map) => perigo.porPerigoNaSala(map, salaId, tipo, id))
    },
    avancarPerigo: (perigoId) => {
      if (perigo.avancarPerigo(get().map, perigoId) === get().map) return
      withHistory((map) => perigo.avancarPerigo(map, perigoId))
    },
    apagarPerigo: (perigoId) => {
      if (perigo.apagarPerigo(get().map, perigoId) === get().map) return
      withHistory((map) => perigo.apagarPerigo(map, perigoId))
    },
    setRegionTrigger: (regionId, kind) => {
      // Um id só para as duas chamadas: a conferência e a gravação criam o MESMO gatilho.
      const id = crypto.randomUUID()
      if (setRegionTriggerOnMap(get().map, regionId, kind, () => id) === get().map) return
      withHistory((map) => setRegionTriggerOnMap(map, regionId, kind, () => id))
    },
    setRegionTriggerRevealed: (regionId, revealed) => {
      if (setRegionTriggerRevealedOnMap(get().map, regionId, revealed) === get().map) return
      withHistory((map) => setRegionTriggerRevealedOnMap(map, regionId, revealed))
    },
    setRoomDark: (id, dark) => {
      if (mapFactory.setRoomDark(get().map, id, dark) === get().map) return
      withHistory((map) => mapFactory.setRoomDark(map, id, dark))
    },
    setRoomSeeThrough: (id, campo, ligado) => {
      if (mapFactory.setRoomSeeThrough(get().map, id, campo, ligado) === get().map) return
      withHistory((map) => mapFactory.setRoomSeeThrough(map, id, campo, ligado))
    },
    setRoomVisionRadius: (id, raio) => {
      if (mapFactory.setRoomVisionRadius(get().map, id, raio) === get().map) return
      withHistory((map) => mapFactory.setRoomVisionRadius(map, id, raio))
    },
    setRoomConveyor: (roomId, setting) => {
      // Um id só para as duas chamadas: a conferência e a gravação criam a MESMA esteira.
      const id = crypto.randomUUID()
      if (setRoomConveyorOnMap(get().map, roomId, setting, () => id) === get().map) return
      withHistory((map) => setRoomConveyorOnMap(map, roomId, setting, () => id))
    },
    advanceConveyors: (radii) => {
      if (advanceConveyorsOnMap(get().map, radii) === get().map) return
      withHistory((map) => advanceConveyorsOnMap(map, radii))
    },
    setPinCabin: (pinId, targetId) => {
      if (setPinCabinOnMap(get().map, pinId, targetId) === get().map) return
      withHistory((map) => setPinCabinOnMap(map, pinId, targetId))
    },
    setItemSecret: (kind, id, secret) => {
      if (mapFactory.setItemSecret(get().map, kind, id, secret) === get().map) return
      withHistory((map) => mapFactory.setItemSecret(map, kind, id, secret))
    },
    setSelectionSecret: (secret) => {
      const { map, selection } = get()
      if (setSelectionSecretOnMap(map, selection, secret) === map) return
      withHistory((current) => setSelectionSecretOnMap(current, selection, secret))
    },
    setSelectedPin: (id) => set(id === null ? { selectedPinId: null } : escolhaNoPainel({ kind: 'pino', id })),
    setPinKind: (kind) => set({ pinKind: kind }),
    setPinIcon: (icon) => set({ pinIcon: icon }),
    // Sem cadeado aqui: escada, viagem e "Passar para pede" passam por estas
    // ações, e o pino deles segue a escada ou é estado de sessão. Quem recusa
    // camada travada é o gesto (`stores/pinoPeloGesto.ts`, `PixiCanvas`).
    addPin: (pin) => withHistory((map) => mapFactory.addPin(map, pin)),
    replacePins: (pins) => {
      if (get().map.pins === pins) return
      withHistory((map) => ({ ...map, pins }))
    },
    settlePins: (pins) => {
      if (get().map.pins === pins) return
      set((state) => ({ map: { ...state.map, pins } }))
    },
    updatePin: (id, patch) => {
      if (mapFactory.updatePin(get().map, id, patch) === get().map) return
      withHistory((map) => mapFactory.updatePin(map, id, patch), chaveDoArrastoDoPino(id, patch))
    },
    pullLever: (pinId) => {
      if (pullLever(get().map, pinId) === get().map) return
      withHistory((map) => pullLever(map, pinId))
    },
    movePinLive: (id, x, y) => set((state) => ({ map: mapFactory.setPinPosition(state.map, id, x, y) })),
    removePin: (id) => {
      if (mapFactory.removePin(get().map, id) === get().map) return
      // A porta de um veículo com jogador dentro: a mesma pergunta de apagar o veículo.
      if (seguraPorGenteDentro(get().map, [{ kind: 'pin', id }], () => get().removePin(id))) return
      withHistory((map) => mapFactory.removePin(map, id))
      if (get().selectedPinId === id) set({ selectedPinId: null })
    },
    addDesafio: (desafio) => withHistory((map) => adicionarDesafio(map, desafio)),
    updateDesafio: (id, patch, chave) => {
      if (atualizarDesafio(get().map, id, patch) === get().map) return
      // Digitar o nome é UM passo do desfazer, como o nome do pino.
      const soONome = Object.keys(patch).length === 1 && 'nome' in patch
      // O número mudado no puzzle do barco vale no barco no mesmo passo do desfazer.
      withHistory((map) => comBarcoEmDia(atualizarDesafio(map, id, patch), id), chave ?? (soONome ? `desafio-nome:${id}` : undefined))
    },
    mudarDesafioLive: (id, patch) => {
      const proximo = atualizarDesafio(get().map, id, patch)
      if (proximo !== get().map) set({ map: proximo })
    },
    removeDesafio: (id) => {
      if (removerDesafio(get().map, id) === get().map) return
      withHistory((map) => removerDesafio(map, id))
    },
    mudarBarcoDoPuzzle: (mudar) => passoSeMudou(mudar),
    mudarPinosNoMapa: (mudar, chave) => passoSeMudou(mudar, chave),
    addPapelNoMapa: (papel) => passoSeMudou((map) => mapaComPapel(map, papel)),
    mudarPapelNoMapa: (id, mudar, chave) => passoSeMudou((map) => mapaComPapelMudado(map, id, mudar), chave),
    mudarPapelNoMapaLive: (id, mudar) => {
      const proximo = mapaComPapelMudado(get().map, id, mudar)
      if (proximo !== get().map) set({ map: proximo })
    },
    removePapelNoMapa: (id) => passoSeMudou((map) => mapaSemPapel(map, id)),
    setSelectedConcealZone: (id) => set(id === null ? { selectedConcealZoneId: null } : escolhaNoPainel({ kind: 'zona', id })),
    addConcealZone: (zone) => withHistory((map) => mapFactory.addConcealZone(map, zone)),
    updateConcealZone: (id, patch) => {
      if (mapFactory.updateConcealZone(get().map, id, patch) === get().map) return
      withHistory((map) => mapFactory.updateConcealZone(map, id, patch))
    },
    removeConcealZone: (id) => {
      if (mapFactory.removeConcealZone(get().map, id) === get().map) return
      withHistory((map) => mapFactory.removeConcealZone(map, id))
      if (get().selectedConcealZoneId === id) set({ selectedConcealZoneId: null })
    },
    amarrarAoEstado: (amarra, valorAtual) => {
      if (amarrarNoMapa(get().map, amarra, valorAtual) === get().map) return
      withHistory((map) => amarrarNoMapa(map, amarra, valorAtual))
    },
    paintRevealBrush: (stroke, radius, mode) => {
      const { map, pisoAtivo } = get()
      const result = paintRevealBrushOnMap(map, stroke, radius, mode, pisoAtivo)
      if (result.map !== map) withHistory(() => result.map)
      return result.hitZone
    },
    paintRevealArea: (ring, mode) => {
      const { map, pisoAtivo } = get()
      const result = paintRevealAreaOnMap(map, ring, mode, pisoAtivo)
      if (result === null) return 'grande'
      if (result.map !== map) withHistory(() => result.map)
      return result.hitZone
    },
    mudarFormaDaZona: (id, pedacos) => {
      const proximo = comFormaDaZona(get().map, id, pedacos, () => crypto.randomUUID())
      if (proximo !== get().map) withHistory(() => proximo)
    },
  } satisfies Partial<MapStoreState>
}
