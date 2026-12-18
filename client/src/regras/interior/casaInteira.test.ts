import { expect, it } from 'vitest'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData } from '../../types/map'
import { mobiliarSala } from './aplicar'
import { buscaEmLargura } from './faixaLivre'
import { BIT_DO_LADO, LADOS, gradeDaSala, vizinha, type GradeDaSala } from './gradeDaSala'
import { modeloDeInterior } from './modelos'
import { saidaDaVez } from './saidaDaVez'
import { GRADE_DE_PROVA, retangulo, salaDeProva } from './salasDeProva.fixture'

/*
 * A CASA INTEIRA na casa grande da Vila Tasmaturi (18/12/2026): a sala única de 31x15, porta embaixo. Antes, a Sala de
 * estar punha 11 peças nos cantos e o meio ficava vazio. A Casa inteira tem de pôr pelo menos 3 zonas, não deixar
 * nenhum quadrado vazio maior que 6x6 casas, deixar a casa da porta livre e ligar toda peça à porta; e sair em menos
 * de 30 ms.
 */

/** O maior quadrado de casas da sala sem nada em cima (nem tapete), em casas de lado. */
function maiorQuadradoVazio(g: GradeDaSala): number {
  const lado = new Int32Array(g.dentro.length)
  let maior = 0
  for (let l = 0; l < g.linhas; l += 1) {
    for (let c = 0; c < g.colunas; c += 1) {
      const i = l * g.colunas + c
      if (g.dentro[i] === 0 || g.ocupada[i] === 1) continue
      lado[i] = c === 0 || l === 0 ? 1 : 1 + Math.min(lado[i - 1], lado[i - g.colunas], lado[i - g.colunas - 1])
      maior = Math.max(maior, lado[i])
    }
  }
  return maior
}

it('Casa inteira na sala de 31x15 com porta embaixo: 3 zonas ou mais, sem vazio de 7x7, porta livre e tudo ligado à porta', () => {
  const prova = salaDeProva({ nome: 'Casa grande', pontos: retangulo(31, 15), portas: [{ aresta: 2, casa: 15 }] })
  const base: MapData = { ...createEmptyMap('casa', 'Casa grande', 40, 22, GRADE_DE_PROVA), ...prova.mapa }
  let n = 0
  const r = mobiliarSala(base, { salaId: prova.salaId, modeloId: 'casaInteira', modo: 'trocar', vez: 1 }, () => `movel-${(n += 1)}`)
  expect(r.recusa).toBeUndefined()
  expect(r.zonas?.length ?? 0, 'zonas').toBeGreaterThanOrEqual(3)

  // Os móveis que barram o passo ocupam casas (a grade da sala depois do clique, com eles como obstáculos). A cadeira
  // em volta da mesa não barra a chegada à mesa (a mesa cercada pelas cadeiras dela, como no teste 1 do arranjo).
  const ehCadeira = (tipo: string | undefined): boolean => tipo !== undefined && /cadeira|banqueta|tamborete|banco/i.test(tipo)
  const g = gradeDaSala(r.map, prova.salaId, { obstaculos: r.map.props.filter((p) => !ehCadeira(p.mobilia) && !ehMovelDoChao(p.mobilia)) })
  if (g === null) throw new Error('sem grade')
  const porta = g.portas.find((p) => !p.secreta)
  if (porta === undefined) throw new Error('sem porta')
  expect(g.ocupada[porta.ancora], 'a casa da porta ficou tapada').toBe(0)
  const { alcancada } = buscaEmLargura(g, g.ocupada, [porta.ancora])
  const soltas = r.map.props.filter((p) => p.mobilia !== undefined && !ehMovelDoChao(p.mobilia))
  const isoladas = soltas.filter((p) => {
    const so = gradeDaSala(r.map, prova.salaId, { obstaculos: [p] })
    if (so === null) return true
    for (let i = 0; i < so.ocupada.length; i += 1) {
      if (so.ocupada[i] === 0) continue
      if (LADOS.some((lado) => (so.barra[i] & BIT_DO_LADO[lado]) === 0 && vizinha(so, i, lado) >= 0 && alcancada[vizinha(so, i, lado)] === 1)) return false
    }
    return true
  })
  expect(isoladas.map((p) => p.mobilia), 'peças sem chegada a partir da porta').toEqual([])

  // Nenhum quadrado vazio maior que 6x6: tudo o que está posto conta, até o tapete.
  const tudo = gradeDaSala(r.map, prova.salaId, { obstaculos: r.map.props })
  if (tudo === null) throw new Error('sem grade')
  expect(maiorQuadradoVazio(tudo), 'o maior quadrado vazio, em casas de lado').toBeLessThanOrEqual(6)

  // O arranjo da 31x15 sai em menos de 30 ms (a mediana de 5).
  const vazia = gradeDaSala(base, prova.salaId)
  const casa = modeloDeInterior('casaInteira')
  if (vazia === null || casa === undefined) throw new Error('sem grade ou sem modelo')
  const tempos = Array.from({ length: 5 }, () => {
    const t0 = performance.now()
    saidaDaVez(vazia, casa, {}, 1)
    return performance.now() - t0
  }).sort((a, b) => a - b)
  expect(tempos[2], 'mediana em ms').toBeLessThan(30)
})
