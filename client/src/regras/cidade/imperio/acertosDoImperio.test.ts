import { expect, it } from 'vitest'
import { cidadeDoArquivo } from '../../../lib/doMapFile/cidadeDoArquivo'
import { createEmptyMap } from '../../../lib/mapFactory'
import { terrenoDeFabrica } from '../emVolta/escolhasDoTerreno'
import { frenteDaTempestade, poeiraNoPonto } from '../emVolta/raiosDaTempestade'
import { TEMPESTADE_DE_FABRICA, comATempestade, instanteDaTempestade, lerTempestade } from '../emVolta/tempestade'
import { cenaDoMapa, comACidade, contaDoGesto } from '../noMapa'
import { FABRICA_DO_IMPERIO } from './estilos'

it('a tempestade ligada a qualquer hora já está no céu, e a do arquivo de antes segue o relógio de sempre', () => {
  const vazio = createEmptyMap('t', 'T', 120, 90, 64)
  const { cidade } = comACidade(vazio, contaDoGesto(cenaDoMapa(vazio), { tipo: 'contornar', contorno: [[20, 20], [90, 20], [90, 70], [20, 70]], semente: 3, escolhas: { aperto: 0.8, torto: 0.3, tamanho: 0.5, becos: true, patio: true }, paleta: 'barro' }))
  if (cidade === undefined) throw new Error('sem cidade')
  const noFerro = { ...vazio, cidade: { ...cidade, terreno: terrenoDeFabrica('ferro') } }
  /** Quanto do mapa está debaixo dela, `depois` segundos depois de ligada. */
  const coberto = (ligadaEm: number, depois: number): number => {
    const posta = lerTempestade(comATempestade(noFerro, { ...TEMPESTADE_DE_FABRICA, ligada: true }, ligadaEm * 1000).ambiente?.tempestadeDeFerro) ?? TEMPESTADE_DE_FABRICA
    const onde = frenteDaTempestade(instanteDaTempestade((ligadaEm + depois) % 3600, posta), posta.velocidade, [1, 0], 120, 90)
    return Array.from({ length: 120 }, (_, x) => poeiraNoPonto(onde, x, 45)).filter((p) => p > 0.3).length / 120
  }
  // Uma volta inteira dela dura menos que isto: numa destas horas o céu estaria limpo.
  for (let hora = 1; hora < 3600; hora += 7) expect(coberto(hora, 1), `ligada aos ${hora} s`).toBeGreaterThan(0.3)
  expect(instanteDaTempestade(123, { ...TEMPESTADE_DE_FABRICA })).toBe(123)
})

it('a cidade que ficou só com monumentos volta com eles do arquivo', () => {
  const vazio = createEmptyMap('m', 'M', 80, 80, 64)
  const comRua = comACidade(vazio, contaDoGesto(cenaDoMapa(vazio), { tipo: 'contornar', contorno: [[10, 10], [70, 10], [70, 70], [10, 70]], semente: 3, escolhas: { aperto: 0.8, torto: 0.3, tamanho: 0.5, becos: true, patio: true }, paleta: 'barro' }))
  if (comRua.cidade === undefined) throw new Error('sem cidade')
  const so = { ...comRua, cidade: { ...comRua.cidade, imperio: FABRICA_DO_IMPERIO, bairros: [], casas: [], quintal: [], monumentos: [{ id: 900, tipo: 'templo' as const, x: 40, y: 40, giro: 0, w: 24, d: 30 }] } } // as const: o tipo do monumento
  const volta = cidadeDoArquivo(JSON.parse(JSON.stringify(so.cidade)))
  expect(volta.cidade?.monumentos?.map((m) => [m.tipo, m.x, m.y])).toEqual([['templo', 40, 40]])
})
