import { describe, expect, it } from 'vitest'
import type { QuantidadeDoInterior } from './arranjo'
import { EPOCAS, mobiliada, type SalaMobiliada } from './comodosDaMesa.testkit'
import { alvoDaQuantidade, FATOR_DA_QUANTIDADE } from './quantidade'
import type { ModeloDaRegua } from './regua/tabela'

describe('alvoDaQuantidade: a régua da arrumação pela quantidade', () => {
  // A cozinha média de 8x6 (48 casas): piso 16, alvo 32 e teto 42 por 100 casas = 8, 15 e 20 peças.
  const cozinha = { piso: 8, alvo: 15, teto: 20 }

  it('a Média e a quantidade ausente são o alvo de hoje', () => {
    expect(alvoDaQuantidade(cozinha)).toBe(15)
    expect(alvoDaQuantidade(cozinha, 'media')).toBe(15)
  })

  it('a Pouca fica no piso mais metade do que passa dele; a Muita, 1,6 vez, até o teto', () => {
    expect(alvoDaQuantidade(cozinha, 'pouca')).toBe(8 + 3)
    expect(alvoDaQuantidade(cozinha, 'cheia')).toBe(20)
    // O quarto rico de 6x5 (30 casas): piso 5, alvo 8, teto 10.
    expect(alvoDaQuantidade({ piso: 5, alvo: 8, teto: 10 }, 'pouca')).toBe(6)
    expect(alvoDaQuantidade({ piso: 5, alvo: 8, teto: 10 }, 'cheia')).toBe(10)
    expect(FATOR_DA_QUANTIDADE).toEqual({ pouca: 0.5, media: 1, cheia: 1.6 })
  })

  it('pelo menos 1 peça de diferença, sem passar do piso nem do teto', () => {
    // 1 acima do piso: a metade arredonda para baixo, mas a Pouca ainda tira 1; a Muita põe 1 se o teto deixa.
    expect(alvoDaQuantidade({ piso: 3, alvo: 4, teto: 6 }, 'pouca')).toBe(3)
    expect(alvoDaQuantidade({ piso: 3, alvo: 4, teto: 6 }, 'cheia')).toBe(5)
    // O alvo no piso: a Pouca não desce dele. O alvo no teto: a Muita não sobe.
    expect(alvoDaQuantidade({ piso: 2, alvo: 2, teto: 6 }, 'pouca')).toBe(2)
    expect(alvoDaQuantidade({ piso: 2, alvo: 2, teto: 6 }, 'cheia')).toBe(3)
    expect(alvoDaQuantidade({ piso: 2, alvo: 6, teto: 6 }, 'cheia')).toBe(6)
  })

  it('a régua torta (o teto do mestre abaixo do piso) nunca troca o sentido', () => {
    // O teto escolhido pelo mestre manda: piso e alvo descem com ele, e nada passa do alvo para o lado errado.
    const torta = { piso: 4, alvo: 3, teto: 3 }
    expect(alvoDaQuantidade(torta, 'pouca')).toBeLessThanOrEqual(3)
    expect(alvoDaQuantidade(torta, 'cheia')).toBe(3)
  })
})

/*
 * POUCA, MÉDIA E MUITA NA SALA PRONTA (24/12/2026, item 17): as três são a mesma sala, com menos e com mais coisa. Medido
 * em 200 sementes antes do conserto: a mesma mediana de peças na cela, no templo, no banheiro e no quintal, e de 8% a 40%
 * a mais na Muita que na Pouca nos outros onze.
 */
describe('comAQuantidade: a Pouca, a Média e a Muita da mesma sala', () => {
  const SALA_MEDIA: Readonly<Record<ModeloDaRegua, readonly [number, number]>> = {
    quarto: [5, 5], salaDeEstar: [7, 5], cozinha: [6, 5], banheiro: [4, 3], taverna: [12, 9], loja: [7, 6], ferraria: [8, 7], escritorio: [6, 5], delegacia: [7, 6],
    salaDeRadio: [9, 7], hospital: [8, 6], cela: [4, 3], templo: [8, 11], deposito: [7, 6], estabulo: [8, 6], paiol: [6, 6], quintal: [8, 6],
  }
  const SEMENTES = 4
  /** A Muita tem pelo menos 30% mais peças que a Pouca, na mediana. */
  const A_MAIS = 1.3
  const PADROES = ['pobre', 'medio', 'rico'] as const
  const mediana = (l: readonly number[]): number => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]
  const lugares = (s: SalaMobiliada): Set<string> => new Set(s.moveis.map((m) => `${m.mobilia}@${m.x.toFixed(1)},${m.y.toFixed(1)}`))

  it('a Média não muda, a Pouca sai dela, a Muita entra nela, e nenhuma fica com mais falta', { timeout: 180_000 }, () => {
    // `Object.entries` devolve a chave como texto; a tabela acima só tem modelos da régua.
    for (const [modelo, [largura, altura]] of Object.entries(SALA_MEDIA) as [ModeloDaRegua, readonly [number, number]][]) {
      const razoes: number[] = []
      for (let semente = 1; semente <= SEMENTES; semente += 1)
        for (const epoca of EPOCAS) {
          const sala = (quantidade?: QuantidadeDoInterior): SalaMobiliada => mobiliada({ modelo, semente, epoca, largura, altura, opcoes: { padrao: PADROES[semente % 3], quantidade } })
          const [pouca, media, muita, semEscolha] = [sala('pouca'), sala('media'), sala('cheia'), sala()]
          const onde = `${modelo} ${semente} ${epoca}`
          expect([...lugares(media)], `${onde}: sem escolha é a Média`).toEqual([...lugares(semEscolha)])
          const [p, m, c] = [lugares(pouca), lugares(media), lugares(muita)]
          expect([...p].filter((x) => !m.has(x)), `${onde}: a Pouca só tem o que a Média tem`).toEqual([])
          expect([...m].filter((x) => !c.has(x)), `${onde}: a Muita tem tudo o que a Média tem`).toEqual([])
          expect(Math.max(pouca.faltas.length, muita.faltas.length), `${onde}: faltas`).toBeLessThanOrEqual(media.faltas.length)
          razoes.push(muita.moveis.length / pouca.moveis.length)
        }
      expect(mediana(razoes), `${modelo}: Muita sobre Pouca`).toBeGreaterThanOrEqual(A_MAIS)
    }
  })
})
