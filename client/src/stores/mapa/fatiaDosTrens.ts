/** Fatia da store do mapa: os trens e as estações (28/12/2026). Cada ação é um Ctrl+Z; o trem andando não passa por aqui (`stores/trensStore.ts`). */
import { comEstacoes } from '../../lib/estacoesNosTrilhos'
import { comTrens } from '../../lib/trensNosTrilhos'
import { comVagao, podeMover, podeTirar } from '../../regras/ferrovia/fila'
import { TETO_DE_ESTACOES } from '../../regras/ferrovia/estacao'
import { TETO_DE_TRENS, TETO_DE_VAGOES } from '../../regras/ferrovia/trem'
import type { MapData } from '../../types/map'
import type { Estacao } from '../../types/mapa/estacoes'
import type { Trem, Vagao } from '../../types/mapa/trens'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'
import { seguraPorGenteNoTrem } from './genteNoTrem'

export interface AcoesDosTrens {
  /** Falso = a cena já tem o tanto de trens que cabe, ou a camada está travada. */
  porTrem: (trem: Trem) => boolean
  /** `juntar`: as letras do nome e o arrasto de uma régua são um Ctrl+Z só. */
  mudarTrem: (id: string, trocar: (trem: Trem) => Trem, juntar?: string) => void
  /** No fim; no metrô, antes da ponta de trás. */
  porVagao: (idDoTrem: string, vagao: Vagao) => void
  mudarVagao: (idDoTrem: string, idDoVagao: string, trocar: (vagao: Vagao) => Vagao, juntar?: string) => void
  /** A locomotiva e as pontas do metrô não saem: sem elas não há trem. */
  tirarVagao: (idDoTrem: string, idDoVagao: string) => void
  /** Uma posição para a frente (-1) ou para trás (1); a locomotiva e as pontas do metrô ficam onde estão. */
  moverVagao: (idDoTrem: string, idDoVagao: string, para: -1 | 1) => void
  /** Falso = há jogador no mapa de dentro dele (o aviso oferece tirá-los), ou a camada está travada. */
  apagarTrem: (id: string) => boolean
  /** O trem arrastado, com quem vai nele, num passo só (`stores/arrastarOTrem.ts`). Falso = a camada está travada. */
  mudarTrens: (transformar: (map: MapData) => MapData) => boolean
  /** Falso = a cena já tem o tanto de estações que cabe, ou a camada está travada. */
  porEstacao: (estacao: Estacao) => boolean
  mudarEstacao: (id: string, trocar: (estacao: Estacao) => Estacao, juntar?: string) => void
  apagarEstacao: (id: string) => void
}

export function criarFatiaDosTrens(ctx: ContextoDaStore) {
  const { get, withHistory, terrenoBarrado } = ctx
  const mudar = (id: string, trocar: (trem: Trem) => Trem, juntar?: string): void => {
    const trem = get().map.trens?.find((t) => t.id === id)
    if (trem === undefined || trocar(trem) === trem || terrenoBarrado()) return
    withHistory((m) => comTrens(m, (m.trens ?? []).map((t) => (t.id === id ? trocar(t) : t))), juntar === undefined ? undefined : `trem-${id}-${juntar}`)
  }
  return {
    porTrem: (trem) => {
      if ((get().map.trens ?? []).length >= TETO_DE_TRENS || terrenoBarrado()) return false
      withHistory((m) => comTrens(m, [...(m.trens ?? []), trem]))
      return true
    },
    mudarTrem: mudar,
    porVagao: (id, vagao) => mudar(id, (t) => (t.vagoes.length >= TETO_DE_VAGOES ? t : { ...t, vagoes: comVagao(t.vagoes, vagao) })),
    mudarVagao: (id, idDoVagao, trocar, juntar) =>
      mudar(id, (t) => (t.vagoes.some((v) => v.id === idDoVagao && trocar(v) !== v) ? { ...t, vagoes: t.vagoes.map((v) => (v.id === idDoVagao ? trocar(v) : v)) } : t), juntar === undefined ? undefined : `${idDoVagao}-${juntar}`),
    tirarVagao: (id, idDoVagao) => mudar(id, (t) => (!podeTirar(t.vagoes, t.vagoes.findIndex((v) => v.id === idDoVagao)) ? t : { ...t, vagoes: t.vagoes.filter((v) => v.id !== idDoVagao) })),
    moverVagao: (id, idDoVagao, para) =>
      mudar(id, (t) => {
        const daqui = t.vagoes.findIndex((v) => v.id === idDoVagao)
        if (!podeMover(t.vagoes, daqui, para)) return t
        const vagoes = [...t.vagoes]
        vagoes.splice(daqui + para, 0, ...vagoes.splice(daqui, 1))
        return { ...t, vagoes }
      }),
    apagarTrem: (id) => {
      const trem = get().map.trens?.find((t) => t.id === id)
      if (trem === undefined || terrenoBarrado() || seguraPorGenteNoTrem([trem])) return false
      withHistory((m) => comTrens(m, (m.trens ?? []).filter((t) => t.id !== id)))
      return true
    },
    mudarTrens: (transformar) => {
      if (terrenoBarrado()) return false
      withHistory(transformar)
      return true
    },
    porEstacao: (estacao) => {
      if ((get().map.estacoes ?? []).length >= TETO_DE_ESTACOES || terrenoBarrado()) return false
      withHistory((m) => comEstacoes(m, [...(m.estacoes ?? []), estacao]))
      return true
    },
    mudarEstacao: (id, trocar, juntar) => {
      const estacao = get().map.estacoes?.find((e) => e.id === id)
      if (estacao === undefined || trocar(estacao) === estacao || terrenoBarrado()) return
      withHistory((m) => comEstacoes(m, (m.estacoes ?? []).map((e) => (e.id === id ? trocar(e) : e))), juntar === undefined ? undefined : `estacao-${id}-${juntar}`)
    },
    apagarEstacao: (id) => {
      if (get().map.estacoes?.some((e) => e.id === id) !== true || terrenoBarrado()) return
      withHistory((m) => comEstacoes(m, (m.estacoes ?? []).filter((e) => e.id !== id)))
    },
  } satisfies Partial<MapStoreState>
}
