/**
 * O CENSO PREGUIÇOSO (Cidade viva, B1): a régua é a prova do protótipo aprovado
 * (`docs/design/imersao/populacao/provas/censo.test.js`, 5 de 5) mais o aceite da B1: mesma semente dá a mesma pessoa,
 * a 2ª consulta não duplica, a memória volta depois de salvar e ler, o disco não guarda nome, o salvar e o ler passam
 * pelo leitor tolerante e a repartição dos moradores fecha a conta.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { type Cidade, MORADORES_DA_CIDADE_PADRAO, MORADORES_MAXIMOS_DA_CIDADE, MORADORES_MINIMOS_DA_CIDADE, type PopulacaoDaCampanha, type Zona } from '../../types/populacao'
import { aparenciaDe, consultar, esquecer, lembrancas, lembrar, lerPopulacao, limitarMoradores, memoriaDaSessao, moradorDaVaga, moradoresDasZonasNovas, pessoaDoCenso, repartirMoradores, salvar } from './censo'

afterEach(() => {
  vi.restoreAllMocks()
})

const MERCADO: Zona = { id: 'mercado', nome: 'Mercado', uso: 'comercio', padrao: 'medio', moradores: 1100 }
const FAVELA: Zona = { id: 'favela', nome: 'Favela', uso: 'moradia', padrao: 'pobre', moradores: 1400 }
const VAU: Cidade = { id: 'cid_vau', nome: 'Vila do Vau', semente: 'vila-do-vau', epoca: 'medieval', moradores: 5000, zonas: [MERCADO, FAVELA], consultados: [], cenas: [] }

/** A cidade depois de uma consulta que tem de dar certo. */
function consultada(cidade: Cidade, zona: string, n: number, sessao: number): Cidade {
  const r = consultar(cidade, { zona, n }, sessao)
  if (!r.ok) throw new Error(`a consulta de ${zona}:${n} foi recusada: ${r.motivo}`)
  return r.cidade
}

describe('a pessoa derivada', () => {
  it('mesma semente + mesma zona + mesmo n = a mesma pessoa (nome, ofício, aparência); outra semente ou outro n = outra', () => {
    const outraCopia: Cidade = { ...VAU, zonas: [{ ...MERCADO }] }
    for (const n of [0, 321, 1099]) {
      const a = pessoaDoCenso(VAU, MERCADO, n)
      expect(pessoaDoCenso(outraCopia, MERCADO, n)).toEqual(a)
      expect({ pele: a.rosto.pele, cabelo: a.rosto.cabelo, roupa: a.rosto.roupa }, 'o boneco e o retrato têm a mesma cara').toEqual(aparenciaDe(VAU.semente, MERCADO.id, n))
    }
    expect(pessoaDoCenso(VAU, MERCADO, 1)).not.toEqual(pessoaDoCenso(VAU, MERCADO, 2))
    expect(pessoaDoCenso(VAU, MERCADO, 1)).not.toEqual(pessoaDoCenso({ ...VAU, semente: 'outra-cidade' }, MERCADO, 1))
    // A régua: o mesmo sorteio do protótipo (censo.js) dá o mesmo nome, idade, jeito, casa e rosto.
    const eulalia = pessoaDoCenso(VAU, MERCADO, 321)
    expect(eulalia).toMatchObject({ id: 'mercado:321', nome: 'Eulália Mourão', dela: true, idade: 23, traco: 'vende fiado e cobra com juros', casa: 'Rua das Bancas, 34' })
    expect(eulalia.rosto).toEqual({ pele: 1, cabelo: 5, roupa: 588, corte: 0, olhos: 2, barba: false, grisalho: false })
    expect(pessoaDoCenso(VAU, FAVELA, 13)).toMatchObject({ nome: 'Fausto Sardinha', idade: 38, rosto: { barba: true } })
    expect(moradorDaVaga(VAU.semente, MERCADO, 'praca', 5), 'a vaga da área aponta para o mesmo morador do protótipo').toBe(24)
  })

  it('a época troca os nomes sem trocar o resto do sorteio', () => {
    const moderna = pessoaDoCenso({ ...VAU, epoca: 'moderno' }, MERCADO, 321)
    const medieval = pessoaDoCenso(VAU, MERCADO, 321)
    expect(moderna.nome).not.toBe(medieval.nome)
    expect({ dela: moderna.dela, idade: moderna.idade, rosto: moderna.rosto }).toEqual({ dela: medieval.dela, idade: medieval.idade, rosto: medieval.rosto })
  })
})

describe('consultar, lembrar e esquecer', () => {
  it('gerar não guarda; a 1ª consulta guarda, a 2ª não duplica; trocar o uso não muda nome nem ofício de quem foi consultado', () => {
    for (let n = 0; n < 200; n += 1) pessoaDoCenso(VAU, MERCADO, n)
    expect(VAU.consultados, 'gerar 200 pessoas não guarda ninguém').toEqual([])
    const r1 = consultar(VAU, { zona: 'mercado', n: 77 }, 1)
    expect(r1.ok && r1.nova).toBe(true)
    if (!r1.ok) return
    expect(r1.cidade.consultados).toEqual([{ zona: 'mercado', n: 77, oficio: r1.pessoa.oficio, desde: 1, vista: 1, memorias: [] }])
    const r2 = consultar(r1.cidade, { zona: 'mercado', n: 77 }, 2)
    expect(r2.ok && !r2.nova).toBe(true)
    if (!r2.ok) return
    expect(r2.cidade.consultados, 'a 2ª consulta só marca a sessão em que foi vista').toEqual([{ ...r1.cidade.consultados[0], vista: 2 }])
    expect(r2.pessoa).toEqual(r1.pessoa)
    // O mestre troca o Mercado por um Porto: quem o grupo conhece fica com o mesmo nome e o mesmo emprego.
    const virouPorto: Cidade = { ...r2.cidade, zonas: [{ ...MERCADO, uso: 'porto' }, FAVELA] }
    const depois = pessoaDoCenso(virouPorto, virouPorto.zonas[0], 77)
    expect({ nome: depois.nome, oficio: depois.oficio }).toEqual({ nome: r1.pessoa.nome, oficio: r1.pessoa.oficio })
    expect(consultar(VAU, { zona: 'lua', n: 1 }, 1)).toEqual({ ok: false, motivo: 'semZona' })
    expect(consultar(VAU, { zona: 'mercado', n: 1100 }, 1)).toEqual({ ok: false, motivo: 'foraDosMoradores' })
  })

  it('uma linha de memória por sessão: vazio apaga a desta sessão, o longo é cortado; esquecer tira do censo', () => {
    let vau = consultada(VAU, 'favela', 3, 1)
    const fausto = { zona: 'favela', n: 3 }
    vau = lembrar(vau, fausto, 'a'.repeat(400), 1) ?? vau
    expect(memoriaDaSessao(vau, fausto, 1)).toHaveLength(140)
    vau = lembrar(vau, fausto, '   ', 1) ?? vau
    expect(memoriaDaSessao(vau, fausto, 1)).toBe('')
    expect(lembrar(vau, { zona: 'favela', n: 4 }, 'oi', 1), 'quem não foi consultado não lembra').toBeNull()
    expect(esquecer(vau, fausto).consultados).toEqual([])
  })
})

describe('o disco', () => {
  it('a lembrança volta depois de salvar e ler; o JSON não guarda o nome da pessoa, só o que o contrato pede', () => {
    let vau = consultada(VAU, 'mercado', 321, 1)
    const eulalia = { zona: 'mercado', n: 321 }
    vau = lembrar(vau, eulalia, '  vocês   pagaram a rodada ', 1) ?? vau
    const pessoa = pessoaDoCenso(vau, MERCADO, 321)
    const disco = JSON.stringify(salvar({ sessao: 2, cidades: [vau] }))
    for (const derivado of [pessoa.nome, pessoa.primeiro, pessoa.casa, pessoa.traco]) expect(disco, 'nada derivado vai ao disco').not.toContain(derivado)
    // O ofício do dia da consulta vai, de propósito (decisão 4 do plano e `Consultado.oficio` do contrato).
    expect(JSON.parse(disco)).toEqual({ sessao: 2, cidades: [{ ...VAU, consultados: [{ zona: 'mercado', n: 321, oficio: pessoa.oficio, desde: 1, vista: 1, memorias: [{ sessao: 1, texto: 'vocês pagaram a rodada' }] }] }] })
    const aberta = lerPopulacao(JSON.parse(disco))
    const vauAberta = aberta?.cidades[0]
    expect(aberta?.sessao).toBe(2)
    if (vauAberta === undefined) throw new Error('a população não voltou do disco')
    const volta = consultar(vauAberta, eulalia, 2)
    expect(volta.ok && !volta.nova, 'não é gente nova: já estava no censo').toBe(true)
    if (volta.ok) expect(volta.pessoa).toEqual(pessoa)
    expect(lembrancas(vauAberta, eulalia, 2)).toEqual([{ sessao: 1, texto: 'vocês pagaram a rodada' }])
    expect(memoriaDaSessao(vauAberta, eulalia, 2), 'a sessão 2 começa sem linha nova').toBe('')
  })

  it('o salvar e o ler passam pelo leitor tolerante: o consultado torto sai com aviso e o resto vale', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const vau = consultada(consultada(VAU, 'mercado', 5, 1), 'favela', 9, 1)
    const populacao: PopulacaoDaCampanha = { sessao: 1, cidades: [vau] }
    const salvo = salvar(populacao)
    const torto = { ...salvo, cidades: salvo.cidades.map((c) => ({ ...c, consultados: [...c.consultados, { zona: 'lua', n: 1, oficio: 'Ninguém', desde: 1, vista: 1, memorias: [] }] })) }
    expect(lerPopulacao(JSON.parse(JSON.stringify(torto)))).toEqual(populacao)
    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('"populacao.cidades[0].consultados"'))
  })
})

describe('a repartição dos moradores pelas zonas', () => {
  it('soma exatamente o total com 1, 3 e 10 zonas de pesos diferentes, nos totais de 5.000, 10 (o piso) e 50.000', () => {
    const casos: number[][] = [[7], [3, 1, 1], [1, 2, 3, 4, 5, 6, 7, 8, 9, 13]]
    for (const total of [MORADORES_DA_CIDADE_PADRAO, MORADORES_MINIMOS_DA_CIDADE, MORADORES_MAXIMOS_DA_CIDADE]) {
      for (const pesos of casos) {
        const partes = repartirMoradores(total, pesos)
        expect(partes).toHaveLength(pesos.length)
        expect(partes.reduce((s, p) => s + p, 0), `${total} em ${pesos.length} zonas`).toBe(total)
        expect(partes.every((p) => Number.isInteger(p) && p >= 0)).toBe(true)
      }
    }
    // A cidade sem zona que ganha 3 de uma vez reparte os moradores dela inteiros; a que já tem zona não mexe nas antigas.
    const novas = moradoresDasZonasNovas({ ...VAU, zonas: [] }, [MERCADO, FAVELA, { ...MERCADO, uso: 'templo' }])
    expect(novas.reduce((s, p) => s + p, 0)).toBe(VAU.moradores)
    expect(moradoresDasZonasNovas(VAU, [{ ...MERCADO, uso: 'porto' }])).toHaveLength(1)
  })
})

describe('a vila pequena (Cidade viva, parte 6, fatia a)', () => {
  const soma = (partes: readonly number[]): number => partes.reduce((s, p) => s + p, 0)
  const numeroDaCasa = (casa: string): number => Number(casa.slice(casa.lastIndexOf(',') + 1))

  it('a vila de 10 fica com 10 (não 100); 10 em 1 e em 3 zonas soma 10; a rua vai até os moradores da zona, no mínimo 3', () => {
    expect(limitarMoradores(10)).toBe(10)
    expect(limitarMoradores(20)).toBe(20)
    expect(limitarMoradores(3), 'abaixo do piso, o piso').toBe(10)
    expect(repartirMoradores(10, [7])).toEqual([10])
    const tres = repartirMoradores(10, [3, 1, 1])
    expect(soma(tres)).toBe(10)
    expect(tres).toEqual([6, 2, 2])
    const vila: Cidade = { ...VAU, moradores: 10, zonas: [] }
    expect(soma(moradoresDasZonasNovas(vila, [MERCADO, FAVELA, { ...MERCADO, uso: 'templo' }])), 'a vila sem zona que ganha 3 reparte os 10').toBe(10)

    const casaDez: Zona = { ...MERCADO, moradores: 10 }
    const casaUm: Zona = { ...MERCADO, moradores: 1 }
    for (let n = 0; n < 10; n += 1) {
      expect(numeroDaCasa(pessoaDoCenso(vila, casaDez, n).casa), `casa de ${n} na zona de 10`).toBeLessThanOrEqual(10)
      expect(numeroDaCasa(pessoaDoCenso(vila, casaUm, n).casa), `casa de ${n} na zona de 1`).toBeLessThanOrEqual(3)
      // Só o número muda: o nome e o rosto são os mesmos da zona grande (o sorteio gasta o mesmo tanto).
      expect(pessoaDoCenso(vila, casaDez, n).nome).toBe(pessoaDoCenso(VAU, MERCADO, n).nome)
    }
    const numerosDaGrande = Array.from({ length: 100 }, (_, n) => numeroDaCasa(pessoaDoCenso(VAU, MERCADO, n).casa))
    expect(Math.max(...numerosDaGrande), 'a zona de 1.100 segue com a rua até 60').toBeGreaterThan(10)
    expect(Math.max(...numerosDaGrande)).toBeLessThanOrEqual(60)
  })
})
