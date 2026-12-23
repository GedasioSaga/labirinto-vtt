/** O AVISO DE QUE DÁ PARA USAR no arquivo (23/12/2026): sem ele, o texto de antes byte a byte; com ele, o formato 9. */
import { beforeEach, expect, it } from 'vitest'
import type { AutomacaoDoAcionavel, MapData, Prop } from '../../types/map'
import { useMapStore } from '../../stores/mapStore'
import { buildPin, createEmptyMap } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'

const LISTA: AutomacaoDoAcionavel = { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 0, efeitos: [{ ligado: true, tipo: 'avisar', alvo: '', valor: 'quemTocou', frase: 'Algo range.' }] }
const MANIVELA: Prop = { id: 'manivela', src: '', x: 100, y: 100, width: 40, height: 40, linkedMapPath: null, mobilia: 'manivelaDeValvula', automacao: LISTA }
const NA_FICHA = { tipo: 'objeto', id: 'manivela' } as const

const cena = (): MapData => ({ ...createEmptyMap('m', 'M', 1000, 1000, 40), props: [MANIVELA, { ...MANIVELA, id: 'mesa', mobilia: 'mesa', automacao: undefined }], pins: [{ ...buildPin('alav', { x: 200, y: 200 }, 'alavanca'), automacao: LISTA }] })
const comoNoDisco = (map: MapData): string => serializeMap(deserializeMap(serializeMap(map)))

beforeEach(() => useMapStore.setState({ map: deserializeMap(serializeMap(cena())), past: [], future: [] }))

it('ligar, desligar e desfazer devolve o arquivo de antes; ligado, volta igual e o torto sai', () => {
  const antes = comoNoDisco(cena())
  // A lista "Ao acionar" já era do formato 6.
  expect(JSON.parse(antes)).toMatchObject({ versaoDoFormato: 6 })
  const loja = () => useMapStore.getState()

  // Na peça: "Nada" sem a cena ligada não deixa rastro no arquivo.
  loja().mudarAvisoDeUso(NA_FICHA, { jeito: 'ambos', someDepois: true })
  loja().mudarAvisoDeUso(NA_FICHA, { jeito: 'nada' })
  expect(serializeMap(loja().map)).toBe(antes)

  // Na cena, com a peça que diz "Nada": a escolha dela vence e fica gravada.
  loja().mudarAvisosDaCena({ jeito: 'contorno', cor: '#7cc8ff', perto: 4, someDepois: true })
  loja().mudarAvisoDeUso(NA_FICHA, { jeito: 'nada' })
  loja().mudarAvisoDeUso({ tipo: 'pino', id: 'alav' }, { jeito: 'seta', perto: 2 })
  const gravado = serializeMap(loja().map)
  expect(JSON.parse(gravado)).toMatchObject({ versaoDoFormato: 9, avisosDeUso: { jeito: 'contorno', cor: '#7cc8ff', perto: 4, someDepois: true } })
  const lido = deserializeMap(gravado)
  expect(serializeMap(lido)).toBe(gravado)
  expect(lido.props[0]?.avisoDeUso).toEqual({ jeito: 'nada' })
  expect(lido.pins[0]?.avisoDeUso).toEqual({ jeito: 'seta', perto: 2 })
  for (let i = 0; i < 5; i += 1) loja().undo()
  expect(serializeMap(loja().map)).toBe(antes)

  // O arquivo mexido à mão: o jeito que não existe sai, as casas vão à faixa, a peça sem acionar perde o campo, e o de fio some.
  const torto = cena()
  const deserializado = deserializeMap(
    JSON.stringify({
      ...torto,
      avisosDeUso: { jeito: 'piscar' },
      props: [{ ...MANIVELA, avisoDeUso: { jeito: 'seta', cor: 'azul', perto: 99, someDepois: 'sim' }, avisoUsado: 'sim', avisoNaTela: { jeito: 'seta' } }, { ...torto.props[1], avisoDeUso: { jeito: 'seta' }, avisoUsado: true }],
      pins: [{ ...torto.pins[0], avisoDeUso: 7, avisoNaTela: { jeito: 'seta' } }],
    }),
  )
  expect(deserializado.avisosDeUso).toBeUndefined()
  expect(deserializado.props.map((p) => [p.avisoDeUso, p.avisoUsado, p.avisoNaTela])).toEqual([[{ jeito: 'seta', perto: 10 }, undefined, undefined], [undefined, undefined, undefined]])
  expect(deserializado.pins[0]?.avisoDeUso ?? deserializado.pins[0]?.avisoNaTela).toBeUndefined()
})
