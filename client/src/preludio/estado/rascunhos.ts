import { useEffect, useId } from 'react'
import { create } from 'zustand'

/**
 * O QUE FOI ESCRITO E AINDA NÃO FOI SALVO: o formulário com Salvar próprio (um evento, a ficha de um NPC) guarda o texto
 * só na tela dele. Trocar o Prelúdio de casa, do lado do mapa para a janela própria ou de volta, ir a outra página dele
 * ou voltar ao menu desmonta a tela, e o texto iria junto: com um rascunho aberto, o Prelúdio fica onde está e diz por
 * quê. Fechar o programa pergunta antes.
 *
 * O aviso é uma frase fixa, sem título nem trecho do que se escreveu: ele aparece por cima do mapa, e a tela do mestre
 * pode estar à vista dos jogadores.
 */
const abertos = new Map<string, string>()

/** O que segurou o último passo do mestre (`AvisoDoRascunho.tsx`), até ele salvar ou desistir; `null` = nada. */
export const useAvisoDoRascunho = create<{ readonly aviso: string | null }>()(() => ({ aviso: null }))

/** `null` = o `dono` não tem mais rascunho. */
export function anotarRascunho(dono: string, aviso: string | null): void {
  if (aviso === null) abertos.delete(dono)
  else abertos.set(dono, aviso)
  const { aviso: naTela } = useAvisoDoRascunho.getState()
  if (naTela !== null && ![...abertos.values()].includes(naTela)) useAvisoDoRascunho.setState({ aviso: null })
}

/** O que dizer ao mestre antes de esta tela sair; `null` = nada por salvar. */
export function rascunhoAberto(): string | null {
  return [...abertos.values()][0] ?? null
}

/** Quem vai tirar a página da tela pergunta antes: `true` = há um rascunho nela, e o Prelúdio já mostra o motivo de ficar. */
export function rascunhoSeguraAPagina(): boolean {
  const aviso = rascunhoAberto()
  if (aviso !== null) useAvisoDoRascunho.setState({ aviso })
  return aviso !== null
}

/** Para o formulário: o `aviso` vale enquanto ele está na tela, e `null` diz que o mestre ainda não mexeu nele. */
export function useRascunhoAberto(aviso: string | null): void {
  const dono = useId()
  useEffect(() => {
    anotarRascunho(dono, aviso)
    return () => anotarRascunho(dono, null)
  }, [dono, aviso])
}
