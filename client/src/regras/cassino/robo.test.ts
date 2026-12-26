import { describe, expect, it } from 'vitest'
import { criarSorteio } from '../../lib/jogosDeMesa/sorteio'
import { MAQUINAS_DO_CASSINO, type MaquinaDoCassino } from './maquinas'
import { NIVEIS_DO_CASSINO, type NivelDoCassino } from './niveis'
import { jogarNoites, NOITES_DA_CONTA } from './noites'
import { devolucaoMedia, girar } from './rolos'

/**
 * O DIFÍCIL, EM NÚMERO (`docs/planos/cassino-2026-12-26.md`): 10.000 noites por máquina e nível, com semente fixa. Uma noite
 * são 100 fichas e 60 puxadas da aposta mínima, ou até acabarem. Lucro é terminar com mais de 100. O prêmio que cresce
 * começa vazio e passa de uma noite para a outra, como na mesa. Fora da faixa, muda a tabela (`rolos.ts`), nunca este teste.
 *
 * O prêmio grande paga 400 e sai 1 vez em cerca de 5.000: um a mais ou a menos nas 10.000 noites já mexe a média de devolução
 * em quase 1 ponto. Por isso o nível de fábrica joga as 10.000 noites com 5 sementes seguidas e a meta é da média delas.
 */
const NOITES = 10_000
const PUXADAS = 60
const FICHAS = 100
const SEMENTE = 26_12
const SEMENTES: Record<NivelDoCassino, number> = { amigavel: 1, normal: 1, cassino: 5, impiedoso: 1 }

/** As faixas do plano: o Cassino é dele, em número; o Amigável é cerca do dobro de noites no lucro, e o Impiedoso, a metade. */
const FAIXAS: Record<NivelDoCassino, { devolve: [number, number]; lucro: [number, number] }> = {
  amigavel: { devolve: [0.94, 0.98], lucro: [0.3, 0.4] },
  normal: { devolve: [0.91, 0.94], lucro: [0.2, 0.3] },
  cassino: { devolve: [0.88, 0.9], lucro: [0.15, 0.2] },
  impiedoso: { devolve: [0.7, 0.8], lucro: [0.07, 0.11] },
}

function noitesDoRobo(maquina: MaquinaDoCassino, nivel: NivelDoCassino) {
  const noites = NOITES * SEMENTES[nivel]
  let sorteio = criarSorteio(SEMENTE)
  let [pote, apostado, pago, grandes, noLucro] = [0, 0, 0, 0, 0]
  for (let noite = 0; noite < noites; noite++) {
    if (noite % NOITES === 0) sorteio = criarSorteio(SEMENTE + noite / NOITES)
    let fichas = FICHAS
    for (let puxada = 0; puxada < PUXADAS && fichas > 0; puxada++) {
      const { giro, pote: depois } = girar(maquina, nivel, { valor: 1, linhas: maquina === 'pirata' ? 5 : 1 }, pote, sorteio)
      pote = depois
      fichas += giro.premio - 1
      apostado++
      pago += giro.premio
      if (giro.grande !== undefined) grandes++
    }
    if (fichas > FICHAS) noLucro++
  }
  return { devolve: pago / apostado, lucro: noLucro / noites, umGrandeEm: apostado / grandes }
}

describe('10.000 noites do robô, com semente fixa', () => {
  for (const maquina of MAQUINAS_DO_CASSINO) {
    for (const nivel of NIVEIS_DO_CASSINO) {
      it(`${maquina}, nível ${nivel}`, () => {
        const { devolve, lucro, umGrandeEm } = noitesDoRobo(maquina, nivel)
        const conta = devolucaoMedia(maquina, nivel)
        console.info(`${maquina} ${nivel}: devolve ${(devolve * 100).toFixed(1)}% (conta exata ${(conta * 100).toFixed(1)}%), lucro em ${(lucro * 100).toFixed(1)}% das noites, grande 1 em ${umGrandeEm.toFixed(0)}`)
        const faixa = FAIXAS[nivel]
        for (const valor of [devolve, conta]) {
          expect(valor).toBeGreaterThanOrEqual(faixa.devolve[0])
          expect(valor).toBeLessThanOrEqual(faixa.devolve[1])
        }
        expect(lucro).toBeGreaterThanOrEqual(faixa.lucro[0])
        expect(lucro).toBeLessThanOrEqual(faixa.lucro[1])
        expect(umGrandeEm).toBeGreaterThanOrEqual(4000)
        expect(umGrandeEm).toBeLessThanOrEqual(6000)
      }, 60_000)
    }
  }

  it('o número do painel vale para as linhas e a aposta escolhidas, e não só para uma linha', () => {
    // Medidos à parte, em 20.000 noites de 100 fichas: 1, 3, 5 e 9 linhas de 1 ficha, e as 9 com a aposta mínima em 5.
    const [certo, folga] = [[18.3, 23.3, 19.9, 16.2, 2.7], 2]
    const mesas = [...[1, 3, 5, 9].map((linhas) => ({ valor: 1, linhas })), { valor: 5, linhas: 9 }]
    mesas.forEach((aposta, i) => {
      const deCem = jogarNoites({ maquina: 'moderno', nivel: 'cassino', aposta, fichas: FICHAS })(NOITES_DA_CONTA)
      expect(Math.abs(deCem - certo[i]), `${aposta.linhas} linhas de ${aposta.valor}: ${deCem}`).toBeLessThan(folga)
    })
  }, 60_000)

  it('a mesma semente dá a mesma puxada, e a aposta maior paga na mesma proporção', () => {
    const puxar = (valor: number) => girar('moderno', 'cassino', { valor, linhas: 9 }, 0, criarSorteio(77)).giro
    expect(puxar(1)).toEqual(puxar(1))
    expect(puxar(5).premio).toBe(puxar(1).premio * 5)
  })
})
