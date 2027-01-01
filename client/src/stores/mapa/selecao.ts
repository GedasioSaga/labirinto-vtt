/** A SELEÇÃO da store do mapa: a camada do item, o que sobra depois do desfazer, a escolha do painel, o Shift e o retângulo do conjunto. */
import type { MapData } from '../../types/map'
import type { Selection } from '../../types/tools'
import { areaSelectionBounds, type AreaBounds } from '../../lib/areaSelection'
import { gestoNoPino } from '../../lib/camadas/trava'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import type { ItemPorTipo, TipoDeObjeto } from '../../lib/camadas/padrao'
import type { CamadaId } from '../../types/map'
import { CAMADA_DO_ABISMO } from '../../lib/abismo'
import { CAMADA_DOS_TRILHOS } from '../../lib/trilhosNaSelecao'
import { CAMADA_DO_QUE_ESTA_NO_CHAO } from '../../lib/noChaoDaSelecao'
import { existeNoMapa } from '../../lib/tiposDoEditor'
import { CAMADA_DA_AGUA, CAMADA_DO_BARRANCO } from '../../lib/terrenoNaSelecao'
import { isStairPin } from '../../lib/stairTravel'
import { carimboPorId } from '../../lib/carimbos'
import { EMPTY_SELECTION, selectionToAreaSelection, selectionFromItems, type SelectionSet, type SelectionItem } from '../../lib/selectionModel'
import { type MapStoreState } from './estado'

/**
 * A camada (a que guarda olho e cadeado: `camadaQueManda`) da entidade
 * selecionada, pelo ponto único (`lib/camadas/consulta.ts`): a escolhida do
 * item ou a padrão do tipo, com Chão respondendo por Salas no mapa de antes.
 * `null` quando o tipo não mora em camada ou a entidade sumiu. Usada pelo
 * olho e pelo cadeado para tirar da seleção o que deixou de ser mexível.
 */
export function camadaDaSelecao(map: MapData, selection: Selection): CamadaId | null {
  const camadas = contextoDeCamadas(map)
  const daCamada = <K extends TipoDeObjeto>(tipo: K, item: ItemPorTipo[K] | undefined): CamadaId | null =>
    item === undefined ? null : camadas.camadaQueManda(camadas.camadaDe(tipo, item))
  switch (selection.kind) {
    case 'wall':
      return daCamada('parede', map.walls.find((w) => w.id === selection.id))
    case 'region':
      return daCamada('regiao', map.regions.find((r) => r.id === selection.id))
    case 'light':
      return daCamada('luz', map.lights.find((l) => l.id === selection.id))
    case 'token':
      return daCamada('ficha', map.tokens.find((t) => t.id === selection.id))
    case 'prop':
      return daCamada('objeto', map.props.find((p) => p.id === selection.id))
    case 'stair':
      return daCamada('escada', map.stairs.find((s) => s.id === selection.id))
    case 'drawing':
      return daCamada('desenho', map.drawings.find((d) => d.id === selection.id))
    case 'floor':
      return daCamada('peca', map.floor.find((p) => p.id === selection.id))
    case 'carimbo':
      // Pelo índice: depois do Ctrl+Z de um laço de milhares, um `find` por item pesaria.
      return daCamada('carimbo', carimboPorId(map.carimbos, selection.id))
    // Fase 4: a água mora em Chão e o risco do Barranco em Terreno (sem camada por item).
    case 'pin':
      return daCamada('pino', map.pins.find((p) => p.id === selection.id))
    case 'agua':
      return (map.aguas ?? []).some((a) => a.id === selection.id) ? camadas.camadaQueManda(CAMADA_DA_AGUA) : null
    case 'barranco':
      return (map.barranco?.riscos ?? []).some((r) => r.id === selection.id) ? camadas.camadaQueManda(CAMADA_DO_BARRANCO) : null
    case 'abismo':
      return (map.abismos ?? []).some((a) => a.id === selection.id) ? camadas.camadaQueManda(CAMADA_DO_ABISMO) : null
    case 'trilho':
      return (map.trilhos ?? []).some((t) => t.id === selection.id) ? camadas.camadaQueManda(CAMADA_DOS_TRILHOS) : null
    case 'poca':
    case 'plataforma':
    case 'gente':
      return existeNoMapa(map, selection.kind, selection.id) ? camadas.camadaQueManda(CAMADA_DO_QUE_ESTA_NO_CHAO) : null
    default:
      return null
  }
}

/**
 * O item da seleção ainda está no mapa e o mestre pode mexer nele? A zona
 * oculta (Fase 4) não mora em camada: vale existir. O resto, pela camada.
 */
export function itemDaSelecaoFica(map: MapData, item: Selection, sai: (camada: CamadaId) => boolean): boolean {
  if (item.kind === 'zone') return map.concealZones.some((zona) => zona.id === item.id)
  const camada = camadaDaSelecao(map, item)
  return camada !== null && !sai(camada)
}

/**
 * Caça de 12/11/2026 (E4): depois de Ctrl+Z ou Ctrl+Y o painel só mostra o
 * que existe no mapa NOVO e pode ser mexido. Sai da seleção o item que sumiu
 * ou cuja camada ficou oculta ou travada; o pino e a zona abertos que sumiram
 * fecham. O item que continua (o Ctrl+Z de um MOVIMENTO) fica selecionado.
 * Devolve só o que muda, para entrar no mesmo `set` da troca de mapa.
 */
export function selecaoDepoisDoHistorico(
  map: MapData,
  state: Pick<MapStoreState, 'selection' | 'selectedPinId' | 'selectedConcealZoneId'>,
): Partial<Pick<MapStoreState, 'selection' | 'selectedPinId' | 'selectedConcealZoneId'>> {
  const camadas = contextoDeCamadas(map)
  const selection = state.selection.filter((item) => itemDaSelecaoFica(map, item, (camada) => !camadas.mestreVe(camada) || camadas.travada(camada)))
  const patch: Partial<Pick<MapStoreState, 'selection' | 'selectedPinId' | 'selectedConcealZoneId'>> = {}
  if (state.selectedPinId !== null && !map.pins.some((pin) => pin.id === state.selectedPinId)) patch.selectedPinId = null
  if (state.selectedConcealZoneId !== null && !map.concealZones.some((zone) => zone.id === state.selectedConcealZoneId)) patch.selectedConcealZoneId = null
  if (selection.length !== state.selection.length) {
    patch.selection = selection.length === 0 ? EMPTY_SELECTION : selection
    // O conjunto que encolheu até sobrar um pino ou uma zona abre no painel deles.
    if (selection.length === 1) Object.assign(patch, selecaoNoPainel(selection))
  }
  return patch
}

/** O que sobra da seleção depois do olho ou do cadeado: sai o item cuja camada, no mapa NOVO, o mestre não vê ou travou. */
export function selecaoQueSobra(map: MapData, selection: SelectionSet, sai: (camada: CamadaId) => boolean): SelectionSet {
  return selection.filter((item) => {
    const camada = camadaDaSelecao(map, item)
    return camada === null || !sai(camada)
  })
}

/**
 * A ESCOLHA DO PAINEL: os três campos que dizem o que o painel mostra. São um
 * estado só com três gavetas exclusivas entre si — o conjunto (`selection`),
 * o pino aberto (`selectedPinId`) ou a zona oculta aberta
 * (`selectedConcealZoneId`) —, e quem os escreve passa por `escolhaNoPainel`
 * (abrir um fecha os outros) ou por `SEM_ESCOLHA` (fechar tudo). As escolhas
 * das ferramentas de terreno (risco do Barranco, água, abismo) moram nas
 * ferramentas; `pixi/escolhaDoEditor.ts` lê as seis de uma vez.
 */
export type CamposDaSelecao = Pick<MapStoreState, 'selection' | 'selectedPinId' | 'selectedConcealZoneId'>

/** Nada escolhido: o conjunto vazio, e o pino e a zona fechados. */
export const SEM_ESCOLHA: Readonly<CamposDaSelecao> = { selection: EMPTY_SELECTION, selectedPinId: null, selectedConcealZoneId: null }

/** O que abre no painel: um conjunto (o vazio inclusive), um pino ou uma zona oculta. */
export type EscolhaNoPainel = { kind: 'conjunto'; itens: SelectionSet } | { kind: 'pino'; id: string } | { kind: 'zona'; id: string }

/** A regra única da escolha do painel: abrir uma gaveta fecha as outras duas. */
export function escolhaNoPainel(escolha: EscolhaNoPainel): CamposDaSelecao {
  switch (escolha.kind) {
    case 'pino':
      return { selection: EMPTY_SELECTION, selectedPinId: escolha.id, selectedConcealZoneId: null }
    case 'zona':
      return { selection: EMPTY_SELECTION, selectedPinId: null, selectedConcealZoneId: escolha.id }
    case 'conjunto':
      return { selection: escolha.itens, selectedPinId: null, selectedConcealZoneId: null }
  }
}

/**
 * FASE 4, UMA SELEÇÃO SÓ: o pino ou a zona oculta SOZINHOS no conjunto abrem
 * no painel deles (a cabeça com o ícone e o nome próprios, a ficha do pino ou
 * da zona), como no clique simples; o conjunto fica vazio. Com outro item
 * junto, ficam no conjunto e o que estava aberto fecha. Conjunto vazio só
 * limpa a seleção: o pino e a zona abertos continuam (fechar é do chamador).
 */
export function selecaoNoPainel(selection: SelectionSet): Partial<CamposDaSelecao> {
  if (selection.length === 0) return { selection }
  const sozinho = selection.length === 1 ? selection[0] : undefined
  if (sozinho?.kind === 'pin') return escolhaNoPainel({ kind: 'pino', id: sozinho.id })
  if (sozinho?.kind === 'zone') return escolhaNoPainel({ kind: 'zona', id: sozinho.id })
  return escolhaNoPainel({ kind: 'conjunto', itens: selection })
}

/**
 * O conjunto que o Shift soma: a seleção comum MAIS o pino e a zona abertos no
 * painel (um pino sozinho mora lá, e o Shift seguinte o leva junto). Ficam de
 * fora o pino da escada (anda com a escada) e o de camada travada, as mesmas
 * barreiras do Shift+clique no próprio pino.
 */
export function conjuntoDoShift(state: CamposDaSelecao & Pick<MapStoreState, 'map'>): SelectionSet {
  const abertos: SelectionItem[] = []
  const pino = state.selectedPinId === null ? undefined : state.map.pins.find((p) => p.id === state.selectedPinId)
  if (pino !== undefined && !isStairPin(pino) && gestoNoPino(state.map, pino).tipo !== 'barrado') abertos.push({ kind: 'pin', id: pino.id })
  const zonaId = state.selectedConcealZoneId
  if (zonaId !== null && state.map.concealZones.some((zona) => zona.id === zonaId)) abertos.push({ kind: 'zone', id: zonaId })
  return abertos.length === 0 ? state.selection : selectionFromItems([...abertos, ...state.selection])
}

/** Salas movidas por uma seleção: as selecionadas e as donas das paredes selecionadas. */
export function movedRoomIds(map: MapData, selection: readonly SelectionItem[]): string[] {
  const ids = new Set<string>()
  for (const item of selection) {
    if (item.kind === 'region') ids.add(item.id)
    if (item.kind === 'wall') {
      const regionId = map.walls.find((w) => w.id === item.id)?.regionId
      if (regionId !== undefined) ids.add(regionId)
    }
  }
  return [...ids]
}

/** Retângulo que envolve os itens da seleção, a peça de chão inclusive: todos
 *  os tipos passam por `areaSelectionBounds`, pela tabela (`lib/tiposDoEditor.ts`). */
export function selectionBounds(map: MapData, selection: SelectionSet): AreaBounds | null {
  return areaSelectionBounds(map, selectionToAreaSelection(selection))
}


