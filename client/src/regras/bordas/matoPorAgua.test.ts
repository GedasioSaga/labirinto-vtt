/**
 * O MATO DE CADA ÁGUA E DE CADA TRILHA (pedido de 24/12/2026): duas águas vizinhas com escolhas diferentes, e cada beira segue
 * a da água mais perto dela. Sem escolha própria, a lista é a de antes, peça por peça.
 */
import { expect, it } from 'vitest'
import { curvaGuardada, distanciaAoTraco, pontoNaAgua } from '../../lib/agua/forma'
import { createEmptyMap } from '../../lib/mapFactory'
import type { Agua, FloorPiece, MapData } from '../../types/map'
import type { MatoDaBeira } from '../../types/mapa/bordas'
import { lerBloco, pecasDasBordas, type PecaDaBorda, type TipoDePeca } from './pecas'
import { raioDaPeca } from './tabelas'

const G = 64
const ponto = (x: number, y: number) => ({ x: x * G, y: y * G })
const CHEIO: MatoDaBeira = { ligado: true, valor: 100 }
const SEM_MATO: MatoDaBeira = { ligado: false, valor: 100 }
const SO_PEDRAS: MatoDaBeira = { ligado: true, valor: 90, capim: false, folhas: false }
const SO_CAPIM: MatoDaBeira = { ligado: true, valor: 80, pedras: false, folhas: false }
const PEDRAS: readonly TipoDePeca[] = ['seixo', 'pedra']

/** Dois lagos com uma faixa estreita de chão entre eles, e duas trilhas de terra que se cruzam embaixo. */
function mapa(matos: { a?: MatoDaBeira; b?: MatoDaBeira; deitada?: MatoDaBeira; emPe?: MatoDaBeira; pintada?: MatoDaBeira } = {}, resto: Partial<MapData> = {}): MapData {
  const lago = (id: string, x: number, mato: MatoDaBeira | undefined): Agua => ({ id, tipo: 'lago', cor: '#3f86a8', pontos: [ponto(x, 4), ponto(x + 5, 3.5), ponto(x + 7, 7), ponto(x + 5, 11), ponto(x, 10.5)], ...(mato === undefined ? {} : { mato }) })
  const trilha = (id: string, pontos: { x: number; y: number }[], mato: MatoDaBeira | undefined): FloorPiece => ({
    id, op: 'add', material: 'terra', borda: 0.4, soPintura: true, modifiers: {}, shape: { kind: 'corridor', suave: true, points: pontos.map((p) => ({ ...p, width: G })) }, ...(mato === undefined ? {} : { mato }),
  })
  return {
    ...createEmptyMap('dois-lagos', 'Dois lagos', 24, 28, G),
    bordas: { beira: CHEIO, ...(matos.pintada === undefined ? {} : { pintada: matos.pintada }) },
    aguas: [lago('a', 3, matos.a), lago('b', 12, matos.b)],
    floor: [trilha('deitada', [ponto(0, 19), ponto(24, 19)], matos.deitada), trilha('emPe', [ponto(12, 15), ponto(12, 28)], matos.emPe)],
    ...resto,
  }
}

const pecasDe = (m: MapData): PecaDaBorda[] => pecasDasBordas(m).flatMap((b) => lerBloco(b, m.grid))
const ehPedra = (p: PecaDaBorda): boolean => PEDRAS.includes(p.tipo)

/** De que água é a peça: a do contorno mais perto dela. */
function donaDe(m: MapData, p: PecaDaBorda): string {
  const ate = (m.aguas ?? []).map((a) => {
    const xy = [...curvaGuardada(a, m.grid)]
    return { id: a.id, falta: distanciaAoTraco([...xy, xy[0], xy[1]], p.x, p.y) }
  })
  return ate.sort((x, y) => x.falta - y.falta)[0].id
}

it('cada beira segue a escolha da água ou da trilha mais perto dela, e uma peça não nasce em cima da outra', () => {
  const dosLagos = (m: MapData, id: string) => pecasDe(m).filter((p) => p.y < 13 * G && donaDe(m, p) === id)
  const comum = mapa()
  expect(dosLagos(comum, 'a').length, 'o caso de prova tem mato nos dois lagos').toBeGreaterThan(15)
  expect(dosLagos(comum, 'b').length).toBeGreaterThan(15)

  // A escolha igual à da cena é a cena, peça por peça; e a chave da cena desliga tudo, com ou sem escolha.
  expect(pecasDe(mapa({ a: CHEIO, b: CHEIO, deitada: CHEIO }))).toEqual(pecasDe(comum))
  expect(pecasDe(mapa({ a: SO_CAPIM }, { bordas: { beira: { ligado: false, valor: 100 } } }))).toEqual([])
  expect(pecasDe(mapa({ a: SO_CAPIM }, { bordas: undefined }))).toEqual([])

  // Um só desligado: nem uma peça na beira dele, e a do outro é a de antes, longe do primeiro.
  const semA = mapa({ a: SEM_MATO })
  expect(dosLagos(semA, 'a')).toEqual([])
  const longeDoA = (m: MapData) => dosLagos(m, 'b').filter((p) => p.x > 15 * G)
  expect(longeDoA(semA)).toEqual(longeDoA(comum))
  expect(dosLagos(semA, 'b').length).toBeGreaterThanOrEqual(dosLagos(comum, 'b').length)
  // Ligado numa cena de força zero, só ele nasce.
  const soB = mapa({ b: CHEIO }, { bordas: { beira: { ligado: true, valor: 0 } } })
  expect(pecasDe(soB).length).toBeGreaterThan(15)
  expect(pecasDe(soB).filter((p) => donaDe(soB, p) !== 'b' || p.y > 13 * G)).toEqual([])

  // Pedras num, capim no outro, cada um com o seu sorteio: a mistura para no meio da faixa.
  const mistos = mapa({ a: { ...SO_PEDRAS, semente: 99 }, b: SO_CAPIM })
  expect(dosLagos(mistos, 'a').length).toBeGreaterThan(5)
  expect(dosLagos(mistos, 'b').length).toBeGreaterThan(10)
  expect(dosLagos(mistos, 'a').filter((p) => !ehPedra(p))).toEqual([])
  expect(dosLagos(mistos, 'b').filter(ehPedra)).toEqual([])
  const todas = pecasDe(mistos)
  const raio = (p: PecaDaBorda) => raioDaPeca(p.tipo, p.variante) * p.escala * G
  // A folga é a que as peças de um mapa sem escolha já guardam: pedra não monta em nada.
  const montadas = todas.flatMap((p, i) => todas.slice(i + 1).filter((q) => (ehPedra(p) || ehPedra(q)) && Math.hypot(p.x - q.x, p.y - q.y) < (raio(p) + raio(q)) * 0.8))
  expect(montadas).toEqual([])
  expect(todas.filter((p) => (mistos.aguas ?? []).some((a) => pontoNaAgua(a, G, p.x, p.y)))).toEqual([])

  // A trilha: as duas são da mesma terra, e o desenho as funde; a escolha continua sendo de cada uma.
  const semDeitada = pecasDe(mapa({ deitada: SEM_MATO })).filter((p) => p.y > 15 * G)
  expect(semDeitada.filter((p) => Math.abs(p.x - 12 * G) > 3 * G)).toEqual([])
  expect(semDeitada.filter((p) => p.y > 21 * G).length).toBeGreaterThan(5)
  // As pintadas seguem a escolha delas, que é uma só.
  const pintado: Partial<MapData> = { aguas: [], floor: [], texturas: [{ id: 'p', tipo: 'pincel', textura: 'terra-batida', forca: 1, raio: G / 2, pontos: [ponto(0, 6), ponto(24, 6)] }] }
  expect(pecasDe(mapa({}, pintado)).length).toBeGreaterThan(10)
  expect(pecasDe(mapa({}, { ...pintado, bordas: { beira: CHEIO, pintada: SEM_MATO } }))).toEqual([])
})
