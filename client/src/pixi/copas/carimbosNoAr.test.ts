/** O QUE ESTÁ NO AR (22/12/2026, item 16): a sombra da nuvem e o facho de luz passam por cima de tudo, com a copa ligada ou não. */
import { expect, it } from 'vitest'
import { Sprite, Texture, type Container } from 'pixi.js'
import { QUADRO_DO_IMPORTADO } from '../../carimbos/arte'
import type { Carimbo } from '../../types/map'
import { createCarimbosComCopas } from './carimbosComCopas'

const carimbo = (id: string, tipo: string, y: number): Carimbo => ({ id, tipo, x: 100, y, tamanho: 60, giro: 0 })

/** A que altura do mapa está cada carimbo desenhado ali: é por ela que o teste sabe quem é. */
function alturasDosSprites(raiz: Container): number[] {
  return raiz.children.flatMap((filho) => (filho instanceof Sprite ? [Math.round(filho.y)] : alturasDosSprites(filho))).sort((a, b) => a - b)
}

it('a sombra da nuvem sai na faixa das copas, por cima dos móveis; o pinheiro e a copa, onde a cobertura mandar', () => {
  let faixaVisivel = false
  const r = createCarimbosComCopas({
    assar: () => ({ corpo: new Texture(), quadro: QUADRO_DO_IMPORTADO, sombra: null, chao: false }),
    aoMudarAsCopas: (visivel) => {
      faixaVisivel = visivel
    },
  })
  const nuvem = carimbo('nuvem', 'sombra-de-nuvem', 100)
  const pedra = carimbo('pedra', 'pedra-media', 200)
  const copa = carimbo('copa', 'copa-redonda', 300)
  const entrada = { cena: 'c', mapa: { width: 20, height: 20, grid: 60 }, importados: undefined, carimbos: [nuvem, pedra, copa] }

  r.atualizar(entrada)
  expect(alturasDosSprites(r.copas), 'copa desligada: só a nuvem sobe').toEqual([100])
  expect(alturasDosSprites(r.camada)).toEqual([200, 300])
  expect(faixaVisivel).toBe(true)

  r.atualizar({ ...entrada, copa: { ligada: true, forca: 100, clareira: 2 } })
  expect(alturasDosSprites(r.copas), 'ligada: a árvore sobe também').toEqual([100, 300])

  r.mostrarPrevia([carimbo('facho', 'facho-de-luz', 400)], new Set(), undefined)
  expect(alturasDosSprites(r.copas), 'a prévia já nasce por cima').toEqual([100, 300, 400])
  r.limparPrevia()

  r.atualizar({ ...entrada, carimbos: [pedra] })
  expect(alturasDosSprites(r.copas)).toEqual([])
  expect(faixaVisivel, 'sem nada em cima, a faixa se esconde').toBe(false)
  r.destruir()
})
