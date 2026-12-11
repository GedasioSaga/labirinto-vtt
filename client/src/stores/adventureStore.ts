import { create } from 'zustand'
import type { MapData, ModeloDeCamadas, PinDestination, Stair, Token } from '../types/map'
import { modeloParaOPasso } from '../lib/camadas/modelo'
import { buildingOfStair, stairPinOf, type StairTravelProps } from '../lib/stairTravel'
import { passageOf } from '../lib/pins'
import type { AppliedItems } from '../net/hostSession'
import { applyItemChange } from '../lib/items'
import { ehTrocaOuPagamento, fichasComOsBonecos, mapaComAsFichas, mapaSemOEspelho, mudancaNasFichas, passosComAsFichas } from '../lib/mochila/espelho'
import { acertarBonecosDasFichas, avisosDoAcerto, type FichaSeparada } from '../lib/mochila/transicao'
import * as mapFactory from '../lib/mapFactory'
import { cenaTemChao } from '../lib/offFloor'
import { pisoDe } from '../lib/pisos'
import { travessiaDaFicha, type SceneHistory } from '../lib/travessiaDaFicha'
import { comFichasNoPadrao, comTamanhoAoEntrar, fichasForaDoPadrao, tamanhoAoEntrar } from '../lib/tamanhoAoEntrar'
import type { Personagem } from '../lib/personagem'
import type { PastaAberta } from '../lib/pastasDeMapas'
import { comAutor, comoTudoOuNada } from '../net/nuvem/emissor'
import { arrivalPoint, arrivalSpot, linkBack, pinFocusPoint, travelLinkChanges, unlinkBack } from '../lib/pinTravel'
import { loadPendingScenes, type ArrivedScene } from '../lib/mapFileIO'
import { removeSelectionItem, selectionHas, type SelectionItem } from '../lib/selectionModel'
import { pushPast, useMapStore, type MapClipboard } from './mapStore'
import { useSessionStore } from './sessionStore'
import { useToastStore } from './toastStore'
import { donoDosPersonagens, espelhoDasFichas, fichasDonasDaMochila, todoBonecoMostraAFicha } from './donoDasFichas'
import { gravarAventura, temTrabalhoPorSalvar } from './persistenciaDaAventura'
import type { SceneSlot, AdventureState } from './aventura/estado'
import { type SceneState, cenasDeFundoComChao, quantasCenasComChao, pinScenesOf, stairTravelOf, travelSceneOptions } from './aventura/seletores'
import { SCENE_ARRIVAL_BATCH_MS, slotFor, failLoadingSlots, earlyScenes, arrivedScenes } from './aventura/chegadaDasCenas'
import { aventuraDoMapaSolto } from './aventura/cenaQueNasce'
import { criarFatiaDasLigacoes } from './aventura/fatiaDasLigacoes'
import { criarFatiaDaMesa } from './aventura/fatiaDaMesa'
import { criarFatiaDasCenas } from './aventura/fatiaDasCenas'
import { criarFatiaDasFichas } from './aventura/fatiaDasFichas'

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

  ...criarFatiaDasCenas({ set, get }),

  ...criarFatiaDasFichas({ set, get, espelharSeAMochilaMudou, espelharSeAsDonasMudaram }),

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

  ...criarFatiaDaMesa({ set, get }),

  ...criarFatiaDasLigacoes({ set, get }),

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
