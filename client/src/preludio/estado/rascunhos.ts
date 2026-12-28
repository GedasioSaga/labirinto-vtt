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
 *
 * O que mora fora do Prelúdio (a linha do "O que aconteceu" na aba Roteiro do Livro) não segura página nenhuma: a tela
 * dela não sai com a troca, e quem fosse abrir o Prelúdio ficaria preso sem ver por quê. Só fechar o programa pergunta.
 */
interface Rascunho {
  readonly aviso: string
  readonly soAoFechar: boolean
}
const abertos = new Map<string, Rascunho>()

/** O que segurou o último passo do mestre (`AvisoDoRascunho.tsx`), até ele salvar ou desistir; `null` = nada. */
export const useAvisoDoRascunho = create<{ readonly aviso: string | null }>()(() => ({ aviso: null }))

/** `null` = o `dono` não tem mais rascunho. */
export function anotarRascunho(dono: string, aviso: string | null, soAoFechar = false): void {
  if (aviso === null) abertos.delete(dono)
  else abertos.set(dono, { aviso, soAoFechar })
  const { aviso: naTela } = useAvisoDoRascunho.getState()
  if (naTela !== null && ![...abertos.values()].some((um) => um.aviso === naTela)) useAvisoDoRascunho.setState({ aviso: null })
}

/** O que dizer ao mestre antes de o programa fechar; `null` = nada por salvar. */
export function rascunhoAberto(): string | null {
  return [...abertos.values()][0]?.aviso ?? null
}

/** O que dizer ao mestre antes de esta página sair da tela; `null` = nada nela por salvar. */
export function rascunhoDaPagina(): string | null {
  return [...abertos.values()].find(({ soAoFechar }) => !soAoFechar)?.aviso ?? null
}

/** Quem vai tirar a página da tela pergunta antes: `true` = há um rascunho nela, e o Prelúdio já mostra o motivo de ficar. */
export function rascunhoSeguraAPagina(): boolean {
  const aviso = rascunhoDaPagina()
  if (aviso !== null) useAvisoDoRascunho.setState({ aviso })
  return aviso !== null
}

/** Para o formulário: o `aviso` vale enquanto ele está na tela, e `null` diz que o mestre ainda não mexeu nele. `soAoFechar`: ele mora fora do Prelúdio. */
export function useRascunhoAberto(aviso: string | null, soAoFechar = false): void {
  const dono = useId()
  useEffect(() => {
    anotarRascunho(dono, aviso, soAoFechar)
    return () => anotarRascunho(dono, null)
  }, [dono, aviso, soAoFechar])
}
