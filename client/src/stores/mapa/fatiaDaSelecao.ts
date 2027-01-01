/** Fatia da store do mapa: a câmera, a seleção, os grupos, apagar, duplicar, copiar, recortar e colar. */
import { selecaoComOsDeCima } from '../../regras/interior/oQueEstaEmCima'
import * as mapFactory from '../../lib/mapFactory'
import { areaSelectionBounds } from '../../lib/areaSelection'
import { groupItems, NO_GROUPS, ungroupItems } from '../../lib/itemGroups'
import { useToastStore } from '../toastStore'
import { separarOsTravados, type OQueSai } from '../../lib/edicaoEmMassa/mudarVarios'
import { EMPTY_SELECTION, selectionOfItem, selectionToAreaSelection, isSelectionEmpty, selectionFromItems, toggleSelectionItem, type SelectionSet } from '../../lib/selectionModel'
import { type MapStoreState } from './estado'
import { type ContextoDaStore } from './contexto'
import { ehGenteDoBairro } from '../../regras/populacao/rua/doBairro'
import { avisarDaGenteDoBairro, avisarDoSegredo, avisarDosTravados, semOsItens } from './apagar'
import { seguraPorGenteDentro } from './genteDentroDoVeiculo'
import { seguradoPeloTrem } from './tremNaLinha'
import { oQueAMesaViu } from './oQueAMesaViu'
import { barradoPeloGesto } from './gesto'
import { GROUP_CREATED_TEXT, GROUP_NEEDS_TWO_TEXT, GROUP_UNDONE_TEXT, PORTA_TIRADA_TEXT, UNGROUP_NOTHING_TEXT } from './textos'
import { SEM_ESCOLHA, selecaoNoPainel, conjuntoDoShift, selectionBounds } from './selecao'
import { addClonedEntity, comACurvaInteira, comODentroDaSala, comoNuncaPuxado, snapOffsetToGrid, cloneSelectionInto } from './copias'

export function criarFatiaDaSelecao(ctx: ContextoDaStore) {
  const { set, get, withHistory, avisarOQueFicouDeFora, gravarGrupos, encerrarDigitacao } = ctx
  /**
   * Tira os itens num passo só do Ctrl+Z (1 entrada pro Delete todo, não N) e limpa a seleção. O travado que ficou também
   * sai da seleção: sozinho nela, o Delete seguinte o levaria.
   */
  const apagarItens = (itens: SelectionSet): void => {
    // Só a gente do bairro: nada sai, então o gesto não vira um passo vazio do desfazer, e ela segue escolhida.
    if (itens.length > 0 && itens.every((item) => item.kind === 'gente' && ehGenteDoBairro(item))) {
      avisarDaGenteDoBairro()
      return
    }
    const antes = get().map
    const viu = oQueAMesaViu(antes)
    withHistory((map) => semOsItens(map, itens, viu))
    avisarDoSegredo(antes, get().map, viu)
    // O pino e a zona abertos no painel que saíram com o conjunto fecham.
    const { selectedPinId, selectedConcealZoneId } = get()
    const saiuOPino = selectedPinId !== null && itens.some((item) => item.kind === 'pin' && item.id === selectedPinId)
    const saiuAZona = selectedConcealZoneId !== null && itens.some((item) => item.kind === 'zone' && item.id === selectedConcealZoneId)
    set({ selection: EMPTY_SELECTION, ...(saiuOPino ? { selectedPinId: null } : {}), ...(saiuAZona ? { selectedConcealZoneId: null } : {}) })
  }
  /** O que está solto em cima dos móveis sai junto (22/12/2026, item 15): sozinho, ficaria no ar. */
  const tirarDoMapa = ({ apagar, comOsDeCima }: OQueSai): void => {
    // A PORTA SOZINHA sai e a parede fica inteira, um pedaço só (`tirarPorta`),
    // num passo de Ctrl+Z — apagar o pedaço deixava um buraco.
    const porta = mapFactory.portaSozinhaNaSelecao(get().map, apagar)
    if (porta === null) {
      apagarItens(comOsDeCima)
      return
    }
    withHistory((map) => mapFactory.tirarPorta(map, porta.id))
    set({ selection: EMPTY_SELECTION })
    // Daqui, e não de quem chama: Delete, Backspace e o botão "Tirar porta" passam todos por aqui.
    useToastStore.getState().push('info', PORTA_TIRADA_TEXT)
  }
  return {
    setCamera: (camera) => set({ camera }),
    // Selecionar algo no mapa fecha a zona oculta do painel; limpar a seleção não.
    // O pino ou a zona sozinhos abrem no painel deles (`selecaoNoPainel`).
    setSelection: (selection) => {
      // Outro alvo selecionado: a próxima letra já é outra edição, outro passo.
      encerrarDigitacao()
      set(selecaoNoPainel(selection))
    },
    alternarNaSelecao: (item) => {
      encerrarDigitacao()
      const depois = toggleSelectionItem(conjuntoDoShift(get()), item)
      // Saiu o último (o pino ou a zona abertos inclusive): nada fica aberto.
      set(isSelectionEmpty(depois) ? SEM_ESCOLHA : selecaoNoPainel(depois))
    },
    somarNaSelecao: (itens) => {
      encerrarDigitacao()
      set(selecaoNoPainel(selectionFromItems([...conjuntoDoShift(get()), ...itens])))
    },
    itemGroups: {},
    groupSelected: () => {
      // O grupo mora no mapa e ocupa um passo do desfazer: no meio do arrasto, o passo cairia por baixo dele.
      if (barradoPeloGesto()) return false
      const { map, selection, itemGroups } = get()
      const antes = itemGroups[map.id] ?? NO_GROUPS
      const depois = groupItems(antes, selection, `grupo_${crypto.randomUUID()}`)
      // Os avisos não dizem "N itens": o painel já conta, e repetir a contagem
      // num aviso que fica 4 s na tela a faria sobreviver à seleção que descreve.
      if (depois === antes) {
        useToastStore.getState().push('info', GROUP_NEEDS_TWO_TEXT)
        return false
      }
      gravarGrupos(map.id, depois)
      useToastStore.getState().push('info', GROUP_CREATED_TEXT)
      return true
    },
    ungroupSelected: () => {
      if (barradoPeloGesto()) return false
      const { map, selection, itemGroups } = get()
      const antes = itemGroups[map.id] ?? NO_GROUPS
      const depois = ungroupItems(antes, selection)
      if (depois === antes) {
        useToastStore.getState().push('info', UNGROUP_NOTHING_TEXT)
        return false
      }
      gravarGrupos(map.id, depois)
      useToastStore.getState().push('info', GROUP_UNDONE_TEXT)
      return true
    },
    removeSelected: () => {
      const { selection } = get()
      if (isSelectionEmpty(selection) || barradoPeloGesto()) return
      const sai = separarOsTravados(get().map, selection)
      if (seguradoPeloTrem(get().map, sai.comOsDeCima)) return
      // Jogador dentro do veículo: a pergunta antes, e o "Tirar todos aqui" volta a este mesmo Delete.
      if (seguraPorGenteDentro(get().map, sai.comOsDeCima, () => get().removeSelected())) return
      avisarDosTravados(sai.ficam)
      // Só travados: nada sai, e a seleção fica para o cadeado do painel os soltar.
      if (!isSelectionEmpty(sai.apagar)) tirarDoMapa(sai)
    },
    duplicateSelected: () => {
      const { map, selection } = get()
      if (isSelectionEmpty(selection) || barradoPeloGesto()) return
      // Com Sala na seleção, a cópia nasce ao lado (largura do conjunto + 1
      // célula), sem cobrir o original nem sobrepor os nomes.
      const hasRoom = selection.some((item) => item.kind === 'region' && map.regions.find((r) => r.id === item.id)?.room !== undefined)
      const bounds = hasRoom ? areaSelectionBounds(map, selectionToAreaSelection(selection)) : null
      const offset = bounds ? { dx: bounds.maxX - bounds.minX + map.grid, dy: 0 } : { dx: map.grid, dy: map.grid }
      // A mesa leva a cópia do que está em cima dela. A seleção nova fica só no que o mestre escolheu: a mesa sozinha abre
      // o painel dela, e o que está em cima anda junto do mesmo jeito.
      const comDeCima = selecaoComOsDeCima(map, selection)
      const lote = cloneSelectionInto(map, map, comDeCima, offset, false, get().pisoAtivo)
      avisarOQueFicouDeFora(lote)
      // Nenhum item entrou (não existia mais no mapa, ou a camada e o teto
      // seguraram tudo): sem passo vazio no desfazer, e a seleção antiga fica.
      if (lote.items.length === 0) return
      withHistory(() => lote.map)
      set(selecaoNoPainel(lote.items.length === comDeCima.length ? lote.items.slice(0, selection.length) : lote.items))
    },
    clipboard: null,
    copySelected: () => {
      const { map, selection } = get()
      const bounds = selectionBounds(map, selection)
      if (bounds === null) return false
      const center = { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 }
      set({ clipboard: { source: map, items: selecaoComOsDeCima(map, selection), center, cut: false } })
      return true
    },
    cutSelected: () => {
      if (barradoPeloGesto()) return false
      // Como no Delete: o travado fica, e não vai na área de transferência (colado, sairia em dobro).
      const sai = separarOsTravados(get().map, get().selection)
      const { apagar, comOsDeCima } = sai
      if (seguradoPeloTrem(get().map, comOsDeCima) || seguraPorGenteDentro(get().map, comOsDeCima, () => void get().cutSelected())) return false
      avisarDosTravados(sai.ficam)
      if (isSelectionEmpty(apagar)) return false
      if (sai.ficam > 0) set({ selection: apagar })
      if (!get().copySelected()) return false
      const { clipboard, map } = get()
      if (clipboard !== null) set({ clipboard: { ...clipboard, items: comOsDeCima, cut: true } })
      // A TOCHA PRESA sai com a ficha recortada: apagar a ficha só solta a luz (`removeToken`), e a colada traz a dela
      // (`comTochasDoLote`), então sobrava uma acesa no lugar antigo.
      const recortadas = new Set(apagar.flatMap((item) => (item.kind === 'token' ? [item.id] : [])))
      const tochas = map.lights.filter((luz) => luz.attachedTokenId !== undefined && recortadas.has(luz.attachedTokenId))
      // A tocha travada também: ela segue a ficha, e já está na cópia. A porta sozinha segue pelo caminho dela.
      if (tochas.length > 0) apagarItens(selectionFromItems([...comOsDeCima, ...tochas.map(({ id }) => ({ kind: 'light' as const, id }))]))
      else tirarDoMapa(sai)
      return true
    },
    pasteClipboardAt: (point) => {
      const { clipboard, map } = get()
      if (clipboard === null || barradoPeloGesto()) return false
      const offset = {
        dx: snapOffsetToGrid(point.x - clipboard.center.x, map.grid),
        dy: snapOffsetToGrid(point.y - clipboard.center.y, map.grid),
      }
      const result = cloneSelectionInto(map, clipboard.source, clipboard.items, offset, clipboard.cut, get().pisoAtivo)
      // Camada travada ou oculta, cena cheia de carimbos, escada que perdeu a ligação: o mestre ouve.
      avisarOQueFicouDeFora(result)
      if (result.items.length === 0) return false
      withHistory(() => result.map)
      // Depois da primeira colagem, o que foi recortado já voltou: as próximas são cópias.
      // Um pino ou uma zona colados sozinhos abrem no painel deles (`selecaoNoPainel`).
      set({ ...selecaoNoPainel(result.items), ...(clipboard.cut ? { clipboard: { ...clipboard, cut: false } } : {}) })
      return true
    },
    insertClonedEntityLive: (cloned, sourceRegionId) => set((state) => {
      const comACopia = addClonedEntity(state.map, comoNuncaPuxado(cloned))
      const map = cloned.kind === 'region' && sourceRegionId !== undefined
        ? comODentroDaSala(comACopia, state.map, sourceRegionId, cloned.entity.id, { dx: 0, dy: 0 })
        : cloned.kind === 'wall' && sourceRegionId !== undefined
          ? comACurvaInteira(comACopia, state.map, sourceRegionId, cloned.entity.id, { dx: 0, dy: 0 })
          : comACopia
      return { map, selection: selectionOfItem({ kind: cloned.kind, id: cloned.entity.id }) }
    }),
  } satisfies Partial<MapStoreState>
}
