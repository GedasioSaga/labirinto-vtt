import { describe, expect, it } from 'vitest'
import { animacaoDoTremor, type AnimacaoDoTremor } from './tremor'
import { TREMOR_DO_ESCORREGAO, TREMOR_DO_ESTALO } from './lockpick/Tela'
import { TREMOR_DO_NEGADO } from './senha/Tela'

/**
 * O tremor medido no MODELO do WAAPI (a curva do todo sobre o progresso, e a
 * de cada quadro dentro do trecho dele), a cada 1 ms, sem navegador. É a
 * medida que a Senha fez no navegador (provas/tremor-do-negado.json), feita
 * aqui igual para os três tremores das fechaduras.
 */
function bezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const em = (a: number, b: number, t: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3
  return (x) => {
    let baixo = 0
    let alto = 1
    for (let i = 0; i < 60; i += 1) {
      const t = (baixo + alto) / 2
      if (em(x1, x2, t) < x) baixo = t
      else alto = t
    }
    return em(y1, y2, (baixo + alto) / 2)
  }
}

function curva(easing: string | undefined): (x: number) => number {
  const numeros = /cubic-bezier\(([^)]+)\)/.exec(easing ?? '')
  if (numeros === null) return (x) => x
  const [a, b, c, d] = numeros[1].split(',').map(Number)
  return bezier(a, b, c, d)
}

const pxDo = (quadro: Keyframe): number => Number(/translateX\((-?[\d.]+)px\)/.exec(String(quadro.transform))?.[1])

function deslocamento(animacao: AnimacaoDoTremor, ms: number): number {
  const { quadros, opcoes } = animacao
  const trechos = quadros.length - 1
  const posicao = curva(opcoes.easing)(Math.min(1, ms / opcoes.duration)) * trechos
  const i = Math.min(trechos - 1, Math.floor(posicao))
  const e = curva(typeof quadros[i].easing === 'string' ? quadros[i].easing : undefined)(posicao - i)
  return pxDo(quadros[i]) + (pxDo(quadros[i + 1]) - pxDo(quadros[i])) * e
}

/** Quando (ms) o tremor chega a 95% do primeiro extremo. */
function primeiroPicoMs(animacao: AnimacaoDoTremor): number {
  const alvo = pxDo(animacao.quadros[1])
  for (let ms = 0; ms <= animacao.opcoes.duration; ms += 1) if (deslocamento(animacao, ms) / alvo >= 0.95) return ms
  return Number.POSITIVE_INFINITY
}

/** A curva de antes no Lock pick: um ease-out forte no todo. */
function antigo(amplitude: number): AnimacaoDoTremor {
  const quadros: Keyframe[] = [0, amplitude, -amplitude, 0].map((px) => ({ transform: `translateX(${px}px)` }))
  return { quadros, opcoes: { duration: 140, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' } }
}

describe('o tremor das fechaduras', () => {
  const tremores = { estalo: TREMOR_DO_ESTALO, escorregao: TREMOR_DO_ESCORREGAO, negado: TREMOR_DO_NEGADO }

  it('cada vai e volta leva a sua fatia do tempo: 95% do primeiro extremo só perto do fim do 1º trecho', () => {
    for (const [nome, t] of Object.entries(tremores)) {
      const animacao = animacaoDoTremor(t.deslocamentos, t.duracaoMs)
      const fatia = t.duracaoMs / (t.deslocamentos.length + 1)
      expect(primeiroPicoMs(animacao), nome).toBeGreaterThanOrEqual(0.6 * fatia)
      expect(primeiroPicoMs(animacao), nome).toBeLessThanOrEqual(fatia)
      expect(Math.abs(deslocamento(animacao, 0)), nome).toBeLessThan(1e-9)
      expect(Math.abs(deslocamento(animacao, t.duracaoMs)), nome).toBeLessThan(1e-9)
    }
  })

  it('o de antes do Lock pick espremia o vai e volta no começo (o defeito que a medida achou)', () => {
    // Medido: 11 ms de 140 (o 1º trecho tem 46,7 ms).
    expect(primeiroPicoMs(antigo(3))).toBeLessThanOrEqual(12)
    expect(primeiroPicoMs(animacaoDoTremor(TREMOR_DO_ESCORREGAO.deslocamentos, TREMOR_DO_ESCORREGAO.duracaoMs))).toBeGreaterThanOrEqual(28)
  })
})
