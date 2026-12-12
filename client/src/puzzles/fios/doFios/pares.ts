/**
 * Os pares do modo pares (tirados de `fios.ts` na Fase 3 da arrumação): a lista
 * dos pares pela cor, os terminais sem par, o estado da placa e a conferência
 * de um fio contra os dos outros pares. A tela confere com a mesma regra do host.
 *
 * Puro: sem React, sem rede.
 */
import type { PecaDeFio } from '../../tipos'
import { ladoEntre } from './grade'

export interface ParDeFios {
  cor: number
  a: number
  b: number
}

/** Os pares da placa, pela cor: só as cores com os dois terminais. O número do par nas ações é a posição nesta lista. */
export function paresDaPlaca(pecas: readonly Pick<PecaDeFio, 'forma' | 'casa' | 'cor'>[]): ParDeFios[] {
  const porCor = new Map<number, number[]>()
  for (const peca of pecas) if (peca.forma === 'terminal') porCor.set(peca.cor, [...(porCor.get(peca.cor) ?? []), peca.casa])
  return [...porCor.entries()]
    .filter(([, casas]) => casas.length === 2)
    .sort((x, y) => x[0] - y[0])
    .map(([cor, casas]) => ({ cor, a: casas[0] ?? 0, b: casas[1] ?? 0 }))
}

/** As cores com um terminal só (o mestre ainda não pôs o outro). */
export function terminaisSemPar(pecas: readonly Pick<PecaDeFio, 'forma' | 'cor'>[]): number[] {
  const porCor = new Map<number, number>()
  for (const peca of pecas) if (peca.forma === 'terminal') porCor.set(peca.cor, (porCor.get(peca.cor) ?? 0) + 1)
  return [...porCor.entries()].filter(([, n]) => n === 1).map(([cor]) => cor)
}

/** O fio vai de um terminal do par ao outro. */
export function parLigado(par: ParDeFios, caminho: readonly number[]): boolean {
  if (caminho.length < 2) return false
  const ini = caminho[0]
  const fim = caminho[caminho.length - 1]
  return (ini === par.a && fim === par.b) || (ini === par.b && fim === par.a)
}

export interface EstadoDosPares {
  pares: ParDeFios[]
  ligados: boolean[]
  /** As casas com fio (os terminais dos fios ligados contam). */
  cobertas: number
  total: number
  resolvido: boolean
}

export function estadoDosPares(lado: number, pecas: readonly Pick<PecaDeFio, 'forma' | 'casa' | 'cor'>[], caminhos: readonly (readonly number[])[], cobrir: boolean): EstadoDosPares {
  const pares = paresDaPlaca(pecas)
  const ligados = pares.map((par, i) => parLigado(par, caminhos[i] ?? []))
  const com = new Set<number>()
  for (const caminho of caminhos) for (const casa of caminho) com.add(casa)
  const total = lado * lado
  return { pares, ligados, cobertas: com.size, total, resolvido: pares.length > 0 && ligados.every(Boolean) && (!cobrir || com.size === total) }
}

/**
 * Confere o fio pedido para o par `i`, com os fios dos outros pares como estão:
 * `null` = torto (não começa num terminal do par, pula casa, repete casa, passa
 * pelo outro terminal antes do fim); `ocupado` = cruza o fio de outro par ou passa
 * por terminal de outra cor. Um fio de uma casa só vira "sem fio".
 */
export function conferirCaminho(lado: number, pares: readonly ParDeFios[], caminhos: readonly (readonly number[])[], i: number, caminho: readonly number[]): number[] | 'ocupado' | null {
  const par = pares[i]
  if (par === undefined) return null
  if (caminho.length === 0) return []
  if (caminho.length > lado * lado) return null
  const inicio = caminho[0]
  if (inicio !== par.a && inicio !== par.b) return null
  const outro = inicio === par.a ? par.b : par.a
  const deOutros = new Set<number>()
  pares.forEach((p, j) => {
    if (j === i) return
    deOutros.add(p.a)
    deOutros.add(p.b)
    for (const casa of caminhos[j] ?? []) deOutros.add(casa)
  })
  const vistas = new Set<number>()
  for (let k = 0; k < caminho.length; k++) {
    const casa = caminho[k] ?? -1
    if (!Number.isInteger(casa) || casa < 0 || casa >= lado * lado || vistas.has(casa)) return null
    if (k > 0 && ladoEntre(caminho[k - 1] ?? -1, casa, lado) === -1) return null
    if (casa === outro && k !== caminho.length - 1) return null
    if (deOutros.has(casa)) return 'ocupado'
    vistas.add(casa)
  }
  return caminho.length === 1 ? [] : [...caminho]
}
