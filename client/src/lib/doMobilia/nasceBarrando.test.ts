import { describe, expect, it } from 'vitest'
import { criarMovel, ehMovelQueBarra, nasceBarrando } from './catalogo'

describe('"Barra a passagem" nasce desligado', () => {
  it('móvel novo nasce solto; torre, montanha e mastro nascem barrando; o que já estava no mapa sem a escolha continua como era', () => {
    const novo = (tipo: Parameters<typeof criarMovel>[0]) => criarMovel(tipo, { x: 0, y: 0 }, 50, 'movel')
    for (const tipo of ['carroca', 'catapulta', 'arvoreSeca', 'tanqueDeVidro'] as const) {
      expect(novo(tipo).barraPassagem, tipo).toBe(false)
      expect(nasceBarrando(tipo), tipo).toBe(false)
      // Objeto antigo, gravado sem o campo: segue barrando.
      expect(ehMovelQueBarra(tipo), tipo).toBe(true)
    }
    for (const tipo of ['torreDePedra', 'montanhaGrande', 'mastroDeSinais', 'muroDeFogo'] as const) {
      expect(novo(tipo).barraPassagem, tipo).toBeUndefined()
      expect(nasceBarrando(tipo), tipo).toBe(true)
    }
  })
})
