import type { ComponentProps } from 'react'
import type { PropertiesPanel } from '../components/PropertiesPanel'
import { itemParaDar } from '../lib/acervoDeItens'
import { alvosDoAcervo, darDoAcervo } from '../lib/party'
import type { Personagem } from '../lib/personagem'
import type { AppliedItems } from '../net/hostSession'
import { useAcervoDeItensStore } from '../stores/acervoDeItensStore'
import { useAcervoDePuzzlesStore } from '../stores/acervoDePuzzlesStore'
import type { hostWorldOf } from '../stores/adventureStore'
import { useToastStore } from '../stores/toastStore'
import type { useTokenLibraryStore } from '../stores/tokenLibraryStore'
import type { AcoesDoAcervo } from './acervoNoEditor'

type PropsDoPainel = ComponentProps<typeof PropertiesPanel>
type EstadoDoAcervoDeTokens = ReturnType<typeof useTokenLibraryStore.getState>

/** As props do acervo de tokens e do acervo de itens no painel de propriedades. */
export type PropsDoAcervoNoPainel = Pick<PropsDoPainel, 'tokenLibrary' | 'acervoDeItens' | 'acervoDePuzzles'>

/** O que as estantes leem do App: o que o acervo de tokens leu do disco, as ações do acervo e o mundo da mesa. */
export interface ContextoDoAcervoNoPainel {
  acervoItens: EstadoDoAcervoDeTokens['itens']
  acervoPastas: EstadoDoAcervoDeTokens['pastas']
  acervoAviso: EstadoDoAcervoDeTokens['aviso']
  acervoPodeOrganizar: EstadoDoAcervoDeTokens['podeOrganizar']
  fichasDoAcervo: NonNullable<PropsDoPainel['tokenLibrary']>['fichas']
  /** O que nasce do Acervo deixa o Acervo aberto para pôr o próximo (`useFichaAFrente`). */
  marcarSelecaoDoAcervo: () => void
  acervo: AcoesDoAcervo
  roomPanelWorld: () => ReturnType<typeof hostWorldOf>
  personagensEmUso: readonly Personagem[]
  aplicarItensDoMestre: (change: AppliedItems) => boolean
}

export function propsDoAcervoNoPainel(ctx: ContextoDoAcervoNoPainel): PropsDoAcervoNoPainel {
  const { acervoItens, acervoPastas, acervoAviso, acervoPodeOrganizar, fichasDoAcervo, marcarSelecaoDoAcervo, acervo } = ctx
  const { roomPanelWorld, personagensEmUso, aplicarItensDoMestre } = ctx
  const { handlePlaceFromLibrary, handleDropFromLibrary, handleSoltarItemNoMapa, handlePorItemNoCentro, handlePorPecasNoMapa } = acervo
  const { handleDeleteFromLibrary, handleCriarPasta, handleMoverNoAcervo, handleRecolherPasta, handleCriarSubpasta, handleApagarPasta } = acervo
  // O mesmo item se dá e se põe igual nas duas abas, Itens e Puzzles.
  const doItem: Pick<NonNullable<PropsDoPainel['acervoDePuzzles']>, 'alvos' | 'onDar' | 'onErro' | 'onSoltarNoMapa' | 'onPorNoCentro'> = {
    alvos: alvosDoAcervo(roomPanelWorld(), personagensEmUso),
    onDar: (item, alvo, quantidade) => {
      const change = darDoAcervo(roomPanelWorld(), alvo, itemParaDar(item, useAcervoDeItensStore.getState().itens), quantidade, crypto.randomUUID())
      return change !== null && aplicarItensDoMestre(change)
    },
    onErro: (mensagem) => useToastStore.getState().push('error', mensagem),
    onSoltarNoMapa: (item, clientX, clientY, comoPino) => {
      marcarSelecaoDoAcervo()
      return handleSoltarItemNoMapa(item, clientX, clientY, comoPino)
    },
    onPorNoCentro: (item) => {
      marcarSelecaoDoAcervo()
      handlePorItemNoCentro(item)
    },
  }
  return {
    tokenLibrary: {
      itens: acervoItens,
      pastas: acervoPastas,
      aviso: acervoAviso,
      podeOrganizar: acervoPodeOrganizar,
      onPlace: (item) => {
        marcarSelecaoDoAcervo()
        void handlePlaceFromLibrary(item)
      },
      onDropOnMap: (item, clientX, clientY) => {
        marcarSelecaoDoAcervo()
        return handleDropFromLibrary(item, clientX, clientY)
      },
      onDelete: (item) => void handleDeleteFromLibrary(item),
      onCriarPasta: (nome) => void handleCriarPasta(nome),
      onMover: (item, pasta) => void handleMoverNoAcervo(item, pasta),
      onRecolherPasta: (pasta, recolhida) => void handleRecolherPasta(pasta, recolhida),
      onApagarPasta: (pasta) => void handleApagarPasta(pasta),
      onCriarSubpasta: (nome, dentroDe) => void handleCriarSubpasta(nome, dentroDe),
      fichas: fichasDoAcervo,
    },
    acervoDeItens: {
      ...doItem,
      onIrParaPuzzles: useAcervoDePuzzlesStore.getState().irParaPuzzles,
    },
    acervoDePuzzles: {
      ...doItem,
      fichas: personagensEmUso,
      onPorPecas: (pecas, escondidas) => {
        marcarSelecaoDoAcervo()
        return handlePorPecasNoMapa(pecas, escondidas)
      },
    },
  }
}
