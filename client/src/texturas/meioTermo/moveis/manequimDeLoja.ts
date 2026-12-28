/**
 * MANEQUIM DE LOJA visto de cima (lote M2 da Cidade viva, 28/12/2026): o boneco liso, de cabeça oval SEM ROSTO, no pé redondo de
 * vidro. De partida usa um vestido rodado. Como lê de longe: a saia redonda com os ombros e a cabeça clara no meio, em cima de um
 * disco: o disco e a cabeça lisa dizem que não é gente.
 *
 * A frente é o sul. Material: `roupa`. Terno, sem roupa, trio e tombado moram em `versoes/manequimDeLojaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ACO, comObra, tinta, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { capsula, elipse, uniao, type Ponto } from './formas'
import type { MaterialDaPeca } from './motor'

export const PEGADA_DO_MANEQUIM: Ponto = [0.3 * G, 0.3 * G]
export const RESINA: Rgb = [0xe0, 0xd2, 0xbe]
const VIDRO: Rgb = [0xa6, 0xb8, 0xbe]
const OMBRO = 50

/** O disco do pé, com a haste atrás. */
export function porPe(o: Obra): void {
  o.sombra(elipse(0, 0, 14.6, 14.6), 2, 0.26)
  o.bloco(elipse(0, 0, 14.8, 14.8), 0, 2.4, VIDRO, 1, { bisel: 1.4, pincel: (x, y, s) => { const r = Math.hypot(x, y); if (r > 11.6 && r < 12.6) s[3] += 0.16 } })
  o.bloco(capsula(0, -3, 0, -1, 1.2), 2, 20, ACO, 2)
}

/** O pescoço e a cabeça oval, lisos, com o brilho da resina. */
export function porCabeca(o: Obra): void {
  o.bloco(elipse(0, 0, 2.6, 2.6), OMBRO, OMBRO + 3, RESINA, 3, { camada: 2 })
  for (const [i, r] of [3.4, 4.4, 4.9, 4.7, 3.9].entries()) o.bloco(elipse(0, 0.2, r * 0.88, r), OMBRO + 3 + i * 1.7, OMBRO + 4.7 + i * 1.7, RESINA, 4, { camada: 3, bisel: i === 4 ? 2.4 : 0, contorno: i === 4 ? 0.08 : i === 2 ? 0.3 : 0 })
}

/** O tronco com os braços caídos, um pouco abertos. */
export function porTronco(o: Obra, cor: Rgb | MaterialDaPeca, manga: Rgb | MaterialDaPeca, largo = 9.6): void {
  o.bloco(elipse(0, 0, largo - 1.6, 4.6), 24, OMBRO, cor, 10, { bisel: 2 })
  for (const lado of [-1, 1]) {
    for (const [i, z] of [22, 29, 36, 43].entries()) o.bloco(elipse(lado * (largo + 1.6 - i * 0.5), 1.6 - i * 0.3, 2.3, 2.9), z, z + 7, i === 0 ? RESINA : manga, 12 + i, i === 3 ? { bisel: 1 } : { bisel: 0, contorno: i === 0 ? 0.2 : 0.03 })
  }
  o.bloco(uniao(elipse(0, 0, largo, 4.4), elipse(0, -0.4, largo * 0.6, 5)), OMBRO - 3, OMBRO + 1, cor, 18, { bisel: 2 })
}

/** O vestido: a saia rodada, com as pregas, e o cinto. */
export function porVestido(o: Obra, pano: MaterialDaPeca): void {
  o.sombra(elipse(0, 0, 12, 11.6), 26, 0.2)
  for (let i = 0; i < 6; i += 1) {
    const r = 13.4 - i * 1.35
    o.bloco(elipse(0, 0.4, r, r * 0.95), 8 + i * 3.4, 11.4 + i * 3.4, pano, 5, {
      bisel: 0,
      contorno: i === 0 ? 0.34 : 0,
      pincel: (x, y, s) => { s[3] += Math.sin(Math.atan2(y - 0.4, x) * 11) * 0.1 },
    })
  }
  porTronco(o, pano, RESINA, 8.6)
  o.chapa(elipse(0, 0.6, 3.4, 3.2), OMBRO + 1.2, RESINA, 19, { camada: 2, contorno: 0.16 })
}

export const comManequim = (pegada: Ponto, desenhar: (o: Obra, roupa: MaterialDaPeca) => void): MontarMovel => (c, cena) => comObra(c, cena, pegada, (o) => desenhar(o, c.m.roupa))

export const montarManequimDeLoja = comManequim(PEGADA_DO_MANEQUIM, (o, roupa) => {
  porPe(o)
  porVestido(o, roupa)
  porCabeca(o)
})

/** Os riscos das juntas do boneco sem roupa. */
export const comJuntas = (x: number, _y: number, s: Float32Array): void => { if (Math.abs(x) < 0.4) tinta(s, [0xb6, 0xa4, 0x8e]) }
