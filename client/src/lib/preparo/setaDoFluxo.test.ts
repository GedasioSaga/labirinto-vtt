/**
 * A SETA CONTORNA: entre duas caixas da mesma fileira com outra no meio, ela
 * passava por trás da do meio e o que estava escrito sumia. Olha o desenho de
 * verdade (o caminho do SVG), em fileiras, colunas e numa folha de 200 caixas.
 */
import { expect, it } from 'vitest'
import { arrumarFluxo, PASSO_DO_FLUXO, TAMANHO_DA_CAIXA } from './arrumarFluxo'
import type { Ponto } from './posicoesDaTeia'
import { cobre, desenharSeta } from './setaDoFluxo'

const { w: L, h: A } = TAMANHO_DA_CAIXA
const ESCRITO = 'se eles se ajudarem no caminho'

/** Os pontos do primeiro traço do SVG (o segundo é a ponta da seta), de 0 a 1 em cada curva. */
function pontosDe(d: string): Ponto[] {
  const numeros = (d.split('M')[1] ?? '').split(/[C ]/).map(Number)
  const pares = Array.from({ length: numeros.length / 2 }, (_, i): Ponto => ({ x: numeros[i * 2] ?? Number.NaN, y: numeros[i * 2 + 1] ?? Number.NaN }))
  const em = (t: number, [a = 0, b = 0, c = 0, e = 0]: number[]) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * e
  return Array.from({ length: (pares.length - 1) / 3 }, (_, i) => pares.slice(i * 3, i * 3 + 4)).flatMap((curva) => Array.from({ length: 31 }, (_, i) => ({ x: em(i / 30, curva.map(({ x }) => x)), y: em(i / 30, curva.map(({ y }) => y)) })))
}

/** O que está errado na seta entre duas destas caixas. `folga`: a borda da caixa de onde ela sai não conta. */
function defeitos(caixas: readonly Ponto[], de: number, para: number, rotulo = ESCRITO): string[] {
  const [a, b] = [caixas[de], caixas[para]]
  if (a === undefined || b === undefined) throw new Error('caixa que não existe')
  const seta = DESENHAR(a, b, rotulo, caixas)
  const atras = caixas.flatMap((caixa, i) => (pontosDe(seta.d).some(({ x, y }) => Math.abs(x - caixa.x) < L / 2 - 1 && Math.abs(y - caixa.y) < A / 2 - 1) ? [`${de}>${para} por trás da ${i}`] : []))
  const escrito = seta.rotulo
  // A letra de perto (13 px): o que está escrito ocupa ao menos isto.
  const [w, h] = [Math.min(190, rotulo.length * 6.4 + 18), rotulo.length * 6.4 + 18 > 190 ? 37 : 21]
  // Fora de toda caixa e ainda encostado na linha (ou logo acima das duas vizinhas).
  const longe = escrito === null || !seta.pontos.some(({ x, y }) => Math.abs(x - escrito.x) <= escrito.w / 2 && Math.abs(y - escrito.y) <= A / 2 + escrito.h)
  const tapado = escrito === null || longe ? [`${de}>${para} sem lugar para o que está escrito`] : caixas.flatMap((caixa, i) => (Math.abs(escrito.x - caixa.x) < (L + w) / 2 && Math.abs(escrito.y - caixa.y) < (A + h) / 2 ? [`${de}>${para} escrito atrás da ${i}`] : []))
  return [...atras, ...tapado]
}
const DESENHAR = (a: Ponto, b: Ponto, rotulo: string, outras: readonly Ponto[]) => desenharSeta(a, b, { rotulo, outras })

const grade = (colunas: number, fileiras: number): Ponto[] => Array.from({ length: colunas * fileiras }, (_, i) => ({ x: (i % colunas) * PASSO_DO_FLUXO.x, y: Math.floor(i / colunas) * PASSO_DO_FLUXO.y }))
const todosOsPares = (caixas: readonly Ponto[]): string[] => caixas.flatMap((_, de) => caixas.flatMap((_, para) => (de === para ? [] : defeitos(caixas, de, para))))

it.each([
  ['fileira de 3', grade(3, 1)],
  ['fileira de 5', grade(5, 1)],
  ['coluna de 5', grade(1, 5)],
  ['três fileiras de 5, uma em cima da outra', grade(5, 3)],
])('%s: de qualquer caixa a qualquer outra, nas duas direções, nada passa por trás e o que está escrito se lê', (_nome, caixas) => {
  expect(todosOsPares(caixas)).toEqual([])
})

it.each([
  ['fileira', grade(5, 1)],
  ['coluna', grade(1, 5)],
])('na %s, a que vai longe, a de dentro e a volta de cada uma não andam uma em cima da outra', (_nome, caixas) => {
  const meios = [[0, 4], [4, 0], [1, 3], [3, 1], [1, 2], [2, 1]].map(([de = 0, para = 0]): [string, Ponto] => {
    const pontos = pontosDe(desenharSeta(caixas[de] ?? { x: 0, y: 0 }, caixas[para] ?? { x: 0, y: 0 }, { outras: caixas }).d)
    return [`${de}>${para}`, pontos[Math.floor(pontos.length / 2)] ?? { x: 0, y: 0 }]
  })
  expect(meios.flatMap(([uma, a], i) => meios.slice(i + 1).flatMap(([outra, b]) => (Math.hypot(a.x - b.x, a.y - b.y) < 15 ? [`${uma} em cima da ${outra}`] : [])))).toEqual([])
})

it('caixas postas à mão, fora de fileira, também', () => {
  const soltas: Ponto[] = [{ x: 0, y: 0 }, { x: 250, y: 60 }, { x: 540, y: -30 }, { x: 120, y: 190 }, { x: 420, y: 240 }, { x: -200, y: 300 }]
  expect(todosOsPares(soltas)).toEqual([])
  // Uma largada em cima da saída da outra: a seta sai pelo lado.
  const encavaladas: Ponto[] = [{ x: 0, y: 0 }, { x: 48, y: 296 }, { x: 0, y: 368 }, { x: 0, y: 552 }]
  expect([defeitos(encavaladas, 1, 3), defeitos(encavaladas, 0, 3), defeitos(encavaladas, 3, 1)]).toEqual([[], [], []])
})

it('caixas amontoadas: a seta sem caminho livre diz que está apertada, e nem ali o que está escrito cobre uma caixa', () => {
  // Folga de 10 a 18 px entre elas: não passa seta nem letra.
  const monte: Ponto[] = [[0, 0], [226, 6], [452, 0], [4, 98], [232, 102], [456, 96], [230, 198], [8, 196], [450, 200]].map(([x = 0, y = 0]) => ({ x, y }))
  const setas = monte.flatMap((a, de) => monte.flatMap((b, para) => (de === para ? [] : [{ nome: `${de}>${para}`, ...DESENHAR(a, b, ESCRITO, monte) }])))
  expect(setas.filter(({ apertada }) => apertada).length).toBeGreaterThan(0)
  expect(setas.flatMap(({ nome, rotulo }) => (rotulo === null || monte.some((caixa) => cobre(rotulo, { ...caixa, w: L, h: A }, 0)) ? [nome] : []))).toEqual([])
  expect(todosOsPares(grade(3, 3)).concat(grade(3, 3).flatMap((b, i) => (i > 0 && DESENHAR({ x: 0, y: 0 }, b, '', grade(3, 3)).apertada ? [`0>${i} apertada`] : [])))).toEqual([])
})

it('200 caixas e 300 setas arrumadas: nenhuma seta por trás de caixa, nenhum escrito tapado', () => {
  const caixas = Array.from({ length: 200 }, (_, i) => ({ id: `c${i}`, tipo: 'cena' as const, texto: '', x: 0, y: 0 }))
  const ligar = (i: number): [number, number] => (i < 180 ? [Math.floor(i / 2), i + 1] : [(i * 7) % 190, ((i * 7) % 190) + 1 + (i % 9)])
  const setas = Array.from({ length: 300 }, (_, i) => ({ id: `s${i}`, de: `c${ligar(i)[0]}`, para: `c${ligar(i)[1]}`, rotulo: '' }))
  const lugares = arrumarFluxo({ caixas, setas })
  const pontos = caixas.map(({ id }) => lugares.get(id) ?? { x: Number.NaN, y: Number.NaN })
  expect(setas.flatMap((_, i) => defeitos(pontos, ...ligar(i), 'se fugirem'))).toEqual([])
}, 30_000)
