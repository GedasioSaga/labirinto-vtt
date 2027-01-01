/**
 * AS CASAS DENTRO DE UM CONTORNO: as de uma grade de quadradinhos com o CENTRO dentro do anel (par-ímpar), fileira por fileira. É o que o Revelar e o
 * Gás guardam, em vez de um contorno. Puro, e sem importar nada além dos tipos: o recorte da jogadora chega aqui por `lib/concealBrush.ts`.
 */
import type { RegionPoint } from '../../types/map'

interface Caixa {
  readonly minX: number
  readonly minY: number
  readonly maxX: number
  readonly maxY: number
}

export function caixaDoAnel(anel: readonly RegionPoint[]): Caixa {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const { x, y } of anel) {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  return { minX, minY, maxX, maxY }
}

/** As casas `[coluna, linha]` de lado `lado` com o centro dentro do `anel` e da `caixa`; `null` = passam de `maximo`. */
export function casasNoAnel(anel: readonly RegionPoint[], lado: number, maximo: number, caixa: Caixa = caixaDoAnel(anel)): [number, number][] | null {
  const casas: [number, number][] = []
  const daArea = caixaDoAnel(anel)
  if (anel.length < 3 || !(lado > 0)) return casas
  const primeira = Math.ceil(Math.max(caixa.minY, daArea.minY) / lado - 0.5)
  const ultima = Math.floor(Math.min(caixa.maxY, daArea.maxY) / lado - 0.5)
  for (let linha = primeira; linha <= ultima; linha += 1) {
    const y = (linha + 0.5) * lado
    const cortes = anel.flatMap((a, k) => {
      const b = anel[(k + 1) % anel.length]
      return a.y > y === b.y > y ? [] : [a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)]
    }).sort((a, b) => a - b)
    for (let k = 0; k + 1 < cortes.length; k += 2) {
      const ate = Math.min(caixa.maxX, cortes[k + 1])
      for (let coluna = Math.ceil(Math.max(caixa.minX, cortes[k]) / lado - 0.5); (coluna + 0.5) * lado <= ate; coluna += 1) {
        if (casas.length >= maximo) return null
        casas.push([coluna, linha])
      }
    }
  }
  return casas
}
