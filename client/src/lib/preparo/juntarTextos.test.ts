import { describe, expect, it } from 'vitest'
import { juntarTextos } from './juntarTextos'

/** Nenhum parágrafo que continua nas duas janelas some ao juntar (achado em 27/12/2026: mover numa e editar o vizinho na outra). */

const paragrafo = (texto: string) => ({ type: 'paragraph', content: [{ type: 'text', text: texto }] })
const textoDe = (no: unknown): string => (no as ReturnType<typeof paragrafo>).content[0]?.text ?? ''
const juntos = (base: string[], minha: string[], dela: string[]): string[] =>
  juntarTextos(base.map(paragrafo), minha.map(paragrafo), dela.map(paragrafo), (_base, meu) => meu).map(textoDe)

/** Sorteio com semente: a mesma semente dá o mesmo caso. */
function sorteio(semente: number): (ate: number) => number {
  let s = semente
  return (ate) => {
    s = (s * 48271) % 2147483647
    return s % ate
  }
}

/** Uma janela mexe no texto: move, edita, apaga e escreve, de 1 a 4 vezes. */
function mexido(base: readonly string[], ate: (n: number) => number, marca: string): string[] {
  const texto = [...base]
  for (let vez = ate(4); vez >= 0; vez -= 1) {
    const onde = ate(Math.max(1, texto.length))
    const gesto = ate(4)
    if (gesto === 0) texto.splice(ate(texto.length + 1), 0, ...texto.splice(onde, 1))
    else if (gesto === 1 && texto.length > 0) texto[onde] = `${texto[onde]}${marca}${vez}`
    else if (gesto === 2) texto.splice(onde, 1)
    else texto.splice(onde, 0, `novo ${marca}${vez}`)
  }
  return texto
}

describe('juntarTextos', () => {
  it('mover um parágrafo numa janela e editar o vizinho na outra não apaga o que foi movido', () => {
    expect(juntos(['A', 'B'], ['B', 'A', 'C'], ['A', 'B2'])).toEqual(['A', 'B2', 'C'])
    expect(juntos(['A', 'B'], ['A', 'B2'], ['B', 'A', 'C'])).toEqual(expect.arrayContaining(['A', 'B2', 'C']))
  })

  it('em 3.000 pares sorteados, o que está nas duas janelas continua, e o que uma escreveu também', () => {
    const sumiram: unknown[] = []
    for (let caso = 1; caso <= 3000; caso += 1) {
      const ate = sorteio(caso * 7919)
      const base = ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, 1 + ate(6))
      const [minha, dela] = [mexido(base, ate, 'm'), mexido(base, ate, 'd')]
      const saiu = juntos(base, minha, dela)
      const devem = [...minha.filter((texto) => dela.includes(texto) || !base.includes(texto)), ...dela.filter((texto) => !base.includes(texto))]
      const falta = devem.filter((texto) => !saiu.includes(texto))
      if (falta.length > 0) sumiram.push({ base, minha, dela, saiu, falta })
    }
    expect(sumiram.slice(0, 3), `${sumiram.length} casos`).toEqual([])
  })
})
