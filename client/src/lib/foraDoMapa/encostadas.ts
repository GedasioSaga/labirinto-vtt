import type { Bounds } from '../../pixi/world'
import type { PecaDeFora } from './fora'

/** Folga para "encostado", em px: a parede e a mesa colada nela. */
export const FOLGA = 1

/** A caixa que envolve as duas. */
export function juntarCaixas(a: Bounds, b: Bounds): Bounds {
  return { minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) }
}

/**
 * As peças em grupos que se tocam (varredura da esquerda para a direita, em vez de comparar todas com todas). A caixa
 * basta para a lista; quem precisa do contato de verdade passa `encostam`, que só é perguntada quando as caixas se tocam.
 */
export function gruposQueSeTocam<P extends PecaDeFora>(pecas: readonly P[], encostam: (a: P, b: P) => boolean = () => true): P[][] {
  const emOrdem = pecas.map((peca, lugar) => ({ peca, lugar })).sort((a, b) => a.peca.caixa.minX - b.peca.caixa.minX)
  const dono = pecas.map((_, lugar) => lugar)
  const raiz = (lugar: number): number => {
    let i = lugar
    while (dono[i] !== i) {
      dono[i] = dono[dono[i]]
      i = dono[i]
    }
    return i
  }
  let abertas: typeof emOrdem = []
  for (const atual of emOrdem) {
    const { caixa, piso } = atual.peca
    abertas = abertas.filter(({ peca }) => peca.caixa.maxX + FOLGA >= caixa.minX)
    for (const { peca, lugar } of abertas) {
      const perto = peca.piso === piso && peca.caixa.minY <= caixa.maxY + FOLGA && peca.caixa.maxY + FOLGA >= caixa.minY
      if (!perto) continue
      const [de, para] = [raiz(atual.lugar), raiz(lugar)]
      // Já no mesmo grupo por outro caminho: não há o que medir.
      if (de !== para && encostam(peca, atual.peca)) dono[de] = para
    }
    abertas.push(atual)
  }
  const grupos = new Map<number, P[]>()
  pecas.forEach((peca, lugar) => {
    const chave = raiz(lugar)
    const grupo = grupos.get(chave)
    if (grupo === undefined) grupos.set(chave, [peca])
    else grupo.push(peca)
  })
  return [...grupos.values()]
}
