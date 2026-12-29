import type { PecaDeFora } from './fora'

/** Folga para "encostado", em px: a parede e a mesa colada nela. */
const FOLGA = 1

/** As peças em grupos que se tocam (varredura da esquerda para a direita, em vez de comparar todas com todas). */
export function gruposQueSeTocam(pecas: readonly PecaDeFora[]): PecaDeFora[][] {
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
      if (peca.piso === piso && peca.caixa.minY <= caixa.maxY + FOLGA && peca.caixa.maxY + FOLGA >= caixa.minY) dono[raiz(atual.lugar)] = raiz(lugar)
    }
    abertas.push(atual)
  }
  const grupos = new Map<number, PecaDeFora[]>()
  pecas.forEach((peca, lugar) => {
    const chave = raiz(lugar)
    const grupo = grupos.get(chave)
    if (grupo === undefined) grupos.set(chave, [peca])
    else grupo.push(peca)
  })
  return [...grupos.values()]
}
