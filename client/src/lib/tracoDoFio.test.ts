import { describe, expect, it } from 'vitest'
import type { Carimbo, RegionPoint } from '../types/map'
import { desenhoDoId, type TracoDoCarimbo } from './carimbos'
import { criarTracoDoFio } from './tracoDoFio'

/**
 * O TRAÇO DO FIO (`criarTracoDoFio`, item 16): o cordão de hera reprovou riscado, em escada na diagonal livre, com vãos na
 * curva e com as pontas soltas na quina. A régua é a da foto: o fio de cada módulo é um segmento, e o risco da mão é a linha.
 */

const T = 76.8
const CASA = 64
const FIO = { meia: 0.39, naCurva: 0.5, desenhos: 4, quina: 'tufo' }
const JEITO: TracoDoCarimbo = { espaco: 0.8, emenda: true, rumo: true, preferido: true, fio: FIO }
/** O quanto o fio pode sair do risco, em frações do tamanho: menos que uma folha e meia. */
const FOLGA = 0.12
/** O raio do tufo da quina, em frações do tamanho do módulo. */
const TUFO = 0.25

const emPx = ([x, y]: readonly [number, number]): RegionPoint => ({ x: x * CASA, y: y * CASA })
const arco = (cx: number, cy: number, r: number, de: number, ate: number): Array<[number, number]> =>
  Array.from({ length: 41 }, (_, i) => {
    const a = de + ((ate - de) * i) / 40
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
  })

const RISCOS: Readonly<Record<string, ReadonlyArray<readonly [number, number]>>> = {
  reta: [[1, 1], [9, 1]],
  'diagonal livre': [[1, 1], [8, 3.9]],
  curva: arco(5, 5, 1.5, -Math.PI, Math.PI * 0.6),
  quina: [[1, 1], [6, 1], [6, 5], [2.4, 5]],
}

/** A mão vai de canto em canto, um ponto a cada 6 px, e solta no último. */
function riscar(cantos: readonly RegionPoint[]): readonly Carimbo[] {
  let n = 0
  let sorte = 0
  const traco = criarTracoDoFio(
    { tipo: 'cordao', tamanho: T, espaco: JEITO.espaco, jeito: JEITO, novoId: () => `c${(n += 1)}`, sorteio: () => (sorte = (sorte + 0.37) % 1) },
    FIO,
  )
  traco.comecar(cantos[0])
  for (let i = 1; i < cantos.length; i += 1) {
    const [a, b] = [cantos[i - 1], cantos[i]]
    const passos = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6)
    for (let k = 1; k <= passos; k += 1) traco.passar({ x: a.x + ((b.x - a.x) * k) / passos, y: a.y + ((b.y - a.y) * k) / passos })
  }
  traco.terminar(cantos[cantos.length - 1])
  return traco.soltos()
}

function ateOSegmento(p: RegionPoint, a: RegionPoint, b: RegionPoint): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y]
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}

/** As duas pontas do fio de um módulo, no mundo. */
function pontas(c: Carimbo): readonly [RegionPoint, RegionPoint] {
  const a = (c.giro * Math.PI) / 180
  const [dx, dy] = [Math.cos(a) * FIO.meia * c.tamanho, Math.sin(a) * FIO.meia * c.tamanho]
  return [{ x: c.x - dx, y: c.y - dy }, { x: c.x + dx, y: c.y + dy }]
}

describe('o traço do fio', () => {
  it('na reta, na diagonal livre, na curva e na quina: sem vão, sem ponta fora do risco e sem repetir o desenho do vizinho', () => {
    for (const [nome, casas] of Object.entries(RISCOS)) {
      const cantos = casas.map(emPx)
      const soltos = riscar(cantos)
      const modulos = soltos.filter((c) => c.tipo !== FIO.quina)
      const tufos = soltos.filter((c) => c.tipo === FIO.quina)
      let vao = 0
      for (let i = 1; i < cantos.length; i += 1) {
        for (let k = 0; k <= 40; k += 1) {
          const p = { x: cantos[i - 1].x + ((cantos[i].x - cantos[i - 1].x) * k) / 40, y: cantos[i - 1].y + ((cantos[i].y - cantos[i - 1].y) * k) / 40 }
          const doFio = modulos.map((c) => ateOSegmento(p, ...pontas(c)))
          const doTufo = tufos.map((c) => Math.hypot(c.x - p.x, c.y - p.y) - TUFO * T)
          vao = Math.max(vao, Math.min(...doFio, ...doTufo))
        }
      }
      const fora = Math.max(...modulos.flatMap((c) => pontas(c).map((p) => Math.min(...cantos.slice(1).map((b, i) => ateOSegmento(p, cantos[i], b))))))
      const iguais = modulos.slice(1).filter((c, i) => desenhoDoId(c.id, FIO.desenhos) === desenhoDoId(modulos[i].id, FIO.desenhos)).length
      expect({ nome, vao: vao / T <= FOLGA, fora: fora / T <= FOLGA, iguais, tufos: tufos.length }).toEqual({ nome, vao: true, fora: true, iguais: 0, tufos: nome === 'quina' ? 2 : 0 })
    }
  })
})
