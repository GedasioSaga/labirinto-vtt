import { describe, expect, it } from 'vitest'
import { AJUSTES_DE_FABRICA } from '../../regras/narracao'
import { lugarDaNarracao, type Retangulo } from './lugarDaNarracao'
import { comNarracao, FILA_MAX, semVencidas, VENCE_EM_MS, type NarracaoNaFila } from './filaDaNarracao'

const frase = (id: string, recebidaEm: number): NarracaoNaFila => ({ id, texto: `frase ${id}`, tela: AJUSTES_DE_FABRICA, recebidaEm })
const ids = (fila: readonly NarracaoNaFila[]): string[] => fila.map((uma) => uma.id)
const toca = (a: Retangulo, b: Retangulo): boolean => a.x < b.x + b.largura && b.x < a.x + a.largura && a.y < b.y + b.altura && b.y < a.y + a.altura

describe('A fila das frases', () => {
  it('duas seguidas esperam a vez, na ordem; a repetida não entra, e a fila tem teto', () => {
    const duas = comNarracao(comNarracao([], frase('a', 0)), frase('b', 1))
    expect(ids(duas)).toEqual(['a', 'b'])
    expect(ids(comNarracao(duas, frase('a', 2)))).toEqual(['a', 'b'])
    const cheia = Array.from({ length: FILA_MAX + 5 }, (_, i) => frase(String(i), i)).reduce<readonly NarracaoNaFila[]>(comNarracao, [])
    expect(cheia).toHaveLength(FILA_MAX)
    // A que está na tela fica: sai a segunda, a mais velha das que esperam.
    expect(cheia[0].id).toBe('0')
    expect(cheia.at(-1)?.id).toBe(String(FILA_MAX + 4))
  })

  it('a tela coberta segura a frase; passou do prazo, ela não sobe mais, e a que acabou de chegar sobe', () => {
    const fila = [frase('velha', 1000), frase('nova', 1000 + VENCE_EM_MS)]
    // Coberta desde os 2 s: a velha conta desde a cobertura, e a nova, desde que chegou.
    expect(ids(semVencidas(fila, 2000, 2000 + VENCE_EM_MS - 1))).toEqual(['velha', 'nova'])
    expect(ids(semVencidas(fila, 2000, 2000 + VENCE_EM_MS))).toEqual(['nova'])
    // Livre, ela só espera a vez da outra: nunca vence.
    expect(ids(semVencidas(fila, null, 9_999_999))).toEqual(['velha', 'nova'])
  })
})

describe('O lugar da frase no alto da tela', () => {
  const tela = { largura: 1280, altura: 720 }
  const caixa = { largura: 700, altura: 110 }

  it('com a tela livre, no alto e no meio', () => {
    expect(lugarDaNarracao(tela, caixa, [])).toEqual({ x: 290, y: 24 })
  })

  it('desce para baixo do placar no meio do alto, sem encostar', () => {
    const placar: Retangulo = { x: 540, y: 10, largura: 200, altura: 60 }
    const lugar = lugarDaNarracao(tela, caixa, [placar])
    expect(lugar).not.toBeNull()
    if (lugar !== null) expect(toca({ ...lugar, ...caixa }, placar)).toBe(false)
    expect(lugar?.x).toBe(290)
  })

  it('com um painel alto de um lado, anda para o outro em vez de ir ao pé da tela', () => {
    const painel: Retangulo = { x: 0, y: 0, largura: 420, altura: 720 }
    const lugar = lugarDaNarracao(tela, caixa, [painel])
    expect(lugar?.y).toBe(24)
    expect(lugar?.x).toBeGreaterThanOrEqual(420)
  })

  it('com o painel aberto e um cartão no alto, desce para baixo do cartão em vez de cobrir a barra do painel', () => {
    const cartao: Retangulo = { x: 848, y: 12, largura: 420, altura: 138 }
    expect(lugarDaNarracao(tela, { largura: 580, altura: 134 }, [cartao], 462)).toEqual({ x: 581, y: 162 })
    expect(lugarDaNarracao(tela, { largura: 430, altura: 134 }, [cartao, { x: 489, y: 160, largura: 594, altura: 430 }], 290)?.x, 'sem outro lugar, vai por cima do painel').toBeLessThan(290)
  })

  it('sem lugar livre na metade de cima, não sobe', () => {
    expect(lugarDaNarracao(tela, caixa, [{ x: 0, y: 0, largura: 1280, altura: 700 }])).toBeNull()
  })
})
