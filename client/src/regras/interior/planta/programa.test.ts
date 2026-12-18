import { describe, expect, it } from 'vitest'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { opcoesDaPlanta } from './limitesDaPlanta'
import { ANEXOS_DE_TRABALHO, corredorEstimado, PROGRAMAS, programaDaCasa, TIPOS_DE_CASA, type ComodoDoPrograma } from './programa'
import { areaIdeal } from './tamanhos'
import { tipoDaCasaPara, tiposQueServem } from './tipoDaCasa'

/*
 * O PROGRAMA DE CÔMODOS (P2 da parte 5): a conta da 31x15 da Vila Tasmaturi de §2.2, número por número; os 5 tipos
 * nos 3 tamanhos do robô; base e crescimento sem uso repetido; nenhum cômodo vazio fora o hall e o corredor. P5.1
 * (18/12/2026): a 31x15 cresce com os quartos a mais, o jantar e os anexos até 40% da área útil, sem repetir, e nenhum
 * anexo maior que a sala (a conta mudou: o pobre tem 12 cômodos, o médio 12).
 */

const somar = (cs: readonly ComodoDoPrograma[], f: (c: ComodoDoPrograma) => number): number => cs.reduce((s, c) => s + f(c), 0)
const RIQUEZAS: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
const TAMANHOS: readonly (readonly [number, number])[] = [[10, 8], [18, 12], [31, 15]]

describe('a conta da 31x15 (465 casas, Casa de família, medieval)', () => {
  const casas = 31 * 15
  // Riqueza: cômodos, [ideal da base, ideal do crescimento], [teto da base, teto do crescimento] (§2.2 com o P5.1).
  const conta: Record<PadraoDaZona, { comodos: number; ideal: [number, number]; teto: [number, number] }> = {
    // O pobre: 1 quarto a mais, o jantar, o teto esticado, a oficina e o resto esticado (2,5 vezes o ideal).
    pobre: { comodos: 8, ideal: [97, 84], teto: [242, 210] },
    medio: { comodos: 11, ideal: [208, 107], teto: [312, 163] },
    rico: { comodos: 9, ideal: [324, 0], teto: [485, 0] },
  }
  it.each(RIQUEZAS)('%s: bate com o plano e fecha (ideais abaixo de 430, tetos acima)', (padrao) => {
    const p = programaDaCasa('familia', 'medieval', padrao, casas)
    if (p === null) throw new Error('a Casa de família não serviu')
    const base = p.comodos.filter((c) => !c.doCrescimento)
    const cresceu = p.comodos.filter((c) => c.doCrescimento)
    const esperado = conta[padrao]
    expect(corredorEstimado(casas, opcoesDaPlanta())).toBe(35)
    expect(p.comodos.length).toBe(esperado.comodos)
    expect([somar(base, (c) => c.ideal), somar(cresceu, (c) => c.ideal)]).toEqual(esperado.ideal)
    expect([somar(base, (c) => c.teto), somar(cresceu, (c) => c.teto)]).toEqual(esperado.teto)
    const aCobrir = casas - 35
    expect(somar(p.comodos, (c) => c.ideal)).toBeLessThan(aCobrir)
    expect(somar(p.comodos, (c) => c.teto)).toBeGreaterThanOrEqual(aCobrir)
    expect(p.ficouDeFora).toEqual([])
    expect(p.sobra.avisa).toBe(false)
    // O teto bloqueia: é 1,5 vez o ideal, para baixo (o hall, 9), ou o calibrado de 2,5 vezes quando a casa esticou.
    for (const c of p.comodos) expect(c.uso === 'hall' ? [9] : [Math.floor(c.ideal * 1.5), Math.floor(c.ideal * 2.5)], c.id).toContain(c.teto)
  })
  it('o crescimento entra na ordem do P5.1: os quartos a mais, o resto da lista e um anexo só', () => {
    const usos = (padrao: PadraoDaZona): string[] => (programaDaCasa('familia', 'medieval', padrao, casas)?.comodos ?? []).filter((c) => c.doCrescimento).map((c) => c.uso)
    expect(usos('pobre')).toEqual(['quarto', 'jantar', 'oficina'])
    expect(usos('medio')).toEqual(['quarto', 'hall', 'escritorio', 'adega'])
    expect(usos('rico')).toEqual([])
  })
})

describe('os 5 tipos nos 3 tamanhos', () => {
  it('base e crescimento sem uso repetido, toda variante com tamanho, nenhum cômodo vazio fora o hall e o corredor', () => {
    let programas = 0
    for (const tipo of TIPOS_DE_CASA) {
      for (const padrao of RIQUEZAS) {
        const tabela = PROGRAMAS[tipo].riquezas[padrao]
        if (tabela === undefined) continue
        const usosDaBase = new Set(tabela.base.map((l) => l.uso))
        const usosDoCrescimento = tabela.crescimento.map((l) => l.uso)
        expect(usosDoCrescimento.filter((u) => usosDaBase.has(u)), `${tipo} ${padrao}: uso da base no crescimento`).toEqual([])
        expect(new Set(usosDoCrescimento).size, `${tipo} ${padrao}: uso repetido no crescimento`).toBe(usosDoCrescimento.length)
        const ids = [...tabela.base, ...tabela.crescimento].map((l) => l.id)
        expect(new Set(ids).size, `${tipo} ${padrao}: id repetido`).toBe(ids.length)
        for (const epoca of EPOCAS) {
          for (const [w, h] of TAMANHOS) {
            const p = programaDaCasa(tipo, epoca, padrao, w * h)
            if (p === null) continue
            programas += 1
            const onde = `${tipo} ${epoca} ${padrao} ${w}x${h}`
            expect(p.comodos.length, onde).toBeGreaterThan(0)
            for (const c of [...p.comodos, ...p.proximos]) {
              if (c.modelo !== null) expect(areaIdeal(c.modelo, c.variante), `${onde}: ${c.modelo}/${c.variante} sem tamanho`).toBeDefined()
              expect(c.modelo === null, `${onde}: ${c.id} vazio`).toBe(c.uso === 'hall' || c.uso === 'corredor')
              expect(c.minimo[0] * c.minimo[1], `${onde}: ${c.id}`).toBeLessThanOrEqual(c.teto)
              expect(c.ideal, `${onde}: ${c.id}`).toBeLessThanOrEqual(c.teto)
            }
            const ids = p.comodos.map((c) => c.id)
            expect(new Set(ids).size, `${onde}: cômodo repetido`).toBe(ids.length)
            // P5.1: os anexos de trabalho, um de cada, com os tetos até 40% da área útil e nenhum maior que a sala.
            const anexos = p.comodos.filter((c) => ANEXOS_DE_TRABALHO.has(c.uso))
            expect(new Set(anexos.map((c) => c.uso)).size, `${onde}: anexo repetido`).toBe(anexos.length)
            // O crescimento não passa dos 40% (a base do mercador já tem o depósito da loja, P3b).
            if (anexos.some((c) => c.doCrescimento)) expect(somar(anexos, (c) => c.teto), `${onde}: anexos acima de 40%`).toBeLessThanOrEqual((w * h - corredorEstimado(w * h, opcoesDaPlanta())) * 0.4)
            const sala = p.comodos.find((c) => c.uso === 'salaDeEstar')
            if (sala !== undefined) for (const a of anexos) expect(a.teto, `${onde}: ${a.id} maior que a sala`).toBeLessThanOrEqual(sala.teto)
            // Cabe: a soma dos mínimos com a circulação, ou sobrou só o cômodo da entrada.
            expect(p.comodos.length === 1 || somar(p.comodos.filter((c) => !c.doCrescimento), (c) => c.minimo[0] * c.minimo[1]) * 1.25 <= w * h, onde).toBe(true)
          }
        }
      }
    }
    expect(programas).toBeGreaterThanOrEqual(30)
    // A 10x8 média encolhe: a sala de jantar fica de fora.
    expect(programaDaCasa('familia', 'medieval', 'medio', 80)?.ficouDeFora.map((c) => c.id)).toEqual(['jantar'])
  })

  it('a troca do "ficou de fora", a sobra com o tipo da mesma riqueza e o tipo sugerido', () => {
    const trocado = programaDaCasa('familia', 'medieval', 'medio', 31 * 15, {}, [{ sai: 'quarto', entra: 'escritorio' }])
    expect(trocado?.comodos.map((c) => c.id)).toContain('escritorio')
    expect(trocado?.comodos.filter((c) => c.uso === 'quarto' && !c.doCrescimento).map((c) => c.id)).toEqual(['quartoDoCasal', 'quartoDeCrianca'])
    // Casa enorme: nenhum anexo se repete (P5.1); a área descoberta avisa e sugere um tipo da mesma riqueza (nunca o
    // senhor ao pobre).
    const enorme = 60 * 40
    const pobre = programaDaCasa('familia', 'medieval', 'pobre', enorme)
    const usosDosAnexos = (pobre?.comodos ?? []).filter((c) => ANEXOS_DE_TRABALHO.has(c.uso)).map((c) => c.uso)
    expect(new Set(usosDosAnexos).size).toBe(usosDosAnexos.length)
    expect(pobre?.sobra.descoberta).toBeGreaterThan(0)
    expect(pobre?.sobra).toMatchObject({ avisa: true, sugestao: 'duasCasas' })
    expect(programaDaCasa('familia', 'medieval', 'medio', enorme)?.sobra.sugestao).toBe('mercador')
    expect(programaDaCasa('familia', 'medieval', 'rico', enorme)?.sobra.sugestao).toBe('senhor')
    // O tipo sugerido.
    expect(tipoDaCasaPara(undefined, 'medio', 'moderno')).toBe('apartamento')
    expect(tipoDaCasaPara(undefined, 'rico', 'medieval')).toBe('senhor')
    expect(tipoDaCasaPara(undefined, 'pobre', 'medieval', 60)).toBe('umComodo')
    expect(tipoDaCasaPara(undefined, 'pobre', 'medieval', 465)).toBe('familia')
    expect(tipoDaCasaPara(undefined, 'medio', 'medieval')).toBe('familia')
    expect(tipoDaCasaPara('comercio', 'medio', 'medieval')).toBe('mercador')
    expect(tipoDaCasaPara('Loja do Tomé', 'rico', 'medieval')).toBe('mercador')
    expect(tipoDaCasaPara('comercio', 'pobre', 'medieval', 465)).toBe('familia')
    expect(tiposQueServem('medieval', 'pobre', 465)).toEqual(['familia'])
    expect(tiposQueServem('medieval', 'rico', 465)).toEqual(['familia', 'mercador', 'senhor'])
  })
})
