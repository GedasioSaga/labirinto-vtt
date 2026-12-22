/**
 * CERCA DE VIGA GROSSA (22/12/2026, item 16 do goal, família "Cerca, paliçada e guarda-corpo"): a cerca da beira da
 * estrada, da roça e do desnível, vista de cima. Uma viga só, da grossura de um braço aberto, presa em mourões que se
 * veem pelo topo serrado, cada um um nada torto.
 *
 * A 25% de zoom sobra o ritmo dela: o quadrado claro, o traço, o quadrado claro. O que a separa da cerca de vara é o
 * peso: a viga tem um quarto de casa e o mourão quase meia.
 *
 * O comprimento cresce em número de mourões (um em cada ponta e um a cada duas casas, mais ou menos), sem engrossar a
 * viga; esticada em pé, ela corre em pé. Para emendar dois trechos ou virar a quina, um mourão da ponta fica em cima do
 * outro.
 *
 * Material: `madeira` (o topo, a casca e a lasca saem dela). As versões estão em `versoes/cercaDeVigaVersoes.ts`.
 */
import { hash } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { aoComprido, ESCURO_DA_CERCA, porTopoQuadrado, porViga, tonsDaCerca, type TonsDaCerca } from './apoioDasCercas'
import { levada } from './apoioDosCaixotes'
import { caixa } from './formas'
import { contato, type Cena } from './motor'

/** As medidas, em casas: a largura da viga, o lado do mourão, a altura de cada um e o vão que se procura entre mourões. */
export const LARGURA_DA_VIGA = 0.225
const LADO_DO_MOURAO = 0.41
export const ALTURA_DO_MOURAO = 0.58
const ALTURA_DA_VIGA = 0.36
const VAO_ENTRE_MOUROES = 2.05
/** Px que o mourão da ponta fica para dentro da pegada (ele é torto: a quina passaria). */
const RECUO_DA_PONTA = 1.1
/** Quanto o mourão torce, no máximo (rad): três graus. */
const TORTO = 0.052

/** Um mourão no lugar dele: onde fica, o giro, a meia largura e a semente. */
export interface Mourao {
  readonly x: number
  readonly y: number
  readonly ang: number
  readonly a: number
  readonly sem: number
}

/** Os mourões da cerca deitada, da esquerda para a direita. */
export function mouroesDaCerca(c: ContextoDoMovel): Mourao[] {
  const a = (Math.min(c.h, LADO_DO_MOURAO * c.g + 2 * RECUO_DA_PONTA) - 2 * RECUO_DA_PONTA) / 2
  const [de, ate] = [-c.hw + a + RECUO_DA_PONTA, c.hw - a - RECUO_DA_PONTA]
  const vaos = Math.max(1, Math.round((ate - de) / (VAO_ENTRE_MOUROES * c.g)))
  return Array.from({ length: vaos + 1 }, (_, i) => {
    const sem = 41 + i * 13
    const torto = (0.4 + 0.6 * hash(sem, 1, 671)) * TORTO * (hash(sem, 2, 671) < 0.5 ? -1 : 1)
    return { x: de + ((ate - de) * i) / vaos, y: (hash(sem, 3, 671) - 0.5) * 1.6, ang: torto, a: a * (0.96 + 0.06 * hash(sem, 4, 671)), sem }
  })
}

/** O mourão quadrado: a sombra comprida dele, o contato no pé e o topo serrado, que faz sombra na viga. */
export function porMourao(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, m: Mourao, tom = 1): void {
  const forma = levada(caixa(-m.a, -m.a, m.a, m.a, 2), m)
  cena.sombras.push(contato(forma, 0.36), { forma, z: ALTURA_DO_MOURAO * c.g })
  porTopoQuadrado(c, cena, tons, { ...m, tom, projeta: { dist: 3.4, forca: 0.46, suave: 1.5 } })
}

/** As vigas de mourão a mourão: cada uma um nada fora do meio, como quem as pregou de olho. `outra` = soma na semente: o veio de outra madeira. */
export function porVigas(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, mouroes: readonly Mourao[], { outra = 0, ...jeito }: { readonly casca?: boolean; readonly tom?: number; readonly outra?: number } = {}): void {
  for (let i = 0; i + 1 < mouroes.length; i += 1) {
    const [a, b] = [mouroes[i], mouroes[i + 1]]
    const desce = (hash(i, 5, 671) - 0.5) * 2.4
    porViga(c, cena, tons, { de: [a.x, a.y - desce], ate: [b.x, b.y + desce], larg: LARGURA_DA_VIGA * c.g, z: ALTURA_DA_VIGA * c.g, noAr: true, sem: 11 + outra + i * 7, ...jeito })
  }
}

/** A cerca inteira, de mourão quadrado. */
export const montarCercaDeViga: MontarMovel = aoComprido((c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const tons = tonsDaCerca(c.m.madeira)
  const mouroes = mouroesDaCerca(c)
  porVigas(c, cena, tons, mouroes)
  for (const m of mouroes) porMourao(c, cena, tons, m)
})
