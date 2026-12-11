import { create } from 'zustand'
import type {
  ExitPassage,
  MapData,
  ModeloDeCamadas,
  Pin,
  PinDestination,
  PinPassage,
  Stair,
  Token,
} from '../types/map'
import { modeloParaOPasso } from '../lib/camadas/modelo'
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
  type StairTravelProps,
} from '../lib/stairTravel'
import { passageOf } from '../lib/pins'
import type { AppliedItems } from '../net/hostSession'
import { applyItemChange } from '../lib/items'
import { ehTrocaOuPagamento, fichasComOsBonecos, mapaComAsFichas, mapaSemOEspelho, mudancaNasFichas, passosComAsFichas } from '../lib/mochila/espelho'
import { acertarBonecosDasFichas, avisosDoAcerto, type FichaSeparada } from '../lib/mochila/transicao'
import { congelarNoMapa, descongelarTudoNoMapa } from '../lib/congelar'
import type { Point } from '../pixi/world'
import * as mapFactory from '../lib/mapFactory'
import { cenaTemChao, foraDoChaoLivre, type OffFloor } from '../lib/offFloor'
import { moverNaCena, planejarRotina, type MovimentoDaRotina } from '../lib/rotinaDoNpc'
import { pisoDe } from '../lib/pisos'
import { travessiaDaFicha, type SceneHistory } from '../lib/travessiaDaFicha'
import { comFichasNoPadrao, comTamanhoAoEntrar, fichasForaDoPadrao, tamanhoAoEntrar } from '../lib/tamanhoAoEntrar'
import {
  cleanSceneName,
  comFixadas,
  comPeriodo,
  nestScene,
  newSceneId,
  removeSceneKeepingInside,
  sceneFileFor,
  withPublicSceneName,
  shiftSceneAmongSiblings,
  type SceneEntry,
} from '../lib/adventure'
import type { Personagem } from '../lib/personagem'
import { rpgDe, type PastaAberta } from '../lib/pastasDeMapas'
import { personagemComMidia } from '../lib/imagensDaFicha'
import { comAutor, comoTudoOuNada, marcaDaBase } from '../net/nuvem/emissor'
import { aplicarEstadoNoMapa, comValorAtual, contarMudancas, novoEstadoDoMundo, type ResumoDaTroca } from '../lib/estadoDoMundo'
import { comCabineEm, comChamada, comParada, novaCabine, proximaChamada, semFila } from '../lib/cabine'
import {
  addExit,
  arrivalPoint,
  arrivalSpot,
  extrasFollowingMain,
  isArrivalOnly,
  isExitPassage,
  linkBack,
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
  travelLinkChanges,
  unlinkBack,
  unlinkFromScene,
  unlinkWithinScene,
  type ExitPatch,
} from '../lib/pinTravel'
import { cloneSceneMap } from '../lib/entityClone'
import { alternarFixada } from '../lib/cenasFixadas'
import { loadPendingScenes, type ArrivedScene } from '../lib/mapFileIO'
import { removeSelectionItem, selectionHas, type SelectionItem } from '../lib/selectionModel'
import { pushPast, useMapStore, type MapClipboard } from './mapStore'
import { useSessionStore } from './sessionStore'
import { useToastStore } from './toastStore'
import {
  donoDasEquipes,
  donoDasPastasDeFichas,
  donoDosLugaresDasFichas,
  donoDosPersonagens,
  espelhoDasFichas,
  fichasDonasDaMochila,
  pastaQueManda,
  todoBonecoMostraAFicha,
} from './donoDasFichas'
import { gravarAventura, gravarPastaSuja, receberCenaDaCopia, temTrabalhoPorSalvar } from './persistenciaDaAventura'
import type { SceneSlot, AdventureState, CenaApagada } from './aventura/estado'
import {
  periodoDaSessao,
  type SceneState,
  mapOfScene,
  cenasDeFundoComChao,
  quantasCenasComChao,
  pinScenesOf,
  sceneLookup,
  stairTravelOf,
  travelSceneOptions,
  cenasCarregadas,
} from './aventura/seletores'
import { SCENE_ARRIVAL_BATCH_MS, slotFor, failLoadingSlots, earlyScenes, arrivedScenes } from './aventura/chegadaDasCenas'
import { avisarApito } from './aventura/apito'
import { aventuraDoMapaSolto, withEmptyScene } from './aventura/cenaQueNasce'
import { semParadasDaCena, comPinosDeVolta, withoutLinksTo, sceneToOpenInstead } from './aventura/apagarCena'

export { subscribeToApito } from './aventura/apito'
export type { ApitoTocado } from './aventura/apito'

export {
  periodoDaSessao,
  sceneList,
  sceneMaps,
  sceneDeletionInfo,
  quantasCenasComChao,
  pinScenesOf,
  pinTravelOf,
  stairTravelOf,
  pinExitsTravelOf,
  unlinkedTravelPinIds,
  travelSceneOptions,
  hereSceneOption,
  travelDestinationOptions,
  pinTravelOptions,
  hostWorldOf,
} from './aventura/seletores'
export type { ScenePlayer, SceneDeletionInfo, PinExitTravel } from './aventura/seletores'

export type {
  SceneSlot,
  SceneLoadingSlot,
  CarriedToken,
  CameraRequest,
  SceneListItem,
  AdventureState,
  CenaApagada,
} from './aventura/estado'

// O dono das fichas (pasta x aventura) mora em `donoDasFichas.ts`; quem já lia daqui continua lendo.
export {
  equipesAtivas,
  fichasDonasDoProprioMapa,
  fichasNoAcervoAtivas,
  herdaDaPasta,
  mochilaMoraNaFicha,
  pastasDeFichasAtivas,
  personagensAtivos,
  sistemaAtivo,
  temRpgNoMapa,
} from './donoDasFichas'

/**
 * AVENTURA COM VÁRIAS CENAS, do lado do editor do mestre.
 *
 * A cena ABERTA mora no `useMapStore`, como qualquer mapa sempre morou — o
 * canvas, o desfazer e a rede continuam lendo de lá sem saber de aventura. As
 * OUTRAS cenas moram aqui, em `cache`, cada uma com o próprio histórico de
 * desfazer: trocar de cena guarda o `{ map, past, future }` da que sai e
 * devolve o da que entra. Por isso mudança numa cena de fundo nunca entra no
 * desfazer da cena aberta (`updateBackgroundScene` não toca no `useMapStore`).
 *
 * MAPA JÁ É AVENTURA (leva 18/11, seção 2.5): o mapa novo (`abrirMapaNovo`)
 * e o mapa solto antigo que abre (`open`) já entram como aventura de UMA cena
 * — o próprio mapa, no mesmo arquivo; o `adventure.json` nasce no primeiro
 * Salvar. `adventure === null` só sobra antes do primeiro mapa e onde alguém
 * põe um mapa no editor sem passar por aqui; quem precisa da aventura nesse
 * caso a cria sem perguntar (`virarAventura`).
 *
 * Gravar é `flush`: escreve a cena aberta, as de fundo com mudança pendente e
 * por último o `adventure.json`. Trocar de cena NÃO grava no disco — só no
 * cache —, então a troca funciona igual sem Tauri e nunca falha no meio.
 */

const EMPTY = {
  adventure: null,
  dir: null,
  rootPath: null,
  rootMapId: null,
  activeSceneId: null,
  previousSceneId: null,
  cache: {},
  dirty: {},
  structureDirty: false,
  cenaApagada: null,
  cameraRequest: null,
  pasta: null,
  pastaSuja: false,
} satisfies Partial<AdventureState>

/** Sufixo do nome da cena duplicada, o mesmo da cópia de mapa e de sala. */
const SCENE_COPY_SUFFIX = ' (cópia)'

/**
 * O "Leva a…" da escada `stair` da cena aberta, pronto para o painel dela
 * (`components/StairControls.tsx`): as outras cenas, para onde leva hoje e o
 * modo, com as ações ligadas a esta store. `null` fora de uma aventura: no
 * mapa solto não há outro andar, e a seção não aparece.
 */
export function stairTravelPanel(state: SceneState, liveMap: MapData, stair: Stair): StairTravelProps | null {
  if (state.adventure === null) return null
  const travel = stairTravelOf(state, liveMap, stair)
  const pin = stairPinOf(liveMap, stair.id)
  return {
    scenes: travelSceneOptions(state),
    // O pino que o guardião desligou (o par de lá foi desligado ou apagado) é
    // "sem destino": não leva a lugar nenhum, e o painel diz isso.
    linkedSceneId: travel.status === 'sem-destino' ? null : travel.sceneId,
    passage: pin === undefined ? 'pede' : passageOf(pin),
    onLink: (sceneId, passagem) => {
      useAdventureStore.getState().linkStairToFloor(stair.id, sceneId, passagem)
    },
    onUnlink: () => useAdventureStore.getState().unlinkStair(stair.id),
    onPassageChange: (passagem) => useAdventureStore.getState().setStairPassage(stair.id, passagem),
    temPredio: buildingOfStair(liveMap, stair) !== null,
    onCreateFloor: (passagem, trazerParedes) => {
      useAdventureStore.getState().createFloorFromStair(stair.id, passagem, trazerParedes)
    },
  }
}

/** O que gravar no pino para ligar a saída `exitId` (`null` = uma saída nova) a `destino`. */
function exitPatchFor(pin: Pin, exitId: string | null, destino: PinDestination): ExitPatch {
  if (exitId === null) return addExit(pin, newExitId(), destino)
  return setExitDestination(pin, exitId, destino)
}

/** Id da saída nova ("+ Outra saída"). */
function newExitId(): string {
  return `saida_${crypto.randomUUID().slice(0, 8)}`
}

/** As cenas de fundo que `hostWorldOf` serve (só slot 'ok') mudaram de conjunto? */
function servedScenesChanged(before: Record<string, SceneSlot>, after: Record<string, SceneSlot>): boolean {
  const served = (cache: Record<string, SceneSlot>) => Object.keys(cache).filter((id) => cache[id]?.status === 'ok')
  const antes = new Set(served(before))
  const depois = served(after)
  return depois.length !== antes.size || depois.some((id) => !antes.has(id))
}

/**
 * Avisa `onChange` quando entra ou sai cena de fundo do mundo que o host
 * serve — as que chegam do disco depois de abrir a aventura (`open` mostra a
 * cena pedida antes de ler as outras), a criada, a trocada. O broadcast do
 * `open` sai com elas ainda "carregando" (fora do mundo, e o jogador que está
 * nelas vê "Aguardando o mestre"); sem este aviso ninguém reenviaria quando
 * elas chegassem. Mudança DENTRO de uma cena já servida não avisa: essa vai
 * pelo mapa vivo ou pela própria sessão, como antes.
 *
 * Liga-se UMA VEZ, na raiz do app, junto da ponte do host. Devolve o cancelamento.
 */
export function subscribeToServedScenes(onChange: () => void): () => void {
  return useAdventureStore.subscribe((state, previous) => {
    if (state.cache !== previous.cache && servedScenesChanged(previous.cache, state.cache)) onChange()
  })
}

/**
 * A ficha que já estava no mapa de destino trocou `fromId` por `toId` (ver
 * `withTokens` em `lib/travessiaDaFicha.ts`). Se o mapa é o que está aberto
 * (`inEditor`), a seleção dela segue a ficha.
 */
function renameResidentOutsideMap(fromId: string, toId: string, inEditor: boolean): void {
  if (!inEditor) return
  const { selection } = useMapStore.getState()
  if (!selectionHas(selection, { kind: 'token', id: fromId })) return
  // `setState`, não `setSelection`: é a MESMA seleção com o id novo, e não
  // pode soltar o pino ou a zona que estão abertos no painel.
  useMapStore.setState({ selection: selection.map((item) => (item.kind === 'token' && item.id === fromId ? { kind: 'token', id: toId } : item)) })
}

/**
 * Mudança de MESA em toda cena carregada — a aberta e as de fundo —, no molde
 * de `trocarEstadoDoMundo`: `transform` entra no mapa E em todo passo do
 * desfazer de cada cena, então o Ctrl+Z do mestre não a desfaz, e a cena de
 * fundo que mudou fica pendente de Salvar. Id de ficha é único na aventura:
 * o mesmo `transform` serve a toda cena. Mapa solto: só a aberta.
 */
function mudarNaMesa(get: () => AdventureState, transform: (map: MapData) => MapData): void {
  useMapStore.getState().applyPlayerChange(transform)
  for (const sceneId of Object.keys(get().cache)) get().applyPlayerChangeToBackgroundScene(sceneId, transform)
}

/** Os movimentos da rotina que trocam de cena, cada um por `transferToken`. */
function levarParaOutraCena(get: () => AdventureState, movimentos: readonly MovimentoDaRotina[], activeSceneId: string): void {
  for (const m of movimentos) {
    if (m.de === m.para || !get().transferToken(m.tokenId, m.de, m.para, m.x, m.y) || m.de !== activeSceneId) continue
    // Saiu da cena aberta: a seleção não pode apontar para ela (o mesmo cuidado de `carryToken`).
    const item: SelectionItem = { kind: 'token', id: m.tokenId }
    const { selection, setSelection } = useMapStore.getState()
    if (selectionHas(selection, item)) setSelection(removeSelectionItem(selection, item))
  }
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

/**
 * `true` enquanto uma cena ENTRA no editor. `loadMap` troca o mapa inteiro, e
 * isso não é edição: sem esta trava o guardião da mão dupla leria os pinos da
 * cena que saiu como "apagados" e desligaria todos os pares deles.
 */
let sceneLoading = false

/**
 * O MODELO DE CAMADAS (nomes e ordem, `lib/camadas/modelo.ts`) mora na
 * aventura e vale para todas as cenas; o mapa aberto leva uma cópia
 * (`modeloCamadas`) para o Ctrl+Z. Sem aventura (mapa solto), o mapa fica com
 * a dele. Mesma referência quando já é a da aventura.
 */
function comModeloDaAventura(map: MapData): MapData {
  const { adventure } = useAdventureStore.getState()
  if (adventure === null || map.modeloCamadas === adventure.camadas) return map
  if (adventure.camadas !== undefined) return { ...map, modeloCamadas: adventure.camadas }
  const { modeloCamadas: _outra, ...semModelo } = map
  return semModelo
}

/**
 * Os passos do Ctrl+Z da cena que entra: o modelo da aventura, mais as livres
 * que o passo usa e que sumiram da lista. Passos que dão a mesma lista ganham
 * a MESMA referência (desfazer entre eles não mexe na lista da aventura). Sem
 * aventura, cada passo fica com o dele.
 */
function comModeloDoPasso(): (passo: MapData) => MapData {
  const { adventure } = useAdventureStore.getState()
  if (adventure === null) return (passo) => passo
  const prontos = new Map<string, ModeloDeCamadas>()
  return (passo) => {
    const modelo = modeloParaOPasso(adventure.camadas, passo)
    if (modelo === adventure.camadas || modelo === undefined) return comModeloDaAventura(passo)
    const chave = modelo.ordem.map((c) => `${c.id}=${c.nome ?? ''}`).join('|')
    const pronto = prontos.get(chave) ?? modelo
    prontos.set(chave, pronto)
    return { ...passo, modeloCamadas: pronto }
  }
}

/**
 * E a volta: o modelo que mudou no mapa aberto (criar, renomear, ordenar,
 * apagar camada, e o Ctrl+Z e o Ctrl+Y deles) vira o da aventura, que grava
 * no `adventure.json`. Troca de cena e outro mapa entrando não são edição.
 */
function syncModeloDeCamadas(after: MapData, before: MapData): void {
  if (sceneLoading || after.modeloCamadas === before.modeloCamadas || after.id !== before.id) return
  const { adventure, activeSceneId } = useAdventureStore.getState()
  if (adventure === null || activeSceneId === null || adventure.camadas === after.modeloCamadas) return
  const { camadas: _antes, ...semCamadas } = adventure
  useAdventureStore.setState({ adventure: after.modeloCamadas === undefined ? semCamadas : { ...semCamadas, camadas: after.modeloCamadas }, structureDirty: true })
}

/** Põe um mapa no editor com o desfazer que ele já tinha, e marca esse ponto como "igual ao cache". */
function showInEditor(map: MapData, past: MapData[], future: MapData[]): void {
  // MOCHILA NA FICHA (fatia A3): a cena entra com a mochila das fichas, também no desfazer dela. Não acende o
  // Salvar (o `markSaved` abaixo): o mapa gravado com a mochila velha volta a ser espelhado na próxima abertura.
  const espelhar = espelhoDasFichas(useAdventureStore.getState())
  sceneLoading = true
  try {
    // CAMADAS (fatia 7): a cena entra com o modelo da AVENTURA, também no desfazer dela — o Ctrl+Z de uma cena não traz de volta a lista velha que ela viu.
    // Mas o passo que USA uma livre que sumiu da lista (o de antes de "apagar") a traz de volta (`modeloParaOPasso`).
    useMapStore.getState().loadMap(comModeloDaAventura(espelhar(map)))
    const doPasso = comModeloDoPasso()
    useMapStore.setState({ past: past.map((passo) => doPasso(espelhar(passo))), future: future.map((passo) => doPasso(espelhar(passo))) })
  } finally {
    sceneLoading = false
  }
  useSessionStore.getState().markSaved()
}

/**
 * Põe no editor o mapa que ainda não é aventura (`open` de mapa solto, "Novo
 * mapa") já como aventura de uma cena: ele mesmo, em `loosePath` (`null` =
 * nunca salvo, vai para a pasta do id). `dir`: a pasta onde a aventura vai
 * morar, quando já se sabe (a batalha guardada e o Prelúdio a usam antes do
 * primeiro Salvar); `rootPath`/`rootMapId` ficam marcando "ainda não gravada"
 * até lá (`flush`). Nada pede Salvar: o `adventure.json` nasce no primeiro
 * Salvar, e o mapa sem mudança fecha sem perguntar.
 */
function abrirComoAventuraDeUmaCena(
  set: (patch: Partial<AdventureState>) => void,
  map: MapData,
  onde: { loosePath: string | null; dir: string | null; pasta: PastaAberta | null },
): void {
  const { adventure, activeSceneId, nascimento } = aventuraDoMapaSolto(map, onde.loosePath)
  set({ ...EMPTY, pasta: onde.pasta, adventure, activeSceneId, ...nascimento, dir: onde.dir })
  showInEditor(map, [], [])
}

/**
 * Conta as aberturas (`open`, `reset`). Cenas que chegam do disco depois de
 * outro mapa ter sido aberto são de uma aventura que já saiu do editor: a
 * chegada confere o número e, se mudou, descarta.
 */
let openGeneration = 0

/** Quem esquece a sessão de jogo a cada abertura (ver `subscribeToOpenings`). */
const openingListeners = new Set<() => void>()

/**
 * Avisa `onOpen` a cada abertura (`open`, `reset`): outro mapa entra no
 * editor, ou o MESMO de novo — mesma pasta, mesmos ids, que por isso o estado
 * não distingue. É para o que é da sessão de jogo e não do arquivo (a rotina
 * andando), que não pode passar de uma abertura para a outra. O aviso sai antes
 * de o mapa novo entrar. Devolve o cancelamento.
 */
export function subscribeToOpenings(onOpen: () => void): () => void {
  openingListeners.add(onOpen)
  return () => {
    openingListeners.delete(onOpen)
  }
}

/** Começa uma abertura: o que ainda chegar da anterior é descartado e quem assina `subscribeToOpenings` fica sabendo. */
function beginOpening(): number {
  openGeneration += 1
  for (const onOpen of openingListeners) onOpen()
  return openGeneration
}

export const useAdventureStore = create<AdventureState>()((set, get) => ({
  ...EMPTY,

  reset: () => {
    // O que ainda chegar da aventura anterior não é deste mapa.
    beginOpening()
    set({ ...EMPTY })
  },

  abrirMapaNovo: (map, dir) => {
    beginOpening()
    abrirComoAventuraDeUmaCena(set, map, { loosePath: null, dir, pasta: null })
  },

  open: (opened, pasta = null) => {
    const generation = beginOpening()
    if (opened.adventure === null || opened.activeSceneId === null) {
      // MAPA JÁ É AVENTURA: o mapa solto antigo entra como aventura de uma cena, no mesmo arquivo.
      abrirComoAventuraDeUmaCena(set, opened.map, { loosePath: opened.path === '' ? null : opened.path, dir: opened.pastaDoMapaSolto ?? null, pasta })
      return Promise.resolve()
    }
    const cache: Record<string, SceneSlot> = {}
    // MOCHILA NA FICHA: as cenas que já chegaram entram com a mochila das fichas desta abertura (a aberta, pelo `showInEditor`).
    const espelhar = espelhoDasFichas({ adventure: opened.adventure, pasta })
    for (const load of opened.scenes) {
      if (load.entry.id === opened.activeSceneId) continue
      cache[load.entry.id] = slotFor(load, espelhar)
    }
    const dirty: Record<string, true> = {}
    for (const id of opened.changedSceneIds) dirty[id] = true
    set({
      ...EMPTY,
      adventure: opened.adventure,
      dir: opened.adventureDir,
      activeSceneId: opened.activeSceneId,
      cache,
      dirty,
      structureDirty: opened.adventureChanged,
      pasta,
    })
    showInEditor(opened.map, [], [])
    if (!opened.scenes.some((load) => load.status === 'pendente')) return Promise.resolve()

    // Cena que chega antes das outras já abre, em lotes: uma troca de estado
    // por cena seria um reenvio do mundo aos jogadores por cena (99 numa aventura grande).
    const early: ArrivedScene[] = []
    let batchTimer: ReturnType<typeof setTimeout> | null = null
    const applyEarly = (): void => {
      if (batchTimer !== null) clearTimeout(batchTimer)
      batchTimer = null
      const batch = early.splice(0)
      if (generation === openGeneration && batch.length > 0) set(earlyScenes(get(), batch))
    }
    const onArrive = (load: ArrivedScene): void => {
      early.push(load)
      if (batchTimer === null) batchTimer = setTimeout(applyEarly, SCENE_ARRIVAL_BATCH_MS)
    }
    return loadPendingScenes(opened, onArrive).then(
      (full) => {
        applyEarly()
        if (generation === openGeneration) set(arrivedScenes(get(), full))
      },
      (error: unknown) => {
        applyEarly()
        if (generation === openGeneration) set({ cache: failLoadingSlots(get().cache, error instanceof Error ? error.message : String(error)) })
      },
    )
  },

  createScene: (name, loosePath) => {
    const { id, patch } = withEmptyScene(get(), useMapStore.getState().map, name, loosePath, false)
    set(patch)
    get().switchScene(id)
    return id
  },

  virarAventura: (loosePath) => {
    const state = get()
    if (state.adventure !== null && state.activeSceneId !== null) return false
    const { adventure, activeSceneId, nascimento } = aventuraDoMapaSolto(useMapStore.getState().map, loosePath)
    // Pede Salvar como a cena nova: o `adventure.json` ainda não existe no disco.
    set({ adventure, activeSceneId, ...nascimento, structureDirty: true })
    return true
  },

  createSceneForPin: (pinId, name, loosePath, exitId = SAIDA_PRINCIPAL) => {
    const pin = useMapStore.getState().map.pins.find((p) => p.id === pinId)
    // A chegada oculta não leva a lugar nenhum: não ganha destino, nem cena.
    if (pin === undefined || pin.kind !== 'viagem' || isArrivalOnly(pin)) return null
    const { id, patch } = withEmptyScene(get(), useMapStore.getState().map, name, loosePath, true)
    set(patch)
    // Sem `switchScene`: o mestre continua onde estava, com o pino no painel.
    const arrivalId = get().linkPinToNewArrival(pinId, id, exitId)
    return arrivalId === null ? null : { sceneId: id, arrivalId }
  },

  renameScene: (sceneId, name) => {
    const { adventure, activeSceneId } = get()
    if (adventure === null) return
    const sceneName = cleanSceneName(name)
    // UM NOME SÓ: na aventura de uma cena só, a cena É o mapa — o nome dela vale também para a aventura e para o
    // mapa (o card do "Carregar Mapa" e o Prelúdio leem de lá). Com várias cenas, cada cena tem o nome dela e o
    // do card muda no card (`renameMap`).
    const sozinha = adventure.scenes.length === 1 && adventure.scenes[0].id === sceneId
    set({
      adventure: {
        ...adventure,
        ...(sozinha ? { name: sceneName } : {}),
        scenes: adventure.scenes.map((entry) => (entry.id === sceneId ? { ...entry, name: sceneName } : entry)),
      },
      structureDirty: true,
    })
    if (!sozinha || sceneId !== activeSceneId) return
    const { map, past, future } = useMapStore.getState()
    if (map.name === sceneName) return
    // Fora do Ctrl+Z, como o nome na lista: o desfazer de outra coisa não traz o nome velho de volta.
    const renomear = (mapa: MapData): MapData => ({ ...mapa, name: sceneName })
    useMapStore.setState({ map: renomear(map), past: past.map(renomear), future: future.map(renomear) })
  },

  duplicateScene: (sceneId, playerTokenIds = new Set()) => {
    const state = get()
    const { adventure, cache, dirty } = state
    if (adventure === null || state.activeSceneId === null) return null
    const index = adventure.scenes.findIndex((entry) => entry.id === sceneId)
    const entry = adventure.scenes[index]
    const source = mapOfScene(state, useMapStore.getState().map, sceneId)
    if (entry === undefined || source === null) return null
    const id = newSceneId()
    const name = cleanSceneName(`${entry.name}${SCENE_COPY_SUFFIX}`)
    const map = cloneSceneMap(source, `map_${crypto.randomUUID()}`, name, playerTokenIds)
    const scenes = [...adventure.scenes]
    // Mesma pasta da original, e logo depois dela na lista: entre as irmãs, a
    // árvore segue a lista, então a cópia aparece logo abaixo da original (e
    // do que ela tem dentro). Só a cena é copiada, não as de dentro dela.
    scenes.splice(index + 1, 0, { id, name, file: sceneFileFor(id), ...(entry.parentId === undefined ? {} : { parentId: entry.parentId }) })
    set({
      adventure: { ...adventure, scenes },
      cache: { ...cache, [id]: { status: 'ok', map, past: [], future: [], camera: null } },
      dirty: { ...dirty, [id]: true },
      structureDirty: true,
    })
    return id
  },

  deleteScene: (sceneId, playerTokenIds = new Set()) => {
    const before = get()
    if (before.adventure === null || before.activeSceneId === null) return false
    if (before.adventure.scenes.length <= 1 || !before.adventure.scenes.some((entry) => entry.id === sceneId)) return false
    const goneMap = mapOfScene(before, useMapStore.getState().map, sceneId)
    // Ficha de jogador não some junto com a cena: ele teria que ser mandado a outra antes.
    if (goneMap !== null && goneMap.tokens.some((token) => playerTokenIds.has(token.id))) return false
    if (sceneId === before.activeSceneId) {
      const next = sceneToOpenInstead(before, sceneId)
      if (next === null || !get().switchScene(next)) return false
    }

    const { adventure, cache, dirty, previousSceneId } = get()
    if (adventure === null) return false
    // DESFAZER (caça 12/11, E3): os pinos que vão perder o destino, como estão agora, em cada cena
    // carregada e na aberta. Pino que `unlinkFromScene` troca é o que o desfazer devolve.
    const pinosSoltos: CenaApagada['pinosSoltos'] = []
    const anotarPinos = (id: string, mapa: MapData) => {
      const depois = unlinkFromScene(mapa, sceneId)
      const pinos = depois === mapa ? [] : mapa.pins.filter((pin) => !depois.pins.includes(pin))
      if (pinos.length > 0) pinosSoltos.push({ sceneId: id, pinos })
    }
    for (const [id, slot] of Object.entries(cache)) if (id !== sceneId && slot.status === 'ok') anotarPinos(id, slot.map)
    const abertaAgora = get().activeSceneId
    if (abertaAgora !== null && abertaAgora !== sceneId) anotarPinos(abertaAgora, useMapStore.getState().map)
    const nextCache: Record<string, SceneSlot> = {}
    const nextDirty: Record<string, true> = { ...dirty }
    delete nextDirty[sceneId]
    for (const [id, slot] of Object.entries(cache)) {
      if (id === sceneId) continue
      const unlinked = slot.status === 'ok' ? withoutLinksTo(slot, sceneId) : null
      if (slot.status !== 'ok' || unlinked === null) {
        nextCache[id] = slot
        continue
      }
      nextCache[id] = { ...slot, ...unlinked }
      if (unlinked.map !== slot.map) nextDirty[id] = true
    }
    const scenes = removeSceneKeepingInside(adventure.scenes, sceneId)
    // As paradas de cabine nos pinos dela saem junto: a cabine não fica presa num pino que não existe mais.
    const semParadas = semParadasDaCena({ ...adventure, scenes, startSceneId: adventure.startSceneId === sceneId ? scenes[0].id : adventure.startSceneId }, sceneId)
    set({
      // A apagada sai também das fixadas do "Hoje na sessão".
      adventure: comFixadas(
        semParadas,
        (adventure.fixadas ?? []).filter((id) => id !== sceneId),
      ),
      cache: nextCache,
      dirty: nextDirty,
      previousSceneId: previousSceneId === sceneId ? null : previousSceneId,
      structureDirty: true,
      cenaApagada: {
        adventureId: adventure.id,
        sceneId,
        antes: adventure,
        cenasDepois: scenes,
        cabinesDepois: semParadas.cabines,
        slot: cache[sceneId],
        suja: dirty[sceneId] === true,
        pinosSoltos,
      },
    })
    // A cena aberta perde a ligação no mapa e no desfazer juntos, sem
    // `withHistory`: apagar a cena não é um passo para o Ctrl+Z desta.
    const { map, past, future } = useMapStore.getState()
    const openUnlinked = withoutLinksTo({ map, past, future }, sceneId)
    if (openUnlinked !== null) useMapStore.setState(openUnlinked)
    return true
  },

  desfazerApagarCena: () => {
    const state = get()
    const registro = state.cenaApagada
    const adventure = state.adventure
    if (registro === null || adventure === null || adventure.id !== registro.adventureId) return false
    // A lista mudou depois de apagar (cena nova, movida, renomeada): devolver a de antes desfaria isso também.
    if (adventure.scenes !== registro.cenasDepois) {
      set({ cenaApagada: null })
      useToastStore.getState().push('info', 'Não dá mais para desfazer: a lista de cenas mudou depois.')
      return false
    }
    const { sceneId } = registro
    const cache: Record<string, SceneSlot> = { ...state.cache }
    const dirty: Record<string, true> = { ...state.dirty }
    if (registro.slot !== undefined) cache[sceneId] = registro.slot
    if (registro.suja) dirty[sceneId] = true
    // Os pinos de viagem voltam a levar a ela: no mapa, no Ctrl+Z e no Ctrl+Y de cada cena.
    for (const { sceneId: id, pinos } of registro.pinosSoltos) {
      const religar = (mapa: MapData) => comPinosDeVolta(mapa, pinos)
      if (id === state.activeSceneId) {
        const { map, past, future } = useMapStore.getState()
        useMapStore.setState({ map: religar(map), past: past.map(religar), future: future.map(religar) })
        continue
      }
      const slot = cache[id]
      if (slot === undefined || slot.status !== 'ok') continue
      const map = religar(slot.map)
      if (map === slot.map) continue
      cache[id] = { ...slot, map, past: slot.past.map(religar), future: slot.future.map(religar) }
      dirty[id] = true
    }
    const fixadas = registro.antes.fixadas ?? []
    // As paradas de cabine da cena voltam com ela; cabine mexida depois de apagar fica como o mestre a deixou.
    const cabinesDeAntes = registro.antes.cabines
    const comCabines = cabinesDeAntes !== undefined && adventure.cabines === registro.cabinesDepois ? { ...adventure, cabines: cabinesDeAntes } : adventure
    set({
      adventure: comFixadas(
        { ...comCabines, scenes: registro.antes.scenes, startSceneId: registro.antes.startSceneId === sceneId ? sceneId : adventure.startSceneId },
        fixadas.includes(sceneId) ? [...(adventure.fixadas ?? []), sceneId] : (adventure.fixadas ?? []),
      ),
      cache,
      dirty,
      structureDirty: true,
      cenaApagada: null,
    })
    return true
  },

  shiftScene: (sceneId, delta) => {
    const { adventure } = get()
    if (adventure === null) return false
    const scenes = shiftSceneAmongSiblings(adventure.scenes, sceneId, delta)
    if (scenes === null) return false
    set({ adventure: { ...adventure, scenes }, structureDirty: true })
    return true
  },

  moveScene: (sceneId, parentId) => {
    const { adventure } = get()
    if (adventure === null) return false
    const scenes = nestScene(adventure.scenes, sceneId, parentId)
    if (scenes === null) return false
    set({ adventure: { ...adventure, scenes }, structureDirty: true })
    return true
  },

  setScenePublicName: (sceneId, publicName) => {
    const { adventure } = get()
    if (adventure === null) return
    const current = adventure.scenes.find((entry) => entry.id === sceneId)
    if (current === undefined) return
    const next = withPublicSceneName(current, publicName)
    // Mesmo nome de antes: nada a gravar (o "Renomear" manda os dois nomes sempre).
    if (next.publicName === current.publicName) return
    set({
      adventure: { ...adventure, scenes: adventure.scenes.map((entry) => (entry.id === sceneId ? next : entry)) },
      structureDirty: true,
    })
  },

  setScenePlanKnown: (sceneId, known) => {
    const { adventure } = get()
    if (adventure === null || !adventure.scenes.some((entry) => entry.id === sceneId)) return
    set({
      adventure: {
        ...adventure,
        scenes: adventure.scenes.map((entry): SceneEntry => {
          if (entry.id !== sceneId) return entry
          // Desligada, a entrada volta sem o campo: o arquivo fica igual ao de antes.
          const plain = { id: entry.id, name: entry.name, file: entry.file }
          return known ? { ...plain, planKnownByAll: true } : plain
        }),
      },
      structureDirty: true,
    })
  },

  setAgenda: (agenda) => {
    const { adventure } = get()
    if (adventure === null) return false
    set({ adventure: { ...adventure, agenda }, structureDirty: true })
    return true
  },

  setPeriodo: (periodo) => {
    const state = get()
    if (periodoDaSessao(state) === periodo) return
    // Mapa que entrou no editor sem `open` (sem arquivo de origem): vira aventura para ter onde guardar o período.
    if (state.adventure === null) get().virarAventura(null)
    const { adventure } = get()
    if (adventure === null) return
    set({ adventure: comPeriodo(adventure, periodo), structureDirty: true })
  },

  setSistemaDeRpg: (sistemaId) => {
    // Mapa que herda troca o sistema UNIVERSAL: vale para todos os mapas da pasta (a tela diz isso antes).
    const pasta = pastaQueManda(get())
    if (pasta !== null) {
      const { sistemaDeRpg: _anterior, ...semSistema } = pasta
      set({ pasta: sistemaId === null ? semSistema : { ...semSistema, sistemaDeRpg: sistemaId }, pastaSuja: true })
      return true
    }
    const { adventure } = get()
    if (adventure === null) return false
    const { sistemaDeRpg: _anterior, ...semSistema } = adventure
    set({ adventure: sistemaId === null ? semSistema : { ...semSistema, sistemaDeRpg: sistemaId }, structureDirty: true })
    return true
  },

  salvarPersonagem: (personagem) => {
    const dono = donoDosPersonagens(get, set)
    if (dono === null) return false
    const lista = dono.lista ?? []
    const antes = lista.find((atual) => atual.id === personagem.id)
    // LOBBY: a pasta publicada pode recusar (o aviso já saiu); a janela da ficha fica com o rascunho.
    const gravou = dono.gravar(antes !== undefined ? lista.map((atual) => (atual.id === personagem.id ? personagem : atual)) : [...lista, personagem])
    if (gravou) espelharSeAMochilaMudou(antes, personagem)
    return gravou
  },

  ajustarPersonagem: (personagemId, ajustar) => {
    const dono = donoDosPersonagens(get, set)
    const lista = dono?.lista ?? []
    const atual = lista.find((personagem) => personagem.id === personagemId)
    if (dono === null || atual === undefined) return false
    const novo = ajustar(atual)
    if (novo === atual) return true
    // Conserto das fichas F1 (bug 11): a pasta publicada que recusa (o Lobby não aceitaria; o aviso já saiu) não conta como feita.
    const gravou = dono.gravar(lista.map((personagem) => (personagem.id === personagemId ? novo : personagem)))
    if (gravou) espelharSeAMochilaMudou(atual, novo)
    return gravou
  },

  ajustarPersonagens: (personagemIds, ajustar) => {
    const dono = donoDosPersonagens(get, set)
    const lista = dono?.lista ?? []
    const pedidas = new Set(personagemIds)
    if (dono === null || !lista.some((personagem) => pedidas.has(personagem.id))) return false
    const novos = lista.map((personagem) => (pedidas.has(personagem.id) ? ajustar(personagem) : personagem))
    if (novos.every((novo, i) => novo === lista[i])) return true
    const gravou = dono.gravar(novos)
    if (!gravou) return false
    novos.forEach((novo, i) => {
      if (novo !== lista[i]) espelharSeAMochilaMudou(lista[i], novo)
    })
    return true
  },

  adicionarPersonagens: (novos) => {
    const dono = donoDosPersonagens(get, set)
    if (dono === null) return false
    if (novos.length === 0) return true
    dono.gravar([...(dono.lista ?? []), ...novos])
    return true
  },

  trocarImagensDosPersonagens: (trocas) => {
    const dono = donoDosPersonagens(get, set)
    const lista = dono?.lista
    if (dono === null || lista === undefined) return false
    const novos = lista.map((personagem) => personagemComMidia(personagem, trocas))
    if (novos.every((novo, i) => novo === lista[i])) return true
    // Mudou o arquivo (a embutida sai do `adventure.json` ou do `rpg.json` da pasta): pede Salvar, como a migração da abertura.
    dono.gravar(novos)
    return true
  },

  apagarPersonagem: (personagemId) => {
    const dono = donoDosPersonagens(get, set)
    const lista = dono?.lista ?? []
    if (dono === null || !lista.some((personagem) => personagem.id === personagemId)) return false
    dono.gravar(lista.filter((personagem) => personagem.id !== personagemId))
    return true
  },

  salvarEquipes: (equipes) => {
    const dono = donoDasEquipes(get, set)
    if (dono === null) return false
    dono.gravar([...equipes])
    return true
  },

  salvarPastasDeFichas: (pastas) => {
    const dono = donoDasPastasDeFichas(get, set)
    if (dono === null) return false
    dono([...pastas])
    return true
  },

  salvarFichasNoAcervo: (lugares) => {
    const dono = donoDosLugaresDasFichas(get, set)
    if (dono === null) return false
    dono({ ...lugares })
    return true
  },

  trocarEquipe: (personagemId, equipeId) => {
    const dono = donoDasEquipes(get, set)
    if (dono === null) return false
    const equipes = dono.lista ?? []
    if (equipeId !== null && !equipes.some((equipe) => equipe.id === equipeId)) return false
    const antes = equipes.find((equipe) => equipe.membros.includes(personagemId))?.id ?? null
    if (antes === equipeId) return true
    dono.gravar(
      equipes.map((equipe) => {
        if (equipe.id === equipeId) return { ...equipe, membros: [...equipe.membros, personagemId] }
        return equipe.membros.includes(personagemId) ? { ...equipe, membros: equipe.membros.filter((id) => id !== personagemId) } : equipe
      }),
    )
    return true
  },

  definirCenaInicial: (sceneId) => {
    const { adventure } = get()
    if (adventure === null || adventure.startSceneId === sceneId || !adventure.scenes.some((entry) => entry.id === sceneId)) return false
    set({ adventure: { ...adventure, startSceneId: sceneId }, structureDirty: true })
    return true
  },

  alternarFixada: (sceneId) => {
    const { adventure } = get()
    if (adventure === null || !adventure.scenes.some((entry) => entry.id === sceneId)) return 'nada'
    const antes = adventure.fixadas ?? []
    const { fixadas, cheia } = alternarFixada(antes, sceneId)
    if (cheia) return 'cheia'
    set({ adventure: comFixadas(adventure, fixadas), structureDirty: true })
    return fixadas.length > antes.length ? 'fixou' : 'tirou'
  },

  definirProprio: (proprio) => {
    const { pasta } = get()
    if (pasta === null) return false
    if (pasta.proprio !== proprio) {
      const donasDeAntes = fichasDonasDaMochila(get())
      set({ pasta: { ...pasta, proprio } })
      espelharSeAsDonasMudaram(donasDeAntes)
    }
    return true
  },

  mudarRpgDaPasta: (pastaId, mudar) => {
    const { pasta } = get()
    if (pasta === null || pasta.pastaId !== pastaId) return false
    const { sistemaDeRpg: _anterior, ...semSistema } = pasta
    const donasDeAntes = fichasDonasDaMochila(get())
    // `pastaSuja` fica como estava: a mudança já está no disco, a da mesa (se houver) continua por gravar.
    set({ pasta: { ...semSistema, ...mudar(rpgDe(pasta)) } })
    espelharSeAsDonasMudaram(donasDeAntes)
    return true
  },

  acertarPasta: (lugar) => {
    const { pasta } = get()
    if (pasta === null) return
    const donasDeAntes = fichasDonasDaMochila(get())
    if (lugar === null || lugar.pastaId !== pasta.pastaId) {
      set({ pasta: null, pastaSuja: false })
      espelharSeAsDonasMudaram(donasDeAntes)
      return
    }
    if (lugar.nome !== pasta.nome || lugar.proprio !== pasta.proprio) {
      set({ pasta: { ...pasta, nome: lugar.nome, proprio: lugar.proprio } })
      espelharSeAsDonasMudaram(donasDeAntes)
    }
  },

  gravarPasta: () => gravarPastaSuja(get, set),

  reporRpgDaPasta: (pastaId, rpg) => {
    const { pasta } = get()
    if (pasta === null || pasta.pastaId !== pastaId) return false
    if (marcaDaBase().has(pastaId)) return false
    const donasDeAntes = fichasDonasDaMochila(get())
    // Só o que é do lugar (chave, id, nome, modo) fica: o RPG inteiro é o da cópia, sem sobra do que o disco tinha.
    set({ pasta: { chave: pasta.chave, pastaId: pasta.pastaId, nome: pasta.nome, proprio: pasta.proprio, ...rpg }, pastaSuja: true })
    espelharSeAsDonasMudaram(donasDeAntes)
    return true
  },

  receberCenaRecuperada: (sceneId, map) => receberCenaDaCopia(get, set, sceneId, map),

  switchScene: (sceneId, focus) => {
    const { activeSceneId, cache, dirty } = get()
    if (activeSceneId === null || sceneId === activeSceneId) return false
    const target = cache[sceneId]
    if (target === undefined || target.status !== 'ok') return false

    // A câmera da cena que sai fica com ela: voltar a essa cena devolve a vista de onde se saiu.
    const { map, past, future, camera } = useMapStore.getState()
    const leavingDirty = useSessionStore.getState().isDirty || dirty[activeSceneId] === true
    const nextCache: Record<string, SceneSlot> = { ...cache, [activeSceneId]: { status: 'ok', map, past, future, camera } }
    delete nextCache[sceneId]
    const nextDirty: Record<string, true> = { ...dirty }
    if (leavingDirty) nextDirty[activeSceneId] = true

    set({
      cache: nextCache,
      dirty: nextDirty,
      activeSceneId: sceneId,
      previousSceneId: activeSceneId,
      // Cena nunca vista nesta sessão (camera null) é enquadrada pelo canvas.
      // Chegada por pino: a câmera centraliza o pino par, no zoom da cena.
      cameraRequest: focus === undefined ? { camera: target.camera } : { camera: target.camera, focus },
    })
    showInEditor(target.map, target.past, target.future)
    return true
  },

  goToPoint: (sceneId, point, fit) => {
    if (sceneId === null || sceneId === get().activeSceneId) {
      // `camera: null` com `focus`: o canvas centra no ponto com o zoom de agora
      // (menor só se `fit` não couber).
      set({ cameraRequest: fit === undefined ? { camera: null, focus: point } : { camera: null, focus: point, fit } })
      return true
    }
    return get().switchScene(sceneId, point)
  },

  goToPin: (sceneId, pinId) => {
    const scene = pinScenesOf(get(), useMapStore.getState().map).find((s) => s.sceneId === sceneId)
    const pin = scene?.pins.find((p) => p.id === pinId)
    if (pin === undefined) return false
    // PISOS NA MESMA CENA: pino de outro piso estaria selecionado e invisível.
    if (!get().goToPointNoPiso(sceneId, pinFocusPoint(pin), pisoDe(pin))) return false
    // Depois da troca de cena e de piso: as duas limpam a seleção.
    useMapStore.getState().setSelectedPin(pinId)
    return true
  },

  goToPointNoPiso: (sceneId, point, piso) => {
    if (!get().goToPoint(sceneId, point)) return false
    // Depois da troca de cena: `loadMap` acabou de pôr o térreo.
    useMapStore.getState().setPisoAtivo(piso)
    return true
  },

  updateBackgroundScene: (sceneId, updater) => {
    const { cache, dirty } = get()
    const slot = cache[sceneId]
    if (slot !== undefined && slot.status === 'carregando') {
      // Ainda vindo do disco: a mudança espera o mapa chegar (`arrivedScenes`).
      set({ cache: { ...cache, [sceneId]: { status: 'carregando', pending: [...slot.pending, updater] } } })
      return
    }
    if (slot === undefined || slot.status !== 'ok') return
    const map = updater(slot.map)
    if (map === slot.map) return
    set({ cache: { ...cache, [sceneId]: { ...slot, map } }, dirty: { ...dirty, [sceneId]: true } })
    // MOCHILA NA FICHA (C1): boneco ligado, desligado ou apagado nesta cena de fundo.
    syncBonecosNaCenaDeFundo(sceneId, slot.map)
  },

  usarForaDoChaoEmTodas: (valor) => {
    const state = get()
    if (state.adventure === null) return 0
    const live = useMapStore.getState().map
    const total = quantasCenasComChao(state, live)
    // A aberta pela ação da store: entra no Ctrl+Z dela, como o clique em "Livre"/"Bloqueado".
    if (cenaTemChao(live)) useMapStore.getState().setSceneOffFloor(valor)
    for (const id of cenasDeFundoComChao(state)) get().updateBackgroundScene(id, (map) => mapFactory.setSceneOffFloor(map, valor))
    const rotulo = valor === 'free' ? 'Livre' : 'Bloqueado'
    useToastStore.getState().push('info', `Fora do Chão: ${rotulo} em ${total} ${total === 1 ? 'cena' : 'cenas'}.`)
    return total
  },

  definirTamanhoAoEntrar: (sceneId, tamanho) => {
    // O mapa solto é a "cena" de id vazio da janela (`renderSceneSettings` do App).
    if (sceneId === (get().activeSceneId ?? '')) {
      useMapStore.getState().setTamanhoDaFichaAoEntrar(tamanho)
      return
    }
    get().updateBackgroundScene(sceneId, (map) => comTamanhoAoEntrar(map, tamanho))
  },

  aplicarTamanhoAsFichasDaCena: (sceneId) => {
    const quantas = aplicarTamanhoNaCena(sceneId)
    if (quantas > 0) useToastStore.getState().push('info', quantas === 1 ? 'Uma ficha mudou de tamanho.' : `${quantas} fichas mudaram de tamanho.`)
    return quantas
  },

  applyPlayerChangeToBackgroundScene: (sceneId, transform) => {
    const { cache, dirty } = get()
    const slot = cache[sceneId]
    if (slot === undefined || slot.status !== 'ok') return
    const map = transform(slot.map)
    if (map === slot.map) return
    const past = slot.past.map(transform)
    const future = slot.future.map(transform)
    set({ cache: { ...cache, [sceneId]: { ...slot, map, past, future } }, dirty: { ...dirty, [sceneId]: true } })
    // MOCHILA NA FICHA (C1): o jogador da sala ligou a ficha dele ("Criar minha ficha") nesta cena de fundo.
    syncBonecosNaCenaDeFundo(sceneId, slot.map)
  },

  criarEstadoDoMundo: (nome, valores) => {
    const { adventure } = get()
    if (adventure === null) return null
    const estado = novoEstadoDoMundo(nome, valores)
    if (estado === null) return null
    set({ adventure: { ...adventure, estados: [...(adventure.estados ?? []), estado] }, structureDirty: true })
    return estado.id
  },

  trocarEstadoDoMundo: (estadoId, valor, fixas) => {
    const { adventure, activeSceneId, cache } = get()
    // Aventura aberta sempre tem cena aberta (`open`, `createScene`): sem ela não há onde tocar.
    if (adventure === null || activeSceneId === null) return null
    const estados = comValorAtual(adventure.estados ?? [], estadoId, valor)
    if (estados === null) return null
    // Conta e planeja ANTES de aplicar: depois, cada elemento já está no efeito e a conta daria zero.
    const cenas = cenasCarregadas(activeSceneId, useMapStore.getState().map, cache)
    const movimentos = planejarRotina(cenas, estadoId, valor, fixas)
    const mexidas = new Set(movimentos.flatMap((m) => [m.de, m.para]))
    const porCena = cenas.map((cena) => contarMudancas(cena.map, estadoId, valor))
    const cenasMudadas = cenas.filter((cena, i) => porCena[i] > 0 || mexidas.has(cena.sceneId)).length
    const resumo: ResumoDaTroca = {
      elementos: porCena.reduce((soma, n) => soma + n, 0),
      cenas: cenasMudadas,
      ...(movimentos.length === 0 ? {} : { fichas: movimentos.length }),
    }
    const transform = (map: MapData) => aplicarEstadoNoMapa(map, estadoId, valor)
    useMapStore.getState().applyPlayerChange(transform)
    for (const sceneId of Object.keys(cache)) get().applyPlayerChangeToBackgroundScene(sceneId, transform)
    set({ adventure: { ...adventure, estados }, structureDirty: true })
    // APITO (Caminhos F4): ninguém pula daqui; a rotina andando liga a caminhada de cada uma.
    if (movimentos.length > 0) avisarApito({ estadoId, valor, movimentos })
    return resumo
  },

  pularParaOPosto: (estadoId, fixas) => {
    const { adventure, activeSceneId, cache } = get()
    if (adventure === null || activeSceneId === null) return []
    const valor = (adventure.estados ?? []).find((estado) => estado.id === estadoId)?.atual
    if (valor === undefined) return []
    const movimentos = planejarRotina(cenasCarregadas(activeSceneId, useMapStore.getState().map, cache), estadoId, valor, fixas)
    if (movimentos.length === 0) return []
    // Id de ficha é único na aventura: o mesmo `transform` serve a toda cena.
    mudarNaMesa(get, (map) => moverNaCena(map, movimentos))
    levarParaOutraCena(get, movimentos, activeSceneId)
    return movimentos
  },

  cenasDaRotina: () => {
    const { adventure, activeSceneId, cache } = get()
    if (adventure === null || activeSceneId === null) return []
    return cenasCarregadas(activeSceneId, useMapStore.getState().map, cache)
  },

  moverFichasDaRotina: (movimentos) => {
    const { activeSceneId } = get()
    if (activeSceneId === null || movimentos.length === 0) return
    mudarNaMesa(get, (map) => moverNaCena(map, movimentos))
    levarParaOutraCena(get, movimentos, activeSceneId)
  },

  amarrarAoEstado: (amarra) => {
    const estadoId = amarra.regra?.estadoId
    const estado = estadoId === undefined ? undefined : get().adventure?.estados?.find((e) => e.id === estadoId)
    useMapStore.getState().amarrarAoEstado(amarra, estado === undefined ? null : estado.atual)
  },

  criarCabine: (nome, pinId) => {
    const { adventure, activeSceneId } = get()
    if (adventure === null || activeSceneId === null) return null
    const pin = useMapStore.getState().map.pins.find((p) => p.id === pinId)
    if (pin === undefined || pin.kind !== 'viagem') return null
    const parada = { sceneId: activeSceneId, pinId }
    const cabine = novaCabine(nome, parada)
    if (cabine === null) return null
    // O pino que já era parada de outra cabine sai dela: uma parada, uma cabine.
    const antes = adventure.cabines ?? []
    const semEla = comParada(antes, parada, null) ?? antes
    set({ adventure: { ...adventure, cabines: [...semEla, cabine] }, structureDirty: true })
    return cabine.id
  },

  definirParadaDeCabine: (pinId, cabineId) => {
    const { adventure, activeSceneId } = get()
    if (adventure === null || activeSceneId === null) return false
    const cabines = comParada(adventure.cabines ?? [], { sceneId: activeSceneId, pinId }, cabineId)
    if (cabines === null) return false
    set({ adventure: { ...adventure, cabines }, structureDirty: true })
    return true
  },

  moverCabine: (cabineId, parada) => {
    const { adventure } = get()
    if (adventure === null) return false
    const cabines = comCabineEm(adventure.cabines ?? [], cabineId, parada)
    if (cabines === null) return false
    set({ adventure: { ...adventure, cabines }, structureDirty: true })
    return true
  },

  chamarCabine: ({ cabineId, chamada }) => {
    const { adventure } = get()
    if (adventure === null) return false
    const cabines = comChamada(adventure.cabines ?? [], cabineId, chamada)
    if (cabines === null) return false
    set({ adventure: { ...adventure, cabines }, structureDirty: true })
    return true
  },

  atenderChamada: (cabineId) => {
    const { adventure } = get()
    if (adventure === null) return false
    const proxima = proximaChamada(adventure.cabines ?? [], cabineId)
    return proxima === null ? false : get().moverCabine(cabineId, proxima.parada)
  },

  limparFilaDaCabine: (cabineId) => {
    const { adventure } = get()
    if (adventure === null) return false
    const cabines = semFila(adventure.cabines ?? [], cabineId)
    if (cabines === null) return false
    set({ adventure: { ...adventure, cabines }, structureDirty: true })
    return true
  },

  congelarFichas: (ids, congelado) => mudarNaMesa(get, (map) => congelarNoMapa(map, ids, congelado)),

  descongelarTodas: () => mudarNaMesa(get, descongelarTudoNoMapa),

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

  transferToken: (tokenId, fromSceneId, toSceneId, x, y, piso, hold, tamanho) => {
    const { activeSceneId, cache, dirty } = get()
    if (activeSceneId === null || fromSceneId === toSceneId) return false
    const read = (sceneId: string): SceneHistory | null => {
      if (sceneId === activeSceneId) {
        const { map, past, future } = useMapStore.getState()
        return { map, past, future }
      }
      const slot = cache[sceneId]
      return slot !== undefined && slot.status === 'ok' ? { map: slot.map, past: slot.past, future: slot.future } : null
    }
    const from = read(fromSceneId)
    const to = read(toSceneId)
    if (from === null || to === null) return false
    // A conta da travessia é pura (`lib/travessiaDaFicha.ts`, a mesma da Visão de jogador):
    // aqui ela só é lida e gravada nas stores. Id repetido no destino ganha um sorteado.
    const travessia = travessiaDaFicha(from, to, { tokenId, x, y, piso, hold, ...(tamanho === undefined ? {} : { tamanho }) }, () => crypto.randomUUID())
    if (travessia === null) return false
    const { origem: leaving, destino: arriving, renamedResidents } = travessia
    const nextCache: Record<string, SceneSlot> = { ...cache }
    const nextDirty: Record<string, true> = { ...dirty }
    let openScene: SceneHistory | null = null
    for (const [sceneId, history] of [
      [fromSceneId, leaving],
      [toSceneId, arriving],
    ] as const) {
      if (sceneId === activeSceneId) {
        openScene = history
        continue
      }
      const slot = cache[sceneId]
      if (slot === undefined || slot.status !== 'ok') return false
      nextCache[sceneId] = { ...slot, ...history }
      nextDirty[sceneId] = true
    }
    set({ cache: nextCache, dirty: nextDirty })
    // A cena aberta troca mapa E histórico juntos, sem `withHistory`: a
    // travessia não é um passo do mestre para o Ctrl+Z desfazer.
    if (openScene !== null) useMapStore.setState({ map: openScene.map, past: openScene.past, future: openScene.future })
    // MOCHILA NA FICHA (C1): a ficha que chega a uma cena de fundo onde já há outro boneco dela (ou que deixa um só lá).
    // A cena aberta, o `syncBonecosDasFichas` já viu pelo `setState` acima.
    for (const sceneId of [fromSceneId, toSceneId]) {
      const antes = cache[sceneId]
      if (sceneId !== activeSceneId && antes !== undefined && antes.status === 'ok') syncBonecosNaCenaDeFundo(sceneId, antes.map)
    }
    for (const [travelerId, residentId] of renamedResidents) renameResidentOutsideMap(travelerId, residentId, toSceneId === activeSceneId)
    return true
  },

  carryToken: (tokenId, toSceneId, pinId) => {
    const { adventure, activeSceneId, cache } = get()
    if (adventure === null || activeSceneId === null) return null
    const entry = adventure.scenes.find((scene) => scene.id === toSceneId)
    const slot = cache[toSceneId]
    if (entry === undefined || slot === undefined || slot.status !== 'ok') return null
    const token = useMapStore.getState().map.tokens.find((t) => t.id === tokenId)
    if (token === undefined) return null
    const pin = pinId === null ? null : slot.map.pins.find((p) => p.id === pinId && p.kind === 'viagem')
    // Pino que sumiu entre abrir o painel e confirmar: não chega em outro lugar calado.
    if (pin === undefined) return null
    // O mesmo assento de quem atravessa pelo "Mandar para…" (`hostSession.sendPlayer`),
    // procurado já no lado com que ela entra lá (TAMANHO AO ENTRAR, `lib/tamanhoAoEntrar.ts`).
    const spot = pin === null ? arrivalPoint(slot.map) : arrivalSpot(slot.map, pin, tamanhoAoEntrar(slot.map, token))
    if (!get().transferToken(tokenId, activeSceneId, toSceneId, spot.x, spot.y, pin?.piso)) return null
    // A ficha já não está no mapa aberto: a seleção não pode apontar para ela.
    const item: SelectionItem = { kind: 'token', id: tokenId }
    const { selection, setSelection } = useMapStore.getState()
    if (selectionHas(selection, item)) setSelection(removeSelectionItem(selection, item))
    return { tokenName: token.name, sceneId: toSceneId, sceneName: entry.name, x: spot.x, y: spot.y, ...(pin === null || pisoDe(pin) === 0 ? {} : { piso: pisoDe(pin) }) }
  },

  hasPendingScenes: () => temTrabalhoPorSalvar(get()),

  flush: (stored = []) => gravarAventura(get, set, stored),
}))

/** Leitura síncrona para quem pergunta "há trabalho não salvo?" (fechar janela, trocar de mapa). */
export function hasUnsavedWork(): boolean {
  return useSessionStore.getState().isDirty || useAdventureStore.getState().hasPendingScenes()
}

/**
 * GUARDIÃO DA MÃO DUPLA do pino de viagem.
 *
 * O mestre só edita a cena ABERTA; o par de um pino de viagem mora sempre em
 * OUTRA cena. Então toda mudança de ligação vista aqui — ligar, desligar,
 * religar, apagar o pino, deixar de ser viagem, e também o Ctrl+Z e o Ctrl+Y
 * de qualquer uma delas — é espelhada no par, na cena de fundo, por
 * `updateBackgroundScene`: fora do desfazer da cena aberta, como toda mudança
 * de cena de fundo. Um lugar só, em vez de um remendo em cada botão, atalho e
 * borracha que tira pino do mapa.
 *
 * ATALHO NA MESMA CENA: aí o par mora no mapa aberto. Ligar e desligar pelo
 * painel já gravam os dois lados (`linkWithinScene`, `unlinkWithinScene`);
 * o que sobra — apagar a origem, ela deixar de ser de viagem, religá-la a
 * outra cena — o guardião desliga no par, no MESMO passo de desfazer.
 *
 * Só olha EDIÇÃO: troca de cena (`sceneLoading`) e mapa de outro id (abrir,
 * criar) não são mudança de pino, são outro mapa entrando.
 *
 * Liga-se UMA VEZ, na raiz do app, como `subscribeToDirtyFlag`:
 * `useEffect(() => subscribeToTravelLinks(), [])`. Devolve o cancelamento.
 */
// Liga uma vez, ao carregar o módulo (como o `playerSeqOfMap` da store do mapa): sem ele a lista de camadas não chega ao `adventure.json`.
useMapStore.subscribe((state) => state.map, syncModeloDeCamadas)

export function subscribeToTravelLinks(): () => void {
  return useMapStore.subscribe((state) => state.map, syncTravelLinks)
}

function syncTravelLinks(after: MapData, before: MapData): void {
  if (sceneLoading || after.pins === before.pins || after.id !== before.id) return
  const { adventure, activeSceneId } = useAdventureStore.getState()
  if (adventure === null || activeSceneId === null) return
  // ATALHO NA MESMA CENA: o par antigo mora neste mesmo mapa. Os acertos daqui
  // se juntam e entram no passo de desfazer que os provocou (`settlePins`).
  let mesmaCena = after
  for (const change of travelLinkChanges(before.pins, after.pins)) {
    const daqui: PinDestination = { sceneId: activeSceneId, pinId: change.pinId }
    // O par antigo, se ainda voltava para cá, fica sem destino — e, se era a
    // chegada oculta de uma mão única, volta a ser um pino comum.
    if (change.before !== null && change.before.sceneId === activeSceneId) {
      mesmaCena = unlinkBack(mesmaCena, change.before.pinId, daqui)
    } else if (change.before !== null) {
      const antigo = change.before
      useAdventureStore.getState().updateBackgroundScene(antigo.sceneId, (map) => unlinkBack(map, antigo.pinId, daqui))
    }
    // O par novo passa a voltar para cá — e quem ele trazia antes perde a volta.
    if (change.after !== null && change.after.sceneId !== activeSceneId) {
      const novo = change.after
      const slot = useAdventureStore.getState().cache[novo.sceneId]
      if (slot !== undefined && slot.status === 'carregando') {
        // O par ainda vem do disco: a volta é gravada quando ele chega. Quem
        // ele trazia antes só se sabe então — o desligamento desse vai numa
        // microtarefa, depois que a chegada (`arrivedScenes`) entrar no store.
        useAdventureStore.getState().updateBackgroundScene(novo.sceneId, (chegou) => {
          const ligado = linkBack(chegou, novo.pinId, daqui)
          const antigo = ligado.displaced
          if (antigo !== null && antigo.sceneId !== activeSceneId) {
            queueMicrotask(() => useAdventureStore.getState().updateBackgroundScene(antigo.sceneId, (outro) => unlinkBack(outro, antigo.pinId, novo)))
          }
          return ligado.map
        })
        continue
      }
      if (slot === undefined || slot.status !== 'ok') continue
      const { map, displaced } = linkBack(slot.map, novo.pinId, daqui)
      useAdventureStore.getState().updateBackgroundScene(novo.sceneId, () => map)
      if (displaced !== null && displaced.sceneId !== activeSceneId) {
        useAdventureStore.getState().updateBackgroundScene(displaced.sceneId, (outro) => unlinkBack(outro, displaced.pinId, novo))
      }
    }
  }
  // Nada a acertar devolve o MESMO mapa (`unlinkBack` não mexe em quem já foi
  // desligado): o desfazer, o refazer e o `linkWithinScene`, que já gravam os
  // dois lados, passam por aqui sem mudança.
  if (mesmaCena !== after) useMapStore.getState().settlePins(mesmaCena.pins)
}

/**
 * ITEM PEGÁVEL: grava a troca de lugar de um item (pino que sai ou volta,
 * mochilas novas) na cena `change.sceneId` — a aberta no editor quando
 * ausente ou quando é a própria cena aberta (o mestre pode ter trocado de
 * cena entre a decisão e aqui).
 *
 * Vale para TODO passo do desfazer da cena, aberta OU de fundo, como a
 * travessia do `transferToken`: gravar só o mapa atual deixaria o `past` com a
 * chave no chão, e um Ctrl+Z do mestre depois a devolveria ao mapa ainda na
 * mochila de alguém (duplica) ou a tiraria da mochila (some). Também não é um
 * passo do desfazer: não foi uma edição do mapa. `false` quando a cena não
 * está disponível — e aí nem a ficha muda.
 *
 * MOCHILA NA FICHA (docs/planos/lobby-jogadores-2026-11-05.md §4, fatia A3):
 * depois da migração (`fichasDonasDaMochila`), o boneco ligado a uma ficha só
 * MOSTRA a mochila e a bolsa dela. A mudança vai primeiro às fichas — todas
 * numa gravação só, pelo mesmo dono do `ajustarPersonagem`: troca e pagamento
 * entre dois personagens mudam as duas fichas juntas, ou nenhuma — e depois ao
 * mapa da cena, como sempre, e ao boneco da mesma ficha nas outras cenas já
 * abertas (`espelharNasOutrasCenas`). NPC sem ficha não mexe em ficha: a
 * mochila dele continua só no boneco desta cena. Numa pasta publicada, a troca
 * e o pagamento também vão ao Lobby tudo ou nada (`comoTudoOuNada`, §4.6).
 */
export function applyItemsInScene(change: AppliedItems): boolean {
  const aplicar = (map: MapData): MapData => applyItemChange(map, change)
  const { activeSceneId, cache } = useAdventureStore.getState()
  const deFundo = change.sceneId === undefined || change.sceneId === activeSceneId ? null : change.sceneId
  const slot = deFundo === null ? null : cache[deFundo]
  if (slot === undefined || (slot !== null && slot.status !== 'ok')) return false
  const bonecos = (slot === null ? useMapStore.getState().map : slot.map).tokens
  const levar = (): FichasGravadas => levarParaAsFichas(change, bonecos)
  // Vinda da sala LAN, em nome do jogador (`comAutor`), como a edição da ficha dele; do mestre, sem autoria.
  const fichasMudaram = comAutor(change.autoria, () => (ehTrocaOuPagamento(change) ? comoTudoOuNada(levar) : levar()))
  // Conserto das fichas F1 (bug 11): a ficha recusada não mudou, então o mapa também não muda (senão o item some do chão sem chegar à mochila, ou fica nos dois).
  if (fichasMudaram === 'recusada') return false
  if (deFundo === null || slot === null) {
    const { map, past, future } = useMapStore.getState()
    useMapStore.setState({ map: aplicar(map), past: past.map(aplicar), future: future.map(aplicar) })
  } else {
    // Lido de novo: gravar as fichas trocou o estado (a pasta ou a aventura, não o cache — mas sem contar com isso).
    const atual = useAdventureStore.getState()
    useAdventureStore.setState({
      cache: { ...atual.cache, [deFundo]: { ...slot, map: aplicar(slot.map), past: slot.past.map(aplicar), future: slot.future.map(aplicar) } },
      dirty: { ...atual.dirty, [deFundo]: true },
    })
  }
  if (fichasMudaram !== null) {
    // O boneco da mesma ficha em TODA outra cena já aberta (ver `espelharNaAberta`).
    if (deFundo !== null) espelharNaAberta(fichasMudaram)
    espelharNasDeFundo(fichasMudaram, deFundo)
  }
  return true
}

/**
 * MOCHILA NA FICHA: grava nas fichas donas a parte da mudança que é delas
 * (`mudancaNasFichas`, com os `bonecos` da cena onde ela acontece). Devolve as
 * fichas como ficaram gravadas, ou `null` quando nenhuma mudou (mochila ainda
 * no boneco, NPC sem ficha, só pino ou objeto do chão).
 */
function levarParaAsFichas(change: AppliedItems, bonecos: MapData['tokens']): FichasGravadas {
  const fichas = fichasDonasDaMochila(useAdventureStore.getState())
  if (fichas === null) return null
  const novas = mudancaNasFichas(fichas, bonecos, change, todoBonecoMostraAFicha(useAdventureStore.getState()))
  return novas === fichas ? null : gravarFichasDonas(novas)
}

/**
 * As fichas donas como ficaram gravadas; `null` = não há onde gravar;
 * `'recusada'` = a pasta publicada não aceitou (o Lobby recusaria; o aviso já
 * saiu) e nenhuma ficha mudou (conserto das fichas F1, bug 11).
 */
type FichasGravadas = readonly Personagem[] | null | 'recusada'

/**
 * MOCHILA NA FICHA: grava `novas` pelo dono das fichas (o mesmo do
 * `ajustarPersonagem`, numa gravação só) e devolve as fichas donas como
 * ficaram — já com as variações sincronizadas (ver `FichasGravadas`).
 */
function gravarFichasDonas(novas: readonly Personagem[]): FichasGravadas {
  const { getState, setState } = useAdventureStore
  const dono = donoDosPersonagens(getState, setState)
  if (dono === null) return null
  if (!dono.gravar([...novas])) return 'recusada'
  return fichasDonasDaMochila(getState())
}

/**
 * MOCHILA NA FICHA: o mapa aberto mostra `fichas` — no mapa e em cada passo do
 * desfazer e do refazer: um Ctrl+Z depois não traz de volta a mochila de
 * antes, que a próxima mudança gravaria por cima da ficha (perde) ou
 * devolveria a ela (duplica). O editor marca o Salvar sozinho.
 */
function espelharNaAberta(fichas: readonly Personagem[]): void {
  const { map, past, future } = useMapStore.getState()
  const todo = todoBonecoMostraAFicha(useAdventureStore.getState())
  const espelhado = { map: mapaComAsFichas(map, fichas, todo), past: passosComAsFichas(past, fichas, todo), future: passosComAsFichas(future, fichas, todo) }
  if (espelhado.map !== map || espelhado.past !== past || espelhado.future !== future) useMapStore.setState(espelhado)
}

/**
 * MOCHILA NA FICHA: cada cena de fundo já aberta, menos `exceto` (a da
 * mudança, que já a recebeu; `null` = nenhuma), mostra `fichas` — no mapa e no
 * desfazer dela, como `espelharNaAberta`. A que mudou fica marcada para
 * gravar. Cena ainda vindo do disco recebe o espelho quando chega
 * (`receiveScene`).
 */
function espelharNasDeFundo(fichas: readonly Personagem[], exceto: string | null): void {
  const { cache, dirty } = useAdventureStore.getState()
  const novoCache: Record<string, SceneSlot> = { ...cache }
  const novoDirty: Record<string, true> = { ...dirty }
  const todo = todoBonecoMostraAFicha(useAdventureStore.getState())
  let mudou = false
  for (const [sceneId, slot] of Object.entries(cache)) {
    if (sceneId === exceto || slot.status !== 'ok') continue
    const map = mapaComAsFichas(slot.map, fichas, todo)
    const past = passosComAsFichas(slot.past, fichas, todo)
    const future = passosComAsFichas(slot.future, fichas, todo)
    if (map === slot.map && past === slot.past && future === slot.future) continue
    novoCache[sceneId] = { ...slot, map, past, future }
    if (map !== slot.map) novoDirty[sceneId] = true
    mudou = true
  }
  if (mudou) useAdventureStore.setState({ cache: novoCache, dirty: novoDirty })
}

/** MOCHILA NA FICHA: as fichas mudaram fora de uma mudança de itens — o boneco delas em TODA cena aberta passa a mostrá-las. */
function espelharEmTodaCena(fichas: readonly Personagem[]): void {
  espelharNaAberta(fichas)
  espelharNasDeFundo(fichas, null)
}

/**
 * MOCHILA NA FICHA (pedido de 16/11/2026): a ficha gravada pelo `ajustarPersonagem`
 * ou pelo Salvar mudou a mochila ou a bolsa — o tiro que gasta a bala, o
 * "Editar" e o "+ Adicionar" do mestre, o "Passar para a mochila". Sem isto o
 * boneco (e a grade do inventário, que lê dele) só via a mudança na próxima
 * troca de cena. A mochila igual não mexe em mapa nenhum.
 */
function espelharSeAMochilaMudou(antes: Personagem | undefined, depois: Personagem): void {
  if (antes !== undefined && antes.mochila === depois.mochila && antes.moedas === depois.moedas) return
  const fichas = fichasDonasDaMochila(useAdventureStore.getState())
  if (fichas !== null) espelharEmTodaCena(fichas)
}

/**
 * MOCHILA NA FICHA: trocou QUEM guarda as fichas donas — "Configurar só neste
 * mapa" e "Usar o da pasta" (`definirProprio`, `acertarPasta`), ou o RPG da
 * pasta mudou (`mudarRpgDaPasta`: a lista, o marcador, o sistema). `antes` é
 * `fichasDonasDaMochila` de antes da troca. O boneco de toda cena aberta passa
 * a mostrar as fichas NOVAS já: as mudanças de itens são calculadas do boneco
 * (`darDoAcervoChange` e as outras leem a mochila dele), e um boneco que ainda
 * mostrasse a ficha de antes gravaria essa mochila inteira por cima da nova —
 * o Luffy do Mapa de Teste apagaria o que o Luffy da campanha ganhou. Sem
 * fichas donas agora (a dona nova ainda não migrou), a mochila volta a morar
 * no boneco, como ele está.
 */
function espelharSeAsDonasMudaram(antes: readonly Personagem[] | null): void {
  const depois = fichasDonasDaMochila(useAdventureStore.getState())
  if (depois !== null && depois !== antes) espelharEmTodaCena(depois)
}

/**
 * MOCHILA NA FICHA (correção C1): os bonecos de uma ficha mudaram num mapa —
 * ligar (painel, ficha, batalha, jogador da sala), desligar, apagar,
 * duplicar, Ctrl+Z. A regra por mapa (`acertarBonecosDasFichas`): o boneco
 * que chega carregando coisas a uma ficha com um boneco só no mapa SOMA o que
 * é dele na ficha; com vários, cada um fica com a sua mochila; quem deixa de
 * mostrar a ficha fica sem nada, e a ficha guarda tudo. Sem isso, o espelho da
 * próxima troca de cena apagaria a mochila do boneco ligado, e o Ctrl+Z de um
 * "ligar" deixaria a Poção em dois lugares.
 *
 * `porOsBonecos` grava em `depois` os bonecos acertados (o boneco que mostrava
 * a ficha e agora divide o mapa com outro, o que saiu dela). O mestre recebe
 * um aviso por acontecimento — nada some calado. Mudando boneco ou ficha, toda
 * cena aberta e o desfazer dela passam a mostrar as fichas: o passo do
 * desfazer não é acertado aqui, e um Ctrl+Z que voltasse a ele (os mesmos
 * bonecos, as mesmas ligações) não passaria de novo por este acerto. É o
 * espelho que tira dele a cópia da ficha (a travessia põe quem chega em todo
 * passo do destino, `mapaComAsFichas`) e põe a ficha no boneco que voltou a
 * ser o único dela.
 */
function acertarBonecosNoMapa(antes: MapData, depois: MapData, porOsBonecos: (tokens: Token[]) => void): void {
  const fichas = fichasDonasDaMochila(useAdventureStore.getState())
  if (fichas === null) return
  const acerto = acertarBonecosDasFichas(fichas, antes.tokens, depois.tokens, () => crypto.randomUUID(), todoBonecoMostraAFicha(useAdventureStore.getState()))
  if (acerto.personagens === fichas && acerto.tokens === depois.tokens) return
  const gravadas = acerto.personagens === fichas ? fichas : gravarFichasDonas(acerto.personagens)
  if (gravadas === null || gravadas === 'recusada') return
  if (acerto.tokens !== depois.tokens) porOsBonecos([...acerto.tokens])
  for (const aviso of avisosDoAcerto(acerto)) useToastStore.getState().push('info', aviso)
  if (acerto.separadas.length > 0) for (const ouvinte of ouvintesDosBonecosSeparados) ouvinte(acerto.separadas)
  espelharEmTodaCena(gravadas)
}

/** Quem mais precisa saber que uma ficha passou a ter vários bonecos na cena (a sala LAN avisa o jogador dono do boneco que ficou vazio). */
export type OuvinteDosBonecosSeparados = (separadas: readonly FichaSeparada[]) => void

const ouvintesDosBonecosSeparados = new Set<OuvinteDosBonecosSeparados>()

/**
 * MOCHILA NA FICHA (decisão do usuário de 05/11/2026): o aviso "X tem 2
 * bonecos nesta cena" vai ao mestre (toast) e a quem `ouvinte` levar — no
 * app, o jogador da sala dono do boneco que ficou vazio. Devolve o desligar.
 */
export function ouvirBonecosSeparados(ouvinte: OuvinteDosBonecosSeparados): () => void {
  ouvintesDosBonecosSeparados.add(ouvinte)
  return () => {
    ouvintesDosBonecosSeparados.delete(ouvinte)
  }
}

/** Os mapas que entram agora são trabalho recuperado, não edição: `semAcertoDosBonecos`. */
let bonecosChegando = false

/**
 * O mapa aberto. Só olha EDIÇÃO, como `syncTravelLinks`: troca de cena
 * (`sceneLoading`) e mapa de outro id (abrir, criar) não são boneco ligado
 * nem apagado, são outro mapa entrando.
 */
function syncBonecosDasFichas(after: MapData, before: MapData): void {
  if (sceneLoading || bonecosChegando || after.tokens === before.tokens || after.id !== before.id) return
  acertarBonecosNoMapa(before, after, (tokens) => {
    const { map } = useMapStore.getState()
    if (map === after) useMapStore.setState({ map: { ...after, tokens } })
  })
}

// Liga uma vez, ao carregar o módulo, como o `syncModeloDeCamadas`: sem ele a mochila do boneco ligado some na próxima troca de cena.
useMapStore.subscribe((state) => state.map, syncBonecosDasFichas)

/**
 * MOCHILA NA FICHA (C1): `fazer` põe no editor e no cache mapas que CHEGAM
 * (o "Recuperar" troca o mapa do disco pela cópia), não uma edição: o mapa
 * de antes é o do disco, mais velho, e comparar com ele inventaria boneco
 * ligado ou desligado — e esvaziaria o boneco que ganhou coisas depois do
 * último Salvar. Quem acerta a mochila nesse caso é `acertarMochilasRecuperadas`.
 */
export function semAcertoDosBonecos(fazer: () => void): void {
  bonecosChegando = true
  try {
    fazer()
  } finally {
    bonecosChegando = false
  }
}

/**
 * "Aplicar às fichas desta cena (N)" sem o aviso: toda ficha de `sceneId` no
 * padrão dela (`lib/tamanhoAoEntrar.ts`), num passo só do Ctrl+Z. A aberta (ou
 * o mapa solto, id vazio) pela ação da `useMapStore`; a de fundo direto no
 * cache, com o mapa de antes no desfazer DELA (o mesmo teto da aberta) — o
 * Ctrl+Z vale quando o mestre a abrir. Devolve quantas mudaram.
 */
function aplicarTamanhoNaCena(sceneId: string): number {
  const { activeSceneId, cache, dirty } = useAdventureStore.getState()
  if (sceneId === (activeSceneId ?? '')) return useMapStore.getState().aplicarTamanhoDaCenaAsFichas()
  const slot = cache[sceneId]
  if (slot === undefined || slot.status !== 'ok') return 0
  const quantas = fichasForaDoPadrao(slot.map)
  if (quantas === 0) return 0
  const map = comFichasNoPadrao(slot.map)
  useAdventureStore.setState({ cache: { ...cache, [sceneId]: { ...slot, map, past: pushPast(slot.past, slot.map), future: [] } }, dirty: { ...dirty, [sceneId]: true } })
  return quantas
}

/**
 * Uma cena de fundo mudou (`updateBackgroundScene`, a mudança do jogador da
 * sala, a travessia de `transferToken`): o mesmo acerto do mapa aberto, entre
 * `before` e o mapa dela AGORA no cache — o espelho de outra cena pode já ter
 * passado por ela, e o que conta para ligar e desligar são os bonecos, não a
 * mochila que eles mostram.
 */
function syncBonecosNaCenaDeFundo(sceneId: string, before: MapData): void {
  if (bonecosChegando) return
  const slot = useAdventureStore.getState().cache[sceneId]
  if (slot === undefined || slot.status !== 'ok') return
  const after = slot.map
  if (after.tokens === before.tokens || after.id !== before.id) return
  acertarBonecosNoMapa(before, after, (tokens) => {
    const { cache } = useAdventureStore.getState()
    const agora = cache[sceneId]
    if (agora === undefined || agora.status !== 'ok' || agora.map !== after) return
    useAdventureStore.setState({ cache: { ...cache, [sceneId]: { ...agora, map: { ...after, tokens } } } })
  })
}

/**
 * MOCHILA NA FICHA (C1): o mapa que o Ctrl+C e o Ctrl+X guardam
 * (`clipboard.source`) fica sem a cópia da ficha no boneco que a mostra
 * (`mapaSemOEspelho`), com as fichas de quando se copiou. Colado depois — a
 * Poção já bebida, 3 moedas já pagas — ele chega sem nada e passa a mostrar a
 * ficha como ela estiver; com a cópia, o acerto a somaria como se fosse dele.
 * O boneco de uma ficha com vários no mapa leva o que é dele, como o Ctrl+D.
 * Sem fichas donas, o mapa guardado como está.
 */
function semOEspelhoNoCopiado(clipboard: MapClipboard | null): void {
  if (clipboard === null) return
  const fichas = fichasDonasDaMochila(useAdventureStore.getState())
  if (fichas === null) return
  const source = mapaSemOEspelho(clipboard.source, fichas, todoBonecoMostraAFicha(useAdventureStore.getState()))
  if (source !== clipboard.source) useMapStore.setState({ clipboard: { ...clipboard, source } })
}

// Liga uma vez, ao carregar o módulo: o `cutSelected` lê a área de transferência depois do `copySelected`, já sem a cópia.
useMapStore.subscribe((state) => state.clipboard, semOEspelhoNoCopiado)

/** "Guardar ficha" (App.tsx): os bonecos guardados que mostravam a ficha, por id. */
const guardadosQueMostravamAFicha = new Set<string>()

/** O mapa de agora da cena `sceneId` (ausente = a aberta); cena de fundo que não está aberta = `null`. */
function mapaAgoraDa(sceneId: string | undefined): MapData | null {
  if (sceneId === undefined) return useMapStore.getState().map
  const slot = useAdventureStore.getState().cache[sceneId]
  return slot !== undefined && slot.status === 'ok' ? slot.map : null
}

/**
 * MOCHILA NA FICHA (C1): o boneco `tokenId` vai ser guardado ("Guardar ficha"
 * de quem foi embora, App.tsx), da cena `sceneId` (ausente = a aberta). A
 * sala guarda o boneco como ele está; se ele mostrava a ficha, o que ele leva
 * é cópia, e a ficha pode mudar enquanto ele está fora. Fica anotado para
 * `bonecoQueVoltaDaGuarda`.
 */
export function bonecoVaiSerGuardado(tokenId: string, sceneId?: string): void {
  const fichas = fichasDonasDaMochila(useAdventureStore.getState())
  if (fichas === null) return
  const map = mapaAgoraDa(sceneId)
  if (map === null) return
  const boneco = map.tokens.find((token) => token.id === tokenId)
  const semCopia = mapaSemOEspelho(map, fichas, todoBonecoMostraAFicha(useAdventureStore.getState())).tokens.find((token) => token.id === tokenId)
  if (boneco !== undefined && semCopia !== boneco) guardadosQueMostravamAFicha.add(tokenId)
}

/**
 * MOCHILA NA FICHA (C1): o boneco guardado que volta ao mapa. Se ele mostrava
 * a ficha quando foi guardado, volta sem a cópia velha (senão a Poção bebida
 * enquanto ele estava fora voltaria somada na ficha) e passa a mostrá-la como
 * ela estiver. O boneco de ficha com vários no mapa volta com o que é dele.
 */
export function bonecoQueVoltaDaGuarda(token: Token): Token {
  if (!guardadosQueMostravamAFicha.delete(token.id)) return token
  const { mochila: _copia, moedas: _bolsaCopiada, ...semMochila } = token
  return semMochila
}

/**
 * MOCHILA NA FICHA: o fim do "Recuperar" (`stores/recoveryAutosave.ts`). A
 * cópia guarda só os mapas — as fichas voltam do disco, do último Salvar — e
 * os `mapas` recuperados (o aberto primeiro) entraram sem o espelho.
 *
 * - Cópia feita com a mochila já na ficha (`bonecosVencem`): o boneco
 *   recuperado mostrava a ficha de então, mais nova que a do disco. Ele vence
 *   (`fichasComOsBonecos`): a Poção pega depois do último Salvar volta para a
 *   ficha, em vez de sumir no espelho da próxima troca de cena.
 * - Cópia de antes da migração: a migração da abertura já juntou os bonecos
 *   dela nas fichas (com o que só uma cena mais antiga tinha); a ficha vence.
 *
 * Nos dois casos toda cena aberta passa a mostrar as fichas: um boneco
 * recuperado mostrando outra coisa gravaria a mochila dele por cima da ficha
 * na próxima mudança de itens. Tudo fica por salvar, como o resto do
 * trabalho recuperado.
 */
export function acertarMochilasRecuperadas(mapas: readonly MapData[], bonecosVencem: boolean): void {
  const fichas = fichasDonasDaMochila(useAdventureStore.getState())
  if (fichas === null) return
  const novas = bonecosVencem ? fichasComOsBonecos(fichas, mapas, todoBonecoMostraAFicha(useAdventureStore.getState())) : fichas
  const gravadas = novas === fichas ? fichas : gravarFichasDonas(novas)
  // Recusada: os bonecos recuperados continuam mostrando a mochila deles (o espelho das fichas de antes a apagaria).
  if (gravadas !== null && gravadas !== 'recusada') espelharEmTodaCena(gravadas)
}
