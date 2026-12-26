import { describe, expect, it } from 'vitest'
import { AJUSTES_DE_FABRICA, lerAjustesDaNarracao, partesDaNarracao, tempoDaParteMs, PARTE_MAX } from './narracao'

const letras = (texto: string): number => [...new Intl.Segmenter('pt-BR', { granularity: 'grapheme' }).segment(texto)].length
const semBrancos = (texto: string): string => texto.replace(/\s+/g, '')

describe('A narração em partes', () => {
  it('a frase curta sobe inteira, com a quebra de linha do mestre, e nada vira parte vazia', () => {
    expect(partesDaNarracao('A porta range.\nNinguém atrás dela.')).toEqual(['A porta range.\nNinguém atrás dela.'])
    expect(partesDaNarracao('Silêncio')).toEqual(['Silêncio'])
    expect(partesDaNarracao('  \n\n  ')).toEqual([])
    // A linha em branco é uma pausa: cada estrofe é uma parte.
    expect(partesDaNarracao('O sino toca.\n\n\nO mar responde.')).toEqual(['O sino toca.', 'O mar responde.'])
  })

  it('o texto comprido vira partes que cabem, cortadas no fim da frase, sem perder nem repetir letra', () => {
    const texto = `${'A névoa desce pela encosta e engole a vila inteira, casa por casa. '.repeat(12)}Depois disso, ninguém fala.`
    const partes = partesDaNarracao(texto)
    expect(partes.length).toBeGreaterThan(4)
    for (const parte of partes) {
      expect(letras(parte)).toBeLessThanOrEqual(PARTE_MAX)
      expect(parte.endsWith('.')).toBe(true)
    }
    expect(semBrancos(partes.join(''))).toBe(semBrancos(texto))
    // Muitas linhas curtas também cabem: no máximo três por vez.
    const verso = Array.from({ length: 10 }, (_, i) => `verso ${i}`).join('\n')
    for (const parte of partesDaNarracao(verso)) expect(parte.split('\n').length).toBeLessThanOrEqual(3)
  })

  it('a palavra que não acaba e os emojis de várias peças são cortados entre letras, nunca no meio', () => {
    const familia = '👨‍👩‍👧‍👦'
    const partes = partesDaNarracao(familia.repeat(200))
    for (const parte of partes) expect(semBrancos(parte.replaceAll(familia, ''))).toBe('')
    expect(partes.reduce((soma, parte) => soma + letras(parte), 0)).toBe(200)
    const grito = partesDaNarracao('A'.repeat(1000))
    expect(grito.join('')).toBe('A'.repeat(1000))
    expect(Math.max(...grito.map(letras))).toBeLessThanOrEqual(PARTE_MAX)
  })

  it('com a letra maior, cabe menos em cada parte', () => {
    const texto = 'A névoa desce pela encosta e engole a vila inteira, casa por casa. '.repeat(6)
    expect(Math.max(...partesDaNarracao(texto, 160).map(letras))).toBeLessThanOrEqual(Math.round((PARTE_MAX * 100) / 160))
  })
})

describe('O tempo e os ajustes', () => {
  it('cada parte fica o tempo de ler, com um mínimo, e o ajuste do mestre multiplica', () => {
    const curta = tempoDaParteMs('Silêncio.', 100)
    const longa = tempoDaParteMs('A'.repeat(PARTE_MAX), 100)
    expect(curta).toBe(3500)
    expect(longa).toBeGreaterThan(9000)
    expect(longa).toBeLessThan(13_000)
    expect(tempoDaParteMs('Silêncio.', 200)).toBe(7000)
  })

  it('o ajuste torto vale o de fábrica, um a um, e o que passa da faixa para na beira', () => {
    expect(lerAjustesDaNarracao(undefined)).toEqual(AJUSTES_DE_FABRICA)
    expect(lerAjustesDaNarracao({ letra: 'enorme', tempo: 9999, som: -5 })).toEqual({ letra: 100, tempo: 250, som: 0 })
    expect(lerAjustesDaNarracao({ letra: Number.NaN, tempo: 130, som: 40, segredo: 'x' })).toEqual({ letra: 100, tempo: 130, som: 40 })
  })
})
