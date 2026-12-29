/**
 * BAÚ DE VIAGEM visto de cima (29/12/2026): o baú de navio, de madeira com ripas, cantoneiras e fechos de latão e alça de couro nas pontas.
 * O do tesouro é o `bau`; este é o de quem mora longe de casa.
 *
 * Material: `madeira`. O aberto e o de maletas em cima moram em `versoes/bauDeViagemVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { COURO_PARDO, LATAO, LATAO_FUNDO, porCantoneiras } from './apoioDaTransmissao'
import { caixa } from './formas'
import type { MaterialDaPeca } from './motor'

export const ALTO_DO_BAU = 22

/** A caixa do baú, do chão até `alto`, com as ferragens da frente. */
export function porCaixaDoBau(o: Obra, a: number, b: number, alto: number, madeira: MaterialDaPeca): void {
  const corpo = caixa(-a + 2, -b + 1.4, a - 2, b - 1.8, 2)
  o.sombra(corpo, alto)
  for (const lado of [-1, 1]) o.bloco(caixa(lado * (a - 1.6) - 1.4, -5, lado * (a - 1.6) + 1.4, 5, 1.2), alto * 0.5, alto * 0.5 + 3, COURO_PARDO, 1, { camada: 1, contorno: 0.4 })
  o.bloco(corpo, 0, alto, madeira, 2, {
    bisel: 2, contorno: 0.46,
    pincel: (x, y, s, z, topo) => {
      if (topo) return
      if (Math.abs(Math.abs(x) - a * 0.52) < 1.6 || z < 2.4) tinta(s, LATAO_FUNDO)
      if (y > 0 && entre(z, alto * 0.5, alto * 0.86) && (Math.abs(x) < 3.4 || Math.abs(Math.abs(x) - a * 0.76) < 2)) tinta(s, LATAO)
    },
  })
}

/** O tampo do baú: as ripas atravessadas, a chapa das quinas e o fecho. */
export function porTampoDoBau(o: Obra, a: number, b: number, z: number, camada = 2): void {
  for (const [i, x] of [-0.52, 0, 0.52].entries()) o.bloco(caixa(x * a - 2.4, -b + 1.6, x * a + 2.4, b - 2, 0.8), z, z + 1.8, COURO_PARDO, 10 + i, { camada, contorno: 0.38, pincel: (px, py, s, _z, topo) => { if (topo && naRepeticao(py, 6) < 1.4 && Math.abs(px - x * a) < 0.8) tinta(s, LATAO) } })
  porCantoneiras(o, a - 2.2, b - 1.7, z + 0.4, 16, 7, LATAO, camada)
  o.bloco(caixa(-4, b - 5.4, 4, b - 1, 1), z, z + 2.4, LATAO, 24, { camada: camada + 1, contorno: 0.44, pincel: (x, y, s, _z, topo) => { if (topo && Math.hypot(x, y - b + 3.2) < 0.9) s[3] -= 0.4 } })
}

/** Uma maleta deitada: o couro, a costura, as quinas e a alça. */
export function porMaleta(o: Obra, x: number, y: number, [mx, my]: readonly [number, number], ang: number, z: number, cor: Rgb, n: number, camada: number): void {
  const q = o.em(x, y, ang)
  q.bloco(caixa(-3.6, my - 0.6, 3.6, my + 2.2, 1.2), z + 2, z + 4, COURO_PARDO, n, { camada, contorno: 0.4 })
  q.bloco(caixa(-mx, -my, mx, my, 1.8), z, z + 7, cor, n + 1, { camada, bisel: 1.6, contorno: 0.44, pincel: (px, py, s, _z, topo) => { if (topo && Math.abs(Math.max(Math.abs(px) - mx, Math.abs(py) - my) + 2.2) < 0.4) s[3] += 0.16; if (Math.abs(Math.abs(px) - mx * 0.56) < 0.9) s[3] -= 0.22 } })
  porCantoneiras(q, mx, my, z + 7.2, n + 2, 3.6, LATAO, camada)
}

export const montarBauDeViagem = naPegada(1.2, 0.7, (o, a, b, c) => {
  porCaixaDoBau(o, a, b, ALTO_DO_BAU, c.m.madeira)
  porTampoDoBau(o, a, b, ALTO_DO_BAU)
})
export const montarBauComMaletas = naPegada(1.2, 0.7, (o, a, b, c) => {
  porCaixaDoBau(o, a, b, ALTO_DO_BAU, c.m.madeira)
  porTampoDoBau(o, a, b, ALTO_DO_BAU)
  porMaleta(o, -5, -1.6, [19, 12], 0.07, ALTO_DO_BAU + 2, [0xa4, 0x7a, 0x58], 30, 4)
  porMaleta(o, -1.6, -2.4, [13, 8.4], -0.16, ALTO_DO_BAU + 9.4, [0x5c, 0x74, 0x92], 40, 6)
})
