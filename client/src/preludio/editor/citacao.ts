/** A citação de um quadro no texto, lida sem o TipTap: o Livro do mestre mostra o roteiro sem baixar o editor. */
export interface AlvoDaCitacao {
  readonly quadroId: string
  /** A forma citada (`shape:…`); `null` = o quadro inteiro. */
  readonly formaId: string | null
}

/** Lê os `attrs` de uma citação; sem quadro, `null`. */
export function alvoDaCitacao(atributos: unknown): AlvoDaCitacao | null {
  if (typeof atributos !== 'object' || atributos === null) return null
  const { quadroId, formaId } = atributos as { quadroId?: unknown; formaId?: unknown } // `unknown` nos dois: a linha de baixo confere
  if (typeof quadroId !== 'string' || quadroId === '') return null
  return { quadroId, formaId: typeof formaId === 'string' && formaId !== '' ? formaId : null }
}
