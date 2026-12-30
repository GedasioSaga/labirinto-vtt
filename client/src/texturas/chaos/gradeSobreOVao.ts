import { empacotar, fbm, luz, misturar, mod, passoSuave, rgb, type Rgb } from '../ruido'
import { ateALinha, CASAS, comRebite, comRelevo, FERRO, FERRO_GASTO, formaDoChao, LATAO, metal, naVolta } from './_chaosDeMaquina'

/**
 * GRADE SOBRE O VÃO (29/12/2026, casa de máquinas): a passarela de barras de ferro com o escuro embaixo. Os painéis têm 2 x 2 casas, com a
 * moldura larga parafusada nos cantos; dentro, três barras por casa em cada rumo, grossas o bastante para se lerem de longe. O vão não é
 * chapado: a barra joga nele a sombra dela, e na segunda forma passam lá no fundo dois canos, um de cobre deitado e um de latão em pé.
 */

const PAINEL = 2
/** A moldura, a barra e o passo dela (casas). */
const MOLDURA = 0.1
const BARRA = { passo: 1 / 3, meia: 0.05 } as const
const PARAFUSO = 0.042
const VAO: Rgb = rgb('#131518')
const VAO_CLARO: Rgb = rgb('#24272b')
const COBRE: Rgb = rgb('#8a5638')
/** Os canos do fundo: onde passa o meio de cada um, a meia largura e o quanto o escuro come da cor deles. */
const CANOS = { cobre: { meio: 3, passo: 4 }, latao: { meio: 1, passo: 8 }, meia: 0.33, cinta: 2, escuro: 0.5 } as const

/** O cano lá embaixo: `a` atravessa, `t` corre. Nulo fora dele. */
function canoNoFundo(a: number, t: number, cor: Rgb, emPe: boolean): Rgb | null {
  const longe = Math.abs(a)
  const naCinta = Math.abs(ateALinha(t, CANOS.cinta)) < 0.09
  const meia = CANOS.meia + (naCinta ? 0.045 : 0)
  if (longe > meia) return null
  const queda = -(a / meia) * 1.5
  return misturar(VAO, comRelevo(luz(cor, naCinta ? 0.12 : 0), emPe ? queda : 0, emPe ? 0 : queda, 0.75), CANOS.escuro)
}

function grade(u: number, v: number, comCanos: boolean): number {
  const [uu, vv] = [naVolta(u), naVolta(v)]
  const [x, y] = [uu * CASAS, vv * CASAS]
  // O fundo, com a sombra da barra caindo para baixo e para a direita.
  let c = misturar(VAO, VAO_CLARO, fbm(uu, vv, 5, 3, 5231) * 0.5 + 0.5)
  if (comCanos) {
    c = canoNoFundo(ateALinha(y - CANOS.cobre.meio, CANOS.cobre.passo), x, COBRE, false) ?? canoNoFundo(ateALinha(x - CANOS.latao.meio, CANOS.latao.passo), y, LATAO, true) ?? c
    const sombra = Math.min(Math.abs(ateALinha(x - 0.06, BARRA.passo)), Math.abs(ateALinha(y - 0.06, BARRA.passo)))
    c = luz(c, -0.35 * passoSuave(BARRA.meia * 1.5, BARRA.meia * 0.6, sombra))
  }
  const [mx, my] = [ateALinha(x, PAINEL), ateALinha(y, PAINEL)]
  const n = mod(Math.floor(x / PAINEL), CASAS / PAINEL) + Math.floor(y / PAINEL) * 7
  // As duas mãos de barra: a deitada passa por cima da em pé.
  const daBarra = (a: number, emPe: boolean): void => {
    const t = Math.abs(a) / BARRA.meia
    if (t > 1.15) return
    const queda = -Math.sign(a) * passoSuave(0.35, 1, t) * 0.95
    c = misturar(comRelevo(luz(metal(FERRO, FERRO_GASTO, uu, vv, n, 0.55), emPe ? -0.1 : 0.02), emPe ? queda : 0, emPe ? 0 : queda, 0.5), c, passoSuave(0.85, 1.15, t))
  }
  daBarra(ateALinha(x, BARRA.passo), true)
  daBarra(ateALinha(y, BARRA.passo), false)
  // A moldura do painel e o parafuso de cada canto.
  const [ax, ay] = [Math.abs(mx), Math.abs(my)]
  const naMoldura = Math.min(ax, ay)
  if (naMoldura < MOLDURA + 0.05) {
    if (naMoldura >= MOLDURA) c = luz(c, -0.3 * passoSuave(MOLDURA + 0.05, MOLDURA, naMoldura))
    else {
      const deitada = ay < ax
      const queda = -Math.sign(deitada ? my : mx) * passoSuave(MOLDURA * 0.7, MOLDURA, naMoldura) * 0.9
      c = comRelevo(metal(FERRO, FERRO_GASTO, uu, vv, n + 40, 0.5), deitada ? 0 : queda, deitada ? queda : 0, 0.5)
      // A junta de um painel com o vizinho, no meio da moldura.
      c = luz(c, -0.5 * passoSuave(0.016, 0.006, naMoldura))
    }
    if (Math.max(ax, ay) < MOLDURA + 0.05) c = comRebite(c, mx, my, PARAFUSO * 1.35, luz(FERRO_GASTO, 0.05))
  }
  return empacotar(c)
}

const forma = formaDoChao('grade-sobre-o-vao', 'Grade sobre o vão')
export const textura = forma('grade-sobre-o-vao', 'Vão escuro', (u, v) => grade(u, v, false))
export const comCanosEmbaixo = forma('grade-sobre-o-vao-canos', 'Com canos embaixo', (u, v) => grade(u, v, true))
