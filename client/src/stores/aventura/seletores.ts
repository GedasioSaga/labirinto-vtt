/**
 * LEITURAS da aventura (`useAdventureStore`): funções puras que recebem o
 * estado (e o mapa vivo da cena aberta) e devolvem o que a tela, o host e as
 * ações da store perguntam — a lista de Cenas, para onde leva um pino ou uma
 * escada, o mundo que o host serve. Nenhuma muda a store.
 */
import type { ExitPassage, MapData, Periodo, Pin, PinPassage, Stair } from '../../types/map'
import { PERIODO_PADRAO } from '../../lib/periodo'
import { stairPinOf } from '../../lib/stairTravel'
import { singleSceneWorld, type HostScene, type HostWorld } from '../../net/sessao/mundoDaSessao'
import { cenaTemChao } from '../../lib/offFloor'
import { fichasPresasACena } from '../../lib/veiculo/mapaDeDentro'
import type { CenaDaRotina } from '../../lib/rotinaDoNpc'
import { sceneChildCount, sceneTrail, type SceneEntry } from '../../lib/adventure'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import {
  backPassageOf,
  isExitPassage,
  leadsToScene,
  resolvePinTravel,
  SAIDA_PRINCIPAL,
  travelExitsOf,
  travelPinOptions,
  type PinTravel,
  type TravelPinOption,
  type TravelScene,
  type TravelSceneOption,
} from '../../lib/pinTravel'
import type { PinDirectoryScene } from '../../lib/pinDirectory'
import { equipesAtivas, personagensAtivos, sistemaAtivo, temRpgNoMapa, type RpgState } from '../donoDasFichas'
import type { SceneSlot, SceneListItem, AdventureState } from './estado'
import type { HistoricoDaPopulacao } from './estadoDaPopulacao'
import type { Cidade, Zona } from '../../types/populacao'

const NINGUEM_PRESO: ReadonlySet<string> = new Set()

/** `{ publicName }` só quando a cena tem um: o objeto não carrega `publicName: undefined`. */
function publicNameOf(entry: SceneEntry): { publicName?: string } {
  return entry.publicName === undefined ? {} : { publicName: entry.publicName }
}

/**
 * DIA/TARDE/NOITE: o período da sessão — o da aventura (ausente = dia; sem
 * aventura ainda, dia). É o que o host lê a cada recorte (`getPeriodo`).
 */
export function periodoDaSessao(state: Pick<AdventureState, 'adventure'>): Periodo {
  if (state.adventure === null) return PERIODO_PADRAO
  return state.adventure.periodo ?? PERIODO_PADRAO
}

/** Lista pronta para a tela: a cena aberta conta os tokens do mapa vivo. */
export function sceneList(state: Pick<AdventureState, 'adventure' | 'activeSceneId' | 'cache'>, liveMap: MapData): SceneListItem[] {
  if (state.adventure === null) {
    return [{ id: '', name: liveMap.name, tokenCount: liveMap.tokens.length, available: true, active: true, renamable: false }]
  }
  const startSceneId = state.adventure.startSceneId
  return state.adventure.scenes.map((entry): SceneListItem => {
    const active = entry.id === state.activeSceneId
    const slot = state.cache[entry.id]
    // `parentId` só na cena de dentro: a do primeiro nível fica como sempre foi. `start` só na cena inicial.
    const base = {
      id: entry.id,
      name: entry.name,
      active,
      renamable: true,
      ...(entry.parentId === undefined ? {} : { parentId: entry.parentId }),
      ...publicNameOf(entry),
      ...(entry.planKnownByAll === true ? { planKnownByAll: true } : {}),
      ...(entry.id === startSceneId ? { start: true } : {}),
    }
    if (active) return { ...base, tokenCount: liveMap.tokens.length, available: true }
    if (slot !== undefined && slot.status === 'carregando') return { ...base, tokenCount: null, available: false, loading: true }
    if (slot === undefined || slot.status !== 'ok') return { ...base, tokenCount: null, available: false }
    return { ...base, tokenCount: slot.map.tokens.length, available: true }
  })
}

/**
 * VISÃO GERAL DAS CENAS: o mapa de cada miniatura, pelo mesmo id da lista de
 * Cenas (`sceneList`). A aberta é o mapa VIVO — o que o mestre acabou de mexer
 * aparece na miniatura sem salvar —, as de fundo vêm do cache, e a que não
 * abriu fica de fora (não há mapa para desenhar). Mapa solto: ele mesmo, id ''.
 */
export function sceneMaps(state: Pick<AdventureState, 'adventure' | 'activeSceneId' | 'cache'>, liveMap: MapData): Map<string, MapData> {
  const maps = new Map<string, MapData>()
  if (state.adventure === null) {
    maps.set('', liveMap)
    return maps
  }
  for (const entry of state.adventure.scenes) {
    if (entry.id === state.activeSceneId) {
      maps.set(entry.id, liveMap)
      continue
    }
    const slot = state.cache[entry.id]
    if (slot !== undefined && slot.status === 'ok') maps.set(entry.id, slot.map)
  }
  return maps
}

export type SceneState = Pick<AdventureState, 'adventure' | 'activeSceneId' | 'cache'>

/** O mapa de uma cena de fundo, ou `null` quando ela não abriu. */
export function slotMap(slot: SceneSlot | undefined): MapData | null {
  return slot !== undefined && slot.status === 'ok' ? slot.map : null
}

/** O mapa da cena `sceneId`: a aberta pelo mapa vivo, as de fundo pelo cache. */
export function mapOfScene(state: SceneState, liveMap: MapData, sceneId: string): MapData | null {
  return sceneId === state.activeSceneId ? liveMap : slotMap(state.cache[sceneId])
}

/** Quem está à mesa, como a confirmação de apagar precisa: o nome e as fichas dele (`PlayerInfo` serve). */
export interface ScenePlayer {
  name: string
  tokenIds: readonly string[]
}

/** O que a confirmação de "Apagar cena…" diz antes de apagar. */
export interface SceneDeletionInfo {
  /** Fichas da cena: vão junto com ela (caça 12/11, E3). Ausente = quem montou não contou (a confirmação diz só o desenho). */
  fichas?: number
  /** Pinos de viagem de OUTRAS cenas que levam a esta e ficam sem destino. */
  orphanPins: number
  /** Jogadores com ficha nesta cena: com alguém aqui, apagar fica desligado. */
  blockers: string[]
  /** Cenas direto dentro desta: sobem um nível quando ela é apagada. */
  inside: number
}

/**
 * Antes de apagar `sceneId`: quantos pinos de outras cenas ficam órfãos,
 * quantas cenas de dentro sobem um nível e quem ainda está lá. Cena que não
 * abriu não tem fichas para contar.
 */
export function sceneDeletionInfo(state: SceneState, liveMap: MapData, sceneId: string, players: readonly ScenePlayer[]): SceneDeletionInfo {
  let orphanPins = 0
  for (const entry of state.adventure?.scenes ?? []) {
    if (entry.id === sceneId) continue
    const map = mapOfScene(state, liveMap, entry.id)
    if (map !== null) orphanPins += map.pins.filter((pin) => leadsToScene(pin, sceneId)).length
  }
  const here = new Set((mapOfScene(state, liveMap, sceneId)?.tokens ?? []).map((token) => token.id))
  // Quem está dentro de um veículo que está nesta cena também segura: a cena apagada levaria a saída dele.
  const presas = state.activeSceneId === null ? NINGUEM_PRESO : fichasPresasACena(cenasCarregadas(state.activeSceneId, liveMap, state.cache), sceneId)
  const blockers = players.filter((player) => player.tokenIds.some((id) => here.has(id) || presas.has(id))).map((player) => player.name)
  return { fichas: here.size, orphanPins, blockers, inside: sceneChildCount(state.adventure?.scenes ?? [], sceneId) }
}

/**
 * "FORA DO CHÃO" EM LOTE (E19): as cenas de FUNDO que abriram e têm Chão. A
 * que ainda vem do disco ou não abriu fica de fora: não dá para saber se tem
 * Chão, e o aviso contaria uma cena que não mudou.
 */
export function cenasDeFundoComChao(state: SceneState): string[] {
  if (state.adventure === null) return []
  return state.adventure.scenes.flatMap((entry) => {
    if (entry.id === state.activeSceneId) return []
    const slot = state.cache[entry.id]
    return slot !== undefined && slot.status === 'ok' && cenaTemChao(slot.map) ? [entry.id] : []
  })
}

/**
 * O "(N)" do botão "Usar em todas as cenas com Chão": a cena aberta (se tem
 * Chão) e as de fundo que abriram com Chão. Mapa solto: 0. Número, e não a
 * lista, para servir de seletor da store sem render a cada mudança.
 */
export function quantasCenasComChao(state: SceneState, liveMap: MapData): number {
  if (state.adventure === null) return 0
  return cenasDeFundoComChao(state).length + (cenaTemChao(liveMap) ? 1 : 0)
}

/**
 * Os pinos de cada cena para a lista "Pinos" (`lib/pinDirectory.ts`): a aberta
 * pelo mapa vivo, as de fundo pelo cache, na ordem da aventura. Cena que não
 * abriu fica de fora (não há pino para ir). Sem aventura, o mapa solto sozinho.
 */
export function pinScenesOf(state: SceneState, liveMap: MapData): PinDirectoryScene[] {
  if (state.adventure === null) return [{ sceneId: null, sceneName: liveMap.name, pins: liveMap.pins }]
  return state.adventure.scenes.flatMap((entry): PinDirectoryScene[] => {
    if (entry.id === state.activeSceneId) return [{ sceneId: entry.id, sceneName: entry.name, pins: liveMap.pins }]
    const slot = state.cache[entry.id]
    return slot !== undefined && slot.status === 'ok' ? [{ sceneId: entry.id, sceneName: entry.name, pins: slot.map.pins }] : []
  })
}

/**
 * As cenas da aventura como a ligação dos pinos de viagem as enxerga: a
 * aberta pelo mapa vivo, as de fundo pelo cache. Cena fora da aventura é `null`.
 */
export function sceneLookup(state: SceneState, liveMap: MapData): (sceneId: string) => TravelScene | null {
  return (sceneId) => {
    const entry = state.adventure?.scenes.find((scene) => scene.id === sceneId)
    if (entry === undefined) return null
    if (sceneId === state.activeSceneId) return { name: entry.name, map: liveMap }
    const slot = state.cache[sceneId]
    if (slot !== undefined && slot.status === 'carregando') return { name: entry.name, map: null, loading: true }
    return { name: entry.name, map: slot !== undefined && slot.status === 'ok' ? slot.map : null }
  }
}

/** Para onde o pino da cena aberta leva — o que o painel diz e o que o clique faz. */
export function pinTravelOf(state: SceneState, liveMap: MapData, pin: Pin): PinTravel {
  return resolvePinTravel(pin, state.activeSceneId, sceneLookup(state, liveMap))
}

/** Para onde a escada da cena aberta leva — pelo pino invisível dela. Sem pino, "sem destino". */
export function stairTravelOf(state: SceneState, liveMap: MapData, stair: Stair): PinTravel {
  const pin = stairPinOf(liveMap, stair.id)
  return pin === undefined ? { status: 'sem-destino' } : pinTravelOf(state, liveMap, pin)
}

/** Uma saída do pino aberto no painel: o id, o nome que o mestre deu e para onde ela leva. */
export interface PinExitTravel {
  id: string
  rotulo: string
  travel: PinTravel
  /** MODO POR SAÍDA: o modo próprio da saída extra. Ausente = como a principal. */
  passagem?: ExitPassage
  /** Ligada: como o jogador passa pelo par de volta a este pino (a volta pode ser uma extra com modo próprio). */
  modoDaVolta?: PinPassage
}

/**
 * As saídas do pino da cena aberta, na ordem (a principal primeiro), cada uma
 * resolvida. Pino sem ligação nenhuma tem UMA linha: a principal, "Sem destino"
 * — é dela que sai o "Leva a…" de sempre.
 */
export function pinExitsTravelOf(state: SceneState, liveMap: MapData, pin: Pin): readonly PinExitTravel[] {
  const lookup = sceneLookup(state, liveMap)
  const saidas = travelExitsOf(pin)
  if (saidas.length === 0) return [{ id: SAIDA_PRINCIPAL, rotulo: pin.rotulo ?? '', travel: resolvePinTravel(pin, state.activeSceneId, lookup) }]
  return saidas.map((saida) => {
    const linha: PinExitTravel = { id: saida.id, rotulo: saida.rotulo, travel: resolvePinTravel(pin, state.activeSceneId, lookup, saida.id) }
    // MODO POR SAÍDA: o modo próprio da extra, para o painel mostrar a escolha certa.
    if (saida.id !== SAIDA_PRINCIPAL && isExitPassage(saida.passagem)) linha.passagem = saida.passagem
    if (linha.travel.status === 'ligado' && state.activeSceneId !== null) {
      linha.modoDaVolta = backPassageOf(linha.travel.partner, { sceneId: state.activeSceneId, pinId: pin.id })
    }
    return linha
  })
}

/** Pinos de viagem da cena aberta que não levam a lugar nenhum: o canvas os desenha apagados. */
export function unlinkedTravelPinIds(state: SceneState, liveMap: MapData): Set<string> {
  const ids = new Set<string>()
  const lookup = sceneLookup(state, liveMap)
  for (const pin of liveMap.pins) {
    if (pin.kind !== 'viagem') continue
    // Encruzilhada acesa se QUALQUER saída leva a algum lugar.
    const algumaLiga = travelExitsOf(pin).some((saida) => resolvePinTravel(pin, state.activeSceneId, lookup, saida.id).status === 'ligado')
    if (!algumaLiga) ids.add(pin.id)
  }
  return ids
}

/**
 * As cenas para onde um pino da cena aberta pode levar: todas as outras. A
 * cena de dentro de outra leva o caminho ao lado do nome (`trail`; numa
 * linha só, `travelSceneLabel`: "Porto Cinza › Taverna"): duas "Taverna" em
 * cidades diferentes não se confundem na escolha. É lista do mestre; o nome
 * que o jogador nunca recebe continua sem caminho.
 */
export function travelSceneOptions(state: SceneState): TravelSceneOption[] {
  const adventure = state.adventure
  if (adventure === null) return []
  return adventure.scenes
    .filter((entry) => entry.id !== state.activeSceneId)
    .map((entry) => {
      const slot = state.cache[entry.id]
      const option: TravelSceneOption = { id: entry.id, name: entry.name, trail: sceneTrail(adventure.scenes, entry.id), available: slot !== undefined && slot.status === 'ok' }
      return slot !== undefined && slot.status === 'carregando' ? { ...option, loading: true } : option
    })
}

/**
 * "Esta cena" no "Leva a…": o ATALHO para outro ponto do mapa aberto (a
 * escada de um andar ao outro da mesma torre). Fica à parte de
 * `travelSceneOptions`, que continua sendo a lista das OUTRAS cenas. Sem
 * aventura (mapa solto) não há id de cena para gravar no destino: `null`.
 */
export function hereSceneOption(state: SceneState): TravelSceneOption | null {
  if (state.adventure === null || state.activeSceneId === null) return null
  return { id: state.activeSceneId, name: 'Esta cena', available: true, here: true }
}

/**
 * A lista do passo 1 do "Leva a…", como o painel do pino a mostra: "Esta
 * cena" primeiro (o atalho), depois as outras cenas. Mapa solto: só as
 * outras (que também não há).
 */
export function travelDestinationOptions(state: SceneState): TravelSceneOption[] {
  const aqui = hereSceneOption(state)
  return aqui === null ? travelSceneOptions(state) : [aqui, ...travelSceneOptions(state)]
}

/** Os pinos de viagem de `sceneId` que o pino `pinId` da cena aberta pode escolher como par. */
export function pinTravelOptions(state: SceneState, liveMap: MapData, sceneId: string, pinId: string): TravelPinOption[] {
  return travelPinOptions(sceneId, state.activeSceneId, pinId, sceneLookup(state, liveMap))
}

/**
 * O que o host serve (`net/hostSession.ts`): a cena aberta pelo mapa vivo e as
 * de fundo que abriram, cada uma com o nome da lista. Sem aventura, o mapa
 * solto sozinho — e aí todo jogador vê a cena aberta, como sempre.
 *
 * `biblioteca` (os sistemas de RPG deste computador, `rpgStore`): só quem
 * serve tela de jogador passa — as pontes da sala e da Visão de jogador. Com
 * ela, o mundo leva a FICHA DE PERSONAGEM (`HostWorld.rpg`): o sistema da
 * aventura e os personagens dela.
 */
export function hostWorldOf(state: SceneState, liveMap: MapData): HostWorld
export function hostWorldOf(state: SceneState & RpgState, liveMap: MapData, biblioteca: readonly SistemaDeRpg[]): HostWorld
export function hostWorldOf(state: SceneState & Partial<RpgState>, liveMap: MapData, biblioteca?: readonly SistemaDeRpg[]): HostWorld {
  const mundo = mundoDasCenas(state, liveMap)
  // A sobrecarga com `biblioteca` exige `pasta`: aqui ela só falta quando a biblioteca também falta.
  const rpg: RpgState = { adventure: state.adventure, pasta: state.pasta ?? null }
  if (biblioteca === undefined || !temRpgNoMapa(rpg)) return mundo
  const sistemaId = sistemaAtivo(rpg)
  const sistema = sistemaId === undefined ? undefined : biblioteca.find((candidato) => candidato.id === sistemaId)
  // BATALHA F1: sem equipes, o mundo vai sem a chave (todo jogador é aliado, como antes).
  const equipes = equipesAtivas(rpg)
  const personagens = personagensAtivos(rpg)
  return { ...mundo, rpg: equipes.length === 0 ? { sistema: sistema ?? null, personagens } : { sistema: sistema ?? null, personagens, equipes } }
}

function mundoDasCenas(state: SceneState, liveMap: MapData): HostWorld {
  if (state.adventure === null || state.activeSceneId === null) return singleSceneWorld(liveMap)
  const background: HostScene[] = []
  let open: HostScene = { sceneId: state.activeSceneId, name: liveMap.name, map: liveMap }
  // A flag só entra quando ligada: cena de sempre continua o mesmo objeto de antes.
  const planOf = (on: boolean): { planKnownByAll?: boolean } => (on ? { planKnownByAll: true } : {})
  for (const entry of state.adventure.scenes) {
    const planKnownByAll = entry.planKnownByAll === true
    if (entry.id === state.activeSceneId) {
      open = { sceneId: entry.id, name: entry.name, ...publicNameOf(entry), map: liveMap, ...planOf(planKnownByAll) }
      continue
    }
    const slot = state.cache[entry.id]
    if (slot !== undefined && slot.status === 'ok') background.push({ sceneId: entry.id, name: entry.name, ...publicNameOf(entry), map: slot.map, ...planOf(planKnownByAll) })
  }
  // CABINE DE TRANSPORTE: aventura sem cabine serve o mundo de sempre, sem a chave.
  const cabines = state.adventure.cabines
  return cabines === undefined ? { open, background } : { open, background, cabines }
}

/** A cena aberta (mapa vivo) e as de fundo que abriram, cada uma com o id dela na aventura. */
export function cenasCarregadas(activeSceneId: string, live: MapData, cache: Record<string, SceneSlot>): CenaDaRotina[] {
  const fundo = Object.entries(cache).flatMap(([sceneId, slot]) => (slot.status === 'ok' ? [{ sceneId, map: slot.map }] : []))
  return [{ sceneId: activeSceneId, map: live }, ...fundo]
}

/*
 * A POPULAÇÃO (Cidade viva, parte 2, B2): as leituras que a aba População (B3) pede. Devolvem a mesma lista vazia
 * quando não há nada, para o seletor do zustand não ver mudança a cada leitura.
 */
const SEM_CIDADES: readonly Cidade[] = []
const SEM_ZONAS: readonly Zona[] = []

type EstadoComPopulacao = Pick<AdventureState, 'adventure'>

/** As cidades da campanha, na ordem em que nasceram. */
export function cidadesDaCampanha(state: EstadoComPopulacao): readonly Cidade[] {
  return state.adventure?.populacao?.cidades ?? SEM_CIDADES
}

/** Uma cidade pelo id; `undefined` = não existe. */
export function cidadeDaCampanha(state: EstadoComPopulacao, cidadeId: string): Cidade | undefined {
  return cidadesDaCampanha(state).find((c) => c.id === cidadeId)
}

/** As zonas de uma cidade, na ordem em que nasceram. */
export function zonasDaCidade(state: EstadoComPopulacao, cidadeId: string): readonly Zona[] {
  return cidadeDaCampanha(state, cidadeId)?.zonas ?? SEM_ZONAS
}

/** O "N com nome" da aba: quantos o grupo já consultou na cidade. */
export function quantosComNome(cidade: Pick<Cidade, 'consultados'>): number {
  return cidade.consultados.length
}

/** A sessão de agora (decisão 5); `null` = a campanha ainda não tem população. */
export function sessaoDaCampanha(state: EstadoComPopulacao): number | null {
  return state.adventure?.populacao?.sessao ?? null
}

/**
 * O desfazer da população que ainda vale: o da população que está na aventura (mesma referência do último passo).
 * Reabrir do disco, trocar de aventura ou subir a sessão deixam o de antes para trás.
 */
export function historicoQueVale(state: Pick<AdventureState, 'adventure' | 'historicoDaPopulacao'>): HistoricoDaPopulacao | null {
  const historico = state.historicoDaPopulacao
  if (historico === null || state.adventure === null) return null
  return historico.atual === (state.adventure.populacao ?? null) ? historico : null
}

export function podeDesfazerPopulacao(state: Pick<AdventureState, 'adventure' | 'historicoDaPopulacao'>): boolean {
  return (historicoQueVale(state)?.passado.length ?? 0) > 0
}

export function podeRefazerPopulacao(state: Pick<AdventureState, 'adventure' | 'historicoDaPopulacao'>): boolean {
  return (historicoQueVale(state)?.futuro.length ?? 0) > 0
}
