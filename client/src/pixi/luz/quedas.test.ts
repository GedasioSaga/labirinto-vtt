import type { Texture } from 'pixi.js'
import { expect, it } from 'vitest'
import { criarQuedaViva, texturaPintada } from './quedas'
import { quedaComRealce, tomaODaTinta } from './realce'

const bytesDe = (textura: Texture): number[] => Array.from(textura.source.resource as Uint8Array) // as: `criarTexturaRedonda` só usa Uint8Array

it('a queda redonda, pintada de 8 em 8 pontos, tem os mesmos bytes da pintada ponto a ponto, no realce em que nasce e no trocado', () => {
  const pontoAPonto = (realce: number): number[] =>
    bytesDe(
      texturaPintada((t) => {
        const queda = quedaComRealce(t, realce)
        return [queda, tomaODaTinta(queda, realce)]
      }),
    )
  const viva = criarQuedaViva(0.6)
  expect(bytesDe(viva.textura)).toEqual(pontoAPonto(0.6))
  viva.pintar(0.25)
  expect(bytesDe(viva.textura)).toEqual(pontoAPonto(0.25))
})
