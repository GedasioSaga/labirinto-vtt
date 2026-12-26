import { describe, expect, it } from 'vitest'
import { lugarDaFesta } from '../../regras/cassino/noMapa'
import { PuxadaEmCena } from './encenacao'

/** O que se vê da máquina: a festa no mapa abre no objeto, e com movimento reduzido o rolo não corre. */
describe('a máquina em cena', () => {
  it('a festa abre no meio do objeto, que é onde o objeto diz que está', () => {
    expect(lugarDaFesta({ x: 325, y: 225, width: 50, height: 150 }, { x: 10, y: 20, escala: 2 })).toEqual({ x: 660, y: 470, lado: 300 })
  })

  it('com movimento reduzido cada rolo fica quieto até parar, e aparece uma vez só no que saiu', () => {
    const cena = new PuxadaEmCena('antigo', [['bar', 'sete', 'limao'], ['sino', 'bar', 'sete'], ['limao', 'bar', 'sino']], () => undefined, () => 0.3)
    cena.puxar(0)
    cena.chegou({ rodadas: [{ janela: [['sete', 'sete', 'bar'], ['sino', 'sete', 'bar'], ['limao', 'sete', 'bar']], ganhos: [], premio: 0 }], premio: 0 }, 50)
    const lugares = [new Set<number>(), new Set<number>(), new Set<number>()]
    for (let t = 50; t < 6_000; t += 16) {
      cena.quadro(t)
      cena.posicoes(t, true).forEach((onde, rolo) => lugares[rolo].add(onde))
    }
    expect(lugares.map((vistos) => vistos.size)).toEqual([2, 2, 2])
  })

  it('um toque nos giros grátis encurta os que faltam, e nenhum deixa de aparecer', () => {
    const rodada = { janela: Array.from({ length: 5 }, () => ['moeda', 'garrafa', 'mapa'] as const), ganhos: [], premio: 0 }
    const puxada = (tocaEm: number) => {
      const eventos: string[] = []
      const cena = new PuxadaEmCena('pirata', null, ({ tipo }) => eventos.push(tipo), () => 0.3)
      cena.puxar(0)
      cena.chegou({ rodadas: Array.from({ length: 6 }, () => rodada), premio: 0 }, 50)
      let t = 0
      for (; t < 30_000 && cena.fase !== 'parada'; t += 16) {
        if (t >= tocaEm && t < tocaEm + 16) cena.apressar(t)
        cena.quadro(t)
      }
      return { segundos: t / 1000, vistas: eventos.filter((tipo) => tipo === 'rodada').length }
    }
    const [sozinha, comUmToque] = [puxada(Infinity), puxada(3_000)]
    expect([sozinha.vistas, comUmToque.vistas]).toEqual([6, 6])
    expect(sozinha.segundos).toBeGreaterThan(14)
    expect(comUmToque.segundos).toBeLessThan(9)
  })
})
