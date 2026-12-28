import { describe, expect, it } from 'vitest'
import { criarSorteio, embaralhar, type Sorteio } from '../../../lib/jogosDeMesa/sorteio'
import { NIVEIS_DO_CASSINO, type NivelDoCassino } from '../niveis'
import { atrasoDoRobo, CHANCE_DO_RELAMPAGO, devolucaoExata, julgarGrito, noitesNoLucro, premiosDaRodada, repartir, sortearCartela } from './casa'
import { ehCartela, fechouNa, LINHAS, NUMEROS, RELAMPAGO, type PremioDoBingo } from './cartela'
import { CONFERE_MS, RESPIRO_MS, vaoMs } from './ritmo'

/**
 * O DIFÍCIL DO BINGO, EM NÚMERO (`docs/planos/bingo-2026-12-28.md`). Uma noite são 100 fichas e 60 rodadas de uma cartela de
 * 1 ficha. Cada cartela da sala conta como uma pessoa, e a mesma rodada vale para os quatro níveis: só o prêmio muda. Fora da
 * faixa, muda a parte de cada nível (`casa.ts`), nunca este teste.
 */
const SEMENTES = [2812, 2813]
const NOITES = 900
const RODADAS = 60
const FICHAS = 100
const TODOS = Array.from({ length: NUMEROS }, (_, i) => i + 1)

/** Os lugares de quem fechou primeiro, e com que bola. */
function primeiros(fechos: readonly number[]): { bola: number; quem: number[] } {
  const bola = Math.min(...fechos)
  return { bola, quem: fechos.flatMap((fecho, i) => (fecho === bola ? [i] : [])) }
}

const daSala = (sala: number, sorteio: Sorteio) => {
  const cartelas = Array.from({ length: sala }, () => sortearCartela(sorteio))
  const ordem = embaralhar(TODOS, sorteio)
  const fechos = (premio: PremioDoBingo) => cartelas.map((cartela) => fechouNa(cartela, ordem, premio) ?? Infinity)
  return { cartelas, ordem, linha: fechos('linha'), bingo: fechos('bingo') }
}

function noitesDaSala(sala: number) {
  const contas = NIVEIS_DO_CASSINO.map((nivel) => ({ nivel, premios: premiosDaRodada(sala, 1, nivel), pago: 0, noLucro: 0 }))
  for (const semente of SEMENTES) {
    const sorteio = criarSorteio(semente)
    for (let noite = 0; noite < NOITES; noite++) {
      const saldos = contas.map(() => new Array<number>(sala).fill(FICHAS))
      for (let rodada = 0; rodada < RODADAS; rodada++) {
        const { linha, bingo } = daSala(sala, sorteio)
        const [naLinha, noBingo] = [primeiros(linha), primeiros(bingo)]
        contas.forEach((conta, i) => {
          const saldo = saldos[i]
          for (let quem = 0; quem < sala; quem++) saldo[quem] -= 1
          const pagar = (quem: number, premio: number) => {
            saldo[quem] += premio
            conta.pago += premio
          }
          for (const quem of naLinha.quem) pagar(quem, repartir(conta.premios.linha, 1, naLinha.quem.length))
          for (const quem of noBingo.quem) pagar(quem, repartir(conta.premios.bingo, 1, noBingo.quem.length) + (noBingo.bola <= RELAMPAGO.ate ? RELAMPAGO.paga : 0))
        })
      }
      contas.forEach((conta, i) => (conta.noLucro += saldos[i].filter((saldo) => saldo > FICHAS).length))
    }
  }
  const pessoas = SEMENTES.length * NOITES * sala
  return contas.map(({ nivel, pago, noLucro }) => ({ nivel, devolve: (pago / (pessoas * RODADAS)) * 100, lucro: (noLucro / pessoas) * 100 }))
}

/** Quando cada número é visto por quem joga distraído: 5% passam batido, e depois se acha cada um com 8% de chance por bola. */
function vistoPelaDistraida(ordem: readonly number[], sorteio: Sorteio): Map<number, number> {
  return new Map(ordem.map((numero, i) => {
    let bola = i + 1
    if (sorteio() < 0.05) do bola += 1
    while (sorteio() >= 0.08)
    return [numero, bola]
  }))
}

/**
 * Uma rodada no relógio, com gente numa das cadeiras. Quem está atento vê o número quando ele aparece e grita como os robôs; a
 * distraída só grita quando a cartela que ELA marcou fecha. Quem leva sai de `julgarGrito`, o mesmo do mestre.
 */
function rodadaNoRelogio(sala: number, distraida: boolean, sorteio: Sorteio) {
  const { cartelas, ordem, linha, bingo } = daSala(sala, sorteio)
  const visto = distraida ? vistoPelaDistraida(ordem, sorteio) : null
  const vejo = (premio: PremioDoBingo): number => {
    if (visto === null) return (premio === 'linha' ? linha : bingo)[0]
    const quando = cartelas[0].map((numero) => visto.get(numero) ?? 0)
    return premio === 'bingo' ? Math.max(...quando) : Math.min(...LINHAS.map((uma) => Math.max(...uma.map((i) => quando[i]))))
  }
  const ganhos = { linha: 0, bingo: 0, ateABola: 0 }
  let [ms, saiu] = [0, 0]
  for (const premio of ['linha', 'bingo'] as const) {
    const fechos = premio === 'linha' ? linha : bingo
    const dosRobos = primeiros(fechos.slice(1))
    const [meu, eu] = [fechos[0], vejo(premio)]
    const bola = Math.min(dosRobos.bola, eu)
    for (; saiu < bola; saiu++) ms += vaoMs(premio, saiu, 'normal')
    const vao = vaoMs(premio, bola, 'normal')
    const gritos = [
      ...(eu === bola ? [{ quem: 0, fechou: meu, em: atrasoDoRobo(vao, sorteio()) }] : []),
      ...(dosRobos.bola === bola ? dosRobos.quem.map((i) => ({ quem: i + 1, fechou: bola, em: atrasoDoRobo(vao, sorteio()) })) : []),
    ].sort((a, b) => a.em - b.em)
    const levam = gritos.filter((grito, i) => julgarGrito(grito.fechou, bola, i > 0) === 'certo')
    if (levam.some(({ quem }) => quem === 0)) ganhos[premio] = 1 / levam.length
    if (premio === 'bingo') ganhos.ateABola = meu
    ms += gritos[0].em + CONFERE_MS + (premio === 'linha' ? RESPIRO_MS : 0)
  }
  return { ganhos, ms, linha: primeiros(linha).bola, bingo: primeiros(bingo).bola }
}

const mediana = (valores: readonly number[], parte = 0.5): number => [...valores].sort((a, b) => a - b)[Math.floor(valores.length * parte)]

describe('o bingo com robôs que jogam como gente, semente fixa', () => {
  it('cada nível devolve e dá lucro na faixa dele, com 24 e com 36 cartelas, e a simulação bate com a conta', () => {
    for (const sala of [24, 36]) {
      const vistas = noitesDaSala(sala)
      for (const { nivel, devolve, lucro } of vistas) {
        const [exata, noites] = [devolucaoExata(sala, 1, nivel) * 100, noitesNoLucro({ dela: 1, sala, preco: 1, nivel, fichas: FICHAS })]
        const linha = `sala de ${sala}, ${nivel}: devolve ${devolve.toFixed(1)}% (conta ${exata.toFixed(1)}%), lucro em ${lucro.toFixed(1)}% das noites (conta ${noites.toFixed(1)}%)`
        console.info(linha)
        expect(Math.abs(devolve - exata), linha).toBeLessThan(2)
        expect(Math.abs(lucro - noites), linha).toBeLessThan(2)
        if (nivel !== 'cassino') continue
        for (const valor of [devolve, exata]) {
          expect(valor, linha).toBeGreaterThanOrEqual(80)
          expect(valor, linha).toBeLessThanOrEqual(85)
        }
        for (const valor of [lucro, noites]) {
          expect(valor, linha).toBeGreaterThanOrEqual(10)
          expect(valor, linha).toBeLessThanOrEqual(sala === 24 ? 16 : 19)
        }
      }
      // Do mais fácil ao mais duro, nas duas colunas.
      for (const [facil, duro] of vistas.slice(1).map((um, i) => [vistas[i], um])) {
        expect(duro.devolve, `${duro.nivel} e ${facil.nivel}`).toBeLessThan(facil.devolve)
        expect(duro.lucro, `${duro.nivel} e ${facil.nivel}`).toBeLessThan(facil.lucro)
      }
    }
    console.info(`relâmpago: 1 em ${(1 / CHANCE_DO_RELAMPAGO).toFixed(0)} por cartela`)
    expect(1 / CHANCE_DO_RELAMPAGO).toBeCloseTo(10_359, -1)
    // A conta leva de 50 a 95 s na máquina do GitHub, conforme o dia: o teto é só para o teste preso.
  }, 240_000)

  it('de 12 a 60 cartelas e em todo preço a casa segue na faixa, e a conta de quem traz pouca ficha é zero', () => {
    const fora: string[] = []
    const cobrar = (sala: number, preco: number, nivel: NivelDoCassino, de: number, ate: number) => {
      const devolve = devolucaoExata(sala, preco, nivel) * 100
      if (devolve < de || devolve >= ate) fora.push(`${nivel}, ${sala} cartelas de ${preco}: ${devolve.toFixed(1)}%`)
    }
    for (let sala = 12; sala <= 60; sala++) {
      for (const preco of [1, 5, 10, 25]) {
        cobrar(sala, preco, 'cassino', 78, 85)
        cobrar(sala, preco, 'amigavel', 0, 100)
      }
    }
    expect(fora).toEqual([])
    expect(noitesNoLucro({ dela: 4, sala: 24, preco: 25, nivel: 'cassino', fichas: 99 }), 'nem uma rodada').toBe(0)
  })

  it('a rodada dura perto de três minutos, a atenta fica na conta e a distraída recebe ao menos 8 pontos a menos', () => {
    const [sala, rodadas] = [24, 30_000]
    const premios = premiosDaRodada(sala, 1, 'cassino')
    const jogar = (distraida: boolean) => {
      const sorteio = criarSorteio(2812)
      const vistas = Array.from({ length: rodadas }, () => rodadaNoRelogio(sala, distraida, sorteio))
      // Sem o relâmpago, raro demais para estas rodadas: a diferença entre as duas está em quem chega primeiro.
      const devolve = (vistas.reduce((soma, { ganhos }) => soma + ganhos.linha * premios.linha + ganhos.bingo * premios.bingo, 0) / rodadas) * 100
      return { vistas, devolve }
    }
    const [atenta, distraida] = [jogar(false), jogar(true)]
    const semRelampago = ((premios.linha + premios.bingo) / sala) * 100
    const [linha, bingo] = [mediana(atenta.vistas.map((uma) => uma.linha)), mediana(atenta.vistas.map((uma) => uma.bingo))]
    const [meio, p95] = [0.5, 0.95].map((parte) => mediana(atenta.vistas.map(({ ms }) => ms), parte) / 1000)
    const resumo = `linha na bola ${linha}, bingo na ${bingo}; rodada de ${meio.toFixed(0)} s (95% em até ${p95.toFixed(0)} s); sem o relâmpago a atenta recebe ${atenta.devolve.toFixed(1)}% (conta ${semRelampago.toFixed(1)}%) e a distraída ${distraida.devolve.toFixed(1)}%`
    console.info(resumo)
    expect(Math.abs(linha - 22), resumo).toBeLessThanOrEqual(3)
    expect(Math.abs(bingo - 67), resumo).toBeLessThanOrEqual(3)
    expect(meio, resumo).toBeGreaterThanOrEqual(160)
    expect(meio, resumo).toBeLessThanOrEqual(210)
    expect(p95, resumo).toBeLessThanOrEqual(240)
    expect(Math.abs(atenta.devolve - semRelampago), resumo).toBeLessThan(2)
    expect(atenta.devolve - distraida.devolve, resumo).toBeGreaterThanOrEqual(8)
  }, 180_000)

  it('a cartela tem 5 números de cada letra e o centro livre, e o grito vale pelo que saiu', () => {
    const sorteio = criarSorteio(1)
    const cartela = sortearCartela(sorteio)
    expect(ehCartela(cartela)).toBe(true)
    expect(ehCartela([...cartela.slice(5), ...cartela.slice(0, 5)]), 'coluna trocada').toBe(false)
    const naDiagonal = LINHAS[10].map((i) => cartela[i]).filter((numero) => numero !== 0)
    expect(fechouNa(cartela, naDiagonal, 'linha'), 'o centro já vale: bastam quatro').toBe(4)
    expect(fechouNa(cartela, naDiagonal, 'bingo')).toBeNull()
    expect([julgarGrito(null, 9, false), julgarGrito(8, 9, false), julgarGrito(8, 9, true), julgarGrito(9, 9, true)]).toEqual(['toa', 'certo', 'tarde', 'certo'])
  })
})
