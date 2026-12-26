/** Largar rostos na parede da Teia sem esconder ninguém. Dados inventados. */
import { describe, expect, it } from 'vitest'
import { seCobrem, semCobrir, type CaixaDoRosto } from './semCobrir'

const CAIXA: CaixaDoRosto = { lado: 50, cima: 30, baixo: 60 }
const ids = Array.from({ length: 200 }, (_, i) => `v${i}`)
const caixas = new Map(ids.map((id) => [id, CAIXA]))
/** Uma parede cheia: 20 por 10, com vãos de 12 px. */
const cheia = new Map(ids.map((id, i) => [id, { x: (i % 20) * 116, y: Math.floor(i / 20) * 106 }]))
const cobertos = (lugares: ReadonlyMap<string, { x: number; y: number }>) => [...lugares].flatMap(([a, ponto], i) => [...lugares].slice(i + 1).filter(([, outro]) => seCobrem({ ponto, caixa: CAIXA }, { ponto: outro, caixa: CAIXA })).map(([b]) => `${a} ${b}`))

describe('largar na parede da Teia', () => {
  it('onde há espaço fica exatamente onde se largou; em cima de outro, escorrega o mínimo e os dois aparecem', () => {
    const lugares = new Map([['v0', { x: 0, y: 0 }], ['v1', { x: 400, y: 0 }]])
    expect(semCobrir(new Map([['v0', { x: 290, y: 7 }]]), lugares, caixas).get('v0')).toEqual({ x: 290, y: 7 })
    const largado = { x: 380, y: 0 }
    const ficou = semCobrir(new Map([['v0', largado]]), lugares, caixas).get('v0') ?? largado
    expect(cobertos(new Map([...lugares, ['v0', ficou]]))).toEqual([])
    // Largado um pouco à esquerda do outro, sai pela esquerda: 84 px bastam para os 104 de um lado ao outro.
    expect(ficou.x).toBeLessThan(400)
    expect(Math.hypot(ficou.x - largado.x, ficou.y - largado.y)).toBeLessThanOrEqual(90)
  })

  it('numa parede cheia fica perto de onde se largou, com os retratos à vista, e ninguém mais sai do lugar', () => {
    const pedidos = new Map(['v0', 'v1', 'v20'].map((id, i) => [id, { x: 900 + i * 40, y: 500 }]))
    const ficaram = semCobrir(pedidos, cheia, caixas)
    const depois = [...new Map([...cheia, ...ficaram])]
    const retratosJuntos = depois.flatMap(([a, p], i) => depois.slice(i + 1).filter(([, q]) => Math.hypot(p.x - q.x, p.y - q.y) < 60).map(([b]) => `${a} ${b}`))
    expect(retratosJuntos).toEqual([])
    for (const [id, { x, y }] of pedidos) expect(Math.hypot((ficaram.get(id)?.x ?? 0) - x, (ficaram.get(id)?.y ?? 0) - y)).toBeLessThan(150)
  })

  it('pela seta o rosto passa para o outro lado de quem está no caminho', () => {
    const lugares = new Map([['v0', { x: 0, y: 0 }], ['v1', { x: 110, y: 0 }]])
    const depois = semCobrir(new Map([['v0', { x: 24, y: 0 }]]), lugares, caixas, { x: 24, y: 0 }).get('v0')
    expect(depois).toEqual({ x: 216, y: 0 })
    // Onde ninguém cabe com o nome, a seta anda assim mesmo, em vez de atravessar a parede inteira.
    expect(semCobrir(new Map([['v0', { x: 24, y: 0 }]]), cheia, caixas, { x: 24, y: 0 }).get('v0')).toEqual({ x: 24, y: 0 })
  })
})
