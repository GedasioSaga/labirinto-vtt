import { describe, expect, it } from 'vitest'
import { documentoNovo } from '../biblioteca'
import { lerDocumento } from '../leitor'
import { manchasDoCartaz, type BorraoDoCartaz } from './desenhoDoCartaz'
import { comoCartazNovo, letraDoValor, tituloDoCartaz } from './regrasDoCartaz'

/** O CARTAZ NOVO (volta 1 do conselho, 14/12/2026): o papel nasce velho, e o título da lista sai do nome ou do valor. */
describe('comoCartazNovo: o cartaz nasce de papel velho', () => {
  it('o cartaz novo nasce velho (manchas, dobras e borda gasta, sem rasgo); o documento antigo abre como estava', () => {
    const cartaz = comoCartazNovo(documentoNovo(1_700_000_000_000, 'doc_novo'))
    expect(cartaz.extras.desgaste).toEqual({ cor: null, manchas: 1, bordaQueimada: true, dobras: true, rasgos: false })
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

  it('a mancha do cartaz cai no papel limpo entre o fio e a foto, longe do texto e da dobra, em pedaços separados, em nenhuma semente', () => {
    // As caixas do cartaz, em % (x da largura, y da altura), com e sem nome: o texto e a moldura do retrato.
    const caixas = [
      { nome: 'título', x0: 12, x1: 88, y0: 6, y1: 17 },
      { nome: 'moldura do retrato', x0: 16, x1: 84, y0: 17, y1: 70 },
      { nome: 'VIVO OU MORTO', x0: 10, x1: 90, y0: 68, y1: 78 },
      { nome: 'nome', x0: 12, x1: 88, y0: 75, y1: 84 },
      { nome: 'valor', x0: 12, x1: 88, y0: 82, y1: 93 },
    ]
    // O fio fino da moldura e a borda da foto, em % da largura, do lado esquerdo (o direito é o espelho), e a folga entre eles e a mancha.
    const FIO_FINO = 8.1
    const FOTO = 18
    const FOLGA = 1
    const separados = (a: BorraoDoCartaz, b: BorraoDoCartaz): boolean => Math.abs(a.x - b.x) - a.rx - b.rx >= 1 || Math.abs(a.y - b.y) - a.ry - b.ry >= 1
    for (let semente = 0; semente < 400; semente++) {
      for (const nivel of [1, 3] as const) {
        const pedacos = manchasDoCartaz(semente, nivel)
        for (const p of pedacos) {
          // O centro nunca cai entre o fim da moldura do retrato e o VIVO OU MORTO.
          expect(p.y < 64 || p.y > 78, `semente ${semente}: centro em ${p.y.toFixed(1)}%`).toBe(true)
          // Nem na faixa da dobra horizontal (volta 5 do conselho).
          expect(p.y < 44 || p.y > 50, `semente ${semente}: centro na dobra, em ${p.y.toFixed(1)}%`).toBe(true)
          for (const c of caixas) {
            const cobre = p.x + p.rx > c.x0 && p.x - p.rx < c.x1 && p.y + p.ry > c.y0 && p.y - p.ry < c.y1
            expect(cobre, `semente ${semente}: um pedaço cobre ${c.nome}`).toBe(false)
          }
          expect(p.x - p.rx >= 1 && p.x + p.rx <= 99 && p.y - p.ry >= 1 && p.y + p.ry <= 99).toBe(true)
          // À vista no tamanho normal (volta 5): entre 12% e 15% de tinta por pedaço.
          expect(p.alfa).toBeGreaterThanOrEqual(0.12)
          expect(p.alfa).toBeLessThanOrEqual(0.15)
          // Volta 6: nenhuma parte encosta no fio fino da moldura (até 8,1%) nem na foto (de 18%), com folga de 1% da largura;
          // fica ao lado da foto e acima da dobra, de 20% a 40% da altura.
          const xDoLado = p.x < 50 ? p.x : 100 - p.x
          expect(xDoLado - p.rx >= FIO_FINO + FOLGA && xDoLado + p.rx <= FOTO - FOLGA, `semente ${semente}: um pedaço encosta no fio ou na foto`).toBe(true)
          expect(p.y - p.ry >= 20 && p.y + p.ry <= 40, `semente ${semente}: um pedaço fora de y 20-40%`).toBe(true)
        }
        // Dá para contar: cada borrão tem um grande, um pingo e pelo menos 2 menores.
        const borroes = nivel === 1 ? 1 : 3
        expect(pedacos.filter((p) => p.parte === 'grande')).toHaveLength(borroes)
        expect(pedacos.filter((p) => p.parte === 'pingo')).toHaveLength(borroes)
        expect(pedacos.filter((p) => p.parte === 'menor').length).toBeGreaterThanOrEqual(2 * borroes)
        // Pedaços que se veem separados (não uma bolota só): pelo menos um par com folga.
        expect(pedacos.some((a, i) => pedacos.some((b, j) => j > i && separados(a, b))), `semente ${semente}: um borrão só`).toBe(true)
      }
    }
  })
})
