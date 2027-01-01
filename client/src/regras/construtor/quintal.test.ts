/** O QUINTAL DO CONSTRUTOR NO MAPA: o que o mestre desenhou aparece no quintal da cidade e sobrevive ao gesto de outra ferramenta. */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData } from '../../types/map'
import { lerBlocoDoQuintal, type PecaDoQuintal } from '../cidade/blocoDoQuintal'
import type { Ponto } from '../cidade/contas'
import { N } from '../cidade/modelos'
import { cenaDoMapa, comACidade, contaDoGesto } from '../cidade/noMapa'
import { porBairro } from './bairro'
import { crescer } from './casas'
import { abrirDoMapa } from './combinar'
import { paraHoje } from './paraHoje'
import { ateOFim } from './prontas'

const PRACA: readonly Ponto[] = [[4, 4], [17, 5], [15, 16], [5, 14]]
const areaDe = (p: readonly Ponto[]): number => Math.abs(p.reduce((soma, [x, y], k) => soma + x * p[(k + 1) % p.length][1] - y * p[(k + 1) % p.length][0], 0)) / 2
const quintal = (map: MapData): PecaDoQuintal[] => (map.cidade?.quintal ?? []).flatMap(lerBlocoDoQuintal)
const pedra = (map: MapData): number => quintal(map).reduce((soma, p) => soma + (p.tipo === 'retalho' && p.qual === 'praca' ? areaDe(p.p) : 0), 0)

it('a praça desenhada vira chão inteiro, a casa do bairro novo tem o quintal dela, e outra ferramenta não apaga nada disso', () => {
  const vazio = createEmptyMap('m', 'Mapa', 90, 70, 50)
  const aqui = ateOFim(abrirDoMapa(vazio))
  const { mesa } = aqui.cidade
  mesa.gesto('Praça', () => mesa.poe('areas', { id: mesa.novoId(), tipo: 'praca', p: PRACA, semente: 4 }))
  const soPraca = paraHoje(vazio, aqui, aqui.cidade)
  // Cortada em quadrados, ela continua do tamanho que ele desenhou.
  expect(pedra(soPraca.map)).toBeCloseTo(areaDe(PRACA), 0)

  const bairro: readonly Ponto[] = [[26, 8], [80, 8], [80, 60], [26, 60]]
  expect(porBairro(aqui.cidade, bairro, { tipo: 'simples', estilo: 'medieval', tracado: 'torto' }).ok).toBe(true)
  while (crescer(aqui.cidade, 200).length > 0);
  const { map } = paraHoje(soPraca.map, soPraca, aqui.cidade)
  const casas = map.cidade?.casas ?? []
  const puxados = quintal(map).filter((p) => p.tipo === 'puxado').length
  expect([casas.length > 20, puxados > 4]).toEqual([true, true])

  const semAlgumas = comACidade(map, contaDoGesto(cenaDoMapa(map), { tipo: 'apagarCasas', casas: casas.slice(0, 8).map((c) => c[N]) }))
  expect(semAlgumas.cidade?.casas.length).toBe(casas.length - 8)
  expect(pedra(semAlgumas)).toBeCloseTo(areaDe(PRACA), 0)
  expect(quintal(semAlgumas).filter((p) => p.tipo === 'puxado').length).toBeGreaterThan(puxados / 2)
})
