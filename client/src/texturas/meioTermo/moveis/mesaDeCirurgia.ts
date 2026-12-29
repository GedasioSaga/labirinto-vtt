/**
 * MESA DE CIRURGIA vista de cima (lote M5 da Cidade viva, 28/12/2026): a coluna no meio, o colchão escuro em três partes, os
 * apoios de braço abertos e, por cima, o foco: o prato redondo de lâmpadas na ponta de um braço que vem de trás.
 *
 * Aqui o foco está APAGADO: quem acende é a ficha (`lib/mobilia/luzesDosModernos.ts` o brilho, `lib/luzDoFogo.ts` a luz no mapa),
 * no lugar de `FOCO`. A cabeça é a oeste. Material: nenhum. Coberta e usada, sem o foco, moram em
 * `versoes/mesaDeCirurgiaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ESMALTE, naPegada, porAlmofada, porTorneado } from './apoioDaCasaEDoHospital'
import { ACO, ARAME, type Obra } from './apoioDaLoja'
import { anel, caixa, capsula, elipse } from './formas'

const COLCHONETE: Rgb = [0x54, 0x62, 0x6a]
export const ALTO_DO_COLCHONETE = 46
/** O meio do prato do foco e a altura das lâmpadas, em px. */
export const FOCO = { x: 2, y: -5, z: 78, raio: 13 } as const

/** A mesa sem nada em cima. */
export function porMesaDeCirurgia(o: Obra, a: number): void {
  o.sombra(caixa(-a + 3, -12, a - 3, 12, 4), ALTO_DO_COLCHONETE, 0.22, true)
  o.sombra(caixa(-14, -9, 14, 9, 3), 6)
  o.bloco(caixa(-16, -9.6, 16, 9.6, 3), 0, 6, ESMALTE, 1, { contorno: 0.4 })
  o.bloco(caixa(-6.4, -5, 6.4, 5, 2), 6, ALTO_DO_COLCHONETE - 8, ACO, 2, { pincel: (_x, _y, s, z, topo) => { if (!topo && Math.abs(z - 22) < 0.8) s[3] -= 0.26 } })
  // Os dois apoios de braço, abertos.
  for (const lado of [-1, 1]) {
    o.bloco(capsula(-25, lado * 11, -21, lado * 24, 1.2), ALTO_DO_COLCHONETE - 8, ALTO_DO_COLCHONETE - 5, ACO, 4)
    porAlmofada(o.em(-22.4, lado * 19.6, lado * 0.28), caixa(-4, -7, 4, 7, 2.8), ALTO_DO_COLCHONETE - 5, ALTO_DO_COLCHONETE - 1, COLCHONETE, 6, { camada: 2, bisel: 2.2 })
  }
  // Os trilhos de aço dos lados e o colchão em partes: cabeça, tronco e pernas.
  o.bloco(caixa(-a + 6, -13, a - 3, 13, 1), ALTO_DO_COLCHONETE - 8, ALTO_DO_COLCHONETE - 5, ACO, 8, { contorno: 0.4 })
  for (const [i, [x0, x1, meia]] of ([[-a + 1.4, -a + 15, 8.4], [-a + 16, 9, 11.6], [10, a - 1.4, 11.6]] as const).entries()) {
    porAlmofada(o, caixa(x0, -meia, x1, meia, 3.4), ALTO_DO_COLCHONETE - 5, ALTO_DO_COLCHONETE, COLCHONETE, 10 + i, { camada: 3, bisel: 3, contorno: 0.36 })
  }
}

/** O braço que vem de trás e o prato do foco, visto por cima, com o punho no meio e as lâmpadas aparecendo em volta. */
export function porFoco(o: Obra, a: number, b: number): void {
  const { x, y, z, raio } = FOCO
  o.sombra(elipse(x, y, raio, raio), z, 0.12, true)
  o.sombra(elipse(a - 12, -b + 6, 6, 5), 3)
  o.bloco(elipse(a - 12, -b + 6, 6.4, 5), 0, 3, ESMALTE, 30, { contorno: 0.4 })
  o.bloco(elipse(a - 12, -b + 6, 1.8, 1.8), 3, z + 8, ACO, 31)
  o.bloco(capsula(a - 12, -b + 6, 26, -14, 1.7), z + 6, z + 9, ESMALTE, 32, { camada: 5, contorno: 0.4 })
  o.bloco(capsula(26, -14, x, y, 1.7), z + 4, z + 7, ESMALTE, 33, { camada: 5, contorno: 0.4 })
  o.bloco(elipse(26, -14, 2.8, 2.8), z + 3, z + 10, ACO, 34, { camada: 5, contorno: 0.4 })
  porTorneado(o, x, y, [z, z + 5], (t) => raio - 4 * t * t, ESMALTE, 36, { camada: 6 })
  o.chapa(anel(x, y, raio - 5, raio - 5, raio - 6.2, raio - 6.2), z + 5.4, [0xa4, 0xac, 0xb0], 38, { camada: 6, contorno: 0.2 })
  for (let i = 0; i < 7; i += 1) {
    const ang = (i * 2 * Math.PI) / 7 + 0.3
    o.chapa(elipse(x + Math.cos(ang) * (raio - 2.4), y + Math.sin(ang) * (raio - 2.4), 1.5, 1.5), z + 4, [0xea, 0xe6, 0xd0], 40 + i, { camada: 7, contorno: 0.36 })
  }
  o.bloco(elipse(x, y, 2.6, 2.6), z + 5, z + 8, ARAME, 50, { camada: 7, contorno: 0.4 })
}

export const montarMesaDeCirurgia = naPegada(2, 1, (o, a, b) => {
  porMesaDeCirurgia(o, a)
  porFoco(o, a, b)
})
