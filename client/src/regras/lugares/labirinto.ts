/**
 * O LABIRINTO DE SEBE: corredores de 2 casas cavados pela semente, com umas voltas abertas para não ser um caminho só, e uma clareira de duas
 * celas no meio. As paredes seguidas saem emendadas: menos peças no mapa, e a sebe sem emenda à vista. Puro.
 */
import type { Ponto } from '../cidade/contas'

/** O lado de uma cela, em casas. */
export const CELA = 2

export interface Labirinto {
  /** Cada sebe, em casas a partir do canto do labirinto. */
  readonly sebes: readonly (readonly [de: Ponto, ate: Ponto])[]
  /** O meio da clareira, e o lado dela onde se para. */
  readonly meio: Ponto
  readonly parada: Ponto
  /** O vão por onde se entra, na beira de baixo ou da esquerda. */
  readonly boca: Ponto
}

export function fazerLabirinto(colunas: number, linhas: number, bocaEm: 'baixo' | 'esquerda', voltas: number, sorte: () => number): Labirinto {
  /** `aberta[c][l]`: 1 = sem sebe à direita, 2 = sem sebe embaixo. */
  const aberta = Array.from({ length: colunas }, () => new Uint8Array(linhas))
  const vista = Array.from({ length: colunas }, () => new Uint8Array(linhas))
  const [mc, ml] = [Math.max(1, Math.floor(colunas / 2) - 1), Math.floor(linhas / 2)]
  const abrir = (c: number, l: number, nc: number, nl: number): void => {
    if (nc !== c) aberta[Math.min(c, nc)][l] |= 1
    else aberta[c][Math.min(l, nl)] |= 2
  }
  const pilha: [number, number][] = [[mc, ml]]
  vista[mc][ml] = 1
  // A cela da estátua fica fora da caça ao caminho: ela é o fundo da clareira, e a estátua nunca tampa o único corredor.
  vista[mc + 1][ml] = 1
  while (pilha.length > 0) {
    const [c, l] = pilha[pilha.length - 1]
    const livres = ([[c + 1, l], [c - 1, l], [c, l + 1], [c, l - 1]] as const).filter(([a, b]) => a >= 0 && b >= 0 && a < colunas && b < linhas && vista[a][b] === 0)
    if (livres.length === 0) {
      pilha.pop()
      continue
    }
    const [a, b] = livres[Math.floor(sorte() * livres.length)]
    vista[a][b] = 1
    abrir(c, l, a, b)
    pilha.push([a, b])
  }
  // A clareira do meio, e as voltas a mais.
  abrir(mc, ml, mc + 1, ml)
  for (let i = 0, feitas = 0; i < 60 && feitas < voltas; i += 1) {
    const [c, l] = [Math.floor(sorte() * (colunas - 1)), Math.floor(sorte() * (linhas - 1))]
    const lado = sorte() < 0.5 ? 1 : 2
    if ((aberta[c][l] & lado) !== 0) continue
    aberta[c][l] |= lado
    feitas += 1
  }
  const vao = bocaEm === 'baixo' ? Math.floor(colunas / 2) : Math.floor(linhas / 2)
  const sebes: (readonly [Ponto, Ponto])[] = []
  /** Junta os trechos seguidos de uma linha numa sebe só. */
  const emendar = (quantos: number, tem: (i: number) => boolean, ponto: (i: number) => Ponto): void => {
    for (let i = 0; i < quantos; i += 1) {
      if (!tem(i)) continue
      let j = i
      while (j + 1 < quantos && tem(j + 1)) j += 1
      sebes.push([ponto(i), ponto(j + 1)])
      i = j
    }
  }
  for (let l = 0; l <= linhas; l += 1) {
    const tem = (c: number): boolean => (l === 0 ? true : l === linhas ? !(bocaEm === 'baixo' && c === vao) : (aberta[c][l - 1] & 2) === 0)
    emendar(colunas, tem, (c) => [c * CELA, l * CELA])
  }
  for (let c = 0; c <= colunas; c += 1) {
    const tem = (l: number): boolean => (c === colunas ? true : c === 0 ? !(bocaEm === 'esquerda' && l === vao) : (aberta[c - 1][l] & 1) === 0)
    emendar(linhas, tem, (l) => [c * CELA, l * CELA])
  }
  return {
    sebes,
    meio: [(mc + 1.5) * CELA, (ml + 0.5) * CELA],
    parada: [(mc + 0.5) * CELA, (ml + 0.5) * CELA],
    boca: bocaEm === 'baixo' ? [(vao + 0.5) * CELA, linhas * CELA] : [0, (vao + 0.5) * CELA],
  }
}
