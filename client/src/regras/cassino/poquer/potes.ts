/**
 * Os potes do pôquer. Quem apostou tudo só disputa até o que pôs: cada valor de "tudo" abre uma camada, e o que passa
 * dela vai para o pote seguinte, só de quem pôs mais. Quem largou a mão paga e não disputa.
 */

/** A menor ficha da mesa: aposta, cega e divisão são sempre múltiplos dela. */
export const MENOR_FICHA = 5

export interface Pote {
  valor: number
  /** Quem disputa, na ordem dos lugares. */
  lugares: number[]
}

export interface Potes {
  /** O que o maior apostador pôs e ninguém pagou: volta para ele. */
  sobra: { lugar: number; valor: number } | null
  /** O principal primeiro. */
  potes: Pote[]
}

export function potesDe(posto: readonly number[], seguemNaMao: readonly boolean[]): Potes {
  const maior = Math.max(0, ...posto)
  const segundo = Math.max(0, ...posto.filter((_, l) => l !== posto.indexOf(maior)))
  const deQuem = posto.indexOf(maior)
  // Quem saiu da mesa não leva nada de volta: a aposta dele fica no pote.
  const sobra = maior > segundo && seguemNaMao[deQuem] ? { lugar: deQuem, valor: maior - segundo } : null
  const pagos = posto.map((valor, l) => (sobra?.lugar === l ? valor - sobra.valor : valor))
  const alturas = [...new Set(pagos.filter((valor, l) => valor > 0 && seguemNaMao[l]))].sort((a, b) => a - b)
  let antes = 0
  const potes = alturas.map((altura, i): Pote => {
    // O que alguém pôs acima de todos que seguem, antes de largar, fica no último pote.
    const teto = i === alturas.length - 1 ? Number.POSITIVE_INFINITY : altura
    const valor = pagos.reduce((soma, dele) => soma + Math.max(0, Math.min(dele, teto) - antes), 0)
    antes = altura
    return { valor, lugares: pagos.flatMap((dele, l) => (seguemNaMao[l] && dele >= altura ? [l] : [])) }
  })
  return { sobra, potes }
}

/** Divide o pote entre os vencedores. A ficha que não divide vai ao primeiro à esquerda do botão. */
export function dividirOPote(valor: number, vencedores: readonly number[], botao: number, lugares: number): Map<number, number> {
  const ordem = [...vencedores].sort((a, b) => ((a - botao - 1 + lugares) % lugares) - ((b - botao - 1 + lugares) % lugares))
  const cada = Math.floor(valor / MENOR_FICHA / ordem.length) * MENOR_FICHA
  let resto = valor - cada * ordem.length
  return new Map(
    ordem.map((lugar): [number, number] => {
      const ficha = Math.min(resto, MENOR_FICHA)
      resto -= ficha
      return [lugar, cada + ficha]
    }),
  )
}
