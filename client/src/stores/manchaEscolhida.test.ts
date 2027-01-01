/** A MANCHA PINTADA NA MÃO: escolher a de cima e a de baixo, trocar, clarear, levar, copiar e apagar só ela, um Ctrl+Z por gesto. */
import { beforeEach, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { comPincelada, gasEm } from '../regras/gas'
import { manchasEm } from '../regras/manchas/achar'
import type { MapData, RegionPoint } from '../types/map'
import { andarComAMancha, apagarAMancha, clicarNaMancha, copiarAMancha, largarMancha, mudarAMancha, useManchaEscolhida } from './manchaEscolhida'
import { useMapStore } from './mapStore'

const G = 50
const em = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
const risco = (...lugares: readonly (readonly [number, number])[]): RegionPoint[] => lugares.map(([x, y]) => em(x, y))
const mapa = (): MapData => useMapStore.getState().map
const idsEscolhidos = (): readonly string[] => {
  const { mancha } = useManchaEscolhida.getState()
  return mancha === null || mancha.onde === 'gas' ? [] : mancha.ids
}

beforeEach(() => {
  largarMancha()
  const vazio = createEmptyMap('m', 'Mapa', 30, 20, G)
  const medida = { casa: G, largura: 30 * G, altura: 20 * G }
  const verde = comPincelada(undefined, { casas: [[20, 10], [21, 10], [26, 10]], modo: 'pincel', cor: '#8fa27a', piso: 0 }, medida, () => 'verde') ?? undefined
  const comOsDois = comPincelada(verde, { casas: [[20, 14]], modo: 'pincel', cor: '#aa5555', piso: 0 }, medida, () => 'vermelho') ?? undefined
  useMapStore.getState().loadMap({
    ...vazio,
    texturas: [
      { id: 'fundo', tipo: 'pincel', textura: 'grama', forca: 1, raio: 2 * G, pontos: risco([4, 5], [10, 5]) },
      // Uma área feita por forma: duas pinceladas do mesmo gesto.
      { id: 'topo~a', tipo: 'pincel', textura: 'areia', forca: 0.8, raio: G, pontos: risco([5, 5], [7, 5]) },
      { id: 'topo~b', tipo: 'pincel', textura: 'areia', forca: 0.8, raio: G, pontos: risco([5, 6], [7, 6]) },
      { id: 'apagado', tipo: 'borracha', forca: 1, raio: G / 2, pontos: risco([12, 5]) },
    ],
    neblinaPintada: [{ id: 'bruma', tipo: 'pincel', forca: 0.5, raio: G, pontos: risco([6, 12]), cor: '#8899aa' }],
    gas: comOsDois,
  })
})

it('escolhe de cima para baixo, muda só a escolhida e desfaz num passo', () => {
  const inicio = mapa()
  // O mesmo lugar, três vezes: a de cima inteira, a de baixo, e a de cima de novo.
  expect(clicarNaMancha(em(6, 5))).toBe(true)
  expect(idsEscolhidos()).toEqual(['topo~a', 'topo~b'])
  clicarNaMancha(em(6, 5))
  expect(idsEscolhidos()).toEqual(['fundo'])
  clicarNaMancha(em(6, 5))
  expect(idsEscolhidos()).toEqual(['topo~a', 'topo~b'])
  // Onde não há nada, ela se larga.
  expect(clicarNaMancha(em(25, 2))).toBe(false)
  expect(useManchaEscolhida.getState().mancha).toBeNull()

  clicarNaMancha(em(6, 5))
  expect(mudarAMancha({ textura: 'lajotas' })).toBe(true)
  expect(mapa().texturas?.map((t) => ('textura' in t ? t.textura : t.tipo))).toEqual(['grama', 'lajotas', 'lajotas', 'borracha'])
  mudarAMancha({ forca: 0.3 })
  expect(mapa().texturas?.map((t) => ('forca' in t ? t.forca : null))).toEqual([1, 0.3, 0.3, 1])
  expect(mapa().texturas?.[0]).toBe(inicio.texturas?.[0])
  useMapStore.getState().undo()
  useMapStore.getState().undo()
  expect(mapa()).toBe(inicio)

  // Levada para cima do apagado, ela aparece inteira lá, e o apagado continua valendo para as outras.
  andarComAMancha(6 * G, 0)
  expect(mapa().texturas?.map((t) => t.id)).toEqual(['fundo', 'apagado', 'topo~a', 'topo~b'])
  expect(manchasEm(mapa(), 0, em(12, 5))).toEqual([{ onde: 'texturas', ids: ['topo~a', 'topo~b'] }])
  expect(manchasEm(mapa(), 0, em(6, 5))).toEqual([{ onde: 'texturas', ids: ['fundo'] }])
  copiarAMancha()
  expect(mapa().texturas).toHaveLength(6)
  expect(idsEscolhidos()).not.toContain('topo~a')
  apagarAMancha()
  expect(mapa().texturas?.map((t) => t.id)).toEqual(['fundo', 'apagado', 'topo~a', 'topo~b'])
  expect(useManchaEscolhida.getState().mancha).toBeNull()

  // A neblina vira chuva no mesmo lugar, com a mesma força; a cor dela não serve para a chuva.
  clicarNaMancha(em(6, 12))
  mudarAMancha({ efeito: 'chuva' })
  expect(mapa().neblinaPintada).toBeUndefined()
  expect(mapa().ambientePintado).toEqual([{ id: 'bruma', tipo: 'pincel', efeito: 'chuva', forca: 0.5, raio: G, pontos: risco([6, 12]) }])
  expect(useManchaEscolhida.getState().mancha).toEqual({ onde: 'ambientePintado', ids: ['bruma'] })

  // Do gás, só o pedaço ligado: a outra poça da mesma cor fica, e um gás nunca cai em cima do outro.
  const gasNo = (x: number, y: number): string | undefined => gasEm(mapa().gas, em(x + 0.5, y + 0.5), 0)?.cor
  clicarNaMancha(em(20.5, 10.5))
  andarComAMancha(0, 4 * G)
  expect([gasNo(20, 10), gasNo(20, 14)]).toEqual(['#8fa27a', '#aa5555'])
  andarComAMancha(0, 2 * G)
  expect([gasNo(20, 10), gasNo(20, 12), gasNo(21, 12), gasNo(26, 10)]).toEqual([undefined, '#8fa27a', '#8fa27a', '#8fa27a'])
  mudarAMancha({ cor: '#112233' })
  expect([gasNo(20, 12), gasNo(26, 10), gasNo(20, 14)]).toEqual(['#112233', '#8fa27a', '#aa5555'])
  apagarAMancha()
  expect([gasNo(20, 12), gasNo(26, 10), gasNo(20, 14)]).toEqual([undefined, '#8fa27a', '#aa5555'])
})
