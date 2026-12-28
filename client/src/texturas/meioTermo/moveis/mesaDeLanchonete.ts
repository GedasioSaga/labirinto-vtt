/**
 * MESA DE LANCHONETE vista de cima (lote M2 da Cidade viva, 28/12/2026): a cabine de lanchonete, com os dois bancos de estofado
 * SEMPRE desenhados, um a oeste e um a leste, o encosto alto por fora, e a mesa de laminado com a beira de metal no meio. Na ponta
 * de cima ficam o porta-guardanapo e os dois frascos de molho.
 *
 * Como lê de longe: dois bancos gordos de gomos com a mesa clara entre eles. Material: `estofado`. Servida e com os restos moram
 * em `versoes/mesaDeLanchoneteVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { GRAFITE } from './apoioDaDelegacia'
import { ACO, ARAME, comObra, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { caixa, elipse, type Ponto } from './formas'
import { ruido, type MaterialDaPeca } from './motor'

const PEGADA: Ponto = [G, 0.65 * G]
const LAMINADO: Rgb = [0xd6, 0xd8, 0xd0]
/** O tampo, o assento e o alto do encosto. */
export const ALTO_DA_MESA = 41
const ASSENTO = 25
const ENCOSTO = 52
export const MEIA_MESA: Ponto = [20, 31]

/** Os gomos do estofado, de costura em costura. */
const gomos = (passo: number) => (_x: number, y: number, s: Float32Array, _z: number, topo: boolean): void => {
  const v = naRepeticao(y + passo / 2, passo)
  s[3] += v < 0.8 ? -0.16 : topo ? 0.07 * Math.sin((v / passo) * Math.PI) : 0
}

function porBanco(o: Obra, estofado: MaterialDaPeca, lado: 1 | -1, a: number, b: number): void {
  const de = (x: number): number => lado * x
  const faixa = (x0: number, x1: number, dentro: number, raio: number) => caixa(Math.min(de(x0), de(x1)), -b + dentro, Math.max(de(x0), de(x1)), b - dentro, raio)
  o.sombra(faixa(a - 9, a - 0.6, 1, 3), ENCOSTO)
  o.sombra(faixa(a - 27, a - 4, 2, 2), ASSENTO)
  o.bloco(faixa(a - 25, a - 3, 3, 2), 0, 14, GRAFITE, 1)
  o.bloco(faixa(a - 28, a - 6, 2, 4.4), 14, ASSENTO, estofado, 2, { bisel: 3, pincel: gomos(11.4) })
  o.bloco(faixa(a - 9.4, a - 0.6, 1, 3.6), 6, ENCOSTO, estofado, 3, { bisel: 3, contorno: 0.36, pincel: gomos(11.4) })
}

/** O porta-guardanapo de metal com os dois molhos, na ponta da mesa. */
function porMolhos(o: Obra): void {
  o.bloco(caixa(-5, -28.6, 5, -21.4, 1), ALTO_DA_MESA, ALTO_DA_MESA + 9, ACO, 20, { camada: 3, pincel: (x, y, s, _z, topo) => { if (topo && Math.abs(x) < 3.6 && Math.abs(y + 25) < 2) tinta(s, [0xea, 0xe6, 0xda]) } })
  for (const [i, [x, cor]] of ([[-9.6, [0xb4, 0x58, 0x4a]], [9.6, [0xd2, 0xae, 0x5a]]] as const).entries()) {
    o.bloco(elipse(x, -25, 2.9, 2.9), ALTO_DA_MESA, ALTO_DA_MESA + 8, cor, 21 + i, { camada: 3 })
    o.bloco(elipse(x, -25, 1.2, 1.2), ALTO_DA_MESA + 8, ALTO_DA_MESA + 11, [cor[0] + 26, cor[1] + 26, cor[2] + 22], 23 + i, { camada: 3 })
  }
}

/** A cabine inteira, com o que estiver servido por `servir` no tampo. */
export const comCabine = (servir: (o: Obra) => void): MontarMovel => (c, cena) => comObra(c, cena, PEGADA, (o, a, b) => {
  porBanco(o, c.m.estofado, -1, a, b)
  porBanco(o, c.m.estofado, 1, a, b)
  const [mx, my] = MEIA_MESA
  const tampo = caixa(-mx, -my, mx, my, 5)
  o.sombra(tampo, ALTO_DA_MESA)
  o.bloco(elipse(0, 0, 9, 9), 0, 3, GRAFITE, 10, { bisel: 1.2 })
  o.bloco(elipse(0, 0, 2.6, 2.6), 3, ALTO_DA_MESA - 3, ARAME, 11)
  o.bloco(tampo, ALTO_DA_MESA - 3, ALTO_DA_MESA, ARAME, 12, { camada: 2, bisel: 1 })
  o.chapa(caixa(-mx + 1.7, -my + 1.7, mx - 1.7, my - 1.7, 3.6), ALTO_DA_MESA + 0.2, LAMINADO, 13, { contorno: 0.12, pincel: (x, y, s) => { s[3] += ruido(x * 0.7, y * 0.7) * 0.03 } })
  porMolhos(o)
  servir(o)
})

export const montarMesaDeLanchonete = comCabine(() => undefined)
