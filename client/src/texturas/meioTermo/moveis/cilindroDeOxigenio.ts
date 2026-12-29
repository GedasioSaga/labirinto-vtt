/**
 * CILINDRO DE OXIGÊNIO visto de cima (lote M5 da Cidade viva, 28/12/2026): o cilindro verde de pé, com o ombro claro redondo, a
 * válvula de latão no meio e o relógio da pressão virado para cima.
 *
 * Como lê de longe: a bola clara com a beira verde e o reloginho. Material: nenhum. No carrinho, o par e o caído moram em
 * `versoes/cilindroDeOxigenioVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ESMALTE, naPegada, porTorneado } from './apoioDaCasaEDoHospital'
import { ACO, tinta, type Obra } from './apoioDaLoja'
import { capsula, elipse } from './formas'

export const VERDE_DO_CILINDRO: Rgb = [0x66, 0x96, 0x74]
const LATAO: Rgb = [0xb8, 0x9a, 0x5e]
/** O corpo reto e o alto do ombro. */
const CORPO = 46
const OMBRO = 58

/** O relógio da pressão: a cara branca com o arco verde e o ponteiro. */
export function porRelogio(o: Obra, x: number, y: number, z: number, n: number, camada = 5): void {
  o.bloco(elipse(x, y, 3.5, 3.5), z, z + 2, ACO, n, { camada, contorno: 0.42 })
  o.chapa(elipse(x, y, 2.7, 2.7), z + 2.2, [0xea, 0xe8, 0xde], n + 1, {
    camada, contorno: 0.2,
    pincel: (px, py, s) => { const r = Math.hypot(px - x, py - y); if (r > 1.7 && py < y) tinta(s, px < x ? [0xc4, 0x70, 0x60] : [0x74, 0xa4, 0x7c]); if (Math.abs(py - y + (px - x)) < 0.5 && r < 2 && px > x) tinta(s, [0x46, 0x4a, 0x4e]) },
  })
}

export function porCilindro(o: Obra, x: number, y: number, r: number, cor: Rgb, n: number): void {
  o.sombra(elipse(x, y, r, r), OMBRO)
  o.bloco(elipse(x, y, r, r), 0, CORPO, cor, n, { pincel: (px, _py, s, z, topo) => { const t = (px - x) / r; if (!topo) { s[3] += 0.16 * Math.exp(-(((t + 0.4) / 0.18) ** 2)) - 0.3 * Math.max(0, Math.abs(t) - 0.6); if (z > 20 && z < 33 && Math.abs(t) < 0.62) tinta(s, [0xe2, 0xe0, 0xd4]) } } })
  porTorneado(o, x, y, [CORPO, OMBRO], (t) => r * Math.sqrt(1 - t * t * 0.86), ESMALTE, n + 3, { camada: 2 })
  o.bloco(elipse(x, y, 2.2, 2.2), OMBRO - 1, OMBRO + 7, LATAO, n + 5, { camada: 3, contorno: 0.42 })
  o.bloco(capsula(x - 3, y - 0.6, x + 3, y - 0.6, 1), OMBRO + 7, OMBRO + 9, ACO, n + 6, { camada: 4, contorno: 0.42 })
}

export const montarCilindroDeOxigenio = naPegada(0.4, 0.4, (o) => {
  porCilindro(o, -1, -1.4, 8.8, VERDE_DO_CILINDRO, 1)
  o.bloco(capsula(-1, 0, 3.4, 4, 0.9), OMBRO + 2, OMBRO + 4, LATAO, 12, { camada: 4 })
  porRelogio(o, 4.4, 5, OMBRO + 2, 14)
})
