/**
 * OS PONTEIROS do relógio de fachada (`../relogioEmblema.ts`): o das horas é uma ÂNCORA lisa (a argola é o cubo, o cepo
 * atravessa a haste e os braços apontam a hora) e o dos minutos é uma FLECHA (a ponta larga, a haste fina e as penas, que
 * fazem o contrapeso). As formas servem para os dois lados do vidro: de frente, em ferro; por trás (`avesso.ts`), só o
 * vulto. Não é um objeto.
 */
import { batida, FERRUGEM, sujar, tingir as porTom } from '../canhaoColossal'
import { anel, barra, elipse, poligono, uniao, type Forma, type Ponto } from '../formas'
import { ruido } from '../motor'
import { suave } from '../pedraDeMuralha'
import { GRAUS, LUZ_X, LUZ_Y, type Obra } from './obra'

/** Até onde cada ponteiro vai, em casas do desenho. */
export const ALCANCE_DA_ANCORA = 0.77
export const ALCANCE_DA_FLECHA = 1.08
/** A argola da âncora, que abraça o eixo. */
const ARGOLA = { fora: 0.15, dentro: 0.085 } as const

/** Meia âncora, da ponta para o cubo: [ao longo, de lado]. */
const MEIA_ANCORA: readonly Ponto[] = [
  [ALCANCE_DA_ANCORA, 0],
  [0.722, 0.1],
  [0.652, 0.19],
  [0.562, 0.252],
  [0.532, 0.335],
  [0.382, 0.272],
  [0.462, 0.178],
  [0.548, 0.152],
  [0.612, 0.102],
  [0.636, 0.046],
  [0.3, 0.04],
  [0.12, 0.046],
]
const CEPO = { em: 0.235, meio: 0.165, grosso: 0.056 } as const

/** Meia flecha, da ponta para as penas. */
const MEIA_FLECHA: readonly Ponto[] = [
  [ALCANCE_DA_FLECHA, 0],
  [0.8, 0.118],
  [0.852, 0.03],
  [0.02, 0.04],
  [-0.15, 0.032],
  [-0.24, 0.112],
  [-0.46, 0.112],
  [-0.385, 0.012],
]

const doisLados = (meia: readonly Ponto[]): readonly Ponto[] => [...meia, ...[...meia].reverse().filter(([, w]) => w !== 0).map(([l, w]): Ponto => [l, -w])]

/** Do ponteiro (ao longo, de lado) para a tela, no ângulo `graus`, com `g` px por casa. */
function naTela(graus: number, g: number): (p: Ponto) => Ponto {
  const [c, s] = [Math.cos(graus * GRAUS), Math.sin(graus * GRAUS)]
  return ([l, w]) => [(l * c - w * s) * g, (l * s + w * c) * g]
}

export function formaDaAncora(graus: number, g: number): Forma {
  const em = naTela(graus, g)
  const [a, b] = [em([CEPO.em, -CEPO.meio]), em([CEPO.em, CEPO.meio])]
  const cepo = uniao(barra(a[0], a[1], b[0], b[1], CEPO.grosso * g), uniao(elipse(a[0], a[1], 0.038 * g, 0.038 * g), elipse(b[0], b[1], 0.038 * g, 0.038 * g)))
  return uniao(uniao(poligono(doisLados(MEIA_ANCORA).map(em)), cepo), anel(0, 0, ARGOLA.fora * g, ARGOLA.fora * g, ARGOLA.dentro * g, ARGOLA.dentro * g))
}

export function formaDaFlecha(graus: number, g: number): Forma {
  return poligono(doisLados(MEIA_FLECHA).map(naTela(graus, g)))
}

/** A luz de uma chapa forjada com um vinco no meio: o lado do vinco que olha para a luz e o que olha para longe. */
function luzDoVinco(graus: number): (x: number, y: number) => number {
  const [c, s] = [Math.cos(graus * GRAUS), Math.sin(graus * GRAUS)]
  const doLado = -s * LUZ_X + c * LUZ_Y
  return (x, y) => (-x * s + y * c > 0 ? doLado : -doLado)
}

/** A âncora de frente: ferro escuro, forjado grosso, com a ferrugem nos braços. */
export function ancora(o: Obra, graus: number): void {
  const { g, q, tons } = o
  const vinco = luzDoVinco(graus)
  const forma = formaDaAncora(graus, g)
  o.por(forma, (x, y, s, p) => {
    porTom(s, tons.ferro, 0.07 + 0.1 * vinco(x, y) + batida(x / q, y / q, p) * 0.4 + 0.3 * suave(1.5 * q, 0.2 * q, -forma.d(x + LUZ_X * 1.2 * q, y + LUZ_Y * 1.2 * q)))
    sujar(s, FERRUGEM, 0.34 * suave(0.08, 0.3, ruido(x * 0.09 / q, y * 0.09 / q)))
  }, { bisel: 0.022 * g, contorno: 0.34, projeta: { dist: 0.05 * g, forca: 0.36, suave: 0.03 * g } })
}

/** A flecha de frente, por cima da âncora: ferro mais claro e limpo, com a quina acesa. */
export function flecha(o: Obra, graus: number): void {
  const { g, q, tons } = o
  const vinco = luzDoVinco(graus)
  const [c, s0] = [Math.cos(graus * GRAUS), Math.sin(graus * GRAUS)]
  o.por(formaDaFlecha(graus, g), (x, y, s, p) => {
    const ao = (x * c + y * s0) / g
    porTom(s, tons.ferro, 0.27 + 0.27 * vinco(x, y) + batida(x / q, y / q, p) * 0.4)
    // Os talhos das penas.
    if (ao < -0.2) {
      const deLado = Math.abs(-x * s0 + y * c) / g
      const talho = (ao + deLado * 0.8) * 13
      if (talho - Math.floor(talho) < 0.26 && deLado > 0.03) s[3] -= 0.26
    }
  }, { bisel: 0.016 * g, contorno: 0.4, projeta: { dist: 0.085 * g, forca: 0.4, suave: 0.04 * g } })
}

/** A tampa do eixo, na ferragem do aro, com o parafuso. */
export function tampaDoEixo(o: Obra): void {
  const { g, q, tons } = o
  const r = 0.098 * g
  o.por(elipse(0, 0, r, r), (x, y, s, p) => {
    const deFora = (x * LUZ_X + y * LUZ_Y) / r
    porTom(s, tons.ferragem, 0.36 + 0.36 * deFora + batida(x / q, y / q, p) * 0.4)
  }, { bisel: 0.02 * g, contorno: 0.36, projeta: { dist: 0.04 * g, forca: 0.42, suave: 0.02 * g } })
  o.por(elipse(0, 0, 0.036 * g, 0.036 * g), (x, y, s) => {
    porTom(s, tons.ferro, 0.24 - (0.3 * (x + y)) / (0.05 * g))
    if (Math.abs(x * 0.9 - y * 0.44) < 0.5 * q) s[3] -= 0.3
  }, { contorno: 0.34 })
}
