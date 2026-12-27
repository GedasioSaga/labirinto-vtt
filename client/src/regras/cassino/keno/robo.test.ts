import { describe, expect, it } from 'vitest'
import { criarSorteio, sortearInteiro } from '../../../lib/jogosDeMesa/sorteio'
import { NIVEIS_DO_CASSINO, type NivelDoCassino } from '../niveis'
import { BOLAS, MARCA_MAX, NUMEROS, premioDaCartela } from './cartela'
import { noitesNoLucro } from './noites'
import { chanceDeAcertar, devolucaoExata, sortearBolas, VEZES_DA_DOURADA } from './sorteio'

/**
 * O DIFÍCIL DO KENO, EM NÚMERO (`docs/planos/keno-2026-12-27.md`): dez pessoas no mesmo painel, marcando de 1 a 10 números,
 * em 10.000 noites de cada uma das 5 sementes. Uma noite são 100 fichas e 60 rodadas de 1, com números novos a cada noite.
 * Lucro é terminar com mais de 100. As bolas são as mesmas para as dez, como na mesa. Fora da faixa, muda a tabela
 * (`cartela.ts`), nunca este teste.
 */
const NOITES = 10_000
const SEMENTES = [2712, 2713, 2714, 2715, 2716]
const RODADAS = 60
const FICHAS = 100
const MARCADOS = Array.from({ length: MARCA_MAX }, (_, i) => i + 1)

/** Quanto a regra paga em cada caso, perguntado uma vez só: são 30 milhões de cartelas. */
function pagaPorCaso(dourada: number) {
  const bolas = Array.from({ length: BOLAS }, (_, i) => i + 1)
  return MARCADOS.map((marcados) =>
    [false, true].map((comADourada) =>
      Array.from({ length: marcados + 1 }, (_, acertos) => {
        if (comADourada && acertos === 0) return 0
        const certos = Array.from({ length: acertos }, (_, i) => (comADourada ? BOLAS - i : i + 1))
        const errados = Array.from({ length: marcados - acertos }, (_, i) => BOLAS + 1 + i)
        return premioDaCartela({ numeros: [...certos, ...errados], valor: 1 }, bolas, dourada).premio
      }),
    ),
  )
}

function noitesDoRobo(nivel: NivelDoCassino) {
  const paga = pagaPorCaso(VEZES_DA_DOURADA[nivel])
  const mesa = MARCADOS.map((marcados) => ({ marcados, apostado: 0, pago: 0, noLucro: 0 }))
  for (const semente of SEMENTES) {
    const sorteio = criarSorteio(semente)
    for (let noite = 0; noite < NOITES; noite++) {
      const pessoas = mesa.map((conta) => {
        const numeros = new Set<number>()
        while (numeros.size < conta.marcados) numeros.add(1 + sortearInteiro(sorteio, NUMEROS))
        const marcou = new Uint8Array(NUMEROS + 1)
        for (const numero of numeros) marcou[numero] = 1
        return { conta, marcou, fichas: FICHAS }
      })
      for (let rodada = 0; rodada < RODADAS; rodada++) {
        const bolas = sortearBolas(sorteio)
        for (const pessoa of pessoas) {
          let acertos = 0
          for (const bola of bolas) acertos += pessoa.marcou[bola]
          const premio = paga[pessoa.conta.marcados - 1][pessoa.marcou[bolas[BOLAS - 1]]][acertos]
          pessoa.fichas += premio - 1
          pessoa.conta.apostado++
          pessoa.conta.pago += premio
        }
      }
      for (const { conta, fichas } of pessoas) if (fichas > FICHAS) conta.noLucro++
    }
  }
  const noites = NOITES * SEMENTES.length
  return mesa.map(({ marcados, apostado, pago, noLucro }) => ({ marcados, devolve: pago / apostado, lucro: (noLucro / noites) * 100 }))
}

describe('o keno em 50.000 noites do robô, com semente fixa', () => {
  it('no nível Cassino, cada quantidade de números devolve de 75 a 80% e dá lucro em 8 a 14% das noites', () => {
    for (const { marcados, devolve, lucro } of noitesDoRobo('cassino')) {
      const [exata, noites] = [devolucaoExata(marcados, 'cassino'), noitesNoLucro(marcados, 'cassino', 1, FICHAS)]
      const linha = `${marcados} números: devolve ${(devolve * 100).toFixed(1)}% (conta exata ${(exata * 100).toFixed(1)}%), lucro em ${lucro.toFixed(1)}% das noites (conta exata ${noites.toFixed(1)}%), acertar tudo 1 em ${(1 / chanceDeAcertar(marcados, marcados)).toFixed(0)}`
      console.info(linha)
      expect(exata, linha).toBeGreaterThanOrEqual(0.75)
      expect(exata, linha).toBeLessThanOrEqual(0.8)
      for (const valor of [lucro, noites]) {
        expect(valor, linha).toBeGreaterThanOrEqual(8)
        expect(valor, linha).toBeLessThanOrEqual(14)
      }
      // O que o painel do mestre diz é o que o robô viveu.
      expect(Math.abs(lucro - noites), linha).toBeLessThan(0.6)
      if (marcados >= 7) expect(1 / chanceDeAcertar(marcados, marcados), linha).toBeGreaterThan(8000)
    }
  }, 60_000)

  it('o nível só muda a dourada, e cada nível é mais duro que o de cima', () => {
    for (const marcados of MARCADOS) {
      const devolve = Object.fromEntries(NIVEIS_DO_CASSINO.map((nivel) => [nivel, devolucaoExata(marcados, nivel)]))
      const lucro = Object.fromEntries(NIVEIS_DO_CASSINO.map((nivel) => [nivel, noitesNoLucro(marcados, nivel, 1, FICHAS)]))
      console.info(`${marcados} números: ${NIVEIS_DO_CASSINO.map((nivel) => `${nivel} ${(devolve[nivel] * 100).toFixed(1)}% e ${lucro[nivel].toFixed(1)} noites`).join(', ')}`)
      expect(devolve.impiedoso).toBeLessThan(devolve.cassino)
      expect(devolve.cassino).toBeLessThan(devolve.normal)
      expect(devolve.normal).toBeLessThan(devolve.amigavel)
      expect(lucro.impiedoso).toBeLessThan(lucro.cassino)
      expect(lucro.cassino).toBeLessThan(lucro.normal)
      // Quem chega com pouca ficha quebra no meio, e sai no lucro menos vezes; com sobra, a noite é a mesma.
      expect(noitesNoLucro(marcados, 'cassino', 10, FICHAS)).toBeLessThan(lucro.cassino)
      expect(noitesNoLucro(marcados, 'cassino', 1, FICHAS * 50)).toBeCloseTo(lucro.cassino, 9)
    }
    expect(noitesNoLucro(5, 'cassino', 25, 24), 'nem uma aposta').toBe(0)
  })

  it('a 20ª bola multiplica só o prêmio de quem a tem, e nunca a aposta que só volta', () => {
    const bolas = Array.from({ length: 20 }, (_, i) => i + 1)
    expect(premioDaCartela({ numeros: [20], valor: 5 }, bolas, 2)).toEqual({ acertos: 1, vezes: 6, premio: 30, douradaDela: true, grande: false })
    expect(premioDaCartela({ numeros: [19], valor: 5 }, bolas, 2)).toMatchObject({ vezes: 3, premio: 15, douradaDela: false })
    expect(premioDaCartela({ numeros: [20, 80], valor: 5 }, bolas, 4), 'paga 1: só volta').toMatchObject({ acertos: 1, premio: 5, douradaDela: false })
    expect(premioDaCartela({ numeros: [20], valor: 5 }, bolas, 1), 'no Impiedoso é bola comum').toMatchObject({ premio: 15, douradaDela: false })
    expect(premioDaCartela({ numeros: [14, 15, 16, 17, 18, 19, 20], valor: 1 }, bolas, 1)).toMatchObject({ premio: 1000, grande: true })
  })
})
