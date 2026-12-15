/**
 * A ESTUFA DE VIDRO QUEBRADA (14/12/2026): alguma coisa pesada atravessou a abóbada de trás para a frente. Faltam sete
 * vidros, quatro deles num rasgo só; um arco de ferro se partiu e ficou pendurado, as lâmpadas apagaram, o caixilho
 * enferrujou e as plantas saíram pelos buracos. No pé da parede da frente e no muro ficaram os cacos.
 *
 * É a mesma estufa (`erguerEstufa`), com a mesma pegada e o mesmo material; aqui ficam só a lista do que falta, os
 * ramos, o ferro pendurado e os cacos.
 */
import type { VersoesDesenhadas } from '.'
import { hash, type Rgb } from '../../../ruido'
import { batida, FERRUGEM, sujar, tingir as tingirFerro } from '../canhaoColossal'
import type { ContextoDoMovel } from '../contexto'
import { colunasDaEstufa, erguerEstufa, ramo, type Estufa, type Painel } from '../estufaDeVidro'
import { barra, poligono, type Ponto } from '../formas'
import { ruido, type Cena } from '../motor'
import { suave } from '../pedraDeMuralha'

/** As colunas em que as listas abaixo foram pensadas; noutra largura elas se espalham na mesma proporção. */
const COLUNAS_DA_LISTA = 6
/** O rasgo, de trás para a frente, e os vidros que caíram soltos. */
const RASGO: readonly Painel[] = [[3, 1], [2, 2], [1, 2], [1, 3]]
const SOLTOS: readonly Painel[] = [[0, 1], [5, 2], [4, 3]]
/** O painel erguido que continua de pé, e a chapa do remendo, no mesmo lugar da estufa acesa. */
const ERGUIDO = { coluna: 3, graus: 50 }
const CACO: Rgb = [0x84, 0x8c, 0x7c]
const CACO_NA_LUZ: Rgb = [0xb2, 0xbd, 0xb4]

/** A coluna `n` da lista nesta largura. */
function naLargura(n: number, colunas: number): number {
  return Math.min(colunas - 1, Math.floor(((n + 0.5) / COLUNAS_DA_LISTA) * colunas))
}

/** Um caco de vidro de três ou quatro pontas, claro na beira de cima. */
function caco(e: Estufa, x: number, y: number, tamanho: number, sal: number): void {
  const pontas = 3 + Math.floor(hash(sal, 1, 771) * 2)
  const gira = hash(sal, 2, 772) * Math.PI * 2
  const pontos = Array.from({ length: pontas }, (_, i): Ponto => {
    const a = gira + ((i + (hash(sal, i, 773) - 0.5) * 0.7) / pontas) * Math.PI * 2
    const r = tamanho * (0.5 + 0.7 * hash(sal, i, 774))
    return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.72]
  })
  const corte = hash(sal, 3, 775) * Math.PI
  e.por(poligono(pontos), (px, py, s) => {
    const daLuz = suave(-0.2, 0.3, (Math.cos(corte) * (px - x) + Math.sin(corte) * (py - y)) / tamanho)
    for (let c = 0; c < 3; c += 1) s[c] = CACO[c] * 0.82 + (CACO_NA_LUZ[c] - CACO[c] * 0.82) * daLuz * 0.7
  }, { contorno: 0.4, bisel: 0.5, projeta: { dist: 0.03 * e.k, forca: 0.34, suave: 0.02 * e.k } })
}

/** O pedaço do arco que se partiu, pendurado pelo topo e torto no meio. */
function arcoPendurado(e: Estufa, quina: number): void {
  const { k, linhas, ferro } = e
  const alto = linhas[2] + 0.22 * k
  const x = e.x0 + quina * e.passo + e.desvio(alto)
  const pontos: readonly Ponto[] = [[x, alto], [x - 0.2 * k, alto + 0.34 * k], [x - 0.52 * k, alto + 0.6 * k]]
  for (let i = pontos.length - 1; i > 0; i -= 1) {
    const [a, b] = [pontos[i - 1], pontos[i]]
    const comprida = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [nx, ny] = [(a[1] - b[1]) / comprida, (b[0] - a[0]) / comprida]
    e.por(barra(a[0], a[1], b[0], b[1], 0.064 * k), (px, py, s, p) => {
      const q = ((px - a[0]) * nx + (py - a[1]) * ny) / (0.032 * k)
      tingirFerro(s, ferro, 0.42 + q * 0.26 + batida(px, py, p) * 0.5)
      sujar(s, FERRUGEM, 0.75 * suave(-0.1, 0.3, ruido(px * 0.14, py * 0.14)))
    }, { contorno: 0.38, projeta: { dist: 0.12 * k, forca: 0.36, suave: 0.05 * k } })
  }
}

/** Os cacos: no pé da parede da frente, debaixo de cada vidro que caiu, e uns poucos no alto do muro. */
function cacosNaBase(e: Estufa, faltam: readonly Painel[]): void {
  const { k, x0, passo, pe, linhas } = e
  for (const [i, [coluna, fiada]] of faltam.entries()) {
    if (fiada === 0) continue
    const meio = x0 + (coluna + 0.5) * passo
    const quantos = fiada === 3 ? 4 : 2
    for (let n = 0; n < quantos; n += 1) {
      const sal = i * 10 + n
      const tamanho = (0.06 + 0.07 * hash(sal, 7, 778)) * k
      caco(e, meio + (hash(sal, 5, 776) - 0.5) * passo * 1.1, pe - tamanho * 0.6 - 0.05 * hash(sal, 6, 777) * k, tamanho, sal)
    }
    if (fiada === 3) caco(e, meio + 0.1 * k, linhas[4] + 0.05 * k, 0.07 * k, i + 90)
  }
}

/** A estufa quebrada. */
function montarEstufaQuebrada(c: ContextoDoMovel, cena: Cena): void {
  const colunas = colunasDaEstufa(c)
  const naConta = (lista: readonly Painel[]): Painel[] => lista.map(([coluna, fiada]): Painel => [naLargura(coluna, colunas), fiada])
  const erguido = naLargura(ERGUIDO.coluna, colunas)
  const vistos = new Set([`${erguido},2`, `${colunas - 1},3`])
  const faltam = [...naConta(RASGO), ...naConta(SOLTOS)].filter(([coluna, fiada]) => {
    const chave = `${coluna},${fiada}`
    if (vistos.has(chave)) return false
    vistos.add(chave)
    return true
  })
  // O arco partido é o que fica entre os dois vãos vizinhos do rasgo.
  const quina = naLargura(2, colunas)
  const partido: Painel | undefined = naLargura(1, colunas) === quina - 1 ? [quina, 2] : undefined
  const e = erguerEstufa(c, cena, { acesa: false, erguidos: [{ coluna: erguido, graus: ERGUIDO.graus }], faltam, chapa: [colunas - 1, 3], partido, ferrugem: 0.6 })
  const { k, x0, passo, linhas, desvio } = e
  if (partido !== undefined) arcoPendurado(e, quina)
  cacosNaBase(e, faltam)

  // As plantas acharam os buracos: um ramo desce pela frente até o tijolo, outro sobe por cima da cumeeira, outro sai à direita.
  const noVao = (coluna: number, fracao: number, y: number): Ponto => [x0 + (naLargura(coluna, colunas) + fracao) * passo + desvio(y), y]
  const [ax, ay] = noVao(1, 0.5, linhas[3])
  ramo(e, [[ax, ay - 0.32 * k], [ax + 0.07 * k, ay - 0.04 * k], [ax - 0.03 * k, ay + 0.24 * k], [ax + 0.05 * k, ay + 0.48 * k], [ax - 0.05 * k, ay + 0.66 * k], [ax + 0.02 * k, ay + 0.8 * k]], 0, 11)
  const [bx, by] = noVao(3, 0.4, linhas[1] + 0.5 * k)
  ramo(e, [[bx, by + 0.12 * k], [bx + 0.16 * k, by - 0.1 * k], [bx + 0.2 * k, by - 0.36 * k], [bx + 0.42 * k, by - 0.52 * k]], 1, 12)
  const [dx, dy] = noVao(5, 0.5, linhas[3] - 0.3 * k)
  ramo(e, [[dx, dy], [dx + 0.2 * k, dy + 0.1 * k], [dx + 0.36 * k, dy + 0.1 * k], [dx + 0.4 * k, dy + 0.34 * k]], 0, 13)
}

export const versoesDaEstufaDeVidro: VersoesDesenhadas = { quebrada: montarEstufaQuebrada }
