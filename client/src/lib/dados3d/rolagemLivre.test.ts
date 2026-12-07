import { describe, expect, it } from 'vitest'
import { planoDaRolagemLivre, textoDoCorpo } from './rolagemLivre'

// E6 do plano (tmp/dado-de-teste/plano.md, seção 5): a rolagem livre da sala vira a mesa 3D com os valores que o host
// mandou. O d100 é o par dezena + unidade; acima de 12 corpos, a conta mostra "+N" e soma todos.
describe('dados 3D: a rolagem livre da sala na mesa', () => {
  it('o d100 vira dezena + unidade: 100 é "00" e "0", 37 é "30" e "7"', () => {
    const cem = planoDaRolagemLivre([100], 100)
    expect(cem.plano.corpos.map(textoDoCorpo)).toEqual(['00', '0'])
    expect(cem.visiveis).toEqual([{ valor: 100, texto: '100', detalhe: '00 + 0' }])
    const trintaESete = planoDaRolagemLivre([37], 100)
    expect(trintaESete.plano.corpos.map(textoDoCorpo)).toEqual(['30', '7'])
    expect(trintaESete.visiveis).toEqual([{ valor: 37, texto: '37', detalhe: '30 + 7' }])
  })

  it('20 dados: 12 na mesa e "+8" com a soma dos que ficaram fora', () => {
    const vinte = Array.from({ length: 20 }, (_, i) => 1 + (i % 6))
    const plano = planoDaRolagemLivre(vinte, 6)
    expect(plano.plano.corpos).toHaveLength(12)
    expect(plano.visiveis.map((d) => d.valor)).toEqual(vinte.slice(0, 12))
    expect(plano.mais).toEqual({ quantos: 8, soma: vinte.slice(12).reduce((s, v) => s + v, 0) })
    expect(planoDaRolagemLivre([3, 4], 6).mais).toBeNull()
  })
})
