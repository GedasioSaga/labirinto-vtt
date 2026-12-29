/**
 * Fatia da store da aventura: as CENAS DE FUNDO — a mudança que entra numa
 * cena que não está aberta (`updateBackgroundScene`, a do jogador da sala),
 * fora do desfazer da cena aberta, e o que vale para várias cenas de uma vez
 * (Fora do Chão em todas, o tamanho ao entrar).
 */
import { comEstacoesNosTrilhos } from '../../lib/estacoesNosTrilhos'
import * as mapFactory from '../../lib/mapFactory'
import { cenaTemChao } from '../../lib/offFloor'
import { comTamanhoAoEntrar } from '../../lib/tamanhoAoEntrar'
import { comTrensNosTrilhos } from '../../lib/trensNosTrilhos'
import { comOsAcertosDoPasso } from '../mapa/acertosDoPasso'
import { pushPast, useMapStore } from '../mapStore'
import { useToastStore } from '../toastStore'
import { aoMudarNoFundo } from './daLeitura'
import { cenasDeFundoComChao, quantasCenasComChao } from './seletores'
import type { MapData } from '../../types/map'
import type { AdventureState } from './estado'
import type { ContextoDaAventura } from './contexto'

/**
 * O contexto da fatia das cenas de fundo: o da store mais duas funções que
 * moram em `adventureStore.ts` e leem a store pronta (MOCHILA NA FICHA e o
 * tamanho ao entrar).
 */
export interface ContextoDasCenasDeFundo extends ContextoDaAventura {
  /** A cena de fundo `sceneId` mudou desde `before`: liga, desliga ou separa os bonecos das fichas nela. */
  syncBonecosNaCenaDeFundo: (sceneId: string, before: MapData) => void
  /** Toda ficha de `sceneId` no padrão da cena, num passo do Ctrl+Z dela; devolve quantas mudaram. */
  aplicarTamanhoNaCena: (sceneId: string) => number
}

export function criarFatiaDasCenasDeFundo(ctx: ContextoDasCenasDeFundo) {
  const { set, get, syncBonecosNaCenaDeFundo, aplicarTamanhoNaCena } = ctx
  return {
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

    passoNaCenaDeFundo: (sceneId, updater) => {
      const { cache, dirty } = get()
      const slot = cache[sceneId]
      if (slot === undefined || slot.status !== 'ok') return get().updateBackgroundScene(sceneId, updater)
      const mudado = updater(slot.map)
      if (mudado === slot.map) return
      // Os mesmos acertos da cena aberta: lá as estações e os trens passam pelo `set` da store do mapa.
      const map = comEstacoesNosTrilhos(slot.map, comTrensNosTrilhos(slot.map, comOsAcertosDoPasso(slot.map, mudado)))
      set({ cache: { ...cache, [sceneId]: { ...slot, map, past: pushPast(slot.past, slot.map), future: [] } }, dirty: { ...dirty, [sceneId]: true } })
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
      set({ cache: { ...cache, [sceneId]: { ...slot, map, past, future } }, dirty: { ...dirty, [sceneId]: true }, daLeitura: aoMudarNoFundo(get(), sceneId, slot.map, map) })
      // MOCHILA NA FICHA (C1): o jogador da sala ligou a ficha dele ("Criar minha ficha") nesta cena de fundo.
      syncBonecosNaCenaDeFundo(sceneId, slot.map)
    },
  } satisfies Partial<AdventureState>
}
