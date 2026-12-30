/**
 * TROCAR DE VERSÃO NÃO PASSA PELA MANCHA (30/12/2026): a nave que vira "Destruído" pede outra arte, e até ela ficar pronta segue na tela a que já
 * estava. E as artes de reserva (o veículo virado para os outros lados) esperam as que já deviam estar aparecendo.
 */
import { afterEach, beforeEach, expect, it } from 'vitest'
import { Graphics } from 'pixi.js'
import { trocarObraNoTeste } from '../lib/estiloDoMapa'
import type { Prop } from '../types/map'
import { carregarMoveisDoMeioTermo, drawPropSilhouettes } from './drawPropSilhouettes'
import { RasterDosMoveis, trocarRasterNoTeste } from './rasterDosMoveis'

const NAVE: Prop = { id: 'p-nave', src: '', x: 200, y: 200, width: 150, height: 200, rotation: 0, linkedMapPath: null, mobilia: 'planadorAVapor', mobiliaVersao: 'novo' }
let fatias: (() => void)[] = []
const pintarTudo = () => { while (fatias.length > 0) fatias.shift()?.() }
const donos: Graphics[] = []
const novoDono = () => { const g = new Graphics(); donos.push(g); return g }

/** A imagem colada por este desenho; `null` = a mancha. */
const colada = (g: Graphics) => {
  const i = g.context.instructions.find((um) => um.action === 'texture')
  return i === undefined ? null : i.data.image.uid
}

beforeEach(async () => {
  await carregarMoveisDoMeioTermo()
  trocarObraNoTeste(true)
  fatias = []
  trocarRasterNoTeste(new RasterDosMoveis({ agendar: (fatia) => fatias.push(fatia) }))
})
afterEach(() => {
  for (const g of donos.splice(0)) g.destroy()
  trocarRasterNoTeste(null)
  trocarObraNoTeste()
})

it('a versão de antes segue na tela até a nova ficar pronta, e a nova entra de uma vez', () => {
  const g = novoDono()
  drawPropSilhouettes(g, [NAVE])
  pintarTudo()
  const nova = colada(g)
  expect(nova).not.toBeNull()

  const caida = { ...NAVE, mobiliaVersao: 'destruido' }
  drawPropSilhouettes(g, [caida])
  expect(colada(g), 'pintando').toBe(nova)
  pintarTudo()
  expect(colada(g), 'pronta').not.toBe(nova)
  expect(colada(g)).not.toBeNull()

  drawPropSilhouettes(g, [{ ...NAVE, mobilia: 'balaoDeCesto', mobiliaVersao: 'novo' }])
  expect(colada(g), 'outra peça não espera com a cara desta').toBeNull()
})

it('com duas naves na cena, a segunda aparece antes de a primeira pintar os outros três lados', () => {
  const [a, b] = [novoDono(), novoDono()]
  drawPropSilhouettes(a, [{ ...NAVE, viraParaTodoLado: true } as Prop])
  drawPropSilhouettes(b, [{ ...NAVE, id: 'p-outra', mobilia: 'balaoDeCesto', viraParaTodoLado: true } as Prop])
  const raster = new Set<string>()
  while (fatias.length > 0 && !(raster.has('a') && raster.has('b'))) {
    fatias.shift()?.()
    if (colada(a) !== null) raster.add('a')
    if (colada(b) !== null) raster.add('b')
  }
  expect(raster).toEqual(new Set(['a', 'b']))
  expect(fatias.length, 'as reservas ainda na fila').toBeGreaterThan(0)
  drawPropSilhouettes(a, [{ ...NAVE, viraParaTodoLado: true, rotation: 90 } as Prop])
  expect(colada(a), 'virou: a arte de antes, girada, no lugar da mancha').not.toBeNull()
})
