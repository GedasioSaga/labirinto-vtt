import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'

/**
 * O jeito que o mestre deixou uma tela (Lista ou Retratos, a ordem, a pasta
 * aberta): `useState` que volta como estava. No `pc`, também amanhã; na
 * `janela`, só até ela fechar (a busca). É conforto deste computador: nunca vai
 * aos arquivos do Prelúdio.
 */
type Onde = 'pc' | 'janela'

const PREFIXO = 'lb-preparo:vista:'

function deposito(onde: Onde): Storage {
  return onde === 'pc' ? window.localStorage : window.sessionStorage
}

function lido<T>(chave: string, ler: (bruto: unknown) => T | null, onde: Onde): T | null {
  try {
    const texto = deposito(onde).getItem(PREFIXO + chave)
    return texto === null ? null : ler(JSON.parse(texto))
  } catch {
    return null
  }
}

/** `ler` confere o que veio do disco; torto = o padrão. */
export function useVistaGuardada<T>(chave: string, padrao: T, ler: (bruto: unknown) => T | null, onde: Onde = 'pc'): [T, Dispatch<SetStateAction<T>>] {
  const [valor, mudar] = useState<T>(() => lido(chave, ler, onde) ?? padrao)
  useEffect(() => {
    try {
      deposito(onde).setItem(PREFIXO + chave, JSON.stringify(valor instanceof Set ? [...valor] : valor))
    } catch {
      // Armazenamento cheio ou bloqueado: vale enquanto a tela está aberta.
    }
  }, [chave, onde, valor])
  return [valor, mudar]
}

export function umDe<T extends string>(...valores: readonly T[]): (bruto: unknown) => T | null {
  return (bruto) => valores.find((um) => um === bruto) ?? null
}

export function lerTexto(bruto: unknown): string | null {
  return typeof bruto === 'string' ? bruto : null
}

export function lerSimOuNao(bruto: unknown): boolean | null {
  return typeof bruto === 'boolean' ? bruto : null
}

export function lerConjunto(bruto: unknown): ReadonlySet<string> | null {
  return Array.isArray(bruto) ? new Set(bruto.filter((um): um is string => typeof um === 'string')) : null
}
