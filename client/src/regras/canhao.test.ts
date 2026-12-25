import { describe, expect, it } from 'vitest'
import { atingidos, canhaoPadraoDaPeca, espalhamento, lerCanhaoDoArquivo, mirar, pedacosNaLuz, quedasDoTiro, resolverCanhao, soltarTiro } from './canhao'
import type { Prop } from '../types/map'
import { podePegar } from './pegaDoCanhao'

const G = 50
const ORIGEM = { x: 0, y: 0 }
const DIREITA = 0
/** Sorte fixa: a mesma sequência dá a mesma queda (a semente do mestre no teste). */
const sorteFixa = (valores: number[]) => {
  let i = 0
  return () => valores[i++ % valores.length]
}

describe('o tiro de canhão: alcance, especialidade e onde cai', () => {
  it('a mira vale no anel do alcance e na abertura do cano; fora, para na beira e diz por quê', () => {
    const muralha = resolverCanhao({ modelo: 'muralha', lado: 'grupo', quem: 'todos' })
    expect(mirar(muralha, ORIGEM, DIREITA, { x: 10 * G, y: 0 }, G)).toMatchObject({ recusa: null, casas: 10 })
    const longe = mirar(muralha, ORIGEM, DIREITA, { x: 30 * G, y: 0 }, G)
    expect(longe.recusa).toBe('Longe demais')
    expect(longe.ponto.x).toBeCloseTo(17 * G)
    expect(mirar(muralha, ORIGEM, DIREITA, { x: 1 * G, y: 0 }, G).recusa).toBe('Perto demais')
    // A muralha vira 60 graus no total: para trás não vira; o morteiro dá a volta inteira.
    expect(mirar(muralha, ORIGEM, DIREITA, { x: -10 * G, y: 0 }, G).recusa).toBe('Não vira tanto')
    const morteiro = resolverCanhao({ modelo: 'morteiro', lado: 'grupo', quem: 'todos' })
    expect(mirar(morteiro, ORIGEM, DIREITA, { x: -10 * G, y: 0 }, G).recusa).toBeNull()
    // O alcance do mestre vence o do modelo.
    expect(mirar(resolverCanhao({ modelo: 'muralha', lado: 'grupo', quem: 'todos', alcance: 25 }), ORIGEM, DIREITA, { x: 24 * G, y: 0 }, G).recusa).toBeNull()
  })

  it('cada especialidade cai do seu jeito: o órgão solta 9 em leque, o morteiro pega a área, o jato queima o caminho', () => {
    const orgao = resolverCanhao({ modelo: 'orgao', lado: 'grupo', quem: 'todos' })
    const miraDoOrgao = mirar(orgao, ORIGEM, DIREITA, { x: 5 * G, y: 0 }, G)
    const leque = quedasDoTiro(orgao, ORIGEM, miraDoOrgao, 1, sorteFixa([0.5]), G)
    expect(leque).toHaveLength(9)
    expect(new Set(leque.map((p) => Math.round(p.y))).size).toBe(9)

    const morteiro = resolverCanhao({ modelo: 'morteiro', lado: 'grupo', quem: 'todos' })
    const fichas = [
      { id: 'perto', x: 10 * G + 1.5 * G, y: 0 },
      { id: 'longe', x: 10 * G + 5 * G, y: 0 },
    ]
    const aqui = [{ x: 10 * G, y: 0 }]
    expect(atingidos(morteiro, ORIGEM, aqui, fichas, G)).toEqual([{ id: 'perto', balas: 1, dano: 130 }])

    const jato = resolverCanhao({ modelo: 'jato', lado: 'grupo', quem: 'todos', dano: 50 })
    const noCaminho = [{ id: 'no-caminho', x: 2 * G, y: 0.3 * G }]
    expect(atingidos(jato, ORIGEM, [{ x: 5 * G, y: 0 }], noCaminho, G)).toEqual([{ id: 'no-caminho', balas: 1, dano: 50 }])
  })

  it('onde cai: a mesma sorte dá a mesma queda, a mira firme espalha menos, e nunca passa do alcance', () => {
    const gigante = resolverCanhao({ modelo: 'gigante', lado: 'grupo', quem: 'todos' })
    const mira = mirar(gigante, ORIGEM, DIREITA, { x: 19 * G, y: 0 }, G)
    const a = quedasDoTiro(gigante, ORIGEM, mira, 1, sorteFixa([0.1, 0.9]), G)
    expect(quedasDoTiro(gigante, ORIGEM, mira, 1, sorteFixa([0.1, 0.9]), G)).toEqual(a)
    expect(espalhamento(gigante, 19, 1)).toBeLessThan(espalhamento(gigante, 19, 0))
    for (let s = 0; s < 1; s += 0.07) {
      const [q] = quedasDoTiro(gigante, ORIGEM, mira, 0, sorteFixa([s, 0.99]), G)
      expect(Math.hypot(q.x, q.y) / G).toBeLessThanOrEqual(19 + 1e-9)
      expect(Math.hypot(q.x - mira.ponto.x, q.y - mira.ponto.y) / G).toBeLessThanOrEqual(espalhamento(gigante, 19, 0) + 1e-9)
    }
  })

  it('quem pega, a faixa só na luz e o arquivo torto', () => {
    const peca = { x: 0, y: 0, width: G * 3, height: G * 1.5, canhao: canhaoPadraoDaPeca('canhaoDeMuralha') }
    const semParede = { grid: G, walls: [] }
    expect(podePegar(peca, 'mestre', semParede)).toBeNull()
    expect(podePegar(peca, { x: 2 * G, y: 0 }, semParede)).toBeNull()
    expect(podePegar(peca, { x: 9 * G, y: 0 }, semParede)).toBe('Chegue mais perto')
    expect(podePegar({ ...peca, canhao: { ...peca.canhao, lado: 'inimigo' } }, { x: 2 * G, y: 0 }, semParede)).toBe('Só o mestre usa este')
    // Só a metade direita está na luz: a faixa que sai do canhão no escuro chega à jogadora só a partir dali.
    const pedacos = pedacosNaLuz({ x: -10 * G, y: 0 }, { x: 10 * G, y: 0 }, (p) => p.x >= 0, 20)
    expect(pedacos).toHaveLength(1)
    expect(pedacos[0][0].x).toBe(0)
    expect(pedacosNaLuz({ x: -10 * G, y: 0 }, { x: -1 * G, y: 0 }, (p) => p.x >= 0)).toEqual([])
    const torto = { id: 'c', src: '', x: 0, y: 0, width: 1, height: 1, canhao: { modelo: 'bazuca' } } as unknown as Prop
    expect(lerCanhaoDoArquivo(torto).canhao).toBeUndefined()
    const certo = { ...torto, canhao: { modelo: 'gigante', lado: 'inimigo', quem: 'mestre', alcance: 99, tremor: 3 } } as unknown as Prop
    expect(lerCanhaoDoArquivo(certo).canhao).toEqual({ modelo: 'gigante', lado: 'inimigo', quem: 'mestre', alcance: 40, tremor: 3 })
  })

  it('do círculo do inimigo dá para fugir: 250 ms para reagir e 4 casas por segundo', () => {
    const REACAO_S = 0.25
    const CASAS_POR_SEGUNDO = 4
    for (const modelo of ['morteiro', 'gigante'] as const) {
      const c = resolverCanhao({ modelo, lado: 'inimigo', quem: 'mestre' })
      for (const casas of [c.min, (c.min + c.max) / 2, c.max]) {
        const { voo } = soltarTiro(c, { x: 0, y: 0 }, { ponto: { x: casas * 50, y: 0 }, casas }, 1, () => 0.5, 50)
        // Do meio do círculo até a ficha inteira fora da área.
        expect((c.area + 0.5) / (voo - REACAO_S), modelo + ' a ' + casas).toBeLessThanOrEqual(CASAS_POR_SEGUNDO)
        expect(voo).toBeLessThan(5)
      }
      const doGrupo = resolverCanhao({ modelo, lado: 'grupo', quem: 'todos' })
      const mira = { ponto: { x: c.min * 50, y: 0 }, casas: c.min }
      expect(soltarTiro(c, { x: 0, y: 0 }, mira, 1, () => 0.5, 50).voo).toBeGreaterThan(soltarTiro(doGrupo, { x: 0, y: 0 }, mira, 1, () => 0.5, 50).voo)
    }
  })
})
