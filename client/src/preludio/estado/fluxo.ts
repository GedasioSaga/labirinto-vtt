import { useMemo } from 'react'
import { create } from 'zustand'
import { comFluxo, fluxoDaSessao, semPontaSolta } from '../../lib/preparo/fluxo'
import { igual, juntarMudancas } from '../../lib/preparo/juntarMudancas'
import type { Fluxo } from '../../lib/preparo/tipos'
import { usePreludio } from './preludio'

/**
 * MUDAR O FLUXO DE UMA SESSÃO, com desfazer e refazer. O fluxo mora no verbete
 * da sessão: grava sozinho, vai à lixeira e à cópia com ela. O desfazer é da
 * janela, vale enquanto ela está aberta e desfaz só o que foi feito nela: a
 * marca que o Livro pôs no meio do caminho fica (`reassentar`).
 */

/** Até onde o desfazer volta. */
const PASSOS_PARA_VOLTAR = 100

/** A folha num instante. O número só cresce: diz se ela já mudou de novo, ou se já se voltou daqui. */
interface Passo {
  readonly numero: number
  readonly fluxo: Fluxo
}

interface Historico {
  readonly antes: readonly Passo[]
  readonly depois: readonly Passo[]
  /** O passo a que este histórico leva. */
  readonly agora: Passo
  /** Mudanças seguidas com o mesmo nome (as letras de um nome, os passos de uma seta segurada) voltam de uma vez. */
  readonly junto: string | null
}

export const useHistoricoDoFluxo = create<{ readonly sessoes: ReadonlyMap<string, Historico> }>()(() => ({ sessoes: new Map() }))

// O Prelúdio fechou, ou a sessão foi apagada de vez: o que volta depois veio do disco, e não tem o que desfazer.
usePreludio.subscribe(({ verbetes }, { verbetes: antes }) => {
  const { sessoes } = useHistoricoDoFluxo.getState()
  if (verbetes === antes || [...sessoes.keys()].every((id) => verbetes.has(id))) return
  useHistoricoDoFluxo.setState({ sessoes: new Map([...sessoes].filter(([id]) => verbetes.has(id))) })
})

let ultimo = 0
const passoNovo = (fluxo: Fluxo): Passo => ({ numero: (ultimo += 1), fluxo })

/** O fluxo que está na sessão neste instante, já com a mudança que acabou de entrar. */
export function fluxoAgora(sessaoId: string): Fluxo | null {
  const sessao = usePreludio.getState().verbetes.get(sessaoId)
  return sessao === undefined ? null : fluxoDaSessao(sessao)
}

/** A outra janela mudou a folha: cada passo daqui ganha a mudança dela, e desfazer continua tirando só o que foi feito aqui. */
function reassentar(historico: Historico, fluxo: Fluxo): Historico {
  const comADela = (passos: readonly Passo[]): Passo[] => {
    let vizinho = fluxo
    const certos: Passo[] = []
    for (const passo of [...passos].reverse()) {
      const junto = semPontaSolta(juntarMudancas(historico.agora.fluxo, passo.fluxo, fluxo) as Fluxo)
      // A outra janela já fez (ou desfez) isto: o passo não levaria a lugar nenhum.
      if (igual(junto, vizinho)) continue
      certos.push({ numero: passo.numero, fluxo: junto })
      vizinho = junto
    }
    return certos.reverse()
  }
  return { ...historico, antes: comADela(historico.antes), depois: comADela(historico.depois), agora: { numero: historico.agora.numero, fluxo } }
}

function historicoDe(sessaoId: string, agora: Fluxo): Historico {
  const guardado = useHistoricoDoFluxo.getState().sessoes.get(sessaoId)
  if (guardado === undefined) return { antes: [], depois: [], agora: passoNovo(agora), junto: null }
  return guardado.agora.fluxo === agora ? guardado : reassentar(guardado, agora)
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
  guardar(sessaoId, { antes: emenda ? historico.antes : [...historico.antes, historico.agora].slice(-PASSOS_PARA_VOLTAR), depois: [], agora: passoNovo(agora), junto })
}

/** A próxima mudança é um passo novo no desfazer, mesmo com o nome igual ao da última: abrir de novo o nome de uma caixa não emenda com a vez passada. */
export function fecharEmenda(sessaoId: string): void {
  const historico = useHistoricoDoFluxo.getState().sessoes.get(sessaoId)
  if (historico !== undefined && historico.junto !== null) guardar(sessaoId, { ...historico, junto: null })
}

/** Em que passo a folha está. O que a outra janela muda não conta: é o que foi feito aqui que o Desfazer volta. */
export function passoAgora(sessaoId: string): number {
  const atual = fluxoAgora(sessaoId)
  if (atual === null) return 0
  const historico = historicoDe(sessaoId, atual)
  if (historico !== useHistoricoDoFluxo.getState().sessoes.get(sessaoId)) guardar(sessaoId, historico)
  return historico.agora.numero
}

/** `false` = não havia o que desfazer (ou refazer). */
export function andarNoHistorico(sessaoId: string, para: 'antes' | 'depois'): boolean {
  const atual = fluxoAgora(sessaoId)
  if (atual === null) return false
  const historico = historicoDe(sessaoId, atual)
  const destino = historico[para].at(-1)
  const chegou = destino === undefined ? null : porNaSessao(sessaoId, destino.fluxo)
  if (destino === undefined || chegou === null) return false
  const agora = { numero: destino.numero, fluxo: chegou }
  const resto = historico[para].slice(0, -1)
  guardar(sessaoId, para === 'antes' ? { antes: resto, depois: [...historico.depois, historico.agora], agora, junto: null } : { antes: [...historico.antes, historico.agora], depois: resto, agora, junto: null })
  return true
}

/** O que há para desfazer e refazer agora, para os botões. */
export function useDesfazerDoFluxo(sessaoId: string, fluxo: Fluxo): { readonly antes: boolean; readonly depois: boolean } {
  const guardado = useHistoricoDoFluxo((estado) => estado.sessoes.get(sessaoId))
  return useMemo(() => {
    const historico = guardado === undefined || guardado.agora.fluxo === fluxo ? guardado : reassentar(guardado, fluxo)
    return { antes: (historico?.antes.length ?? 0) > 0, depois: (historico?.depois.length ?? 0) > 0 }
  }, [guardado, fluxo])
}
