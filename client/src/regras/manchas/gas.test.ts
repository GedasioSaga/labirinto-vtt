/** O GÁS MAIS FRACO E MAIS FORTE (01/01/2027): só a mancha escolhida muda, o arquivo só usa o formato novo quando há gás fraco, e o pincel pinta inteiro. */
import { expect, it } from 'vitest'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData } from '../../types/map'
import { comPincelada, gasEm, type Casa } from '../gas'
import { mudarMancha } from './mexer'

const CASA = 50
const VERDE = '#6fa452'
const medida = { casa: CASA, largura: 40 * CASA, altura: 10 * CASA }

function pinta(map: MapData, casas: Casa[]): MapData {
  const gas = comPincelada(map.gas, { casas, modo: 'pincel', cor: VERDE, piso: 0 }, medida, () => 'verde')
  if (gas === null || gas === undefined) throw new Error('a pincelada não pintou')
  return { ...map, gas }
}
const gasNa = (map: MapData, [c, l]: Casa) => gasEm(map.gas, { x: (c + 0.5) * CASA, y: (l + 0.5) * CASA }, 0)
const comForca = (map: MapData, semente: Casa, forca: number): MapData => mudarMancha(map, 0, { onde: 'gas', gas: gasNa(map, semente)?.id ?? '', semente }, { forca }, VERDE, () => 'fraco').map
const formato = (map: MapData): unknown => JSON.parse(serializeMap(map)).versaoDoFormato

it('mais fraca muda só a mancha escolhida, vai e volta do arquivo no formato 94, e a força inteira volta ao gás de antes', () => {
  const inteiro = pinta(createEmptyMap('m', 'Gás', 40, 10, CASA), [[2, 2], [3, 2], [10, 2]])
  expect(formato(inteiro)).toBe(4)

  const fraco = comForca(inteiro, [2, 2], 0.4)
  expect(([[2, 2], [3, 2], [10, 2]] satisfies Casa[]).map((c) => gasNa(fraco, c)?.forca)).toEqual([0.4, 0.4, undefined])
  expect(formato(fraco)).toBe(94)
  expect(deserializeMap(serializeMap(fraco)).gas).toEqual(fraco.gas)

  // O pincel pinta o gás inteiro por cima do fraco, só onde passou.
  const porCima = pinta(fraco, [[2, 2]])
  expect([gasNa(porCima, [2, 2])?.forca, gasNa(porCima, [3, 2])?.forca]).toEqual([undefined, 0.4])

  // Acima do máximo é o máximo: a mancha volta para o gás inteiro, e o arquivo para o formato de antes.
  const deVolta = comForca(fraco, [2, 2], 5)
  expect([deVolta.gas, formato(deVolta)]).toEqual([inteiro.gas, 4])
  expect(comForca(inteiro, [10, 2], 1)).toBe(inteiro)
})
