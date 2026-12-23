/** O que a mesa de alquimia lembra neste aparelho: o som ligado ou desligado. Sem armazenamento (aba privada), vale o padrão. */

const CHAVE = 'labirinto.alquimia.som'

export function lerSom(): boolean {
  try {
    return window.localStorage.getItem(CHAVE) !== 'nao'
  } catch {
    return true
  }
}

export function gravarSom(ligado: boolean): void {
  try {
    window.localStorage.setItem(CHAVE, ligado ? 'sim' : 'nao')
  } catch {
    // Sem espaço ou sem permissão: vale só nesta vez.
  }
}
