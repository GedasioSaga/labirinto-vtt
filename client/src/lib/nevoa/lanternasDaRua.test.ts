/** AS LANTERNAS DO CAIS E DO PÍER: a rua chega à jogadora em pedaços, e cada lanterna está no mesmo lugar nas duas telas. */
import { expect, it } from 'vitest'
import { cidadeDoMapa } from '../../pixi/cidade/cenaDaCidade'
import { luzesDaCidade } from '../../regras/cidade/luzes'
import { cidadeErguida, COSTEIRA, GRADE } from '../../regras/cidade/mar/mar.testkit'
import type { MapData } from '../../types/map'
import { trechosDaRua } from './ruaEmTrechos'

/** Meio px do fio, em casas. */
const MESMO_LUGAR = 0.02

it('cada lanterna do cais e do píer fica no mesmo lugar nas duas telas, e todo píer tem uma na ponta', () => {
  const map = cidadeErguida(COSTEIRA, 7)
  const obras = map.floor.filter((p) => p.obra !== undefined)
  const luzes = (floor: MapData['floor']) => {
    const cena = cidadeDoMapa({ ...map, floor })
    return { obras: cena?.obras ?? [], luzes: cena === null ? [] : luzesDaCidade({ casas: [], quintal: [], ruas: [], obras: cena.obras }) }
  }
  const [doMestre, dela] = [luzes(obras), luzes(obras.flatMap((p) => trechosDaRua(p, GRADE).map((t) => t.peca)))]
  expect(doMestre.luzes.length).toBeGreaterThan(5)
  expect(dela.obras.length).toBeGreaterThan(doMestre.obras.length)
  expect(dela.luzes.length).toBe(doMestre.luzes.length)
  const semPar = doMestre.luzes.filter((a) => !dela.luzes.some((b) => Math.hypot(a.x - b.x, a.y - b.y) < MESMO_LUGAR))
  expect(semPar).toEqual([])
  const pieres = doMestre.obras.filter((o) => o.tipo === 'pier')
  expect(pieres.length).toBeGreaterThan(0)
  for (const { linha, largura } of pieres) {
    const [x, y] = linha[linha.length - 1]
    expect(Math.min(...doMestre.luzes.map((l) => Math.hypot(l.x - x, l.y - y)))).toBeLessThan(largura / 2 + 1)
  }
}, 120_000)
