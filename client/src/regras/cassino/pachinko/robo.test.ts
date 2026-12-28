import { afterEach, describe, expect, it, vi } from 'vitest'
import { criarSorteio, sortearInteiro, type Sorteio } from '../../../lib/jogosDeMesa/sorteio'
import { NIVEIS_DO_CASSINO, type NivelDoCassino } from '../niveis'
import { FLUXO, FORCAS_DO_FLUXO, fluxoDaForca, medirFluxo, sortearGiro } from './casa'
import { dentroDaMesa, PASSOS_POR_SEGUNDO, VIDA_DA_BOLA } from './fisica'
import { comecarTrecho, conferencia, maquinaVazia, passosDoTrecho, RESERVAS_MAX, umPasso, type EstadoDaMaquina, type EventoDaMaquina, type Trecho } from './maquina'
import { jogarNoitesNoPachinko, MAOS, type Mao } from './noites'
import { escolhasDoPachinko, lerOpcoesDoPachinko } from './opcoes'

/**
 * O PACHINKO EM NÚMERO (`docs/planos/cassino-2026-12-26.md`, K4). Uma noite são 100 fichas e 60 apostas de 1 ficha: 300 bolas.
 * Fora da faixa, muda a mesa, a paga ou a chance (`mesa.ts`, `opcoes.ts`, `casa.ts`), nunca este teste.
 */
const REGRAS = escolhasDoPachinko()
const NOITES = 20_000
const FICHAS = 100

const noites = (nivel: NivelDoCassino, mao: Mao) => jogarNoitesNoPachinko({ nivel, regras: REGRAS, fluxo: FLUXO, mao, valor: 1, fichas: FICHAS })(NOITES)

interface Quadro {
  tempo: number
  bolas: { n: number; x: number; y: number; vy: number }[]
}

/**
 * Um robô que joga como gente na máquina de verdade: a mão treme, e ele só para (ou volta) 0,25 s e mais um pouco depois de ver os
 * giros guardados encherem. Devolve o gráfico do movimento, a cada 0,1 s, e os trechos que a página dele receberia.
 */
function robo(trechos: number, semente: number, nivel: NivelDoCassino = 'cassino') {
  const [mao, casa] = [criarSorteio(semente), criarSorteio(semente + 1)]
  const mestre = maquinaVazia(REGRAS, 1, 5000)
  const [quadros, recebidos, eventos]: [Quadro[], Trecho[], EventoDaMaquina[]] = [[], [], []]
  const [visto, demora]: [boolean[], () => number] = [[], () => Math.round((0.25 + mao() * 0.2) * PASSOS_POR_SEGUNDO)]
  let trinca: readonly [number, number, number] = [1, 2, 3]
  let [solta, muda, passos] = [true, Infinity, 0]
  for (let n = 1; n <= trechos; n++) {
    const forca = solta ? Math.round(52 + (mao() * 2 - 1) * 8) : null
    const pedaco = { n, semente: sortearInteiro(casa, 2 ** 32), forca, valor: 1, quintos: mestre.quintos }
    const numeros: number[] = []
    const sorte = comecarTrecho(mestre, pedaco, (evento) => eventos.push(evento))
    for (let passo = passosDoTrecho(REGRAS); passo > 0; passo--) {
      umPasso(mestre, sorte, () => {
        const qual = mestre.giro?.numeros.length ?? 0
        if (qual === 0) trinca = sortearGiro(nivel, casa)
        numeros.push(trinca[qual])
        return trinca[qual]
      }, (evento) => eventos.push(evento))
      const cheia = mestre.reservas === RESERVAS_MAX
      if (visto.at(-1) !== cheia) {
        visto.push(cheia)
        muda = passos + demora()
      }
      if (passos >= muda) [solta, muda] = [!cheia, Infinity]
      if (passos++ % (PASSOS_POR_SEGUNDO / 10) === 0) quadros.push({ tempo: passos / PASSOS_POR_SEGUNDO, bolas: mestre.bolas.map(({ n: qual, x, y, vy }) => ({ n: qual, x, y, vy })) })
    }
    recebidos.push({ ...pedaco, numeros })
  }
  return { mestre, quadros, recebidos, eventos }
}

/** A página: a mesma função, com o que veio pelo fio e nada mais. */
function pagina(recebidos: readonly Trecho[]): EstadoDaMaquina {
  const estado = maquinaVazia(REGRAS, 1, 5000)
  for (const trecho of recebidos) {
    const numeros = [...trecho.numeros]
    const sorte: Sorteio = comecarTrecho(estado, trecho)
    for (let passo = passosDoTrecho(REGRAS); passo > 0; passo--) umPasso(estado, sorte, () => numeros.shift() ?? 0)
  }
  return estado
}

/** A vida de cada bola no gráfico, quadro a quadro. */
function vidasNo(quadros: readonly Quadro[]): Quadro['bolas'][] {
  const vidas = new Map<number, Quadro['bolas']>()
  for (const { bolas } of quadros) {
    for (const bola of bolas) {
      const vida = vidas.get(bola.n)
      if (vida === undefined) vidas.set(bola.n, [bola])
      else vida.push(bola)
    }
  }
  return [...vidas.values()]
}

/** O maior tempo, em segundos, em que ela não andou nem 1 mm de um quadro para o outro. */
function maiorParada(vida: Quadro['bolas']): number {
  let [maior, agora] = [0, 0]
  vida.forEach(({ x, y }, i) => {
    const antes = vida[i - 1]
    agora = antes !== undefined && Math.abs(x - antes.x) < 1 && Math.abs(y - antes.y) < 1 ? agora + 1 : 0
    maior = Math.max(maior, agora)
  })
  return maior / 10
}

afterEach(() => vi.restoreAllMocks())

describe('a física', () => {
  it('a mesma semente dá a mesma partida nas duas telas, sem nenhuma conta que mude de navegador', () => {
    for (const conta of ['sin', 'cos', 'tan', 'atan2', 'hypot', 'pow', 'exp', 'log'] as const) vi.spyOn(Math, conta).mockImplementation(() => { throw new Error(`${conta} muda de navegador para navegador`) })
    const { mestre, recebidos } = robo(200, 2612)
    expect(conferencia(pagina(recebidos))).toBe(conferencia(mestre))
    // O número de hoje: mudou a física ou a mesa, as duas telas mudam juntas, e só então ele troca.
    expect(conferencia(mestre)).toBe(3372479001)
  })

  it('no gráfico de 0,1 s, a bola cai com peso: não sai da mesa, não para no ar e não fica presa', () => {
    const { quadros, eventos } = robo(400, 7)
    expect(quadros).toHaveLength(400 * 6)
    expect(quadros.flatMap(({ bolas }) => bolas).filter((bola) => !dentroDaMesa(bola))).toEqual([])
    const vidas = vidasNo(quadros)
    const segundos = vidas.map((vida) => vida.length / 10)
    expect(Math.max(...segundos)).toBeLessThanOrEqual(VIDA_DA_BOLA / PASSOS_POR_SEGUNDO)
    // De cada 100 bolas, no máximo 1 parece presa: mais de 8 s para cair a mesa toda.
    expect(segundos.filter((vida) => vida > 8).length / segundos.length).toBeLessThan(0.01)
    // Ela quica: sobe de novo depois de bater, e bate muitas vezes no caminho.
    const batidas = eventos.filter(({ tipo }) => tipo === 'bateu').length / vidas.length
    expect(batidas).toBeGreaterThan(12)
    expect(vidas.filter((vida) => vida.some(({ vy, y }, i) => i > 8 && vy < -40 && y > 100)).length / vidas.length).toBeGreaterThan(0.8)
    // Nenhuma se equilibra em cima de um prego, nem entre ele e a parede.
    const muitas = vidasNo(robo(4_500, 28).quadros)
    expect(muitas.length).toBeGreaterThan(3_000)
    expect(muitas.map(maiorParada).filter((parada) => parada > 1.2)).toEqual([])
  }, 30_000)
})

describe('as metas', () => {
  it('a boca do meio fica entre 12 e 18 de cada 100 bolas, e a tabela de fluxo diz o que a física faz', () => {
    const medido = medirFluxo(REGRAS)(2500)
    FORCAS_DO_FLUXO.forEach((forca, i) => {
      if (forca >= 12) expect(medido[i].meio, `força ${forca}`).toBeGreaterThanOrEqual(12)
      if (forca >= 12) expect(medido[i].meio, `força ${forca}`).toBeLessThanOrEqual(18)
      for (const boca of ['meio', 'lados'] as const) expect(Math.abs(medido[i][boca] - FLUXO[i][boca]), `${boca}, força ${forca}`).toBeLessThanOrEqual(1.5)
      expect(Math.abs(medido[i].portao - FLUXO[i].portao), `portão, força ${forca}`).toBeLessThanOrEqual(2.5)
    })
    expect(fluxoDaForca(FLUXO, 15).meio).toBeCloseTo((FLUXO[1].meio + FLUXO[2].meio) / 2)
  }, 90_000)

  it('no Cassino, a máquina devolve de 85 a 90, a mão boa não vence a casa, e o 777 sai uma vez em 300 a 350 bolas no meio', () => {
    const [boa, media, ruim] = MAOS.map((mao) => noites('cassino', mao))
    for (const { devolve, lucro, meio } of [media, ruim]) {
      expect(devolve).toBeGreaterThanOrEqual(85)
      expect(devolve).toBeLessThanOrEqual(90)
      expect(lucro).toBeGreaterThanOrEqual(12)
      expect(meio).toBeGreaterThanOrEqual(12)
    }
    expect(boa.devolve).toBeLessThanOrEqual(97)
    expect(boa.lucro).toBeLessThanOrEqual(18)
    expect(boa.meio).toBeLessThanOrEqual(18)
    expect(boa.lucro - ruim.lucro).toBeGreaterThan(0)
    expect(boa.lucro - ruim.lucro).toBeLessThanOrEqual(8)
    for (const { umEm } of [boa, media, ruim]) {
      expect(umEm).toBeGreaterThanOrEqual(300)
      expect(umEm).toBeLessThanOrEqual(350)
    }
  }, 60_000)

  it('cada nível rende menos que o de antes: o Amigável dá o dobro de noites no lucro, e o Impiedoso, a metade', () => {
    const [amigavel, normal, cassino, impiedoso] = NIVEIS_DO_CASSINO.map((nivel) => noites(nivel, 'media').lucro)
    expect(amigavel / cassino).toBeGreaterThan(1.8)
    expect(normal).toBeGreaterThan(cassino * 1.2)
    expect(normal).toBeLessThan(amigavel)
    expect(impiedoso / cassino).toBeGreaterThan(0.35)
    expect(impiedoso / cassino).toBeLessThan(0.6)
  }, 60_000)
})

describe('os três números', () => {
  it('sem prêmio nunca sai trinca, e os dois primeiros iguais são só o acaso', () => {
    const sorteio = criarSorteio(777)
    const giros = Array.from({ length: 60_000 }, () => sortearGiro('impiedoso', sorteio))
    const trincas = giros.filter(([a, b, c]) => a === b && b === c)
    expect(trincas.length).toBeLessThan(200)
    const quase = giros.filter(([a, b, c]) => a === b && b !== c).length / giros.length
    expect(quase).toBeGreaterThan(0.09)
    expect(quase).toBeLessThan(0.11)
  })

  it('número torto na ficha vale o de fábrica, e nunca vira NaN', () => {
    expect(lerOpcoesDoPachinko({ peso: Number.NaN, meio: 'x', portao: 9999, ritmo: null })).toEqual({ portao: 60 })
    expect(Object.values(escolhasDoPachinko({ quique: Number.NaN })).every(Number.isFinite)).toBe(true)
  })
})
