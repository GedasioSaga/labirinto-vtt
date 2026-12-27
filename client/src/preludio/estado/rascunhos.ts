import { useEffect, useId } from 'react'

/**
 * O QUE FOI ESCRITO E AINDA NÃO FOI SALVO: o formulário com Salvar próprio (um evento, a ficha de um NPC) guarda o texto
 * só na tela dele. Trocar o Prelúdio de casa, do lado do mapa para a janela própria ou de volta, desmonta a tela e o
 * texto iria junto: com um rascunho aberto, a troca espera e diz por quê. Fechar o programa pergunta antes.
 *
 * O aviso é uma frase fixa, sem título nem trecho do que se escreveu: ele aparece por cima do mapa, e a tela do mestre
 * pode estar à vista dos jogadores.
 */
const abertos = new Map<string, string>()

/** `null` = o `dono` não tem mais rascunho. */
export function anotarRascunho(dono: string, aviso: string | null): void {
  if (aviso === null) abertos.delete(dono)
  else abertos.set(dono, aviso)
}

/** O que dizer ao mestre antes de esta tela sair; `null` = nada por salvar. */
export function rascunhoAberto(): string | null {
  return [...abertos.values()][0] ?? null
}

/** Para o formulário: o `aviso` vale enquanto ele está na tela, e `null` diz que o mestre ainda não mexeu nele. */
export function useRascunhoAberto(aviso: string | null): void {
  const dono = useId()
  useEffect(() => {
    anotarRascunho(dono, aviso)
    return () => anotarRascunho(dono, null)
  }, [dono, aviso])
}
