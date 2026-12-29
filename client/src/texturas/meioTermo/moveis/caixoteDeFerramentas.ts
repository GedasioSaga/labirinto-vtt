/**
 * CAIXOTE DE FERRAMENTAS visto de cima (29/12/2026): a caixa aberta de tábuas com o cabo atravessado, e dentro dela o martelo, a talhadeira,
 * a serra e a marreta. O fechado e o tombado, com tudo no chão, moram em `versoes/caixoteDeFerramentasVersoes.ts`. Material: `madeira`.
 */
import { naPegada } from './apoioDaCasaEDoHospital'
import { naRepeticao, type Obra } from './apoioDaLoja'
import { porCantoneiras } from './apoioDaTransmissao'
import { FERRO, FERRO_ESCURO, porCravo, porViga } from './apoioDoSubsolo'
import type { MateriaisDoMovel } from './contexto'
import { caixa, poligono } from './formas'
import type { MaterialDaPeca } from './motor'

const CABO: MaterialDaPeca = { classe: 'madeira', rgb: [0xb4, 0x90, 0x60] }

/** Cada ferramenta tem o cabo ao longo de x e a cabeça na direita. */
export function porMartelo(o: Obra, z: number, n: number, t = 1): void {
  porViga(o, [-13 * t, 0], [9 * t, 0], 3.2 * t, [z, z + 3], CABO, n, { camada: 4 })
  o.bloco(poligono([[7, -7], [12, -7], [12, 5], [10.6, 8], [8.6, 5]].map(([x, y]) => [x * t, y * t] as const)), z + 1, z + 5, FERRO, n + 1, { camada: 5, bisel: 1, contorno: 0.46 })
}
export function porTalhadeira(o: Obra, z: number, n: number): void {
  o.bloco(poligono([[-11, -1.5], [6, -1.5], [11, -2.6], [11, 2.6], [6, 1.5], [-11, 1.5]]), z, z + 2.6, FERRO, n, { camada: 4, bisel: 0.9, contorno: 0.46 })
}
export function porSerra(o: Obra, z: number, n: number): void {
  o.bloco(poligono([[-6, -3.6], [17, -1.4], [17, 1.2], [-6, 4]]), z, z + 1.2, [0x9c, 0xa0, 0xa2], n, { camada: 4, bisel: 0.5, contorno: 0.46, pincel: (x, y, s) => { if (y > 1.2 + (17 - x) * 0.1 && naRepeticao(x, 2.2) < 1) s[3] -= 0.3 } })
  o.bloco(caixa(-15, -4.4, -5, 4.6, 2), z, z + 2.6, CABO, n + 1, { camada: 5, bisel: 1, contorno: 0.46, pincel: (x, y, s) => { if (Math.hypot(x + 10, y) < 2) s[3] -= 0.4 } })
}

/** A caixa vazia: o fundo, os quatro lados e os cravos. */
export function porCaixaAberta(o: Obra, m: MateriaisDoMovel, n: number): void {
  o.sombra(caixa(-26, -17, 26, 17, 1), 14)
  o.bloco(caixa(-26, -17, 26, 17, 1), 0, 14, m.madeira, n, { camada: 1, bisel: 1.4, contorno: 0.48 })
  o.chapa(caixa(-22.6, -13.6, 22.6, 13.6, 0.6), 14.2, [0x5e, 0x4a, 0x38], n + 1, { camada: 2, contorno: 0.34, pincel: (x, y, s) => { s[3] -= (x < -19 ? 0.18 : 0) + (y < -10 ? 0.2 : 0) } })
  for (const x of [-24.4, 24.4]) for (const y of [-12, 12]) porCravo(o, x, y, 14, n + 2, 2, 1)
}

export const montarCaixoteDeFerramentas = naPegada(1, 0.7, (o, _a, _b, { m }) => {
  porCaixaAberta(o, m, 2)
  porSerra(o.em(2, -8, 0.05), 13, 10)
  porMartelo(o.em(-3, 6.4, 0.12), 13, 14)
  porTalhadeira(o.em(10, 9.4, -0.3), 13, 18)
  for (const x of [-22, 22]) o.bloco(caixa(x - 2, -4, x + 2, 4, 1), 14, 24, m.madeira, 20, { camada: 5, bisel: 0.8, contorno: 0.42 })
  porViga(o, [-25, 0], [25, 0], 4.4, [23, 27], CABO, 22, { camada: 6 })
})

export const montarCaixoteFechado = naPegada(1, 0.7, (o, _a, _b, { m }) => {
  o.sombra(caixa(-26, -17, 26, 17, 1.4), 17)
  o.bloco(caixa(-26, -17, 26, 17, 1.4), 0, 16, m.madeira, 2, { camada: 1, bisel: 1.6, contorno: 0.48, pincel: (_x, y, s, _z, topo) => { if (topo && Math.abs(Math.abs(y) - 5.6) < 0.6) s[3] -= 0.34 } })
  for (const x of [-14, 14]) o.bloco(caixa(x - 2.6, -17, x + 2.6, 17, 0.6), 16, 18, m.madeira, 6, { camada: 2, bisel: 0.9, contorno: 0.46, eixo: Math.PI / 2 })
  porCantoneiras(o, 26, 17, 16.2, 8, 6, FERRO)
  o.bloco(caixa(-4, 11, 4, 18, 1), 14, 19, FERRO, 14, { camada: 3, bisel: 1, contorno: 0.46 })
  porCravo(o, 0, 14, 19, 16, 4, 1.2)
})

/** Tombado: a caixa de lado, com a boca para a direita, e as ferramentas pelo chão. Pegada de 1,4 x 1 casa. */
export const montarCaixoteTombado = naPegada(1.4, 1, (o, _a, _b, { m }) => {
  const p = o.em(-16, -2, -0.22)
  p.sombra(caixa(-14, -20, 14, 20, 1), 26)
  p.bloco(caixa(-14, -20, 14, 20, 1), 0, 28, m.madeira, 2, { camada: 1, bisel: 1.4, contorno: 0.48, eixo: Math.PI / 2, pincel: (x, _y, s, _z, topo) => { if (topo && Math.abs(x + 1) < 0.6) s[3] -= 0.34 } })
  p.bloco(caixa(13, -19, 16, 19, 0.6), 2, 26, FERRO_ESCURO, 6, { camada: 1, contorno: 0.36 })
  for (const x of [-10, 10]) for (const y of [-16, 16]) porCravo(p, x, y, 28, 8, 2, 1)
  const chao: readonly (readonly [(q: Obra, z: number, n: number) => void, number, number, number])[] = [[porSerra, 18, 13, 0.5], [porMartelo, 20, -14, -0.5], [porTalhadeira, 25, 1, 1.1]]
  for (const [i, [por, x, y, ang]] of chao.entries()) {
    const onde = o.em(x, y, ang)
    onde.sombra(caixa(-11, -2, 11, 2, 1), 2, 0.22)
    por(onde, 0.6, 20 + i * 4)
  }
})
