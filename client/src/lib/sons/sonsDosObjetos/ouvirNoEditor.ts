/**
 * "OUVIR NESTE COMPUTADOR" (0.6.41): o mestre escolhe se o editor toca os sons dos objetos enquanto ele monta o mapa.
 * Mora no aparelho dele (localStorage) e não muda o que os jogadores ouvem. Ligado por padrão.
 */

const CHAVE = 'labirinto:objetos:semSomNoEditor'
/** Vale mesmo sem armazenamento (janela privada). */
let daSessao: boolean | null = null
const ouvintes = new Set<() => void>()

export function ouveOsObjetosNoEditor(): boolean {
  if (daSessao !== null) return daSessao
  try {
    return window.localStorage.getItem(CHAVE) !== 'sim'
  } catch {
    return true
  }
}

export function ouvirOsObjetosNoEditor(ligado: boolean): void {
  daSessao = ligado
  try {
    if (ligado) window.localStorage.removeItem(CHAVE)
    else window.localStorage.setItem(CHAVE, 'sim')
  } catch {
    // Sem armazenamento: vale só até fechar o app.
  }
  for (const ouvinte of ouvintes) ouvinte()
}

/** Para o `useSyncExternalStore` do painel. */
export function assinarOuvirNoEditor(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}
