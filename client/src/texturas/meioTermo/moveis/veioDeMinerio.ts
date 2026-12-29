/**
 * VEIO DE MINÉRIO visto de cima (29/12/2026): a rocha que aflora no chão ou na beira da parede, com o metal correndo em faixas tortas e
 * em pepitas. A cor do minério é a versão (`versoes/veioDeMinerioVersoes.ts`); a da rocha, o material `pedra`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { contornoDaPedra, porCristal, porPedrinhas, porRocha, tonsDaPedra, veioNaRocha, type CorQueBrilha } from './apoioDoSubsolo'
import type { MontarMovel } from './contexto'
import { uniao } from './formas'
import { quartosDoGiro } from './pipaDeitada'

export interface Minerio {
  readonly cor: Rgb
  readonly claro: Rgb
  /** Quanto o veio aparece: o carvão enche a rocha; a prata, menos. */
  readonly quanto?: number
  readonly pontas?: CorQueBrilha
}

export const OURO: Minerio = { cor: [0xb8, 0x8c, 0x40], claro: [0xf0, 0xd4, 0x8c] }

export const veioDe = ({ cor, claro, quanto = 1, pontas }: Minerio): MontarMovel => naPegada(2, 1, (o, _a, _b, c) => {
  const q = quartosDoGiro(c.giro)
  const escada = tonsDaPedra(c.m.pedra)
  const forma = uniao(uniao(contornoDaPedra(-24, 1, 29, 23, 3, 9), contornoDaPedra(22, -3, 31, 20, 5, 9)), contornoDaPedra(2, 5, 24, 18, 8, 8))
  porRocha(o, q, { forma, alto: 24, saia: 15, escada, semente: 4, miudo: 1.9, porCima: veioNaRocha(cor, claro, 6, quanto) })
  porPedrinhas(o, q, [[-48, 20, 4.4], [50, 17, 5], [38, 21, 3.4], [-9, 24, 3.6]], escada, 40)
  if (pontas === undefined) return
  for (const [i, [x, y, rumo, raio, alto]] of ([[-34, -6, 205, 5, 30], [-22, 4, 150, 6.4, 34], [-14, -8, 280, 4.4, 26], [16, -6, 300, 6, 34], [28, 2, 20, 5, 28], [6, 6, 95, 4.6, 24]] as const).entries()) {
    porCristal(o, q, { x, y, rumo, anda: alto * 0.5, raio, alto }, pontas, 60 + i, 3)
  }
})

export const montarVeioDeMinerio = veioDe(OURO)
