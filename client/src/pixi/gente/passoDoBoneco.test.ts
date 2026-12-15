import { describe, expect, it } from 'vitest'
import { GIRO_DO_BALANCO, novoPasso, passoNoQuadro, type PoseDoPasso, SUBIDA_DO_BALANCO_CASAS } from './passoDoBoneco'

/**
 * O GRÁFICO DO PASSO (R1.3, regra de teste de jogos): o balanço amostrado a cada 0,1 s, sem desenhar nada. Os quadros
 * correm a 60 por segundo; a cada 6 quadros sai uma amostra.
 */

interface Trecho {
  readonly s: number
  readonly andando: boolean
  readonly velocidade?: number
  readonly velocidadeX?: number
}

function grafico(trechos: readonly Trecho[], op: { forca?: number; calmo?: boolean; fase?: number } = {}): PoseDoPasso[] {
  const p = novoPasso(op.fase ?? 0)
  const amostras: PoseDoPasso[] = []
  let quadro = 0
  for (const t of trechos) {
    const quadros = Math.round(t.s * 60)
    for (let i = 0; i < quadros; i += 1) {
      const pose = passoNoQuadro(p, {
        dtMs: 1000 / 60,
        andando: t.andando,
        velocidade: t.velocidade ?? 1.2,
        velocidadeX: t.velocidadeX ?? 0,
        forca: op.forca ?? 1,
        calmo: op.calmo ?? false,
      })
      quadro += 1
      if (quadro % 6 === 0) amostras.push(pose)
    }
  }
  return amostras
}

/** Quantas vezes o giro troca de sinal (2 por ciclo do balanço). */
const trocasDeSinal = (l: readonly PoseDoPasso[]): number => l.slice(1).filter((a, i) => Math.sign(a.giro) !== Math.sign(l[i]?.giro ?? 0) && a.giro !== 0).length

describe('o passo do boneco, amostrado a cada 0,1 s', () => {
  it('andando, balança dentro do protótipo (0,07 rad, 0,03 casa) e para macio, sem pulo, em até 0,4 s', () => {
    const l = grafico([{ s: 3, andando: true }, { s: 1, andando: false }])
    const andando = l.slice(5, 30)
    expect(Math.max(...andando.map((a) => Math.abs(a.giro)))).toBeGreaterThan(GIRO_DO_BALANCO * 0.6)
    expect(Math.max(...l.map((a) => Math.abs(a.giro)))).toBeLessThanOrEqual(GIRO_DO_BALANCO + 1e-9)
    expect(Math.max(...l.map((a) => a.subida))).toBeLessThanOrEqual(SUBIDA_DO_BALANCO_CASAS + 1e-9)
    expect(trocasDeSinal(andando)).toBeGreaterThanOrEqual(6)
    // Parou em 3,0 s: na amostra de 3,4 s já está parado, e nenhuma amostra deu salto maior que o do próprio balanço.
    expect(Math.abs(l[33]?.giro ?? 1)).toBeLessThan(0.005)
    expect(l.slice(36).every((a) => a.giro === 0 && a.subida === 0)).toBe(true)
    const saltos = l.slice(1).map((a, i) => Math.abs(a.giro - (l[i]?.giro ?? 0)))
    expect(Math.max(...saltos)).toBeLessThanOrEqual(2 * GIRO_DO_BALANCO)
  })

  it('o balanço entra crescendo: na primeira amostra (0,1 s) ainda não está cheio', () => {
    const p = novoPasso(Math.PI / 2)
    let pose: PoseDoPasso = { giro: 0, subida: 0 }
    for (let i = 0; i < 6; i += 1) pose = passoNoQuadro(p, { dtMs: 1000 / 60, andando: true, velocidade: 1.2, velocidadeX: 0, forca: 1, calmo: false })
    expect(p.amplitude).toBeGreaterThan(0.6)
    expect(p.amplitude).toBeLessThan(0.9)
    expect(Math.abs(pose.giro)).toBeLessThan(GIRO_DO_BALANCO * 0.9)
  })

  it('com "Menos movimento" e com o balanço desligado na área, nada gira nem sobe', () => {
    for (const l of [grafico([{ s: 2, andando: true }], { calmo: true }), grafico([{ s: 2, andando: true }], { forca: 0 })]) {
      expect(l.every((a) => a.giro === 0 && a.subida === 0)).toBe(true)
    }
  })

  it('quem foge (4 casas/s) dá mais passos por segundo e balança mais do que quem passeia, sem passar de 1,3 vez', () => {
    const passeia = grafico([{ s: 4, andando: true, velocidade: 1.2 }])
    const foge = grafico([{ s: 4, andando: true, velocidade: 4 }])
    expect(trocasDeSinal(foge)).toBeGreaterThan(trocasDeSinal(passeia))
    const maior = (l: readonly PoseDoPasso[]): number => Math.max(...l.map((a) => Math.abs(a.giro)))
    expect(maior(foge)).toBeGreaterThan(maior(passeia))
    expect(maior(foge)).toBeLessThanOrEqual(GIRO_DO_BALANCO * 1.3 + 1e-9)
  })

  it('a força da área escala o balanço, e o corpo pende para o lado em que anda', () => {
    const leve = grafico([{ s: 3, andando: true }], { forca: 0.5 })
    expect(Math.max(...leve.map((a) => Math.abs(a.giro)))).toBeLessThanOrEqual(GIRO_DO_BALANCO * 0.5 + 1e-9)
    const direita = grafico([{ s: 3, andando: true, velocidadeX: 1.2 }])
    const media = direita.slice(5).reduce((s, a) => s + a.giro, 0) / (direita.length - 5)
    expect(media).toBeGreaterThan(0.005)
  })
})
