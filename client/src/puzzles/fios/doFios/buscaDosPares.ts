/**
 * A busca da solução dos pares na placa montada (tirada de `fios.ts` na Fase 3
 * da arrumação): em profundidade, com poda por regiões livres e um teto de
 * passos (passou dele, "não deu para conferir"). As últimas buscas ficam
 * lembradas.
 *
 * Puro: sem React, sem rede.
 */
import { distancia, LEMBRADAS_MAX, vizinho } from './grade'
import type { ParDeFios } from './pares'

/** A busca da solução dos pares desiste depois de tantos passos ("não deu para conferir"). */
const BUSCA_MAX = 120_000

export type BuscaDosPares = { tipo: 'achou'; caminhos: number[][] } | { tipo: 'sem' } | { tipo: 'incerto' }

const buscas = new Map<string, BuscaDosPares>()

/**
 * Busca em profundidade: um par de cada vez (os mais curtos primeiro), o fio
 * casa a casa. Depois de cada par fechado, poda: cada par que falta precisa de
 * uma região livre que encoste nos dois terminais dele, e, com `cobrir`, toda
 * região livre precisa de um par que falta que encoste nela. Sem `cobrir`, o fio
 * não encosta nele mesmo (o atalho sempre serve).
 */
export function buscarPares(lado: number, pares: readonly ParDeFios[], cobrir: boolean): BuscaDosPares {
  const chave = JSON.stringify([lado, pares, cobrir])
  const lembrada = buscas.get(chave)
  if (lembrada !== undefined) return lembrada
  const achado = buscar(lado, pares, cobrir)
  if (buscas.size >= LEMBRADAS_MAX) buscas.delete(buscas.keys().next().value ?? '')
  buscas.set(chave, achado)
  return achado
}

function buscar(lado: number, pares: readonly ParDeFios[], cobrir: boolean): BuscaDosPares {
  const total = lado * lado
  const dono = new Array<number>(total).fill(-1)
  pares.forEach((par, i) => {
    dono[par.a] = i
    dono[par.b] = i
  })
  const ordem = pares.map((_, i) => i).sort((x, y) => distancia(pares[x]?.a ?? 0, pares[x]?.b ?? 0, lado) - distancia(pares[y]?.a ?? 0, pares[y]?.b ?? 0, lado))
  const caminhos: number[][] = pares.map(() => [])
  let passos = 0
  let estourou = false

  /** Os pares de `ordem[k..]` ainda cabem: cada um com uma região livre nos dois terminais (e, com cobrir, nenhuma região sem par). */
  const cabem = (k: number): boolean => {
    const regiao = new Array<number>(total).fill(-1)
    let regioes = 0
    for (let casa = 0; casa < total; casa++) {
      if (dono[casa] !== -1 || regiao[casa] !== -1) continue
      const fila = [casa]
      regiao[casa] = regioes
      for (let c = fila.shift(); c !== undefined; c = fila.shift()) {
        for (let d = 0; d < 4; d++) {
          const v = vizinho(c, lado, d)
          if (v !== null && dono[v] === -1 && regiao[v] === -1) {
            regiao[v] = regioes
            fila.push(v)
          }
        }
      }
      regioes++
    }
    const tocadas = (casa: number) => new Set([0, 1, 2, 3].map((d) => vizinho(casa, lado, d)).flatMap((v) => (v !== null && regiao[v] !== -1 ? [regiao[v] ?? -1] : [])))
    const servidas = new Set<number>()
    for (const i of ordem.slice(k)) {
      const par = pares[i]
      if (par === undefined) continue
      const ra = tocadas(par.a)
      const rb = tocadas(par.b)
      const comuns = [...ra].filter((r) => rb.has(r))
      if (comuns.length === 0 && distancia(par.a, par.b, lado) !== 1) return false
      for (const r of comuns) servidas.add(r)
    }
    return !cobrir || servidas.size === regioes
  }

  const resolverPar = (k: number): boolean => {
    if (k === ordem.length) return !cobrir || dono.every((d) => d !== -1)
    const i = ordem[k] ?? 0
    const par = pares[i]
    if (par === undefined) return false
    const caminho = [par.a]
    const passo = (u: number): boolean => {
      if (++passos > BUSCA_MAX) estourou = true
      if (estourou) return false
      // Primeiro os lados que chegam mais perto do outro terminal.
      const lados = [0, 1, 2, 3].sort((x, y) => distancia(vizinho(u, lado, x) ?? u, par.b, lado) - distancia(vizinho(u, lado, y) ?? u, par.b, lado))
      for (const d of lados) {
        const v = vizinho(u, lado, d)
        if (v === null) continue
        if (v === par.b) {
          caminho.push(v)
          if (cabem(k + 1) && resolverPar(k + 1)) {
            caminhos[i] = [...caminho]
            return true
          }
          caminho.pop()
          continue
        }
        if (dono[v] !== -1) continue
        if (!cobrir && [0, 1, 2, 3].some((e) => {
          const w = vizinho(v, lado, e)
          return w !== null && w !== u && w !== par.b && dono[w] === i
        })) continue
        dono[v] = i
        caminho.push(v)
        if (passo(v)) return true
        caminho.pop()
        dono[v] = -1
        if (estourou) return false
      }
      return false
    }
    return passo(par.a)
  }

  if (pares.length > 0 && cabem(0) && resolverPar(0)) return { tipo: 'achou', caminhos }
  return estourou ? { tipo: 'incerto' } : { tipo: 'sem' }
}
