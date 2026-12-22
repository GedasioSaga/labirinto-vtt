import type { Container } from 'pixi.js'

/**
 * A TINTA NO LUGAR (22/12/2026, item 10): os nós da luz, em ordem, colados logo abaixo de `acima`; `acima` `null` = no
 * topo do mundo. A pilha de camadas pode criar um nó depois deles, então o relógio confere todo quadro; só mexe quando a
 * ordem está errada, porque trocar filho de lugar refaz a lista de desenho do Pixi.
 */
export function porNoMundo(mundo: Container, nos: readonly Container[], acima: Container | null): void {
  if (nos.length === 0) return
  const filhos = mundo.children
  const fim = acima === null ? filhos.length : filhos.indexOf(acima)
  const inicio = fim - nos.length
  if (inicio >= 0 && nos.every((no, i) => filhos[inicio + i] === no)) return
  if (acima === null) {
    mundo.addChild(...nos)
    return
  }
  // Um a um, sempre logo abaixo do teto: cada um empurra o anterior para baixo, e a ordem da lista fica.
  for (const no of nos) {
    if (no.parent === mundo) mundo.removeChild(no)
    mundo.addChildAt(no, mundo.getChildIndex(acima))
  }
}
