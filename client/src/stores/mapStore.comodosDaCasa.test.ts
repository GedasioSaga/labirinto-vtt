import { expect, it } from 'vitest'
import { ehMovelDoChao, criarMovel } from '../lib/doMobilia/catalogo'
import { filterMapForPlayer } from '../lib/fogFilter'
import * as mapFactory from '../lib/mapFactory'
import { cantosDoObjeto, noPoligono } from '../regras/interior/gradeDaSala'
import type { PedidoDoComodo } from '../regras/interior/mobiliarComodoAchado'
import { comodosDoLugar } from '../regras/interior/planta/comodosAchados'
import { oQueParecem } from '../regras/interior/planta/oQueParece'
import { PENDURADAS } from '../regras/interior/regua/moveis'
import type { MapData, Prop, RegionPoint, Wall } from '../types/map'
import { useMapStore } from './mapStore'

// MOBILIAR A CASA QUE JÁ TEM PAREDES (27/12/2026), num clique: a casa só de paredes, com um baú que o dono pôs, uma
// janela e uma ficha de jogadora na rua. Nenhuma região nasce, o que era dele fica, e um Ctrl+Z desfaz a casa inteira.

const G = 64
const s = () => useMapStore.getState()

type Extra = 'porta' | 'janela'
const TRECHOS: readonly (readonly [string, number, number, number, number, Extra?])[] = [
  ['norte-1', 3, 3, 13, 3],
  ['janela', 13, 3, 15, 3, 'janela'],
  ['norte-2', 15, 3, 19, 3],
  ['oeste', 3, 3, 3, 13],
  ['leste', 19, 3, 19, 13],
  ['sul-1', 3, 13, 6, 13],
  ['rua', 6, 13, 7, 13, 'porta'],
  ['sul-2', 7, 13, 19, 13],
  ['meio-1', 11, 3, 11, 9],
  ['porta', 11, 9, 11, 10, 'porta'],
  ['meio-2', 11, 10, 11, 13],
  ['de-cima-1', 3, 8, 6, 8],
  // De x = 6 a 7,5 não há parede: a passagem para o cômodo de cima.
  ['de-cima-2', 7.5, 8, 11, 8],
]
const WALLS: Wall[] = TRECHOS.map(([id, x1, y1, x2, y2, extra]) => ({
  id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: extra !== 'janela', blocksMove: true,
  door: extra === 'porta' ? { open: false, locked: false, kind: 'normal' } : null, ...(extra === 'janela' ? { janela: true } : {}),
}))

const ponto = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
const ocupa = (p: Prop, em: RegionPoint): boolean => noPoligono(em, cantosDoObjeto(p, 0.12 * G), 0)
const noChao = (p: Prop): boolean => p.mobilia !== undefined && !ehMovelDoChao(p.mobilia) && !PENDURADAS.has(p.mobilia)

it('um clique mobilia cada cômodo da casa do dono, sem tocar no que é dele, e a jogadora na rua não vê nada', () => {
  const bau = criarMovel('bau', ponto(4.5, 11.5), G, 'bau-do-dono')
  const antes: MapData = {
    ...mapFactory.createEmptyMap('m', 'Casa', 24, 18, G),
    walls: WALLS,
    props: [bau],
    tokens: [{ id: 't', characterId: null, name: 'Ana', ...ponto(6.5, 15.5), size: 1, image: null }],
  }
  s().loadMap(antes)
  const { comodos } = comodosDoLugar(s().map, { tipo: 'paredes', piso: 0, pontos: [ponto(4, 12), ponto(4, 14)] })
  expect(comodos.map((c) => c.casas)).toEqual([40, 80, 40])
  const palpites = oQueParecem(s().map, comodos, 'medieval')
  const pedidos = comodos.map((comodo, k): PedidoDoComodo => ({ comodo, daCasa: comodos, modeloId: palpites[k].modelo ?? 'deposito', modo: 'somar', vez: 1, janelasLivres: true, opcoes: { epoca: 'medieval', padrao: 'medio' } }))

  const obra = s().abrirObraDosComodos(pedidos)
  while (obra?.proximo() === true) expect(s().map.props).toEqual([bau])
  const resultados = obra?.gravar()
  if (resultados === undefined || typeof resultados === 'string') throw new Error(`a obra não entrou no mapa: ${String(resultados)}`)
  expect(resultados.map((r) => r.recusa)).toEqual([undefined, undefined, undefined])
  const { map } = s()
  for (const [k, r] of resultados.entries()) {
    const postos = map.props.filter((p) => r.postos.includes(p.id))
    expect(postos.length, comodos[k].id).toBeGreaterThan(2)
    expect(postos.filter((p) => !noPoligono(p, comodos[k].regiao.points, 0.3 * G)), comodos[k].id).toEqual([])
  }
  // Nenhum móvel de pé atravessa uma parede, nem fica na frente da porta, da passagem ou da janela.
  const dePe = map.props.filter((p) => noChao(p) && p.id !== bau.id)
  const naParede = WALLS.flatMap((w) => Array.from({ length: 41 }, (_, n) => ({ x: w.x1 + ((w.x2 - w.x1) * n) / 40, y: w.y1 + ((w.y2 - w.y1) * n) / 40 })))
  expect(dePe.filter((p) => naParede.some((q) => ocupa(p, q))).map((p) => p.mobilia)).toEqual([])
  const livres = [ponto(6.5, 12.5), ponto(10.5, 9.5), ponto(11.5, 9.5), ponto(6.75, 7.5), ponto(6.75, 8.5), ponto(13.5, 3.5), ponto(14.5, 3.5)]
  expect(livres.filter((q) => dePe.some((p) => ocupa(p, q)))).toEqual([])

  expect(map.props.find((p) => p.id === bau.id)).toEqual(bau)
  expect(map.regions).toEqual([])
  expect(map.walls).toEqual(WALLS)
  expect(JSON.stringify(map)).not.toContain('comodo:')
  const daJogadora = filterMapForPlayer(map, 'p', { p: ['t'] }, 40 * G)
  expect(daJogadora.map.props).toEqual([])
  expect(JSON.stringify(daJogadora.map)).not.toContain('comodo:')

  expect(s().past.length).toBe(1)
  s().undo()
  expect(s().map.props).toEqual([bau])
  expect(s().map.walls).toEqual(WALLS)
})
