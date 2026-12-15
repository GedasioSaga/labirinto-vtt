import { describe, expect, it } from 'vitest'
import { lerDocumento } from '../leitor'
import { cartazPadrao } from './regrasDoCartaz'

/** O CARTAZ DE PROCURADO (pedido do dono de 14/12/2026, plano `docs/planos/mecanicas-novas/PLANO.md` §4): a leitura do disco. */
describe('lerDocumento: o cartaz de procurado', () => {
  it('cartaz torto abre sem quebrar: o campo torto vira o padrão, o texto para no teto e o valor fica só com dígitos', () => {
    const torto = lerDocumento({
      id: 'doc_cartaz',
      versao: 3,
      papel: 'cartaz',
      cartaz: { valor: '12a', cor: 'vermelho', nome: `  ${'N'.repeat(60)}  `, titulo: 7, rodape: { ligado: false, texto: 'SÓ VIVO' }, moeda: { ligado: 'sim', texto: 'moedas' }, tinta: '#123' },
    })
    expect(torto?.papel).toBe('cartaz')
    expect(torto?.cartaz).toEqual({
      valor: '',
      cor: cartazPadrao().cor,
      nome: 'N'.repeat(40),
      titulo: { ligado: true, texto: '' },
      rodape: { ligado: false, texto: 'SÓ VIVO' },
      moeda: { ligado: false, texto: 'moedas' },
      tinta: null,
    })
    // Zeros à esquerda saem; 17 dígitos passam do teto e o valor volta vazio (cortar mudaria a recompensa).
    expect(lerDocumento({ id: 'doc_zeros', papel: 'cartaz', cartaz: { valor: '000150' } })?.cartaz?.valor).toBe('150')
    expect(lerDocumento({ id: 'doc_longo', papel: 'cartaz', cartaz: { valor: '1'.repeat(17) } })?.cartaz?.valor).toBe('')
    // Papel cartaz sem o cartaz (arquivo editado à mão): o cartaz novo.
    expect(lerDocumento({ id: 'doc_sem', papel: 'cartaz', cartaz: 'x' })?.cartaz).toEqual(cartazPadrao())
  })

  it('documento de antes do cartaz abre igual: sem a chave cartaz, e o papel que ele não conhece cai no alfinete', () => {
    const antigo = lerDocumento({ id: 'doc_v2', versao: 2, titulo: 'Bilhete', papel: 'carta', extras: { letra: 'maquina' } })
    expect(antigo?.papel).toBe('carta')
    expect(antigo).not.toHaveProperty('cartaz')
    expect(lerDocumento({ id: 'doc_futuro', papel: 'mural' })?.papel).toBe('alfinete')
  })
})
