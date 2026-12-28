/** As versões da MESA DE LANCHONETE (28/12/2026): a 1ª, limpa, é o desenho de `../mesaDeLanchonete.ts`. */
import type { Rgb } from '../../../ruido'
import { ACO, EMBALAGENS, tinta, type Obra } from '../apoioDaLoja'
import { mancha } from '../apoioDosCaixotes'
import { caixa, capsula, elipse, poligono, type Ponto } from '../formas'
import { ALTO_DA_MESA, comCabine } from '../mesaDeLanchonete'
import type { VersoesDesenhadas } from '.'

const LOUCA: Rgb = [0xea, 0xe8, 0xe0]
const PAO: Rgb = [0xc8, 0x98, 0x5a]
const BATATA: Rgb = [0xd8, 0xb6, 0x68]
const Z = ALTO_DA_MESA + 0.4

function porPrato(o: Obra, r: number, n: number): void {
  o.bloco(elipse(0, 0, r, r), Z, Z + 1.4, LOUCA, n, { camada: 3, bisel: 1 })
  o.chapa(elipse(0, 0, r - 2, r - 2), Z + 1.6, [0xde, 0xdc, 0xd2], n + 1, { camada: 3, contorno: 0.1 })
}

/** O lanche: o pão com gergelim por cima da folha e do queijo. */
function porLanche(o: Obra, n: number): void {
  o.bloco(elipse(0, 0, 5.2, 5), Z + 1.6, Z + 3, [0x92, 0xa8, 0x68], n, { camada: 4 })
  o.bloco(elipse(0, 0, 4.5, 4.5), Z + 3, Z + 7, PAO, n + 1, { camada: 4, bisel: 2.6, pincel: (x, y, s, _z, topo) => { if (topo && [[-1.4, -1.4], [1.2, -0.8], [-0.4, 1.2], [1.8, 1.6], [-2.2, 0.8]].some(([p, q]) => Math.hypot(x - (p ?? 0), y - (q ?? 0)) < 0.45)) tinta(s, [0xec, 0xda, 0xae]) } })
}

function porBatatas(o: Obra, n: number): void {
  for (let i = 0; i < 6; i += 1) o.em(0, 0, i * 0.52 - 1.2).bloco(capsula(-3.4, (i % 3) - 1, 3.4, (i % 3) - 0.6, 0.75), Z + 1.8, Z + 3 + i * 0.4, BATATA, n + i, { camada: 4 })
}

/** O copo visto de cima: a beira clara, a bebida e o canudo. */
function porCopo(o: Obra, bebida: Rgb, n: number, canudo = true): void {
  o.bloco(elipse(0, 0, 3.8, 3.8), Z, Z + 11, [0xd2, 0xda, 0xda], n, { camada: 3 })
  o.chapa(elipse(0, 0, 2.9, 2.9), Z + 11.2, bebida, n + 1, { camada: 4, contorno: 0.24 })
  if (canudo) o.chapa(capsula(0.4, 0.2, 4.6, -4.4, 0.6), Z + 14, [0xb4, 0x62, 0x54], n + 2, { camada: 5 })
}

export const versoesDaMesaDeLanchonete = {
  servida: comCabine((o) => {
    const oeste = o.em(-10.4, 2)
    porPrato(oeste, 8, 30)
    porLanche(oeste.em(-1.6, -1.2), 32)
    porBatatas(oeste.em(3, 4.2, 0.4), 34)
    const leste = o.em(10.4, 12)
    porPrato(leste, 8, 42)
    porLanche(leste.em(1.8, 1.4), 44)
    porBatatas(leste.em(-3.2, -3.6, 2), 46)
    porCopo(o.em(-12, -11.4), [0x7a, 0x52, 0x40], 54)
    porCopo(o.em(12.4, -4), [0xd4, 0x9c, 0x9e], 58)
    o.chapa(capsula(-12, 14, -8, 21, 0.6), Z + 0.4, ACO, 62, { camada: 3 })
  }),
  // A conta em cima da mesa, o copo virado e o prato com as migalhas.
  comRestos: comCabine((o) => {
    o.chapa(mancha([[2, -8], [9, -10], [15, -4], [13, 4], [6, 6], [0, 2]] as readonly Ponto[]), Z, [0xa0, 0x7c, 0x66], 28, { camada: 3, alfa: 0.72, contorno: 0.14, suave: 1 })
    o.em(5.4, -4.4, 0.5).bloco(caixa(-6, -3.2, 5, 3.2, 1.6), Z, Z + 5, [0xd2, 0xda, 0xda], 29, { camada: 3, bisel: 1.8, pincel: (x, _y, s, _z, topo) => { if (topo && x > 3.2) tinta(s, [0x8c, 0x94, 0x96]) } })
    const prato = o.em(-9.6, 6)
    porPrato(prato, 8.4, 30)
    prato.bloco(poligono([[-4, -3], [1.6, -4], [2.6, 0.6], [-2, 2.4]]), Z + 1.8, Z + 4.6, PAO, 32, { camada: 4, bisel: 1.4 })
    for (const [i, [x, y]] of ([[3.4, 3.6], [-3.6, 4.4], [4.6, -1], [0.6, 5]] as const).entries()) prato.chapa(elipse(x, y, 0.9, 0.7), Z + 2, BATATA, 33 + i, { camada: 4 })
    // Os guardanapos amassados e a nota da gorjeta sob a caneca.
    for (const [i, [x, y, r]] of ([[11, 17, 4], [-1.6, 21, 3.2]] as const).entries()) o.bloco(mancha(Array.from({ length: 7 }, (_, k): Ponto => [x + Math.cos(k * 0.9) * r * (k % 2 === 0 ? 1.1 : 0.78), y + Math.sin(k * 0.9) * r * (k % 2 === 0 ? 0.9 : 1.1)])), Z, Z + 3, LOUCA, 40 + i, { camada: 3, bisel: 1.6 })
    o.chapa(caixa(-14, -14.4, -2, -8.8, 0.4), Z + 0.2, [0x9c, 0xac, 0x86], 44, { camada: 3, pincel: (x, y, s) => { if (Math.hypot(x + 8, (y + 11.6) * 1.2) < 1.7) tinta(s, [0xb8, 0xc4, 0xa2]) } })
    porCopo(o.em(-13.6, -12), EMBALAGENS[3] ?? LOUCA, 46, false)
  }),
} as const satisfies VersoesDesenhadas
