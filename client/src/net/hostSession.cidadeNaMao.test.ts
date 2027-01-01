/**
 * A CIDADE NA MÃO NO FIO (P78): a árvore tirada some para ela quando ela vê o lugar, e só aí. Tirada longe ou dentro da zona oculta, as
 * mensagens são, letra por letra, as de um mapa em que ninguém tirou nada. A caverna que ela não conhece não abre clareira no campo, nem a
 * terra pintada na zona oculta, e o chão posto em cima dela não conta que ela existe.
 */
import { expect, it } from 'vitest'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { cavar } from '../regras/caverna/gestos'
import { cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import { lerBlocoDoQuintal } from '../regras/cidade/blocoDoQuintal'
import type { Ponto } from '../regras/cidade/contas'
import { branca, cidadeErguida, COSTEIRA, GRADE as G } from '../regras/cidade/mar/mar.testkit'
import { arvoresSoltas, construtorNoMapa } from '../regras/construtor/cidadeNaMao.testkit'
import type { ConcealZone, MapData } from '../types/map'
import { createHostSession } from './hostSession'

const RAIO = 12
const PERTO = 3
/** A zona cobre o que se fez ali inteiro, com a rocha em volta da caverna e tudo. */
const MEIA_ZONA = PERTO + 5
const longeDe = ([ax, ay]: Ponto, [bx, by]: Ponto): number => Math.hypot(ax - bx, ay - by)
const cidade: MapData = { ...cidadeErguida(branca(COSTEIRA, 2), 7), offFloor: 'free' }
const soltas = arvoresSoltas(cidade)
const AQUI = soltas.find((p) => soltas.some((q) => q !== p && longeDe(p, q) < RAIO / 2)) ?? soltas[0]
const LONGE = [...soltas].sort((a, b) => longeDe(b, AQUI) - longeDe(a, AQUI))[0]

const sem = (em: Ponto, map = cidade): MapData => construtorNoMapa(map).faz({ tipo: 'arrancar', onde: { como: 'pincel', linha: [em], raio: PERTO }, grupos: null })
const comZona = (map: MapData, [x, y]: Ponto): MapData => {
  const canto = (dx: number, dy: number): { x: number; y: number } => ({ x: (x + dx * MEIA_ZONA) * G, y: (y + dy * MEIA_ZONA) * G })
  const zona: ConcealZone = { id: 'zona', name: 'Zona', revealed: false, points: [canto(-1, -1), canto(1, -1), canto(1, 1), canto(-1, 1)] }
  return { ...map, concealZones: [zona] }
}
const comCaverna = (map: MapData, [x, y]: Ponto): MapData =>
  comOGesto(map, 0, cavar(cenaDaCaverna(map, 0, { casca: 3, irregular: 0 }), [[x - 1, y], [x + 1, y]], PERTO), { grao: 3, aparencia: APARENCIA_PADRAO })

const comTerraPintada = (map: MapData, [x, y]: Ponto): MapData =>
  ({ ...map, texturas: [{ id: 'terra', tipo: 'pincel', textura: 'terra', forca: 1, raio: PERTO * G, pontos: [{ x: x * G, y: y * G }] }] })

interface NoFio { readonly textos: readonly string[]; readonly telas: readonly MapData[] }
/** O que chega a ela com a mesa passando por estes mapas, com a ficha dela em cada lugar. */
function fio(passos: readonly (readonly [MapData, Ponto])[]): NoFio {
  let n = 0
  const mesa = createHostSession({ code: 'CD12AB', visionRadius: RAIO * G, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 1e9 })
  const mapas = passos.map(([map, [x, y]]): MapData => ({ ...map, tokens: [{ id: 'ana', characterId: null, name: 'ana', x: x * G, y: y * G, size: 1, image: null }] }))
  const [oi] = mesa.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, mapas[0]).outbound.map((o) => o.msg)
  if (oi?.type !== 'welcome') throw new Error('esperava welcome')
  mesa.assignToken(oi.playerId, 'ana')
  const levas = mapas.map((m) => mesa.broadcast(m).outbound.filter((o) => o.clientId === 'ana').map((o) => o.msg))
  return { textos: levas.map((l) => JSON.stringify(l)), telas: levas.flatMap((l) => l.flatMap((m) => (m.type === 'snapshot' ? [m.map] : []))) }
}
const arvoreEm = (tela: MapData | undefined, [x, y]: Ponto): boolean => (tela?.quintalVisto ?? []).some((b) => lerBlocoDoQuintal(b).some((p) => longeDe([p.x, p.y], [x, y]) < 0.01))
const noFim = (passos: readonly (readonly [MapData, Ponto])[], em: Ponto): boolean => arvoreEm(fio(passos).telas.at(-1), em)

it('a árvore tirada some quando ela vê o lugar, e antes disso nada conta que saiu', () => {
  const tirada = sem(AQUI)
  expect(noFim([[cidade, AQUI]], AQUI)).toBe(true)
  expect(noFim([[tirada, AQUI]], AQUI)).toBe(false)
  // Ela viu, foi embora, e o mestre tirou: a lembrança fica até ela voltar.
  expect(noFim([[cidade, AQUI], [cidade, LONGE], [tirada, LONGE]], AQUI)).toBe(true)
  expect(noFim([[cidade, AQUI], [cidade, LONGE], [tirada, LONGE], [tirada, AQUI]], AQUI)).toBe(false)
  expect(fio([[cidade, AQUI], [tirada, LONGE], [tirada, AQUI]]).textos.join('')).not.toContain('tirado')

  const dela = (map: MapData): readonly string[] => fio([[map, AQUI], [map, [AQUI[0] + 1, AQUI[1]]]]).textos
  expect(dela(sem(LONGE))).toEqual(dela(cidade))
  const naZona = comZona(cidade, AQUI)
  const aoLado: Ponto = [AQUI[0] + MEIA_ZONA + 2, AQUI[1]]
  expect(fio([[{ ...sem(AQUI), concealZones: naZona.concealZones }, aoLado]]).textos).toEqual(fio([[naZona, aoLado]]).textos)
})

it('a caverna e a terra pintada à vista tiram a árvore de cima delas, e a que ela não conhece não abre clareira', () => {
  expect(noFim([[comTerraPintada(cidade, AQUI), AQUI]], AQUI)).toBe(false)
  expect(noFim([[comCaverna(cidade, AQUI), AQUI]], AQUI)).toBe(false)
  expect(noFim([[cidade, AQUI], [cidade, LONGE], [comCaverna(cidade, AQUI), LONGE]], AQUI)).toBe(true)
  const naZona = comZona(cidade, AQUI)
  const aoLado: Ponto = [AQUI[0] + MEIA_ZONA + 2, AQUI[1]]
  const quintal = (map: MapData): MapData['quintalVisto'] => fio([[map, aoLado]]).telas.at(-1)?.quintalVisto
  expect(noFim([[naZona, aoLado]], AQUI)).toBe(true)
  expect(quintal(comTerraPintada(naZona, AQUI))).toEqual(quintal(naZona))

  // O chão posto por cima da caverna tem um pedaço com a forma dela: de fora, o que chega é o chão que chegaria sem caverna nenhuma.
  const comTerra = (map: MapData): MapData => construtorNoMapa(map).faz({ tipo: 'porChao', onde: { como: 'pincel', linha: [AQUI], raio: PERTO * 2 }, material: 'terra', plantas: false })
  const chaoDela = (map: MapData, em: Ponto): MapData['floor'] => (fio([[comTerra(map), em]]).telas.at(-1)?.floor ?? []).filter((p) => p.id.startsWith('chao-'))
  const deFora: Ponto = [AQUI[0] + PERTO * 2 + RAIO / 2, AQUI[1]]
  expect(chaoDela(cidade, deFora)).toHaveLength(1)
  expect(chaoDela(comCaverna(cidade, AQUI), deFora)).toEqual(chaoDela(cidade, deFora))
  expect(chaoDela(comCaverna(cidade, AQUI), AQUI).map((p) => p.naCaverna === true)).toEqual([false, true])
})
