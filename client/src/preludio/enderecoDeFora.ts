/**
 * Endereço da internet no texto do Prelúdio. Abrir aqui trocaria a janela do
 * Labirinto pela página, e o app não tem como chamar o navegador: o que o
 * clique faz é copiar, para o mestre colar lá.
 */
export function enderecoDeFora(href: unknown): string | null {
  if (typeof href !== 'string') return null
  const limpo = href.trim()
  return /^(https?:|mailto:)/i.test(limpo) ? limpo : null
}

/** Copiou? A permissão pode faltar (janela sem foco). */
export async function copiarEndereco(endereco: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(endereco)
    return true
  } catch {
    return false
  }
}
