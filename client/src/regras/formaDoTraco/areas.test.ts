import { describe, expect, it } from 'vitest'
import type { RegionPoint } from '../../types/map'
import { areaDoContorno, dentroDoContorno, distanciaAoTrecho, type Ponto } from '../cidade/contas'
import { CANTOS_SEM_PAREDE, contornoDaArea, contornoQueCabe, seCruza } from './contorno'
import { areaDoTraco, celulasDaArea, type AreaDoTraco } from './formaDoTraco'
import { mexerNoContorno } from './mexer'
import { comprimentoDoCaminho, pinceladasQueEnchem, PONTOS_DO_CAMINHO } from './pinceladas'

const contorno = (...volta: Ponto[]): AreaDoTraco => ({ tipo: 'contorno', voltas: [volta] })
const pelaForma = (forma: 'retangulo' | 'circulo' | 'mao', ...pontos: Ponto[]): AreaDoTraco => {
  const area = areaDoTraco(forma, pontos, { tamanho: 1 })
  if (area === null) throw new Error('a forma não deu área')
  return area
}

const AREAS: Record<string, AreaDoTraco> = {
  'retângulo grande': pelaForma('retangulo', [3, 4], [43, 29]),
  'retângulo de sala': pelaForma('retangulo', [0, 0], [8, 6]),
  oval: pelaForma('circulo', [0, 0], [30, 12]),
  'corredor de um quadrado em L': contorno([0, 0], [1, 0], [1, 19], [20, 19], [20, 20], [0, 20]),
  'U com a boca para cima': contorno([0, 0], [6, 0], [6, 14], [18, 14], [18, 0], [24, 0], [24, 20], [0, 20]),
  'losango': contorno([20, 0], [40, 15], [20, 30], [0, 15]),
  'praça enorme': pelaForma('retangulo', [0, 0], [300, 300]),
}

const longe = (caminhos: readonly { pontos: readonly Ponto[] }[], x: number, y: number): number =>
  Math.min(...caminhos.flatMap(({ pontos }) => pontos.map((b, k) => distanciaAoTrecho(x, y, pontos[Math.max(0, k - 1)][0], pontos[Math.max(0, k - 1)][1], b[0], b[1]))))

describe('a área do gesto vira o dado que a ferramenta guarda', () => {
  it.each(Object.entries(AREAS))('%s: a pincelada enche, num caminho só, sem pintar o vizinho', (nome, area) => {
    const caminhos = pinceladasQueEnchem(area)
    expect(caminhos).toHaveLength(1)
    const [{ pontos, raio }] = caminhos
    const { i0, j0, L, dentro } = celulasDaArea(area)
    const cheias = [...dentro.keys()].filter((q) => dentro[q] === 1)
    const salto = Math.ceil(cheias.length / 3000)
    const olhadas = cheias.filter((_v, k) => k % salto === 0)
    const pintadas = olhadas.filter((q) => longe(caminhos, (i0 + (q % L) + 0.5) / 2, (j0 + Math.floor(q / L) + 0.5) / 2) <= raio)
    expect(pintadas.length / olhadas.length).toBeGreaterThanOrEqual(0.96)
    // Ponto a ponto do caminho: o disco do pincel nunca passa da beira por mais de 0,3 quadrado.
    const volta = area.tipo === 'contorno' ? area.voltas[0] : []
    const beira = (x: number, y: number): number => Math.min(...volta.map(([ax, ay], k) => distanciaAoTrecho(x, y, ax, ay, volta[(k + 1) % volta.length][0], volta[(k + 1) % volta.length][1])))
    for (const [k, [bx, by]] of pontos.entries()) {
      const [ax, ay] = pontos[Math.max(0, k - 1)]
      for (const t of [0.2, 0.4, 0.6, 0.8, 1]) {
        const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t]
        expect(dentroDoContorno(volta, x, y)).toBe(true)
        expect(raio - beira(x, y)).toBeLessThanOrEqual(0.3)
      }
    }
    // O peso que a jogadora recebe, um ponto a cada quarto de raio: a praça enorme não pesa mais que a sala.
    expect(comprimentoDoCaminho(pontos) / (raio / 4)).toBeLessThanOrEqual(nome.startsWith('corredor') ? PONTOS_DO_CAMINHO : 3_500)
  })

  it('um contorno só: a mão sem a ponta que sobrou, o pincel nos cantos que cabem, e o pincel que soma e tira sem mexer no canto de longe', () => {
    // A mão começa em (0,0), dá a volta e passa 2 quadrados além da linha por onde começou.
    const mao = contornoDaArea(pelaForma('mao', [0, 0], [10, 0], [10, 10], [2, 10], [2, -2]), 50)
    expect(seCruza(mao)).toBe(false)
    expect(Math.min(...mao.map((p) => p.y))).toBe(0)
    expect(seCruza([{ x: 0, y: 0 }, { x: 50, y: 50 }, { x: 50, y: 0 }, { x: 0, y: 50 }])).toBe(true)

    const onda = Array.from({ length: 200 }, (_, k): Ponto => [k / 2, 10 + Math.sin(k / 3) * 6])
    const pincel = contornoQueCabe({ tipo: 'pincel', traco: onda, tamanho: 3 }, 50, CANTOS_SEM_PAREDE) ?? []
    expect(pincel.length).toBeGreaterThan(20)
    expect(pincel.length).toBeLessThanOrEqual(CANTOS_SEM_PAREDE)
    expect(seCruza(pincel)).toBe(false)

    const sala: RegionPoint[] = [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 500 }, { x: 0, y: 500 }]
    const area = (anel: readonly RegionPoint[]): number => areaDoContorno(anel.map((p): Ponto => [p.x, p.y]))
    const maior = mexerNoContorno(sala, [{ x: 1000, y: 250 }], 100, false, 50)
    expect(maior.pedacos).toHaveLength(1)
    expect(area(maior.pedacos[0])).toBeCloseTo(500_000 + (Math.PI * 100 * 100) / 2, -3)
    expect(maior.pedacos[0]).toEqual(expect.arrayContaining(sala))
    // O corte de cima a baixo deixa dois pedaços; a mordida no meio é buraco.
    const partida = mexerNoContorno(sala, [{ x: 400, y: -100 }, { x: 400, y: 600 }], 50, true, 50)
    expect(partida.pedacos.map(area).map(Math.round)).toEqual([expect.closeTo(275_000, -3), expect.closeTo(175_000, -3)])
    expect(mexerNoContorno(sala, [{ x: 500, y: 250 }], 75, true, 50)).toMatchObject({ buraco: true })
  })

  it('o traço comprido do pincel não entorta: ou a beira fica no lugar, ou ele não cabe; e a linha reta é exata', () => {
    const onda = (comprido: number): Ponto[] => Array.from({ length: comprido * 2 }, (_, k) => [k / 2, 10 + Math.sin(k / 6) * 6])
    const cabem = [50, 100, 200, 400].map((comprido) => {
      const traco = onda(comprido)
      const cabe = contornoQueCabe({ tipo: 'pincel', traco, tamanho: 3 }, 50, CANTOS_SEM_PAREDE)
      const anel = cabe ?? []
      for (const [k, a] of anel.entries()) {
        const b = anel[(k + 1) % anel.length]
        // A beira e o meio de cada lado: a 1,5 quadrado do traço, com um quinto disso de folga.
        for (const [x, y] of [[a.x, a.y], [(a.x + b.x) / 2, (a.y + b.y) / 2]]) expect(Math.abs(longe([{ pontos: traco }], x / 50, y / 50) - 1.5)).toBeLessThan(0.45)
      }
      return cabe !== null
    })
    expect(cabem).toEqual([true, true, true, false])

    const reta = contornoDaArea({ tipo: 'pincel', traco: [[0, 0], [1000, 1000]], tamanho: 4 }, 50)
    expect(reta.length).toBeLessThan(30)
    expect(areaDoContorno(reta.map((p): Ponto => [p.x / 50, p.y / 50])) / (1000 * Math.SQRT2 * 4 + Math.PI * 4)).toBeCloseTo(1, 2)
  })
})
