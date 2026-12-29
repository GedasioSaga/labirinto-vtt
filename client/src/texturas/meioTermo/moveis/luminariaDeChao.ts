/**
 * LUMINÁRIA DE CHÃO vista de cima (lote M4 da Cidade viva, 28/12/2026): a cúpula clara de pano com a lâmpada aparecendo pela boca
 * de cima, no alto de uma haste fina com o pé redondo. É a de hoje; a antiga, de latão, é o `abajurDePe`.
 *
 * Aqui ela está APAGADA: quem acende é a ficha (`lib/mobilia/luzesDosModernos.ts` o brilho, `lib/luzDoFogo.ts` a luz no mapa), nos
 * lugares exportados daqui. Material: nenhum. A de arco e a de tripé moram em `versoes/luminariaDeChaoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada, porTorneado } from './apoioDaCasaEDoHospital'
import { ARAME, type Obra } from './apoioDaLoja'
import { anel, elipse } from './formas'

export const PANO_DA_CUPULA: Rgb = [0xd8, 0xc8, 0xa4]
const METAL_ESCURO: Rgb = [0x6c, 0x70, 0x72]
export const ALTO_DA_CUPULA = 66

/** A cúpula de pano, aberta em cima, de raio `r` na boca de baixo. */
export function porCupula(o: Obra, x: number, y: number, [z0, z1]: readonly [number, number], r: number, n: number): void {
  porTorneado(o, x, y, [z0, z1], (t) => r - r * 0.32 * t, PANO_DA_CUPULA, n, { camada: 3, frente: 0.94 })
  const boca = r * 0.68
  o.chapa(anel(x, y, boca, boca, boca - 1.2, boca - 1.2), z1 + 0.3, [0xec, 0xe2, 0xc8], n + 1, { camada: 4, contorno: 0.3 })
  o.chapa(elipse(x, y, boca - 1.2, boca - 1.2), z1 + 0.2, [0xa6, 0x94, 0x74], n + 2, { camada: 4, contorno: 0.2 })
  o.chapa(elipse(x, y, 2.6, 2.6), z1 + 0.6, [0xf0, 0xea, 0xd8], n + 3, { camada: 5, bisel: 1.2, contorno: 0.34 })
}

export const montarLuminariaDeChao = naPegada(0.5, 0.5, (o) => {
  o.sombra(elipse(0, 4, 7.6, 7.6), 2)
  o.sombra(elipse(0, 0, 12.6, 12.6), 48, 0.2, true)
  o.bloco(elipse(0, 4.6, 8.4, 8.4), 0, 2.4, METAL_ESCURO, 1, { bisel: 1.6, contorno: 0.4 })
  o.bloco(elipse(0, 1, 1.3, 1.3), 2.4, 48, ARAME, 2)
  porCupula(o, 0, 0, [46, ALTO_DA_CUPULA], 13, 10)
})
