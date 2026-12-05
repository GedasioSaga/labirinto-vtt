import { useSyncExternalStore } from 'react'
import type { CondicaoPropria } from '../../../../types/map'

/**
 * CONDIÇÕES ESCONDIDAS NO EDITOR DA TÉCNICA (pedido de 04/12/2026: "eu tinha feito uma condição chamado Agarrado, você
 * excluiu?"): o nome que o seletor não acha pode ser de uma condição que ficou na lista deste computador e não está na
 * campanha aberta. O editor roda também no site do Lobby, que não tem computador nem pasta: só o app registra
 * (`condicoesDoApp.ts`, pela store das criadas); sem registro, nada aparece. Fica à parte do `condicoesNoSeletor.ts`
 * (o registro das criadas da pasta) porque é outra lista: a do computador, que só serve para trazer.
 */
export interface CondicoesNoComputador {
  /** As que estão no computador e podem vir para a campanha aberta (a mesma lista enquanto nada muda). */
  ler: () => readonly CondicaoPropria[]
  seguir: (aviso: () => void) => () => void
  /** Traz para a campanha pelo caminho de gravação da pasta; `false` = não veio. */
  trazer: (id: string) => boolean
}

let doApp: CondicoesNoComputador | null = null

/** O app liga a lista do computador ao editor (importar `condicoesDoApp.ts` já chama). */
export function registrarCondicoesNoComputador(condicoes: CondicoesNoComputador): void {
  doApp = condicoes
}

const NENHUMA: readonly CondicaoPropria[] = []

function ler(): readonly CondicaoPropria[] {
  return doApp === null ? NENHUMA : doApp.ler()
}

function seguir(aviso: () => void): () => void {
  return doApp === null ? () => undefined : doApp.seguir(aviso)
}

/** A condição do computador com este nome (sem caixa nem espaço nas pontas) e o trazer dela; `null` = nenhuma. */
export function useCondicaoSoNoComputador(nome: string): { condicao: CondicaoPropria; trazer: () => boolean } | null {
  const faltam = useSyncExternalStore(seguir, ler, ler)
  const chave = nome.trim().toLocaleLowerCase('pt-BR')
  if (chave === '') return null
  const condicao = faltam.find((candidata) => candidata.nome.trim().toLocaleLowerCase('pt-BR') === chave)
  if (condicao === undefined) return null
  return { condicao, trazer: () => doApp !== null && doApp.trazer(condicao.id) }
}
