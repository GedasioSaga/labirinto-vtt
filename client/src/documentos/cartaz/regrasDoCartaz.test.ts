import { describe, expect, it } from 'vitest'
import { documentoNovo } from '../biblioteca'
import { lerDocumento } from '../leitor'
import { comoCartazNovo, letraDoValor, tituloDoCartaz } from './regrasDoCartaz'

/** O CARTAZ NOVO (volta 1 do conselho, 14/12/2026): o papel nasce velho, e o título da lista sai do nome ou do valor. */
describe('comoCartazNovo: o cartaz nasce de papel velho', () => {
  it('o cartaz novo nasce com desgaste leve (manchas e dobras, sem queima nem rasgo); o documento antigo abre como estava', () => {
    const cartaz = comoCartazNovo(documentoNovo(1_700_000_000_000, 'doc_novo'))
    expect(cartaz.extras.desgaste).toEqual({ cor: null, manchas: 1, bordaQueimada: false, dobras: true, rasgos: false })
    const antigo = lerDocumento({ id: 'doc_antigo', versao: 2, papel: 'cartaz', cartaz: { valor: '10' } })
    expect(antigo?.extras.desgaste).toEqual({ cor: null, manchas: 0, bordaQueimada: false, dobras: false, rasgos: false })
  })

  it('sem nome, a lista chama o cartaz pelo valor; o valor de 13 letras cabe na letra do título', () => {
    expect(tituloDoCartaz({ nome: '', valor: '1500000' })).toBe('Procurado: 1.500.000')
    expect(tituloDoCartaz({ nome: 'Ruivo', valor: '1500000' })).toBe('Procurado: Ruivo')
    expect(tituloDoCartaz({ nome: '', valor: '' })).toBe('Cartaz de procurado')
    // 1.500.000.000 na serifada pesada: 10 algarismos de ~0,62 em e 3 pontos de ~0,28 em, na largura útil de ~72 cqi.
    expect(letraDoValor('1.500.000.000') * (10 * 0.62 + 3 * 0.28)).toBeLessThanOrEqual(72)
  })
})
