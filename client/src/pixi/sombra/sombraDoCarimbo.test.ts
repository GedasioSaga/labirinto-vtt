import { Texture } from 'pixi.js'
import { expect, it } from 'vitest'
import { ALTURA_DO_JEITO, matrizDaSombra, QUADRO_DA_BIBLIOTECA } from '../../carimbos/arte'
import { SOMBRAS_PADRAO } from '../../regras/sombra/leitura'
import { solDaCena, type SolDaCena } from '../../regras/sombra/sol'
import type { Carimbo, Periodo } from '../../types/map'
import { sombraNoPedaco } from './sombraDoCarimbo'

const GRID = 64
const TAMANHO = 2 * GRID
const PE = { x: 10 * GRID, y: 7 * GRID }

type Ponto = readonly [number, number]
/** A figura vista de lado, em unidades, com o pé na origem: o pé, o alto, as beiras da copa e as da base larga. */
const DO_PE: Ponto = [0, 0]
const DO_ALTO: Ponto = [0, -1]
const BASE: readonly Ponto[] = [[-0.5, 0], [0.5, 0]]
const FIGURA: readonly Ponto[] = [DO_PE, DO_ALTO, [-0.5, -0.6], [0.5, -0.6], ...BASE]

/** O que a sombra guarda da largura da figura, medida na perpendicular do sol. A baixa é rasa no chão: não gira de frente. */
const LARGURA_MINIMA = { 'em-pe': 0.84, baixa: 0.38 } as const
/** O máximo que um ponto anda, em tamanhos da figura, quando o sol anda 2 graus. */
const SALTO = 0.08
const GRAUS = Math.PI / 180

/** Onde cada ponto da figura cai no chão, em unidades a partir do pé: um conjunto por cópia da silhueta. */
function noChao(tipo: string, jeito: 'em-pe' | 'baixa', sol: SolDaCena): (p: Ponto) => Ponto[] {
  const carimbo: Carimbo = { id: 'c', tipo, ...PE, tamanho: TAMANHO, giro: 0 }
  const arte = { corpo: Texture.EMPTY, quadro: QUADRO_DA_BIBLIOTECA, sombra: null, chao: false }
  const matrizes = sombraNoPedaco(carimbo, arte, document.createElement('canvas'), GRID, sol).sol?.matrizes ?? []
  expect(matrizes.length, `${tipo} tem sombra`).toBeGreaterThan(0)
  const assada = matrizDaSombra(jeito)
  return ([px, py]) => {
    const x = PE.x + (assada[0] * px + assada[2] * py) * TAMANHO
    const y = PE.y + (assada[1] * px + assada[3] * py) * TAMANHO
    return matrizes.map((m): Ponto => [(m[0] * x + m[2] * y + m[4] - PE.x) / TAMANHO, (m[1] * x + m[3] * y + m[5] - PE.y) / TAMANHO])
  }
}

const longe = (a: Ponto, b: Ponto): number => Math.hypot(a[0] - b[0], a[1] - b[1])

it('a sombra da árvore e do arbusto cai para onde o sol manda em qualquer direção, com a largura da figura na perpendicular dele, presa ao pé e sem saltar quando ele cruza a horizontal; com o sol de fábrica, é a de sempre', () => {
  for (const [tipo, jeito] of [['arvore', 'em-pe'], ['arbusto', 'baixa']] as const) {
    const conferir = (sol: SolDaCena, quando: string): void => {
      const cai = noChao(tipo, jeito, sol)
      const daQui = `${tipo}, ${quando}`
      for (const pe of cai(DO_PE)) expect(longe(pe, DO_PE), `${daQui}: presa ao pé`).toBeLessThan(1e-6)
      for (const [x, y] of cai(DO_ALTO)) {
        const desvio = Math.atan2(x * sol.y - y * sol.x, x * sol.x + y * sol.y) / GRAUS
        expect(Math.abs(desvio), `${daQui}: graus fora do sol`).toBeLessThan(0.5)
        expect(Math.hypot(x, y), `${daQui}: o comprimento`).toBeCloseTo(ALTURA_DO_JEITO[jeito] * sol.comprimento, 6)
      }
      const deLado = FIGURA.flatMap((p) => cai(p).map(([x, y]) => x * sol.y - y * sol.x))
      expect(Math.max(...deLado) - Math.min(...deLado), `${daQui}: a largura`).toBeGreaterThan(LARGURA_MINIMA[jeito])
      // A peça baixa e larga: a base inteira continua com sombra encostada, e não só o meio dela.
      if (jeito === 'baixa') for (const p of BASE) expect(Math.min(...cai(p).map((q) => longe(q, p))), `${daQui}: a base solta`).toBeLessThan(1e-6)
    }

    for (let seta = 0; seta < 360; seta += 45) {
      for (const periodo of ['dia', 'tarde', 'noite'] satisfies Periodo[]) {
        const sol = solDaCena({ ...SOMBRAS_PADRAO, sol: { ...SOMBRAS_PADRAO.sol, modo: 'hora', direcao: seta } }, { periodo })
        if (sol === null) throw new Error('sem sol')
        conferir(sol, `seta ${seta}, ${periodo}`)
      }
    }

    const em = (graus: number): SolDaCena => ({ x: Math.cos(graus * GRAUS), y: Math.sin(graus * GRAUS), comprimento: 0.45, desfoque: 0.12, forca: 0.5 })
    let antes = noChao(tipo, jeito, em(-2))
    for (let graus = 0; graus <= 360; graus += 2) {
      conferir(em(graus), `${graus} graus`)
      const agora = noChao(tipo, jeito, em(graus))
      for (const p of FIGURA) {
        const [la, ca] = [antes(p), agora(p)]
        const andou = Math.max(...ca.map((q) => Math.min(...la.map((r) => longe(q, r)))), ...la.map((q) => Math.min(...ca.map((r) => longe(q, r)))))
        expect(andou, `${tipo}, de ${graus - 2} para ${graus} graus: o ponto ${p.join(' ')} salta`).toBeLessThan(SALTO)
      }
      antes = agora
    }

    // O dia de fábrica estava bom: a base deitada na horizontal da tela e o alto na direção do sol.
    const deFabrica = solDaCena(SOMBRAS_PADRAO, { periodo: 'dia' })
    if (deFabrica === null) throw new Error('sem sol')
    const cai = noChao(tipo, jeito, deFabrica)
    for (const p of FIGURA) {
      const comoSempre: Ponto = [p[0] - p[1] * ALTURA_DO_JEITO[jeito] * deFabrica.comprimento * deFabrica.x, -p[1] * ALTURA_DO_JEITO[jeito] * deFabrica.comprimento * deFabrica.y]
      for (const q of cai(p)) expect(longe(q, comoSempre), `${tipo}, de fábrica: ${p.join(' ')}`).toBeLessThan(1e-6)
    }
  }
})
