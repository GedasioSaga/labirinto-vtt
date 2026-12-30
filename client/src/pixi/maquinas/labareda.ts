import { Container, Graphics, GraphicsContext } from 'pixi.js'
import { TONS_DA_CHAMA } from '../../lib/mobilia/corDaChama'

/**
 * A LABAREDA (30/12/2026): o fogo que lambe os destroços do dirigível, um por ponto do efeito `fogo` (`lib/mobilia/doEfeito/tabela.ts`). Três
 * línguas saem do mesmo pé e torcem cada uma no seu tempo, com duas fagulhas; quem a põe no lugar e cuida do relógio é `luzesDaMaquina.ts`.
 *
 * As formas são desenhadas uma vez, em unidade de referência; por quadro só mudam escala, inclinação e alpha. Ela fica em pé na tela, como a
 * chama da fogueira, e não pisca: a onda mais rápida passa de duas vezes por segundo e mal muda a altura.
 */

const REFERENCIA = 256
const VOLTA_MS = 2600
/** Uma língua, da ponta ao pé e de volta, com a ponta caída para um lado: [c1x, c1y, c2x, c2y, x, y], de altura 1. */
const LINGUA: readonly (readonly [number, number, number, number, number, number])[] = [
  [0.02, -0.82, 0.3, -0.62, 0.27, -0.33],
  [0.25, -0.1, 0.14, 0.02, 0, 0.02],
  [-0.16, 0.02, -0.29, -0.1, -0.27, -0.31],
  [-0.25, -0.52, -0.04, -0.62, 0.09, -1],
]
/** De fora para dentro: a cor, o tamanho e o claro. */
const CAMADAS = [
  { cor: TONS_DA_CHAMA.laranja.borda, tamanho: 1, alfa: 0.86 },
  { cor: 0xdd8a44, tamanho: 0.76, alfa: 0.94 },
  { cor: TONS_DA_CHAMA.laranja.miolo, tamanho: 0.46, alfa: 0.96 },
] as const
/** As três do mesmo pé, em alturas da maior; a da frente por último. `lado` -1 = a ponta cai para o outro lado. */
const LINGUAS = [
  { x: -0.3, y: -0.05, alto: 0.72, fase: 0.37, lado: -1 },
  { x: 0.31, y: -0.04, alto: 0.6, fase: 0.71, lado: 1 },
  { x: 0, y: 0, alto: 1, fase: 0, lado: 1 },
] as const
const FAGULHAS = [{ x: -0.12, fase: 0.1 }, { x: 0.16, fase: 0.62 }] as const
const RAIO_DA_FAGULHA = 0.035

export interface FormasDaLabareda {
  readonly lingua: GraphicsContext
  readonly fagulha: GraphicsContext
}

export function criarFormasDaLabareda(): FormasDaLabareda {
  const lingua = new GraphicsContext()
  for (const { cor, tamanho, alfa } of CAMADAS) {
    const em = (v: number): number => v * tamanho * REFERENCIA
    lingua.moveTo(em(0.09), em(-1))
    for (const [ax, ay, bx, by, x, y] of LINGUA) lingua.bezierCurveTo(em(ax), em(ay), em(bx), em(by), em(x), em(y))
    lingua.closePath().fill({ color: cor, alpha: alfa })
  }
  return { lingua, fagulha: new GraphicsContext().circle(0, 0, RAIO_DA_FAGULHA * REFERENCIA).fill({ color: TONS_DA_CHAMA.laranja.fagulha }) }
}

export interface Labareda {
  readonly no: Container
  /** Um instante dela: `altura` em px do mapa e `parte` de 0 a 1 (a força da ficha). `null` no tempo = parada, para quem pediu menos movimento. */
  readonly posar: (altura: number, parte: number, tempoMs: number | null, fase: number) => void
}

const onda = (voltas: number): number => Math.sin(2 * Math.PI * voltas)

export function criarLabareda({ lingua, fagulha }: FormasDaLabareda): Labareda {
  const no = new Container({ label: 'labareda' })
  const linguas = LINGUAS.map(() => new Graphics(lingua))
  const fagulhas = FAGULHAS.map(() => new Graphics(fagulha))
  no.addChild(...linguas, ...fagulhas)
  return {
    no,
    posar(altura, parte, tempoMs, fase) {
      // Fraca, ela encolhe mais do que apaga: o fogo baixo ainda é fogo.
      const h = (altura * (0.45 + 0.55 * parte)) / REFERENCIA
      no.alpha = Math.min(1, 0.55 + 0.45 * parte)
      LINGUAS.forEach(({ x, y, alto, fase: daLingua, lado }, i) => {
        const u = tempoMs === null ? null : tempoMs / VOLTA_MS + fase + daLingua
        const sobe = u === null ? 1 : 1 + 0.09 * onda(2 * u) + 0.04 * onda(5 * u + 0.2)
        linguas[i].position.set(x * h * REFERENCIA, y * h * REFERENCIA)
        linguas[i].scale.set(lado * h * alto * (1.5 - 0.5 * sobe), h * alto * sobe)
        linguas[i].skew.x = u === null ? 0 : 0.17 * onda(u) + 0.05 * onda(3 * u + 0.3)
      })
      FAGULHAS.forEach(({ x, fase: dela }, i) => {
        const faisca = fagulhas[i]
        if (tempoMs === null) {
          faisca.alpha = 0
          return
        }
        const p = (((tempoMs / (VOLTA_MS * 0.6) + fase + dela) % 1) + 1) % 1
        faisca.position.set((x + 0.12 * p + 0.05 * onda(1.4 * p + dela)) * h * REFERENCIA, -(0.75 + 0.85 * (1 - (1 - p) ** 2)) * h * REFERENCIA)
        faisca.scale.set(h)
        faisca.alpha = Math.min(1, p / 0.12) * (1 - p) ** 1.4
      })
    },
  }
}
