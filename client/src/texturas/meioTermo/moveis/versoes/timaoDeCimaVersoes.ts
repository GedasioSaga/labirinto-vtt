/**
 * As VERSÕES do TIMÃO visto de cima (22/12/2026, item 16 do goal): só a roda, para quem já tem o convés pronto; o rumo
 * travado, com uma corda amarrada num pino; e o quebrado, sem um pedaço do aro e os três pinos dele. A de partida, com o pedestal e o estrado, é o
 * `montarTimaoDeCima` de `../timaoDeCima.ts`.
 */
import { G, type MontarMovel } from '../contexto'
import { passoSuave } from '../../../ruido'
import { anel, caixa, type Forma } from '../formas'
import { contato, ruido } from '../motor'
import { levada } from '../apoioDosCaixotes'
import { tingir } from '../apoioDosLivrosEPapeis'
import { curvaPor, dentro, liso, porCorda, porTom, veio } from '../apoioDoBarcoENavio'
import { naRoda, noConves, noTimao, porEstrado, porNaRoda, porPedestal, porPinoEm, porRoda, type Falta, type Roda } from '../timaoDeCima'
import type { VersoesDesenhadas } from '.'

/** Só a roda: o pé dela no convés é o suporte estreito do eixo. */
const montarRoda: MontarMovel = (c, cena) => {
  noTimao(c, cena, (partida, r) => {
    const pe = levada(caixa(-4.6, -12.4, 4.6, -3, 1.6), r)
    partida.sombras.push(contato(pe, 0.32), { forma: pe, z: 0.45 * G })
    porNaRoda(c, partida, r, caixa(-4.6, -12.4, 4.6, -3, 1.6), r.latao, { bisel: 1.8, contorno: 0.26, metal: 0.12, tom: 0.8, semente: 2 })
    porRoda(c, partida, r)
  })
}

/** O pino em que a corda foi amarrada: o de baixo, à esquerda. */
const PINO_AMARRADO = 5

const montarTravado: MontarMovel = (c, cena) => {
  noTimao(c, cena, (partida, r) => {
    porPedestal(c, partida, r)
    porEstrado(c, partida, r)
    // A argola presa na ponta do estrado.
    const [ax, ay] = [-19.5, 14.6]
    porNaRoda(c, partida, r, anel(ax, ay, 3.7, 3.3, 1.9, 1.6), r.latao, { bisel: 0.9, contorno: 0.26, metal: 0.08, tom: 0.88, semente: 12, projeta: { dist: 1.4, forca: 0.4, suave: 0.8 } })
    porRoda(c, partida, r)
    const jeito = { sem: 61, projeta: { dist: 2.4, forca: 0.42, suave: 1.1 } } as const
    const [px, py] = naRoda(((PINO_AMARRADO + 0.5) * Math.PI * 2) / 10, 24.6)
    // Do pino à argola e de volta, esticada; a sobra fica jogada no convés.
    for (const vao of [-1.3, 1.3]) porCorda(c, partida, [noConves(r, px + 1 + vao * 0.4, py + 1), noConves(r, ax + vao, ay - 1.8)], 1.05, jeito)
    porCorda(c, partida, curvaPor([noConves(r, ax + 1, ay + 1.5), noConves(r, ax + 7, ay + 3.4), noConves(r, ax + 13, ay + 0.6), noConves(r, ax + 19, ay + 3), noConves(r, ax + 23.5, ay + 1.6)], 4), 1.05, { sem: 63, projeta: { dist: 1.2, forca: 0.36, suave: 0.8 } })
    // As voltas no pino e no aro.
    for (const i of [0, 1, 2]) {
      const [x, y] = naRoda(((PINO_AMARRADO + 0.5) * Math.PI * 2) / 10 - 0.02, 20.4 + i * 2.5)
      porCorda(c, partida, curvaPor([noConves(r, x - 0.8, y - 3.9), noConves(r, x + 0.9, y - 1), noConves(r, x + 0.7, y + 1.8), noConves(r, x - 0.5, y + 3.8)], 3), 1.2, { sem: 65 + i, projeta: { dist: 1.2, forca: 0.4, suave: 0.7 } })
    }
  })
}

/** O que falta fica numa das pontas: é ali que a perda muda a silhueta, e não só o desenho de dentro. */
const PEDACO_PERDIDO: Falta = [-1.12, 0.62]

const montarQuebrado: MontarMovel = (c, cena) => {
  noTimao(c, cena, (partida, r) => {
    const { escada, quebra } = r.madeira
    porPedestal(c, partida, r)
    porEstrado(c, partida, r, true)
    // O pedaço do aro caiu na frente, ainda com um dos pinos.
    const l: Roda = { ...r, ...dentro(r, 21, 15.2, -0.3) }
    porPinoEm(c, partida, l, { x: -0.6, y: -1.2, ang: -1.9 }, 5.4, 4.2, 77)
    const arco: Forma = { b: [-6.6, -2.7, 6.6, 2.7], d: (x, y) => Math.max(Math.abs(y + 0.03 * x * x - 0.6) - 1.9, Math.abs(x) - 5.4 - 1.5 * ruido(y * 0.9, x > 0 ? 3 : 8)) }
    porNaRoda(c, partida, l, arco, liso(escada[3]), { bisel: 1.2, contorno: 0.24, semente: 78, projeta: { dist: 1.6, forca: 0.4, suave: 0.9 } }, (x, y, s) => {
      porTom(s, escada, 3.9 + 0.7 * veio(x, y, 79))
      tingir(s, quebra, 0.9 * passoSuave(3.8, 5, Math.abs(x)))
    })
    porRoda(c, partida, r, PEDACO_PERDIDO)
  })
}

export const versoesDoTimaoDeCima: VersoesDesenhadas = { roda: montarRoda, travado: montarTravado, quebrado: montarQuebrado }
