/**
 * PROVADOR visto de cima (lote M2 da Cidade viva, 28/12/2026): a cabine de três paredes finas com o espelho no fundo, o banquinho
 * no canto, o tapete e a cortina de pano no varão da frente (ao sul). Como lê de longe: um cubículo com a cortina franzida.
 *
 * Material: `cortina`. De partida a cortina está corrida para um lado; fechada e o provador duplo moram em
 * `versoes/provadorVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ARAME, comObra, entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { cadeia, caixa, capsula, elipse, type Ponto } from './formas'

const PEGADA: Ponto = [0.6 * G, 0.6 * G]
const PAREDE: Rgb = [0xce, 0xc4, 0xae]
const TAPETE: Rgb = [0x9a, 0x90, 0x92]
const ALTO = 66
const GROSSA = 4

/** O pano franzido de `x0` a `x1` no varão: a onda aperta quanto mais juntado ele está. */
function porCortina(o: Obra, c: ContextoDoMovel, x0: number, x1: number, y: number, onda: number, semente: number): void {
  const n = Math.max(8, Math.round(((x1 - x0) / onda) * 6))
  const fio = Array.from({ length: n + 1 }, (_, i): Ponto => [x0 + ((x1 - x0) * i) / n, y + Math.sin((((x1 - x0) * i) / n / onda) * Math.PI * 2) * 2.1])
  o.sombra(cadeia(fio, 1.6), ALTO, 0.2)
  o.bloco(cadeia(fio, 2.3), 3, ALTO - 3, c.m.cortina, semente, { camada: 3, bisel: 1.5, contorno: 0.36, pincel: (x, _y, s, _z, topo) => { if (!topo) s[3] += Math.sin(((x - x0) / onda) * Math.PI * 2) * 0.13 } })
}

export interface Cabine {
  readonly x0: number
  readonly x1: number
  /** De onde a onde vai o pano, de 0 (a parede de oeste) a 1. */
  readonly pano: readonly [number, number]
}

/** As cabines lado a lado, com a parede do fundo inteira e uma divisória entre elas. */
export const comCabines = (pegada: Ponto, cabines: (a: number) => readonly Cabine[]): MontarMovel => (c, cena) => comObra(c, cena, pegada, (o, a, b) => {
  const lista = cabines(a)
  const paredes = [caixa(-a, -b, a, -b + GROSSA, 0.6), caixa(-a, -b, -a + GROSSA, b - 2, 0.6), ...lista.map(({ x1 }) => caixa(x1 - GROSSA, -b, x1, b - 2, 0.6))]
  o.chapa(caixa(-a + 1, -b + 1, a - 1, b - 5, 0.6), 0.4, TAPETE, 1, { camada: 1, contorno: 0.14 })
  for (const [i, parede] of paredes.entries()) {
    o.sombra(parede, ALTO, 0.2)
    o.bloco(parede, 0, ALTO, PAREDE, 2 + i, { bisel: 0.9, pincel: (x, _y, s, z, topo) => { if (!topo && (z < 5 || naRepeticao(x, 14) < 0.9)) s[3] -= 0.12 } })
  }
  for (const [i, { x0, x1, pano }] of lista.entries()) {
    const [w0, w1] = [x0 + (i === 0 ? GROSSA : 0), x1 - GROSSA]
    const meio = (w0 + w1) / 2
    // O espelho encostado no fundo, um pouco deitado: de cima se vê a faixa do vidro com o reflexo.
    for (let z = 8; z <= 56; z += 2) {
      const y = -b + GROSSA + 1.6 + ((56 - z) / 48) * 6.4
      o.chapa(caixa(meio - 10.5, y - 2.4, meio + 10.5, y + 0.6, 0.3), z, [0xb4, 0xcc, 0xd2], 20 + i, { camada: 1, contorno: 0, bisel: 0, pincel: (x, _y, s) => { if (Math.abs(x - meio) > 9.2 || z < 10 || z > 54) tinta(s, [0x9a, 0x7a, 0x58]); else if (entre(naRepeticao(x - meio + z * 0.4, 26), 7, 11)) s[3] += 0.18 } })
    }
    const banco = elipse(w1 - 8.6, 2.6, 6.4, 6.4)
    o.sombra(banco, 16, 0.2)
    o.bloco(banco, 11, 17, c.m.cortina, 24 + i, { bisel: 2 })
    o.chapa(elipse(w1 - 8.6, 2.6, 1, 1), 17.2, [0x8a, 0x82, 0x78], 25 + i, { camada: 2 })
    o.bloco(capsula(w0 - 1, b - 3.4, w1 + 1, b - 3.4, 1), ALTO - 3, ALTO - 1, ARAME, 26 + i, { camada: 4 })
    const [p0, p1] = [w0 + 1.4 + (w1 - w0 - 2.8) * pano[0], w0 + 1.4 + (w1 - w0 - 2.8) * pano[1]]
    porCortina(o, c, p0, p1, b - 3.4, p1 - p0 > 30 ? 8.6 : 5, 30 + i)
  }
})

/** Uma cabine do tamanho da pegada. */
export const comUmaCabine = (pano: Cabine['pano']): MontarMovel => comCabines(PEGADA, (a) => [{ x0: -a, x1: a, pano }])

export const montarProvador = comUmaCabine([0, 0.36])
