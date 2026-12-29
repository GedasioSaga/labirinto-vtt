/**
 * COLUNA DE CAVERNA vista de cima (29/12/2026): a estalactite e a estalagmite que se encontraram. O pé largo de pedra escorrida, o fuste com as
 * dobras e a cabeça que torna a abrir para o teto. A fina e a partida moram em `versoes/colunaDeCavernaVersoes.ts`. Material: `pedra`.
 */
import type { EscadaDaPedra } from '../../../carimbos/pintados/_pedrasSoltas'
import { naPegada } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { contornoDaPedra, porPedra, porPedrinhas, porRocha, tonsDaPedra } from './apoioDoSubsolo'
import { quartosDoGiro } from './pipaDeitada'

/** A pedra escorrida em volta do pé: uma saia larga e outra mais alta dentro dela. */
function porPe(o: Obra, q: number, raio: number, escada: EscadaDaPedra, n: number): void {
  porRocha(o, q, { forma: contornoDaPedra(0, 0, raio, raio * 0.94, n, 11), alto: 13, saia: raio * 0.5, escada, semente: n, miudo: 2 })
  porRocha(o, q, { forma: contornoDaPedra(-1, -1, raio * 0.74, raio * 0.7, n + 1, 9), alto: 16, saia: raio * 0.36, z0: 9, escada, semente: n + 1, miudo: 2.4, camada: 2, sombra: 0 })
}

/** A coluna inteira, com `raio` px no pé: uma ampulheta de pedra, estreita no meio e cortada reta no alto, onde ela entra no teto. */
export function porColuna(o: Obra, q: number, raio: number, alto: number, escada: EscadaDaPedra, n: number): void {
  porPe(o, q, raio, escada, n)
  porRocha(o, q, { forma: contornoDaPedra(0, 0, raio * 0.46, raio * 0.44, n + 2, 9), alto: alto - 34, saia: raio * 0.14, z0: 18, escada, semente: n + 2, miudo: 2.6, camada: 3, sombra: 0.26 })
  // A cabeça abre em três degraus, cada um mais largo: é a pedra que escorreu do teto.
  for (const [i, [largo, sobe]] of ([[0.6, 14], [0.78, 8], [0.95, 2]] as const).entries()) {
    porRocha(o, q, { forma: contornoDaPedra(1, 1, raio * largo, raio * largo * 0.95, n + 3 + i, 12), alto: 9, saia: 3, z0: alto - sobe, escada, semente: n + 3 + i, miudo: 2.2, forca: 0.8, camada: 4 + i, sombra: i === 2 ? 0.2 : 0 })
  }
}

export const montarColunaDeCaverna = naPegada(1.4, 1.4, (o, _a, _b, c) => {
  const [q, escada] = [quartosDoGiro(c.giro), tonsDaPedra(c.m.pedra)]
  porColuna(o, q, 34, 78, escada, 3)
  porPedrinhas(o, q, [[-32, 24, 4], [33, 22, 3.4], [28, 30, 2.8]], escada, 40)
})

/** A fina: o fuste de um palmo, com três filhas em volta. */
export const montarColunaFina = naPegada(1, 1, (o, _a, _b, c) => {
  const [q, escada] = [quartosDoGiro(c.giro), tonsDaPedra(c.m.pedra)]
  porColuna(o, q, 20, 72, escada, 13)
  for (const [i, [x, y, r]] of ([[-19, 13, 6.4], [19, 11, 5.6], [8, 21, 4.8]] as const).entries()) porPedra(o, q, x, y, r, escada, 50 + i, { alto: r * 2.6, saia: r * 0.95 })
})

/** A partida: o toco com a quebra em lascas e o fuste caído em três pedaços. Pegada de 2,2 x 1,4 casas. */
export const montarColunaPartida = naPegada(2.2, 1.4, (o, _a, _b, c) => {
  const [q, escada] = [quartosDoGiro(c.giro), tonsDaPedra(c.m.pedra)]
  const pe = o.em(-29, -3)
  porPe(pe, q, 30, escada, 23)
  porRocha(pe, q, { forma: contornoDaPedra(0, 0, 15, 14, 25, 7, 3), alto: 14, saia: 3, z0: 20, escada, semente: 25, miudo: 3.2, forca: 1.3, camada: 3, sombra: 0.2 })
  for (const [i, [x, y, rx, ry]] of ([[14, 8, 17, 12.6], [41, 15, 13, 11], [30, -16, 10, 8.4]] as const).entries()) {
    porRocha(o, q, { forma: contornoDaPedra(x, y, rx, ry, 60 + i, 8), alto: ry * 1.4, saia: ry * 0.7, escada, semente: 60 + i, miudo: 2.8, camada: 2 })
  }
  porPedrinhas(o, q, [[-2, 28, 4], [24, 31, 3.4], [52, -8, 3.6], [8, -22, 3], [47, 31, 3]], escada, 70)
})
