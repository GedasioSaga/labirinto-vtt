import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import type { PecaPosta } from './colocacao'
import { BIT_DO_LADO, cantosDoObjeto, doMundoAoQuadro, LADOS, vizinha, type GradeDaSala } from './gradeDaSala'
import { tocaACaixa } from './paredeTorta'

/*
 * A PESSOA CHEGA (a sala de estar, 20/12/2026; S5 de `docs/design/referencias-casas/sala-de-estar.md` e a regra
 * "chega" da taverna): conta, pelas pegadas de verdade no mundo (não pelo bloco), quantas portas não chegam à
 * primeira e quantas peças ficam sem uma casa vizinha que se alcança dela, e tira as peças que fecham a passagem.
 */

const barra = (p: PecaPosta): boolean => !ehMovelDoChao(p.tipo) && !ehMovelDeCimaDaMesa(p.tipo)

/** As casas da grade que a pegada de verdade da peça toca. */
function casasNoMundo(g: GradeDaSala, p: PecaPosta): number[] {
  const q = cantosDoObjeto({ x: p.x, y: p.y, width: p.largura, height: p.altura, rotation: p.giro }, 1)
    .map((c) => doMundoAoQuadro(g.quadro, c))
    .map((c) => ({ x: (c.x - g.quadro.origem.x) / g.lado, y: (c.y - g.quadro.origem.y) / g.lado }))
  const xs = q.map((c) => c.x)
  const ys = q.map((c) => c.y)
  const out: number[] = []
  for (let l = Math.max(0, Math.floor(Math.min(...ys))); l <= Math.min(g.linhas - 1, Math.floor(Math.max(...ys))); l += 1)
    for (let c = Math.max(0, Math.floor(Math.min(...xs))); c <= Math.min(g.colunas - 1, Math.floor(Math.max(...xs))); c += 1) if (tocaACaixa(q, c, l, c + 1, l + 1)) out.push(l * g.colunas + c)
  return out
}

/** As portas que não chegam à primeira, mais as peças (fora a mesa, a de chão e a de cima dela) sem chegada. */
export function semChegadaNoMundo(g: GradeDaSala, pecas: readonly PecaPosta[]): number {
  const casas = pecas.map((p) => (barra(p) ? casasNoMundo(g, p) : []))
  const barrada = Uint8Array.from(g.ocupada)
  for (const lista of casas) for (const i of lista) barrada[i] = 1
  const portas = g.portas.filter((p) => !p.secreta).map((p) => p.ancora)
  const alcancada = new Uint8Array(g.dentro.length)
  const fila = portas.slice(0, 1).filter((i) => barrada[i] === 0)
  for (const i of fila) alcancada[i] = 1
  for (let k = 0; k < fila.length; k += 1)
    for (const lado of LADOS) {
      const j = vizinha(g, fila[k], lado)
      if (j < 0 || (g.barra[fila[k]] & BIT_DO_LADO[lado]) !== 0 || g.dentro[j] === 0 || barrada[j] === 1 || alcancada[j] === 1) continue
      alcancada[j] = 1
      fila.push(j)
    }
  const chega = (lista: readonly number[]): boolean =>
    lista.some((i) =>
      LADOS.some((lado) => {
        const j = vizinha(g, i, lado)
        return j >= 0 && (g.barra[i] & BIT_DO_LADO[lado]) === 0 && alcancada[j] === 1
      }),
    )
  let ruins = portas.filter((i) => alcancada[i] === 0).length
  pecas.forEach((p, k) => {
    if (barra(p) && usoDoObjeto(p.tipo)?.papel !== 'mesa' && !chega(casas[k])) ruins += 1
  })
  return ruins
}

/**
 * Tira, uma por vez, a peça que mais devolve a passagem, até tudo chegar. A `firme` (o foco e o grupo dele) não sai:
 * se só ela resolve, `null` (a arrumação não serve neste fundo).
 */
export function chegaNoMundo(g: GradeDaSala, pecas: readonly PecaPosta[], firme: (p: PecaPosta) => boolean): PecaPosta[] | null {
  let atuais = [...pecas]
  let ruins = semChegadaNoMundo(g, atuais)
  while (ruins > 0) {
    let melhor = -1
    let menor = ruins
    atuais.forEach((p, k) => {
      if (firme(p) || !barra(p)) return
      const n = semChegadaNoMundo(
        g,
        atuais.filter((_, j) => j !== k),
      )
      if (n < menor) {
        menor = n
        melhor = k
      }
    })
    if (melhor < 0) return null
    atuais = atuais.filter((_, j) => j !== melhor)
    ruins = menor
  }
  return atuais
}
