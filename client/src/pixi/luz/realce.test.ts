/**
 * ITEM 10 (22/12/2026): no tema Escuro, a madeira e a pedra perto da chama ficam mais quentes que longe dela, sem estourar.
 * A conta de um pixel, como o mapa de luz a faz: a pintura x (a tinta que sobrou + o claro) x o ganho por cima.
 */
import { describe, expect, it } from 'vitest'
import { LUZ_DOS_OBJETOS } from '../../lib/luzDoFogo'
import { LUZ_VIVA_PADRAO, forcaDaLuzViva } from '../../lib/luzViva'
import { TEMAS_DO_AMBIENTE } from '../../lib/temasDoAmbiente'
import { corViva, ganhoDoRealce, quedaComRealce, tomaODaTinta } from './realce'

type Cor = readonly [number, number, number]
const canais = (cor: number): Cor => [(cor >> 16) & 255, (cor >> 8) & 255, cor & 255]

/** O chão de tábua e a laje da cripta, como saem no claro do dia. */
const CHAO: Readonly<Record<string, Cor>> = { madeira: [168, 149, 118], pedra: [92, 90, 85] }

/** A cor na tela de um chão a `t` do alcance da chama (0 = nela, 1 = onde a luz acaba). */
function naTela(chao: Cor, t: number, realce: number): number[] {
  const tema = TEMAS_DO_AMBIENTE.find(({ id }) => id === 'escuro')
  const fogueira = LUZ_DOS_OBJETOS.fogueira
  if (tema === undefined || fogueira === undefined) throw new Error('sem o tema Escuro ou a luz da fogueira')
  const tinta = canais(Number.parseInt(tema.cor.slice(1), 16)).map((c) => 1 + (c / 255 - 1) * tema.forca)
  const queda = quedaComRealce(t, realce)
  const cobre = realce > 0 ? tomaODaTinta(queda, realce) * fogueira.forca : 0
  return canais(corViva(fogueira.cor, realce)).map((c, i) => {
    const claro = (c / 255) * queda * fogueira.forca
    return chao[i] * Math.min(1, tinta[i] * (1 - cobre) + claro) * (1 + claro * ganhoDoRealce(realce))
  })
}

describe('o realce da luz no tema Escuro', () => {
  it('a madeira e a pedra ficam mais quentes perto da chama do que longe, e mais que na luz de antes, sem estourar', () => {
    const realce = forcaDaLuzViva(LUZ_VIVA_PADRAO, 'realce')
    const calor = ([r, , b]: number[]): number => r / b
    for (const chao of Object.values(CHAO)) {
      const perto = naTela(chao, 0.2, realce)
      const longe = naTela(chao, 1, realce)
      expect(calor(perto) / calor(longe)).toBeGreaterThan(1.4)
      expect(calor(perto) / calor(naTela(chao, 0.2, 0))).toBeGreaterThan(1.3)
      expect(Math.max(...naTela(chao, 0, 1))).toBeLessThan(250)
      // Longe da luz o realce não encosta: a mesma cor de antes.
      expect(longe).toEqual(naTela(chao, 1, 0))
    }
  })
})
