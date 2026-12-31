/** A loja que nasce agora vende sozinha e continua loja vazia, também depois de salvar e abrir; a de antes da vitrine segue como era. Apagar uma faixa da amizade não esconde as coisas dela. */
import { expect, it } from 'vitest'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { createEmptyMap } from '../../lib/mapFactory'
import { lojaParaJogador } from '../../lib/loja'
import type { LojaDoMestre, LojaItem, MapData, Pin } from '../../types/map'
import { CASA_DE_FABRICA, comACasaMudada } from './casa'
import { lojaDoMestre, mudarACasa } from './doMestre'
import { temVitrine } from './naTela'
import { comALista, ehLoja, regrasDaLoja } from './regrasDoPino'

const PONTO: Pin = { id: 'banca', x: 0, y: 0, kind: 'exclamacao', description: '', image: null }
const CORDA: LojaItem = { id: 'corda', nome: 'Corda', preco: '20' }
const FITA: LojaItem = { id: 'fita', nome: 'Fita', preco: '' }
const comPonto = (pin: Pin): MapData => deserializeMap(serializeMap({ ...createEmptyMap('m', 'Vila', 1000, 1000, 50), pins: [pin] }))
/** A lista muda no ponto, e o mapa vai ao arquivo e volta. */
const mudada = (map: MapData, loja: LojaItem[] | undefined): MapData => comPonto({ ...map.pins[0], ...comALista(map, map.pins[0], loja) })
const espera = (map: MapData): boolean => regrasDaLoja(map, map.pins[0]).esperaVoce.liga

it('a nova nasce vazia, continua loja no arquivo e vende sozinha; a antiga espera o mestre e dá de graça o sem preço, também depois de esvaziada ou aberta na vitrine', () => {
  const nova = mudada(comPonto(PONTO), [])
  expect([ehLoja(nova.pins[0]), temVitrine(nova.pins[0]), espera(nova)]).toEqual([true, true, false])
  expect(espera(mudada(nova, [CORDA]))).toBe(false)
  expect(ehLoja(mudada(nova, undefined).pins[0]), 'tirar a loja tira a vitrine').toBe(false)

  const antiga = comPonto({ ...PONTO, loja: [CORDA, FITA] })
  expect([antiga.pins[0].vitrine, espera(antiga), lojaParaJogador(antiga.pins[0])?.map((i) => i.preco)]).toEqual([undefined, true, ['20', '0']])
  expect(espera(mudada(mudada(antiga, []), [CORDA]))).toBe(true)
  const { itens, vitrine } = lojaDoMestre(antiga, antiga.pins[0])
  expect(lojaParaJogador({ ...antiga.pins[0], loja: itens, vitrine })?.map((i) => i.preco), 'o primeiro toque na vitrine não esconde nada').toEqual(['20', '0'])

  // A coisa de uma faixa apagada passa para a de baixo: quem já era dessa faixa continua a vê-la.
  const { faixas } = CASA_DE_FABRICA.amizade
  const guardadas: LojaDoMestre = { nome: 'Banca', itens: [{ ...CORDA, faixa: 'f2' }, { ...FITA, faixa: 'f1' }], vitrine: {} }
  const sem = (loja: LojaDoMestre, id: string) => mudarACasa(loja, comACasaMudada(undefined, { amizade: { faixas: faixas.filter((f) => f.id !== id) } }))
  expect(sem(guardadas, 'f2').itens.map((i) => i.faixa)).toEqual(['f1', 'f1'])
  expect(sem(guardadas, 'f1').itens.map((i) => i.faixa), 'a de baixo é a primeira: todo mundo vê').toEqual(['f2', undefined])
  const comNova = comACasaMudada(undefined, { amizade: { faixas: [...faixas, { id: 'nova', nome: 'Jurada', de: 90, desconto: 0, folga: 0 }] } })
  const deFabrica = mudarACasa({ nome: 'Banca', itens: [{ ...CORDA, faixa: 'nova' }], vitrine: { casa: comNova } }, undefined)
  expect([deFabrica.itens[0].faixa, deFabrica.vitrine.casa], 'voltar ao de fábrica também não esconde').toEqual(['f3', undefined])
})
