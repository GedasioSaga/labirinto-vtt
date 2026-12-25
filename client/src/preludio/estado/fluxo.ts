import { create } from 'zustand'
import { comFluxo, fluxoDaSessao } from '../../lib/preparo/fluxo'
import type { Fluxo } from '../../lib/preparo/tipos'
import { usePreludio } from './preludio'

/**
 * MUDAR O FLUXO DE UMA SESSÃO, com desfazer e refazer. O fluxo mora no verbete
 * da sessão: grava sozinho, vai à lixeira e à cópia com ela. O desfazer é da
 * janela e vale enquanto ela está aberta.
 */

/** Até onde o desfazer volta. */
const PASSOS_PARA_VOLTAR = 100

interface Historico {
  readonly antes: readonly Fluxo[]
  readonly depois: readonly Fluxo[]
  /** O fluxo a que este histórico leva: se outra janela mudou a sessão, ele não vale mais. */
  readonly agora: Fluxo
  /** Mudanças seguidas com o mesmo nome (as letras de um nome, os passos de uma seta segurada) voltam de uma vez. */
  readonly junto: string | null
}

export const useHistoricoDoFluxo = create<{ readonly sessoes: ReadonlyMap<string, Historico> }>()(() => ({ sessoes: new Map() }))

/** O fluxo que está na sessão neste instante, já com a mudança que acabou de entrar. */
export function fluxoAgora(sessaoId: string): Fluxo | null {
  const sessao = usePreludio.getState().verbetes.get(sessaoId)
  return sessao === undefined ? null : fluxoDaSessao(sessao)
}

function historicoDe(sessaoId: string, agora: Fluxo): Historico {
  const guardado = useHistoricoDoFluxo.getState().sessoes.get(sessaoId)
  return guardado !== undefined && guardado.agora === agora ? guardado : { antes: [], depois: [], agora, junto: null }
}

/** Põe o fluxo na sessão. Devolve o que ficou nela, ou `null` se ela não pode mudar agora (travada ou só de leitura). */
function porNaSessao(sessaoId: string, novo: Fluxo): Fluxo | null {
  const antes = fluxoAgora(sessaoId)
  usePreludio.getState().mudarVerbete(sessaoId, (sessao) => comFluxo(sessao, novo))
  const depois = fluxoAgora(sessaoId)
  return depois === antes ? null : depois
}

function guardar(sessaoId: string, historico: Historico): void {
  useHistoricoDoFluxo.setState(({ sessoes }) => ({ sessoes: new Map(sessoes).set(sessaoId, historico) }))
}

export function mudarFluxo(sessaoId: string, fazer: (fluxo: Fluxo) => Fluxo, junto: string | null = null): void {
  const antes = fluxoAgora(sessaoId)
  if (antes === null) return
  const historico = historicoDe(sessaoId, antes)
  const novo = fazer(antes)
  const agora = novo === antes ? null : porNaSessao(sessaoId, novo)
  if (agora === null) return
  const emenda = junto !== null && historico.junto === junto && historico.antes.length > 0
  guardar(sessaoId, { antes: emenda ? historico.antes : [...historico.antes, antes].slice(-PASSOS_PARA_VOLTAR), depois: [], agora, junto })
}

/** A próxima mudança é um passo novo no desfazer, mesmo com o nome igual ao da última: abrir de novo o nome de uma caixa não emenda com a vez passada. */
export function fecharEmenda(sessaoId: string): void {
  const historico = useHistoricoDoFluxo.getState().sessoes.get(sessaoId)
  if (historico !== undefined && historico.junto !== null) guardar(sessaoId, { ...historico, junto: null })
}

/** `false` = não havia o que desfazer (ou refazer). */
export function andarNoHistorico(sessaoId: string, para: 'antes' | 'depois'): boolean {
  const atual = fluxoAgora(sessaoId)
  if (atual === null) return false
  const historico = historicoDe(sessaoId, atual)
  const destino = historico[para].at(-1)
  const agora = destino === undefined ? null : porNaSessao(sessaoId, destino)
  if (agora === null) return false
  const resto = historico[para].slice(0, -1)
  guardar(sessaoId, para === 'antes' ? { antes: resto, depois: [...historico.depois, atual], agora, junto: null } : { antes: [...historico.antes, atual], depois: resto, agora, junto: null })
  return true
}

/** O que há para desfazer e refazer agora, para os botões. */
export function useDesfazerDoFluxo(sessaoId: string, fluxo: Fluxo): { readonly antes: boolean; readonly depois: boolean } {
  const historico = useHistoricoDoFluxo((estado) => estado.sessoes.get(sessaoId))
  const vale = historico !== undefined && historico.agora === fluxo
  return { antes: vale && historico.antes.length > 0, depois: vale && historico.depois.length > 0 }
}
