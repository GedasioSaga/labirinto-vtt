/** A COR E O VENTO DA FUMAÇA (30/12/2026): escolha da ficha que vai no arquivo, no formato 58, e só enquanto é diferente de como a peça nasce. */
import { expect, it } from 'vitest'
import type { Prop } from '../../types/map'
import { comAparenciaDoMovel } from '../doMobilia/mudancasDoMovel'
import { createEmptyMap } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'

it('a cor e o vento voltam do arquivo no formato 58; com o vento da cena de novo, nada se grava dele, e o torto cai fora', () => {
  const nave: Prop = { id: 'p', src: '', x: 500, y: 500, width: 350, height: 175, linkedMapPath: null, mobilia: 'dirigivelPequeno', mobiliaVersao: 'destruido' }
  const arquivoDe = (prop: Prop): string => serializeMap({ ...createEmptyMap('m', 'Campo', 20, 20, 50), props: [prop] })
  const mudada = comAparenciaDoMovel(nave, { efeitos: { fumaca: { cor: 'branca', vento: 'NO' } } })
  expect(JSON.parse(arquivoDe(mudada)).versaoDoFormato).toBe(58)
  const voltou = deserializeMap(arquivoDe(mudada)).props[0]
  expect(voltou.efeitos?.fumaca).toEqual({ cor: 'branca', vento: 'NO' })
  const soOVento = comAparenciaDoMovel(nave, { efeitos: { fumaca: { vento: 'S' } } })
  expect(JSON.parse(arquivoDe(soOVento)).versaoDoFormato).toBe(58)
  const deFabrica = comAparenciaDoMovel(soOVento, { efeitos: { fumaca: { vento: null } } })
  expect(JSON.parse(arquivoDe(deFabrica)).versaoDoFormato, 'o app de antes ainda abre').toBe(55)
  const torta = arquivoDe(mudada).replace('"branca"', '"roxa"').replace('"NO"', '"XX"')
  expect(deserializeMap(torta).props[0].efeitos?.fumaca).toBeUndefined()
})
