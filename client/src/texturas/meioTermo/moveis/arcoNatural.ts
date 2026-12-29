/**
 * ARCO NATURAL visto de cima (29/12/2026): a ponte de pedra que sobrou quando o resto caiu. Dois pés de rocha e a lombada que passa por cima do
 * caminho: quem anda passa por baixo, no meio. O com musgo e o partido moram em `versoes/arcoNaturalVersoes.ts`. Material: `pedra`.
 */
import type { EscadaDaPedra } from '../../../carimbos/pintados/_pedrasSoltas'
import { naPegada } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { comMusgo, contornoDaPedra, porPedrinhas, porRocha, tonsDaPedra, type PorCimaDaRocha } from './apoioDoSubsolo'
import { caixa, uniao } from './formas'
import { quartosDoGiro } from './pipaDeitada'

/** A altura do vão, em px: a lombada pousa aqui. */
const VAO = 46
/** O meio de cada pé, em px a partir do meio da peça. */
const PE = 84

/** Um pé do arco: a base larga e o tronco que sobe até a lombada. */
function porPeDoArco(o: Obra, q: number, x: number, alto: number, escada: EscadaDaPedra, n: number, porCima?: PorCimaDaRocha): void {
  porRocha(o, q, { forma: contornoDaPedra(x, 1, 28, 40, n, 11), alto: 22, saia: 15, escada, semente: n, miudo: 1.6, porCima })
  porRocha(o, q, { forma: contornoDaPedra(x, -1, 22, 30, n + 1, 9), alto: alto - 12, saia: 8, z0: 14, escada, semente: n + 1, miudo: 1.7, camada: 2, sombra: 0.24, porCima })
}

export function porArco(o: Obra, q: number, escada: EscadaDaPedra, porCima?: PorCimaDaRocha): void {
  porPeDoArco(o, q, -PE, VAO + 8, escada, 3, porCima)
  porPeDoArco(o, q, PE, VAO + 8, escada, 13, porCima)
  o.sombra(caixa(-66, -24, 66, 24, 10), VAO, 0.32, true)
  const lombada = uniao(uniao(contornoDaPedra(-58, -1, 50, 31, 21, 11), contornoDaPedra(56, 1, 52, 30, 23, 11)), contornoDaPedra(0, -1, 40, 25, 25, 10))
  porRocha(o, q, { forma: lombada, alto: 26, saia: 15, z0: VAO, escada, semente: 7, miudo: 1.3, camada: 4, sombra: 0, porCima })
}

const PEDRINHAS = [[-108, 34, 4], [-56, 38, 3.6], [58, 39, 4.4], [106, 30, 3.8], [50, -38, 3.4]] as const

export const montarArcoNatural = naPegada(4, 1.6, (o, _a, _b, c) => {
  const [q, escada] = [quartosDoGiro(c.giro), tonsDaPedra(c.m.pedra)]
  porArco(o, q, escada)
  porPedrinhas(o, q, PEDRINHAS, escada, 40)
})

export const montarArcoComMusgo = naPegada(4, 1.6, (o, _a, _b, c) => {
  const [q, escada] = [quartosDoGiro(c.giro), tonsDaPedra(c.m.pedra)]
  porArco(o, q, escada, comMusgo(0.92, 5))
  porPedrinhas(o, q, PEDRINHAS, escada, 40)
})

/** O partido: os dois pés com o toco da lombada, e o meio dela no chão. */
export const montarArcoPartido = naPegada(4, 1.6, (o, _a, _b, c) => {
  const [q, escada] = [quartosDoGiro(c.giro), tonsDaPedra(c.m.pedra)]
  porPeDoArco(o, q, -PE, VAO + 8, escada, 3)
  porPeDoArco(o, q, PE, VAO - 6, escada, 13)
  porRocha(o, q, { forma: contornoDaPedra(-72, -1, 36, 30, 31, 9, 3), alto: 24, saia: 12, z0: VAO, escada, semente: 31, miudo: 1.6, camada: 4, sombra: 0 })
  porRocha(o, q, { forma: contornoDaPedra(80, 0, 28, 28, 33, 9, 3), alto: 18, saia: 11, z0: VAO - 12, escada, semente: 33, miudo: 1.6, camada: 4, sombra: 0 })
  for (const [i, [x, y, r]] of ([[-16, 14, 17], [16, -14, 14], [28, 20, 11], [-14, -20, 10], [2, 32, 7]] as const).entries()) {
    porRocha(o, q, { forma: contornoDaPedra(x, y, r, r * 0.8, 60 + i, 8), alto: r, saia: r * 0.7, escada, semente: 60 + i, miudo: 2.2 })
  }
  porPedrinhas(o, q, [...PEDRINHAS, [-34, 34, 3.4], [38, -30, 3.8], [-2, -4, 3.6]], escada, 40)
})
