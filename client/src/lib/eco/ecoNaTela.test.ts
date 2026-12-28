import { describe, expect, it } from 'vitest'
import type { VaoDoEco } from '../../regras/ecoDoMecanismo'
import { DURACAO_CALMA_S, DURACAO_DO_ECO_S, desenharEco, ecoVivo, ESPALHA, pedacosDoEco } from './desenhoDoEco'
import { RECEITAS_DO_ECO } from './somDoEco'

/**
 * O GRÁFICO DO MOVIMENTO do eco: o desenho inteiro, amostrado a cada 0,1 s, num contexto de mentira que anota onde cada grão
 * e cada nuvem aparecem. A poeira cai do alto da passagem e morre no chão; com movimento reduzido, uma nuvem parada e só.
 */
const GRADE = 50
const CHAO_Y = 400
/** Uma porta deitada: todo grão cai na mesma linha, e o chão é um número só. */
const VAO: VaoDoEco = [200, CHAO_Y, 250, CHAO_Y]

function quadro(calmo: boolean, t: number, poeira?: number) {
  const graos: { x: number; y: number }[] = []
  const nuvens: { x: number; y: number; r: number }[] = []
  const estado: Record<string, unknown> = { globalAlpha: 1 }
  const c = new Proxy(estado, {
    get: (_, nome) => {
      // A pedra é a única que anda com `translate` positivo e depois se pinta em volta de zero.
      if (nome === 'translate') return (x: number, y: number) => { if (x > 0) estado.em = { x, y } }
      if (nome === 'fillRect') return () => graos.push(estado.em as { x: number; y: number })
      if (nome === 'arc') return (x: number, y: number, r: number) => nuvens.push({ x, y, r })
      if (nome === 'createRadialGradient') return () => ({ addColorStop: () => undefined })
      return typeof nome === 'string' && nome in estado ? estado[nome] : () => undefined
    },
    set: (_, nome, valor) => { estado[String(nome)] = valor; return true },
  })
  const lista = pedacosDoEco({ id: 'eco-1', vaos: [VAO], poeira }, GRADE, calmo)
  if (ecoVivo(t, calmo)) desenharEco(c as unknown as CanvasRenderingContext2D /* o Proxy responde a tudo o que o desenho chama */, { x: 0, y: 0, escala: 1 }, lista, GRADE, t, poeira)
  return { graos, nuvens, vivos: lista.filter(({ nasce, vida }) => t >= nasce && t < nasce + vida).length }
}

const instantes = (ate: number) => Array.from({ length: Math.round(ate * 10) + 1 }, (_, i) => i / 10)

describe('o eco na tela', () => {
  it('os grãos caem do alto até o chão, nunca passam dele, e tudo acaba sozinho', () => {
    const quadros = instantes(5).map((t) => ({ t, ...quadro(false, t) }))
    const meio = quadros[5]
    expect(meio?.graos.length, 'grãos no ar em 0,5 s').toBeGreaterThan(2)
    const todos = quadros.flatMap(({ graos }) => graos)
    expect(Math.max(...todos.map(({ y }) => y)), 'nenhum grão abaixo do chão').toBeLessThanOrEqual(CHAO_Y + ESPALHA * GRADE)
    expect(Math.min(...todos.map(({ y }) => y)), 'o grão nasce no alto da passagem').toBeLessThan(CHAO_Y - GRADE * 0.7)
    expect(Math.min(...todos.map(({ x }) => x)), 'só meia casa além do batente').toBeGreaterThanOrEqual(200 - GRADE * 0.5)
    expect(Math.max(...todos.map(({ x }) => x))).toBeLessThanOrEqual(250 + GRADE * 0.5)
    // Nenhum pedaço é cortado no meio: o último morre antes de a tela parar de desenhar.
    expect(quadros.filter(({ vivos }) => vivos > 0).at(-1)?.t).toBeLessThan(DURACAO_DO_ECO_S)
    for (const { t, graos, nuvens } of quadros.filter(({ t: em }) => em >= 3.6)) expect([graos.length, nuvens.length], `nada em ${t} s`).toEqual([0, 0])
    // A força do mestre: metade da poeira, e nenhuma com zero.
    expect(quadro(false, 0.5, 0)).toMatchObject({ graos: [], nuvens: [], vivos: 0 })
  })

  it('com movimento reduzido, uma nuvem parada por 1 s, sem grão', () => {
    const quadros = instantes(2).map((t) => ({ t, ...quadro(true, t) }))
    const vistos = quadros.filter(({ nuvens }) => nuvens.length > 0)
    expect(quadros.every(({ graos }) => graos.length === 0)).toBe(true)
    expect(vistos.length).toBeGreaterThan(5)
    expect(new Set(vistos.flatMap(({ nuvens }) => nuvens.map(({ x, y, r }) => `${x},${y},${r}`))).size, 'a nuvem não anda nem cresce').toBe(1)
    expect(vistos.at(-1)?.t).toBeLessThan(DURACAO_CALMA_S)
  })

  it('os dois sons cabem em 5 s, e o de longe não tem nada agudo', () => {
    const fim = (som: keyof typeof RECEITAS_DO_ECO) => Math.max(...RECEITAS_DO_ECO[som].map(({ inicio, duracao }) => inicio + duracao))
    expect(fim('raspa')).toBeGreaterThan(2)
    expect(fim('raspa')).toBeLessThanOrEqual(5)
    expect(fim('baque')).toBeLessThanOrEqual(1)
    for (const voz of RECEITAS_DO_ECO.baque) expect(voz.filtro?.hz ?? (voz.fonte === 'osc' ? voz.hzIni : Infinity)).toBeLessThanOrEqual(500)
  })
})
