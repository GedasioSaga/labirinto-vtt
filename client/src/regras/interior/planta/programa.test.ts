import { describe, expect, it } from 'vitest'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { opcoesDaPlanta } from './limitesDaPlanta'
import { ANEXOS_DE_TRABALHO, corredorEstimado, encolherOPrograma, maximoDoComodo, PROGRAMAS, programaDaCasa, temQuintalNaSobra, TIPOS_DE_CASA, type ComodoDoPrograma, type TipoDeCasa } from './programa'
import { areaIdeal } from './tamanhos'
import { tipoDaCasaPara, tiposQueServem } from './tipoDaCasa'

/*
 * O PROGRAMA DE CÔMODOS (P2 da parte 5): a conta da 31x15 da Vila Tasmaturi de §2.2, número por número; os 5 tipos
 * nos 3 tamanhos do robô; base e crescimento sem uso repetido; nenhum cômodo vazio fora o hall e o corredor. P5.1
 * (18/12/2026): a 31x15 cresce com os quartos a mais, o jantar e os anexos até 40% da área útil, sem repetir, e nenhum
 * anexo maior que a sala (a conta mudou: o pobre tem 12 cômodos, o médio 12). P5.2 (18/12): nada estica além de 1,5 vez o
 * ideal; a sobra vira quartos a mais e depois despensas a mais; o pobre da 31x15 para em 10 cômodos, 4 quartos e 2 despensas, e
 * o resto do lote vira o quintal do fundo (decisão do dono de 19/12, no gerador).
 */

const somar = (cs: readonly ComodoDoPrograma[], f: (c: ComodoDoPrograma) => number): number => cs.reduce((s, c) => s + f(c), 0)
const RIQUEZAS: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
const DO_BASICO: ReadonlySet<string> = new Set(['hall', 'loja', 'salaDeEstar', 'cozinha', 'quarto', 'banheiro'])
const TAMANHOS: readonly (readonly [number, number])[] = [[10, 8], [18, 12], [31, 15]]

describe('a conta da 31x15 (465 casas, Casa de família, medieval)', () => {
  const casas = 31 * 15
  // Riqueza: cômodos, [ideal da base, ideal do crescimento], [teto da base, teto do crescimento] (§2.2 com o P5.2).
  const conta: Record<PadraoDaZona, { comodos: number; ideal: [number, number]; teto: [number, number] }> = {
    // O pobre: 1 quarto a mais, o jantar, a oficina (ideal 24 e teto 45, na medida da sala) e a sobra que a riqueza
    // aceita (P5.2, decisão do dono de 19/12: até 4 quartos e 2 despensas; o resto do lote vira o quintal no gerador).
    // O médio medieval enche a 31x15 antes da sobra (a tabela dele também tem o quintal desde a tentativa 3).
    // 24/12/2026: o teto de cada cômodo é a faixa de área do uso dele (`areaDoComodo.ts`), não mais 1,5 vez o ideal; a
    // despensa do pobre não se repete.
    // O quarto do pobre tem 3x4 (era 3x3): com a porta no meio de uma parede de 3 casas, a cama ficava na frente dela.
    pobre: { comodos: 9, ideal: [82, 78], teto: [110, 106] },
    // O quarto da casa média vai até 25 casas (era 31, 24/12/2026): entre 12 e 31 ele passava do quarto da casa rica.
    medio: { comodos: 12, ideal: [188, 145], teto: [239, 218] },
    rico: { comodos: 10, ideal: [298, 48], teto: [410, 72] },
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
    // O pobre não enche o lote (decisão do dono, 19/12): o que os tetos não cobrem vira o quintal do fundo.
    if (padrao === 'pobre') expect(temQuintalNaSobra(p)).toBe(true)
    else expect(somar(p.comodos, (c) => c.teto)).toBeGreaterThanOrEqual(aCobrir)
    expect(p.ficouDeFora).toEqual([])
    // PENDENTE (P5.2): no pobre a sobra que avisa é o quintal do fundo; o aviso continua (a tela do P7a decide o texto).
    expect(p.sobra.avisa).toBe(padrao === 'pobre')
    // O teto bloqueia: até 1,5 vez o ideal da variante (ou o mínimo do cômodo, se for maior: o quarto pobre de 3x4), para
    // baixo (o hall, 9); P5.2: nada estica.
    for (const c of p.comodos) expect(c.teto, c.id).toBeLessThanOrEqual(c.uso === 'hall' ? 9 : maximoDoComodo(c.uso, Math.max(areaIdeal(c.modelo ?? '', c.variante) ?? 0, c.minimo[0] * c.minimo[1]), c.minimo, opcoesDaPlanta()))
  })
  it('o crescimento entra na ordem do P5.2: os quartos a mais, o resto da lista, um anexo só e a sobra em quartos', () => {
    const usos = (padrao: PadraoDaZona): string[] => (programaDaCasa('familia', 'medieval', padrao, casas)?.comodos ?? []).filter((c) => c.doCrescimento).map((c) => c.uso)
    expect(usos('pobre')).toEqual(['quarto', 'jantar', 'oficina', 'quarto'])
    expect(usos('medio')).toEqual(['quarto', 'hall', 'escritorio', 'adega', 'oficina'])
    expect(usos('rico')).toEqual(['escritorio'])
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
            // Cabe: a soma dos mínimos com a circulação, ou sobrou só o básico da casa (24/12/2026: a sala, a cozinha, o
            // quarto e o banheiro nunca saem; o gerador os encaixa na 10x8 rica com o corredor mais curto que a conta).
            const base = p.comodos.filter((c) => !c.doCrescimento)
            const soOBasico = base.every((c) => DO_BASICO.has(c.uso)) && new Set(base.map((c) => c.uso)).size === base.length
            expect(soOBasico || somar(base, (c) => c.minimo[0] * c.minimo[1]) * 1.25 <= w * h, onde).toBe(true)
          }
        }
      }
    }
    expect(programas).toBeGreaterThanOrEqual(30)
    // A 10x8 média encolhe: a sala de jantar e o 3º quarto ficam de fora.
    expect(programaDaCasa('familia', 'medieval', 'medio', 80)?.ficouDeFora.map((c) => c.id)).toEqual(['jantar', 'terceiroQuarto'])
  })

  it('ao encolher, o segundo quarto do lote de 200 casas ou mais é o último a sair; no lote menor, a ordem é a de antes', () => {
    /** Os usos que ainda estão na casa quando sobra um quarto só, tirando um cômodo por vez. */
    const comUmQuarto = (tipo: TipoDeCasa, epoca: Epoca, padrao: PadraoDaZona, casas: number): string[] | null => {
      let p = programaDaCasa(tipo, epoca, padrao, casas)
      while (p !== null && p.comodos.filter((c) => c.uso === 'quarto').length > 1) p = encolherOPrograma(p)
      return p === null ? null : p.comodos.map((c) => c.uso)
    }
    expect(comUmQuarto('senhor', 'medieval', 'rico', 22 * 13)).toEqual(['hall', 'salaDeEstar', 'cozinha', 'quarto'])
    expect(comUmQuarto('mercador', 'medieval', 'medio', 20 * 14)).toEqual(['loja', 'salaDeEstar', 'cozinha', 'quarto'])
    // A moderna média e rica nunca perde o banheiro.
    expect(comUmQuarto('senhor', 'moderno', 'rico', 22 * 13)).toEqual(['hall', 'salaDeEstar', 'cozinha', 'quarto', 'banheiro'])
    expect(comUmQuarto('senhor', 'medieval', 'rico', 14 * 14)).toContain('jantar')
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
    // P5.2 (decisão do dono, 19/12): a sobra do pobre para em 4 quartos e, desde 24/12/2026, 1 despensa (o resto do
    // lote vira o quintal no gerador), e nenhum teto passou do máximo do uso.
    expect(pobre?.comodos.filter((c) => c.uso === 'quarto').length).toBe(4)
    expect(pobre?.comodos.filter((c) => c.uso === 'despensa').length).toBe(1)
    for (const c of pobre?.comodos ?? []) if (c.modelo !== null) expect(c.teto, c.id).toBeLessThanOrEqual(maximoDoComodo(c.uso, Math.max(areaIdeal(c.modelo, c.variante) ?? 0, c.minimo[0] * c.minimo[1]), c.minimo, opcoesDaPlanta()))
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
